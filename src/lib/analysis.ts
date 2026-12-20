import { labs, type Lab, type Mode, type Parameters, type ParameterId, type Run } from '../engine/types'
import { runSimulation } from '../engine/simulator'
import { controls, sliderSteps } from './scenario'

// Derived views only. Every point comes from an independent call to the simulator.
export interface VictoryCell {
  delay:number
  growth:number
  winner:Lab
  margin:number
  spacex:{capability:number;share:number}
  google:{capability:number;share:number}
}
export interface VictoryMap {
  delays:number[]
  growths:number[]
  cells:VictoryCell[][]
}

export interface Driver {
  id:ParameterId
  label:string
  unit:string
  min:number
  max:number
  lowShare:number
  highShare:number
  lowPP:number
  highPP:number
  swingPP:number
}

function axisSteps(id:ParameterId) {
  const setting=controls.find(c=>c.id===id)
  if(!setting) throw new Error('Unknown analysis axis '+id)
  return sliderSteps(setting,setting.default)
}

const mapAxes:ParameterId[]=['orbital_delay_years','earth_grid_growth_cap']
const fixedAxes=controls.filter(({id})=>!mapAxes.includes(id))

// Keep just the latest surface. Moving the crosshair cannot change the other 50 inputs.
let lastMap:{key:string;map:VictoryMap}|undefined
export function victoryMap(values:Parameters,mode:Mode):VictoryMap {
  const key=JSON.stringify([mode,...fixedAxes.map(c=>values[c.id])])
  if(lastMap?.key===key) return lastMap.map
  const delays=axisSteps('orbital_delay_years')
  const growths=axisSteps('earth_grid_growth_cap').reverse()
  const cells=growths.map(growth=>delays.map(delay=>{
    const {final}=runSimulation({...values,orbital_delay_years:delay,earth_grid_growth_cap:growth},mode)
    const winner=final.capabilityLeader
    const leading=final.labs[winner].capability
    const runnerUp=Math.max(...labs.filter(id=>id!==winner).map(id=>final.labs[id].capability))
    const result=(id:Lab)=>({capability:final.labs[id].capability,share:final.labs[id].share})
    return {growth,delay,winner,margin:leading>0?(leading-runnerUp)/leading:0,
      spacex:result('spacex'),google:result('google')}
  }))
  const map={delays,growths,cells}
  lastMap={key,map}
  return map
}

// Min and max refer to input endpoints. An increase can lower revenue share.
// Keep zero swings (e.g. merger parameters in standalone mode) in the full ranking.
export function rankDrivers(values:Parameters,mode:Mode) {
  const finalShare=(p:Parameters)=>runSimulation(p,mode).final.labs.spacex.share
  const baseline=finalShare(values)
  const drivers:Driver[]=controls.map(({id,label,unit,min,max})=>{
    const lowShare=finalShare({...values,[id]:min})
    const highShare=finalShare({...values,[id]:max})
    return {id,label,unit,min,max,lowShare,highShare,
      lowPP:(lowShare-baseline)*100,highPP:(highShare-baseline)*100,
      swingPP:Math.abs(highShare-lowShare)*100}
  })
  drivers.sort((a,b)=>b.swingPP-a.swingPP)
  return {baseline,drivers}
}

let lastDrivers:{key:string;result:{baseline:number;drivers:Driver[]}}|undefined
export function topDrivers(values:Parameters,mode:Mode) {
  const key=JSON.stringify([mode,...controls.map(c=>values[c.id])])
  if(lastDrivers?.key===key) return lastDrivers.result
  const {baseline,drivers}=rankDrivers(values,mode)
  const result={baseline,drivers:drivers.slice(0,8)}
  lastDrivers={key,result}
  return result
}

export function mergerDelta(standalone:Run,merged:Run) {
  const a=standalone.final.labs.spacex,b=merged.final.labs.spacex
  return {
    flipYears:standalone.flipYear===null||merged.flipYear===null ? null : merged.flipYear-standalone.flipYear,
    revenuePP:(b.share-a.share)*100,gwPP:(merged.gwShare-standalone.gwShare)*100,
    computeGW:(b.earth+b.orbital)-(a.earth+a.orbital),
    fcfB:b.fcf-a.fcf,cashB:b.cash-a.cash,cumulativeFCFB:b.cumulativeFCF-a.cumulativeFCF
  }
}

export function timelineEvents(run:Run) {
  const moments:{q:number;label:string;date:string}[]=[]
  const first=(label:string,match:(row:Run['final'])=>boolean)=>{
    const row=run.quarters.find(match)
    if(row) moments.push({label,q:row.q,date:row.label.replace('Q',' Q')})
  }
  first('Merger closes',q=>q.merged)
  first('Orbital compute online',q=>q.labs.spacex.orbital>0)
  first('SpaceX leads on capability',q=>q.capabilityLeader==='spacex')
  return moments.sort((a,b)=>a.q-b.q)
}
