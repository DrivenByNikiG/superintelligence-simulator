import { runSimulation } from '../engine/simulator'
import { run81ScenarioGrid } from '../engine/grid'
import type { Grid, Mode, Parameters, Run } from '../engine/types'
import { encode, type Scenario } from './scenario'
import { formatCash } from './comparison'
import { PRODUCT_TITLE } from './editorial'

interface SensitivityTable {
  headers:string[]
  rows:string[][]
  active:number
}

// Compare the selected entity with itself. Only the named levers change.
// Reuse the already computed grid for its own row.
export function toggleSensitivity(values:Parameters,mode:Mode,grid:Grid):SensitivityTable {
  const rows:string[][]=[]
  let active=-1
  for(const rule of [1,0]) for(const plan of [0,1]) {
    const selected=rule===values.earth_allocation_rule && plan===values.apollo_lease_treatment
    if(selected) active=rows.length
    const g=selected?grid:run81ScenarioGrid({...values,earth_allocation_rule:rule,apollo_lease_treatment:plan},mode)
    rows.push([rule?'Guided':'Existing',plan?'Inside':'On top',String(g.clearSpaceX),String(g.contested),
      String(g.clearRival),g.capabilityWins+'/'+g.total])
  }
  return {active,rows,headers:['Earth rule','Apollo','Clear SpaceX','Contested','Clear Rival','Cap wins']}
}

export function orbitalSensitivity(values:Parameters,mode:Mode,run:Run):SensitivityTable {
  const prices=[32,42,70]
  const active=prices.indexOf(values.orbital_cost_per_watt_usd)
  const rows=prices.map((price,index)=>{
    const result=index===active?run:runSimulation({...values,orbital_cost_per_watt_usd:price},mode)
    const sx=result.final.labs.spacex
    const peak=Math.max(...result.quarters.map(q=>q.labs.spacex.debt))
    return ['$'+price+'/W',sx.orbital.toFixed(2)+' GW',formatCash(sx.cumulativeFCF),formatCash(sx.npv),formatCash(peak)]
  })
  return {active,rows,headers:['Cost','2036 orbit','Cum. FCF','NPV','Peak gross debt']}
}

export function financingContext(run:Run,values:Parameters) {
  const first=run.quarters[0], last=run.final, sx=last.labs.spacex
  const rate=(tam:number)=>formatCash(4*tam,false,4*tam>=1000?1:0)+'/yr'
  const market='Global AI spending rises from '+rate(first.tam)+' in 2027 Q1 to '+rate(last.tam)+' in 2036 Q4, annualized, supporting CapEx.'
  const previous=run.quarters[run.quarters.length-2].labs.spacex.share
  const direction=sx.share>previous?'rising':sx.share<previous?'falling':'flat'
  const gap=sx.share<run.gwShare
  const discount=values.orbital_latency_inference_penalty
  const lag=gap && sx.orbital>0 && discount>0
    ? 'A '+discount+'% orbital inference discount and gradual switching keep revenue share below compute share.'
    : gap?'Gradual switching can leave revenue share below compute share.':'Revenue share reflects customer switching as well as available compute.'
  return [market,lag+' Revenue share is '+(direction==='rising'?'still ':'')+direction+' at year-end 2036.']
}

// URLSearchParams escapes the nested query once. Never include local file
// paths, credentials, tracking parameters or fragments in the composer.
export function shareIntent(state:Scenario,run:Run,grid:Grid,pageURL:string) {
  const intent=new URL('https://x.com/intent/tweet')
  const name=state.mode==='standalone'?'SpaceX':'SpaceX + Tesla'
  const share=(100*run.final.labs.spacex.share).toFixed(1)
  const text='I tested my assumptions in '+PRODUCT_TITLE+'. '+name+' gets '+
    grid.clearSpaceX+' Clear / '+grid.contested+' Contested / '+grid.clearRival+' Rival across '+grid.total+' scenarios ('+
    grid.capabilityWins+'/'+grid.total+' capability, '+grid.revenueWins+'/'+grid.total+' revenue, '+share+'% 2036 AI revenue share). Test my setup via @DrivenByNikiG'
  intent.searchParams.set('text',text)
  if(/^https?:\/\//i.test(pageURL)){
    const page=new URL(pageURL)
    intent.searchParams.set('url',page.origin+page.pathname+encode(state))
  }
  return intent.href
}
