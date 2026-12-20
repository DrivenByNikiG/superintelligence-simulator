import { useEffect, useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Band, MonteCarlo, Parameters } from '../engine/types'
import { defaultSeed, monteCarloNote, runMonteCarlo } from '../engine/montecarlo'
import { distressNote } from '../lib/victory-view'
import { pct } from './Scoreboard'

interface Props {
  values:Parameters
  merged:boolean
  seed:number
  setSeed:(n:number)=>void
  renderFan:(bands:Band[])=>ReactNode
}
interface Completed {
  values:Parameters
  merged:boolean
  seed:number
  result:MonteCarlo
}

function Histogram({bins}:{bins:MonteCarlo['histogram']}) {
  const data=Object.entries(bins).map(([year,count])=>({year,count}))
  const tick={fontSize:11,fill:'#646A75'}
  return <div className="plot-histogram">
    <h3>First year ahead on capability</h3>
    <p>Each bar counts runs. “Never” includes every run without a lead by 2036.</p>
    <div style={{height:165}}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} margin={{top:8,right:8,bottom:0,left:0}} accessibilityLayer>
          <CartesianGrid stroke="#E7E6E1" vertical={false} strokeDasharray="3 4"/>
          <XAxis dataKey="year" tick={tick} tickLine={false} tickMargin={7} minTickGap={6}
            axisLine={{stroke:'#DDDAD4'}} interval="preserveStartEnd"
            tickFormatter={year=>year==='Never'?year:'’'+String(year).slice(2)}/>
          <YAxis tick={tick} width={45} axisLine={false} allowDecimals={false} tickLine={false}/>
          <Tooltip isAnimationActive={false} cursor={{fill:'#F6F4EF'}}/>
          <Bar dataKey="count" name="Runs" fill="#B4842B" radius={[4,4,0,0]} maxBarSize={46} isAnimationActive={false}/>
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>
}

export function MonteCarloPanel({values,merged,seed,setSeed,renderFan}:Props) {
  const [completed,finish]=useState<Completed|null>(null)
  const result=completed?.values===values && completed.seed===seed && completed.merged===merged
    ? completed.result : null

  useEffect(()=>{
    const mode=merged?'merged':'standalone'
    let stopped=false
    let worker:Worker|undefined
    const receive=(result:MonteCarlo)=>{
      if(!stopped) finish({values,merged,seed,result})
      worker?.terminate()
    }
    const fallback=()=>{
      if(!stopped) receive(runMonteCarlo(values,mode,seed))
    }
    // Debounce slider drags. Terminating the previous worker also discards
    // queued responses before they can replace a newer scenario.
    const timer=window.setTimeout(()=>{
      try {
        worker=new Worker(new URL('./mc.worker.ts',import.meta.url),{type:'module'})
        worker.onmessage=(event:MessageEvent<MonteCarlo>)=>receive(event.data)
        worker.onerror=event=>{event.preventDefault();fallback()}
        worker.postMessage({values,mode,seed})
      } catch {
        // E.g. a content security policy may disallow web workers.
        fallback()
      }
    },120)
    return ()=>{stopped=true;window.clearTimeout(timer);worker?.terminate()}
  },[values,merged,seed])

  return <div className="plot-mc">
    <div className="plot-heading">
      <h2>1,000 simulated outcomes</h2>
      <form key={seed} onSubmit={event=>{
        event.preventDefault()
        setSeed(Number(new FormData(event.currentTarget).get('seed')))
      }}>
        <label>Seed <input type="number" name="seed" defaultValue={seed} min={0}
          max={4294967295} step={1} required/></label>
        <button type="submit">Apply</button>
        {seed!==defaultSeed && <button type="button" onClick={()=>setSeed(defaultSeed)}>Reset</button>}
      </form>
    </div>
    {!result?<p role="status" className="plot-loading">Simulating 1,000 runs…</p>:<>
      <div className="plot-rates" role="status">
        <span>Capability wins <b>{pct(result.capabilityWins/result.total)}</b></span>
        <span>Revenue wins <b>{pct(result.revenueWins/result.total)}</b></span>
        {result.distressedRuns.length>0?<details className="distress-list">
          <summary><span className="distress-flag">Distressed · {result.distressedRuns.length} / 1,000</span></summary>
          <p>{distressNote}</p>
          <p className="distress-ids">{result.distressedRuns.map(id=>'#'+id).join(', ')}</p>
        </details>:<span title={distressNote}>Distressed · 0 / 1,000</span>}
      </div>
      <details className="mc-note"><summary>Monte Carlo assumptions</summary><p>{monteCarloNote}</p></details>
      <h3>{merged?'SpaceX + Tesla':'SpaceX'} AI revenue share</h3>
      <p>The shaded band spans the 10th to 90th percentiles. The solid line marks the median.</p>
      {renderFan(result.bands)}
      <Histogram bins={result.histogram}/>
    </>}
  </div>
}
