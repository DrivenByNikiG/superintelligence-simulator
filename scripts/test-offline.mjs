// Offline interaction unit tests using small test doubles. No browser or network required.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {test} from 'node:test'
import {respond} from './serve-offline.mjs'
const page=readFileSync('Simulator.html','utf8')
const code=page.split('<script>')[1].split('</script>')[0]
const data=JSON.parse(readFileSync('inputs.json','utf8'))
const reference=JSON.parse(readFileSync('preset-results.json','utf8'))
const body=code.split('// The offline page needs no server')[0]
const engine=runInNewContext(body+'\n({runSimulation,run81ScenarioGrid,runMonteCarlo,defaults,data,fixedOpEx})',{},{filename:'Simulator.html'})
// libm can round exponentiation a few ulps differently on Linux and macOS.
// Use relative tolerance for continuous values, with an absolute floor near zero.
// Keep discrete outcomes, indices, keys and array lengths exact, even in nested data.
const tolerance=1e-12
function near(actual,expected,label){
  const allowed=tolerance*Math.max(1,Math.abs(actual),Math.abs(expected))
  assert.ok(Number.isFinite(actual)&&Number.isFinite(expected)&&Math.abs(actual-expected)<=allowed,
    label+' expected '+expected+', got '+actual+' (tolerance '+allowed+')')
}
const discrete=new Set(['q','year','flipYear','clearSpaceX','contested','clearRival','capabilityWins','revenueWins','seed','total'])
function parity(actual,expected,path='result',integer=false){
  if(typeof expected==='number'&&!integer)return near(actual,expected,path)
  if(expected===null||typeof expected!=='object')return assert.equal(actual,expected,path)
  assert.ok(actual&&typeof actual==='object',path)
  assert.equal(Array.isArray(actual),Array.isArray(expected),path)
  if(Array.isArray(expected))assert.equal(actual.length,expected.length,path+'.length')
  assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),path+' keys')
  for(const [key,value] of Object.entries(expected)){
    parity(actual[key],value,path+'.'+key,integer||discrete.has(key)||key==='histogram'||key==='distressedRuns')
  }
}
function mount(width=850,search='',base='file:///Simulator.html'){
  const elements=new Map(), timers=new Map(), downloads=[]
  let id=0, copied='', words=[]
  class Element {
    style={}
    children=[]
    clientWidth=width
    contents=''
    set innerHTML(html){
      this.contents=html
      this.children=Array.from(html.matchAll(/<button\b/g),()=>new Element())
      for(const [,name] of html.matchAll(/\bid="([^"]+)"/g))elements.set(name,new Element())
      for(const [,name,value] of html.matchAll(/<output id="([^"]+)"[^>]*>([^<]*)<\/output>/g))byId(name).textContent=value
      for(const [,name,value] of html.matchAll(/<input id="([^"]+)"[^>]*? value="([^"]+)"/g))byId(name).value=value
    }
    get innerHTML(){return this.contents}
    setAttribute(key,n){this[key]=n}
    querySelector(key){return key.startsWith('#')?byId(key.slice(1)):this[key]??=new Element()}
    clientHeight=216
    offsetWidth=195
    offsetHeight=86
    open=false
    showModal(){this.open=true}
    close(){this.open=false}
    focus(){this.focused=true}
    scrollIntoView(){this.scrolled=true}
    remove(){}
  }
  function byId(name){return elements.get(name)??null}
  const body=new Element()
  body.innerHTML=page.split('<script>')[0]
  body.appendChild=()=>{}
  const document={body,getElementById:byId,createElement(tag){
    const e=new Element()
    if(tag==='canvas'){
      const ctx=new Proxy({measureText:t=>({width:t.length*9}),fillText:text=>words.push(text)},{get:(obj,key)=>obj[key]??(()=>{})})
      e.getContext=()=>ctx
      e.toBlob=(cb,mime)=>{
        assert.equal(e.width,1200);assert.equal(e.height,675);assert.equal(mime,'image/png')
        cb(new Blob([],{type:mime}))
      }
    }
    if(tag==='a')e.click=()=>{downloads.push(e.download);URL.revokeObjectURL(e.href)}
    return e
  }}
  const context={document,URLSearchParams,URL,Blob,location:new URL(base+search),
    navigator:{clipboard:{writeText:s=>{copied=s}}},history:{replaceState(){}},
    setTimeout:fn=>{timers.set(++id,fn);return id},clearTimeout:k=>timers.delete(k),
    addEventListener(){},console}
  context.window=context
  runInNewContext(code,context,{filename:'Simulator.html'})
  return {byId,downloads,words,link:()=>copied,click:(name,n)=>byId(name).children[n].onclick(),flush(){
    for(const [key,fn] of [...timers]){timers.delete(key);fn()}
  }}
}
test('the standalone engine reproduces every saved opening and closing ledger, grid split and seeded Monte Carlo summary',()=>{
  // Tiny cross-platform differences are acceptable. Significant changes, altered
  // sample identifiers and missing fields must still fail parity.
  parity([{cash:1000+5e-10}],[{cash:1000}])
  assert.throws(()=>parity([{cash:1000+2e-9}],[{cash:1000}]),assert.AssertionError)
  assert.throws(()=>parity({distressedRuns:[1+1e-13]},{distressedRuns:[1]}),assert.AssertionError)
  assert.throws(()=>parity({},{cash:1}),assert.AssertionError)
  assert.equal(reference.length,data.presets.length)
  for(const [index,{id,overrides,entity_mode:mode}] of data.presets.entries()){
    const saved=reference[index]
    assert.equal(saved.id,id)
    assert.equal(saved.mode,mode)
    const run=engine.runSimulation(overrides,mode)
    const grid=engine.run81ScenarioGrid(overrides,mode)
    parity(run.quarters[0],saved.audit.openingQuarter,id+'.opening')
    for(const key of ['final','gwShare','flipYear','peakNetDebtToEbitda','distressed'])
      parity(run[key],saved[key],id+'.'+key,discrete.has(key))
    for(const key of ['clearSpaceX','contested','clearRival','capabilityWins','revenueWins','total'])
      assert.equal(grid[key],saved[key],id+'.'+key)
    assert.equal(grid.clearSpaceX+grid.contested+grid.clearRival,81)
    parity(engine.runMonteCarlo(overrides,mode),saved.monteCarlo,id+'.monteCarlo')
  }
})

test('v2.3.2 embeds the same calibrated inputs, post-IPO cash and both Apollo treatments',()=>{
  assert.equal(data.schema_version,'2.3.2')
  const ark=data.presets.find(p=>p.id==='ark_benchmark').overrides
  assert.equal(ark.starship_launches_2028,160)
  assert.equal(ark.orbital_cost_per_watt_usd,32)
  assert.equal(engine.defaults.net_debt_ebitda_limit,3)
  assert.equal(engine.defaults.equity_pct,2.5)
  assert.equal(engine.defaults.earth_allocation_rule,1)
  assert.equal(engine.defaults.apollo_lease_treatment,0)
  assert.equal(engine.data.calibration.earth_power_opex_usd_per_watt_year,0.70)
  for(const [id,min,base,max] of [
    ['orbital_mw_per_flight',4,6,20],['starship_launches_2028',50,100,500],
    ['faa_launch_spectrum_cap',500,3000,10000],['orbital_cost_per_watt_usd',15,42,100],
    ['earth_ceiling_2035_gw',55,85,130]
  ]){
    const setting=engine.data.default_parameters.find(p=>p.id===id)
    assert.deepEqual([setting.min,engine.defaults[id],setting.max],[min,base,max],id)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(engine.data)),data)
  assert.deepEqual(JSON.parse(readFileSync('data/inputs.json','utf8')),data)
  assert.ok(!('google' in engine.fixedOpEx)&&!('merged' in engine.fixedOpEx))
  const {initial,quarters}=engine.runSimulation()
  for(const [lab,cash,debt] of [['spacex',89.855,38.844],['google',265.098,126.118],['anthropic',232.351,6.2],['openai',100,0]]){
    near(initial[lab].cash,cash,lab+' opening cash')
    near(initial[lab].debt,debt,lab+' opening debt')
  }
  const firstYear=field=>quarters.slice(0,4).reduce((sum,q)=>sum+q.labs.spacex[field],0)
  near(firstYear('earthPlan'),(150+51.3)/33,'2027 GW plan')
  near(firstYear('earthCapex'),33*firstYear('earthAdditions'),'2027 delivered Earth bill')
  near(firstYear('cashCapex')+firstYear('apolloCredit'),firstYear('earthCapex'),'2027 sources')
  near(firstYear('cashCapex'),150,'neutral cash spend')
  near(firstYear('apolloCredit'),51.3,'neutral equipment credit')
  near(firstYear('earthAdditions'),6.10,'neutral deliveries')
  const inside=engine.runSimulation({apollo_lease_treatment:1}).quarters
  const amount=field=>inside.slice(0,4).reduce((sum,q)=>sum+q.labs.spacex[field],0)
  near(amount('earthPlan'),150/33,'Apollo included in 2027 GW plan')
  near(amount('cashCapex'),150-51.3,'cash within combined plan')
  near(amount('apolloCredit'),51.3,'same equipment right in both treatments')
  near(amount('earthCapex'),150,'combined investment')
  for(let i=0;i<40;i++){
    for(const field of ['apolloIssued','apolloBalance','apolloPrincipal'])
      near(inside[i].labs.spacex[field],quarters[i].labs.spacex[field],field+' quarter '+(i+1))
  }
})

