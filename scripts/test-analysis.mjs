import './node-hooks.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const { runSimulation } = await import('../src/engine/simulator.ts')
const { formatCash } = await import('../src/lib/comparison.ts')
const { run81ScenarioGrid } = await import('../src/engine/grid.ts')
const { shareIntent, financingContext, toggleSensitivity, orbitalSensitivity } = await import('../src/lib/sensitivities.ts')
const { controls, presets, selectPreset, encode, decode } = await import('../src/lib/scenario.ts')
const { victoryMap, rankDrivers, topDrivers, mergerDelta, timelineEvents } = await import('../src/lib/analysis.ts')

const scenarios = presets.map(({ id }) => selectPreset(id))
const baseline = Object.freeze(selectPreset('neutral_baseline').values)
const bear = Object.freeze(selectPreset('honest_bear_spacex').values)

function checkMap(values, mode) {
  const { delays, growths, cells } = victoryMap(values, mode)
  assert.deepEqual(delays, Array.from({ length: 9 }, (_, i) => i / 2))
  assert.deepEqual(growths, Array.from({ length: 61 }, (_, i) => 75 - i))
  assert.equal(cells.length, growths.length)
  for (const [row, growth] of growths.entries()) {
    assert.equal(cells[row].length, delays.length)
    for (const [column, delay] of delays.entries()) {
      const inputs = { ...values, orbital_delay_years: delay, earth_grid_growth_cap: growth }
      const { labs } = runSimulation(inputs, mode).final
      const [[winner, first], [, second]] = Object.entries(labs).sort((a, b) => b[1].capability - a[1].capability)
      assert.deepEqual(cells[row][column], {
        delay, growth, winner,
        margin: (first.capability - second.capability) / first.capability,
        spacex: { capability: labs.spacex.capability, share: labs.spacex.share },
        google: { capability: labs.google.capability, share: labs.google.share }
      }, mode + ' at ' + delay + ' years and ' + growth + '% annual growth')
    }
  }
  return new Set(cells.flat().map(cell => cell.winner))
}

test('Victory map matches 549 direct simulations per preset at every native slider position', () => {
  for (const { values, mode } of scenarios) checkMap(Object.freeze(values), mode)
})

test('Victory margins include OpenAI and Anthropic as potential leaders and runners-up', () => {
  const openai = { ...bear, google_2026_gw: 4, openai_2026_gw: 10, rival_orbital_coalition_year: 2037,
    chip_depreciation_years: 6, research_edge_persistence: 0, earth_ceiling_2035_gw: 55 }
  const anthropic = { ...bear, google_2026_gw: 4, openai_2026_gw: 2, anthropic_2026_gw: 7, earth_allocation_rule: 0 }
  assert.deepEqual(checkMap(openai, 'standalone'), new Set(['openai', 'spacex']))
  assert.deepEqual(checkMap(anthropic, 'standalone'), new Set(['anthropic', 'google']))
})

test('Victory map reuses a surface for axis moves but invalidates it on other inputs and mode', () => {
  const map = victoryMap(baseline, 'standalone')
  const moved = { ...baseline, orbital_delay_years: 4, earth_grid_growth_cap: 75 }
  assert.equal(victoryMap(moved, 'standalone'), map)
  moved.earth_political_backlash = 65
  const updated = victoryMap(moved, 'standalone')
  assert.notEqual(updated, map)
  assert.notDeepEqual(updated.cells[0][8], map.cells[0][8])
  assert.notEqual(victoryMap(moved, 'merged'), updated)
})

test('Tornado uses both input endpoints of all 52 controls and ranks the largest eight absolute swings', () => {
  assert.equal(controls.length, 52)
  for (const { values, mode, preset } of scenarios) {
    const share = inputs => runSimulation(inputs, mode).final.labs.spacex.share
    const start = share(values)
    const expected = controls.map(({ id, label, unit, min, max }) => {
      const lowShare = share({ ...values, [id]: min })
      const highShare = share({ ...values, [id]: max })
      return {
        id, label, unit, min, max, lowShare, highShare,
        lowPP: (lowShare - start) * 100, highPP: (highShare - start) * 100,
        swingPP: (Math.max(lowShare, highShare) - Math.min(lowShare, highShare)) * 100
      }
    }).sort((a, b) => b.swingPP - a.swingPP)
    assert.deepEqual(rankDrivers(values, mode), { baseline: start, drivers: expected }, preset)
    assert.deepEqual(topDrivers(values, mode), { baseline: start, drivers: expected.slice(0, 8) }, preset)
  }
})

