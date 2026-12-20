import data from '../../data/inputs.json'
import { gridDelays } from '../engine/grid'
import { defaults, fixedOpEx } from '../engine/simulator'
import { labs, type ParameterId, type Parameters, type Run, type View, type Wins } from '../engine/types'

// Shared by the website, standalone build, filing summary and share cards.
export const PRODUCT_TITLE = 'The Superintelligence Simulator'
export const PREVIEW_DESCRIPTION = 'Test your assumptions about AI compute, financing and orbital power across 81 scenarios from 2027 to 2036. An open model by Driven by Niki G.'
export const PREVIEW_ALT = 'The Superintelligence Simulator by Driven by Niki G. Five companies, 52 parameters and 81 scenarios.'
export const GITHUB_REPO_URL = 'https://github.com/DrivenByNikiG/superintelligence-simulator'
export const THESIS = 'ARK ran 81 scenarios and SpaceX won 80 of them, but the model stayed closed. Explore 5 companies and 52 live parameters in an open model with its own 81-scenario grid.'
export const presetLabels: Record<string, string> = {
  neutral_baseline: 'Neutral baseline',
  ark_benchmark: 'ARK benchmark',
  honest_bear_spacex: 'Honest bear',
  anthropic_walks_early: 'Anthropic exits',
  orbital_delayed_faa_cap: 'Orbital delay',
  spacex_tesla_merged: 'SpaceX + Tesla',
}
export const compactModes:Record<View,string>={standalone:'Standalone',merged:'Merged',delta:'Delta'}
export const modeLabels: Record<View,string> = {
  standalone: 'SpaceX Standalone',
  merged: 'SpaceX + Tesla Merged',
  delta: 'Side-by-Side Delta',
}

export function shortSource(tag:string) {
  return tag==='Assumption / Slider' ? 'Assumption' : tag
}
export function auditLink({url,source,tag}:{url?:string;source:string;tag:string}) {
  if(url) return {href:url,label:'View source ↗'}
  if(tag==='Assumption / Slider') return null
  const query=(tag==='SEC Filing'?'site:sec.gov ':'')+source
  return {href:'https://www.google.com/search?q='+encodeURIComponent(query),label:'Search for source ↗'}
}
export const benchmarkNote = 'ARK figures are comparison targets only, never model inputs.'
export function benchmarkLines(grid:Wins,flipYear:number|null) {
  const ark=data.ark_benchmark_anchors
  return [
    {name:'ARK closed model',score:ark.spacex_capability_lead_wins+'/'+ark.total_scenarios,flip:ark.typical_flip_years.join('–')},
    {name:'Your live scenario',score:grid.capabilityWins+'/'+grid.total,flip:flipYear??'Never'}
  ]
}

