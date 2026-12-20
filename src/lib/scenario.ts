import data from '../../data/inputs.json'
import { defaults } from '../engine/simulator'
import { defaultSeed } from '../engine/montecarlo'
import type { Parameter, ParameterId, Parameters, View } from '../engine/types'

export const presets=data.presets
export const controls=data.default_parameters as (Parameter & {id:ParameterId})[]
export interface Scenario {preset:string; mode:View; values:Parameters; seed:number}
export function selectPreset(id:string):Scenario {
  const preset=presets.find(x=>x.id===id)??presets[0]
  return {preset:preset.id,mode:preset.entity_mode as View,values:{...defaults,...preset.overrides},seed:defaultSeed}
}
export function decode(query:string):Scenario {
  const parts=new URLSearchParams(query)
  const state=selectPreset(parts.get('preset')??'')
  const mode=parts.get('mode')
  if(mode==='standalone'||mode==='merged'||mode==='delta') state.mode=mode
  const seed=parts.get('seed')
  if(seed!==null && /^\d+$/.test(seed) && Number(seed)<=4294967295) state.seed=Number(seed)
  for(const p of controls) {
    const raw=parts.get(p.id)
    if(!raw?.trim()) continue
    const n=Number(raw)
    if(Number.isFinite(n) && sliderSteps(p,p.default).includes(n)) state.values[p.id]=n
  }
  return state
}
export function encode(s:Scenario) {
  const query=new URLSearchParams({preset:s.preset,mode:s.mode})
  const base=selectPreset(s.preset)
  for(const {id} of controls) {
    const n=s.values[id]
    if(n!==defaults[id] || n!==base.values[id]) query.set(id,String(n))
  }
  if(s.seed!==defaultSeed) query.set('seed',String(s.seed))
  return '?'+query.toString()
}
// The supplied OpenAI GW interval has a 1.5 minimum and 0.2 increments
// but also a 3.8 default and 10 maximum. Never snap those to the lattice.
export function sliderSteps(p:Parameter,current:number) {
  // The three four-lab Earth ceilings are discrete scenarios.
  if(p.id==='earth_ceiling_2035_gw') return [...data.calibration.grid_axes.earth_ceiling_2035_gw]
  const points=new Set([p.min,p.default,p.max,current])
  for(let index=0;index<=(p.max-p.min)/p.step;index++) {
    points.add(Number((p.min+index*p.step).toFixed(10)))
  }
  return Array.from(points).sort((a,b)=>a-b)
}
