import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import data from '../../../data/inputs.json'
import { defaults, fixedOpEx, runSimulation } from '../simulator'
import { correlatedShocks, mulberry32 } from '../prng'
import { run81ScenarioGrid } from '../grid'
import { drawRaceInputs, runMonteCarlo } from '../montecarlo'
import { labs, type Mode, type Parameters, type Run } from '../types'
import { controls, decode, encode, selectPreset, sliderSteps } from '../../lib/scenario'

const cases=data.presets
const {spacex,google,anthropic,openai,tesla}=data.entities
const runCase=(n:number)=>runSimulation(cases[n].overrides,cases[n].entity_mode as Mode)

export function acceptance(it:(name:string,check:()=>void)=>void) {
  it('uses identical v2.3.2 inputs, Q3 balances with Anthropic IPO proceeds and year-end operating volumes',()=>{
    assert.equal(readFileSync('data/inputs.json').equals(readFileSync('inputs.json')),true)
    const {initial}=runSimulation()
    const expected={
      spacex:[spacex.compute_and_orbital.guided_gw_2026q4.value,89.855,38.844,0.06],
      google:[google.compute_and_distribution.energized_gw_2026q4.value,265.098,126.118,0.366],
      openai:[openai.compute_and_distribution.energized_gw_2026q4.value,100,0,0.228],
      anthropic:[anthropic.compute_and_policy.own_energized_gw_2026q4.value,232.351,6.2,0.346]
    }
    assert.equal(data.schema_version,'2.3.2')
    assert.equal(JSON.parse(readFileSync('package.json','utf8')).version,data.schema_version)
    assert.equal(data.horizon.balance_sheet_date,'2026-09-30')
    assert.equal(anthropic.financials.cash_and_st_investments_q3_b.value,131.845)
    assert.equal(anthropic.financials.pro_forma_cash_post_ipo_b.value,232.351)
    assert.equal(initial.spacex.apolloBalance,0)
    const sx=spacex.compute_and_orbital
    const funded=(data.calibration.capex_plan_b_2027.spacex+spacex.financials.apollo_gpu_lease_facility_b.value)/sx.terrestrial_cost_per_watt_usd.value
    assert.ok(Math.abs(sx.funded_build_ceiling_2027_gw.value-funded)<1e-12)
    assert.equal(sx.guided_gw_2027q4.value,sx.guided_gw_2026q4.value+sx.guided_incremental_gw_2027.value)
    assert.ok(Math.abs(runSimulation().quarters[3].labs.spacex.earth-9.10)<1e-8)
    assert.equal(initial.anthropic.earth,1.6)
    assert.equal(initial.anthropic.earth+data.calibration.contract_gw,anthropic.compute_and_policy.energized_gw_2026q4.value)
    for(const lab of labs) {
      const s=initial[lab]
      assert.deepEqual([s.earth,s.cash,s.debt,s.share],expected[lab])
      assert.equal(s.orbital,0)
    }
  })

  for(const {overrides,entity_mode,id} of cases) it('checks every quarter of 1 + 81 + 1,000 runs for '+id,()=>{
    const mode=entity_mode as Mode
    let checked=0
    const expectedDistressed:number[]=[]
    function inspect(run:Run) {
      if(!Number.isFinite(run.gwShare)||run.quarters.length!==40||run.final.label!=='2036Q4') throw Error('Invalid run summary')
      let previous=run.initial
      let wasMerged=false,distressed=false
      let maxLeverage:number|null=null
      for(const q of run.quarters) {
        let share=0,transfer=0,leaseBalance=0,delivered=0
        for(const n of Object.values(q)) if(typeof n==='number'&&!Number.isFinite(n)) throw Error(q.label+' non-finite quarter')
        for(const id of labs) {
          const s=q.labs[id]
          if(!Object.values(s).every(Number.isFinite)||s.share<0||s.share>1||s.earth<0||s.orbital<0||s.netEarth<0||s.cash<s.buffer||s.debt<0||s.fundingGap<0||s.nol<0||s.netPPE<0)
            throw Error(q.label+' invalid physical or financial state for '+id)
          if(s.cashCapex>s.spendable+1e-8||s.spendable>s.buildBudget+1e-8||Math.abs(s.tax-0.21*Math.max(0,s.preTaxProfit-s.nolUsed))>1e-8)
            throw Error(q.label+' invalid funding or tax for '+id)
          const last=previous[id]
          const close=id==='spacex' && q.merged && !wasMerged
          const cashChange=s.fcf+s.financingFlow+(close?tesla.financials.cash_and_investments_b.value:0)
          const debtChange=s.apolloIssued+s.financingFlow-s.equityIssued+(close?tesla.financials.total_debt_and_leases_b.value:0)
          const reconciles=(delta:number)=>Math.abs(delta)<=1e-8
          if(!reconciles(s.cash-s.fundingGap-last.cash+last.fundingGap-cashChange) ||
             !reconciles(s.debt-last.debt-debtChange) ||
             !reconciles(s.equipmentCredit-last.equipmentCredit-s.apolloIssued+s.apolloCredit) ||
             !reconciles(s.netPPE-last.netPPE-s.capex+s.depreciation) ||
             !reconciles(s.nol-last.nol-s.nolCreated+s.nolUsed) ||
             !reconciles(s.fcf-s.preTaxProfit+s.tax-s.depreciation+s.cashCapex) ||
             !reconciles(s.leaseExpense-s.leasedIn*q.leasePrice) ||
             !reconciles(s.cumulativeEquity-last.cumulativeEquity-s.equityIssued) ||
             !reconciles(s.openingEarth-last.earth-(close?0.4:0)) ||
             !reconciles(s.earth-s.openingEarth+s.retiredGW-s.earthAdditions) ||
             !reconciles(s.refreshDue-s.refreshGW-s.retiredGW) ||
             s.repayment>Math.max(0,s.fcf-s.apolloPrincipal)+1e-8 ||
             s.draw>s.debtRoom+1e-8 || s.equityIssued>s.equityRoom+1e-8 ||
             (s.draw>1e-8 && s.equityIssued+1e-8<s.equityRoom) ||
             (s.kO>=s.kE && s.orbitalAdditions>1e-8 && s.earthAdditions+1e-8<s.fundedEarth) ||
             (s.kO<s.kE && s.earthAdditions>1e-8 && s.orbitalAdditions+1e-8<s.fundedOrbit))
            throw Error(q.label+' ledger or allocation mismatch for '+id)
          if(s.fundingGap>0) {
            assert.equal(s.cash,s.buffer)
            distressed=true
          }
          if(id==='spacex'&&s.ebitdaTTM>0) {
            const leverage=(s.debt-s.cash)/s.ebitdaTTM
            if(maxLeverage===null||leverage>maxLeverage)maxLeverage=leverage
          }
          leaseBalance+=s.leaseRevenue-s.leaseExpense
          delivered+=s.additions+s.refreshGW
          share+=s.share
          transfer+=s.openingEarth-s.netEarth
        }
        if(Math.abs(leaseBalance)>1e-8||q.cumulativeContractPaid>120.5+1e-8||delivered>q.tsmcCapacity+Math.min(q.terafab,q.labs.spacex.additions+q.labs.spacex.refreshGW)+1e-8)
          throw Error(q.label+' lease or chip conservation')
        if(labs.reduce((t,id)=>t+q.labs[id].earthAdditions,0)>q.earthPool+1e-8) throw Error(q.label+' grid overspent')
        if(q.jevons>1.35||q.sigma<0||q.sigma>1||(q.q===1&&q.tam!==65)) throw Error(q.label+' invalid demand')
        if(Math.abs(1-share)>1e-6||Math.abs(transfer)>1e-6) throw Error(q.label+' conservation')
        previous=q.labs
        wasMerged=q.merged
        checked++
      }
      assert.equal(run.distressed,distressed)
      assert.equal(run.peakNetDebtToEbitda,maxLeverage)
      // First the baseline, then the 81 grid cells, followed by one-based MC indices.
      if(checked>82*40&&distressed)expectedDistressed.push(checked/40-82)
    }
    inspect(runSimulation(overrides,mode))
    const grid=run81ScenarioGrid(overrides,mode,inspect)
    assert.equal(new Set(grid.scenarios.map(x=>JSON.stringify(x.axes))).size,81)
    const mc=runMonteCarlo(overrides,mode,20261219,inspect)
    assert.equal(checked,40*(1+81+1000))
    assert.equal(Object.values(mc.histogram).reduce((a,b)=>a+b,0),1000)
    assert.deepEqual(mc.distressedRuns,expectedDistressed)
    assert.equal(mc.bands.length,40)
    for(const b of mc.bands) assert.equal(b.p10>=0&&b.p10<=b.p50&&b.p50<=b.p90&&b.p90<=1,true)
  })

  it('all 52 parameters independently change a real result at their endpoints',()=>{
    assert.equal(new Set(controls.map(x=>x.id)).size,52)
    assert.equal(controls.filter(c=>c.tier==='basic').length,6)
    assert.equal(controls.filter(c=>c.tier==='advanced').length,46)
    for(const {overrides} of cases) for(const c of controls) {
      const value=(overrides as Partial<Parameters>)[c.id]
      if(value!==undefined) assert.ok(sliderSteps(c,c.default).includes(value),c.id+' outside slider range')
    }
    for(const {id,min,max} of controls) {
      const mode=/^(tesla_|merger_|physical_data)/.test(id)?'merged':'standalone'
      // A supply cap needs tight supply. A Q24 freeze needs demand for external funds.
      const common:Partial<Parameters>={}
      if(id==='capital_market_freeze_severity') common.capital_market_freeze_quarter=1
      if(id==='capital_market_freeze_quarter') Object.assign(common,{
        earth_grid_growth_cap:75,enterprise_wtp_share:5,capital_market_freeze_severity:95,
        jevons_price_elasticity:0.5,global_knowledge_wage_pool_t:35
      })
      if(id==='tesla_terafab_relief_gw_2030'||id==='tsmc_hbm_foundry_cap_gw') common.earth_grid_growth_cap=75
      if(id==='tesla_terafab_relief_gw_2030') Object.assign(common,{tsmc_hbm_foundry_cap_gw:15,earth_ceiling_2035_gw:130})
      const [a,b]=[min,max].map(value=>runSimulation({...common,[id]:value},mode))
      const outcomes=['earth','orbital','share','capability','npv','fcf','cash','revenue'] as const
      const changed=a.quarters.some((q,j)=>labs.some(i=>outcomes.some(k=>Math.abs(q.labs[i][k]-b.quarters[j].labs[i][k])>1e-9)))
      assert.ok(changed,id)
    }
  })

  it('SpaceX loses over 60% of each honest bear grid',()=>{
    const grid=run81ScenarioGrid(cases[2].overrides)
    assert.equal(grid.total,81)
    for(const wins of [grid.capabilityWins,grid.revenueWins]) assert.ok(1-wins/grid.total>0.6)
  })
  it('closes once with six quarters of drag and distinguishes missing leads from earlier ones',()=>{
    const baseline=runCase(0),merged=runCase(5)
    assert.deepEqual([baseline.flipYear,merged.flipYear],[2032,2031])
    assert.deepEqual(merged.quarters.slice(0,3),baseline.quarters.slice(0,3))
    assert.deepEqual(merged.quarters.filter(q=>q.integration<1).map(q=>q.q),[4,5,6,7,8,9])
    const sx=merged.final.labs.spacex
    assert.ok(Math.abs(sx.debt-sx.creditDrawn-merged.initial.spacex.debt-tesla.financials.total_debt_and_leases_b.value)<1e-8)
    const tight={orbital_delay_years:4,earth_ceiling_2035_gw:130,faa_launch_spectrum_cap:500}
    assert.deepEqual([runSimulation(tight).flipYear,runSimulation(tight,'merged').flipYear],[null,2032])
  })
  it('retains fixed cost references without charging overhead already in operating margins twice',()=>{
    const {spacex,openai,anthropic}=fixedOpEx
    assert.deepEqual([spacex,openai,anthropic],[4.5,4,2.5])
    assert.ok(!('merged' in fixedOpEx) && !('google' in fixedOpEx))
    for(const run of [runCase(0),runCase(5)]) for(const q of run.quarters) {
      const fixed={spacex,google:0,openai,anthropic}
      for(const id of labs) {
        const s=q.labs[id]
        assert.ok(Math.abs(s.opex-0.22*q.tam*s.share-fixed[id])<1e-9)
      }
    }
  })
  it('repeats the entire 1,000-run distribution bit for bit',()=>{
    const first=runMonteCarlo({},'standalone',20261219)
    const second=runMonteCarlo({},'standalone',20261219)
    assert.equal(first.total,1000)
    assert.equal(JSON.stringify(first),JSON.stringify(second))
    assert.notDeepEqual(runMonteCarlo({},'standalone',42).bands,first.bands)
  })
  it('clips all six race shocks to the live slider limits and tracks their specified distributions',()=>{
    const keys=['starship_launches_2028','orbital_mw_per_flight','faa_launch_spectrum_cap',
      'orbital_cost_per_watt_usd','earth_ceiling_2035_gw','google_2026_gw'] as const
    const {log_sigma,normal_sigma}=data.calibration.race_shocks
    assert.deepEqual(log_sigma,{starship_launches_2028:0.4,faa_launch_spectrum_cap:0.55,orbital_cost_per_watt_usd:0.30})
    assert.deepEqual(normal_sigma,{orbital_mw_per_flight:1.5,earth_ceiling_2035_gw:18,google_2026_gw:1.5})
    const sigma={...log_sigma,...normal_sigma}
    const draw=drawRaceInputs(20261219),repeat=drawRaceInputs(20261219)
    const samples=Array.from({length:3000},()=>draw(defaults))
    assert.deepEqual(Object.keys(samples[0]).sort(),[...keys].sort())
    assert.notDeepEqual(samples[0],drawRaceInputs(42)(defaults))
    for(const sample of samples) assert.deepEqual(sample,repeat(defaults))
    const exposure={starship_launches_2028:1,orbital_mw_per_flight:0,faa_launch_spectrum_cap:0.6,
      orbital_cost_per_watt_usd:-0.5,earth_ceiling_2035_gw:0,google_2026_gw:0}
    const standardized=(key:typeof keys[number])=>samples.map(row=>
      (key in log_sigma?Math.log(row[key]/defaults[key]):row[key]-defaults[key])/sigma[key])
    // Clipping slightly attenuates the latent correlations. Check the shared
    // launch factor as well as independence of the remaining shocks.
    for(const [index,a] of keys.entries()) for(const b of keys.slice(index+1)) {
      const x=standardized(a),y=standardized(b)
      const product=x.reduce((sum,value,n)=>sum+value*y[n],0)/x.length
      assert.ok(Math.abs(product-exposure[a]*exposure[b])<0.08,a+' vs '+b)
    }
    for(const key of keys) {
      const {min,max}=controls.find(c=>c.id===key)!
      const low=drawRaceInputs(42),high=drawRaceInputs(42)
      let hitMin=false,hitMax=false
      for(let n=0;n<100;n++){
        const a=low({...defaults,[key]:min})[key],b=high({...defaults,[key]:max})[key]
        assert.ok(min<=a&&a<=b&&b<=max,key)
        if(a===min)hitMin=true
        if(b===max)hitMax=true
      }
      assert.ok(hitMin&&hitMax,key)
      const values=samples.map(row=>row[key]).sort((a,b)=>a-b)
      assert.ok(values.every(v=>v>=min&&v<=max),key)
      // For a standard normal, the 16th and 84th percentiles are about ±1σ.
      for(const z of [-1,0,1]){
        const value=values[1500+z*1020]
        const difference=key in log_sigma?Math.log(value/defaults[key]):value-defaults[key]
        assert.ok(Math.abs(difference/sigma[key]-z)<0.1,key)
      }
    }
  })
  it('uses all six shocks on the simulated paths without disturbing the original delay stream',()=>{
    const seed=20261219,race=drawRaceInputs(seed),legacy=correlatedShocks(seed)
    let limited=0,uncapped=0,paths=0
    runMonteCarlo({},'standalone',seed,run=>{
      const p=race(defaults)
      const start=5+Math.round(4*Math.max(0,Math.min(4,defaults.orbital_delay_years+0.75*legacy().shocks[4])))
      assert.equal(run.initial.google.earth,p.google_2026_gw)
      assert.ok(Math.abs(run.quarters[35].earthCeiling-p.earth_ceiling_2035_gw)<1e-9)
      for(const {q,labs:{spacex:s}} of run.quarters) {
        const demand=q<start?0:p.starship_launches_2028*(1+defaults.starship_cadence_cagr/100)**((q-start)/4)
        const launches=Math.min(demand,p.faa_launch_spectrum_cap)
        if(demand>launches)limited++
        else if(demand>0)uncapped++
        assert.ok(Math.abs(s.orbitalPlan-launches*p.orbital_mw_per_flight/4000)<1e-9)
        assert.ok(Math.abs(s.orbitalCapex-s.orbitalAdditions*p.orbital_cost_per_watt_usd)<1e-9)
      }
      paths++
    })
    assert.equal(paths,1000)
    assert.ok(limited>0&&uncapped>0)
  })
  it('responds to the allocation and Apollo toggles and both starting Google power and the global Earth ceiling',()=>{
    const score=(values:Partial<Parameters>)=>runMonteCarlo(values,'standalone',20261219)
    const guided=score({}),inside=score({apollo_lease_treatment:1})
    const existing=score({earth_allocation_rule:0}),both=score({earth_allocation_rule:0,apollo_lease_treatment:1})
    const google=score({google_2026_gw:8}),ceiling=score({earth_ceiling_2035_gw:130})
    assert.deepEqual([guided,inside,existing,both].map(mc=>[mc.capabilityWins,mc.revenueWins]),
      [[968,948],[870,744],[856,730],[714,510]])
    for(const key of ['capabilityWins','revenueWins'] as const){
      for(const mc of [guided,inside,existing,both,google,ceiling])assert.ok(mc[key]>0&&mc[key]<mc.total)
      assert.ok(guided[key]>inside[key]&&existing[key]>both[key])
      assert.ok(guided[key]>existing[key]&&inside[key]>both[key])
      assert.ok(guided[key]>google[key]&&guided[key]>ceiling[key])
    }
  })
  it('retains a chance of loss in every shipped preset with contested grid cases',()=>{
    for(const {id,overrides,entity_mode} of cases){
      const grid=run81ScenarioGrid(overrides,entity_mode as Mode)
      if(grid.contested===0)continue
      const mc=runMonteCarlo(overrides,entity_mode as Mode,20261219)
      for(const wins of [mc.capabilityWins,mc.revenueWins])assert.ok(wins>0&&wins<mc.total,id)
    }
  })
  it('flags exactly the Monte Carlo paths with unpaid bills, even if they recover before 2036',()=>{
    const stress={equity_pct:0,opensource_chinese_margin_crush:75,spacex_lease_margin_threshold:75,
      quarterly_customer_churn:2,global_knowledge_wage_pool_t:35}
    const distressed:number[]=[]
    let index=0,recoveries=0
    const mc=runMonteCarlo(stress,'standalone',20261219,run=>{
      index++
      const unpaid=run.quarters.some(q=>labs.some(i=>q.labs[i].fundingGap>0&&q.labs[i].cash===q.labs[i].buffer))
      assert.equal(run.distressed,unpaid)
      if(unpaid){
        distressed.push(index)
        if(labs.every(i=>run.final.labs[i].fundingGap===0))recoveries++
      }
    })
    assert.ok(distressed.length>0&&distressed.length<index&&recoveries>0)
    assert.deepEqual(mc.distressedRuns,distressed)
    assert.equal(index,1000)
    assert.equal(Object.values(mc.histogram).reduce((total,n)=>total+n,0),index)
  })
  it('keeps presets, deliberate resets, comparison mode and custom seeds through URL round trips',()=>{
    for(const p of cases) {
      const state=selectPreset(p.id)
      assert.deepEqual(decode(encode(state)),state)
      state.mode='delta'
      state.seed=0
      for(const control of controls) {
        const stops=sliderSteps(control,state.values[control.id])
        assert.ok([control.min,control.default,control.max].every(n=>stops.includes(n)))
        state.values[control.id]=control.default
      }
      assert.deepEqual(decode(encode(state)),state)
    }
  })
  it('rejects impossible dates, unknown modes, non-finite values and invalid seeds in links',()=>{
    const invalid=decode('?mode=unknown&preset=unknown&merger_close_quarter=4.5&seed=-1&google_2026_gw=Infinity&earth_ceiling_2035_gw=97&apollo_lease_treatment=2')
    assert.deepEqual(invalid,selectPreset('neutral_baseline'))
    for(const p of controls) {
      for(const n of [p.min,p.default,p.max]){
        const custom=selectPreset('spacex_tesla_merged')
        custom.values[p.id]=n
        assert.deepEqual(decode(encode(custom)),custom)
      }
    }
  })
  it('limits the freeze to four quarters and starts orbital deployment on schedule',()=>{
    const run=runSimulation({capital_market_freeze_quarter:3,capital_market_freeze_severity:60,orbital_delay_years:1.5})
    assert.equal(run.quarters.find(q=>q.labs.spacex.orbital>0)?.q,11)
    const reduced:number[]=[]
    for(const q of run.quarters) {
      const frozen=q.q>=3&&q.q<=6
      for(const i of labs) {
        const s=q.labs[i],last=q.q===1?run.initial[i]:run.quarters[q.q-2].labs[i]
        const sales=65*run.initial[i].share+(i==='spacex'?7+5.5:i==='google'?95:0)
        const fullLine=data.calibration.credit_base_b[i]*(s.revenue/sales)**0.30
        const headroom=Math.max(0,3*s.ebitdaTTM-last.debt-s.apolloIssued+last.cash)
        const available=Math.min(fullLine*(frozen?0.4:1),headroom)
        assert.ok(Math.abs(s.debtRoom-available)<1e-8)
        if(s.creditLimit<fullLine-1e-8) reduced.push(q.q)
      }
    }
    assert.deepEqual([...new Set(reduced)],[3,4,5,6])
  })
  it('matches the two specified latent correlations and the freeze distribution',()=>{
    const next=correlatedShocks(20261219), n=20000
    let xy=0,uv=0
    const counts=Array.from({length:14},()=>0)
    for(let j=0;j<n;j++){
      const {shocks:[x,y,u,v],freeze}=next()
      xy+=x*y;uv+=u*v
      if(freeze){
        assert.ok(freeze>=3 && freeze<=16 && Number.isInteger(freeze))
        counts[freeze-3]++
      }
    }
    assert.ok(Math.abs(xy/n+0.35)<0.025)
    assert.ok(Math.abs(uv/n-0.40)<0.025)
    assert.ok(Math.abs(counts.reduce((a,b)=>a+b,0)/n-0.20)<0.015)
    assert.ok(counts.every(count=>count>180 && count<400))
  })
  it('remains finite under 2,000 endpoint combinations in both modes, including shortfalls and recovery',()=>{
    const next=mulberry32(0)
    let distressed=0,recovered=0
    for(let i=0;i<2000;i++){
      const p:Partial<Parameters>={}
      for(const c of controls) p[c.id]=(i<=3?i%2:next()>0.5)?c.min:c.max
      const run=runSimulation(p,i%4<2?'merged':'standalone')
      let flagged=false
      for(const q of run.quarters){
        let total=0
        for(const id of labs){
          const s=q.labs[id]
          assert.ok(Object.values(s).every(Number.isFinite))
          assert.ok(s.earth>=0 && s.orbital>=0 && s.netEarth>=0 && s.share>=0 && s.share<=1 && s.cash>=s.buffer && s.fundingGap>=0 && (s.fundingGap===0 || s.cash===s.buffer))
          const prior=q.q===1?run.initial[id]:run.quarters[q.q-2].labs[id]
          const atClose=id==='spacex'&&q.merged&&q.q===p.merger_close_quarter
          const opening=prior.cash+(atClose?tesla.financials.cash_and_investments_b.value:0)
          const resources=0.30*Math.max(0,opening-s.buffer)+Math.max(0,s.operatingCashFlow)+s.debtRoom+s.equityRoom
          assert.ok(Math.abs(s.buildBudget-resources)<1e-8)
          assert.ok(Math.abs(s.cash-s.fundingGap-opening+prior.fundingGap-s.fcf-s.financingFlow)<1e-8)
          if(s.fundingGap>0) flagged=true
          if(s.fundingGap>1e-6) {
            assert.ok(s.cashCapex<1e-8 && s.draw===s.debtRoom && s.equityIssued===s.equityRoom)
          }
          if(prior.fundingGap>1e-6) {
            distressed++
            if(s.cashCapex>1e-6) recovered++
          }
          total+=s.share
        }
        assert.ok(Math.abs(total-1)<1e-6)
      }
      assert.equal(run.distressed,flagged)
    }
    assert.ok(distressed>0 && recovered>0)
  })
}
