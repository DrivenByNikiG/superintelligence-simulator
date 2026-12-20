import assert from 'node:assert/strict'
import data from '../../../data/inputs.json'
import { defaults, runSimulation } from '../simulator'
import { labs, type Lab, type Mode, type Parameters } from '../types'

const tolerance=1e-8
function close(actual:number,expected:number,field:string) {
  assert.ok(Math.abs(actual-expected)<tolerance,field+' expected '+expected+', got '+actual)
}
const earthCost={spacex:33,google:48,openai:55,anthropic:54}
const waccSpread={spacex:0.005,google:-0.01,openai:0.025,anthropic:0.01}
const marketCap={spacex:2070,google:3440,openai:1250,anthropic:2070}
const guided={spacex:6.1/4,google:4/4,openai:40/55/4,anthropic:2/4}
const scarce:Partial<Parameters>={
  earth_ceiling_2035_gw:130,earth_grid_growth_cap:75,earth_political_backlash:0,tsmc_hbm_foundry_cap_gw:15,
  starship_launches_2028:500,orbital_mw_per_flight:15,starship_cadence_cagr:130,
  faa_launch_spectrum_cap:10000,orbital_cost_per_watt_usd:15,
  google_2026_gw:14,openai_2026_gw:10,anthropic_2026_gw:7,
  consumer_ai_take_rate:40,robotics_cloud_compute_t_2036:15,
  enterprise_wtp_share:45,global_knowledge_wage_pool_t:95
}

