import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import {
  Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from 'recharts'
import { labs, type Grid, type Lab, type Parameters, type Run } from '../engine/types'
import { money, pct } from './Scoreboard'
import { MonteCarloPanel } from './MonteCarloPanel'
import { renderVictoryMap } from '../lib/victory-view'
import { renderTopDrivers } from '../lib/drivers-view'
import { mountTimeline } from '../lib/timeline'

const tabs = ['Revenue share', 'Compute GW', 'Capability', 'Cash & FCF', 'Monte Carlo', 'Victory map', 'Top drivers'] as const
type Tab = typeof tabs[number]
const titles: Record<Tab, string> = {
  'Revenue share': 'AI revenue share',
  'Compute GW': 'Energized compute',
  Capability: 'Frontier capability index',
  'Cash & FCF': 'Cash and cumulative free cash flow',
  'Monte Carlo': 'Monte Carlo',
  'Victory map':'Victory boundary',
  'Top drivers':'What moves the needle most?'
}
const gold = '#B4842B'
const colors = {spacex: gold, google: '#2563EB', openai: '#0D9488', anthropic: '#C26D3A'}
const names = {spacex: 'SpaceX', google: 'Google', openai: 'OpenAI', anthropic: 'Anthropic'}
const compact = new Intl.NumberFormat('en-US', {notation:'compact', maximumFractionDigits:1})
const index = new Intl.NumberFormat('en-US', {maximumFractionDigits:2})
const tick = {fontSize:11, fill:'#646A75'}
type Point = {label:string; [key:string]:number | string | number[]}
type Series = {key:string; name:string; color:string; dashed?:boolean}

function format(value:number, tab:Tab, axis=false) {
  switch(tab) {
    case 'Revenue share':
    case 'Monte Carlo': return axis ? Number((100*value).toFixed(2))+'%' : pct(value)
    case 'Compute GW': return axis ? compact.format(value) : index.format(value)+' GW'
    case 'Cash & FCF': return axis&&value===0?'$0':money(value,false,axis&&Number.isInteger(value)?0:1)
    default: return axis ? compact.format(value) : index.format(value)
  }
}

interface TipProps {
  quarter:number
  series:Series[]
  tab:Tab
  active?:boolean
  payload?:{payload:Point}[]
}

function QuarterTip({active, payload, series, tab, quarter}:TipProps) {
  const point = payload?.[0]?.payload
  if (!active || !point || Number(point.q)>quarter) return null
  return <div className="plot-tip">
    <strong>{point.label.replace('Q',' Q')}</strong>
    {series.map(s=><div key={s.key}>
      <i style={{background:s.color}}/>{s.name}
      <b>{format(Number(point[s.key]),tab)}</b>
    </div>)}
    {tab==='Compute GW' && <div className="plot-total">
      Total <b>{format(Number(point.earth)+Number(point.orbital),tab)}</b>
    </div>}
  </div>
}

interface PlotProps {points:Point[];series:Series[];tab:Tab}
function Plot({points,series,tab,quarter=40,playing=false}:PlotProps & {quarter?:number;playing?:boolean}) {
  const id='plot'+useId().replace(/[^a-zA-Z0-9]/g,'')
  const final=points[quarter-1]
  const date=final.label.replace('Q',' Q')
  const partial=quarter<points.length
  const axis=tab==='Cash & FCF'?60:48
  const remaining=(points.length-quarter)/(points.length-1)
  // Reveal the lines on the original scales. Leave both axes and ticks stationary.
  const style={'--reveal':partial?'calc('+remaining*100+'% + 18px - '+(axis+18)*remaining+'px)':'0px'} as CSSProperties
  const guide=useRef<HTMLDivElement>(null)
  function trace(event:PointerEvent<HTMLDivElement>) {
    const line=guide.current
    if(!line) return
    const box=event.currentTarget.getBoundingClientRect()
    const x=event.clientX-box.left,y=event.clientY-box.top
    const limit=axis+(box.width-axis-18)*(1-remaining)
    line.hidden=x<axis||x>limit+3||y<8||y>box.height-32
    line.style.top=y+'px'
  }
  const stacked=tab==='Compute GW'
  const fan=tab==='Monte Carlo'
  const years=points.filter((_,i)=>i%4===0).map(p=>p.label)
  const [highlight,setHighlight]=useState('')
  return <>
    <div className={'plot-area'+(playing&&quarter>1?' revealing':'')+(partial?' partial':'')} style={style}
      onPointerMove={trace} onPointerLeave={()=>{if(guide.current) guide.current.hidden=true}}
      role="group" aria-label={titles[tab]+' by quarter from 2027 to 2036'}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={points} margin={{top:8,right:18,bottom:0,left:0}} accessibilityLayer>
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={gold} stopOpacity={0.15}/>
              <stop offset="100%" stopColor={gold} stopOpacity={0.005}/>
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#E7E6E1" strokeDasharray="3 4"/>
          <XAxis dataKey="label" axisLine={{stroke:'#DDDAD4'}} tickLine={false} tick={tick}
            ticks={years} tickFormatter={s=>String(s).slice(0,4)} tickMargin={9}
            interval="preserveStartEnd" minTickGap={18} height={32}/>
          <YAxis tickFormatter={n=>format(n,tab,true)} tickLine={false} axisLine={false}
            tickMargin={9} tick={tick} width={axis} tickCount={6}
            domain={tab==='Cash & FCF'?['auto','auto']:[0,'auto']}/>
          <Tooltip cursor={{stroke:'#85622A',strokeWidth:1.15,strokeDasharray:'3 3'}} isAnimationActive={false}
            content={<QuarterTip series={series} tab={tab} quarter={quarter}/>}/>
          {fan && <Area dataKey="range" stroke="none" type="linear" fill={gold}
            fillOpacity={0.20} isAnimationActive={false} dot={false} activeDot={false}/>}
          {!stacked && !fan && tab!=='Cash & FCF' &&
            <Area dataKey="spacex" stroke="none" type="linear" fill={'url(#'+id+')'}
              fillOpacity={1} isAnimationActive={false} dot={false} activeDot={false}/>}
          {series.map(s=>{
            const dim=highlight!=='' && highlight!==s.key
            const emphasis=s.key==='spacex'||s.key==='p50'
            const common={
              dataKey:s.key, name:s.name, stroke:s.color, strokeWidth:emphasis?3:2.2,
              opacity:dim?0.2:1, isAnimationActive:false, dot:false,
              activeDot:{r:4.6,fill:s.color,stroke:'#fffdf8',strokeWidth:2}
            }
            return stacked
              ? <Area key={s.key} {...common} type="linear" stackId="energy" fill={s.color} fillOpacity={0.24}/>
              : <Line key={s.key} {...common} type="linear" strokeDasharray={s.dashed?'5 4':undefined}/>
          })}
          {partial&&series.map(s=>
            <ReferenceDot key={'end-'+s.key} x={final.label} y={Number(final[s.key])+(s.key==='orbital'?Number(final.earth):0)}
              r={4} fill={s.color} stroke="#fffdf8" strokeWidth={1.5} isFront/>
          )}
        </ComposedChart>
      </ResponsiveContainer>
      <div ref={guide} hidden aria-hidden="true" className="plot-guide" style={{left:axis}}/>
    </div>
    <div className="plot-legend" role="group" aria-label={'Highlight a series and see its '+date+' value'}>
      {series.map(s=><button key={s.key} type="button" aria-pressed={highlight===s.key}
        title={'Highlight '+s.name} onClick={()=>setHighlight(highlight===s.key?'':s.key)}>
        <i style={{background:s.color}}/>{s.name} <b>{format(Number(final[s.key]),tab)}</b>
      </button>)}
      <span>{date}</span>
    </div>
  </>
}

function DecadePlot({run,...props}:PlotProps & {run:Run}) {
  const host=useRef<HTMLDivElement>(null)
  const [frame,setFrame]=useState({run,quarter:40,playing:false})
  useEffect(()=>{
    if(host.current) return mountTimeline(host.current,run,(quarter,playing)=>setFrame({run,quarter,playing}))
  },[run])
  return <>
    <Plot {...props} quarter={frame.run===run?frame.quarter:40} playing={frame.run===run&&frame.playing}/>
    <div className="decade" ref={host}/>
  </>
}

interface AnalysisProps {
  grid:Grid
  run:Run
  merged:boolean
  values:Parameters
  onJump:(delay:number,growth:number)=>void
}

function AnalysisPlot({tab,values,merged,onJump,run,grid}:AnalysisProps & {tab:Tab}) {
  const host=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const target=host.current
    if(!target) return
    const mode=merged?'merged':'standalone'
    if(tab==='Victory map') return renderVictoryMap(target,values,mode,onJump,run,grid)
    renderTopDrivers(target,values,mode)
  },[tab,values,merged,onJump,run,grid])
  return <div className="analysis-plot" ref={host}/>
}