export const feedbackLoops = [
  ['Build capacity', 'Labs replace aging chips first. They then buy the cheaper capacity per useful watt, on Earth or in orbit, before spending the balance on the other option. Shared power and chip supplies limit expansion.'],
  ['Train and serve', 'Each quarter uses opening capacity. Deliveries serve customers the next quarter. Leases move compute between labs. Training improves capability, while the other capacity serves customers. A share of each lab’s initial research advantage or disadvantage can persist.'],
  ['Estimate demand', 'Spending starts at the late-2026 run rate. Adoption follows an S-curve, and falling prices can lift enterprise spending by up to '+data.calibration.jevons_cap+'×.'],
  ['Track switching', 'Customers move gradually toward stronger or cheaper models. Existing distribution channels slow that shift.'],
  ['Reconcile cash and debt', 'Each lab keeps a cash buffer. If it needs funding, it issues equity first, then borrows and finally cuts purchases. Only surplus free cash flow after investment can repay the revolver.'],
]
export const scoreDefinition = 'For each 2036 Q4 result, compare SpaceX with its strongest rival. Divide the capability gap by the higher score. Leads over 5% count as Clear SpaceX or Clear Rival. Within ±5% is Contested. Binary wins still count first place, including close finishes. Revenue counts customer AI sales only. The flip is the first year SpaceX leads in any quarter, even if the lead later changes hands.'
export const gridDefinition = 'The 81 scenarios test your selected orbital delay and two longer delays (+1.5 and +3 years). Each delay is paired with every combination of Google’s 2026 starting capacity (5.0, 6.5 or 8.0 GW), the global four-lab 2035 Earth ceiling (55, 85 or 130 GW) and research edge persistence (0%, 50% or 100%). The other 48 settings, including Earth grid growth, orbital cost and Apollo treatment, stay as selected. The Victory map separately varies delay and grid growth.'
export function gridNote(delay:number) {
  const ceilings=data.calibration.grid_axes.earth_ceiling_2035_gw
  return 'The four-axis grid tests delays of '+gridDelays(delay).join(' / ')+' years and always includes Earth ceilings of '+ceilings.join(' / ')+' GW.'
}
export const gridHeaders = ['Orbital delay','Google 2026','Earth ceiling','Research edge persistence','Capability lead','Revenue lead','SpaceX flip','SpaceX share']
export function gridCells(axes:Partial<Parameters>) {
  return [axes.orbital_delay_years+' yrs',axes.google_2026_gw?.toFixed(1)+' GW',
    axes.earth_ceiling_2035_gw+' GW',axes.research_edge_persistence+'%']
}