test('offline ledgers conserve cash, debt, equipment, depreciation, losses, power and lease payments every quarter',()=>{
  const stress={entity_mode:'standalone',overrides:{chip_depreciation_years:2.5,capital_market_freeze_quarter:3,
    capital_market_freeze_severity:95,earth_grid_growth_cap:75,tsmc_hbm_foundry_cap_gw:15}}
  const downturn={entity_mode:'standalone',overrides:{jevons_price_elasticity:0.5}}
  let usedBoth=false,paidFromSurplus=false
  const guided={entity_mode:'merged',overrides:{earth_allocation_rule:1,net_debt_ebitda_limit:5,equity_pct:5}}
  const noEquity={entity_mode:'standalone',overrides:{net_debt_ebitda_limit:2,equity_pct:0}}
  for(const {entity_mode,overrides} of [...data.presets,stress,downturn,guided,noEquity,{entity_mode:'merged',overrides:{apollo_lease_treatment:1,earth_allocation_rule:0}}]){
    const {initial,quarters,peakNetDebtToEbitda,distressed}=engine.runSimulation(overrides,entity_mode)
    const leverage=quarters.map(q=>q.labs.spacex).filter(x=>x.ebitdaTTM>0).map(x=>(x.debt-x.cash)/x.ebitdaTTM)
    if(leverage.length)near(peakNetDebtToEbitda,Math.max(...leverage),'peak net leverage')
    else assert.equal(peakNetDebtToEbitda,null)
    assert.equal(distressed,quarters.some(q=>Object.values(q.labs).some(l=>l.fundingGap>0&&l.cash===l.buffer)))
    const p={...engine.defaults,...overrides}
    const life=Math.round(4*p.chip_depreciation_years)
    let previous=initial,contract=0
    for(const q of quarters){
      const values=Object.values(q.labs)
      const sum=field=>values.reduce((total,s)=>total+s[field],0)
      near(sum('leaseRevenue'),sum('leaseExpense'),'lease dollars')
      near(sum('leasedIn'),q.leased,'leased power')
      near(sum('openingEarth'),sum('netEarth'),'opening Earth power')
      near(q.leasePrice,5.5*0.97**((q.q-1)/4),'physical lease price')
      contract+=q.contractPaid
      near(contract,q.cumulativeContractPaid,'contract roll-forward')
      assert.ok(contract<=120.5+1e-8)
      near(q.tsmcCapacity,p.tsmc_hbm_foundry_cap_gw/4*1.12**(q.year-2027),'foundry ramp')
      assert.ok(sum('additions')+sum('refreshGW')<=q.tsmcCapacity+q.localSilicon+1e-8)
      for(const [lab,s] of Object.entries(q.labs)){
        const last=previous[lab]
        const sx=lab==='spacex'
        const close=sx&&q.merged&&q.q===p.merger_close_quarter
        const cash=last.cash+(close?45.447:0),debt=last.debt+(close?9.523:0)
        const check=(actual,expected,field)=>near(actual,expected,q.label+' '+lab+' '+field)
        check(s.openingEarth,last.earth+(close?0.4:0),'opening Earth fleet')
        check(s.netEarth,s.openingEarth+s.leasedIn-(sx?q.leased:0),'power after transfers')
        assert.ok(s.netEarth>=-1e-8)
        check(s.leaseExpense,s.leasedIn*q.leasePrice,'buyer bill')
        check(s.apolloIssued,sx&&q.q===1?51.3:0,'Apollo issue')
        check(s.apolloPrincipal,sx&&q.q<=20?2.565:0,'Apollo principal')
        check(s.apolloBalance,last.apolloBalance+s.apolloIssued-s.apolloPrincipal,'Apollo debt')
        check(s.interest,((debt-last.apolloBalance)*0.065+(last.apolloBalance+s.apolloIssued)*0.0828)/4,'interest')
        check(s.equipmentCredit,last.equipmentCredit+s.apolloIssued-s.apolloCredit,'Apollo equipment')
        if(q.q>=8)check(s.equipmentCredit,0,'equipment delivered')
        assert.ok(s.apolloCredit>=0&&s.apolloCredit<=s.earthCapex+1e-8)
        check(s.capex,s.earthCapex+s.orbitalCapex+s.refreshCapex,'gross investment')
        check(s.cashCapex,s.capex-s.apolloCredit,'cash investment')
        const vintages=quarters.slice(Math.max(0,q.q-1-life),q.q-1)
        check(s.depreciation,vintages.reduce((n,v)=>n+v.labs[lab].capex/life,0),'straight-line depreciation')
        check(s.netPPE,last.netPPE+s.capex-s.depreciation,'net assets')
        check(s.preTaxProfit,s.aiGrossProfit+s.nonAIOperatingProfit+s.leaseRevenue-s.leaseExpense-s.opex-s.interest-s.depreciation,'pre-tax')
        check(s.nolUsed,Math.min(last.nol,Math.max(0,s.preTaxProfit)),'loss used')
        check(s.nol,Math.max(0,last.nol-s.preTaxProfit),'loss remaining')
        check(s.tax,0.21*Math.max(0,s.preTaxProfit-last.nol),'cash tax')
        check(s.operatingCashFlow,s.preTaxProfit-s.tax+s.depreciation,'operating cash')
        const ebitda=s.aiGrossProfit+s.nonAIOperatingProfit+s.leaseRevenue-s.leaseExpense-s.opex
        const period=quarters.slice(Math.max(0,q.q-4),q.q).map(v=>v.labs[lab])
        const ttm=period.reduce((total,x)=>total+x.preTaxProfit+x.depreciation+x.interest,0)*4/period.length
        const expenses=q.q===1?s:last
        const buffer=expenses.opex+expenses.interest+expenses.leaseExpense
        const nominal=({spacex:2070,google:3440,openai:1250,anthropic:2070})[lab]+(sx&&q.merged?1490:0)
        const equityRoom=p.equity_pct*nominal/400
        const baseSales=65*initial[lab].share+(sx?7+5.5+(q.merged?28:0):lab==='google'?95:0)
        const freeze=p.capital_market_freeze_quarter
        const haircut=freeze&&q.q>=freeze&&q.q<freeze+4 ? p.capital_market_freeze_severity/100 : 0
        const line=data.calibration.credit_base_b[lab]*(s.revenue/baseSales)**0.30*(1-haircut)
        const debtRoom=Math.min(line,Math.max(0,p.net_debt_ebitda_limit*ttm-(debt+s.apolloIssued-cash)))
        const budget=Math.max(0,s.operatingCashFlow)+0.30*Math.max(0,cash-buffer)+debtRoom+equityRoom
        const available=cash-last.fundingGap+s.operatingCashFlow+debtRoom+equityRoom-s.apolloPrincipal-buffer
        check(s.ebitda,ebitda,'quarterly EBITDA')
        check(s.ebitdaTTM,ttm,'trailing EBITDA')
        check(s.buffer,buffer,'required cash reserve')
        check(s.creditLimit,line,'scaled pro forma credit')
        check(s.debtRoom,debtRoom,'net leverage headroom')
        check(s.equityRoom,equityRoom,'maximum quarterly equity')
        check(s.buildBudget,budget,'budget')
        check(s.spendable,Math.min(budget,Math.max(0,available)),'available funds')
        assert.ok(s.cashCapex<=s.spendable+1e-8&&s.cashCapex>=-1e-8)
        check(s.fcf,s.operatingCashFlow-s.cashCapex,'free cash')
        const beforeFunding=cash-last.fundingGap+s.fcf-s.apolloPrincipal
        const deficit=Math.max(0,buffer-beforeFunding)
        const issued=Math.min(equityRoom,deficit)
        const borrowed=Math.min(debtRoom,deficit-issued)
        const swept=Math.max(0,Math.min(last.creditDrawn,beforeFunding-buffer,s.fcf-s.apolloPrincipal))
        check(s.equityIssued,issued,'equity first')
        check(s.cumulativeEquity,last.cumulativeEquity+issued,'cumulative equity')
        check(s.draw,borrowed,'debt only after equity')
        check(s.repayment,swept,'revolver repayment from surplus FCF')
        check(s.creditDrawn,last.creditDrawn+s.draw-s.repayment,'revolver')
        check(s.financingFlow,issued+borrowed-swept-s.apolloPrincipal,'financing flow')
        check(s.debt,debt+s.apolloIssued+borrowed-swept-s.apolloPrincipal,'debt')
        check(s.cash-s.fundingGap,beforeFunding+issued+borrowed-swept,'liquidity')
        check(s.fundingGap,Math.max(0,deficit-issued-borrowed),'unpaid bills')
        assert.ok(s.cash>=buffer-1e-8&&s.fundingGap>=0)
        assert.ok(s.draw===0||s.repayment===0)
        if(s.fundingGap>1e-6)check(s.cashCapex,0,'no cash investment while bills are unpaid')
        if(s.equityIssued>1e-6&&s.draw>1e-6)usedBoth=true
        if(s.repayment>1e-6&&s.cashCapex>1e-6)paidFromSurplus=true
      }
      previous=q.labs
    }
  }
  assert.ok(usedBoth,'a cash deficit requires equity and then borrowing')
  assert.ok(paidFromSurplus,'revolver gets repaid after construction')
})