test('Tornado keeps decreasing inputs directional and tied zero swings in control order', () => {
  const { drivers } = rankDrivers(baseline, 'standalone')
  const cost = drivers.find(driver => driver.id === 'orbital_cost_per_watt_usd')
  assert.ok(cost.highPP < cost.lowPP && cost.lowPP < 0)
  const treatment = drivers.find(driver => driver.id === 'apollo_lease_treatment')
  assert.ok(treatment.highPP < 0 && treatment.lowPP === 0)
  const peakDebt = price => Math.max(...runSimulation({orbital_cost_per_watt_usd:price}).quarters.map(q=>q.labs.spacex.debt))
  assert.ok(peakDebt(15)<peakDebt(32) && peakDebt(32)<peakDebt(42) && peakDebt(42)<peakDebt(100))
  const tied = drivers.filter(driver => driver.swingPP === 0).map(driver => driver.id)
  assert.ok(tied.includes('merger_close_quarter') && tied.includes('merger_execution_drag_pct'))
  assert.deepEqual(tied, controls.map(control => control.id).filter(id => tied.includes(id)))
})

test('Top drivers cache keys include the mode and every parameter, even both map axes', () => {
  const initial = topDrivers(baseline, 'standalone')
  assert.equal(topDrivers({ ...baseline }, 'standalone'), initial)
  assert.notEqual(topDrivers(baseline, 'merged'), initial)
  for (const { id, min, max } of controls) {
    const previous = topDrivers(baseline, 'standalone')
    const changed = { ...baseline, [id]: baseline[id] === min ? max : min }
    assert.notEqual(topDrivers(changed, 'standalone'), previous, id)
  }
})

test('Merger deltas use matched runs and distinguish pp, absolute GW, quarterly FCF, cash and cumulative FCF', () => {
  for (const { values, preset } of scenarios) {
    const standalone = runSimulation(values, 'standalone')
    const merged = runSimulation(values, 'merged')
    const a = standalone.quarters[39].labs.spacex
    const b = merged.quarters[39].labs.spacex
    const delta = mergerDelta(standalone, merged)
    assert.deepEqual(delta, {
      flipYears: standalone.flipYear === null || merged.flipYear === null ? null : merged.flipYear - standalone.flipYear,
      revenuePP: (b.share - a.share) * 100,
      gwPP: (merged.gwShare - standalone.gwShare) * 100,
      computeGW: (b.earth + b.orbital) - (a.earth + a.orbital),
      fcfB: b.fcf - a.fcf, cashB: b.cash - a.cash, cumulativeFCFB: b.cumulativeFCF - a.cumulativeFCF
    }, preset)
    if (preset === 'neutral_baseline') assert.equal(delta.flipYears, -1)
    if (preset === 'ark_benchmark') assert.equal(delta.flipYears, 0)
  }
})

test('Flip time is unavailable if either or both runs never lead', () => {
  const neither = { ...bear, google_2026_gw: 14, earth_grid_growth_cap: 75,
    tesla_megapack_grid_bypass_gw: 0, physical_data_moat_weight: 0 }
  const a = runSimulation(neither, 'standalone')
  const b = runSimulation(neither, 'merged')
  const limited = { orbital_delay_years: 4, earth_ceiling_2035_gw: 130, faa_launch_spectrum_cap: 500 }
  const c = runSimulation(limited, 'standalone')
  const d = runSimulation(limited, 'merged')
  assert.deepEqual([a.flipYear, b.flipYear, c.flipYear, d.flipYear], [null, null, null, 2032])
  for (const pair of [[a, b], [c, d], [d, c]]) assert.equal(mergerDelta(...pair).flipYears, null)
})

