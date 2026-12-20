import { useRef, useState } from 'react'
import { ArrowDown, BookOpen, Check, Copy, X } from 'lucide-react'
import { fixedOpEx } from '../engine/simulator'
import {
  PRODUCT_TITLE, copyFilingSummary, feedbackLoops, filingAnchors, fixedCosts, fixedCostNote, gridDefinition, guidanceAnchor,
  guidanceText, mergerNotes, modelNotes, scoreDefinition, sourceNote,
} from '../lib/editorial'
import { Badge } from './Controls'
import { ToggleSensitivity, type ToggleProps } from './SensitivityTable'

export function ModelSources({values,grid,mode}:ToggleProps) {
  const dialog=useRef<HTMLDialogElement>(null)
  const content=useRef<HTMLDivElement>(null)
  const [copied,setCopied]=useState(false)
  const [showSensitivity,setShowSensitivity]=useState(false)
  function open() {
    setCopied(false)
    setShowSensitivity(true)
    dialog.current?.showModal()
    if(content.current) content.current.scrollTop=0
  }
  function audit() {
    dialog.current?.close()
    const table=document.querySelector<HTMLDetailsElement>('#baseline details')
    if(table) {
      table.open=true
      table.scrollIntoView({block:'start'})
      table.querySelector('summary')?.focus({preventScroll:true})
    }
  }
  return <>
    <button className="action model-button" type="button" onClick={open}
      aria-haspopup="dialog" aria-controls="model-dialog"><BookOpen aria-hidden="true"/>Model &amp; Sources</button>
    <dialog id="model-dialog" aria-labelledby="model-title" ref={dialog} onClose={()=>setShowSensitivity(false)}
      onClick={event=>{if(event.target===event.currentTarget) event.currentTarget.close()}}>
      <div className="model-inner">
        <header className="model-titlebar">
          <div><div className="eyebrow">{PRODUCT_TITLE}</div><h2 id="model-title">Model &amp; Sources</h2></div>
          <button type="button" aria-label="Close model and sources" className="model-close" onClick={()=>dialog.current?.close()}><X size={19}/></button>
        </header>
        <div className="model-scroll" ref={content} tabIndex={0} role="region" aria-label="Model details">
          <section>
            <h3>Five feedback loops</h3>
            <ol>{feedbackLoops.map(([title,body])=><li key={title}><div><strong>{title}</strong> {body}</div></li>)}</ol>
          </section>
          <section><h3>Reading the scores</h3><p>{gridDefinition}</p><p>{scoreDefinition}</p>
            {showSensitivity&&<ToggleSensitivity values={values} grid={grid} mode={mode}/>}
          </section>
          <section><h3>2026 filing and reporting anchors</h3>
            <dl className="source-rows">{filingAnchors.map(({name,metric,record})=>
              <div key={name}><dt>{name}<small>{metric}</small></dt>
                <dd><b>${record.value}B</b><Badge tag={record.tag}/></dd>
              </div>)}</dl>
            <p className="guidance"><span className="badge reported" title={guidanceAnchor.source}>Guidance</span> {guidanceText}</p>
            <p>{sourceNote}</p>
          </section>
          <section><h3>Engine v2.3.2 assumptions</h3>
            {modelNotes.map(([label,text,ref])=><p key={label}><strong>{label}</strong> {text}{ref&&<> <a href={ref.url} target="_blank" rel="noreferrer">{ref.source} ↗</a></>}</p>)}
          </section>
          <section><h3>Fixed operating expenses <code>O_fixed</code></h3>
            <p><Badge tag={fixedOpEx.tag}/> {fixedCostNote}</p>
            <dl className="cost-rows">{fixedCosts.map(([name,cost])=>
              <div key={name}><dt>{name}</dt><dd>${cost.toFixed(1)}B</dd></div>)}</dl>
          </section>
          <section><h3>What changes at merger close</h3>
            {mergerNotes(values).map(([label,text])=><p key={label}><strong>{label}</strong> {text}</p>)}
          </section>
        </div>
        <div className="model-end">
          <button type="button" onClick={async()=>setCopied(await copyFilingSummary())}>
            {copied?<Check size={15}/>:<Copy size={15}/>}
            <span aria-live="polite">{copied?'Filing summary copied':'Copy 2026 Filing Summary'}</span>
          </button>
          <button type="button" onClick={audit}>View the 2026 baseline audit <ArrowDown size={15}/></button>
        </div>
      </div>
    </dialog>
  </>
}
