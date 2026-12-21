import fs from 'node:fs'
import worker from '../out/_worker.js'

const root = new URL('../out/', import.meta.url)
const html = fs.readFileSync(new URL('index.html', root), 'utf8')
let assetCalls = 0
const env = { ASSETS: { fetch: async (req) => {
  assetCalls++
  const u = new URL(req.url)
  if (u.pathname === '/' || u.pathname === '/index.html') return new Response(req.method === 'HEAD' ? null : html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', etag: '"abc"' } })
  return new Response('asset ' + u.pathname, { status: 200 })
} } }

const pick = (h, re) => (h.match(re) || [])[1]
function meta(h) {
  return {
    title: pick(h, /<title>([^<]*)<\/title>/),
    description: pick(h, /<meta name="description" content="([^"]*)"/),
    ogTitle: pick(h, /<meta property="og:title" content="([^"]*)"/),
    ogDescription: pick(h, /<meta property="og:description" content="([^"]*)"/),
    twTitle: pick(h, /<meta name="twitter:title" content="([^"]*)"/),
    twDescription: pick(h, /<meta name="twitter:description" content="([^"]*)"/),
    ogImage: pick(h, /<meta property="og:image" content="([^"]*)"/),
  }
}
const base = 'https://superintelligence-simulator.pages.dev'
const reply1 = '/?preset=neutral_baseline&mode=merged&earth_grid_growth_cap=30&starship_launches_2028=120&orbital_cost_per_watt_usd=36&tesla_terafab_relief_gw_2030=7&recursive_self_improvement=15&physical_data_moat_weight=35&robotics_cloud_compute_t_2036=5.5'
const cases = [
  ['plain /', '/'],
  ['plain / with unrelated query', '/?utm_source=x'],
  ['Reply #1', reply1],
  ['Reply #1 via /index.html', '/index.html' + reply1.slice(1)],
  ['Bear preset', '/?preset=honest_bear_spacex'],
  ['Neutral baseline', '/?preset=neutral_baseline'],
  ['Garbage', '/?preset=invalid&starship_launches_2028=abc'],
  ['Valid preset + invalid slider', '/?preset=neutral_baseline&starship_launches_2028=abc'],
  ['Static asset path', '/og-card-v2.png'],
]
const results = []
for (const [name, path] of cases) {
  const req = new Request(base + path)
  const t0 = performance.now()
  const res = await worker.fetch(req, env)
  const ms = performance.now() - t0
  const body = await res.text()
  const m = meta(body)
  const unchanged = body === html
  results.push({ name, path, status: res.status, ms: +ms.toFixed(1), unchanged, ...m, titleLength: m.ogTitle?.length })
  console.log('\n## ' + name + '  [' + path + ']')
  console.log('status', res.status, '| worker ms', ms.toFixed(1), '| identical to static index.html:', unchanged)
  console.log(JSON.stringify(m, null, 1))
}
// timing: repeat reply1 20x after warmup
for (let i = 0; i < 3; i++) await (await worker.fetch(new Request(base + reply1), env)).text()
const times = []
for (let i = 0; i < 20; i++) { const t0 = performance.now(); const r = await worker.fetch(new Request(base + reply1), env); await r.text(); times.push(performance.now() - t0) }
times.sort((a, b) => a - b)
console.log('\nReply #1 timing over 20 runs: median', times[10].toFixed(1), 'ms, min', times[0].toFixed(1), 'ms, max', times[19].toFixed(1), 'ms')
const t1 = []
for (let i = 0; i < 20; i++) { const t0 = performance.now(); const r = await worker.fetch(new Request(base + '/?preset=honest_bear_spacex'), env); await r.text(); t1.push(performance.now() - t0) }
t1.sort((a, b) => a - b)
console.log('Bear timing over 20 runs: median', t1[10].toFixed(1), 'ms')
// HEAD
const h = await worker.fetch(new Request(base + reply1, { method: 'HEAD' }), env)
console.log('HEAD reply1 status', h.status, 'body length', (await h.text()).length)
fs.writeFileSync('/workspace/sim-live-deploy/worker-local-test.json', JSON.stringify(results, null, 1))
