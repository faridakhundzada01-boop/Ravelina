// Shared by the studio and the dependency-free preview.
;(function (root) {
  function hueSat(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
    const l = (max + min) / 2
    if (!d) return [0, 0]
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    return [h * 60, d / (1 - Math.abs(2 * l - 1))]
  }
  function score(req) {
    const [h1, s1] = hueSat(req.garment_color), [h2, s2] = hueSat(req.reference_color)
    const distance = Math.abs((h1 - h2 + 540) % 360 - 180)
    const harmony = Math.min(s1, s2) < .15 ? 85 : Math.round(95 - Math.min(distance, Math.abs(180 - distance)) * .65)
    const preferred = { casual: ['top', 'dress'], office: ['top', 'outerwear', 'dress'], party: ['dress', 'top'], sport: ['activewear'] }
    const bonus = ['cold', 'rainy'].includes(req.weather) && req.garment_type === 'outerwear' ? 8 : 0
    return { style_score: Math.min(100, Math.round(35 + harmony * .4 + (preferred[req.occasion].includes(req.garment_type) ? 18 : 5) + bonus)),
      color_harmony: harmony, method: 'heuristic', fit_notes: [] }
  }
  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = url
    })
  }
  async function preview(bodyUrl, garmentUrl) {
    const [body, garment] = await Promise.all([loadImage(bodyUrl), loadImage(garmentUrl)])
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1200 / Math.max(body.width, body.height))
    canvas.width = Math.max(1, Math.round(body.width * scale))
    canvas.height = Math.max(1, Math.round(body.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    ctx.drawImage(body, 0, 0, canvas.width, canvas.height)
    const w = canvas.width * .48, h = canvas.height * .34
    const x = (canvas.width - w) / 2, y = canvas.height * .30
    const side = Math.min(garment.width, garment.height)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, Math.min(w, h) / 8)
    ctx.clip()
    ctx.globalAlpha = 220 / 255
    ctx.drawImage(garment, (garment.width - side) / 2, (garment.height - side) / 2, side, side, x, y, w, h)
    ctx.restore()
    const sample = document.createElement('canvas')
    sample.width = sample.height = 1
    const sc = sample.getContext('2d')
    sc.drawImage(garment, 0, 0, 1, 1)
    const rgb = sc.getImageData(0, 0, 1, 1).data
    return { preview: canvas.toDataURL('image/jpeg', .85),
      color: '#' + [...rgb].slice(0, 3).map(n => n.toString(16).padStart(2, '0')).join('') }
  }
  root.FarelinaLocal = { score, preview }
})(window)
