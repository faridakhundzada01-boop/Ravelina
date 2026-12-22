from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Country = Literal["AZ", "TR"]
Language = Literal["az", "tr", "en"]
Occasion = Literal["casual", "office", "party", "sport"]
Weather = Literal["cold", "mild", "hot", "rainy"]


Gender = Literal["male", "female"]


class Measurements(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    height: float | None = Field(None, ge=70, le=250)
    weight: float | None = Field(None, ge=15, le=350)
    chest: float | None = Field(None, ge=40, le=220)
    waist: float | None = Field(None, ge=35, le=230)
    hips: float | None = Field(None, ge=40, le=230)
    shoulders: float | None = Field(None, ge=20, le=85)
    leg: float | None = Field(None, ge=25, le=140)
    shoe: float | None = Field(None, ge=20, le=58)


class StyleContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    gender: Gender = "female"
    country: Country = "AZ"
    language: Language = "az"
    occasion: Occasion = "casual"
    weather: Weather = "mild"
    age: int = Field(default=25, strict=True, ge=1, le=120)


class GarmentRow(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    chest: float | None = Field(None, gt=0, le=400)
    waist: float | None = Field(None, gt=0, le=400)
    hips: float | None = Field(None, gt=0, le=400)
    shoulders: float | None = Field(None, gt=0, le=400)
    height: float | None = Field(None, gt=0, le=400)


class ScoreRequest(StyleContext):
    measurements: Measurements = Field(default_factory=Measurements)
    size: Literal["XS", "S", "M", "L", "XL", "XXL"] = "M"
    avatar_width: float = Field(1, ge=.85, le=1.15)
    avatar_depth: float = Field(1, ge=.85, le=1.15)
    style: int | None = Field(None, ge=0, le=10)
    chart: GarmentRow | None = None
    fit: int = Field(1, ge=0, le=2)
    undertone: Literal["warm", "cool"] | None = None
    material: int = Field(0, ge=0, le=4)
    thickness: int = Field(1, ge=0, le=2)
    garment_color: str = Field(default="#64748b", pattern=r"^#[0-9a-fA-F]{6}$")
    reference_color: str = Field(default="#d6c3ad", pattern=r"^#[0-9a-fA-F]{6}$")
    garment_type: Literal["top", "outerwear", "dress", "activewear"] = "top"


class ScoreResult(BaseModel):
    fit_score: int
    style_score: int
    color_harmony: int
    fit_notes: list[str]
    method: str = "heuristic"


class TryOnResult(ScoreResult):
    preview: str
    provider: str
    provider_reason: str = ""
