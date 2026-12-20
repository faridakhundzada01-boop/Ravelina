import type { Paint, Texture } from './surface'

export type ViewSample = { tone: Paint, ratio: number, face?: Texture, hair?: number }
export type Translate = (az: string, en: string) => string
export type Forecast = { place: string, low: number, high: number, rain: number, wind: number, day: string, source: 'gps'|'ip'|'city', checked: number }
export const metrics = [
  ['age', 'Yaş', 'Age', '', 1, 120], ['height', 'Boy', 'Height', 'cm', 70, 250],
  ['weight', 'Çəki', 'Weight', 'kg', 15, 350], ['chest', 'Sinə', 'Chest', 'cm', 40, 220],
  ['waist', 'Bel', 'Waist', 'cm', 35, 230], ['hips', 'Omba', 'Hips', 'cm', 40, 230],
  ['shoulders', 'Çiyin eni', 'Shoulder width', 'cm', 20, 85],
  ['leg', 'Ayaq uzunluğu', 'Inseam', 'cm', 25, 140], ['shoe', 'Ayaqqabı', 'Shoe size', 'EU', 20, 58],
] as const
export type Measures = Partial<Record<typeof metrics[number][0], string>>
export const sizes = ['XS','S','M','L','XL','XXL']
export const palette = ['#fbf8ef', '#7d2338', '#2d2826', '#b99b75', '#384559', '#77785b']
export const terms = (t: Translate) => ({
  styles: [t('Klassik','Tailored'), t('Minimalist','Minimalist'), t('Romantik','Romantic'), t('Avanqard','Avant-garde'), t('Küçə stili','Streetwear'),
    t('Sakit lüks','Quiet Luxury'),t('Ənənəvi zəriflik','Old Money'),t('Bohem','Bohemian'),
    t('İdman qəşəngliyi','Sport-Luxe'),t('Rahat klassika','Smart Casual'),t('Retro','Vintage/Retro')],
  cuts: [t('Mayka','Tank'), t('Futbolka','T-shirt'), t('Uzunqol','Long sleeve')],
  poses: [t('Ayaq üstə','Standing'), t('Oturulu','Seated'), t('Yeriyiş','Walking'), t('Dönüş','Turn')],
  fabrics: [t('Pambıq','Cotton'), t('İpək','Silk'), t('Yun','Wool'), t('Kətan','Linen'), t('Sintetik','Synthetic')],
  weights: [t('Nazik','Light'), t('Orta','Medium'), t('Qalın','Heavy')],
  origin: [t('Naməlum','Unknown'), t('Sənədli','Documented'), t('Replika','Replica')],
  occasions: [t('Gündəlik','Casual'),t('Ofis','Office'),t('Axşam/Ziyafət','Evening'),t('İdman','Sport'),
    t('Toy','Wedding'),t('Məktəb','School'),t('Universitet','University'),t('Səyahət','Travel'),t('Digər','Others')],
  colors: [t('Fil sümüyü','Ivory'), t('Bordo','Burgundy'), t('Kömür','Charcoal'), t('Qum','Sand'), t('Lacivərd','Navy'), t('Zeytun','Olive')],
})
export const dimensions = ['chest','waist','hips','shoulders','height'] as const
export type Chart = Record<string,Partial<Record<typeof dimensions[number],number>>>
export type Look = {
  chart?: Chart, fit?: number, views?: {file:File,texture:Texture}[], gallery?: string[], fabric?: string,
  lower?:number, footwear?:number, accessory?:number, headwear?:number, upper?:number,
  hair?: number, hairColor?: number, context?: string, conditions?: number,
  inactive?: Pick<Look,'texture'|'garment'|'product'|'color'|'cut'|'size'|'material'|'weight'|'brand'|'origin'|'title'|'views'|'gallery'|'chart'|'fit'|'fabric'>,
  gender: 'male' | 'female', avatar: (ViewSample | null)[], cut: number, texture?: Texture,
  placement?:number, fitWidth?:number, fitX?:number, title?:string, product?: string, metrics: Measures, photos: (File | undefined)[], style?: number, undertone?: 'warm'|'cool', answers?: number[], forecast?: Forecast, city: string,
  source: 'file' | 'url', garment?: File, url: string, size: number, material: number, weight: number,
  brand: string, origin: number, color: string, occasion: number, pose: number
}
export const initial: Look = {
  gender: 'female', avatar: [], cut: 0, metrics: {}, photos: [], city: '', source: 'file', url: '', size: 2, material: 0, weight: 1,
  brand: '', origin: 0, color: palette[0], occasion: 0, pose: 0,
}
export type Controls = { look: Look, set: (patch: Partial<Look> | ((old: Look) => Partial<Look>)) => void, t: Translate }
export type View = Controls & { reconstruction: import('./useAvatar').Reconstruction, next: (route: string) => React.ReactNode }
export const limit = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export const valid = (m: Measures) => Object.fromEntries(metrics.flatMap(([key,,,,lo,hi]) => {
  const n = Number(m[key])
  return n >= lo && n <= hi ? [[key, n]] : []
})) as Partial<Record<keyof Measures, number>>
