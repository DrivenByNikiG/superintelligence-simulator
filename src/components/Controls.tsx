import { useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, CircleHelp, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { controls, presets, sliderSteps } from '../lib/scenario'
import { compactModes, modeLabels, presetLabels, shortSource, sliderReferences } from '../lib/editorial'
import { allocationRules, apolloTreatments, sliderReadout, sliderUnitLabel } from '../lib/units'
import { defaults } from '../engine/simulator'
import type { ParameterId, Parameters, View } from '../engine/types'

const advancedCount=controls.filter(p=>p.tier==='advanced').length
const modes=modeLabels
export function ModeToggle({value,change}:{value:View;change:(v:View)=>void}) {
  return <div className="modes" role="group" aria-label="Entity mode">
    {(Object.keys(modes) as View[]).map(mode=><button key={mode} title={modes[mode]} aria-pressed={mode===value} onClick={()=>change(mode)}>
      <span className="mode-long">{modes[mode]}</span>
      <span className="mode-short">{compactModes[mode]}</span>
    </button>)}
  </div>
}
export function PresetBar({value,change}:{value:string;change:(id:string)=>void}) {
  return <div className="presets" role="group" aria-label="Scenario presets">
    {presets.map((p,i)=><button key={p.id} title={p.description} aria-pressed={value===p.id} onClick={()=>change(p.id)}>
      {p.id===value?<Check size={14}/>:<span>0{i+1}</span>}{presetLabels[p.id]??p.name}
    </button>)}
  </div>
}

export function Badge({tag}:{tag:string}) {
  return <span className={'badge '+(tag==='SEC Filing'?'sec':tag==='Reported'?'reported':'assumed')}>{tag}</span>
}
export function Fold({title,summary,children,onOpenChange}:{title:string;summary:string;children:React.ReactNode;onOpenChange?:(open:boolean)=>void}) {
  return <details className="card fold" onToggle={event=>onOpenChange?.(event.currentTarget.open)}><summary><div><h2>{title}</h2><p>{summary}</p></div><ChevronDown size={20}/></summary>
    <div className="fold-body">{children}</div>
  </details>
}
const labels:Partial<Record<ParameterId,string>>={
  orbital_delay_years:'Orbital compute delay',earth_grid_growth_cap:'Earth grid growth',
  recursive_self_improvement:'Recursive self-improvement',enterprise_wtp_share:'Enterprise willingness to pay',
  anthropic_exit_pct:'Anthropic lease exit'
}
type SliderProps={values:Parameters; change:(id:ParameterId,n:number)=>void; mode:View}
type Def=typeof controls[number]
function SliderSource({p}:{p:Def}) {
  const reference=sliderReferences[p.id]
  return <span className="slider-sources">
    <span className="micro-source" title={p.tag}>{p.id==='google_2026_gw'?'Assumed / modeled':shortSource(p.tag)}</span>
    {reference&&<span className={'reference '+reference.kind} title={reference.source}>{reference.label}</span>}
  </span>
}
function Slider({p,values,change,mode}:SliderProps&{p:Def}) {
  const n=values[p.id], points=sliderSteps(p,n), index=points.indexOf(n)
  const [help,show]=useState(false)
  const advanced=p.tier==='advanced'
  const mergedOnly=/^(tesla_|merger_|physical_data)/.test(p.id)
  const conditional=mergedOnly&&mode==='standalone'?'Applies in merged mode':p.id==='capital_market_freeze_severity'&&!values.capital_market_freeze_quarter?'Set a freeze quarter to activate':''
  const label=labels[p.id]??p.label
  const options=p.id==='earth_allocation_rule'?allocationRules:p.id==='apollo_lease_treatment'?apolloTreatments:null
  return <div className="slider">
    <div className="row gap-2">
      <label htmlFor={options?undefined:p.id} id={p.id+'-label'}>{label}</label>
      <div className="tip-wrap" onMouseLeave={()=>show(false)} onKeyDown={e=>{if(e.key==='Escape')show(false)}}>
        <button type="button" aria-label={'About '+label} aria-expanded={help} className="hint" onClick={()=>show(!help)} onBlur={()=>show(false)}><CircleHelp size={14}/></button>
        <div className={'tip '+(help?'shown':'')} role="tooltip" id={p.id+'-desc'}>
          <Badge tag={p.tag}/><p>{p.description}</p>Default {sliderReadout(p.default,p.unit,p.unit==='plan')} · {sliderUnitLabel(p.unit)}
        </div>
      </div>
      {!options&&<output className="whitespace-nowrap tabular-nums" htmlFor={p.id}>{sliderReadout(n,p.unit)}</output>}
    </div>
    {options?<div className="modes" id={p.id} role="group" aria-labelledby={p.id+'-label'} aria-describedby={p.id+'-desc'}>
      {options.map((name,i)=><button type="button" key={name} aria-pressed={i===n} onClick={()=>change(p.id,i)}>{name}</button>)}
    </div>:<>
    <div className="slider-track">
      <i className="default-tick" aria-hidden="true" style={{left:points.indexOf(p.default)*100/(points.length-1)+'%'}}/>
      <input id={p.id} aria-describedby={p.id+'-desc'} type="range" min={0} max={points.length-1} step={1} value={index}
        aria-valuetext={sliderReadout(n,p.unit)} style={{background:'linear-gradient(to right, var(--gold) '+index*100/(points.length-1)+'%, #e9e6df 0)'}}
        onChange={e=>change(p.id,points[e.currentTarget.valueAsNumber])}/>
    </div>
    <div className="extents"><span>{sliderReadout(p.min,p.unit,true)}</span>
      {!advanced&&<SliderSource p={p}/>}
      {advanced&&<button title="Restore this setting" onClick={()=>change(p.id,p.default)}><RotateCcw size={11}/> Default {sliderReadout(p.default,p.unit,true)}</button>}
      <span>{sliderReadout(p.max,p.unit,true)}</span></div>
    </>}
    {advanced&&<div className="row flex-wrap mt-2 gap-2"><SliderSource p={p}/>{options?
      <button type="button" className="tiny" title="Restore 2027 guided build rate" onClick={()=>change(p.id,p.default)}><RotateCcw size={11}/> Default</button>
      :<small>{sliderUnitLabel(p.unit)}</small>}</div>}
    {options&&!advanced&&<div className="plan-source"><SliderSource p={p}/><button type="button" className="tiny" title="Restore default lease treatment" onClick={()=>change(p.id,p.default)}><RotateCcw size={11}/> Default</button></div>}
    {conditional&&<small>{conditional}</small>}
  </div>
}
export function BasicSliders({reset,...props}:SliderProps&{reset:()=>void}) {
  const modified=controls.filter(p=>props.values[p.id]!==defaults[p.id]).length
  return <aside className="card controls">
    <div className="row gap-2"><SlidersHorizontal size={17}/><h2>Assumptions</h2><button className="tiny ml-auto" onClick={reset}><RotateCcw size={13}/> Reset</button></div>
    {controls.filter(p=>p.tier==='basic').map(p=><Slider key={p.id} p={p} {...props}/>)}
    <button className="advanced-link" onClick={()=>{
      const d=document.querySelector<HTMLDetailsElement>('#advanced details')
      if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'});d.querySelector('summary')?.focus({preventScroll:true})}
    }}>Advanced parameters <span>{modified?modified+' changed':advancedCount}</span><ArrowUpRight size={15}/></button>
  </aside>
}
const buckets=[
  ['compute_power_physics','Compute & power'],['ai_scaling_knowhow','AI scaling'],
  ['market_demand_pricing','Demand & pricing'],['competition_contracts','Competition'],['finance_burn_merger','Finance & merger']
]
export function AdvancedDrawer(props:SliderProps) {
  const [group,setGroup]=useState(buckets[0][0])
  return <section id="advanced"><Fold title="Advanced parameters" summary={advancedCount+' additional assumptions across five parts of the model'}>
    <div className="tabs">{buckets.map(([id,name])=><button key={id} aria-pressed={group===id} onClick={()=>setGroup(id)}>{name}</button>)}</div>
    <div className="advanced-grid">{controls.filter(p=>p.tier==='advanced'&&p.group===group).map(p=><Slider key={p.id} p={p} {...props}/>)}</div>
  </Fold></section>
}
