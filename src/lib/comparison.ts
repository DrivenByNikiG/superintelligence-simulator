import type { Run } from '../engine/types'
import { mergerDelta } from './analysis'

// All money arrives in USD billions. Round only at the final display step.
export function formatCash(value:number,signed=false,precision=1,exactBillions=false) {
  if(signed&&value===0) return 'Unchanged'
  const absolute=Math.abs(value)
  const sign=value<0?'−':signed?'+':''
  const billions=absolute.toFixed(precision)
  if(!exactBillions&&Number(billions)>=1000) return sign+'$'+(absolute/1000).toFixed(1)+'T'
  if(value===0||Number(billions)>0) return sign+'$'+billions+'B'

  // Preserve small changes even when both balances round to the same figure.
  const [amount,unit]:[number,string]=absolute>=.001?[absolute*1e3,'M']
    :absolute>=.000001?[absolute*1e6,'K']:[absolute*1e9,'']
  if(amount<.01) return (value<0?'↓ ':signed?'↑ ':'')+'< $0.01'
  return sign+'$'+amount.toFixed(2)+unit
}

export function signedChange(value:number,unit='',digits=0) {
  if(value===0) return 'Unchanged'
  const amount=value.toFixed(digits)
  if(Number(amount)!==0) return (value>0?'+':'')+amount+unit
  const direction=value<0?'↓ ':'↑ '
  const fine=Math.abs(value).toFixed(4)
  return direction+(Number(fine)?String(Number(fine)):'< 0.0001')+unit
}

// The strip, comparison table and PNG use the same unrounded paired runs.
// The executive strip retains the precise dollar change in its accessible text.
export function comparisonRows(before:Run,after:Run,shareDigits=2,exactBillions=false) {
  const share=(value:number)=>(value*100).toFixed(shareDigits)+'%'
  const a=before.final.labs.spacex,b=after.final.labs.spacex
  const d=mergerDelta(before,after)
  const year=d.flipYears
  const shift=year!==null
    ? signedChange(year,Math.abs(year)===1?' yr':' yrs')
    : after.flipYear!==null?'New lead':before.flipYear!==null?'Lead lost':'Unchanged'
  const cashRow=(label:string,from:number,to:number,change:number)=>{
    // Use one more place when adjacent balances would look identical.
    const precision=from!==to&&from.toFixed(2)===to.toFixed(2)?3:2
    return [label,formatCash(from,false,precision,exactBillions),formatCash(to,false,precision,exactBillions),
      formatCash(change,true,2,exactBillions)]
  }
  return [
    ['Capability flip',String(before.flipYear??'Never'),String(after.flipYear??'Never'),shift],
    ['2036 revenue share',share(a.share),share(b.share),signedChange(d.revenuePP,' pp',2)],
    ['2036 GW share',share(before.gwShare),share(after.gwShare),signedChange(d.gwPP,' pp',2)],
    ['Energized compute',(a.earth+a.orbital).toFixed(2)+' GW',(b.earth+b.orbital).toFixed(2)+' GW',signedChange(d.computeGW,' GW',2)],
    cashRow('2036 Q4 FCF',a.fcf,b.fcf,d.fcfB),
    cashRow('2036 Q4 cash',a.cash,b.cash,d.cashB)
  ]
}

export function executiveMetrics(before:Run,after:Run) {
  const exact=comparisonRows(before,after,2,true)
  return comparisonRows(before,after).map((row,i)=>[...row,exact[i][3]])
    .filter(([label])=>label!=='2036 GW share')
}
