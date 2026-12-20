"""Read public product metadata and return a bounded, re-encoded swatch source."""
import asyncio
import io
import ipaddress
import json
import socket
import re
from html.parser import HTMLParser
from urllib.parse import urljoin

import httpcore
import httpx
from fastapi import APIRouter, HTTPException
from PIL import Image
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from backend.services.images import FORMATS, MAX_FILE_BYTES, MAX_PIXELS, jpeg_data_url, open_rgb

router = APIRouter()


class ProductLink(BaseModel):
    model_config = ConfigDict(extra="forbid")
    url: str = Field(min_length=10, max_length=2048)


async def public_address(host):
    # Resolve once, reject mixed public/private answers, then connect to the vetted IP.
    records = await asyncio.get_running_loop().getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    ips = [ipaddress.ip_address(entry[4][0]) for entry in records]
    if not ips or any(not ip.is_global or ip.is_multicast or ip.is_reserved or
                      (ip.version == 6 and (ip.ipv4_mapped or ip.sixtofour or ip.teredo)) for ip in ips):
        raise ValueError()
    return str(min(ips, key=lambda ip: ip.version))


async def fetch(url, allow_page=False):
    for _ in range(4):
        target = httpx.URL(url)
        if (len(url) > 4096 or target.scheme != "https" or target.port or target.userinfo or
                not target.host or "%" in target.host or "\\" in url):
            raise ValueError()
        host = target.raw_host.decode("ascii")
        address = await public_address(host)
        pinned = str(target.copy_with(host=address, fragment=None))
        headers = {"Host": host, "User-Agent": "RavelinaPreview/1.0", "Accept-Encoding": "identity"}
        async with httpcore.AsyncConnectionPool() as pool:
            async with pool.stream("GET", pinned, headers=headers, extensions={"sni_hostname": host}) as res:
                meta = dict((k.lower(), v) for k, v in res.headers)
                if res.status in (301, 302, 303, 307, 308) and b"location" in meta:
                    url = urljoin(url, meta[b"location"].decode("ascii"))
                    continue
                mime = meta.get(b"content-type", b"").split(b";")[0].decode("ascii").lower()
                if res.status != 200 or (mime not in FORMATS and not (allow_page and mime == "text/html")):
                    raise ValueError()
                limit = MAX_FILE_BYTES if mime in FORMATS else 1_500_000
                data = bytearray()
                async for chunk in res.aiter_stream():
                    if len(data) + len(chunk) > limit:
                        raise ValueError()
                    data.extend(chunk)
                return url, mime, bytes(data)
    raise ValueError()


class ProductPage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.photos, self.rows, self.chart = [], [], {}
        self.cell = None
        self.title = False
        self.linked = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title":
            self.title = True
        if tag == "table":
            self.rows = []
        if tag == "tr" and len(self.rows) < 64:
            self.rows.append([])
        if tag in ("td", "th") and self.rows:
            self.cell = ""
        if tag == "img" and len(self.photos) < 8:
            src = a.get("data-src") or a.get("src")
            if src and re.search("product|gallery|garment", str(attrs), re.I):
                self.photos.append(src)
        if tag == "meta" and a.get("content"):
            key = a.get("property") or a.get("name") or a.get("itemprop") or ""
            self.meta.setdefault(key.lower(), a["content"])
            if key.lower() in ("og:image", "twitter:image", "image"):
                self.photos.append(a["content"])
        if tag == "script":
            self.linked = a.get("type") == "application/ld+json"

    def handle_endtag(self, tag):
        if tag == "title":
            self.title = False
        if tag in ("td", "th") and self.rows and self.cell is not None:
            self.rows[-1].append(self.cell.strip())
            self.cell = None
        if tag == "table" and self.rows:
            for row in self.rows[1:]:
                if row:
                    self.add_size(row[0], dict(zip(self.rows[0], row)))
        if tag == "script":
            self.linked = False

    def add_size(self, size, row):
        size = str(size).strip().upper()
        if size not in ("XS", "S", "M", "L", "XL", "XXL") or not isinstance(row, dict):
            return
        for heading, value in row.items():
            key = str(heading).lower().split(" (")[0].removesuffix(" cm").strip()
            key = {"bust": "chest", "hip": "hips", "shoulder": "shoulders", "shoulder width": "shoulders"}.get(key, key)
            if key in ("chest", "waist", "hips", "shoulders", "height"):
                number = str(value).lower().removesuffix("cm").strip()
                if re.fullmatch(r"[0-9]{1,3}(?:[.,][0-9]+)?", number):
                    n = float(number.replace(",", "."))
                    if 0 < n <= 400:
                        self.chart.setdefault(size, {})[key] = n

    def handle_data(self, data):
        if self.cell is not None:
            self.cell += data[:100]
        if self.title:
            self.meta.setdefault("title", data)
        if not self.linked:
            return
        try:
            nodes = [json.loads(data)]
        except (ValueError, RecursionError):
            return
        while nodes:
            item = nodes.pop()
            if isinstance(item, list):
                nodes.extend(item)
            elif isinstance(item, dict):
                types = item.get("@type", [])
                if isinstance(types, str):
                    types = [types]
                if isinstance(types, list) and any(t in ("Product", "https://schema.org/Product") for t in types):
                    chart = item.get("sizeChart")
                    if isinstance(chart, dict):
                        for size, row in chart.items():
                            self.add_size(size, row)
                    if isinstance(chart, list):
                        for row in chart:
                            if isinstance(row, dict):
                                self.add_size(row.get("size"), row)
                    images = item.get("image")
                    if isinstance(images, list):
                        for entry in images[:8]:
                            self.photos.append(entry.get("contentUrl") or entry.get("url") if isinstance(entry, dict) else entry)
                    for key in ("image", "name", "brand", "material", "size", "color"):
                        value = item.get(key)
                        if isinstance(value, list) and value:
                            value = value[0]
                        if isinstance(value, dict):
                            value = (value.get("contentUrl") or value.get("url")) if key == "image" else value.get("name")
                        if isinstance(value, str):
                            self.meta[key] = value
                    return
                nodes.extend((item.get("@graph"), item.get("mainEntity"), item.get("hasVariant")))


