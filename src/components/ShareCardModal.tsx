import { sliderReadout } from '../lib/units'
import { controls, presets, selectPreset, type Scenario } from '../lib/scenario'
import { PRODUCT_TITLE, modeLabels, presetLabels } from '../lib/editorial'
import { comparisonRows, formatCash, signedChange } from '../lib/comparison'
import type { ParameterId } from '../engine/types'
import type { Result } from './Scoreboard'

const ink = '#111318'
const slate = '#424954'
const gold = '#B4842B'
const rule = '#E5E0D5'
const sans = '"Inter Variable", Arial, sans-serif'
const serif = '"Source Serif 4 Variable", Georgia, serif'
const percent = (share: number) => (share * 100).toFixed(1) + '%'

const captions: Partial<Record<ParameterId, string>> = {
  apollo_lease_treatment: 'Apollo lease',
  net_debt_ebitda_limit: 'Borrowing limit',
  equity_pct: 'Equity issuance limit',
  earth_ceiling_2035_gw: '2035 Earth ceiling',
  earth_allocation_rule: 'Earth allocation',
  orbital_cost_per_watt_usd: 'Orbital cost',
  research_edge_persistence: 'Research edge persistence',
  orbital_delay_years: 'Orbital delay',
  earth_grid_growth_cap: 'Grid growth',
  earth_political_backlash: 'Grid backlash',
  starship_launches_2028: 'Initial flights',
  starship_cadence_cagr: 'Launch growth',
  faa_launch_spectrum_cap: 'Launch ceiling',
  orbital_obsolescence_refresh_drag: 'Orbital refresh',
  recursive_self_improvement: 'Self-improvement',
  enterprise_wtp_share: 'Willingness to pay',
  anthropic_exit_pct: 'Anthropic exit',
  anthropic_exit_quarter: 'Lease exit',
  quarterly_customer_churn: 'Churn',
  merger_close_quarter: 'Merger close',
  merger_execution_drag_pct: 'Integration drag',
  tesla_terafab_relief_gw_2030: 'Terafab relief',
  tesla_megapack_grid_bypass_gw: 'Megapack grid share',
  physical_data_moat_weight: 'Physical data boost',
}

function setting(control: typeof controls[number], state: Scenario) {
  const { id, label, unit } = control
  const n = state.values[id]
  let value = String(n)
  if (unit === 'plan' || unit === 'x') value = sliderReadout(n, unit, true)
  else if (unit === 'rule') value = sliderReadout(n, unit)
  else if (unit.startsWith('%')) value += unit.split(' ')[0]
  else if (unit === '$T') value = '$' + value + 'T'
  else if (unit === '$/W') value = '$' + value + '/W'
  else if (unit === 'years') value += n === 1 ? ' year' : ' years'
  else if (unit.startsWith('qtr ')) value = n === 0 ? 'None' : (2027 + Math.floor((n - 1) / 4)) + ' Q' + ((n - 1) % 4 + 1)
  else if (!unit.includes('(') && !['exponent', 'elasticity'].includes(unit)) value += ' ' + unit
  return (captions[id] ?? label) + ' ' + value
}