export function accounting(it:(name:string,check:()=>void)=>void) {
  it('reconciles 2027 visibility, cash plans, Apollo equipment and affordability for every lab',()=>{
    const visible={spacex:10,google:4,openai:2.5,anthropic:2}
    const cashPlan={spacex:150,google:200,openai:40,anthropic:108}
    for(const inside of [0,1]) for(const freeze of [0,1]) for(const mode of ['standalone','merged'] as const) {
      const run=runSimulation({apollo_lease_treatment:inside,capital_market_freeze_quarter:freeze,capital_market_freeze_severity:95,
        merger_close_quarter:2,tesla_megapack_grid_bypass_gw:10},mode)
      const firstYear=run.quarters.slice(0,4)
      for(const q of firstYear) for(const id of labs) {
        const s=q.labs[id]
        const facility=id==='spacex'?51.3:0
        const key=q.label+' '+id
        const annualCash=cashPlan[id]-(inside?facility:0)
        const limit=Math.min(visible[id],(annualCash+facility)/earthCost[id])/4
        close(s.earthPlan,limit,key+' planned GW')
        close(s.earthAdditions,Math.min(limit,(s.spendable+facility/4)/earthCost[id]),key+' delivered GW')
        assert.ok(s.cashCapex<=annualCash/4+tolerance,key+' cash plan')
        assert.equal(s.orbitalAdditions,0)
      }
      const annualGW=firstYear.reduce((sum,q)=>sum+q.labs.spacex.earthPlan,0)
      const cashLimit=inside?98.7:150
      close(annualGW,inside?150/33:6.1,'fundable annual plan')
      close(annualGW*33-51.3,cashLimit,'annual cash plan')
      close((10-annualGW)*33,inside?180:128.7,'unfunded guidance')
      close(firstYear.reduce((sum,q)=>sum+q.labs.spacex.apolloCredit,0),51.3,'annual equipment right')
      const cashSpent=firstYear.reduce((sum,q)=>sum+q.labs.spacex.cashCapex,0)
      if(!inside&&freeze&&mode==='standalone') assert.ok(cashSpent<150,'credit freeze constrains standalone build')
      else close(cashSpent,cashLimit,'cash and equity cover the remaining plan')
    }
  })

  it('matches Apollo equipment to Earth assets once, then retires the liability over 20 quarters',()=>{
    for(const apollo_lease_treatment of [0,1]) for(const run of [runSimulation({apollo_lease_treatment}),
      runSimulation({apollo_lease_treatment,capital_market_freeze_quarter:1,capital_market_freeze_severity:95},'merged')]) {
      for(const id of labs) {
        const facility=id==='spacex'?51.3:0
        let used=0,paid=0
        for(const q of run.quarters) {
          const s=q.labs[id], key=q.label+' '+id
          close(s.apolloIssued,q.q===1?facility:0,key+' new liability')
          close(s.apolloPrincipal,q.q<=20?facility/20:0,key+' principal')
          const prior=q.q===1?run.initial[id]:run.quarters[q.q-2].labs[id]
          const acquired=id==='spacex'&&q.q===defaults.merger_close_quarter&&q.merged?9.523:0
          const standard=prior.debt+acquired-prior.apolloBalance
          close(s.interest,(standard*0.065+(facility-paid)*0.0828)/4,key+' interest')
          const eligible=q.q<=8?Math.max(0,facility*Math.min(1,q.q/4)-used):0
          close(s.apolloCredit,Math.min(eligible,s.earthCapex),key+' equipment delivery')
          used+=s.apolloCredit
          paid+=s.apolloPrincipal
          close(s.apolloBalance,facility-paid,key+' principal left')
          close(s.equipmentCredit,facility-used,key+' equipment right')
          close(s.cashCapex+s.apolloCredit,s.capex,key+' gross CapEx')
          if(q.q>=8) close(used,facility,key+' fully delivered')
        }
        close(paid,facility,id+' fully repaid')
      }
    }
  })

  it('uses actual year-end 2027 Earth GW to grow one shared pool for both request rules',()=>{
    let rationed=0,unconstrained=0,guidedFloor=0
    for(const inside of [0,1]) for(const ceiling of [55,85,130]) for(const rule of [0,1]) for(const growth of [15,75]) {
      // Remove foundry competition here to test the shared grid constraint independently.
      const settings={apollo_lease_treatment:inside,earth_ceiling_2035_gw:ceiling,earth_allocation_rule:rule,earth_grid_growth_cap:growth,
        tsmc_hbm_foundry_cap_gw:300,earth_political_backlash:20,orbital_cost_per_watt_usd:100}
      const {quarters}=runSimulation(settings)
      const base=labs.reduce((total,id)=>total+quarters[3].labs[id].earth,0)
      const grid=((1+growth/100)**0.25-1)*0.80
      for(const q of quarters.slice(4)) {
        const installed=(id:Lab)=>quarters[q.q-2].labs[id].earth-q.labs[id].retiredGW
        const cap=base*(ceiling/base)**((q.q-4)/32)
        const pool=Math.max(0,cap-labs.reduce((total,id)=>total+installed(id),0))
        close(q.earthCeiling,cap,q.label+' geometric ceiling')
        if(q.q===36)close(q.earthCeiling,ceiling,'2035 Q4 endpoint')
        close(q.earthPool,pool,q.label+' residual pool')
        const requests=labs.map(id=>{
          const s=q.labs[id],key=q.label+' '+id
          const growing=installed(id)*grid
          const rate=id==='spacex'&&inside?150/33/4:guided[id]
          const plan=rule?Math.max(growing,rate):growing
          if(plan>growing+tolerance)guidedFloor++
          close(s.earthPlan,plan,key+' physical request limit')
          const available=Math.max(0,s.spendable-s.refreshCapex)
          const request=Math.min(plan,available/earthCost[id])
          close(s.earthRequest,request,key+' cash-limited request')
          return request
        })
        const requested=requests.reduce((a,b)=>a+b,0)
        const ratio=requested>0?Math.min(1,pool/requested):1
        close(q.earthRation,ratio,q.label+' grid ration')
        if(ratio<1)rationed++
        if(ratio===1&&requested>0)unconstrained++
        for(const [i,id] of labs.entries()) {
          const s=q.labs[id]
          close(s.fundedEarth,requests[i]*ratio,q.label+' '+id+' pro-rata Earth GW')
          close(s.earthAdditions,s.fundedEarth,q.label+' '+id+' delivery with ample silicon')
        }
        const total=labs.reduce((sum,id)=>sum+q.labs[id].earth,0)
        assert.ok(total<=cap+tolerance,q.label+' all labs must share one ceiling')
      }
    }
    assert.ok(rationed&&unconstrained&&guidedFloor,'exercise both grid regimes and the guided floor')

    // An acquisition can bring already-lit sites into the group after 2027.
    const late=runSimulation({earth_ceiling_2035_gw:55,earth_grid_growth_cap:75,
      google_2026_gw:14,openai_2026_gw:10,anthropic_2026_gw:7,merger_close_quarter:12},'merged')
    const merger=late.quarters[11]
    close(merger.labs.spacex.openingEarth,late.quarters[10].labs.spacex.earth+0.4,'acquired sites')
    assert.ok(labs.reduce((sum,id)=>sum+merger.labs[id].openingEarth,0)>merger.earthCeiling)
    close(merger.earthPool,0,'only new connections are rationed')
    for(const id of labs)close(merger.labs[id].earthAdditions,0,'no additions above cap')
  })

  it('orders cheaper useful power first, then recycles residual funds across Earth and orbit',()=>{
    let cheapOrbit=0,cheapEarth=0,limitedOrbit=0,limitedEarth=0
    const builders=new Set<string>()
    assert.equal(data.calibration.earth_power_opex_usd_per_watt_year,0.70)
    const marginal=runSimulation({orbital_cost_per_watt_usd:26}).quarters[4].labs.spacex
    assert.ok(marginal.kE-0.70<marginal.kO&&marginal.kO<marginal.kE,'recurring power changes the order at $26/W')
    for(const price of [15,26,32,42,100]) for(const penalty of [0,75]) for(const inputs of [{},scarce]) {
      const p={...defaults,...inputs,orbital_cost_per_watt_usd:price,orbital_latency_inference_penalty:penalty,
        capital_market_freeze_quarter:5,capital_market_freeze_severity:95}
      const run=runSimulation(p)
      const theta=Math.max(0.25,1-0.65*p.agent_reasoning_compute_share/100)
      const useful=theta+(1-theta)*(1-penalty/100)
      for(const q of run.quarters.slice(4)) for(const id of labs) {
        const s=q.labs[id], key=q.label+' '+id
        const wacc=p.lab_wacc_base/100+waccSpread[id],cost=earthCost[id]
        const kE=cost*(wacc+0.5/p.chip_depreciation_years)+0.70
        const kO=price*(wacc+p.orbital_obsolescence_refresh_drag/100)/useful
        const orbitFirst=kO<kE
        close(s.usefulness,useful,key+' latency-weighted usefulness')
        close(s.kE,kE,key+' annualized Earth cost')
        close(s.kO,kO,key+' annualized orbital cost')
        const available=Math.max(0,s.spendable-s.refreshCapex)
        const firstOrbit=orbitFirst?Math.min(s.orbitalPlan,available/price):0
        const request=Math.min(s.earthPlan,Math.max(0,available-firstOrbit*price)/cost)
        close(s.earthRequest,request,key+' cost-ordered Earth request')
        const earth=request*q.earthRation
        const orbit=orbitFirst?firstOrbit:Math.min(s.orbitalPlan,Math.max(0,available-earth*cost)/price)
        close(s.fundedEarth,earth,key+' grid-adjusted Earth funding')
        close(s.fundedOrbit,orbit,key+' orbital funding')
        if(s.orbitalPlan>tolerance&&s.earthPlan>tolerance&&available>tolerance) {
          if(orbitFirst)cheapOrbit++
          else cheapEarth++
          if(orbitFirst&&request+tolerance<Math.min(s.earthPlan,available/cost))limitedEarth++
          if(!orbitFirst&&orbit+tolerance<Math.min(s.orbitalPlan,available/price))limitedOrbit++
        }
        if(s.orbitalAdditions>tolerance)builders.add(id)
        assert.ok(s.cashCapex>=-tolerance&&s.cashCapex<=s.spendable+tolerance,key)
        assert.ok(s.earthAdditions>=0&&s.orbitalAdditions>=0&&s.refreshGW>=0,key)
        close(s.additions,s.earthAdditions+s.orbitalAdditions,key+' delivered GW')
        close(s.earthCapex,s.earthAdditions*cost,key+' Earth CapEx')
        close(s.orbitalCapex,s.orbitalAdditions*price,key+' orbital CapEx')
        close(s.refreshCapex,s.refreshGW*cost*0.5,key+' refresh CapEx')
        close(s.capex,s.earthCapex+s.orbitalCapex+s.refreshCapex,key+' total CapEx')
      }
    }
    assert.deepEqual([...builders].sort(),['anthropic','google','spacex'])
    assert.ok(cheapOrbit&&cheapEarth&&limitedOrbit&&limitedEarth,'exercise both cost orders under scarce funding')
  })

  it('rations replacement silicon globally before growth, including dedicated Tesla supply',()=>{
    let tightRefresh=0,tightExpansion=0
    for(const mode of ['standalone','merged'] as const) for(const cap of [15,22]) {
      const run=runSimulation({...scarce,tsmc_hbm_foundry_cap_gw:cap,chip_depreciation_years:2.5},mode)
      let rationed=false
      for(const q of run.quarters) {
        const shared=cap*1.12**(q.year-2027)/4
        const local=q.merged&&q.year>=2030?5/4:0
        close(q.tsmcCapacity,shared,q.label+' annualized foundry')
        close(q.terafab,local,q.label+' Terafab')
        const sx=q.labs.spacex
        const localRefresh=Math.min(local,sx.fundedRefresh)
        const request=labs.reduce((total,id)=>total+q.labs[id].fundedRefresh,0)-localRefresh
        const refreshRatio=request>0?Math.min(1,shared/request):1
        close(q.refreshRation,refreshRatio,q.label+' priority chip ration')
        const spare=Math.max(0,shared-request*refreshRatio)
        const localExpansion=Math.min(local-localRefresh,sx.fundedEarth+sx.fundedOrbit)
        const expansion=labs.reduce((total,id)=>total+q.labs[id].fundedEarth+q.labs[id].fundedOrbit,0)-localExpansion
        const expansionRatio=expansion>0?Math.min(1,spare/expansion):1
        close(q.ration,expansionRatio,q.label+' expansion chip ration')
        close(q.localSilicon,localRefresh+localExpansion,q.label+' Tesla chips in use')
        for(const id of labs) {
          const s=q.labs[id],key=q.label+' '+id
          const dedicated=id==='spacex'?localRefresh:0
          close(s.refreshGW,dedicated+(s.fundedRefresh-dedicated)*refreshRatio,key+' refresh allocation')
          const dedicatedBuild=id==='spacex'?localExpansion:0
          const chips=dedicatedBuild+(s.fundedEarth+s.fundedOrbit-dedicatedBuild)*expansionRatio
          close(s.additions,chips,key+' total expansion')
          if(s.kO<s.kE)close(s.orbitalAdditions,Math.min(chips,s.fundedOrbit),key+' cheaper orbit first')
          else close(s.earthAdditions,Math.min(chips,s.fundedEarth),key+' cheaper Earth first')
        }
        const granted=labs.reduce((total,id)=>total+q.labs[id].additions+q.labs[id].refreshGW,0)
        const standard=granted-q.localSilicon
        assert.ok(standard<=q.tsmcCapacity+tolerance,q.label)
        if(refreshRatio<1)tightRefresh++
        if(expansionRatio<1)tightExpansion++
        if(refreshRatio<1||expansionRatio<1) {
          close(standard,q.tsmcCapacity,q.label+' foundry utilization')
          if(mode==='standalone'||q.terafab>0) rationed=true
        }
      }
      assert.ok(rationed,mode+' should ration supply')
    }
    assert.ok(tightRefresh&&tightExpansion,'exercise shortages in both chip queues')
  })

  it('bills each lease recipient exactly for the GW received and conserves both dollars and power',()=>{
    const retirement={opensource_chinese_margin_crush:75,anthropic_exit_pct:100,quarterly_customer_churn:2,
      spacex_lease_margin_threshold:75,chip_depreciation_years:2.5,equity_pct:0}
    let leasedBeforeRetirement=false
    for(const run of [runSimulation(),runSimulation({anthropic_exit_pct:100,anthropic_exit_quarter:2},'merged'),
      runSimulation(retirement)]) {
      const first=run.quarters[0]
      close(first.leasePrice,5.5,'opening price')
      close(first.contractGW,1,'opening contract')
      for(const q of run.quarters) {
        const sx=q.labs.spacex
        close(q.leasePrice,5.5*0.97**((q.q-1)/4),q.label+' physical price')
        if(q.q>1) assert.ok(q.leasePrice<run.quarters[q.q-2].leasePrice)
        // Sales are earned before any quarter-end retirements and new deliveries.
        for(const id of labs) {
          const s=q.labs[id]
          const previous=q.q>1?run.quarters[q.q-2]:undefined
          const installation=previous?.labs[id].earth??run.initial[id].earth
          const acquired=id==='spacex'&&q.merged&&!previous?.merged?0.4:0
          close(s.openingEarth,installation+acquired,q.label+' '+id+' opening GW')
          close(s.earth,s.openingEarth+s.earthAdditions-s.retiredGW,q.label+' '+id+' closing GW')
          assert.ok(s.netEarth>=0,q.label+' '+id+' net leased GW')
        }
        if(q.leased>sx.earth+tolerance)leasedBeforeRetirement=true
        close(sx.openingEarth-sx.netEarth,q.leased,q.label+' supplied GW')
        close(sx.leaseRevenue,q.leased*q.leasePrice,q.label+' supplier revenue')
        assert.equal(sx.leaseExpense,0)
        let paid=0,received=0
        for(const id of ['google','openai','anthropic'] as const) {
          const s=q.labs[id]
          assert.equal(s.leaseRevenue,0)
          assert.ok(s.leasedIn>=0)
          close(s.netEarth-s.openingEarth,s.leasedIn,q.label+' '+id+' GW')
          close(s.leaseExpense,s.leasedIn*q.leasePrice,q.label+' '+id+' payment')
          paid+=s.leaseExpense
          received+=s.leasedIn
        }
        close(paid,sx.leaseRevenue,q.label+' lease dollars')
        close(received,q.leased,q.label+' lease GW')
        assert.ok(q.labs.anthropic.leasedIn+tolerance>=q.contractGW)
      }
    }
    assert.ok(leasedBeforeRetirement,'opening leases can exceed a fully retired closing fleet')
    const slow=runSimulation({inference_cost_drop_rate:25,hardware_perf_per_watt_cagr:15}).final
    assert.ok(runSimulation({inference_cost_drop_rate:80,hardware_perf_per_watt_cagr:15}).final.leasePrice===slow.leasePrice)
    assert.ok(runSimulation({inference_cost_drop_rate:25,hardware_perf_per_watt_cagr:65}).final.leasePrice===slow.leasePrice)
    const exit=runSimulation({anthropic_exit_pct:100,anthropic_exit_quarter:2}).quarters[1]
    assert.equal(exit.contractGW,0)
    assert.equal(exit.contractPaid,0)
    assert.ok(exit.labs.anthropic.leaseExpense>0,'canceling a contract does not waive spot charges')
  })

  it('prorates the final contracted GW at $120.5B and keeps subsequent spot payments separate',()=>{
    const run=runSimulation({anthropic_exit_pct:0,hardware_perf_per_watt_cagr:15,inference_cost_drop_rate:25})
    let paid=0,partial=false
    for(const q of run.quarters) {
      const remaining=120.5-paid
      close(q.contractPaid,Math.min(q.leasePrice,remaining),q.label+' contract charge')
      close(q.contractGW*q.leasePrice,q.contractPaid,q.label+' contract GW')
      if(q.contractGW>tolerance&&q.contractGW<1-tolerance) partial=true
      paid+=q.contractPaid
      assert.ok(paid<=120.5+tolerance)
      close(q.cumulativeContractPaid,paid,q.label+' cumulative payments')
    }
    assert.ok(partial)
    close(paid,120.5,'total contracted payments')
    assert.equal(run.final.contractGW,0)
    assert.ok(run.final.labs.anthropic.leaseExpense>0)
  })

  it('keeps segment operating contributions separate from AI sales and AI margin compression',()=>{
    const margins={spacex:0.60,google:0.62,openai:0.58,anthropic:0.52}
    const fixed={spacex:4.5,google:0,openai:4,anthropic:2.5}
    for(const crush of [0,75]) {
      const run=runSimulation({opensource_chinese_margin_crush:crush},'merged')
      for(const q of run.quarters) {
        const sales={spacex:q.merged?35:7,google:95,openai:0,anthropic:0}
        const income={spacex:7*0.34+(q.merged?28*0.026:0),google:95*0.318,openai:0,anthropic:0}
        let total=0
        for(const id of labs) {
          const s=q.labs[id], key=q.label+' '+id
          close(s.aiRevenue,q.tam*s.share,key+' AI revenue')
          close(s.aiGrossProfit,s.aiRevenue*margins[id]*(1-0.20*crush/100),key+' AI profit')
          close(s.nonAIRevenue,sales[id],key+' non-AI revenue')
          close(s.nonAIOperatingProfit,income[id],key+' non-AI profit')
          close(s.revenue,s.aiRevenue+sales[id]+s.leaseRevenue,key+' total revenue')
          close(s.opex,0.22*s.aiRevenue+fixed[id],key+' costs outside operating margins')
          total+=s.aiRevenue
        }
        close(total,q.tam,q.label+' end-customer spend')
      }
    }
  })

  it('depreciates every vintage, carries losses without refunds and adds depreciation back once',()=>{
    let losses=0,shielded=0,taxed=0
    for(const years of [2.5,4,6]) {
      const run=runSimulation({chip_depreciation_years:years},'merged')
      const life=4*years
      for(const id of labs) {
        let nol=0,basis=0
        for(const [index,q] of run.quarters.entries()) {
          const s=q.labs[id], key=q.label+' '+id
          const vintages=run.quarters.slice(Math.max(0,index-life),index)
          const dep=vintages.reduce((total,v)=>total+v.labs[id].capex/life,0)
          const beforeDep=s.aiGrossProfit+s.nonAIOperatingProfit+s.leaseRevenue-s.leaseExpense-s.opex-s.interest
          const profit=beforeDep-dep
          const taxable=Math.max(0,profit-nol)
          close(s.profitBeforeDepreciation,beforeDep,key+' before depreciation')
          close(s.depreciation,dep,key+' depreciation')
          basis+=s.capex-dep
          close(s.netPPE,basis,key+' undepreciated basis')
          close(s.preTaxProfit,profit,key+' book pretax')
          close(s.nolCreated,Math.max(0,-profit),key+' loss')
          close(s.nolUsed,Math.min(nol,Math.max(0,profit)),key+' NOL shield')
          nol=Math.max(0,nol-profit)
          close(s.nol,nol,key+' loss carryforward')
          close(s.taxableIncome,taxable,key+' taxable profit')
          close(s.tax,taxable*0.21,key+' cash tax')
          close(s.operatingCashFlow,beforeDep-s.tax,key+' operating cash')
          if(profit<0) losses++
          if(s.nolUsed>0) shielded++
          if(s.tax>0) taxed++
        }
      }
    }
    assert.ok(losses&&shielded&&taxed)
  })

  it('pays refresh before expansion and removes unrefreshed GW exactly once at each vintage expiry',()=>{
    let refreshed=0,retired=0,shortFunds=0
    for(const years of [2.5,4,6]) for(const cap of [15,300]) for(const stress of [true,false]) {
      const life=4*years,closeAt=4
      const run=runSimulation({...(stress?{...scarce,equity_pct:0,net_debt_ebitda_limit:2,
          enterprise_wtp_share:5,global_knowledge_wage_pool_t:35,jevons_price_elasticity:0.5,
          consumer_ai_take_rate:5,robotics_cloud_compute_t_2036:0.5,opensource_chinese_margin_crush:75}:{}),
        chip_depreciation_years:years,tsmc_hbm_foundry_cap_gw:cap,merger_close_quarter:closeAt},'merged')
      for(const q of run.quarters) for(const id of labs) {
        const s=q.labs[id],key=q.label+' '+id
        const last=q.q===1?run.initial[id]:run.quarters[q.q-2].labs[id]
        const acquired=id==='spacex'?0.4:0
        const opening=q.q>life-4&&q.q<=life?run.initial[id].earth/4:0
        const aged=q.q>life?run.quarters[q.q-life-1].labs[id]:undefined
        const due=opening+(q.q===closeAt+life?acquired:0)+(aged?aged.earthAdditions+aged.refreshGW:0)
        const price=0.5*earthCost[id]
        const funded=Math.min(due,s.spendable/price)
        close(s.refreshDue,due,key+' aging chips')
        close(s.fundedRefresh,funded,key+' replacement priority')
        close(s.refreshCapex,s.refreshGW*price,key+' paid refresh')
        close(s.retiredGW,due-s.refreshGW,key+' expired and unrefreshed')
        close(s.earth,last.earth+s.earthAdditions-s.retiredGW+(q.q===closeAt?acquired:0),key+' site power')
        assert.ok(s.retiredGW>=0&&s.refreshGW>=0&&s.refreshGW<=funded+tolerance,key)
        if(s.refreshGW>tolerance) refreshed++
        if(s.retiredGW>tolerance) retired++
        if(due>funded+tolerance) {
          shortFunds++
          close(s.additions,0,key+' no new GW with unaffordable maintenance')
        }
      }
    }
    assert.ok(refreshed&&retired&&shortFunds)
  })

  it('annualizes four-quarter EBITDA and applies net debt, market value and buffer limits per lab',()=>{
    assert.deepEqual([defaults.net_debt_ebitda_limit,defaults.equity_pct],[3,2.5])
    const initialSales={spacex:7+5.5,google:95,openai:0,anthropic:0}
    const scenarios:[Mode,Partial<Parameters>][]=[
      ['standalone',{}],['merged',{merger_close_quarter:6}],
      ['standalone',{...scarce,equity_pct:0,net_debt_ebitda_limit:2}],
      ['merged',{...scarce,equity_pct:5,net_debt_ebitda_limit:5,capital_market_freeze_quarter:8,
        capital_market_freeze_severity:95}]
    ]
    let blocked=0,limited=0,full=0,cut=0
    for(const [mode,overrides] of scenarios) {
      const p={...defaults,...overrides}
      const run=runSimulation(overrides,mode)
      for(const [j,q] of run.quarters.entries()) for(const id of labs) {
        const s=q.labs[id],key=q.label+' '+id
        const prior=run.quarters[j-1]?.labs[id]
        const last=prior??run.initial[id]
        const merged=id==='spacex'&&q.merged
        const acquired=merged&&q.q===p.merger_close_quarter
        const debt=last.debt+(acquired?9.523:0)+s.apolloIssued
        const cash=last.cash+(acquired?45.447:0)
        const operatingCosts=prior??s
        const buffer=operatingCosts.opex+operatingCosts.interest+operatingCosts.leaseExpense
        close(s.buffer,buffer,key+' liquidity reserve')
        const window=run.quarters.slice(Math.max(0,j-3),j+1)
        const profits=window.map(({labs})=>{
          const v=labs[id]
          return v.aiGrossProfit+v.nonAIOperatingProfit+v.leaseRevenue-v.leaseExpense-v.opex
        })
        const ttm=4*profits.reduce((sum,n)=>sum+n,0)/profits.length
        close(s.ebitda,profits[profits.length-1],key+' EBITDA')
        close(s.ebitdaTTM,ttm,key+' annualized trailing EBITDA')
        const freeze=p.capital_market_freeze_quarter
        const frozen=freeze>0&&q.q>=freeze&&q.q<freeze+4
        const scale=s.revenue/(65*run.initial[id].share+initialSales[id]+(merged?28:0))
        const line=data.calibration.credit_base_b[id]*scale**0.30*(frozen?1-p.capital_market_freeze_severity/100:1)
        const room=Math.min(line,Math.max(0,p.net_debt_ebitda_limit*ttm-(debt-cash)))
        close(s.creditLimit,line,key+' scaled credit after freeze')
        close(s.debtRoom,room,key+' net leverage headroom')
        if(room===0)blocked++
        else if(room+tolerance<line)limited++
        else full++
        const equity=(marketCap[id]+(merged?1490:0))*p.equity_pct/400
        close(s.equityRoom,equity,key+' 2026 market value allowance')
        const budget=0.30*Math.max(0,cash-buffer)+Math.max(0,s.operatingCashFlow)+room+equity
        close(s.buildBudget,budget,key+' build budget')
        const available=cash-last.fundingGap+s.operatingCashFlow+room+equity-s.apolloPrincipal-buffer
        const affordable=Math.min(budget,Math.max(0,available))
        close(s.spendable,affordable,key+' cash after mandatory payments')
        assert.ok(s.cashCapex<=affordable+tolerance,key+' operating reserve is protected')
        if(available+tolerance<budget&&budget>0)cut++
      }
    }
    assert.ok(blocked&&limited&&full&&cut,'exercise credit ceiling, partial and full headroom, liquidity cuts')
  })

  it('issues equity only on demand before borrowing, then repays only from surplus after the reserve',()=>{
    const distressed={...scarce,enterprise_wtp_share:5,global_knowledge_wage_pool_t:35,
      jevons_price_elasticity:0.5,orbital_cost_per_watt_usd:100,tsmc_hbm_foundry_cap_gw:85,
      consumer_ai_take_rate:5,robotics_cloud_compute_t_2036:0.5,opensource_chinese_margin_crush:75,
      anthropic_exit_quarter:2,anthropic_exit_pct:100,spacex_lease_margin_threshold:75,
      quarterly_customer_churn:2,capital_market_freeze_quarter:8,capital_market_freeze_severity:95,equity_pct:0}
    const runs=[runSimulation(),runSimulation({merger_close_quarter:6},'merged'),runSimulation(scarce),
      runSimulation(distressed),runSimulation({...scarce,equity_pct:0},'merged')]
    let draws=0,repayments=0,equityOnly=0,both=0,unused=0
    for(const run of runs) for(const id of labs) {
      let equity=0,npv=0
      for(const [j,q] of run.quarters.entries()) {
        const s=q.labs[id],key=q.label+' '+id
        const last=run.quarters[j-1]?.labs[id]??run.initial[id]
        const closeNow=id==='spacex'&&q.merged&&!run.quarters[j-1]?.merged
        const openingDebt=last.debt+(closeNow?9.523:0)
        const openingCash=last.cash+(closeNow?45.447:0)
        const standardDebt=openingDebt-last.apolloBalance
        const facility=last.apolloBalance+s.apolloIssued
        close(s.interest,(standardDebt*0.065+facility*0.0828)/4,key+' interest')
        close(s.fcf,s.operatingCashFlow-s.cashCapex,key+' FCF')
        close(s.cumulativeFCF,last.cumulativeFCF+s.fcf,key+' cumulative FCF')
        npv+=s.fcf/(1+defaults.lab_wacc_base/100+waccSpread[id])**(q.q/4)
        close(s.npv,npv,key+' discounted FCF only, no terminal value')
        const available=openingCash-last.fundingGap+s.fcf-s.apolloPrincipal-s.buffer
        const issue=Math.min(s.equityRoom,Math.max(0,-available))
        const draw=Math.min(s.debtRoom,Math.max(0,-available-issue))
        const repayment=Math.max(0,Math.min(available,last.creditDrawn,s.fcf-s.apolloPrincipal))
        equity+=issue
        close(s.equityIssued,issue,key+' issued equity')
        close(s.cumulativeEquity,equity,key+' cumulative equity')
        close(s.draw,draw,key+' debt for residual deficit')
        close(s.repayment,repayment,key+' post-build sweep')
        close(s.creditDrawn,last.creditDrawn+draw-repayment,key+' revolver balance')
        close(s.financingFlow,issue+draw-repayment-s.apolloPrincipal,key+' financing including equity')
        close(s.debt,openingDebt+s.apolloIssued+draw-repayment-s.apolloPrincipal,key+' debt excluding equity')
        close(s.cash-s.fundingGap,openingCash-last.fundingGap+s.fcf+s.financingFlow,key+' cash reconciliation')
        close(s.fundingGap,Math.max(0,-available-issue-draw),key+' unfunded operating deficit')
        if(s.fundingGap>tolerance)close(s.cashCapex,0,key+' deficit requires zero cash CapEx')
        assert.ok(s.creditDrawn>=-tolerance&&s.cash>=s.buffer-tolerance&&s.fundingGap>=0,key)
        if(s.draw>tolerance)draws++
        if(s.repayment>tolerance)repayments++
        if(s.equityIssued>tolerance&&s.draw<tolerance)equityOnly++
        if(s.equityIssued>tolerance&&s.draw>tolerance)both++
        if(s.equityRoom>tolerance&&s.equityIssued<tolerance)unused++
      }
    }
    assert.ok(draws&&repayments&&equityOnly&&both&&unused)
  })

  it('checks the delay and isolates lost lease receipts from the return of leased compute',()=>{
    const preset=data.presets.find(p=>p.id==='spacex_tesla_merged')!.overrides
    for(const [mode,settings] of [['standalone',{}],['standalone',{earth_allocation_rule:0}],['merged',{}],['merged',preset]] as const) {
      const baseline=runSimulation(settings,mode).final.labs.spacex
      const delayed=runSimulation({...settings,orbital_delay_years:2},mode).final.labs.spacex
      assert.ok(delayed.earth+delayed.orbital<baseline.earth+baseline.orbital,mode+' delay reduces delivered GW')
      assert.ok(delayed.share<baseline.share,mode+' delay reduces share')
      for(const quarter of [2,4]) {
        const [hold,partial,exit]=[0,50,100].map(pct=>
          runSimulation({...settings,anthropic_exit_pct:pct,anthropic_exit_quarter:quarter},mode))
        assert.ok(exit.final.cumulativeContractPaid<partial.final.cumulativeContractPaid)
        assert.ok(partial.final.cumulativeContractPaid<hold.final.cumulativeContractPaid)
        // The physical transfer reverses as the lease is cut. The revenue lost
        // and the extra capacity available for training can pull share in opposite directions.
        const full=hold.quarters[quarter-1]
        for(const [scenario,fraction] of [[partial,0.5],[exit,1]] as const) {
          const change=scenario.quarters[quarter-1]
          const sx=change.labs.spacex,prior=full.labs.spacex
          const savings=full.labs.anthropic.leaseExpense-change.labs.anthropic.leaseExpense
          close(savings,fraction*full.leasePrice,'Anthropic saves only the contract bill')
          close(prior.leaseRevenue-sx.leaseRevenue,savings,'SpaceX loses the same lease bill')
          assert.ok(sx.training>prior.training&&sx.operatingCashFlow<prior.operatingCashFlow)
        }
        if(quarter===2) {
          const [a,b,c]=[hold,partial,exit].map(r=>r.final.labs.spacex.share)
          if(mode==='standalone')assert.ok(c<b&&b<a,'the standalone lab loses share after an early exit')
          else assert.ok(c>a&&a>b,'in merged mode a partial exit lowers share but a full exit raises it')
        }
      }
    }
  })

  it('adds Terafab only where shared chip supply actually constrains construction',()=>{
    for(const cap of [15,22,300]) for(const ceiling of [55,85,130]) {
      const [off,on]=[0,5].map(relief=>runSimulation(
        {tsmc_hbm_foundry_cap_gw:cap,earth_ceiling_2035_gw:ceiling,tesla_terafab_relief_gw_2030:relief},'merged'))
      assert.deepEqual(on.quarters.slice(0,12),off.quarters.slice(0,12))
      const sx=on.final.labs.spacex,without=off.final.labs.spacex
      if(cap===300||(cap===22&&ceiling===55)) {
        assert.ok(off.quarters.every(q=>q.refreshRation===1&&q.ration===1))
        close(sx.earth+sx.orbital,without.earth+without.orbital,'no extra GW with spare chips')
        close(sx.share,without.share,'no automatic Terafab bonus')
      } else {
        assert.ok(off.quarters.some((q,i)=>q.ration<1&&on.quarters[i].localSilicon>0))
        if(cap===22&&ceiling===85) assert.ok(on.quarters.every(q=>q.ration===1),'Terafab covers the neutral shortfall')
        assert.ok(sx.earth+sx.orbital>without.earth+without.orbital,'dedicated chips increase merged GW')
        assert.ok(sx.share>without.share,'dedicated chips increase merged share')
      }
    }
  })
}
