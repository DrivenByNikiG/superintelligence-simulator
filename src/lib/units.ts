export const apolloTreatments=['On top of $150B 2027 CapEx plan (default)','Inside $150B 2027 CapEx plan'] as const
export const allocationRules=['Existing base share','2027 guided build rate'] as const

// Keep the readout self-contained. Bounds can omit long units when the row
// directly below spells them out. All stop values remain untouched.
export function sliderReadout(value:number, unit:string, compact=false):string {
  if(unit==='plan') return compact?(value===1?'Inside':'On top'):apolloTreatments[value]
  if(unit==='rule') return allocationRules[value]
  if(unit==='x') return value+(compact?'×':'× borrowing limit')
  if(unit.startsWith('qtr ')) {
    if(value===0) return 'None'
    return (2027+Math.floor((value-1)/4))+' Q'+((value-1)%4+1)
  }
  if(unit==='year (2037=none)') return value===2037?'None':String(value)
  if(unit.startsWith('%')) return value+(unit.startsWith('%/')?unit:'%')
  if(unit==='$T') return '$'+value+'T'
  if(unit==='$/W') return '$'+value+'/W'
  if(unit==='x/yr') return value+'×/yr'
  if(unit==='years') return value+(value===1?' yr':' yrs')
  if(unit==='quarters') return value+(value===1?' qtr':' qtrs')
  if(unit==='exponent'||unit==='elasticity') return String(value)
  if(compact&&unit.includes('/')) return String(value)
  return value+' '+unit
}

const sliderUnits:Record<string,string>={
  'plan':'Apollo lease treatment','rule':'Earth allocation rule','x':'Net debt / trailing EBITDA',
  'years':'Years','quarters':'Quarters','GW':'Gigawatts','GW/yr':'GW per year',
  'flights/yr':'Flights per year','MW/flight':'MW per flight','x/yr':'Annual multiplier',
  '$T':'USD trillions','$/W':'USD per watt','%':'Percent','%/yr':'Annual rate','%/qtr':'Quarterly rate',
  '% drag':'Drag','% penalty':'Penalty','% boost':'Boost','% crush':'Compression',
  '% max':'Upper limit','% shield':'Protection','% margin':'Margin','% cut':'Reduction',
  'exponent':'Exponent','elasticity':'Elasticity','year (2037=none)':'Entry year',
  'qtr index (2=2027Q2)':'Exit quarter','qtr (2=2027Q2)':'Closing quarter',
  'qtr (0=none)':'Freeze start','% of value':'Value captured','% canceled':'Lease canceled'
}

export function sliderUnitLabel(unit:string) {
  return sliderUnits[unit]??unit
}
