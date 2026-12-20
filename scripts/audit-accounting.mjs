import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import './node-hooks.mjs'
const {runSimulation:run,defaults}=await import('../src/engine/simulator.ts')
const {run81ScenarioGrid:grid}=await import('../src/engine/grid.ts')
const {presets}=await import('../src/lib/scenario.ts')
const {labs}=await import('../src/engine/types.ts')
const {entities:e}=JSON.parse(readFileSync('inputs.json','utf8'))
const offline=runInNewContext(readFileSync('Simulator.html','utf8').split('<script>')[1].split('// The offline page needs no server')[0]+'\n({runSimulation,run81ScenarioGrid})')
// Deliberately recompute the accounting identities outside the engine.
const values={spacex:2070,google:3440,openai:1250,anthropic:2070}
const spread={spacex:0.005,google:-0.01,openai:0.025,anthropic:0.01}
let n=0,maxError=0,labQuarters=0,above=0,distressed=0,issue=''
function check(x,y,key) {
  const error=Math.abs(x-y)
  if(error>maxError){maxError=error;issue=key}
  if(!(error<=1e-12*Math.max(1,Math.abs(x),Math.abs(y))))throw Error(key+' differs '+x+' '+y)
}
function parity(source,embedded) {
  if(typeof source==='number') return check(source,embedded,'offline result')
  if(!source||typeof source!=='object') return assert.equal(source,embedded)
  assert.equal(Array.isArray(source),Array.isArray(embedded))
  assert.deepEqual(Object.keys(source),Object.keys(embedded))
  for(const key of Object.keys(source))parity(source[key],embedded[key])
}

function inspect(a,v) {
  n++
  const q=a.quarters
  assert.equal(q.length,40)
  const npv=Object.fromEntries(labs.map(i=>[i,0]))
  let isDistressed=false
  for (const [idx,t] of q.entries()) {
    const sum=f=>labs.reduce((r,i)=>r+f(t.labs[i]),0)
    check(sum(s=>s.leaseExpense),t.labs.spacex.leaseRevenue,'leases')
    check(sum(s=>s.netEarth),sum(s=>s.openingEarth),'physical GW')
    check(sum(s=>s.share),1,'share')
    if(idx>=4){
      const initial=labs.reduce((x,k)=>x+q[3].labs[k].earth,0)
      const cap=initial*(v.earth_ceiling_2035_gw/initial)**((t.q-4)/32)
      check(t.earthCeiling,cap,'earth trajectory')
      const pool=Math.max(0,cap-sum(s=>s.openingEarth-s.retiredGW))
      check(t.earthPool,pool,'available grid')
      assert.ok(sum(s=>s.earthAdditions)<=pool+1e-10)
    }
    for(const i of labs){
      labQuarters++
      const b=t.labs[i],prev=idx?q[idx-1].labs[i]:a.initial[i]
      const merged=t.merged&&i==='spacex'
      const close=merged&&!q[idx-1]?.merged
      const cash=prev.cash+(close?45.447:0), debt=prev.debt+(close?9.523:0)+b.apolloIssued
      const z=q.slice(Math.max(0,idx-3),idx+1)
      const trailing=z.reduce((r,x)=>r+x.labs[i].preTaxProfit+x.labs[i].depreciation+x.labs[i].interest,0)*4/z.length
      check(b.ebitdaTTM,trailing,'ttm')
      const prior=idx?prev:b
      const buffer=prior.opex+prior.leaseExpense+prior.interest
      check(b.buffer,buffer,'buffer')
      assert.ok(b.cash>=b.buffer)
      check(b.equityRoom,(values[i]+(merged?1000*e.tesla.financials.market_cap_t.value:0))*0.025/4,'equity')
      const allowed=Math.max(0,Math.min(b.creditLimit,3*trailing-(debt-cash)))
      check(b.debtRoom,allowed,'debt headroom')
      check(b.buildBudget,Math.max(0,b.operatingCashFlow)+0.3*Math.max(0,cash-buffer)+b.debtRoom+b.equityRoom,'budget')
      assert.ok(b.draw<=allowed+1e-10&&b.equityIssued<=b.equityRoom+1e-10)
      if (b.draw>1e-10)check(b.equityIssued,b.equityRoom,'equity first')
      check(b.debt,debt+b.draw-b.apolloPrincipal-b.repayment,'debt')
      check(b.operatingCashFlow,b.preTaxProfit+b.depreciation-b.tax,'cash flow')
      check(b.cash-b.fundingGap,cash-prev.fundingGap+b.operatingCashFlow-b.capex+b.apolloCredit+b.equityIssued+b.draw-b.repayment-b.apolloPrincipal,'cash')
      check(b.netPPE,prev.netPPE+b.capex-b.depreciation,'PP&E')
      check(b.nol,prev.nol+b.nolCreated-b.nolUsed,'NOL')
      check(b.equipmentCredit,prev.equipmentCredit+b.apolloIssued-b.apolloCredit,'equipment')
      check(b.apolloBalance,prev.apolloBalance+b.apolloIssued-b.apolloPrincipal,'principal')
      npv[i]+=b.fcf/Math.pow(1+v.lab_wacc_base/100+spread[i],t.q/4)
      check(b.npv,npv[i],'npv')
      if (b.fundingGap>0) {check(b.cash,b.buffer,'arrears');isDistressed=true}
    }
  }
  assert.equal(a.distressed,isDistressed)
  if(isDistressed)distressed++
  if(a.peakNetDebtToEbitda>3)above++
}
for(const p of presets)for(const earth_allocation_rule of [1,0])for(const apollo_lease_treatment of [0,1]){
  const x={...p.overrides,earth_allocation_rule,apollo_lease_treatment}
  const main=run(x,p.entity_mode), v={...defaults,...x}
  assert.equal(v.net_debt_ebitda_limit,3)
  assert.equal(v.equity_pct,2.5)
  inspect(main,v)
  parity(main,offline.runSimulation(x,p.entity_mode))
  const g=grid(x,p.entity_mode)
  for (const {axes} of g.scenarios) {
    const inputs={...v,...axes}
    inspect(run(inputs,p.entity_mode),inputs)
  }
  parity(g,offline.run81ScenarioGrid(x,p.entity_mode))
}
assert.equal(n,1968)
console.log('PASS · 6 presets × 2 Earth rules × 2 Apollo choices × (1 selected run + 81 scenarios)')
console.log(n+' runs, '+n*40+' quarters, '+labQuarters+' lab-quarters')
console.log('24 selected full ledgers and 24 complete grid summaries match the offline engine.')
console.log('Largest absolute numeric residual '+maxError+' ('+issue+').')
console.log(distressed+' distressed runs. '+above+' runs with realized SpaceX peak leverage above 3×.')
console.log('All new draws stayed within the opening 3× borrowing test and line limits.')