test('Timeline marks the first actual merger, orbital power and capability lead in each preset', () => {
  // Quarter numbers count from 2027 Q1. Missing milestones must stay absent.
  const expected = {
    neutral_baseline: [null, 5, 22],
    ark_benchmark: [null, 5, 19],
    honest_bear_spacex: [null, 15, null],
    anthropic_walks_early: [null, 5, 23],
    orbital_delayed_faa_cap: [null, 13, null],
    spacex_tesla_merged: [4, 5, 18]
  }
  const labels = ['Merger closes', 'Orbital compute online', 'SpaceX leads on capability']
  assert.equal(scenarios.length, 6)
  for (const { values, mode, preset } of scenarios) {
    const events = expected[preset].flatMap((q, i) => q === null ? [] : [{
      label: labels[i], q, date: (2027 + Math.floor((q - 1) / 4)) + ' Q' + ((q - 1) % 4 + 1)
    }])
    assert.deepEqual(timelineEvents(runSimulation(values, mode)), events, preset)
  }
})

test('Timeline retains simultaneous milestones and orders a lead before delayed orbital compute', () => {
  const together = timelineEvents(runSimulation({ ...baseline, merger_close_quarter: 5 }, 'merged'))
  assert.deepEqual(together.slice(0, 2), [
    { label: 'Merger closes', q: 5, date: '2028 Q1' },
    { label: 'Orbital compute online', q: 5, date: '2028 Q1' }
  ])
  const delayed = timelineEvents(runSimulation({ orbital_delay_years: 4, earth_grid_growth_cap: 15, google_2026_gw: 2 }, 'merged'))
  assert.deepEqual(delayed.map(event => event.label), [
    'Merger closes', 'SpaceX leads on capability', 'Orbital compute online'
  ])
})

test('Toggle sensitivity recomputes each of the four 81-case grids in the selected entity mode', () => {
  const combinations = [[1, 0], [1, 1], [0, 0], [0, 1]]
  for (const [index, [rule, treatment]] of combinations.entries()) {
    const mode = index % 2 ? 'merged' : 'standalone'
    const values = Object.freeze({ ...baseline, earth_allocation_rule: rule, apollo_lease_treatment: treatment,
      starship_launches_2028: 100 + 20 * index })
    const table = toggleSensitivity(values, mode, run81ScenarioGrid(values, mode))
    assert.equal(table.active, index)
    assert.equal(table.headers.length, 6)
    assert.deepEqual(table.rows, combinations.map(([earth, apollo]) => {
      const grid = run81ScenarioGrid({ ...values, earth_allocation_rule: earth, apollo_lease_treatment: apollo }, mode)
      return [earth ? 'Guided' : 'Existing', apollo ? 'Inside' : 'On top', String(grid.clearSpaceX),
        String(grid.contested), String(grid.clearRival), grid.capabilityWins + '/81']
    }))
  }
})

test('Orbital cost sensitivity matches actual orbit, cumulative FCF, NPV and peak gross debt for every preset', () => {
  const prices = [32, 42, 70]
  for (const { values, mode } of [...scenarios, ...[70, 55].map(price => ({
    mode: 'merged', values: { ...baseline, orbital_cost_per_watt_usd: price }
  }))]) {
    const table = orbitalSensitivity(Object.freeze(values), mode, runSimulation(values, mode))
    assert.equal(table.active, prices.indexOf(values.orbital_cost_per_watt_usd))
    assert.equal(table.headers.length, 5)
    assert.deepEqual(table.rows, prices.map(price => {
      const run = runSimulation({ ...values, orbital_cost_per_watt_usd: price }, mode)
      const sx = run.final.labs.spacex
      const peak = Math.max(...run.quarters.map(q => q.labs.spacex.debt))
      return ['$' + price + '/W', sx.orbital.toFixed(2) + ' GW', formatCash(sx.cumulativeFCF),
        formatCash(sx.npv), formatCash(peak)]
    }))
  }
})

