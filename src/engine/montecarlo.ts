import data from '../../data/inputs.json'
import { defaults, runSimulation } from './simulator'
import { correlatedShocks, mulberry32 } from './prng'
import type { Band, Mode, MonteCarlo, Parameters, Run } from './types'

export const defaultSeed=20261219
const ranges=Object.fromEntries(data.default_parameters.map(d=>[d.id,d]))
function span(id:keyof Parameters) {return ranges[id].max-ranges[id].min}
function clip(key:keyof Parameters,value:number) {
  return Math.max(ranges[key].min,Math.min(ranges[key].max,value))
}
// Keep the seven original shocks and freeze draw on their original stream.
// The same three independent Box–Muller pairs are used for each scenario,
// so toggling Apollo or Earth allocation never changes the random sample.
const raceShocks=data.calibration.race_shocks
const logSigma=raceShocks.log_sigma
const normalSigma=raceShocks.normal_sigma
const loadings=raceShocks.launch_loadings
export const monteCarloNote =
  'Each of 1,000 runs draws six additional shocks at the selected settings. Multiply first-year flight rate, annual launch cap and orbital $/W by exp(σZ) with σ = '+
  [logSigma.starship_launches_2028,logSigma.faa_launch_spectrum_cap,logSigma.orbital_cost_per_watt_usd].map(n=>n.toFixed(2)).join(', ')+
  ' respectively. Add σZ to payload, global Earth ceiling and Google’s starting compute with σ = '+normalSigma.orbital_mw_per_flight+
  ' MW, '+normalSigma.earth_ceiling_2035_gw+' GW and '+normalSigma.google_2026_gw+' GW. Each Z is standard normal. Faster reuse can raise launch capacity and lower cost. The flight-rate shock has correlations of +0.60 with the cap and −0.50 with cost (cap versus cost −0.30). All other new shocks are independent. Values are continuous and clipped to slider bounds. '+
  'Other normal shocks use standard deviations of 8 percentage points for grid growth, 8⅔ for backlash, 5 for willingness to pay, 0.2125 for elasticity, 0.75 years for delay, 4 points for diffusion and 25 for lease exit. '+
  'Grid growth and backlash have correlation −0.35, willingness and elasticity +0.40 before clipping. A credit freeze starts in a uniformly selected quarter from 3 through 16 in 20% of draws. '+
  'These are model assumptions. The 81-case grid uses equally weighted settings instead.'

export function drawRaceInputs(seed:number) {
  const rng=mulberry32(seed^0x9e3779b9)
  function pair() {
    const radius=Math.sqrt(-2*Math.log(1-rng()))
    const angle=2*Math.PI*rng()
    return [radius*Math.cos(angle),radius*Math.sin(angle)]
  }
  return (p:Parameters)=>{
    const [flights,payload]=pair(),[padNoise,costNoise]=pair(),[earth,google]=pair()
    // A shared reuse factor couples throughput and cost. Independent
    // residuals preserve unit variance before conversion and clipping.
    const cap=loadings.ceiling*flights+Math.sqrt(1-loadings.ceiling**2)*padNoise
    const costShock=loadings.cost*flights+Math.sqrt(1-loadings.cost**2)*costNoise
    return {
      starship_launches_2028:clip('starship_launches_2028',p.starship_launches_2028*Math.exp(logSigma.starship_launches_2028*flights)),
      orbital_mw_per_flight:clip('orbital_mw_per_flight',p.orbital_mw_per_flight+normalSigma.orbital_mw_per_flight*payload),
      faa_launch_spectrum_cap:clip('faa_launch_spectrum_cap',p.faa_launch_spectrum_cap*Math.exp(logSigma.faa_launch_spectrum_cap*cap)),
      orbital_cost_per_watt_usd:clip('orbital_cost_per_watt_usd',p.orbital_cost_per_watt_usd*Math.exp(logSigma.orbital_cost_per_watt_usd*costShock)),
      earth_ceiling_2035_gw:clip('earth_ceiling_2035_gw',p.earth_ceiling_2035_gw+normalSigma.earth_ceiling_2035_gw*earth),
      google_2026_gw:clip('google_2026_gw',p.google_2026_gw+normalSigma.google_2026_gw*google)
    }
  }
}

function quantile(sorted:number[],fraction:number) {
  const offset=(sorted.length-1)*fraction
  const index=Math.floor(offset)
  return sorted[index]+(offset-index)*(sorted[Math.ceil(offset)]-sorted[index])
}

export function runMonteCarlo(overrides:Partial<Parameters>={},mode:Mode='standalone',seed=defaultSeed,inspect?:(run:Run)=>void):MonteCarlo {
  const total=1000
  const distressedRuns:number[]=[]
  const p={...defaults,...overrides}
  const draw=correlatedShocks(seed)
  const race=drawRaceInputs(seed)
  const values:number[][]=Array.from({length:data.horizon.total_quarters},()=>[])
  const histogram:Record<string,number>={Never:0}
  for(let year=2027;year<=2036;year++) histogram[String(year)]=0
  let capabilityWins=0, revenueWins=0
  for(let index=0;index<total;index++) {
    const {shocks:[grid,backlash,wtp,elasticity,delay,diffusion,exit],freeze}=draw()
    // Missing secondary standard deviations: use the same fraction of each
    // input's allowed range as its explicitly scaled partner (8/60 and 5/40).
    const run=runSimulation({...p,...race(p),
      orbital_delay_years:clip('orbital_delay_years',p.orbital_delay_years+0.75*delay),
      earth_grid_growth_cap:clip('earth_grid_growth_cap',p.earth_grid_growth_cap+8*grid),
      earth_political_backlash:clip('earth_political_backlash',p.earth_political_backlash+backlash*8*span('earth_political_backlash')/span('earth_grid_growth_cap')),
      enterprise_wtp_share:clip('enterprise_wtp_share',p.enterprise_wtp_share+5*wtp),
      jevons_price_elasticity:clip('jevons_price_elasticity',p.jevons_price_elasticity+elasticity*5*span('jevons_price_elasticity')/span('enterprise_wtp_share')),
      knowhow_diffusion_speed:clip('knowhow_diffusion_speed',p.knowhow_diffusion_speed+4*diffusion),
      anthropic_exit_pct:clip('anthropic_exit_pct',p.anthropic_exit_pct+25*exit),
      capital_market_freeze_quarter:freeze
    },mode)
    inspect?.(run)
    if(run.distressed) distressedRuns.push(index+1)
    if(run.final.capabilityLeader==='spacex') capabilityWins++
    if(run.final.revenueLeader==='spacex') revenueWins++
    histogram[String(run.flipYear??'Never')]++
    for(const quarter of run.quarters) values[quarter.q-1].push(quarter.labs.spacex.share)
  }
  const bands:Band[]=values.map((series,i)=>{
    series.sort((a,b)=>a-b)
    return {label:(2027+Math.floor(i/4))+'Q'+(i%4+1),p10:quantile(series,0.10),p50:quantile(series,0.50),p90:quantile(series,0.90)}
  })
  return {total,seed,capabilityWins,revenueWins,bands,histogram,distressedRuns}
}