test('offline deliveries pay for chip refresh, retire uncovered GW and split the shared Earth pool by affordable demand',()=>{
  const sites={spacex:33,google:48,openai:55,anthropic:54}
  const guided={spacex:6.1/4,google:1,openai:40/55/4,anthropic:0.5}
  const costOfCapital={spacex:0.005,google:-0.01,openai:0.025,anthropic:0.01}
  const experienced=new Set()
  const stress={earth_grid_growth_cap:75,earth_political_backlash:0,tsmc_hbm_foundry_cap_gw:15,
    chip_depreciation_years:2.5,capital_market_freeze_quarter:11,capital_market_freeze_severity:95,
    equity_pct:0,net_debt_ebitda_limit:2,enterprise_wtp_share:5,jevons_price_elasticity:0.5}
  const crowded={tsmc_hbm_foundry_cap_gw:15,chip_depreciation_years:4,
    google_2026_gw:14,openai_2026_gw:10,anthropic_2026_gw:7,equity_pct:5,
    net_debt_ebitda_limit:5,earth_grid_growth_cap:15,earth_political_backlash:65,
    robotics_cloud_compute_t_2036:15,consumer_ai_take_rate:40,opensource_chinese_margin_crush:0,us_global_adoption_lag_qtrs:0}
  const launches={starship_launches_2028:500,orbital_mw_per_flight:15,rival_orbital_coalition_year:2029}
  for(const mode of ['standalone','merged']) for(const rule of [0,1]) for(const cap of [55,85,130]){
    for(const changes of [{},crowded,{...launches,orbital_cost_per_watt_usd:15},{...stress,orbital_cost_per_watt_usd:100}]){
      const p={...engine.defaults,...changes,earth_ceiling_2035_gw:cap,earth_allocation_rule:rule}
      const {initial,quarters}=engine.runSimulation(p,mode)
      const ye27=Object.values(quarters[3].labs).reduce((sum,s)=>sum+s.earth,0)
      const life=p.chip_depreciation_years*4
      const grid=((1+p.earth_grid_growth_cap/100)**0.25-1)*(1-p.earth_political_backlash/100)
      const theta=Math.max(0.25,1-0.65*p.agent_reasoning_compute_share/100)
      const usefulness=theta+(1-theta)*(1-p.orbital_latency_inference_penalty/100)
      for(const q of quarters){
        const last=q.q===1?initial:quarters[q.q-2].labs
        const entries=Object.entries(q.labs)
        // Infer common silicon used from the observed deliveries and independently
        // check that refreshes received priority across labs and on dedicated lines.
        const requestedGW=entries.reduce((total,[,s])=>total+s.fundedRefresh,0)
        const dedicated=Math.min(q.terafab,q.labs.spacex.fundedRefresh)
        const shared=Math.min(requestedGW-dedicated,q.tsmcCapacity)
        const ratio=requestedGW>dedicated?shared/(requestedGW-dedicated):1
        near(q.refreshRation,ratio,'refresh fulfillment rate')
        if(ratio<1)experienced.add('refresh rationing')
        const requests={}
        let existing=0
        for(const [lab,s] of entries){
          const key=mode+' '+q.label+' '+lab
          const check=(actual,expected,field)=>near(actual,expected,key+' '+field)
          const acquired=lab==='spacex'&&q.merged?0.4:0
          const age=q.q-p.merger_close_quarter
          const old=q.q>life?quarters[q.q-life-1].labs[lab]:null
          const due=(q.q>life-4&&q.q<=life?initial[lab].earth/4:0)
            +(age===life?acquired:0)+(old?old.earthAdditions+old.refreshGW:0)
          const cost=sites[lab],refreshCost=cost*0.5
          check(s.refreshDue,due,'aging vintage')
          check(s.fundedRefresh,Math.min(due,s.spendable/refreshCost),'refresh funded before expansion')
          const priority=lab==='spacex'?dedicated:0
          check(s.refreshGW,priority+(s.fundedRefresh-priority)*ratio,'refresh before any new chips')
          check(s.refreshCapex,s.refreshGW*refreshCost,'refresh cost')
          check(s.retiredGW,due-s.refreshGW,'unreplaced retirements')
          assert.ok(s.refreshGW>=0&&s.retiredGW>=-1e-8&&s.refreshGW<=s.fundedRefresh+1e-8)
          if(s.retiredGW>1e-6)experienced.add('retirement')
          const earth=last[lab].earth+(age===0?acquired:0)-s.retiredGW
          existing+=earth
          check(s.earth,earth+s.earthAdditions,'physical site roll-forward')
          check(s.orbital,last[lab].orbital*(1-p.orbital_obsolescence_refresh_drag/100)**0.25+s.orbitalAdditions,'orbital roll-forward')
          check(s.earthCapex,cost*s.earthAdditions,'terrestrial cost')
          check(s.orbitalCapex,p.orbital_cost_per_watt_usd*s.orbitalAdditions,'orbital cost')
          const wacc=p.lab_wacc_base/100+costOfCapital[lab]
          const kE=cost*(wacc+0.5/p.chip_depreciation_years)+0.70
          const kO=p.orbital_cost_per_watt_usd*(wacc+p.orbital_obsolescence_refresh_drag/100)/usefulness
          check(s.usefulness,usefulness,'orbital usefulness')
          check(s.kE,kE,'annual Earth carrying cost')
          check(s.kO,kO,'annual orbital carrying cost')
          const bypass=lab==='spacex'&&q.merged?p.tesla_megapack_grid_bypass_gw*q.integration/4:0
          const plan=q.q<=4?guided[lab]:Math.max(earth*grid+bypass,rule?guided[lab]:0)
          check(s.earthPlan,plan,'Earth allocation rule')
          if(rule&&q.q>4&&plan>earth*grid+bypass+1e-8)experienced.add('guided floor')
          const budget=Math.max(0,s.spendable-s.refreshCapex)
          const first=kO<kE?Math.min(s.orbitalPlan,budget/p.orbital_cost_per_watt_usd):0
          const request=Math.min(plan,Math.max(0,budget-first*p.orbital_cost_per_watt_usd+s.apolloCredit)/cost)
          check(s.earthRequest,request,'affordable Earth request')
          requests[lab]=request
        }
        const total=Object.values(requests).reduce((a,b)=>a+b,0)
        const ceiling=ye27*(cap/ye27)**((q.q-4)/32)
        const pool=Math.max(0,ceiling-existing)
        const fraction=q.q<=4||total===0?1:Math.min(1,pool/total)
        if(q.q>4){
          near(q.earthCeiling,ceiling,'geometric ceiling')
          near(q.earthPool,pool,'available Earth power')
          near(q.earthRation,fraction,'shared pool ration')
          if(q.q===36)near(q.earthCeiling,cap,'2035 terminal target')
          if(fraction<1)experienced.add('shared constraint')
          assert.ok(entries.reduce((sum,[,s])=>sum+s.earthAdditions,0)<=pool+1e-8)
        }
        const expansion=entries.reduce((total,[,s])=>total+s.fundedEarth+s.fundedOrbit,0)
        const local=Math.min(q.terafab-dedicated,q.labs.spacex.fundedEarth+q.labs.spacex.fundedOrbit)
        const open=expansion-local
        const delivery=open>0?Math.min(1,(q.tsmcCapacity-shared)/open):1
        near(q.localSilicon,dedicated+local,'dedicated silicon consumed')
        near(q.ration,delivery,'expansion fulfillment after replacements')
        for(const [lab,s] of entries){
          const earth=requests[lab]*fraction
          const budget=Math.max(0,s.spendable-s.refreshCapex)
          const earthCash=Math.max(0,earth*sites[lab]-s.apolloCredit)
          const orbit=Math.min(s.orbitalPlan,Math.max(0,budget-(s.kE<=s.kO?earthCash:0))/p.orbital_cost_per_watt_usd)
          near(s.fundedEarth,earth,'pro rata Earth funding')
          near(s.fundedOrbit,orbit,'cost-ordered orbital funding')
          const dedicatedNew=lab==='spacex'?local:0
          const chips=dedicatedNew+(earth+orbit-dedicatedNew)*delivery
          near(s.additions,chips,'expansion silicon')
          const earthGW=s.kO<s.kE?Math.max(0,chips-orbit):Math.min(chips,earth)
          near(s.earthAdditions,earthGW,'delivered Earth')
          near(s.orbitalAdditions,chips-earthGW,'delivered orbit')
          assert.ok(s.earthAdditions<=s.fundedEarth+1e-8&&s.orbitalAdditions<=s.fundedOrbit+1e-8)
          if(s.orbitalPlan>0&&s.earthPlan>0&&s.spendable>0)experienced.add(s.kO<s.kE?'orbit first':'Earth first')
        }
      }
    }
  }
  assert.deepEqual(experienced,new Set(['refresh rationing','retirement','guided floor','shared constraint','orbit first','Earth first']))
})

test('offline matched runs capture orbital delay, lost lease income and dedicated silicon relief',()=>{
  const run=(overrides,mode)=>engine.runSimulation(overrides,mode)
  const gw=r=>r.final.labs.spacex.earth+r.final.labs.spacex.orbital
  for(const id of ['neutral_baseline','spacex_tesla_merged']){
    const {overrides,entity_mode:mode}=data.presets.find(p=>p.id===id)
    const base=run(overrides,mode),delayed=run({...overrides,orbital_delay_years:2},mode)
    assert.ok(gw(delayed)<gw(base),id+' delay reduces energized GW')
    assert.ok(delayed.final.labs.spacex.share<base.final.labs.spacex.share,id+' delay reduces AI share')
  }
  for(const quarter of [2,4]){
    const [hold,partial,exit]=[0,50,100].map(pct=>run({anthropic_exit_pct:pct,anthropic_exit_quarter:quarter}).final)
    assert.ok(exit.cumulativeContractPaid<partial.cumulativeContractPaid&&partial.cumulativeContractPaid<hold.cumulativeContractPaid)
    if(quarter===2)assert.ok(exit.labs.spacex.share<partial.labs.spacex.share&&partial.labs.spacex.share<hold.labs.spacex.share)
    // A later cancellation also returns watts to SpaceX. Compare dollars at
    // cancellation, before subsequent capacity and capability can diverge.
    const [before,after]=[0,100].map(pct=>run({anthropic_exit_pct:pct,anthropic_exit_quarter:quarter}).quarters[quarter-1])
    near(before.labs.spacex.leaseRevenue-after.labs.spacex.leaseRevenue,before.contractPaid,'lost contract revenue')
    near(before.labs.anthropic.leaseExpense-after.labs.anthropic.leaseExpense,before.contractPaid,'avoided lease expense')
    assert.equal(after.contractPaid,0)
    assert.ok(after.labs.spacex.operatingCashFlow<before.labs.spacex.operatingCashFlow)
  }
  const preset=data.presets.find(p=>p.entity_mode==='merged').overrides
  const ample={...preset,tsmc_hbm_foundry_cap_gw:300}
  const slack=run(ample,'merged'),noFab=run({...ample,tesla_terafab_relief_gw_2030:0},'merged')
  near(gw(slack),gw(noFab),'ample silicon at the base Earth ceiling')
  const tight={...preset,tsmc_hbm_foundry_cap_gw:15}
  const on=run(tight,'merged'),off=run({...tight,tesla_terafab_relief_gw_2030:0},'merged')
  parity(on.quarters.slice(0,12),off.quarters.slice(0,12),'before Terafab')
  assert.ok(on.quarters.some(q=>q.year>=2030&&q.ration<1&&q.localSilicon>0))
  const base=run(preset,'merged'),without=run({...preset,tesla_terafab_relief_gw_2030:0},'merged')
  const shortage=q=>q.ration<1||q.refreshRation<1
  assert.equal(without.quarters.find(shortage)?.label,'2034Q4')
  assert.equal(base.quarters.some(shortage),false)
  const baselineEffect=gw(base)-gw(without)
  assert.ok(baselineEffect>0&&gw(on)-gw(off)>baselineEffect,'tighter silicon magnifies Terafab relief')
})

