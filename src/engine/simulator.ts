import data from '../../data/inputs.json'
import { labs, type ByLab, type Lab, type LabState, type Mode, type OperatingState, type Parameters, type Quarter, type Run } from './types'

const { spacex, google, openai, anthropic, tesla } = data.entities
export const defaults = Object.fromEntries(data.default_parameters.map(p => [p.id,p.default])) as Parameters
const eps = 1e-6
const {min, max, exp} = Math
const cost = {spacex:spacex.compute_and_orbital.terrestrial_cost_per_watt_usd.value,google:48,openai:55,anthropic:54}
const efficiency = {spacex:0.72, google:1.12, openai:1.06, anthropic:1.15}
const dist = {spacex:0.5,google:1,openai:0.90,anthropic:0.72}
const calibration=data.calibration
const {opening_ai_share:openingShare,ai_gross_margin_pct:aiMargin}=calibration
const standardRate=calibration.standard_interest_pct/100
const apollo=spacex.financials.apollo_gpu_lease_facility_b.value
const marketCapB={
  spacex:1000*spacex.financials.market_cap_t.value,
  google:1000*google.financials.market_cap_t.value,
  openai:1000*openai.financials.valuation_t.value,
  anthropic:1000*anthropic.financials.market_cap_t.value
}
const contractMax=spacex.contracts_and_distribution.anthropic_contract_max_b.value
const leverage = {spacex:0.005,google:-0.01,openai:0.025,anthropic:0.01}
// Only AI overhead outside the reported segment operating margins remains.
export const fixedOpEx = {
  tag:'Assumption / Slider',
  source:'Q3 2026 calibration supplied by the model owner',
  spacex:4.5, openai:4, anthropic:2.5
}

function all<T>(fn:(lab:Lab)=>T):ByLab<T> {
  return {spacex:fn('spacex'),google:fn('google'),openai:fn('openai'),anthropic:fn('anthropic')}
}
function sum(x:ByLab<number>) {return x.spacex+x.google+x.openai+x.anthropic}
// Use dedicated Terafab output before competing for the shared supply.
function allocateSilicon(requested:ByLab<number>,supply:number,terafab:number) {
  const local=min(terafab,requested.spacex)
  const demand=sum(requested)-local
  const ratio=demand<=supply?1:supply/demand
  const delivered=all(i=>{
    const dedicated=i==='spacex'?local:0
    return ratio===1?requested[i]:dedicated+(requested[i]-dedicated)*ratio
  })
  return {delivered,local,ratio,shared:min(supply,demand)}
}
function leader(x:ByLab<LabState>, key:'capability'|'share') {
  return labs.reduce((best,i) => x[i][key] > x[best][key] ? i : best)
}
function nonAIBusiness(i:Lab,merged:boolean) {
  const {non_ai_revenue_b:sales,non_ai_operating_margin_pct:margin}=calibration
  const withTesla=merged && i==='spacex'
  const nonAIRevenue=(i==='google'||i==='spacex'?sales[i]:0)+(withTesla?sales.tesla:0)
  const nonAIOperatingProfit=((i==='google'||i==='spacex'?sales[i]*margin[i]:0)
    +(withTesla?sales.tesla*margin.tesla:0))/100
  // Exclude legacy overhead already netted out of the segment profits.
  const aiFixed=i==='google'?0:fixedOpEx[i]
  return {nonAIRevenue,nonAIOperatingProfit,aiFixed}
}

function initialState(p:Parameters):ByLab<LabState> {
  const empty = {orbital:0,cumulativeFCF:0,npv:0,creditDrawn:0,fundingGap:0,apolloBalance:0,equipmentCredit:0,
    netPPE:0,nol:0,cumulativeEquity:0}
  return {
    spacex:{...empty,earth:spacex.compute_and_orbital.guided_gw_2026q4.value,capability:1,share:openingShare.spacex,
      cash:spacex.financials.cash_and_marketable_securities_b.value,debt:spacex.financials.total_debt_and_leases_b.value},
    google:{...empty,earth:p.google_2026_gw,capability:1.42,share:openingShare.google,
      cash:google.financials.cash_and_marketable_securities_b.value,debt:google.financials.total_debt_q3_b.value},
    openai:{...empty,earth:p.openai_2026_gw,capability:1.36,share:openingShare.openai,
      cash:openai.financials.cash_balance_b.value,debt:openai.financials.funded_debt_q3_b.value},
    anthropic:{...empty,earth:p.anthropic_2026_gw,capability:1.45,share:openingShare.anthropic,
      cash:anthropic.financials.pro_forma_cash_post_ipo_b.value,debt:anthropic.financials.total_debt_q3_b.value},
  }
}