// Draw directly from the model so CSS scaling and the visible chart tab never alter the PNG.
export function renderCard(ctx: CanvasRenderingContext2D, state: Scenario, result: Result, comparison?: Result) {
  const { run, grid } = result
  const preset = presets.find(p => p.id === state.preset) ?? presets[0]
  const base = selectPreset(preset.id)
  const custom = controls.filter(p => state.values[p.id] !== base.values[p.id])
  const changed = controls.filter(p => state.values[p.id] !== p.default && !custom.includes(p))
  const title = presetLabels[preset.id] ?? preset.name
  const number = String(presets.indexOf(preset) + 1).padStart(2, '0')
  const company = state.mode === 'standalone' ? 'SpaceX' : 'SpaceX + Tesla'

  function print(str: string, x: number, y: number, width: number, size: number, color = ink, weight = 500, face = sans, align: CanvasTextAlign = 'left') {
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.font = weight + ' ' + size + 'px ' + face
    const measured = ctx.measureText(str).width
    if (measured > width) ctx.font = weight + ' ' + Math.floor(size * width / measured) + 'px ' + face
    ctx.fillText(str, x, y, width)
  }
  function line(x: number, y: number, x2: number, y2: number, color = rule, thickness = 1) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x2, y2)
    ctx.strokeStyle = color
    ctx.lineWidth = thickness
    ctx.stroke()
  }
  function dot(x: number, y: number, radius: number, color: string) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
  }
  function footer() {
    line(50, 595.5, 1150, 595.5, '#CBC5B6')
    print('@DrivenByNikiG', 50, 638, 240, 23, ink, 700)
    print('Open model · run your own scenario', 1150, 638, 420, 20, ink, 550, sans, 'right')
  }

  // The comparison pairs two runs with the same settings. Compute changes
  // before rounding so a displayed endpoint never becomes a model input.
  function drawComparison(standalone: Result) {
    const before = standalone.run
    const metrics = comparisonRows(before, run, 1)
    const revenueChange = metrics[1][3]
    const close = run.quarters.find(q => q.merged)?.label.replace('Q', ' Q')
    const rows = [
      ...metrics,
      ['Capability wins', standalone.grid.capabilityWins + ' / ' + standalone.grid.total, grid.capabilityWins + ' / ' + grid.total, signedChange(grid.capabilityWins - standalone.grid.capabilityWins)],
      ['Revenue wins', standalone.grid.revenueWins + ' / ' + standalone.grid.total, grid.revenueWins + ' / ' + grid.total, signedChange(grid.revenueWins - standalone.grid.revenueWins)],
    ]
    const ochre = '#885E17'
    print('PRESET ' + number, 50, 106, 101, 15, ochre, 700)
    print(title, 162, 106, 318, 18, ink, 600)
    if (custom.length) print('CUSTOM SETTINGS', 497, 106, 195, 14, ochre, 700)
    print(modeLabels.delta, 1150, 106, 324, 18, ochre, 650, sans, 'right')
    print('SpaceX Standalone vs. SpaceX + Tesla Merged', 48, 157, 1102, 46, ink, 540, serif)

    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(50, 182, 1100, 391)
    ctx.fillStyle = '#FBF6E9'
    ctx.fillRect(557, 183, 177, 389)
    ctx.strokeStyle = '#DAD1BB'
    ctx.lineWidth = 1
    ctx.strokeRect(50.5, 182.5, 1099, 390)
    line(734.5, 183, 734.5, 572, '#DAD1BB')
    print('METRIC', 70, 214, 170, 14, slate, 700)
    print('STANDALONE', 392, 214, 128, 14, slate, 700, sans, 'right')
    print('MERGED', 539, 214, 131, 14, slate, 700, sans, 'right')
    print('CHANGE', 713, 214, 142, 14, ochre, 700, sans, 'right')
    line(70, 230.5, 713, 230.5, '#DAD1BB')
    rows.forEach(([label, first, second, change], i) => {
      const y = 258 + i * 42
      if (i > 0) line(70, y - 26.5, 713, y - 26.5)
      print(label, 70, y, 184, 17, slate, 520)
      print(second, 539, y, 132, 18, ink, 620, sans, 'right')
      print(first, 392, y, 128, 18, ink, 500, sans, 'right')
      print(change, 713, y, 144, 19, ochre, 650, sans, 'right')
    })

    print('2036 AI revenue share change', 760, 215, 367, 18, slate, 550)
    print(revenueChange, 758, 268, 365, 48, ochre, 570, serif)
    const series = [
      {name:'Standalone', color:slate, points:before.quarters.map(q => q.labs.spacex.share)},
      {name:'Merged', color:gold, points:run.quarters.map(q => q.labs.spacex.share)},
    ]
    const left = 809, right = 1118, top = 327, bottom = 463
    const ceiling = Math.ceil(10 * Math.max(...series.flatMap(s => s.points))) / 10
    const x = (i: number) => left + (right - left) * i / (run.quarters.length - 1)
    const y = (share: number) => bottom - (bottom - top) * share / ceiling
    for (const tick of [0, ceiling / 2, ceiling]) {
      line(left, y(tick), right, y(tick))
      print(Math.round(100 * tick) + '%', 800, y(tick) + 5, 42, 14, slate, 500, sans, 'right')
    }
    series.forEach(({name, color, points}, i) => {
      const legend = i ? 957 : 761
      ctx.setLineDash(i ? [] : [6, 5])
      line(legend, 296, legend + 27, 296, color, 3)
      print(name, legend + 36, 301, 138, 16, ink, 550)
      ctx.beginPath()
      points.forEach((v, j) => j === 0 ? ctx.moveTo(x(j), y(v)) : ctx.lineTo(x(j), y(v)))
      ctx.lineJoin = 'round'
      ctx.lineWidth = i ? 4 : 2.5
      ctx.strokeStyle = color
      ctx.stroke()
      ctx.setLineDash([])
      dot(right, y(points[points.length - 1]), i ? 4.5 : 3.5, color)
    })
    print('2027 Q1', left, 488, 88, 15, slate)
    print('2036 Q4', right, 488, 88, 15, slate, 500, sans, 'right')
    line(760, 505.5, 1126, 505.5)
    print(close ? 'Merger close · ' + close : 'No merger in this horizon', 760, 531, 360, 17, ink, 600)
    print(state.values.merger_execution_drag_pct + '% integration drag for six quarters', 760, 554, 360, 15, slate)
  }

  ctx.fillStyle = '#F6F4EF'
  ctx.fillRect(0, 0, 1200, 675)
  ctx.beginPath()
  ctx.ellipse(70, 46, 25, 9, -0.53, 0, Math.PI * 2)
  ctx.lineWidth = 2
  ctx.strokeStyle = gold
  ctx.stroke()
  dot(70, 46, 6, ink)
  dot(91, 32, 3.5, gold)
  print(PRODUCT_TITLE, 110, 54, 680, 27, ink, 570, serif)
  print('Engine v2.3.2    ·    2027 Q1    —    2036 Q4', 1150, 52, 355, 17, slate, 600, sans, 'right')
  line(50, 76.5, 1150, 76.5, '#CBC5B6')
  if (state.mode === 'delta') {
    if (!comparison) throw new Error('Delta export requires a matched standalone run.')
    drawComparison(comparison)
    footer()
    return
  }
  print('PRESET ' + number + (custom.length ? '   ·   CUSTOM SETTINGS' : ''), 50, 104, 554, 15, gold, 700)
  print(title, 48, 151, 610, 49, ink, 550, serif)
  print('MODE', 1150, 104, 448, 15, gold, 700, sans, 'right')
  print(modeLabels[state.mode], 1150, 147, 448, 29, ink, 600, sans, 'right')

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(50, 174, 1100, 342)
  ctx.strokeStyle = rule
  ctx.lineWidth = 1
  ctx.strokeRect(50.5, 174.5, 1099, 341)
  const metrics = [
    ['Capability wins', grid.capabilityWins + ' / ' + grid.total],
    ['Revenue wins', grid.revenueWins + ' / ' + grid.total],
    ['Capability flip', String(run.flipYear ?? 'Never')],
    ['2036 revenue share', percent(run.final.labs.spacex.share)],
    ['2036 GW share', percent(run.gwShare)],
  ]
  metrics.forEach(([label, value], i) => {
    const start = 50 + i * 220
    if (i) line(start + 0.5, 190, start + 0.5, 252)
    print(label, start + 24, 206, 178, 17, slate)
    print(value, start + 24, 252, 174, 42, i ? ink : gold, 600, serif)
  })

  // SpaceX 2036 financials, formatted exactly like the scoreboard outlook.
  const sx = run.final.labs.spacex
  const peak = run.peakNetDebtToEbitda
  const finance: [string, string][] = [
    ['2036 Revenue', formatCash(sx.revenue * 4) + '/yr'],
    ['2036 EBITDA', formatCash(sx.ebitdaTTM) + '/yr'],
    ['2036 Cash', formatCash(sx.cash)],
    ['Peak Net Debt', peak === null ? 'N/A' : peak.toFixed(2) + '×'],
  ]
  ctx.fillStyle = '#FBF8F1'
  ctx.fillRect(66, 266, 1068, 72)
  ctx.strokeStyle = rule
  ctx.lineWidth = 1
  ctx.strokeRect(66.5, 266.5, 1067, 71)
  finance.forEach(([label, value], i) => {
    const start = 66 + i * 267
    if (i) line(start + 0.5, 278, start + 0.5, 326)
    print(label, start + 133.5, 292, 240, 16, slate, 600, sans, 'center')
    print(value, start + 133.5, 326, 240, 30, ink, 620, serif, 'center')
  })

  print('AI revenue share', 75, 366, 224, 20, ink, 650)
  const series = [
    { label: company, color: gold, values: run.quarters.map(q => q.labs.spacex.share), dashed: false },
    { label: 'Google', color: '#2563EB', values: run.quarters.map(q => q.labs.google.share), dashed: false },
    { label: 'OpenAI', color: '#0D9488', values: run.quarters.map(q => q.labs.openai.share), dashed: false },
    { label: 'Anthropic', color: '#C26D3A', values: run.quarters.map(q => q.labs.anthropic.share), dashed: false },
  ]
  let legendRight = 1122
  const left = 142, right = 1118, top = 384, bottom = 468
  const ceiling = Math.ceil(10 * Math.max(...series.flatMap(s => s.values))) / 10
  const x = (i: number) => left + i * (right - left) / (run.quarters.length - 1)
  const y = (value: number) => bottom - value / ceiling * (bottom - top)
  for (const v of [0, ceiling / 2, ceiling]) {
    line(left, y(v) + 0.5, right, y(v) + 0.5)
    print(Math.round(v * 100) + '%', 124, y(v) + 5, 50, 15, slate, 500, sans, 'right')
  }
  run.quarters.forEach((q, i) => {
    if (i % 4 === 0) print(String(q.year), x(i + 1.5), 494, 80, 16, slate, 500, sans, 'center')
  })
  // Draw the primary line last to keep it visible at crossings.
  for (const { label, color, values, dashed } of series.reverse()) {
    ctx.font = '500 16px ' + sans
    const labelWidth = ctx.measureText(label).width
    print(label, legendRight, 365, 170, 16, ink, 500, sans, 'right')
    legendRight -= labelWidth + 10
    ctx.setLineDash(dashed ? [6, 5] : [])
    line(legendRight - 24, 359, legendRight, 359, color, 3)
    legendRight -= 49
    ctx.beginPath()
    values.forEach((v, i) => i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v)))
    ctx.strokeStyle = color
    ctx.lineWidth = color === gold ? 4.5 : 2.5
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.setLineDash([])
    dot(right, y(values[values.length - 1]), color === gold ? 5 : 3, color)
  }

  // User edits take priority over preset settings. Fit only complete labels.
  const highlights = [...custom, ...changed]
  const choices = highlights.length ? highlights : controls.filter(p => p.tier === 'basic')
  print(highlights.length ? 'KEY OVERRIDES' : 'ASSUMPTIONS', 50, 562, 171, 15, gold, 700)
  ctx.font = '500 18px ' + sans
  const labels: string[] = []
  for (const p of choices) {
    const next = setting(p, state)
    if (ctx.measureText([...labels, next].join('    ·    ')).width <= 896) labels.push(next)
  }
  print(labels.join('    ·    ') || setting(choices[0], state), 244, 562, 904, 18)
  footer()
}

export async function downloadCard(state: Scenario, result: Result, comparison?: Result): Promise<void> {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 675
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas rendering is unavailable in this browser.')
  if (document.fonts) {
    await Promise.allSettled([document.fonts.load('500 18px ' + sans), document.fonts.load('600 46px ' + serif)])
  }
  renderCard(ctx, state, result, comparison)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('The browser could not encode the scenario image.')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'superintelligence-simulator-' + state.preset + '-' + state.mode + '.png'
  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
  }
}
