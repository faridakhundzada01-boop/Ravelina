import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const files = new Map([
  ['/', ['preview.html', 'text/html; charset=utf-8']],
  ['/preview.js', ['preview.js', 'text/javascript; charset=utf-8']],
  ['/local.js', ['../src/local.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['../src/style.css', 'text/css; charset=utf-8']],
  ['/figure.svg', ['../src/assets/studio-figure.svg', 'image/svg+xml']],
  ['/garment.svg', ['../src/assets/studio-garment.svg', 'image/svg+xml']],
])
createServer(async (req, res) => {
  const file = files.get(new URL(req.url, 'http://localhost').pathname)
  if (req.method !== 'GET' || !file) { res.writeHead(404).end(); return }
  try {
    const data = await readFile(new URL(file[0], import.meta.url))
    res.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-store' }).end(data)
  } catch { res.writeHead(500).end() }
}).listen(5174, '127.0.0.1', () => console.log('Local preview: http://127.0.0.1:5174'))