async def rendered_metadata(parser, data):
    # Optional Chromium pass for inline hydration. No page-controlled network requests.
    try:
        from playwright.async_api import async_playwright
        async with asyncio.timeout(3), async_playwright() as playwright:
            browser = await playwright.chromium.launch(chromium_sandbox=True)
            try:
                page = await browser.new_page(service_workers="block", accept_downloads=False)
                await page.route("**/*", lambda route: route.abort())
                await page.route_web_socket("**/*", lambda ws: ws.close())
                policy = '''<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'">'''
                await page.set_content(policy + data.decode("utf8", "replace"))
                await page.wait_for_timeout(200)
                html = await page.content()
                if len(html) <= 1500000:
                    await run_in_threadpool(parser.feed, html)
            finally:
                await browser.close()
    except Exception:
        pass  # Missing browser or blocked scripts leave static metadata intact.


def thumbnail(data, mime):
    with Image.open(io.BytesIO(data)) as im:
        if im.format != FORMATS[mime] or im.width * im.height > MAX_PIXELS:
            raise ValueError()
        im.verify()
    image = open_rgb(data)
    image.thumbnail((480, 600))
    return jpeg_data_url(image)


@router.post("/api/product")
async def product(link: ProductLink):
    result = {}
    try:
        async with asyncio.timeout(12):
            page, mime, data = await fetch(link.url, allow_page=True)
            if mime == "text/html":
                parser = ProductPage()
                await run_in_threadpool(parser.feed, data.decode("utf8", "replace"))
                if b"<script" in data.lower() and not parser.photos and not parser.meta.get("image"):
                    await rendered_metadata(parser, data)
                meta = parser.meta
                if parser.chart:
                    result["chart"] = parser.chart
                if meta.get("title"):
                    result["name"] = meta["title"].strip()[:160]
                for key in ("name", "brand", "material", "size", "color"):
                    value = meta.get(key) or meta.get("product:" + key) or meta.get(
                        "og:title" if key == "name" else "og:" + key)
                    if value:
                        result[key] = value.strip()[:160]
                src = meta.get("image") or meta.get("og:image:secure_url") or meta.get("og:image") or meta.get("twitter:image")
                links = dict.fromkeys(urljoin(page, s) for s in [src, *parser.photos] if isinstance(s, str) and s)
                gallery = []
                for link_url in list(links)[:5]:
                    try:
                        async with asyncio.timeout(3):
                            _, kind, photo = await fetch(link_url)
                            gallery.append(await run_in_threadpool(thumbnail, photo, kind))
                            result["image"] = gallery[0]
                            if len(gallery) > 1:
                                result["gallery"] = gallery
                            if len(gallery) == 3:
                                break
                    except (OSError, ValueError, httpcore.NetworkError, httpcore.ProtocolError, httpx.InvalidURL):
                        continue
                if not result:
                    raise ValueError()
                return result
            result["image"] = await run_in_threadpool(thumbnail, data, mime)
    except (ValueError, OSError, httpx.InvalidURL, httpcore.NetworkError, httpcore.ProtocolError,
            httpcore.TimeoutException, Image.DecompressionBombError, SyntaxError, AssertionError):
        if not result:
            raise HTTPException(422, "Product unavailable. Upload an image or enter details.") from None
    return result