test('the audit identifies unpaid bills and Monte Carlo flags each distressed run once using 1-based indices',()=>{
  const stress={equity_pct:0,jevons_price_elasticity:0.5,enterprise_wtp_share:5,net_debt_ebitda_limit:2,
    consumer_ai_take_rate:5,earth_ceiling_2035_gw:130,opensource_chinese_margin_crush:75}
  const a=engine.runSimulation(stress)
  const peak=Math.max(...a.quarters.map(q=>q.labs.anthropic.fundingGap))
  assert.ok(peak>0)
  const {byId,click,flush}=mount(390,'?'+new URLSearchParams(stress))
  assert.equal(a.distressed,true)
  assert.match(byId('scores').innerHTML,/>Distressed</)
  const ids=[]
  let index=0
  const mc=engine.runMonteCarlo(stress,'standalone',20261219,run=>{
    index++
    if(run.quarters.some(q=>Object.values(q.labs).some(s=>s.fundingGap>0&&s.cash===s.buffer)))ids.push(index)
  })
  assert.equal(index,1000)
  assert.ok(ids.length>0&&ids.length<index)
  assert.deepEqual([...mc.distressedRuns],ids)
  click('chart-tabs',4)
  flush()
  const plot=byId('chart').innerHTML
  assert.ok(plot.includes('Distressed · '+ids.length+' / 1,000'))
  assert.ok(plot.includes('>'+ids.map(n=>'#'+n).join(', ')+'</p>'))
  assert.ok(byId('equity-audit').innerHTML.includes('Anthropic deferred up to $'+peak.toFixed(2)+'B'))
  assert.doesNotMatch(mount().byId('equity-audit').innerHTML,/deferred up to/)
})

const cash=n=>(n<0?'−':'')+'$'+(Math.abs(n)>=1000?(Math.abs(n)/1000).toFixed(1)+'T':Math.abs(n).toFixed(1)+'B')
// Compare both summaries with the single-run ledger and count the binary wins separately.
function checkOutlook(html,run,grid,map=false){
  const sx=run.final.labs.spacex
  for(const [label,value] of [
    ['Clear SpaceX',grid.clearSpaceX],['Contested ±5%',grid.contested],['Clear Rival',grid.clearRival],
    ['Cumulative FCF',cash(sx.cumulativeFCF)],['NPV',cash(sx.npv)],
    ['Peak net debt / EBITDA',run.peakNetDebtToEbitda===null?'N/A':run.peakNetDebtToEbitda.toFixed(2)+'×']
  ]){
    const expected='<span>'+label+(map?' ':'</span>')+'<b>'+value+'</b>'
    assert.ok(html.includes(expected),expected)
  }
  assert.match(html,/No terminal value[^<]*2036/)
  for(const [label,n] of [['Capability wins',grid.capabilityWins],['Revenue wins',grid.revenueWins]]){
    const expected=map?label+' '+n+' / 81':label+' <strong>'+n+'<small> / 81'
    assert.ok(html.includes(expected),expected)
  }
}
test('offline preset controls agree with the headless report for every scenario',()=>{
  const {click,byId}=mount()
  assert.equal(reference.length,6)
  assert.equal(reference[0].engineVersion,'2.3.2')
  for(const [i,p] of reference.entries()){
    click('presets',i)
    const out=byId('scores').innerHTML
    checkOutlook(out,p,p)
    assert.equal(byId('merged-caption').hidden,p.id!=='spacex_tesla_merged')
    if(!byId('merged-caption').hidden)assert.match(byId('merged-caption').textContent,/Megapack.*data moat.*balance sheet/i)
    assert.ok(out.includes('>'+(p.flipYear??'Never')+'</b>'))
    assert.ok(out.includes((100*p.final.labs.spacex.share).toFixed(1)+'%'))
  }
  click('modes',2)
  assert.equal(byId('comparison').hidden,false)
  assert.match(byId('comparison').innerHTML,/Cumulative FCF/)
  byId('grid').open=true
  byId('grid').ontoggle()
  assert.equal(byId('all-results').innerHTML.split('<tr>').length-1,4+1+81+1)
})
test('the delay slider moves all 81 rows and the scoreboard together, including stress delays beyond four years',()=>{
  const {byId}=mount(390)
  byId('grid').open=true
  byId('grid').ontoggle()
  const slider=byId('orbital_delay_years')
  for(const [delay,clearSpaceX,contested,clearRival,capabilityWins,revenueWins] of [
    [4,0,36,45,9,10],[1.5,20,44,17,42,39],[0,43,33,5,62,62]
  ]){
    slider.value=String(delay/0.5)
    slider.oninput()
    assert.equal(byId('out-orbital_delay_years').textContent,delay+' yrs')
    checkOutlook(byId('scores').innerHTML,engine.runSimulation({orbital_delay_years:delay}),
      {clearSpaceX,contested,clearRival,capabilityWins,revenueWins})
    const [table,note]=byId('all-results').innerHTML.split('class="scroll allgrid"')[1].split('</table>')
    const delays=[delay,delay+1.5,delay+3]
    const rows=[...table.matchAll(/<tr><th>([\d.]+) yrs<\/th>/g)].map(([,value])=>Number(value))
    assert.deepEqual(rows,delays.flatMap(years=>Array(27).fill(years)))
    assert.ok(note.includes(delays.join(' / ')+' years'))
    assert.match(note,/always includes Earth ceilings of 55 \/ 85 \/ 130 GW/)
  }
})
test('v2.3.2 varies Google starting GW and the shared ceiling, keeps growth and orbital cost, and classifies all 81 margins',()=>{
  const names={spacex:'SpaceX',google:'Google',openai:'OpenAI',anthropic:'Anthropic'}
  for(const changes of [{},{orbital_delay_years:2.5,earth_allocation_rule:0,orbital_cost_per_watt_usd:100,earth_grid_growth_cap:15}]){
    const {byId}=mount(850,'?'+new URLSearchParams(changes))
    byId('grid').open=true
    byId('grid').ontoggle()
    const table=byId('all-results').innerHTML.split('class="scroll allgrid"')[1]
    const rows=[...table.matchAll(/<tr>(.*?)<\/tr>/g)].map(([,html])=>
      [...html.matchAll(/<t[hd]>(.*?)<\/t[hd]>/g)].map(([,value])=>value))
    assert.deepEqual(rows.shift(),['Orbital delay','Google 2026','Earth ceiling','Research edge persistence',
      'Capability lead','Revenue lead','SpaceX flip','SpaceX share'])
    const expected=[]
    const grid=engine.run81ScenarioGrid(changes)
    const counts={clearSpaceX:0,contested:0,clearRival:0}
    const labels={clearSpaceX:'Clear SpaceX',contested:'Contested',clearRival:'Clear Rival'}
    let capabilityWins=0,revenueWins=0
    const start=changes.orbital_delay_years??0
    for(const delay of [start,start+1.5,start+3]) for(const google of [5,6.5,8])
      for(const cap of [55,85,130]) for(const edge of [0,50,100]){
        const axes={orbital_delay_years:delay,google_2026_gw:google,earth_ceiling_2035_gw:cap,research_edge_persistence:edge}
        const {final,flipYear}=engine.runSimulation({...changes,...axes})
        const {labs}=final
        const sx=labs.spacex.capability
        const rival=Math.max(labs.google.capability,labs.openai.capability,labs.anthropic.capability)
        const margin=(sx-rival)/Math.max(sx,rival)
        const verdict=margin>0.05?'clearSpaceX':margin< -0.05?'clearRival':'contested'
        const scenario=grid.scenarios[expected.length]
        assert.deepEqual({...scenario.axes},axes)
        near(scenario.margin,margin,'capability margin')
        assert.equal(scenario.verdict,verdict)
        counts[verdict]++
        if(final.capabilityLeader==='spacex')capabilityWins++
        if(final.revenueLeader==='spacex')revenueWins++
        const caption=labels[verdict]+' · '+(margin<0?'−':margin>0?'+':'')+(100*Math.abs(margin)).toFixed(2)+'%'
        expected.push([delay+' yrs',google.toFixed(1)+' GW',cap+' GW',edge+'%',names[final.capabilityLeader]+'<small>'+caption+'</small>',
          names[final.revenueLeader],String(flipYear??'Never'),(100*labs.spacex.share).toFixed(1)+'%'])
      }
    assert.deepEqual(rows,expected)
    for(const [key,n] of Object.entries({...counts,capabilityWins,revenueWins}))assert.equal(grid[key],n,key)
    checkOutlook(byId('scores').innerHTML,engine.runSimulation(changes),grid)
  }
})
test('offline wiring for all 52 controls, reset, 101 audit entries and custom links',async()=>{
  const {click,byId,link}=mount()
  let count=0
  for(const [i,bucket] of [...new Set(data.default_parameters.map(p=>p.group))].entries()){
    click('groups',i)
    for(const p of data.default_parameters.filter(c=>c.group===bucket)){
      const input=byId(p.id)
      assert.ok(input,p.id)
      if(p.unit==='rule'||p.unit==='plan')click(p.id,1-p.default)
      else {input.value=0;input.oninput()}
      if(p.tier==='advanced') byId('reset-'+p.id).onclick()
      count++
    }
  }
  assert.equal(count,52)
  await byId('copy').onclick()
  assert.equal(new URL(link()).searchParams.get('earth_grid_growth_cap'),'15')
  const restored=mount(320,new URL(link()).search)
  assert.equal(restored.byId('out-earth_grid_growth_cap').textContent,'15%/yr')
  let records=0
  for(let i=0;i<5;i++){
    click('companies',i)
    records+=byId('entries').innerHTML.split('<details>').length-1
  }
  assert.equal(records,101)
})
test('the baseline audit reconciles 2027 guidance, identifies OpenAI proxies and links to direct sources',()=>{
  const {click,byId}=mount()
  const method=byId('method').innerHTML
  for(const value of ['$150B','$51.3B','$201.3B','$33/W','6.10 GW','10 GW','$330B','$128.7B','9.10 GW','13 GW']){
    assert.ok(method.includes(value),value)
  }
  for(const phrase of ['55 GW','30 GW','85 GW','130 GW','Middle East','Europe','Canada','Asia','50–55%','45–50%','Microsoft','Amazon/AWS','Meta','Oracle','BloombergNEF','7.1 GW','11 GW','3×','$84.75B','2.5%','4.1%','5.1%'])
    assert.ok(method.includes(phrase),phrase)
  for(const key of ['earth_basis','connection_basis','equity_basis','anthropic_ipo_basis'])
    assert.ok(method.includes('href="'+data.calibration[key].url+'"'),key)
  for(const [index,company] of Object.entries(Object.values(data.entities))){
    click('companies',Number(index))
    const entries=byId('entries').innerHTML
    for(const {url,tag} of Object.values(company.financials)){
      if(url)assert.ok(entries.includes('href="'+url+'"'),url)
      assert.ok(entries.includes('>'+tag+'<'),tag)
    }
    if(company===data.entities.openai){
      assert.equal((entries.match(/>Model estimate</g)??[]).length,2)
      assert.match(entries,/Lower-bound cash proxy/)
      assert.match(entries,/Assumes no funded debt/)
    }
  }
})
test('new allocation, ceiling and financing controls survive links, update equity issuance and reset',async()=>{
  const {click,byId,link}=mount(330)
  const labels=changes=>{
    const out=byId('scores').innerHTML
    const run=engine.runSimulation(changes)
    const sx=run.final.labs.spacex
    assert.ok(out.includes((sx.share*100).toFixed(1)+'%'))
    assert.ok(out.includes((sx.earth+sx.orbital).toFixed(1)+'<small> GW'))
    return run
  }
  const checkEquity=(...runs)=>{
    const text=byId('equity-audit').innerHTML
    assert.match(text,/Cumulative equity issued/i)
    const rows=[...text.matchAll(/<tbody>(.*?)<\/tbody>/g)].flatMap(([,html])=>
      [...html.matchAll(/<tr>(.*?)<\/tr>/g)].map(([,row])=>[...row.matchAll(/<t[hd]>(.*?)<\/t[hd]>/g)].map(([,cell])=>cell)))
    const expected=['SpaceX','Google','OpenAI','Anthropic'].map(name=>[name,...runs.map(run=>{
      const issued=run.quarters.reduce((a,q)=>a+q.labs[name.toLowerCase()].equityIssued,0)
      return '$'+issued.toFixed(2)+'B'
    })])
    assert.deepEqual(rows,expected)
  }
  const control=(id,position)=>{
    const range=byId(id)
    range.value=String(position)
    range.oninput()
  }
  checkEquity(labels({}))
  click('groups',0)
  const toggle='earth_allocation_rule',cap='earth_ceiling_2035_gw'
  const switcher=byId(toggle)
  assert.match(switcher.innerHTML,/Existing base share/)
  assert.match(switcher.innerHTML,/2027 guided build rate/)
  assert.match(byId('parameters').innerHTML,/balance.sheet/i)
  const baseScores=byId('scores').innerHTML
  const apollo='apollo_lease_treatment'
  assert.match(byId('basic').innerHTML,/Apollo \$51\.3B Lease Treatment/)
  assert.match(byId(apollo).innerHTML,/On top of \$150B 2027 CapEx plan \(default\)/)
  assert.match(byId(apollo).innerHTML,/Inside \$150B 2027 CapEx plan/)
  assert.match(byId('parameters').innerHTML,/Megapack Grid Share Advantage/)
  const terafab=data.default_parameters.find(c=>c.id==='tesla_terafab_relief_gw_2030')
  assert.match(terafab.description,/shared supply.*2034.*below 22 GW\/yr/i)
  assert.ok(byId('parameters').innerHTML.includes(terafab.description))
  click(apollo,1)
  assert.notEqual(byId('scores').innerHTML,baseScores)
  checkEquity(labels({apollo_lease_treatment:1}))
  click(toggle,0)
  assert.notEqual(byId('scores').innerHTML,baseScores)
  for(const [position,ceiling] of [55,85,130].entries()){
    control(cap,position)
    assert.equal(byId('out-'+cap).textContent,ceiling+' GW')
    checkEquity(labels({earth_allocation_rule:0,earth_ceiling_2035_gw:ceiling,apollo_lease_treatment:1}))
  }
  click('groups',4)
  const k='net_debt_ebitda_limit',equity='equity_pct'
  assert.match(byId('parameters').innerHTML,/model (?:convention|assumption)/i)
  assert.equal(byId('out-'+k).textContent,'3× borrowing limit')
  assert.equal(byId('out-'+equity).textContent,'2.5%/yr')
  control(k,0)
  assert.equal(byId('out-'+k).textContent,'2× borrowing limit')
  control(equity,0)
  const changes={earth_allocation_rule:0,earth_ceiling_2035_gw:130,apollo_lease_treatment:1,net_debt_ebitda_limit:2,equity_pct:0}
  const noIssues=labels(changes)
  for(const s of Object.values(noIssues.final.labs))assert.equal(s.cumulativeEquity,0)
  checkEquity(noIssues)
  await byId('copy').onclick()
  const url=new URL(link())
  for(const [id,value] of Object.entries(changes))assert.equal(url.searchParams.get(id),String(value))
  const restored=mount(330,url.search)
  assert.equal(restored.byId('scores').innerHTML,byId('scores').innerHTML)
  byId('reset-'+k).onclick()
  byId('reset-'+equity).onclick()
  click('groups',0)
  byId('reset-'+cap).onclick()
  byId('reset-'+toggle).onclick()
  byId('reset-'+apollo).onclick()
  assert.equal(byId('scores').innerHTML,baseScores)
  click('modes',2)
  assert.match(byId('equity-audit').innerHTML,/Standalone[\s\S]*Merged/)
  checkEquity(engine.runSimulation(),engine.runSimulation({},'merged'))
})