export function runSimulation(overrides:Partial<Parameters>={},mode:Mode='standalone'):Run {
  const p = {...defaults,...overrides}
  const initial = initialState(p)
  let previous:ByLab<LabState> = initial
  let flipYear:number|null = null
  const quarters:Quarter[] = []
  let cumulativeContractPaid=0
  const edge=p.research_edge_persistence/100
  const crush=p.opensource_chinese_margin_crush/100
  const wagePool=250*p.global_knowledge_wage_pool_t
  const openingEnterprise=calibration.opening_tam_b-calibration.opening_consumer_b
  // Solve the opening odds from the nominal enterprise ceiling. All paths
  // have the same measured starting point, including the delayed cohort.
  const openingOdds=wagePool*p.enterprise_wtp_share/100/openingEnterprise-1
  const openingAdoption=1/(1+openingOdds)
  const laggedOdds=openingOdds*exp(calibration.annual_adoption_log_odds_growth*p.us_global_adoption_lag_qtrs/4)
  const visibility=calibration.build_visibility_gw_2027
  const spend=calibration.capex_plan_b_2027
  // Only the expansion envelope changes. Both conventions recognize the
  // same equipment, liability, interest, amortization and delivery schedule.
  const incrementalApollo=p.apollo_lease_treatment===0?apollo:0
  const plans=all(i=>min(visibility[i],(spend[i]+(i==='spacex'?incrementalApollo:0))/cost[i])/4)
  const life=Math.round(4*p.chip_depreciation_years)
  // No opening pool of tax assets was supplied. Depreciate each financed or
  // cash purchase starting next quarter. A rolling sum avoids per-run arrays.
  const depreciableBasis=all(()=>0)
  const cashBase=all(i=>calibration.opening_tam_b*openingShare[i]+nonAIBusiness(i,false).nonAIRevenue+
    (i==='spacex'?calibration.lease_start_b_per_gw_quarter*calibration.contract_gw:0))
  const retention = (1-p.orbital_obsolescence_refresh_drag/100)**0.25
  let ye2027=0
  const refreshCost=all(i=>cost[i]*calibration.refresh_cost_fraction)
  const grid = ((1+p.earth_grid_growth_cap/100)**0.25-1)*(1-p.earth_political_backlash/100)
  const start = 5+Math.round(4*p.orbital_delay_years)
  const theta = max(0.25,1-0.65*p.agent_reasoning_compute_share/100)
  const usefulness=theta+(1-theta)*(1-p.orbital_latency_inference_penalty/100)
  const annualCost=all(i=>{
    const wacc=p.lab_wacc_base/100+leverage[i]
    // Purchased power is already in gross margins. Include it in the
    // investment comparison without charging the cash ledger a second time.
    const kE=cost[i]*(wacc+calibration.refresh_cost_fraction/p.chip_depreciation_years)
      +calibration.earth_power_opex_usd_per_watt_year
    const kO=p.orbital_cost_per_watt_usd*(wacc+p.orbital_obsolescence_refresh_drag/100)/usefulness
    return {kE,kO}
  })
  for (let q=1; q<=data.horizon.total_quarters; q++) {
    const t = (q-1)/4
    const year = 2027+Math.floor(t)
    const label = year+'Q'+(1+(q-1)%4)

    // 1. Close once. Book operations on installed equipment before committing this quarter’s cash.
    const since = q-p.merger_close_quarter
    const merged = mode==='merged' && since>=0
    if (merged && since===0) {
      const sx = previous.spacex
      previous = {...previous, spacex:{...sx,
        earth:sx.earth+tesla.compute_and_fleet.si_training_mw_2026q4_plan.value/1000,
        cash:sx.cash+tesla.financials.cash_and_investments_b.value,
        debt:sx.debt+tesla.financials.total_debt_and_leases_b.value}}
    }
    const integration = merged && since<6 ? 1-p.merger_execution_drag_pct/100 : 1
    const freeze = p.capital_market_freeze_quarter
    const haircut = freeze>0 && q>=freeze && q<freeze+4 ? p.capital_market_freeze_severity/100 : 0
    // 2. Bill physical power, independent of FLOP/W. Sales and lease receipts
    // accrue on opening capacity. End-of-quarter deliveries serve next quarter.
    const earth=all(i=>previous[i].earth)
    const orbital=all(i=>previous[i].orbital)
    const hw=(1+p.hardware_perf_per_watt_cagr/100)**t
    const costIndex=(1-p.inference_cost_drop_rate/100)**t
    const leasePrice=calibration.lease_start_b_per_gw_quarter*(1-calibration.lease_annual_drift_pct/100)**t
    const desiredContract=calibration.contract_gw*(q<p.anthropic_exit_quarter ? 1 : 1-p.anthropic_exit_pct/100)
    const leasable=0.45*earth.spacex
    const remaining=max(0,contractMax-cumulativeContractPaid)
    const contractPaid=min(remaining,min(leasable,desiredContract)*leasePrice)
    const contractGW=contractPaid/leasePrice
    cumulativeContractPaid+=contractPaid
    const spread=max(0.20,0.62-0.025*t)-p.spacex_lease_margin_threshold/100
    const extra=spread>0 ? min(0.28,1.1*spread) : 0.04
    const spot=max(0,min(leasable-contractGW,extra*earth.spacex))
    const leasedIn={spacex:0,google:0.3*spot,openai:0.3*spot,anthropic:contractGW+0.4*spot}
    const leased=sum(leasedIn)
    const leaseExpense=all(i=>leasedIn[i]*leasePrice)
    const net=all(i=>earth[i]+leasedIn[i]-(i==='spacex'?leased:0))
    const training = all(i=>(net[i]+orbital[i])*theta)
    const inference = all(i=>(net[i]+orbital[i]*(1-p.orbital_latency_inference_penalty/100))*(1-theta))
    const retainedEdge=edge+(1-edge)*exp(-0.22*t)
    const research=all(i=>1+(efficiency[i]-1)*retainedEdge)
    const alg = (1+(p.algorithmic_efficiency_cagr-1)*(1-p.safety_cadence_delay_pct/100))**t
    const best = previous[leader(previous,'capability')].capability
    const capability = all(i=>{
      const prior=previous[i].capability
      const effective=training[i]*hw*alg*research[i]
      const recursive=1+0.12*p.recursive_self_improvement/100*Math.log1p(prior)
      const moat=merged && i==='spacex' ? 1+0.18*p.physical_data_moat_weight/100 : 1
      const target=effective**p.training_compute_elasticity*recursive*moat
      const diffused=prior+(best-prior)*p.knowhow_diffusion_speed/100
      return 0.72*diffused+0.28*max(prior,target)
    })

    // 3. Blend US and international adoption, then route the two tiers separately.
    // Normalize each logistic at t=0. A later international midpoint slows
    // take-up continuously without introducing a second start date.
    const oddsGrowth=exp(calibration.annual_adoption_log_odds_growth*t)
    const progress=(odds:number)=>(oddsGrowth-1)/(oddsGrowth+odds)
    const takeup=0.45*progress(openingOdds)+0.55*progress(laggedOdds)
    const sigma=openingAdoption+(1-openingAdoption)*takeup
    const price=max(0.01,costIndex)
    const jevons=max(0.35,min(calibration.jevons_cap,(1/price)**(p.jevons_price_elasticity-1)))
    const enterprise=openingEnterprise*(sigma/openingAdoption)*min(calibration.max_wage_capture_pct/p.enterprise_wtp_share,jevons)
    const consumer=calibration.opening_consumer_b*(1+p.consumer_ai_take_rate/100)**t
    const robotics=250*p.robotics_cloud_compute_t_2036*takeup**1.4
    const tam=enterprise+consumer+robotics
    const peak = max(eps,capability.spacex,capability.google,capability.openai,capability.anthropic)
    const frontier = all(i=>exp(4*capability[i]/peak))
    const frontSum = max(eps,sum(frontier))
    const infSum = max(eps,sum(inference))
    const weight = p.barbell_frontier_premium_share/100
    const capped = all(i=>min(p.sovereign_ai_share_ceiling/100,
      weight*frontier[i]/frontSum+(1-weight)*inference[i]/infSum))
    const cappedSum = max(eps,sum(capped))

    // 4. Normalize both before and after applying lab-specific churn.
    const moved = all(i=>{
      const shield=merged && i==='spacex' ? 0.85 : dist[i]
      const k=p.quarterly_customer_churn/100*(1-p.captive_distribution_moat/100*shield)
      return previous[i].share+(capped[i]/cappedSum-previous[i].share)*k
    })
    const movedSum = max(eps,sum(moved))

    // 5. Settle payroll, leases, financing costs and tax before ordering
    // hardware. Book profit and the tax bridge use the same depreciation once.
    const finance=all(i=>{
      const last=previous[i]
      const share=moved[i]/movedSum
      const aiRevenue=tam*share
      const aiGrossProfit=aiRevenue*aiMargin[i]/100*(1-0.20*crush)
      const {nonAIRevenue,nonAIOperatingProfit,aiFixed}=nonAIBusiness(i,merged)
      const leaseRevenue=i==='spacex'?sum(leaseExpense):0
      const revenue=aiRevenue+nonAIRevenue+leaseRevenue
      const opex=0.22*aiRevenue+aiFixed

      // The Q3 balance sheet predates Apollo. Recognize the equipment right
      // and obligation together in Q1. Principal is financing, never interest.
      const apolloIssued=i==='spacex'&&q===1?apollo:0
      const facility=last.apolloBalance+apolloIssued
      const apolloPrincipal=q===calibration.apollo_term_quarters?facility:min(facility,apollo/calibration.apollo_term_quarters)
      const apolloBalance=facility-apolloPrincipal
      const interest=((last.debt-last.apolloBalance)*standardRate+facility*spacex.financials.apollo_gpu_lease_rate_pct.value/100)/4
      const profitBeforeDepreciation=aiGrossProfit+nonAIOperatingProfit+leaseRevenue-leaseExpense[i]-opex-interest
      const depreciation=min(last.netPPE,max(0,depreciableBasis[i])/life)
      const preTaxProfit=profitBeforeDepreciation-depreciation
      const nolCreated=max(0,-preTaxProfit)
      const nolUsed=min(last.nol,max(0,preTaxProfit))
      const nol=last.nol+nolCreated-nolUsed
      const taxableIncome=max(0,preTaxProfit-nolUsed)
      const tax=taxableIncome*calibration.corporate_tax_pct/100
      const operatingCashFlow=preTaxProfit-tax+depreciation

      // Include this quarter's operations. Annualize the mean until four
      // observations are available. Quarter one also seeds the cash buffer.
      const ebitda=profitBeforeDepreciation+interest
      const prior=q>1?quarters[q-2].labs[i]:undefined
      let trailing=ebitda
      for(let j=max(0,q-4);j<q-1;j++) trailing+=quarters[j].labs[i].ebitda
      const ebitdaTTM=4*trailing/min(q,4)
      const buffer=prior?prior.opex+prior.interest+prior.leaseExpense:opex+interest+leaseExpense[i]
      const withTesla=merged&&i==='spacex'
      const referenceSales=cashBase[i]+(withTesla?calibration.non_ai_revenue_b.tesla:0)
      const creditLimit=calibration.credit_base_b[i]*(revenue/referenceSales)**calibration.credit_revenue_exponent*(1-haircut)
      const openingNetDebt=last.debt+apolloIssued-last.cash
      const debtRoom=min(creditLimit,max(0,p.net_debt_ebitda_limit*ebitdaTTM-openingNetDebt))
      const valuation=marketCapB[i]+(withTesla?tesla.financials.market_cap_t.value*1000:0)
      const equityRoom=valuation*p.equity_pct/400
      const buildBudget=max(0,operatingCashFlow)+0.30*max(0,last.cash-buffer)+debtRoom+equityRoom
      // The budget is a policy allowance. Test the full cash waterfall before
      // committing a watt so an operating loss cannot be spent on equipment.
      const available=last.cash-last.fundingGap+operatingCashFlow-apolloPrincipal
      const spendable=min(buildBudget,max(0,available+equityRoom+debtRoom-buffer))
      return {share,aiRevenue,aiGrossProfit,nonAIRevenue,nonAIOperatingProfit,leaseRevenue,revenue,opex,
        apolloIssued,apolloPrincipal,apolloBalance,interest,profitBeforeDepreciation,depreciation,preTaxProfit,
        nolCreated,nolUsed,nol,taxableIncome,tax,operatingCashFlow,ebitda,ebitdaTTM,buffer,
        creditLimit,debtRoom,equityRoom,buildBudget,spendable}
    })

    const flights = q<start ? 0 : min(p.faa_launch_spectrum_cap,
      p.starship_launches_2028*(1+p.starship_cadence_cagr/100)**((q-start)/4))
    const rival = year<p.rival_orbital_coalition_year ? 0 :
      0.8*1.60**(2027+t-p.rival_orbital_coalition_year)/4
    const orbit = {spacex:flights*p.orbital_mw_per_flight*integration/4000,google:0.55*rival,openai:0,anthropic:0.45*rival}

    // Replacement chips have first claim on both cash and available silicon.
    // A retired vintage can never reappear in a later quarter's refresh queue.
    const refreshDue=all(i=>{
      const old=q>life?quarters[q-life-1].labs[i]:undefined
      const openingDue=q>life-4&&q<=life?initial[i].earth/4:0
      const teslaDue=merged&&i==='spacex'&&since===life?tesla.compute_and_fleet.si_training_mw_2026q4_plan.value/1000:0
      return openingDue+teslaDue+(old?old.earthAdditions+old.refreshGW:0)
    })
    const fundedRefresh=all(i=>min(refreshDue[i],finance[i].spendable/refreshCost[i]))
    const tsmcCapacity=p.tsmc_hbm_foundry_cap_gw/4*(1+calibration.foundry_growth_pct/100)**(year-2027)
    const terafab=merged&&year>=2030?p.tesla_terafab_relief_gw_2030/4:0
    const replacements=allocateSilicon(fundedRefresh,tsmcCapacity,terafab)
    const retired=all(i=>max(0,refreshDue[i]-replacements.delivered[i]))
    const surviving=all(i=>max(0,earth[i]-retired[i]))
    const installed=sum(surviving)
    // Fit the shared path to actual deliveries at YE 2027. The specified
    // exponent reaches 1 in 2035 Q4 and continues through 2036.
    const earthCeiling=q<=4?installed+sum(plans):ye2027*(p.earth_ceiling_2035_gw/ye2027)**((q-4)/32)
    const earthPool=q<=4?sum(plans):max(0,earthCeiling-installed)
    const orders=all(i=>{
      const f=finance[i]
      const outstanding=previous[i].equipmentCredit+f.apolloIssued
      const eligible=q<=calibration.apollo_delivery_quarters?max(0,outstanding-apollo*max(0,1-q/4)):0
      const refreshCapex=replacements.delivered[i]*refreshCost[i]
      const remaining=max(0,f.spendable-refreshCapex)
      const bypass=i==='spacex'&&merged?p.tesla_megapack_grid_bypass_gw*integration/4:0
      const growth=surviving[i]*grid+bypass
      const earthPlan=q<=4?plans[i]:p.earth_allocation_rule===1?max(growth,plans[i]):growth
      const orbitalPlan=orbit[i]
      // Reserve cheaper orbital orders before asking the common grid for
      // power. Otherwise defer orbit until Earth rationing releases spare cash.
      const {kE,kO}=annualCost[i]
      const firstOrbit=kO<kE?min(orbitalPlan,remaining/p.orbital_cost_per_watt_usd):0
      const earthFunds=max(0,remaining-firstOrbit*p.orbital_cost_per_watt_usd)+eligible
      const earthRequest=min(earthPlan,earthFunds/cost[i])
      return {earthPlan,orbitalPlan,earthRequest,refreshCapex,remaining,firstOrbit,eligible,outstanding,kE,kO}
    })
    const requests=sum(all(i=>orders[i].earthRequest))
    const earthRation=q<=4||requests===0?1:min(1,earthPool/requests)
    const expansion=all(i=>{
      const o=orders[i]
      const fundedEarth=o.earthRequest*earthRation
      const earthBill=max(0,fundedEarth*cost[i]-o.eligible)
      const fundedOrbit=o.kO<o.kE?o.firstOrbit:
        min(o.orbitalPlan,max(0,o.remaining-earthBill)/p.orbital_cost_per_watt_usd)
      return {fundedEarth,fundedOrbit,earthBill}
    })
    const requested=all(i=>expansion[i].fundedEarth+expansion[i].fundedOrbit)
    const newChips=allocateSilicon(requested,max(0,tsmcCapacity-replacements.shared),terafab-replacements.local)
    const localSilicon=replacements.local+newChips.local

    const states=all((i):OperatingState=>{
      const last=previous[i],f=finance[i]
      const {earthPlan,orbitalPlan,earthRequest,kE,kO,refreshCapex,eligible,outstanding}=orders[i]
      const {fundedEarth,fundedOrbit,earthBill}=expansion[i]
      const chips=newChips.delivered[i]
      const orbitFirst=kO<kE
      const first=min(orbitFirst?fundedOrbit:fundedEarth,chips)
      const second=max(0,chips-first)
      const earthAdditions=orbitFirst?min(fundedEarth,second):first
      const orbitalAdditions=orbitFirst?first:min(fundedOrbit,second)
      const additions=earthAdditions+orbitalAdditions
      const earthCapex=earthAdditions*cost[i]
      const orbitalCapex=orbitalAdditions*p.orbital_cost_per_watt_usd
      const capex=earthCapex+refreshCapex+orbitalCapex
      const apolloCredit=min(eligible,earthCapex)
      const equipmentCredit=outstanding-apolloCredit
      const cashCapex=capex-apolloCredit
      const netPPE=last.netPPE-f.depreciation+capex
      depreciableBasis[i]+=capex-(q>life?quarters[q-life-1].labs[i].capex:0)

      // Use only the financing necessary to protect the reserve after actual
      // deliveries. Equity is cash financing and never increases debt or FCF.
      const fcf=f.operatingCashFlow-cashCapex
      const liquid=last.cash-last.fundingGap+fcf-f.apolloPrincipal
      const need=max(0,f.buffer-liquid)
      const equityIssued=min(need,f.equityRoom)
      const draw=min(need-equityIssued,f.debtRoom)
      const repayment=min(max(0,liquid-f.buffer),max(0,fcf-f.apolloPrincipal),last.creditDrawn)
      const creditDrawn=last.creditDrawn+draw-repayment
      const financingFlow=equityIssued+draw-repayment-f.apolloPrincipal
      const debt=last.debt+f.apolloIssued+draw-repayment-f.apolloPrincipal
      const closing=liquid+equityIssued+draw-repayment
      // A shortfall after zero cash purchases is a payable carried into the
      // next quarter. Cash less that payable reconciles to actual inflows.
      const unmet=need-equityIssued-draw
      const fundingGap=unmet>1e-10?unmet:0
      const cash=need>0?f.buffer:max(f.buffer,closing)
      const npv=last.npv+fcf/(1+p.lab_wacc_base/100+leverage[i])**(q/4)
      return {...f,earth:surviving[i]+earthAdditions,orbital:orbital[i]*retention+orbitalAdditions,
        openingEarth:earth[i],netEarth:net[i],training:training[i],inference:inference[i],capability:capability[i],
        researchEfficiency:research[i],cash,debt,fcf,cumulativeFCF:last.cumulativeFCF+fcf,npv,
        leaseExpense:leaseExpense[i],leasedIn:leasedIn[i],capex,cashCapex,apolloCredit,equipmentCredit,netPPE,
        financingFlow,draw,repayment,creditDrawn,equityIssued,cumulativeEquity:last.cumulativeEquity+equityIssued,
        fundingGap,earthPlan,orbitalPlan,earthRequest,fundedEarth,fundedRefresh:fundedRefresh[i],
        fundedOrbit,earthBill,refreshDue:refreshDue[i],refreshGW:replacements.delivered[i],retiredGW:retired[i],
        refreshCapex,earthCapex,orbitalCapex,earthAdditions,orbitalAdditions,additions,kE,kO,usefulness}
    })
    if(q===4) ye2027=sum(all(i=>states[i].earth))
    const capabilityLeader = leader(states,'capability')
    if (flipYear===null && capabilityLeader==='spacex') flipYear=year
    quarters.push({q,year,label,labs:states,merged,integration,leased,leasePrice,contractPaid,contractGW,cumulativeContractPaid,
      sigma,jevons,enterprise,consumer,robotics,tam,totalGW:sum(all(i=>states[i].earth+states[i].orbital)),
      capabilityLeader,revenueLeader:leader(states,'share'),tsmcCapacity,terafab,localSilicon,
      earthCeiling,earthPool,earthRation,refreshRation:replacements.ratio,ration:newChips.ratio})
    previous=states
  }
  const final = quarters[quarters.length-1]
  const sx = final.labs.spacex
  // The borrowing test uses opening net debt. This realized ratio uses
  // closing net debt. Nonpositive EBITDA has no meaningful leverage multiple.
  let peakNetDebtToEbitda:number|null=null
  let distressed=false
  for(const quarter of quarters) {
    const {debt,cash,ebitdaTTM}=quarter.labs.spacex
    if(ebitdaTTM>0) peakNetDebtToEbitda=max(peakNetDebtToEbitda??-Infinity,(debt-cash)/ebitdaTTM)
    if(labs.some(i=>quarter.labs[i].fundingGap>0)) distressed=true
  }
  return {initial,quarters,final,flipYear,peakNetDebtToEbitda,distressed,gwShare:(sx.earth+sx.orbital)/max(eps,final.totalGW)}
}
