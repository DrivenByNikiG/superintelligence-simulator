import { useMemo } from 'react'
import { benchmarkLines, benchmarkNote } from '../lib/editorial'
import { distressNote, npvNote, outlookMetrics } from '../lib/victory-view'
import { comparisonRows, executiveMetrics, formatCash, signedChange } from '../lib/comparison'
import { financingContext, orbitalSensitivity } from '../lib/sensitivities'
import type { Grid, Parameters, Run } from '../engine/types'
import { SensitivityTable } from './SensitivityTable'

export interface Result {run:Run; grid:Grid}
export const pct=(x:number)=>(x*100).toFixed(1)+'%'
export const money=formatCash
const pp=(a:number,b:number)=>signedChange((b-a)*100,' pp',1)
const flip=(n:number|null)=>n??'Never'

export function Scoreboard({result,values,merged,standalone}:{result:Result;values:Parameters;merged:boolean;standalone?:Run}) {
  const {run,grid}=result
  const x=run.final.labs.spacex
  const {counts,exit,finance,wins}=outlookMetrics(run,grid)
  const sensitivity=useMemo(()=>orbitalSensitivity(values,merged?'merged':'standalone',run),[values,merged,run])
  return <section className="card scores" id="scores" aria-label="SpaceX outcomes">
    <div className="score-top"><strong>{merged?'SpaceX + Tesla':'SpaceX'} outlook</strong>
      {run.distressed&&<b className="distress-flag" title={distressNote}>Distressed</b>}
      {standalone&&<button className="jump-delta" type="button" onClick={()=>document.getElementById('comparison')?.focus()}>Merger deltas ↓</button>}
      <span>81 scenarios · 2027 Q1 – 2036 Q4</span></div>
    {standalone&&<div className="executive" role="group" aria-label="Standalone to merged, 2036 Q4">
      <div className="exec-caption">Standalone → Merged <span>Change at 2036 Q4</span></div>
      {executiveMetrics(standalone,run).map(([label,from,to,change,preciseChange])=>
        <div key={label}><span>{label}</span><b key={change} aria-label={preciseChange}>{change}</b><small>{from} → {to}</small></div>)}
    </div>}
    <div className="metrics">
      <div className="counts" role="group" aria-label="81 scenarios by capability margin">
        {counts.map(([title,value])=><div key={title}><span>{title}</span><b key={value}>{value}</b></div>)}
        <p>{wins.map(([title,n])=><span key={title}>{title} <strong>{n}<small> / {grid.total}</small></strong></span>)}</p>
      </div>
      <div className="finance" role="group" aria-label="2036 exit scale and 2027 to 2036 single-run financials">
        <div className="finance-exit" role="group" aria-label="SpaceX 2036 exit business scale">
          {exit.map(([title,value])=><div key={title}><span>{title}</span><b key={value}>{value}</b></div>)}
        </div>
        <div className="finance-history" role="group" aria-label="2027 to 2036 single-run financials">
          {finance.map(([title,value])=><div key={title}><span>{title}</span><b key={value}>{value}</b></div>)}
          <p>{npvNote} <strong title="The limit applies to new borrowing. Falling EBITDA can push the ratio higher.">{values.net_debt_ebitda_limit}× borrowing limit</strong></p>
        </div>
      </div>
    </div>
    <div className="outlook-sensitivity">
      <div className="finance-context">{financingContext(run,values).map(line=><p key={line}>{line}</p>)}</div>
      <div className="orbital-cost"><SensitivityTable title="Orbital cost sensitivity" id="orbital-sensitivity" model={sensitivity}/></div>
    </div>
    <div className="outlook-details" role="group" aria-label="2036 Q4">
      <span>Capability flip <b>{flip(run.flipYear)}</b>{run.flipYear&&run.final.capabilityLeader!=='spacex'&&<small>Lead later lost</small>}</span>
      <span>Revenue share <b>{pct(x.share)}</b><small>{pct(run.gwShare)} of compute</small></span>
      <span>Total compute <b>{(x.earth+x.orbital).toFixed(1)}<small> GW</small></b><small>{x.earth.toFixed(1)} Earth · {x.orbital.toFixed(1)} orbital</small></span>
    </div>
    <div className="benchmark" role="group" aria-label="Capability wins and first lead">
      {benchmarkLines(grid,run.flipYear).map(({name,score,flip})=>
        <p key={name}><strong>{name}:</strong> <span>{score} wins · Flip {flip}</span></p>)}
      <small>{benchmarkNote}</small>
    </div>
  </section>
}
export function Delta({a,b}:{a:Result;b:Result}) {
  const sa=a.run.final.labs.spacex, sb=b.run.final.labs.spacex
  const fcfDelta=sb.cumulativeFCF-sa.cumulativeFCF
  const rows=[
    ...comparisonRows(a.run,b.run),
    ['Capability win rate',pct(a.grid.capabilityWins/81),pct(b.grid.capabilityWins/81),pp(a.grid.capabilityWins/81,b.grid.capabilityWins/81)],
    ['Revenue win rate',pct(a.grid.revenueWins/81),pct(b.grid.revenueWins/81),pp(a.grid.revenueWins/81,b.grid.revenueWins/81)],
    ['Cumulative FCF',money(sa.cumulativeFCF),money(sb.cumulativeFCF),money(fcfDelta,true)]
  ]
  return <section id="comparison" tabIndex={-1} className="card compare"><h2>Merger impact</h2>
    <p>Both runs use the same assumptions. Changes show merged minus standalone.</p>
    <div className="scroll"><table><thead><tr><th>SpaceX</th><th>Standalone</th><th>Merged</th><th>Change</th></tr></thead>
    <tbody>{rows.map(([label,x,y,d])=><tr key={label}><th>{label}</th><td>{x}</td><td>{y}</td><td className="gold">{d}</td></tr>)}</tbody></table></div>
  </section>
}
