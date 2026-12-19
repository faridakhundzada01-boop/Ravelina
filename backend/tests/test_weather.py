import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from backend.main import app


class ForecastTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    @patch("backend.services.weather.httpx.AsyncClient.get")
    def test_city_and_rounded_location(self, get):
        def response(payload):
            return httpx.Response(200, json=payload, request=httpx.Request("GET", "https://example.test"))

        city = response({"results": [{"name": "Baku", "country_code": "AZ",
                                      "latitude": 40.377, "longitude": 49.892}]})
        daily = response({"daily": {"time": ["2026-12-18"], "temperature_2m_min": [3.2],
                                    "temperature_2m_max": [9.9], "precipitation_probability_max": [75],
                                    "wind_speed_10m_max": [32]}})
        get.side_effect = [httpx.ConnectTimeout("transient"), city, daily, daily]
        result = self.client.post("/api/weather", json={"city": "Baku"})
        self.assertEqual(result.json(), {"place": "Baku, AZ", "day": "2026-12-18",
                                         "low": 3, "high": 10, "rain": 75, "wind": 32})
        self.assertEqual(result.headers["cache-control"], "no-store")
        result = self.client.post("/api/weather", json={"latitude": 40.377, "longitude": 49.892})
        self.assertEqual(result.json()["place"], "")
        params = get.call_args.kwargs["params"]
        self.assertEqual((params["latitude"], params["longitude"]), (40.4, 49.9))

    @patch("backend.services.weather.httpx.AsyncClient.get")
    def test_invalid_or_unavailable(self, get):
        for invalid in ({"latitude": 91, "longitude": 0}, {"city": " "}, {"city": "AB", "url": "private"}):
            self.assertEqual(self.client.post("/api/weather", json=invalid).status_code, 422)
        get.assert_not_called()
        get.side_effect = [httpx.Response(200, request=httpx.Request("GET", "https://example.test"), json={}),
                           httpx.ReadTimeout("private"), httpx.ReadTimeout("private")]
        self.assertEqual(self.client.post("/api/weather", json={"city": "Nowhere"}).status_code, 404)
        result = self.client.post("/api/weather", json={"city": "Nowhere"})
        self.assertEqual(result.status_code, 502)
        self.assertNotIn("private", result.text)