test('orbital scale, cost and research persistence change the live run, survive shared links and reset independently',async()=>{
  const {byId,click,link}=mount()
  const initial=byId('scores').innerHTML
  assert.equal(byId('changed').textContent,'46')
  const controls=byId('parameters').innerHTML
  for(const phrase of ['S-1','10 MW','20 MW','100 GW','10,000','Texas','Florida','Louisiana'])
    assert.ok(controls.includes(phrase),phrase)
  for(const [bucket,id,defaultText,minText,maxText] of [
    [0,'orbital_mw_per_flight','6 MW/flight','4 MW/flight','20 MW/flight'],
    [0,'faa_launch_spectrum_cap','3000 flights/yr','500 flights/yr','10000 flights/yr'],
    [0,'starship_launches_2028','100 flights/yr','50 flights/yr','500 flights/yr'],
    [0,'orbital_cost_per_watt_usd','$42/W','$15/W','$100/W'],
    [1,'research_edge_persistence','40%','0%','100%']
  ]){
    click('groups',bucket)
    const input=byId(id)
    const output=byId('out-'+id)
    const original=byId('scores').innerHTML
    assert.equal(output.textContent,defaultText)
    input.value='0';input.oninput()
    assert.equal(output.textContent,minText)
    assert.notEqual(byId('scores').innerHTML,original)
    byId('reset-'+id).onclick()
    assert.equal(output.textContent,defaultText)
    assert.equal(byId('scores').innerHTML,original)
    input.value=byId('parameters').innerHTML.match(new RegExp('<input id="'+id+'"[^>]* max="(\\d+)"'))[1]
    input.oninput()
    assert.equal(output.textContent,maxText)
  }
  assert.notEqual(byId('scores').innerHTML,initial)
  await byId('copy').onclick()
  const url=new URL(link())
  assert.equal(url.searchParams.get('orbital_mw_per_flight'),'20')
  assert.equal(url.searchParams.get('faa_launch_spectrum_cap'),'10000')
  assert.equal(url.searchParams.get('starship_launches_2028'),'500')
  assert.equal(url.searchParams.get('orbital_cost_per_watt_usd'),'100')
  assert.equal(url.searchParams.get('research_edge_persistence'),'100')
  const restored=mount(330,url.search)
  assert.equal(restored.byId('scores').innerHTML,byId('scores').innerHTML)
  await byId('restore').onclick()
  assert.equal(byId('scores').innerHTML,initial)
})
test('offline chart markup at phone and desktop widths, including seeded fan and flip counts',()=>{
  for(const width of [245,820]){
    const {click,byId,flush}=mount(width)
    for(let tab=0;tab<5;tab++){
      click('chart-tabs',tab);flush()
      const html=byId('chart').innerHTML
      assert.match(html,/<svg/)
      assert.doesNotMatch(html,/NaN|undefined|Infinity/)
      if(tab===4){
        assert.match(html,/P90[\s\S]*Never/)
        const mc=reference[0].monteCarlo
        assert.ok(mc.capabilityWins>0&&mc.capabilityWins<mc.total)
        assert.ok(html.includes(mc.capabilityWins+'/1,000'))
        const note=html.match(/<details class="mc-note">([\s\S]*?)<\/details>/)?.[1]
        assert.ok(note)
        const {log_sigma:log,normal_sigma:add}=data.calibration.race_shocks
        const rates=[log.starship_launches_2028,log.faa_launch_spectrum_cap,log.orbital_cost_per_watt_usd]
        const sizes=add.orbital_mw_per_flight+' MW, '+add.earth_ceiling_2035_gw+' GW and '+add.google_2026_gw+' GW'
        for(const phrase of ['first-year flight rate','annual launch cap','orbital $/W','exp(σZ)',rates.map(x=>x.toFixed(2)).join(', '),
          'payload','global Earth ceiling','Google’s starting compute',sizes,'standard normal','+0.60','−0.50','−0.30','clipped to slider bounds'])
          assert.ok(note.includes(phrase),phrase)
        assert.ok(html.includes('Distressed · '+mc.distressedRuns.length+' / 1,000'))
        for(const [year,count] of Object.entries(mc.histogram))
          assert.ok(html.includes('aria-label="'+year+', '+count+' runs"'))
      }
    }
  }
})
test('Share on X follows the current scenario, links HTTP(S) exactly and never shares file paths',async()=>{
  const tag=page.match(/<a\b[^>]*\bid="share-x"[^>]*>/)?.[0]
  assert.match(tag,/target="_blank"/)
  assert.match(tag,/rel="noreferrer"/)
  async function verify(app,values,mode,hosted){
    const {byId,link}=app
    const intent=new URL(byId('share-x').href)
    assert.equal(intent.origin+intent.pathname,'https://x.com/intent/tweet')
    const text=intent.searchParams.get('text')
    const run=engine.runSimulation(values,mode),grid=engine.run81ScenarioGrid(values,mode)
    const company=mode==='merged'?'SpaceX + Tesla gets':'SpaceX gets'
    for(const phrase of ['The Superintelligence Simulator',company,grid.clearSpaceX+' Clear',
      grid.contested+' Contested',grid.clearRival+' Rival',grid.capabilityWins+'/81 capability',
      grid.revenueWins+'/81 revenue',(run.final.labs.spacex.share*100).toFixed(1)+'%', '@DrivenByNikiG'])
      assert.ok(text.includes(phrase),phrase+' in '+text)
    assert.ok(text.length+(hosted?24:0)<=280)
    assert.doesNotMatch(text,/#|file:|Private|https?:/i)
    if(hosted){
      await byId('copy').onclick()
      assert.equal(intent.searchParams.get('url'),link())
    }else{
      assert.equal(intent.searchParams.has('url'),false)
      assert.doesNotMatch(decodeURIComponent(intent.href),/Private|file:|Simulator\.html/i)
    }
  }
  const local=mount(390,'?preset=honest_bear_spacex','file:///Users/Private%20Name/Simulator.html')
  await verify(local,data.presets.find(p=>p.id==='honest_bear_spacex').overrides,'standalone',false)
  for(const origin of ['https://example.test/nested/Simulator.html','http://localhost:3001/']){
    const app=mount(850,'?orbital_delay_years=1.5&seed=7&unused=discard#old',origin)
    await verify(app,{orbital_delay_years:1.5},'standalone',true)
    app.click('modes',2)
    app.click('apollo_lease_treatment',1)
    await verify(app,{orbital_delay_years:1.5,apollo_lease_treatment:1},'merged',true)
    const params=new URL(app.link()).searchParams
    for(const [k,v] of Object.entries({mode:'delta',seed:'7',orbital_delay_years:'1.5',apollo_lease_treatment:'1'}))
      assert.equal(params.get(k),v)
    assert.equal(params.has('unused'),false)
    assert.equal(new URL(app.link()).hash,'')
  }
})
function checkPreviewAsset(url,type,expected){
  for(const method of ['GET','HEAD']){
    let status,headers,body
    respond({url:url+'?v=1',method},{writeHead(s,h){status=s;headers=h},end(b){body=b}})
    assert.equal(status,200)
    assert.equal(headers['Content-Type'],type)
    assert.equal(headers['Content-Length'],expected.length)
    assert.deepEqual(body,method==='GET'?expected:undefined)
  }
}
test('the standalone page references the full-size 1200 × 630 Open Graph and X preview',()=>{
  const meta=new Map()
  for(const [tag] of page.split('</head>')[0].matchAll(/<meta\b[^>]+>/g)){
    const key=tag.match(/(?:name|property)="([^"]+)"/)?.[1]
    if(key)meta.set(key,tag.match(/content="([^"]*)"/)?.[1])
  }
  for(const prefix of ['og','twitter']){
    assert.match(meta.get(prefix+':title'),/The Superintelligence Simulator/)
    assert.ok(meta.get(prefix+':description')?.trim())
    assert.match(meta.get(prefix+':image'),/\/og-card-v2\.png$/)
  }
  assert.equal(meta.get('twitter:card'),'summary_large_image')
  const png=readFileSync('public/og-card-v2.png')
  assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10])
  assert.equal(png.toString('ascii',12,16),'IHDR')
  assert.equal(png.readUInt32BE(16),1200)
  assert.equal(png.readUInt32BE(20),630)
  assert.equal(meta.get('og:image:width'),String(png.readUInt32BE(16)))
  assert.equal(meta.get('og:image:height'),String(png.readUInt32BE(20)))
  assert.equal(meta.get('twitter:image'),meta.get('og:image'))
  checkPreviewAsset(new URL(meta.get('og:image'),'https://example.test').pathname,'image/png',png)
})
function sensitivityRows(markup,active,headers){
  const head=markup.match(/<thead>([\s\S]*?)<\/thead>/)?.[1]
  assert.ok(head,'missing sensitivity headers')
  assert.deepEqual([...head.matchAll(/<th\b[^>]*>(.*?)<\/th>/g)].map(([,label])=>label),headers)
  const body=markup.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1]
  assert.ok(body,'missing sensitivity rows')
  return [...body.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g)].map(([,attrs,row],i)=>{
    assert.equal(attrs.includes('aria-current="true"'),i===active,'highlighted row '+i)
    return [...row.matchAll(/<t[hd]\b[^>]*>(.*?)<\/t[hd]>/g)].map(([,cell])=>cell.replace(/<[^>]+>/g,'').trim())
  })
}
test('all four allocation × Apollo rows use full live grids and follow controls while the audit stays open',()=>{
  const {byId,click}=mount(390,'?starship_launches_2028=140')
  const audit=byId('audit')
  audit.open=true
  audit.ontoggle()
  function verify(mode,active){
    const expected=[]
    for(const rule of [1,0])for(const treatment of [0,1]){
      const grid=engine.run81ScenarioGrid({starship_launches_2028:140,earth_allocation_rule:rule,apollo_lease_treatment:treatment},mode)
      expected.push([rule?'Guided':'Existing',treatment?'Inside':'On top',String(grid.clearSpaceX),
        String(grid.contested),String(grid.clearRival),grid.capabilityWins+'/81'])
    }
    const panel=byId('toggle-sensitivity').innerHTML
    const headers=['Earth rule','Apollo','Clear SpaceX','Contested','Clear Rival','Cap wins']
    assert.deepEqual(sensitivityRows(panel,active,headers),expected)
    byId('open-model').onclick()
    assert.ok(byId('model-content').innerHTML.includes(panel))
    byId('close-model').onclick()
  }
  verify('standalone',0)
  click('earth_allocation_rule',0)
  click('apollo_lease_treatment',1)
  click('modes',1)
  verify('merged',3)
})
test('the outlook reconciles three live cost cases to orbital capacity, cumulative FCF, NPV and peak gross debt',()=>{
  const {byId,click}=mount(850)
  function verify(values,mode,active){
    const expected=[32,42,70].map(cost=>{
      const run=engine.runSimulation({...values,orbital_cost_per_watt_usd:cost},mode)
      const sx=run.final.labs.spacex
      const peak=Math.max(...run.quarters.map(q=>q.labs.spacex.debt))
      return ['$'+cost+'/W',sx.orbital.toFixed(2)+' GW',cash(sx.cumulativeFCF),cash(sx.npv),cash(peak)]
    })
    const scores=byId('scores').innerHTML
    const table=scores.match(/<table\b[^>]*id="orbital-sensitivity"[\s\S]*?<\/table>/)?.[0]
    assert.ok(table)
    const headers=['Cost','2036 orbit','Cum. FCF','NPV','Peak gross debt']
    assert.deepEqual(sensitivityRows(table,active,headers),expected)
  }
  verify({},'standalone',1)
  const scores=byId('scores').innerHTML
  assert.match(scores,/class="finance-context"/)
  for(const phrase of ['$260B/yr','25%','switching','still rising','2036','3× borrowing limit'])assert.ok(scores.includes(phrase),phrase)
  assert.match(scores,/\$12(?:\.0)?T\/yr/)
  const cost=byId('orbital_cost_per_watt_usd')
  cost.value='0'
  cost.oninput()
  verify({orbital_cost_per_watt_usd:15},'standalone',-1)
  const penalty=byId('orbital_latency_inference_penalty')
  penalty.value='0'
  penalty.oninput()
  assert.doesNotMatch(byId('scores').innerHTML,/25% orbital inference/)
  click('presets',1)
  click('modes',2)
  verify(data.presets[1].overrides,'merged',0)
})
test('export requests 1200 × 675 PNG and draws the footer in all modes',async()=>{
  const {click,byId,downloads,words}=mount()
  for(let m=0;m<3;m++){
    click('modes',m);await byId('download').onclick()
    assert.equal(downloads.length,m+1)
    assert.match(downloads[m],/\.png$/)
  }
  assert.equal(words.filter(s=>s==='@DrivenByNikiG').length,3)
})

