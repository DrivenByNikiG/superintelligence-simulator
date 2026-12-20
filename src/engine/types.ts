import data from '../../data/inputs.json'
export const labs = ['spacex','google','openai','anthropic'] as const
export type Lab = typeof labs[number]
export type ByLab<T> = Record<Lab,T>
export type Mode = 'standalone' | 'merged'
export type View = Mode | 'delta'
export type Parameter = typeof data.default_parameters[number]
export type ParameterId = 'orbital_delay_years' |
  'earth_grid_growth_cap' |
  'earth_ceiling_2035_gw' |
  'earth_allocation_rule' |
  'apollo_lease_treatment' |
  'net_debt_ebitda_limit' |
  'equity_pct' |
  'earth_political_backlash' |
  'starship_launches_2028' |
  'starship_cadence_cagr' |
  'faa_launch_spectrum_cap' |
  'orbital_mw_per_flight' |
  'orbital_cost_per_watt_usd' |
  'orbital_latency_inference_penalty' |
  'orbital_obsolescence_refresh_drag' |
  'tsmc_hbm_foundry_cap_gw' |
  'tesla_terafab_relief_gw_2030' |
  'tesla_megapack_grid_bypass_gw' |
  'hardware_perf_per_watt_cagr' |
  'google_2026_gw' |
  'openai_2026_gw' |
  'anthropic_2026_gw' |
  'recursive_self_improvement' |
  'training_compute_elasticity' |
  'agent_reasoning_compute_share' |
  'algorithmic_efficiency_cagr' |
  'knowhow_diffusion_speed' |
  'research_edge_persistence' |
  'inference_cost_drop_rate' |
  'physical_data_moat_weight' |
  'safety_cadence_delay_pct' |
  'enterprise_wtp_share' |
  'global_knowledge_wage_pool_t' |
  'jevons_price_elasticity' |
  'opensource_chinese_margin_crush' |
  'barbell_frontier_premium_share' |
  'consumer_ai_take_rate' |
  'robotics_cloud_compute_t_2036' |
  'sovereign_ai_share_ceiling' |
  'us_global_adoption_lag_qtrs' |
  'anthropic_exit_pct' |
  'anthropic_exit_quarter' |
  'quarterly_customer_churn' |
  'captive_distribution_moat' |
  'rival_orbital_coalition_year' |
  'spacex_lease_margin_threshold' |
  'chip_depreciation_years' |
  'capital_market_freeze_quarter' |
  'capital_market_freeze_severity' |
  'merger_close_quarter' |
  'merger_execution_drag_pct' |
  'lab_wacc_base'
export type Parameters = Record<ParameterId,number>
export interface LabState {
  earth: number
  orbital: number
  capability: number
  share: number
  cash: number
  debt: number
  creditDrawn: number
  apolloBalance: number
  equipmentCredit: number
  nol: number
  netPPE: number
  cumulativeEquity: number
  fundingGap: number
  cumulativeFCF: number
  npv: number
}
export interface OperatingState extends LabState {
  openingEarth: number
  netEarth: number
  training: number
  inference: number
  revenue: number
  aiRevenue: number
  aiGrossProfit: number
  nonAIRevenue: number
  nonAIOperatingProfit: number
  leaseRevenue: number
  leaseExpense: number
  leasedIn: number
  interest: number
  profitBeforeDepreciation: number
  preTaxProfit: number
  depreciation: number
  nolUsed: number
  nolCreated: number
  taxableIncome: number
  operatingCashFlow: number
  apolloIssued: number
  apolloPrincipal: number
  apolloCredit: number
  creditLimit: number
  ebitda: number
  ebitdaTTM: number
  buffer: number
  debtRoom: number
  equityRoom: number
  equityIssued: number
  retiredGW: number
  earthRequest: number
  usefulness: number
  kE: number
  kO: number
  draw: number
  repayment: number
  cashCapex: number
  refreshCapex: number
  refreshGW: number
  refreshDue: number
  earthPlan: number
  orbitalPlan: number
  fundedEarth: number
  fundedOrbit: number
  fundedRefresh: number
  earthBill: number
  earthCapex: number
  orbitalCapex: number
  tax: number
  financingFlow: number
  buildBudget: number
  spendable: number
  earthAdditions: number
  orbitalAdditions: number
  researchEfficiency: number
  fcf: number
  capex: number
  opex: number
  additions: number
}
export interface Quarter {
  q: number
  year: number
  label: string
  labs: ByLab<OperatingState>
  merged: boolean
  integration: number
  tam: number
  leased: number
  leasePrice: number
  contractGW: number
  contractPaid: number
  cumulativeContractPaid: number
  sigma: number
  jevons: number
  enterprise: number
  consumer: number
  robotics: number
  totalGW: number
  capabilityLeader: Lab
  revenueLeader: Lab
  tsmcCapacity: number
  terafab: number
  localSilicon: number
  earthCeiling: number
  earthPool: number
  earthRation: number
  refreshRation: number
  ration: number
}
export interface Run {
  initial: ByLab<LabState>
  quarters: Quarter[]
  final: Quarter
  flipYear: number | null
  gwShare: number
  peakNetDebtToEbitda: number|null
  distressed: boolean
}
export interface Wins {capabilityWins:number; revenueWins:number; total:number}
export type Verdict = 'clearSpaceX' | 'contested' | 'clearRival'
export interface Grid extends Wins {
  clearSpaceX:number
  contested:number
  clearRival:number
  scenarios: {margin:number; verdict:Verdict; axes:Partial<Parameters>; flipYear:number|null; capabilityLeader:Lab; revenueLeader:Lab; share:number; gwShare:number}[]
}
export interface Band {label:string; p10:number; p50:number; p90:number}
export interface MonteCarlo extends Wins {
  distressedRuns:number[]
  seed:number
  bands:Band[]
  histogram:Record<string,number>
}