test('Financial context follows annualized market endpoints, orbital discount and the final direction of share', () => {
  const [market, lag] = financingContext(runSimulation(baseline), baseline)
  assert.ok(market.includes('$260B/yr') && market.includes('$12.0T/yr'))
  assert.match(lag, /25%.*switching.*rising/)
  const [arkMarket] = financingContext(runSimulation(scenarios[1].values), scenarios[1].values)
  assert.ok(arkMarket.includes('$12.7T/yr'))
  const [, bearLag] = financingContext(runSimulation(bear), bear)
  assert.match(bearLag, /55%.*falling/)
  const noDiscount = { ...baseline, orbital_latency_inference_penalty: 0 }
  assert.doesNotMatch(financingContext(runSimulation(noDiscount), noDiscount)[1], /discount/)
})

test('X intents use live results, preserve the encoded hosted scenario and omit local paths and stale URL data', () => {
  for (const mode of ['standalone', 'merged', 'delta']) {
    const state = selectPreset(mode === 'standalone' ? 'honest_bear_spacex' : 'spacex_tesla_merged')
    state.mode = mode
    state.seed = 0
    state.values.apollo_lease_treatment = 1
    state.values.earth_allocation_rule = 0
    const entity = mode === 'standalone' ? 'standalone' : 'merged'
    const run = runSimulation(state.values, entity)
    const grid = run81ScenarioGrid(state.values, entity)
    const share = (100 * run.final.labs.spacex.share).toFixed(1)
    for (const location of ['https://user:pass@example.org/sim/', 'http://localhost:3001/Simulator.html', 'file:///private/Simulator.html']) {
      const page = new URL(location)
      const intent = new URL(shareIntent(state, run, grid, location + '?old=private#token'))
      assert.equal(intent.origin + intent.pathname, 'https://x.com/intent/tweet')
      assert.doesNotMatch(intent.href, /user:pass|private|token|file:|file%3A/)
      const text = intent.searchParams.get('text')
      assert.ok(text.includes('The Superintelligence Simulator'))
      assert.ok(text.includes(entity === 'merged' ? 'SpaceX + Tesla gets' : 'SpaceX gets'))
      assert.ok(text.includes(grid.clearSpaceX + ' Clear / ' + grid.contested + ' Contested / ' + grid.clearRival + ' Rival'))
      assert.ok(text.includes(grid.capabilityWins + '/81 capability, ' + grid.revenueWins + '/81 revenue, ' + share + '%'))
      assert.ok(text.includes('@DrivenByNikiG') && !text.includes('#') && text.length + 24 <= 280)
      if (page.protocol === 'file:') {
        assert.equal(intent.searchParams.has('url'), false)
      } else {
        const shared = intent.searchParams.get('url')
        assert.equal(shared, page.origin + page.pathname + encode(state))
        assert.deepEqual(decode(new URL(shared).search), state)
      }
    }
  }
})

test('preview metadata uses the current public origin, honors SITE_URL and rejects invalid hosts', async () => {
  const { previewOrigin, previewImage } = await import('../src/lib/preview.ts')
  const proxy = new Headers({host:'localhost:3001','x-forwarded-host':'demo.example.org, internal','x-forwarded-proto':'https, http'})
  const asset = (url, headers) => previewImage(previewOrigin(url,headers))
  assert.equal(asset(undefined,proxy),'https://demo.example.org/og-card-v2.png')
  assert.equal(asset('https://share.example.org/site?q=1',proxy),'https://share.example.org/og-card-v2.png')
  assert.equal(asset('',new Headers({host:'localhost:3001'})),'http://localhost:3001/og-card-v2.png')
  assert.equal(asset(undefined,new Headers({host:'example.org','x-forwarded-host':'user@bad.org'})),'https://example.org/og-card-v2.png')
  assert.equal(asset(),'/og-card-v2.png')
  for(const url of ['https://user:password@example.org','file:///tmp','javascript:alert(1)']){
    assert.throws(()=>asset(url,proxy), /SITE_URL/)
  }
})