test('the masthead and footer expose the same configurable repository and the full thesis',()=>{
  const body=page.split('<script>')[0]
  const config=readFileSync('src/lib/editorial.ts','utf8')
  const repo=config.match(/export const GITHUB_REPO_URL = '([^']+)'/)[1]
  const thesis=config.match(/export const THESIS = '([^']+)'/)[1]
  assert.match(thesis,/^ARK ran 81 scenarios and SpaceX won 80 of them/)
  assert.match(thesis,/52 live parameters in an open model with its own 81-scenario grid\.$/)
  assert.ok(body.includes('<p class="thesis">'+thesis+'</p>'))
  for(const region of [body.split('<header class="mast">')[1].split('</header>')[0],body.split('<footer>')[1].split('</footer>')[0]]){
    assert.ok(region.includes('href="'+repo+'"'))
    assert.ok(region.includes('Open Code'))
  }
  assert.ok(!body.includes('{{GITHUB_REPO_URL}}') && !body.includes('{{THESIS}}'))
})
test('all 52 settings are visibly classified, separately from their factual references',()=>{
  const {click,byId}=mount(330)
  const count=markup=>(markup.match(/class="micro-source" title="Assumption \/ Slider">(?:Assumption|Assumed \/ modeled)</g)??[]).length
  const basic=byId('basic').innerHTML
  assert.equal(count(basic),6)
  const assumption=page.match(/\.micro-source\s*\{([^}]*)\}/)[1]
  assert.match(assumption,/text-transform:\s*uppercase/)
  assert.doesNotMatch(assumption,/border|background/)
  assert.match(page,/\.slider \.reference\s*\{[^}]*border:\s*1px solid/)
  assert.ok(basic.includes('Lease · SEC Filing'))
  assert.ok(basic.includes(data.entities.spacex.compute_and_orbital.orbital_ramp_start_year.value+' guidance'))
  const google=byId('parameters').innerHTML.split('class="slider"').find(block=>block.includes('id="google_2026_gw"'))
  assert.match(google,/>Assumed \/ modeled</)
  assert.doesNotMatch(google,/CapEx guidance|class="reference /i)
  let advanced=0
  for(let i=0;i<5;i++){
    click('groups',i)
    const markup=byId('parameters').innerHTML
    const n=count(markup)
    assert.equal(n,(markup.match(/type="range"/g)??[]).length+Number(markup.includes('id="earth_allocation_rule"')))
    advanced+=n
  }
  assert.equal(advanced,46)
})
test('the ARK reference stays fixed while the live capability comparison follows presets and mode',()=>{
  const {click,byId}=mount()
  function check(score,flip){
    const text=byId('scores').innerHTML.replace(/<[^>]*>/g,'')
    assert.ok(text.includes('ARK closed model: 80/81 wins · Flip 2033–2034'))
    assert.ok(text.includes('Your live scenario: '+score+'/81 wins · Flip '+flip))
    assert.ok(text.includes('ARK figures are comparison targets only, never model inputs.'))
  }
  reference.forEach(({capabilityWins,flipYear},i)=>{
    click('presets',i)
    check(capabilityWins,flipYear??'Never')
  })
  click('modes',2)
  byId('see-delta').onclick()
  assert.equal(byId('comparison').focused,true)
  assert.equal(byId('comparison').hidden,false)
  click('modes',0)
  assert.equal(byId('comparison').hidden,true)
  click('presets',0)
  check(reference[0].capabilityWins,reference[0].flipYear??'Never')
})
test('Model & Sources explains all five loops, the disclosed anchors and the selected merger settings',()=>{
  const {click,byId}=mount(330)
  const dialog=byId('model-dialog')
  byId('open-model').onclick()
  assert.equal(dialog.open,true)
  const body=byId('model-content').innerHTML
  assert.equal((body.match(/<li>/g)??[]).length,5)
  assert.equal((body.match(/>SEC Filing</g)??[]).length,4)
  assert.ok(body.includes('OpenAI') && body.includes('Reported') && body.includes('annualized'))
  assert.ok(body.includes('O_fixed') && body.includes('Assumption / Slider'))
  assert.ok(body.includes('Engine v2.3.2 assumptions')&&body.includes('The other 48 settings'))
  for(const phrase of ['orbital delay','Earth grid growth','orbital cost','research edge persistence','Google’s 2026 starting capacity',
    '1.35×','$65B','$260B','1.6 GW','1 GW from SpaceX','$5.5B','$120.5B','$32/W','$42/W','$9.7B/GW-yr',
    '$6.7B/GW-yr','$14.9B/GW-yr','21%','6.5%','8.28%','5 GW/yr','2 GW/yr'])
    assert.ok(body.includes(phrase),phrase)
  assert.ok(body.includes('September 30, 2026')&&body.includes('pro forma cash after its November IPO'))
  for(const key of ['orbital_payload_basis','cadence_basis','pad_basis','fcc_basis','orbital_cost_basis','anthropic_ipo_basis'])
    assert.ok(body.includes('href="'+data.calibration[key].url+'"'),key)
  for(const fact of ['6 MW','10 MW','20 MW','100 dedicated compute flights','3,000','10,000','Starmind',
    '$0.70/W-year','$0.08/kWh','no terminal value','Distressed runs','positive trailing EBITDA','6.5 GW'])
    assert.ok(body.includes(fact),fact)
  assert.doesNotMatch(body,/\$60\.355B|\$90\.144B|\$18\.3B|\$35\.5B/)
  for(const n of ['89.855','38.844','265.098','126.118','232.351','6.2','100','0','51.3','2.565'])
    assert.ok(body.includes('$'+n+'B'),n)
  for(const n of ['4.5','4.0','2.5']) assert.ok(body.includes('$'+n+'B'))
  for(const phrase of ['20 quarters','6.10 GW','22 GW/yr','12% annual growth','NOL','adds depreciation back once',
    '30% of cash above','net debt','3×','$84.75B','2.5%','4.1%','5.1%','7.1 GW','55 GW','30 GW','85 GW','130 GW','Middle East','Europe','Canada','Asia','50–55%','45–50%','Microsoft','Amazon/AWS','Meta','Oracle','3% annually','31.8%','34%','2.6%',data.calibration.foundry_basis.url])
    assert.ok(body.includes(phrase),phrase)
  const disclosures=body.replaceAll('&gt;','>')
  assert.match(disclosures,/S-1 >100 kW\/t planning spec \(implies ~10 MW per 100 t Starship V3 flight\)/)
  assert.match(disclosures,/rivals.{0,50}same orbital \$\/W/i)
  assert.match(disclosures,/nearly half/i)
  assert.match(disclosures,/48–55 GW/)
  assert.match(data.calibration.earth_basis.source,/July 21, 2026/)
  assert.doesNotMatch(disclosures,/July 29, 2026|more than half|bull benchmark/i)
  for(const note of [data.calibration.ark_cost_basis.notes,disclosures]){
    assert.match(note,/ARK’s central orbital case[^.]*\$6\.7B\/GW-yr/)
    assert.match(note,/SpaceX’s terrestrial benchmark[^.]*\$9\.7B\/GW-yr/)
    assert.match(note,/industry terrestrial benchmark[^.]*\$14\.9B\/GW-yr/)
  }
  assert.ok(body.includes('2027 Q4') && body.includes('six quarters') && body.includes('15%'))
  assert.ok(body.includes('0.4 GW') && body.includes('$45.447B') && body.includes('$9.523B'))
  byId('close-model').onclick()
  assert.equal(dialog.open,false)
  click('groups',4)
  const close=byId('merger_close_quarter')
  close.value='0'
  close.oninput()
  byId('open-model').onclick()
  assert.ok(byId('model-content').innerHTML.includes('2027 Q2'))
  byId('show-audit').onclick()
  assert.equal(dialog.open,false)
  assert.equal(byId('audit').open,true)
  assert.equal(byId('audit').querySelector('summary').focused,true)
})
test('PNG copy and both scores stay tied to the selected preset, active mode and 2036 shares',async()=>{
  const {byId,click,words,downloads}=mount()
  const names=['Neutral baseline','ARK benchmark','Honest bear','Anthropic exits','Orbital delay','SpaceX + Tesla']
  const modes=['SpaceX Standalone','SpaceX + Tesla Merged','Side-by-Side Delta']
  for(let i=0;i<reference.length;i++){
    const row=reference[i]
    for(let j=0;j<modes.length;j++){
      click('presets',i)
      click('modes',j)
      const start=words.length
      await byId('download').onclick()
      const card=words.slice(start)
      assert.ok(card.some(text=>text.startsWith('Engine v2.3.2')))
      for(const label of ['@DrivenByNikiG','Open model · run your own scenario',names[i],modes[j],
        '2036 revenue share','2036 GW share','Capability wins','Revenue wins']) assert.ok(card.includes(label),label)
      const scores=byId('scores').innerHTML
      const gridValues=[...scores.matchAll(/>(\d+)<small> \/ 81/g)].map(match=>match[1]+' / 81')
      assert.equal(gridValues.length,2)
      assert.equal(card[card.indexOf('Capability wins')+1],gridValues[0])
      assert.equal(card[card.indexOf('Revenue wins')+1],gridValues[1])
      if((j===0)===(row.mode==='standalone')){
        assert.equal(card[card.indexOf('2036 revenue share')+1],(100*row.final.labs.spacex.share).toFixed(1)+'%')
        assert.equal(card[card.indexOf('2036 GW share')+1],(100*row.gwShare).toFixed(1)+'%')
      }
    }
  }
  assert.equal(downloads.length,18)
})

