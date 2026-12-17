import httpx


async def post_limited(url: str, key: str, limit: int, **kwargs) -> tuple[bytes, str]:
    async with httpx.AsyncClient(timeout=120, follow_redirects=False) as client:
        async with client.stream("POST", url, headers={"Authorization": f"Bearer {key}"}, **kwargs) as response:
            response.raise_for_status()
            data = bytearray()
            async for chunk in response.aiter_bytes():
                if len(data) + len(chunk) > limit:
                    raise RuntimeError("Provider response too large")
                data.extend(chunk)
            return bytes(data), response.headers.get("content-type", "").split(";")[0]