const sources=data.entities
// Context badges describe the disclosed reference, never the chosen slider value.
const ramp = sources.spacex.compute_and_orbital.orbital_ramp_start_year
const lease = sources.spacex.contracts_and_distribution.anthropic_monthly_runrate_b
export const sliderReferences: Partial<Record<ParameterId,{label:string; source:string; kind:string}>> = {
  orbital_delay_years:{label:ramp.value+' guidance',source:ramp.source,kind:'guidance'},
  anthropic_exit_pct:{label:'Lease · '+lease.tag,source:lease.source,kind:'filing'},
  anthropic_exit_quarter:{label:'Lease · '+lease.tag,source:lease.source,kind:'filing'},
}
export const filingAnchors = [
  {name:'SpaceX',metric:'Q3 revenue',record:sources.spacex.financials.q3_2026_revenue_b},
  {name:'Tesla',metric:'Q3 revenue',record:sources.tesla.financials.q3_2026_revenue_b},
  {name:'Alphabet',metric:'Q3 revenue',record:sources.google.financials.q3_2026_revenue_b},
  {name:'Anthropic',metric:'Q3 revenue',record:sources.anthropic.financials.q3_2026_revenue_b},
  {name:'OpenAI',metric:'Nov. annualized revenue',record:sources.openai.financials.annualized_revenue_nov2026_b},
]
export const guidanceAnchor = sources.spacex.compute_and_orbital.guided_gw_2026q4
export const guidanceText = 'SpaceX guided to '+guidanceAnchor.value+' GW by year-end 2026. The orbital delay slider changes the timing of future launches.'
export const fixedCosts = [
  ['SpaceX',fixedOpEx.spacex],['OpenAI',fixedOpEx.openai],['Anthropic',fixedOpEx.anthropic]
] as const
export const fixedCostNote = 'These are quarterly AI costs in USD billions. SpaceX pays the same overhead in either mode. Google and Tesla operating margins already include their fixed costs.'
export const auditCosts = 'Fixed quarterly AI costs are $'+fixedOpEx.spacex+'B for SpaceX in either mode, $'+fixedOpEx.openai.toFixed(1)+'B for OpenAI and $'+fixedOpEx.anthropic+'B for Anthropic. Google and Tesla operating margins already include their fixed costs.'
export const sourceNote = 'Opening balances use September 30, 2026 data with one adjustment. Anthropic starts with pro forma cash after its November IPO. Operating volumes use year-end estimates.'
const sxFinance=sources.spacex.financials
const v2Inputs=data.calibration
const buildLimits=v2Inputs.build_visibility_gw_2027
const aiMargins=v2Inputs.ai_gross_margin_pct
const buildPlans=v2Inputs.capex_plan_b_2027
const otherSales=v2Inputs.non_ai_revenue_b
const otherMargins=v2Inputs.non_ai_operating_margin_pct
const sxWatts=sources.spacex.compute_and_orbital.terrestrial_cost_per_watt_usd.value
const sxFacility=sxFinance.apollo_gpu_lease_facility_b.value
const sxPlan=buildPlans.spacex+sxFacility
const sxTargetCost=buildLimits.spacex*sxWatts
export const expansionNote = 'By default, the 2027 plan assumes $'+buildPlans.spacex+'B of cash CapEx + $'+sxFacility+'B of Apollo equipment = $'+sxPlan.toFixed(1)+'B. At $'+sxWatts+'/W, that funds up to '+(sxPlan/sxWatts).toFixed(2)+' GW of new capacity if the entire facility is used in 2027. The '+buildLimits.spacex+' GW guidance would require $'+sxTargetCost+'B, leaving a $'+(sxTargetCost-sxPlan).toFixed(1)+'B shortfall. With '+guidanceAnchor.value+' GW at opening, the standalone plan supports up to '+(guidanceAnchor.value+sxPlan/sxWatts).toFixed(2)+' GW by year-end against guidance of '+sources.spacex.compute_and_orbital.guided_gw_2027q4.value+' GW. Funding and chip deliveries can reduce actual additions. Choosing Inside keeps the total at $'+buildPlans.spacex+'B, including the same $'+sxFacility+'B of equipment. That leaves $'+(buildPlans.spacex-sxFacility).toFixed(1)+'B cash and funds up to '+(buildPlans.spacex/sxWatts).toFixed(2)+' GW.'
export const q3BalancesNote = 'Q3 2026 cash and liquid investments totaled $'+sxFinance.cash_and_marketable_securities_b.value+'B for SpaceX, against $'+sxFinance.total_debt_and_leases_b.value+'B of debt and leases. Google held $'+sources.google.financials.cash_and_marketable_securities_b.value+'B against $'+sources.google.financials.total_debt_q3_b.value+'B of debt. Anthropic held $'+sources.anthropic.financials.cash_and_st_investments_q3_b.value+'B against $'+sources.anthropic.financials.total_debt_q3_b.value+'B of debt. The opening ledger replaces Anthropic’s Q3 cash with $'+sources.anthropic.financials.pro_forma_cash_post_ipo_b.value+'B pro forma after the IPO and concurrent placement. OpenAI’s exact balances are unavailable. The model uses $'+sources.openai.financials.cash_balance_b.value+'B as a lower bound for cash and assumes $'+sources.openai.financials.funded_debt_q3_b.value+'B in funded debt.'
type Disclosure=[string,string,{source:string;url:string}?]
export const allocationNotes:Disclosure[] = [
  ['Anthropic opening cash', v2Inputs.anthropic_ipo_basis.notes, v2Inputs.anthropic_ipo_basis],
  ['Shared Earth capacity', 'From 2028 Q1, the shared limit compounds from the four labs’ year-end 2027 Earth capacity to the selected 2035 ceiling. That growth rate continues through 2036. This limit covers all four labs worldwide.'],
  ['2035 scenarios', v2Inputs.earth_basis.notes, v2Inputs.earth_basis],
  ['2027 build pace', 'The 2027 build benchmark of roughly 11 GW exceeds the 7.1 GW U.S. annual grid connection record Bloomberg News reported on July 21, 2026. The neutral simulation adds about 12.8 GW in 2027. Other runs depend on financing and chip supply.', v2Inputs.connection_basis],
  ['Earth allocation rule', 'Existing base share scales requests with each lab’s installed Earth capacity. The default 2027 guided build rate sets a minimum request based on that year’s planned quarterly additions. Labs can only request what they can afford. If requests exceed the pool, each lab receives the same fraction of its request. Google’s 6.5 GW opening value is an estimate. SpaceX’s 10 GW of visibility is subject to the spending plan.'],
  ['Cash buffer', 'Labs reserve one quarter of operating expenses, interest and lease payments, using the previous quarter’s costs or current costs in 2027 Q1. The budget includes 30% of cash above this buffer, positive operating cash flow, available credit and equity capacity. Labs issue equity before drawing debt and cut spending if needed. If operating bills still exceed available funds after cash CapEx falls to zero, the model carries the unpaid balance forward separately. This shortfall creates no cash.'],
  ['Distressed runs', 'A Monte Carlo draw is flagged if any lab carries unpaid bills at its cash buffer in any quarter. Even if it recovers, the draw keeps this flag and stays in all reported distributions.'],
  ['Value and leverage', 'Cumulative FCF adds 40 quarterly free cash flows. NPV discounts them at the lab’s annual cost of capital, with no terminal value or credit for cash flows after 2036. Peak leverage uses quarter-end net debt divided by positive trailing EBITDA. It can exceed the borrowing limit when cash falls or earnings weaken.'],
  [defaults.net_debt_ebitda_limit+'× borrowing limit', 'The model allows new borrowing up to a net debt limit of '+defaults.net_debt_ebitda_limit+'× trailing four-quarter EBITDA. The model annualizes shorter histories. The 2× to 5× range is a model assumption. Net debt includes outstanding Apollo principal and deducts opening cash. The credit line also limits quarterly draws. Falling EBITDA can push existing leverage above the borrowing limit.'],
  ['Equity limit', 'The default annual allowance is '+defaults.equity_pct+'% of each lab’s 2026 market value, divided into four quarterly limits. OpenAI uses its private valuation. After close, the combined company uses the sum of the 2026 SpaceX and Tesla market values. Only actual issuance enters cash.'],
  ['2026 equity benchmarks', 'Alphabet’s $84.75B June program included $40B in potential at-the-market sales. The announced amount divided by $3.44T gives 2.46%, rounded to 2.5%. SpaceX’s net IPO proceeds imply about 4.1% and Anthropic’s gross offering and private placement imply about 5.1%.', v2Inputs.equity_basis],
]
export const equityAuditTitle='Cumulative equity issued · 2027–2036'
export function equityAudit(mode:View,run:Run,standalone?:Run) {
  const names={spacex:'SpaceX',google:'Google',openai:'OpenAI',anthropic:'Anthropic'}
  const headers=standalone?['Lab','Standalone','Merged']:['Lab',mode==='standalone'?'Standalone':'Merged']
  const rows=labs.map(id=>{
    const amount=(result:Run)=>'$'+result.final.labs[id].cumulativeEquity.toFixed(2)+'B'
    return [names[id],...(standalone?[amount(standalone)]:[]),amount(run)]
  })
  const arrears=(label:string,result:Run)=>labs.flatMap(id=>{
    const peak=Math.max(...result.quarters.map(q=>q.labs[id].fundingGap))
    if(peak===0) return []
    const end=result.final.labs[id].fundingGap
    return [label+names[id]+' deferred up to $'+peak.toFixed(2)+'B of bills to preserve the reserve. At year-end 2036, $'+end.toFixed(2)+'B remained unpaid.']
  })
  const warnings=standalone
    ? [...arrears('Standalone · ',standalone),...arrears('Merged · ',run)]
    : arrears('',run)
  return {headers,rows,warnings}
}
export const modelNotes:Disclosure[] = [
  ['Opening balances', q3BalancesNote],
  ['2027 SpaceX expansion', expansionNote],
  ['Apollo facility', 'The post-Q3 lease funds equipment directly. One quarter of the facility becomes available each quarter in 2027. Unused equipment credit carries into 2028. Cash stays unchanged at draw. The modeled principal payment is $'+(sxFacility/v2Inputs.apollo_term_quarters).toFixed(3)+'B per quarter for '+v2Inputs.apollo_term_quarters+' quarters starting in 2027 Q1. Interest accrues at '+sxFinance.apollo_gpu_lease_rate_pct.value+'% annually on the declining balance. Other debt costs '+v2Inputs.standard_interest_pct+'% annually.'],
  ['Depreciation and tax', 'The model spreads capital costs over the selected chip life, '+defaults.chip_depreciation_years+' years by default. Depreciation starts the quarter after purchase, with no opening tax basis or losses. Replacing chips at Earth sites costs '+(100*v2Inputs.refresh_cost_fraction)+'% of new site cost per watt. All replacements require funding and silicon. Any capacity left unrefreshed retires. Tax is '+v2Inputs.corporate_tax_pct+'% of positive income after depreciation and available net operating loss (NOL) carryforwards. The model adds depreciation back once to calculate operating cash flow.'],
  ['AI spending', '2027 Q1 starts at $'+v2Inputs.opening_tam_b+'B industry-wide, or $'+(4*v2Inputs.opening_tam_b)+'B annualized. SpaceX enters the quarter with '+(100*v2Inputs.opening_ai_share.spacex)+'% of customer AI sales, excluding leases. The model limits enterprise spending to '+v2Inputs.max_wage_capture_pct+'% of wages. The research edge persistence slider defaults to '+defaults.research_edge_persistence+'%.'],
  ['Other 2027 build plans', 'Google has a '+buildLimits.google+' GW ceiling and a $'+buildPlans.google+'B spending plan. OpenAI has '+buildLimits.openai+' GW and $'+buildPlans.openai+'B, using projected cash burn as a proxy. Anthropic has '+buildLimits.anthropic+' GW and $'+buildPlans.anthropic+'B.'],
  ...allocationNotes,
  ['Merger sensitivity', 'With the merged preset, removing the assumed Megapack grid share advantage and physical data benefit delays the first lead from 2031 Q2 to 2032 Q2. Tesla’s cash and debt stay in both runs. Terafab prevents chip shortages that would otherwise begin in 2034 in this preset.'],
  ['Chip supply', 'The shared 2027 limit for new and replacement chips defaults to '+defaults.tsmc_hbm_foundry_cap_gw+' GW/yr. Using 90% of the 24 GW facility load implied by projected GPU shipments gives 21.6 GW of compute, rounded to the nearest GW. The model assumes '+v2Inputs.foundry_growth_pct+'% annual growth.', v2Inputs.foundry_basis],
  ['Payload per flight', v2Inputs.orbital_payload_basis.notes, v2Inputs.orbital_payload_basis],
  ['Starship cadence', v2Inputs.cadence_basis.notes, v2Inputs.cadence_basis],
  ['Launch sites', v2Inputs.pad_basis.notes, v2Inputs.pad_basis],
  ['Spectrum and launches', v2Inputs.fcc_basis.notes, v2Inputs.fcc_basis],
  ['Order of investment', 'Labs fund chip replacements first, then compare annual costs per useful watt. Earth cost includes financing, chip replacement and $'+v2Inputs.earth_power_opex_usd_per_watt_year.toFixed(2)+'/W-year for electricity and cooling at about $0.08/kWh all in. Operating margins already reflect these expenses. Orbit assumes solar power and includes financing and replacement. The latency penalty reduces only the usefulness of orbital inference.'],
  ['Orbital cost assumption', v2Inputs.orbital_cost_basis.notes, v2Inputs.orbital_cost_basis],
  ['Early-ramp cost', v2Inputs.early_cost_basis.notes, v2Inputs.early_cost_basis],
  ['ARK cost benchmarks', v2Inputs.ark_cost_basis.notes, v2Inputs.ark_cost_basis],
  ['Leases', 'By default, Anthropic’s '+sources.anthropic.compute_and_policy.energized_gw_2026q4.value+' GW includes '+sources.anthropic.compute_and_policy.own_energized_gw_2026q4.value+' GW of its own plus '+v2Inputs.contract_gw+' GW from SpaceX. Every contract or spot payment to SpaceX costs the receiving lab the same amount. The blended price starts at $'+v2Inputs.lease_start_b_per_gw_quarter+'B per GW per quarter and falls '+v2Inputs.lease_annual_drift_pct+'% annually. The rate follows physical power and colocation costs independently of chip performance. With no opening payment history assigned, Anthropic’s modeled contract payments from 2027 cannot exceed $'+sources.spacex.contracts_and_distribution.anthropic_contract_max_b.value+'B.'],
  ['AI margins', 'The model assumes gross margins of '+aiMargins.spacex+'% for SpaceX, '+aiMargins.google+'% for Google, '+aiMargins.openai+'% for OpenAI and '+aiMargins.anthropic+'% for Anthropic. Open-source competition compresses only AI margins. Variable operating costs are 22% of customer AI sales.'],
  ['Other businesses', 'Quarterly revenue and operating margins are $'+otherSales.google+'B and '+otherMargins.google+'% for Google, $'+otherSales.spacex+'B and '+otherMargins.spacex+'% for SpaceX, and $'+otherSales.tesla+'B and '+otherMargins.tesla+'% for Tesla after close. Tesla’s '+sources.tesla.financials.q3_2026_gross_margin_pct.value+'% Q3 gross margin is a separate reference. The model uses Q3 operating margins as estimates for future non-AI business lines.'],
]
export function mergerNotes(p:Parameters) {
  const q=p.merger_close_quarter-1
  const date=(2027+Math.floor(q/4))+' Q'+(1+q%4)
  const t=sources.tesla
  return [
    ['Standalone', 'Tesla stays separate. SpaceX keeps its own capacity and balance sheet.'],
    ['Merged · '+date, 'The model runs as standalone until close. Tesla then adds '+t.compute_and_fleet.si_training_mw_2026q4_plan.value/1000+' GW, $'+t.financials.cash_and_investments_b.value+'B in cash and $'+t.financials.total_debt_and_leases_b.value+'B in debt once. From 2030, Terafab relief defaults to '+defaults.tesla_terafab_relief_gw_2030+' GW/yr. The Megapack grid share advantage raises the Earth request within the shared ceiling by up to '+defaults.tesla_megapack_grid_bypass_gw+' GW/yr from 2028. Integration drag of '+p.merger_execution_drag_pct+'% applies for six quarters.'],
    ['Side-by-side', 'Both runs use identical settings. The chart shows the merged run. Each change is merged minus standalone.']
  ]
}

export function filingSummary() {
  return [
    PRODUCT_TITLE+' · Engine v2.3.2 · 2026 filing summary',
    sourceNote,
    ...filingAnchors.map(({name,metric,record})=>
      name+' · '+metric+' · $'+record.value+'B ['+record.tag+'] — '+record.source),
    '',
    'SpaceX · Year-end 2026 compute · '+guidanceAnchor.value+' GW [Guidance] — '+guidanceAnchor.source,
    '',
    'Engine v2.3.2 assumptions',
    ...modelNotes.map(([title,body,ref])=>title+' · '+body+(ref?' '+ref.source+' '+ref.url:'')),
    '',
    'O_fixed · USD billions per quarter ['+fixedOpEx.tag+']',
    fixedCostNote,
    ...fixedCosts.map(([name,cost])=>name+' · $'+cost.toFixed(1)+'B')
  ].join('\n')
}

export async function copyFilingSummary() {
  const text=filingSummary()
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    window.prompt('Copy the 2026 filing summary',text)
    return false
  }
}