test('orbital icons are available to Next, the standalone file and local preview',()=>{
  const svg=readFileSync('src/app/icon.svg','utf8')
  const ico=readFileSync('public/favicon.ico')
  assert.match(svg,/<ellipse[^>]+rotate\(-29 28 20\)/)
  assert.equal(svg.match(/<circle/g)?.length,2)
  assert.ok(page.includes('href="data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')+'"'))
  assert.deepEqual([...ico.subarray(0,8)],[0,0,1,0,1,0,32,32])
  assert.equal(ico.readUInt32LE(14)+ico.readUInt32LE(18),ico.length)
  checkPreviewAsset('/favicon.ico','image/x-icon',ico)
  checkPreviewAsset('/icon.svg','image/svg+xml',Buffer.from(svg))
})
test('all slider outputs keep units on a single tabular line and expose the default tick',()=>{
  assert.match(readFileSync('src/components/Controls.tsx','utf8'),/<output className="whitespace-nowrap tabular-nums"/)
  assert.match(page,/\.advanced-grid \.slider output\s*\{[^}]*white-space:\s*nowrap;[^}]*font-variant-numeric:\s*tabular-nums;/)
  assert.doesNotMatch(page,/\.slider output\s*\{[^}]*white-space:\s*normal/)
  const {click,byId}=mount(330)
  const groups=[byId('basic').innerHTML]
  for(let n=0;n<5;n++){
    click('groups',n)
    groups.push(byId('parameters').innerHTML)
  }
  const markup=groups.join('')
  assert.equal(markup.match(/<output [^>]*class="whitespace-nowrap tabular-nums"/g)?.length,50)
  assert.equal(markup.match(/class="default-tick"/g)?.length,50)
  assert.equal(byId('out-anthropic_2026_gw').textContent,'1.6 GW')
  assert.ok(markup.includes('<small>Drag</small>')&&markup.includes('<small>Freeze start</small>'))
  assert.doesNotMatch(markup,/<small>(?:% drag|qtr \(0=none\))<\/small>/)
})
test('Victory map tooltip, click, keyboard and scenario link agree on both axes',async()=>{
  const {click,byId,link}=mount(330,'?recursive_self_improvement=0')
  const chart=byId('chart')
  const other=byId('out-recursive_self_improvement').textContent
  click('chart-tabs',5)
  assert.equal(chart.innerHTML.match(/role="gridcell"/g)?.length,549)
  assert.equal(chart.innerHTML.match(/aria-selected="true"/g)?.length,1)
  const settings={recursive_self_improvement:0}
  checkOutlook(chart.innerHTML,engine.runSimulation(settings),engine.run81ScenarioGrid(settings),true)
  assert.match(chart.innerHTML,/victory-live/)
  assert.match(chart.innerHTML,/--map-inset:11px/)
  assert.match(page,/\.victory-surface\s*\{[^}]*margin:\s*var\(--map-inset\)/)
  assert.match(page,/\.victory-surface::before\s*\{[^}]*inset:\s*calc\(-1 \* var\(--map-inset\)\)/)
  assert.match(chart.innerHTML,/class="victory-live" style="--vx:0%/)
  assert.doesNotMatch(chart.innerHTML,/NaN|undefined|Infinity/)
  const surface=chart.querySelector('.victory-surface')
  const pointer={clientX:850,clientY:5,detail:1}
  surface.getBoundingClientRect=()=>({left:0,top:0,width:900,height:610})
  surface.onpointermove(pointer)
  const tip=chart.querySelector('.victory-tip')
  assert.equal(tip.hidden,false)
  assert.match(tip.innerHTML,/4 years delay · 75%\/yr/)
  assert.equal(tip.innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim(),
    '4 years delay · 75%/yr grid growth Google leads by 6.7% Click to apply')
  assert.doesNotMatch(tip.innerHTML,/victory-values|\d+\.\d{4}/)
  surface.onclick(pointer)
  assert.match(chart.innerHTML,/class="victory-live" style="--vx:100%/)
  const next={...settings,orbital_delay_years:4,earth_grid_growth_cap:75}
  checkOutlook(chart.innerHTML,engine.runSimulation(next),engine.run81ScenarioGrid(next),true)
  assert.equal(byId('out-orbital_delay_years').textContent,'4 yrs')
  assert.equal(byId('out-earth_grid_growth_cap').textContent,'75%/yr')
  assert.ok(chart.innerHTML.includes('aria-activedescendant="victory-at-0-8"'))
  for(const key of ['ArrowLeft','ArrowDown','Enter']){
    chart.querySelector('.victory-surface').onkeydown({key,preventDefault(){}})
  }
  assert.equal(byId('out-orbital_delay_years').textContent,'3.5 yrs')
  assert.equal(byId('out-earth_grid_growth_cap').textContent,'74%/yr')
  assert.equal(byId('out-recursive_self_improvement').textContent,other)
  await byId('copy').onclick()
  const query=new URL(link()).searchParams
  assert.equal(query.get('orbital_delay_years'),'3.5')
  assert.equal(query.get('earth_grid_growth_cap'),'74')
})
test('Top drivers renders eight ranked endpoint intervals and recomputes after a mode change',()=>{
  const {click,byId}=mount(330)
  click('chart-tabs',6)
  const view=()=>byId('chart').innerHTML
  const ids=()=>[...view().matchAll(/data-driver="([^"]+)"/g)].map(m=>m[1])
  const neutral=ids()
  assert.deepEqual(neutral,['quarterly_customer_churn','starship_cadence_cagr','orbital_delay_years',
    'google_2026_gw','training_compute_elasticity','orbital_mw_per_flight',
    'starship_launches_2028','faa_launch_spectrum_cap'])
  assert.match(view(),/drivers-bar drivers-down/)
  assert.match(view(),/drivers-bar drivers-up/)
  for(const label of ['Min','Now','Max'])assert.equal(view().split('>'+label+'<').length-1,8)
  assert.equal(view().match(/class="drivers-swing">[\d.]+ pp/g)?.length,8)
  assert.equal(view().match(/class="drivers-tip" role="tooltip"/g)?.length,8)
  assert.equal(byId('timeline').hidden,true)
  click('modes',2)
  assert.notDeepEqual(ids(),neutral)
  assert.match(view(),/SpaceX \+ Tesla AI revenue share/)
  assert.doesNotMatch(view(),/NaN|Infinity|undefined/)
})
test('all four time series start complete, reveal, pause, scrub, show milestones and reset',()=>{
  const {click,byId,flush}=mount()
  const host=byId('timeline'),chart=byId('chart')
  assert.match(host.innerHTML,/2032 Q2 Flip/)
  click('presets',1)
  click('modes',1)
  assert.match(host.innerHTML,/2031 Q1 Flip/)
  for(let tab=0;tab<=3;tab++){
    click('chart-tabs',tab)
    const play=host.querySelector('#play-decade')
    const range=host.querySelector('#quarter-scrub')
    const date=host.querySelector('.time-date')
    const event=host.querySelector('.time-event')
    assert.equal(host.hidden,false)
    assert.equal(range.value,'40')
    assert.equal(date.textContent,'2036 Q4')
    assert.match(chart.innerHTML,/aria-valuemax="40"/)
    play.onclick()
    assert.equal(date.textContent,'2027 Q1')
    assert.equal(play['aria-label'],'Pause')
    assert.match(chart.innerHTML,/aria-valuemax="1"/)
    flush()
    assert.equal(date.textContent,'2027 Q2')
    assert.match(chart.innerHTML,/<animate attributeName="width"/)
    play.onclick()
    flush()
    assert.equal(date.textContent,'2027 Q2')
    for(const [q,label] of [[4,'Merger closes'],[5,'Orbital compute online'],[17,'SpaceX leads on capability']]){
      range.value=String(q);range.oninput()
      assert.equal(event.hidden,false)
      assert.equal(event.textContent,label)
      assert.ok(chart.innerHTML.includes('aria-valuemax="'+q+'"'))
    }
    const area=chart.querySelector('.plot-area')
    area.onkeydown({key:'End',preventDefault(){}})
    assert.equal(area['aria-valuenow'],'17')
    assert.match(area.querySelector('.plot-tip').innerHTML,/2031 Q1/)
    assert.equal(area.querySelector('.plot-highlight').innerHTML.match(/<line /g).length,2)
    host.querySelector('#time-end').onclick()
    assert.equal(date.textContent,'2036 Q4')
    assert.equal(event.hidden,true)
    assert.equal(play['aria-label'],'Play the decade')
  }
  click('modes',0)
  const range=host.querySelector('#quarter-scrub')
  range.value='19'
  range.oninput()
  assert.equal(host.querySelector('.time-event').textContent,'SpaceX leads on capability')
  assert.equal(host.querySelector('.time-date').textContent,'2031 Q3')
  click('presets',5)
  assert.match(host.innerHTML,/2027 Q4 Merger/)
  assert.match(host.innerHTML,/2031 Q2 Flip/)
  click('presets',2)
  click('modes',1)
  assert.match(host.innerHTML,/2027 Q4 Merger/)
  assert.doesNotMatch(host.innerHTML,/\d{4} Q[1-4] Flip/)
})
test('decade playback completes once and cancels pending ticks when leaving the time series',()=>{
  const {click,byId,flush}=mount()
  const host=byId('timeline'),play=host.querySelector('#play-decade')
  play.onclick()
  for(let i=1;i<=40;i++){
    assert.equal(host.querySelector('#quarter-scrub').value,String(i))
    flush()
  }
  assert.equal(play['aria-pressed'],'false')
  play.onclick()
  click('chart-tabs',6)
  const before=byId('chart').innerHTML
  flush()
  assert.equal(byId('chart').innerHTML,before)
  click('chart-tabs',0)
  assert.equal(host.querySelector('#quarter-scrub').value,'40')
})
test('delta PNG and executive strip show the same signed changes, flip direction and selected preset',async()=>{
  const {click,byId,words,downloads}=mount()
  click('modes',2)
  const strip=byId('scores').innerHTML.split('class="metrics"')[0]
  assert.match(strip,/Standalone → Merged/)
  assert.match(strip,/2032 → 2031/)
  await byId('download').onclick()
  assert.equal(downloads.length,1)
  assert.ok(words.includes('SpaceX Standalone vs. SpaceX + Tesla Merged'))
  assert.ok(words.includes('STANDALONE')&&words.includes('MERGED')&&words.includes('CHANGE'))
  for(const [label,merged,alone,delta,nextRow] of [
    ['Capability flip','2031','2032','-1 yr'],
    ['2036 revenue share','44.9%','43.2%','+1.75 pp'],
    ['Energized compute','90.67 GW','86.33 GW','+4.34 GW'],
    ['2036 Q4 FCF','$150.31B','$140.33B','+$9.98B','2036 Q4 cash'],
    ['2036 Q4 cash','$285.58B','$279.16B','+$6.42B','Capability wins']
  ]){
    const start=words.indexOf(label)
    // Read through the next financial row so an extra sub-line fails the check.
    const end=nextRow?words.indexOf(nextRow,start+1):start+4
    assert.deepEqual(words.slice(start,end),[label,merged,alone,delta])
    assert.ok(strip.includes(label)&&strip.includes(delta),label)
  }
  assert.ok(words.includes('@DrivenByNikiG')&&words.includes('Open model · run your own scenario'))
  words.length=0
  click('presets',2);click('modes',2)
  await byId('download').onclick()
  assert.match(byId('scores').innerHTML,/Never → Never/)
  assert.ok(words.includes('Honest bear')&&words.includes('Unchanged')&&words.includes('+$91.51B'))
  assert.ok(!words.includes('-1 yr'))
  words.length=0
  click('presets',1);click('modes',2)
  await byId('download').onclick()
  assert.match(byId('scores').innerHTML,/2031 → 2031/)
  assert.ok(words.includes('ARK benchmark')&&words.includes('Unchanged')&&words.includes('−$23.26B'))
  words.length=0
  click('presets',0);click('modes',2)
  click('earth_allocation_rule',0)
  const flights=byId('faa_launch_spectrum_cap')
  flights.value='0' // 500 flights per year
  flights.oninput()
  const delay=byId('orbital_delay_years')
  delay.value='5' // 2.5 years
  delay.oninput()
  await byId('download').onclick()
  assert.match(byId('scores').innerHTML,/Never → 2032/)
  assert.ok(words.includes('New lead')&&words.includes('CUSTOM SETTINGS'))
  click('modes',0)
  assert.doesNotMatch(byId('scores').innerHTML,/class="executive"/)
})
test('the Delta card still prints only one amount per cell when FCF and cash reach trillions',async()=>{
  const search=new URLSearchParams({mode:'delta',earth_ceiling_2035_gw:55,earth_allocation_rule:0,earth_grid_growth_cap:15,robotics_cloud_compute_t_2036:15,
    consumer_ai_take_rate:40,orbital_mw_per_flight:15,orbital_cost_per_watt_usd:15,quarterly_customer_churn:35,
    opensource_chinese_margin_crush:0,us_global_adoption_lag_qtrs:0,starship_launches_2028:500,
    earth_political_backlash:65,barbell_frontier_premium_share:15})
  const {byId,words}=mount(850,'?'+search)
  await byId('download').onclick()
  assert.deepEqual(words.slice(words.indexOf('2036 Q4 FCF'),words.indexOf('Capability wins')),[
    '2036 Q4 FCF','$1.1T','$1.1T','+$7.57B',
    '2036 Q4 cash','$9.5T','$9.4T','+$59.92B'
  ])
  assert.match(byId('scores').innerHTML,/2029 → 2029/)
  assert.ok(words.includes('Unchanged'))
})
test('copied filing summary separates reported, guidance and calibrated amounts',async()=>{
  const {byId,link}=mount(330)
  byId('open-model').onclick()
  const button=byId('copy-summary')
  assert.equal(button.textContent,'Copy 2026 Filing Summary')
  await button.onclick()
  assert.equal(button.textContent,'Filing summary copied')
  const text=link()
  assert.ok(text.includes('September 30, 2026')&&text.includes('Engine v2.3.2'))
  for(const phrase of ['$89.855B','$38.844B','$51.3B','$2.565B','6.10 GW','$128.7B','NOL','22 GW/yr','7.1 GW','55 GW','30 GW','85 GW','$232.351B','$84.75B',data.calibration.foundry_basis.url])
    assert.ok(text.includes(phrase),phrase)
  assert.equal(text.match(/\[SEC Filing\]/g)?.length,4)
  assert.match(text,/OpenAI · Nov. annualized revenue · \$50B \[Reported\]/)
  assert.match(text,/3 GW \[Guidance\]/)
  assert.match(text,/O_fixed · USD billions per quarter \[Assumption \/ Slider\]/)
  for(const n of ['4.5','4.0','2.5']) assert.ok(text.includes('$'+n+'B'))
  assert.doesNotMatch(text,/\$60\.355B|\$90\.144B|\$18\.3B|\$35\.5B/)
  assert.ok(byId('model-dialog').open)
})
