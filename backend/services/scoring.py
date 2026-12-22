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
    base = (100, 84, 100, 45, 180) if req.gender == "male" else (92, 74, 98, 40, 168)
    grade = {"XS": -12, "S": -6, "M": 0, "L": 6, "XL": 14, "XXL": 22}[req.size]
    row = req.chart.model_dump(exclude_none=True) if req.chart else {}
    m = req.measurements
    stature = (m.height or base[4]) / base[4]
    build = (m.weight / (75 if req.gender == "male" else 65)) ** .5 if m.weight else stature
    estimate = (build * (req.avatar_width + req.avatar_depth) / 2,
                build + min(.055, max(-.025, (req.age - 30) * .001)), build,
                req.avatar_width * stature, stature)
    errors = []
    for i, key in enumerate(("chest", "waist", "hips", "shoulders", "height")):
        body = getattr(req.measurements, key)
        if (row and key not in row) or (not row and i and not body):
            continue
        body = body or base[i] * estimate[i]
        factor = (1, 1, 1, 3, .5)[i]
        target = 0 if i == 4 else (2, 6, 14)[req.fit]
        garment = row.get(key, base[i] + (target + (0 if i == 4 else grade)) / factor)
        errors.append(abs((garment - body) * factor - target))
    return max(0, int(96.5 - max(errors, default=0) * 3))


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
        materials = ((0, 2, 3), (0, 3), (1, 3), (1, 4), (0, 4), (1, 2), (0, 2), (1, 3), (4,), (0, 2, 4), (0, 1, 2))[req.style]
        score = round(harmony * .55 + (45 if req.material in materials else 27))
    return ScoreResult(fit_score=fit_score(req), style_score=score, color_harmony=harmony, fit_notes=NOTES[req.language])
