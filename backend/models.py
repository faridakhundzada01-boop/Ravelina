from typing import Literal

from pydantic import BaseModel, Field

Country = Literal["AZ", "TR"]
Language = Literal["az", "tr", "en"]
Occasion = Literal["casual", "office", "party", "sport"]
Weather = Literal["cold", "mild", "hot", "rainy"]


class StyleContext(BaseModel):
    country: Country = "AZ"
    language: Language = "az"
    occasion: Occasion = "casual"
    weather: Weather = "mild"
    age: int = Field(default=25, ge=1, le=120)


class ScoreRequest(StyleContext):
    garment_color: str = Field(default="#64748b", pattern=r"^#[0-9a-fA-F]{6}$")
    reference_color: str = Field(default="#d6c3ad", pattern=r"^#[0-9a-fA-F]{6}$")
    garment_type: Literal["top", "outerwear", "dress", "activewear"] = "top"


class ScoreResult(BaseModel):
    style_score: int
    color_harmony: int
    fit_notes: list[str]
    method: str = "heuristic"


class TryOnResult(ScoreResult):
    preview: str
    provider: str
