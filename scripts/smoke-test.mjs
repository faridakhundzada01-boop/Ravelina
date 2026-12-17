import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const context = { window: {} }
vm.runInNewContext(await readFile(new URL('../src/local.js', import.meta.url), 'utf8'), context)
const score = context.window.FarelinaLocal.score({
  garment_color: '#aa6633', reference_color: '#d6c3ad',
  garment_type: 'top', occasion: 'casual', weather: 'mild',
})
assert.ok(score.style_score >= 0 && score.style_score <= 100)
if (process.argv.includes('--offline')) {
  for (const path of ['../src/assets/studio-figure.svg', '../src/assets/studio-garment.svg',
    '../src/style.css', './preview.html', './preview.js']) {
    assert.ok((await readFile(new URL(path, import.meta.url))).length > 0)
  }
  console.log('Preview assets and scoring passed offline')
  process.exit(0)
}
const server = spawn(process.execPath, [fileURLToPath(new URL('./preview-server.mjs', import.meta.url))], { stdio: 'pipe' })
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Preview server timeout')), 5000)
    server.stdout.once('data', () => { clearTimeout(timer); resolve() })
    server.once('exit', code => { clearTimeout(timer); reject(new Error('Preview server exited: ' + code)) })
    server.once('error', reject)
  })
  for (const path of ['/', '/preview.js', '/local.js', '/style.css', '/figure.svg', '/garment.svg']) {
    const response = await fetch('http://127.0.0.1:5174' + path)
    assert.equal(response.status, 200, path)
    assert.ok((await response.text()).length > 0)
  }
  console.log('Preview assets and scoring passed')
} finally { server.kill() }
