// Cloudflare Pages advanced-mode worker (_worker.js).
// For shared scenario links (/?preset=...&mode=...&slider=...) it rewrites the
// link-preview title and description so X shows that setup's own numbers.
// Plain links, invalid links and any error return the static page unchanged.
import { runSimulation } from '../src/engine/simulator'
import { run81ScenarioGrid } from '../src/engine/grid'
import { controls, decode, presets, selectPreset, sliderSteps } from '../src/lib/scenario'
import { formatCash } from '../src/lib/comparison'
import type { Mode } from '../src/engine/types'

interface Env { ASSETS: { fetch: (request: Request) => Promise<Response> } }

const PROD_ORIGIN = 'https://superintelligence-simulator.pages.dev'
const HOME_PATHS = new Set(['/', '/index.html'])
const presetIds = new Set(presets.map(p => p.id))
const controlById = new Map(controls.map(p => [p.id as string, p]))
const labNames: Record<string, string> = { spacex: 'SpaceX', google: 'Google', openai: 'OpenAI', anthropic: 'Anthropic' }

// Returns null when the query has no simulator keys (-> static page),
// or throws when a simulator key carries an invalid value (-> static page).
export function scenarioFromQuery(search: string) {
  const parts = new URLSearchParams(search)
  let seen = false
  for (const [key, raw] of parts) {
    if (key === 'preset') {
      seen = true
      if (!presetIds.has(raw)) throw new Error('invalid preset')
    } else if (key === 'mode') {
      seen = true
      if (raw !== 'standalone' && raw !== 'merged' && raw !== 'delta') throw new Error('invalid mode')
    } else if (key === 'seed') {
      seen = true
      if (!/^\d+$/.test(raw) || Number(raw) > 4294967295) throw new Error('invalid seed')
    } else if (controlById.has(key)) {
      seen = true
      const p = controlById.get(key)!
      const n = Number(raw)
      if (!raw.trim() || !Number.isFinite(n) || !sliderSteps(p, p.default).includes(n)) throw new Error('invalid slider ' + key)
    }
  }
  if (!seen) return null
  return decode(search)
}

function cash(value: number) {
  // Whole billions once past $100B ($706B, not $705.9B) so the title stays short.
  if (Math.abs(value) >= 100 && Math.abs(value) < 1000) return '$' + Math.round(value) + 'B'
  return formatCash(value)
}

const plural = (n: number, word: string) => n + ' ' + word + (n === 1 ? '' : 's')

export function previewText(search: string) {
  const state = scenarioFromQuery(search)
  if (!state) return null
  const mode: Mode = state.mode === 'standalone' ? 'standalone' : 'merged'
  const run = runSimulation(state.values, mode)
  const grid = run81ScenarioGrid(state.values, mode)
  const sx = run.final.labs.spacex
  const leader = run.final.capabilityLeader as string
  const peak = run.peakNetDebtToEbitda
  const rev = formatCash(sx.revenue * 4) + '/yr'
  const ebitda = formatCash(sx.ebitdaTTM) + '/yr'
  const cashText = cash(sx.cash)

  // X mobile caps the bold preview title at 2 lines (~58-60 chars), so the
  // title carries 4 numbers and the description keeps all 5 incl. peak debt.
  const score = 'SpaceX ' + grid.clearSpaceX + '/' + grid.total
  const rivalLeads = leader !== 'spacex' && !!labNames[leader] && grid.clearSpaceX < 1
  const ebitdaShort = Math.abs(sx.ebitdaTTM) >= 100 && Math.abs(sx.ebitdaTTM) < 1000 ? '$' + Math.round(sx.ebitdaTTM) + 'B/yr' : ebitda
  let title = rivalLeads
    ? score + ' (' + labNames[leader] + ' leads) · ' + rev + ' rev · ' + ebitdaShort + ' EBITDA'
    : score + ' · ' + rev + ' rev · ' + ebitda + ' EBITDA · ' + cashText + ' cash'
  if (title.length > 60) title = rivalLeads
    ? score + ' (' + labNames[leader] + ' leads) · ' + rev + ' rev'
    : score + ' · ' + rev + ' rev · ' + ebitda + ' EBITDA'

  const base = selectPreset(state.preset)
  const changed = controls.filter(p => state.values[p.id] !== base.values[p.id]).length
  const setup = (mode === 'merged' ? 'SpaceX + Tesla merged' : 'SpaceX standalone') +
    (state.mode === 'delta' ? ' (delta view)' : '') +
    ' (' + (changed ? plural(changed, 'slider') + ' changed' : 'no sliders changed') + ')'
  const description = setup + ': ' + grid.clearSpaceX + ' clear SpaceX, ' + grid.contested + ' contested, ' +
    grid.clearRival + ' rival wins. 2036 exit: ' + rev + ' revenue, ' + ebitda + ' EBITDA, ' + cashText + ' cash, ' +
    (peak === null ? 'n/a' : peak.toFixed(2) + 'x') + ' peak debt.'
  return { title, description }
}

const escapeHTML = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export function rewriteHTML(html: string, title: string, description: string) {
  const t = escapeHTML(title), d = escapeHTML(description)
  return html
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + t + '</title>')
    .replace(/(<meta (?:property|name)="(?:og|twitter):title" content=")[^"]*(")/g, (_m, a, b) => a + t + b)
    .replace(/(<meta (?:property|name)="(?:og:|twitter:)?description" content=")[^"]*(")/g, (_m, a, b) => a + d + b)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const asset = await env.ASSETS.fetch(request)
    try {
      if (request.method !== 'GET' && request.method !== 'HEAD') return asset
      const url = new URL(request.url)
      if (!HOME_PATHS.has(url.pathname)) return asset
      if (!asset.ok || !(asset.headers.get('content-type') ?? '').includes('text/html')) return asset
      // On any host other than production (e.g. the throwaway preview project),
      // point the preview image at this host so crawlers fetch the image that exists here.
      const rehost = url.origin !== PROD_ORIGIN
      const text = url.search ? previewText(url.search) : null
      if (!text && !rehost) return asset
      let html = await asset.text()
      if (text) html = rewriteHTML(html, text.title, text.description)
      if (rehost) html = html.replaceAll(PROD_ORIGIN + '/og-card-v2.png', url.origin + '/og-card-v2.png')
      const headers = new Headers(asset.headers)
      headers.delete('content-length')
      headers.delete('etag')
      return new Response(request.method === 'HEAD' ? null : html, { status: asset.status, headers })
    } catch {
      // Invalid scenario: static page, but still rehost the preview image off production.
      try {
        const fresh = await env.ASSETS.fetch(request)
        const url = new URL(request.url)
        if (url.origin === PROD_ORIGIN || !HOME_PATHS.has(url.pathname) || !fresh.ok ||
            !(fresh.headers.get('content-type') ?? '').includes('text/html')) return fresh
        const html = (await fresh.text()).replaceAll(PROD_ORIGIN + '/og-card-v2.png', url.origin + '/og-card-v2.png')
        const headers = new Headers(fresh.headers)
        headers.delete('content-length')
        headers.delete('etag')
        return new Response(request.method === 'HEAD' ? null : html, { status: fresh.status, headers })
      } catch { return asset }
    }
  }
}
