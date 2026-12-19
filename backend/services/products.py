"""Read public product metadata and return a bounded, re-encoded swatch source."""
import asyncio
import io
import ipaddress
import json
import socket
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
        self.linked = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta" and a.get("content"):
            key = a.get("property") or a.get("name") or a.get("itemprop") or ""
            self.meta.setdefault(key.lower(), a["content"])
        if tag == "script":
            self.linked = a.get("type") == "application/ld+json"

    def handle_endtag(self, tag):
        if tag == "script":
            self.linked = False

    def handle_data(self, data):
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
                meta = parser.meta
                for key in ("name", "brand", "material", "size", "color"):
                    value = meta.get(key) or meta.get("product:" + key) or meta.get(
                        "og:title" if key == "name" else "og:" + key)
                    if value:
                        result[key] = value.strip()[:160]
                src = meta.get("image") or meta.get("og:image:secure_url") or meta.get("og:image") or meta.get("twitter:image")
                if not src:
                    raise ValueError()
                _, mime, data = await fetch(urljoin(page, src))
            result["image"] = await run_in_threadpool(thumbnail, data, mime)
    except (ValueError, OSError, httpx.InvalidURL, httpcore.NetworkError, httpcore.ProtocolError,
            httpcore.TimeoutException, Image.DecompressionBombError, SyntaxError, AssertionError):
        if not result:
            raise HTTPException(422, "Product unavailable. Upload an image or enter details.") from None
    return result
