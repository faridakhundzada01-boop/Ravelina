const el = id => document.getElementById(id)
const urls = {}
for (const kind of ['body', 'cloth']) {
  el(kind + '-file').addEventListener('change', event => {
    const file = event.target.files[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) {
      el('error').textContent = 'JPEG / PNG / WebP · ≤ 5 MiB'; return
    }
    if (urls[kind]) URL.revokeObjectURL(urls[kind])
    urls[kind] = URL.createObjectURL(file)
    el(kind + '-img').src = urls[kind]
    el('error').textContent = ''
    el('results').hidden = true
    el('result-img').src = el('body-img').src
  })
}
el('run').addEventListener('click', async () => {
  el('run').disabled = true
  try {
    const p = await window.FarelinaLocal.preview(el('body-img').src, el('cloth-img').src)
    const score = window.FarelinaLocal.score({ garment_color: p.color, reference_color: el('color').value,
      occasion: el('occasion').value, weather: el('weather').value, garment_type: el('type').value })
    el('result-img').src = p.preview
    el('style-score').textContent = score.style_score + '/100'
    el('harmony').textContent = score.color_harmony + '/100'
    el('results').hidden = false
    el('error').textContent = ''
  } catch { el('error').textContent = 'Şəkli yoxlayın və yenidən cəhd edin.' }
  finally { el('run').disabled = false }
})