interface Props extends AnalysisProps {
  seed:number
  setSeed:(n:number)=>void
}

export function ChartsPanel({grid,run,merged,values,seed,setSeed,onJump}:Props) {
  const [tab,select]=useState<Tab>('Revenue share')
  const [lab,pick]=useState<Lab>('spacex')
  const [all,setAll]=useState(false)
  const name=(i:Lab)=>i==='spacex'&&merged?'SpaceX + Tesla':names[i]
  const byLab=tab==='Compute GW'||tab==='Cash & FCF'
  const series:Series[]=tab==='Compute GW'
    ? [{key:'earth',name:'Earth',color:'#516681'},{key:'orbital',name:'Orbital',color:gold}]
    : tab==='Cash & FCF'
      ? [{key:'cash',name:'Cash balance',color:'#516681'},{key:'fcf',name:'Cumulative FCF',color:gold,dashed:true}]
      : labs.map(i=>({key:i,name:name(i),color:colors[i]}))
  const points=run.quarters.map(q=>{
    const row:Point={label:q.label,q:q.q}
    if (tab==='Compute GW') {
      row.earth=all?labs.reduce((sum,i)=>sum+q.labs[i].earth,0):q.labs[lab].earth
      row.orbital=all?labs.reduce((sum,i)=>sum+q.labs[i].orbital,0):q.labs[lab].orbital
    } else if (tab==='Cash & FCF') {
      row.cash=q.labs[lab].cash
      row.fcf=q.labs[lab].cumulativeFCF
    } else {
      for(const i of labs) row[i]=tab==='Capability'?q.labs[i].capability:q.labs[i].share
    }
    return row
  })

  return <section className="card plot-card" aria-label="Quarterly projections">
    <div className="tabs plot-tabs" role="group" aria-label="Chart views">
      {tabs.map(t=><button type="button" key={t} aria-pressed={t===tab} onClick={()=>select(t)}>{t}</button>)}
    </div>
    {tab==='Victory map'||tab==='Top drivers'?
      <AnalysisPlot run={run} grid={grid} tab={tab} values={values} merged={merged} onJump={onJump}/>
    :tab==='Monte Carlo'?
      <MonteCarloPanel values={values} seed={seed} merged={merged} setSeed={setSeed}
        renderFan={bands=><Plot tab="Monte Carlo"
          points={bands.map(b=>({...b,range:[b.p10,b.p90]}))}
          series={[
            {key:'p10',name:'P10',color:'#967638',dashed:true},
            {key:'p50',name:'P50',color:'#20242B'},
            {key:'p90',name:'P90',color:gold,dashed:true}
          ]}/>}/>
      : <>
        <div className="plot-heading">
          <h2>{titles[tab]}</h2>
          {byLab?<select aria-label="Company" value={tab==='Compute GW'&&all?'all':lab}
            onChange={e=>{
              const id=e.currentTarget.value
              setAll(id==='all')
              if(id!=='all') pick(id as Lab)
            }}>
            {labs.map(i=><option value={i} key={i}>{name(i)}</option>)}
            {tab==='Compute GW'&&<option value="all">All labs</option>}
          </select>:<span>2027 – 2036</span>}
        </div>
        <DecadePlot run={run} key={tab} points={points} series={series} tab={tab}/>
      </>
    }
  </section>
}
