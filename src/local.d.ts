interface LocalScoreInput {
  garment_color: string
  reference_color: string
  garment_type: string
  occasion: string
  weather: string
}
interface LocalScore {
  style_score: number
  color_harmony: number
  method: string
  fit_notes: string[]
}
interface Window {
  FarelinaLocal: {
    score: (input: LocalScoreInput) => LocalScore
    preview: (bodyUrl: string, garmentUrl: string) => Promise<{ preview: string; color: string }>
  }
}
