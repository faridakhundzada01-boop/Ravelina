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


@router.post("/api/weather")
async def forecast(location: City | Area):
    try:
        async with httpx.AsyncClient(timeout=6) as client:
            place = ""
            if isinstance(location, City):
                search = await client.get("https://geocoding-api.open-meteo.com/v1/search",
                                          params={"name": location.city, "count": 1})
                results = search.raise_for_status().json().get("results")
                if not results:
                    raise HTTPException(404, "City not found")
                city = results[0]
                place = f"{city['name']}, {city['country_code']}"
                location = Area(latitude=city["latitude"], longitude=city["longitude"])
            fields = ["temperature_2m_min", "temperature_2m_max",
                      "precipitation_probability_max", "wind_speed_10m_max"]
            weather = await client.get("https://api.open-meteo.com/v1/forecast", params={
                "latitude": round(location.latitude, 1), "longitude": round(location.longitude, 1),
                "daily": ",".join(fields), "timezone": "auto", "forecast_days": 1,
            })
            daily = weather.raise_for_status().json()["daily"]
            low, high, rain, wind = (round(daily[key][0]) for key in fields)
            return dict(place=place, day=daily["time"][0], low=low, high=high, rain=rain, wind=wind)
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError, AttributeError):
        raise HTTPException(502, "Forecast unavailable") from None
