import asyncio

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter()


class City(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    city: str = Field(min_length=2, max_length=80)


class Area(BaseModel):
    model_config = ConfigDict(extra="forbid")
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


async def lookup(client, url, params):
    # One retry for transient provider failures, within the browser's timeout.
    try:
        response = await client.get(url, params=params)
        if response.status_code not in {502, 503, 504}:
            return response
    except (httpx.TimeoutException, httpx.NetworkError):
        pass
    await asyncio.sleep(.25)
    return await client.get(url, params=params)


@router.post("/api/weather")
async def forecast(location: City | Area):
    try:
        async with asyncio.timeout(14), httpx.AsyncClient(timeout=5) as client:
            place = ""
            if isinstance(location, City):
                search = await lookup(client, "https://geocoding-api.open-meteo.com/v1/search",
                                      {"name": location.city, "count": 1})
                results = search.raise_for_status().json().get("results")
                if not results:
                    raise HTTPException(404, "City not found")
                city = results[0]
                place = f"{city['name']}, {city['country_code']}"
                location = Area(latitude=city["latitude"], longitude=city["longitude"])
            fields = ["temperature_2m_min", "temperature_2m_max",
                      "precipitation_probability_max", "wind_speed_10m_max"]
            weather = await lookup(client, "https://api.open-meteo.com/v1/forecast", {
                "latitude": round(location.latitude, 1), "longitude": round(location.longitude, 1),
                "daily": ",".join(fields), "timezone": "auto", "forecast_days": 1,
            })
            daily = weather.raise_for_status().json()["daily"]
            low, high, rain, wind = (round(daily[key][0]) for key in fields)
            return dict(place=place, day=daily["time"][0], low=low, high=high, rain=rain, wind=wind)
    except (TimeoutError, httpx.HTTPError, KeyError, IndexError, TypeError, ValueError, AttributeError):
        raise HTTPException(502, "Forecast unavailable") from None
