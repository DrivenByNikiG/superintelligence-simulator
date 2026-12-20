// Self-contained SVG renderer for the downloadable, network-independent edition.
// All data, including the quantiles, is supplied by the same engine as the website.
function renderChart(container, run, tab, mc, merged, visible = 40, playing = false) {
  const mode = Number(tab)
  const gold = '#B4842B', blue = '#2563EB', rust = '#C26D3A', teal = '#0D9488'
  const company = merged ? 'SpaceX + Tesla' : 'SpaceX'
  const sx = row => row.labs.spacex
  const rows = run.quarters
  // Keep the full axes stationary. Only the paths, readouts and hit targets advance.
  const n = mode === 4 ? rows.length : Math.max(1, Math.min(rows.length, Math.floor(visible)))
  const animate = playing && mode !== 4 && n > 1 && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const width = Math.max(210, Math.floor(container.clientWidth || 680))
  const compact = width < 490
  const comparing = container.closest?.('.is-comparing')
  const shortDesktop = globalThis.matchMedia?.('(min-width:1231px) and (max-height:940px)').matches
  const height = compact ? 240 : shortDesktop ? 180 : comparing ? 182 : 216
  const top = 13, bottom = height - 30, right = width - 15
  const pct = v => (v * 100).toFixed(1) + '%'
  const money = v => formatCash(v)
  const value = v => v.toLocaleString('en-US', {maximumFractionDigits: 2})
  const gigawatts = v => value(v) + ' GW'
  const fmt = [pct, gigawatts, value, money, pct][mode]
  const heading = ['AI revenue share', company + ' energized compute', 'Frontier capability index',
    company + ' cash flows', company + ' AI revenue share'][mode]

  if (mode === 4 && !mc) {
    container.innerHTML = '<div role="status" style="padding:40px 0;color:#525866">Running 1,000 simulations…</div>'
    return
  }
  const line = (label, color, points, dash = '') => ({label, color, points, dash})
  let series, filled, stats = '', distribution = ''
  if (mode === 1) {
    const ground = rows.map(q => sx(q).earth)
    const space = rows.map(q => sx(q).orbital)
    const total = rows.map((_, i) => ground[i] + space[i])
    series = [line('Earth', blue, ground), line('Orbital', gold, space), line('Total', '#111318', total)]
    filled = true
  } else if (mode === 3) {
    series = [
      line('Cash balance', gold, rows.map(q => sx(q).cash)),
      line('Cumulative FCF', blue, rows.map(q => sx(q).cumulativeFCF), '6 5'),
      line('Discounted FCF (NPV)', teal, rows.map(q => sx(q).npv))
    ]
  } else if (mode === 4) {
    series = [
      line('P10', '#896622', mc.bands.map(b => b.p10), '4 4'),
      line('P50', gold, mc.bands.map(b => b.p50)),
      line('P90', '#896622', mc.bands.map(b => b.p90), '4 4')
    ]
    const distress=mc.distressedRuns.length
      ? '<details class="distress-list"><summary><span class="distress-flag">Distressed · '+mc.distressedRuns.length+' / 1,000</span></summary>'+
        '<p>'+distressNote+'</p><p class="distress-ids">'+mc.distressedRuns.map(id=>'#'+id).join(', ')+'</p></details>'
      : '<span title="'+distressNote+'">Distressed · 0 / 1,000</span>'
    stats = '<div class="plot-stats">' + [['Capability', mc.capabilityWins], ['Revenue', mc.revenueWins]]
      .map(([label, wins]) => '<span>' + label + ' wins <b>' + pct(wins / mc.total) + '</b> · ' + wins.toLocaleString('en-US') + '/' + mc.total.toLocaleString('en-US') + '</span>').join('') + distress + '</div>'
    stats += '<details class="mc-note"><summary>Monte Carlo assumptions</summary><p>'+
      monteCarloNote.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</p></details>'
    const bins = Object.entries(mc.histogram)
    const peak = Math.max(1, ...bins.map(([,count]) => count))
    distribution = '<div class="plot-hist"><div class="plot-title">First capability lead</div><div class="plot-hist-sub">Number of simulations by year</div><div class="plot-bins">'
      + bins.map(([year, count]) => {
        const label = compact && year !== 'Never' ? '’' + year.slice(2) : year
        return '<div aria-label="' + year + ', ' + count + ' runs" title="' + year + ' · ' + count + ' runs"><b>' + (count || '0') + '</b><i style="height:' + (count ? Math.max(2, count / peak * 72) : 0) + 'px;background:' + (year === 'Never' ? '#7A8291' : gold) + '"></i><span>' + label + '</span></div>'
      }).join('') + '</div></div>'
  } else {
    const metric = mode === 0 ? 'share' : 'capability'
    series = [['spacex', company, gold], ['google', 'Google', blue], ['anthropic', 'Anthropic', rust], ['openai', 'OpenAI', teal]]
      .map(([lab, label, color]) => line(label, color, rows.map(q => q.labs[lab][metric])))
  }

  const points = series.flatMap(s => s.points)
  const min = Math.min(0, ...points), max = Math.max(1e-6, ...points)
  const rough = (max - min) / 5
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = power * [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(k => k >= rough / power)
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const tick = v => {
    if (mode === 0 || mode === 4) return value(v * 100) + '%'
    if (mode === 3) return v === 0 ? '$0' : formatCash(v, false, Number.isInteger(v) ? 0 : 1)
    return value(v) + (mode === 1 ? ' GW' : '')
  }
  const ticks = Array.from({length: 1 + Math.round((hi - lo) / step)}, (_, i) => tick(lo + i * step))
  const left = Math.max(36, Math.max(...ticks.map(s => s.length)) * 6.7 + 10)
  const x = i => left + (right - left) * i / (rows.length - 1)
  const y = v => bottom - (bottom - top) * (v - lo) / (hi - lo)
  const path = arr => arr.slice(0, n).map((v, i) => x(i).toFixed(2) + ',' + y(v).toFixed(2))
  const ribbon = (upper, lower, color, opacity) =>
    '<path fill="' + color + '" opacity="' + opacity + '" d="M' + path(upper).concat(path(lower).reverse()).join(' L') + 'Z"/>'
  // The upper boundary of the stacked compute chart is the total, not orbital alone.
  const traces = filled ? [{...series[2], color:gold}, series[0]] : series
  const primary = traces[mode === 4 ? 1 : 0]
  const motion = (attribute, from, to) =>
    '<animate attributeName="' + attribute + '" from="' + from + '" to="' + to + '" dur="300ms" fill="freeze"/>'
  const endpoints = traces.map(s => {
    const cx = x(n - 1), cy = y(s.points[n - 1])
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + (s === primary ? 4.2 : 3.5) + '" fill="' + s.color + '" stroke="#FFFCF5" stroke-width="1.5">'
      + (animate ? motion('cx', x(n - 2), cx) + motion('cy', y(s.points[n - 2]), cy) : '')
      + '</circle>'
  }).reverse().join('')
  const curve = s => '<polyline fill="none" stroke="' + s.color + '" stroke-width="' + (s === primary ? 2.8 : mode === 4 ? 1.3 : 2) + '" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="' + (s.dash || 'none') + '" points="' + path(s.points).join(' ') + '"/>'
  let ink = ''
  if (filled) {
    const earth = series[0].points, total = series[2].points
    ink = ribbon(earth, Array(n).fill(0), blue, 0.17)
      + ribbon(total, earth, gold, 0.31)
  } else if (mode === 4) {
    ink = ribbon(series[2].points, series[0].points, gold, 0.19)
  }
  ink += traces.map(curve).reverse().join('')
  if (animate) {
    // Reveal just the latest segment, keeping the moving dots clear of the clipping edge.
    ink = '<defs><clipPath id="offline-reveal"><rect width="' + width + '" height="' + height + '">'
      + motion('width', x(n - 2), x(n - 1)) + '</rect></clipPath></defs>'
      + '<g clip-path="url(#offline-reveal)">' + ink + '</g>'
  }

  const grid = ticks.map((s, i) => {
    const py = y(lo + step * i)
    return '<line x1="' + left + '" y1="' + py + '" x2="' + right + '" y2="' + py + '" stroke="#E5E0D5"' + (i ? ' stroke-dasharray="3 4"' : '') + '/>'
      + '<text x="' + (left - 8) + '" y="' + (py + 4) + '" text-anchor="end">' + s + '</text>'
  }).join('')
  const stride = width < 320 ? 3 : width < 570 ? 2 : 1
  const years = rows.map((q, i) => {
    if (i % (stride * 4)) return ''
    return '<text x="' + x(i) + '" y="' + (bottom + 21) + '" text-anchor="middle">' + q.year + '</text>'
  }).join('')
  const legend = series.map(s => '<span><i style="background:' + s.color + '"></i>' + s.label + ' <b>' + fmt(s.points[n - 1]) + '</b></span>').join('')
  const css = `<style>
    .plot-shell{color:#111318;max-width:100%;font-variant-numeric:tabular-nums}
    .plot-heading,.plot-stats,.plot-legend{display:flex;align-items:baseline;gap:7px 18px;flex-wrap:wrap}
    .plot-heading{justify-content:space-between}
    .plot-title{font-family:"Source Serif 4 Variable",Georgia,serif;letter-spacing:-.025em;font-weight:500;font-size:21px}
    .plot-heading span,.plot-hist-sub{color:#525866;font-size:12px}
    .plot-legend,.plot-stats{font-size:12px;line-height:1.5;color:#525866;margin:8px 0}
    .plot-legend b,.plot-stats b,.plot-bins b{color:#111318;font-weight:600}
    .plot-legend i,.plot-tip i{display:inline-block;border-radius:50%;width:8px;height:8px;margin-right:6px}
    .plot-legend span,.plot-stats span{white-space:nowrap}
    .plot-area{position:relative;touch-action:pan-y;cursor:crosshair}
    .plot-area svg{width:100%;height:auto;display:block;overflow:visible;font-size:11px;fill:#525866}
    .plot-area:focus-visible{outline:2px solid #B4842B;outline-offset:3px;border-radius:4px}
    .plot-tip{position:absolute;z-index:4;pointer-events:none;top:10px;background:rgba(255,252,245,.98);box-shadow:0 6px 24px #49351818;border:1px solid #DCC99F;border-radius:10px;padding:10px 12px;font-size:12px;max-width:100%;box-sizing:border-box;width:max-content;color:#111318}
    .plot-tip>strong{display:block;border-bottom:1px solid #E8DDC8;padding-bottom:5px;color:#785821;letter-spacing:.03em;font-weight:600}
    .plot-tip>div{display:flex;justify-content:space-between;gap:14px;align-items:center;margin-top:5px;color:#525866}
    .plot-tip>div.is-nearest,.plot-tip b{color:#111318}
    .plot-tip>div.is-nearest i{box-shadow:0 0 0 2px #FFFCF5,0 0 0 3px #DCC99F}
    .plot-tip b{font-size:12px;font-weight:600;white-space:nowrap}
    .plot-hist{border-top:1px solid #E5E0D5;margin-top:16px;padding-top:15px}
    .plot-bins{display:grid;grid-template-columns:repeat(10,minmax(0,1fr)) minmax(32px,1fr);align-items:end;gap:2px;color:#525866;font-size:11px;text-align:center;margin-top:12px}
    .plot-bins i{display:block;margin:4px auto;border-radius:3px 3px 0 0;width:66%;max-width:38px}
    .plot-bins span,.plot-bins b{display:block;font-size:inherit}
    @media(max-width:480px){.plot-legend{gap:6px 12px}.plot-legend,.plot-stats,.plot-tip,.plot-tip b{font-size:11px}.plot-bins{font-size:10px}.plot-title{font-size:19px}}
  </style>`
  const label = rows[n - 1].label.replace('Q', ' Q')
  const description = i => rows[i].label.replace('Q', ' Q') + '. ' + series.map(s => s.label + ' ' + fmt(s.points[i])).join(', ')
  const restoreFocus = container.ownerDocument?.activeElement === container.querySelector('.plot-area')
  container.innerHTML = css + '<div class="plot-shell"><div class="plot-heading"><div class="plot-title">' + heading + '</div><span>' + label + '</span></div>'
    + stats + '<div class="plot-legend">' + legend + '</div>'
    + '<div class="plot-area" role="slider" aria-label="' + heading + ', inspect quarter" tabindex="0" aria-valuemin="1" aria-valuemax="' + n + '" aria-valuenow="' + n + '" aria-valuetext="' + description(n - 1) + '">'
    + '<svg aria-hidden="true" viewBox="0 0 ' + width + ' ' + height + '">' + grid + years + ink + endpoints + '<g class="plot-highlight"></g></svg>'
    + '<div class="plot-tip" aria-hidden="true" hidden></div></div>' + distribution + '</div>'
  const area = container.querySelector('.plot-area')
  const tip = area.querySelector('.plot-tip')
  const marker = area.querySelector('.plot-highlight')
  let focus = n - 1
  function inspectQuarter(i, pointerY) {
    focus = Math.max(0, Math.min(n - 1, i))
    const xpos = x(focus), date = rows[focus].label.replace('Q', ' Q')
    area.setAttribute('aria-valuenow', String(focus + 1))
    area.setAttribute('aria-valuetext', description(focus))
    const ypos = s => y(s.points[focus])
    const distance = s => Math.abs(ypos(s) - pointerY)
    const nearest = Number.isFinite(pointerY)
      ? traces.reduce((a, b) => distance(a) <= distance(b) ? a : b)
      : primary
    marker.innerHTML = '<line x1="' + xpos + '" x2="' + xpos + '" y1="' + top + '" y2="' + bottom + '" stroke="#907C59" stroke-dasharray="3 3"/>'
      + '<line x1="' + left + '" x2="' + right + '" y1="' + ypos(nearest) + '" y2="' + ypos(nearest) + '" stroke="' + nearest.color + '" stroke-opacity=".48" stroke-dasharray="2 4"/>'
      + '<circle cx="' + xpos + '" cy="' + ypos(nearest) + '" r="9" fill="' + nearest.color + '" fill-opacity=".17"/>'
      + traces.filter(s => s !== nearest).concat(nearest).map(s => '<circle cx="' + xpos + '" cy="' + ypos(s) + '" r="' + (s === nearest ? 5 : 4) + '" stroke="#FFFCF5" stroke-width="1.7" fill="' + s.color + '"/>').join('')
    tip.innerHTML = '<strong>' + date + '</strong>' + series.map(s => '<div' + (s.label === nearest.label ? ' class="is-nearest"' : '') + '><span><i style="background:' + s.color + '"></i>' + s.label + '</span><b>' + fmt(s.points[focus]) + '</b></div>').join('')
    tip.hidden = false
    const spare = width - (tip.offsetWidth || 164)
    const pos = xpos + 15 <= spare || xpos < width / 2 ? xpos + 15 : xpos - (width - spare) - 15
    tip.style.left = Math.max(0, Math.min(spare, pos)) + 'px'
  }
  function readPointer(e) {
    const box = area.getBoundingClientRect()
    const px = (e.clientX - box.left) * width / Math.max(1, box.width)
    const py = (e.clientY - box.top) * height / Math.max(1, box.height)
    inspectQuarter(Math.round((px - left) * (rows.length - 1) / (right - left)), py)
  }
  function hide() {
    tip.hidden = true
    marker.innerHTML = ''
  }
  area.onpointerdown = area.onpointermove = readPointer
  area.onpointerleave = e => { if (e.pointerType !== 'touch') hide() }
  area.onfocus = () => inspectQuarter(focus)
  area.onblur = hide
  area.onkeydown = e => {
    if (e.key === 'Escape') return hide()
    const indices = {ArrowLeft:focus - 1, ArrowRight:focus + 1, ArrowDown:focus - 1, ArrowUp:focus + 1, Home:0, End:n - 1}
    if (!Object.hasOwn(indices, e.key)) return
    e.preventDefault()
    inspectQuarter(indices[e.key])
  }
  if (restoreFocus) area.focus({preventScroll:true})
}
