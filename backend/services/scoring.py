import colorsys

from backend.models import ScoreRequest, ScoreResult

NOTES = {
    "az": ["Ölçü uyğunluğu vizual təxminidir. Dəqiq seçim üçün geyim ölçülərini yoxlayın.",
           "Rəng uyğunluğu seçilən rənglərin tonlarına əsaslanır."],
    "tr": ["Kalıp uyumu görsel bir tahmindir. Doğru seçim için ölçü tablosunu kontrol edin.",
           "Renk uyumu seçilen renklerin tonlarına dayanır."],
    "en": ["Fit is a visual estimate. Check the size chart for an accurate fit.",
           "Color harmony is based on the selected color hues."],
}


def hue_sat(hex_color: str) -> tuple[float, float]:
    rgb = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    h, _, s = colorsys.rgb_to_hls(*rgb)
    return h * 360, s


def fit_score(req: ScoreRequest) -> int:
    # Illustrative fitted top in cm. Measured dimensions override the photo estimate.
    m = req.measurements
    chest, waist, shoulder = (100, 84, 45) if req.gender == "male" else (92, 74, 40)
    offset = {"XS": -12, "S": -6, "M": 0, "L": 6, "XL": 14, "XXL": 22}[req.size]
    gaps = [value - base - offset for value, base in ((m.chest, chest), (m.waist, waist)) if value]
    if m.shoulders:
        gaps.append((m.shoulders - shoulder) * 3 - offset)
    if not gaps:
        gaps.append(chest * ((req.avatar_width + req.avatar_depth) / 2 - 1) - offset)
    return max(0, round(96 - max(map(abs, gaps)) * 3))


def score_style(req: ScoreRequest) -> ScoreResult:
    h1, s1 = hue_sat(req.garment_color)
    h2, s2 = hue_sat(req.reference_color)
    distance = abs((h1 - h2 + 180) % 360 - 180)
    harmony = 85 if min(s1, s2) < 0.15 else round(95 - min(distance, abs(180 - distance)) * 0.65)
    preferred = {
        "casual": {"top", "dress"}, "office": {"top", "outerwear", "dress"},
        "party": {"dress", "top"}, "sport": {"activewear"},
    }
    suitable = req.garment_type in preferred[req.occasion]
    weather_bonus = 8 if (req.weather in {"cold", "rainy"} and req.garment_type == "outerwear") else 0
    score = min(100, round(35 + harmony * 0.4 + (18 if suitable else 5) + weather_bonus))
    if req.style is not None:
        materials = ((0, 2, 3), (0, 3), (1, 3), (1, 4), (0, 4))[req.style]
        score = round(harmony * .55 + (45 if req.material in materials else 27))
    return ScoreResult(fit_score=fit_score(req), style_score=score, color_harmony=harmony, fit_notes=NOTES[req.language])
