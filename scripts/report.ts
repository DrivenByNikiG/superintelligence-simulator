import data from '../data/inputs.json'
import { defaults, runSimulation } from '../src/engine/simulator'
import { run81ScenarioGrid } from '../src/engine/grid'
import { runMonteCarlo } from '../src/engine/montecarlo'
import { labs, type Mode } from '../src/engine/types'

const detailed=process.argv.includes('--full')
const rows=data.presets.map(({id,entity_mode,overrides})=>{
  const mode=entity_mode as Mode
  const {flipYear,gwShare,initial,quarters,final,peakNetDebtToEbitda,distressed}=runSimulation(overrides,mode)
  const {clearSpaceX,contested,clearRival,capabilityWins,revenueWins,total,scenarios}=run81ScenarioGrid(overrides,mode)
  const monteCarlo=runMonteCarlo(overrides,mode)
  const peak=quarters.reduce((best,q)=>q.labs.spacex.debt>best.labs.spacex.debt?q:best)
  const settings={...defaults,...overrides}
  const audit={
    earthAllocationRule:settings.earth_allocation_rule===1?'2027 guided build rate':'Existing base share',
    apolloLeaseTreatment:settings.apollo_lease_treatment===1?'Inside':'On top',
    cumulativeEquityB:Object.fromEntries(labs.map(i=>[i,final.labs[i].cumulativeEquity])),
    earthGW2027:labs.reduce((total,i)=>total+quarters[3].labs[i].earth,0),
    additionsGW2027:quarters.slice(0,4).reduce((t,q)=>t+labs.reduce((a,i)=>a+q.labs[i].earthAdditions,0),0),
    earthGW2035:labs.reduce((total,i)=>total+quarters[35].labs[i].earth,0),
    earthGW2036:labs.reduce((total,i)=>total+final.labs[i].earth,0),
    sharedGridConstrainedQuarters:quarters.filter(q=>q.earthRation<1).length,
    cashBufferMinimumSurplusB:Math.min(...quarters.flatMap(q=>labs.map(i=>q.labs[i].cash-q.labs[i].buffer))),
    maxUnpaidB:Math.max(...quarters.flatMap(q=>labs.map(i=>q.labs[i].fundingGap))),
    spacexPeakDebtB:peak.labs.spacex.debt,
    spacexPeakDebtQuarter:peak.label,
    spacex2027CashCapex:quarters.slice(0,4).reduce((total,q)=>total+q.labs.spacex.cashCapex,0),
    spacex2027ApolloCredit:quarters.slice(0,4).reduce((total,q)=>total+q.labs.spacex.apolloCredit,0),
    spacex2027BuildGW:quarters.slice(0,4).reduce((total,q)=>total+q.labs.spacex.earthAdditions,0),
    rationedQuarters:quarters.filter(q=>q.ration<1||q.refreshRation<1).length,
    openingQuarter:quarters[0],
    openai2027FCF:quarters[3].labs.openai.cumulativeFCF,
    spacex2036GW:final.labs.spacex.earth+final.labs.spacex.orbital,
    total2036Cash:labs.reduce((total,i)=>total+final.labs[i].cash,0),
    totalCumulativeFCF:labs.reduce((total,i)=>total+final.labs[i].cumulativeFCF,0)
  }
  return {id,mode,engineVersion:data.schema_version,clearSpaceX,contested,clearRival,peakNetDebtToEbitda,distressed,capabilityWins,revenueWins,total,flipYear,gwShare,audit,final,monteCarlo,
    ...(detailed?{initial,quarters,scenarios}:{})}
})
console.log(JSON.stringify(rows,null,2))
