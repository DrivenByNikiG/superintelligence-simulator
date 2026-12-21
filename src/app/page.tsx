'use client'

import { useCallback, useEffect, useMemo, useState, useRef } from 'react'
import { ArrowUpRight, Check, Download, Link2 } from 'lucide-react'
import { AdvancedDrawer, BasicSliders, ModeToggle, PresetBar, Fold } from '../components/Controls'
import { Scoreboard, Delta, money, pct } from '../components/Scoreboard'
import { BaselineAuditTable } from '../components/BaselineAuditTable'
import { ChartsPanel } from '../components/ChartsPanel'
import { ModelSources } from '../components/ModelSources'
import { GITHUB_REPO_URL, THESIS, gridCells, gridHeaders, gridDefinition, gridNote, scoreDefinition } from '../lib/editorial'
import { capabilityCaption, mergedCaption } from '../lib/victory-view'
import { downloadCard } from '../components/ShareCardModal'
import { controls, decode, encode, presets, selectPreset } from '../lib/scenario'
import { shareIntent } from '../lib/sensitivities'
import { runSimulation } from '../engine/simulator'
import { run81ScenarioGrid } from '../engine/grid'
import { labs, type Mode, type ParameterId } from '../engine/types'

const names={spacex:'SpaceX',google:'Google',openai:'OpenAI',anthropic:'Anthropic'}
function OpenCode() {
  return <a className="open-code" href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">
    Open Code <ArrowUpRight size={15} aria-hidden="true"/>
  </a>
}

export default function Home(){
  const [state,set]=useState(()=>selectPreset(presets[0].id))
  const [pageURL,setPageURL]=useState('')
  const [notice,notify]=useState('')
  const timer=useRef<number|undefined>(undefined)
  const {values,mode,preset,seed}=state
  const selected=presets.find(p=>p.id===preset)??presets[0]
  const original=selectPreset(preset)
  const custom=controls.some(p=>values[p.id]!==original.values[p.id])
  const merged=mode!=='standalone'
  useEffect(()=>{
    const restore=()=>{
      set(decode(window.location.search))
      setPageURL(window.location.href)
    }
    restore()
    window.addEventListener('popstate',restore)
    return ()=>{window.removeEventListener('popstate',restore);window.clearTimeout(timer.current)}
  },[])
  useEffect(()=>{
    if(!pageURL) return
    const timer=window.setTimeout(()=>{
      try {window.history.replaceState(window.history.state,'',encode(state)+window.location.hash)}
      catch { /* The copy action works even when a preview restricts history. */ }
    },120)
    return ()=>window.clearTimeout(timer)
  },[pageURL,state])

  const {result,comparison}=useMemo(()=>{
    const calculate=(m:Mode)=>({run:runSimulation(values,m),grid:run81ScenarioGrid(values,m)})
    return {result:calculate(mode==='standalone'?'standalone':'merged'),
      comparison:mode==='delta'?calculate('standalone'):undefined}
  },[mode,values])

  function feedback(message:string) {
    notify(message)
    window.clearTimeout(timer.current)
    timer.current=window.setTimeout(()=>notify(''),3500)
  }
  async function copy() {
    const url=window.location.origin+window.location.pathname+encode(state)
    try {await navigator.clipboard.writeText(url);feedback('Link copied')}
    catch {window.prompt('Copy the scenario link',url)}
  }
  const jump=useCallback((delay:number,growth:number)=>{
    set(s=>({...s,values:{...s.values,orbital_delay_years:delay,earth_grid_growth_cap:growth}}))
  },[])
  const sliderProps={values,mode,change:(id:ParameterId,n:number)=>set(s=>({...s,values:{...s.values,[id]:n}}))}
  const {run,grid}=result
  return <main className="shell">
    <header className="mast">
      <div className="brand"><svg viewBox="0 0 56 40" width="50" height="38" aria-hidden="true">
        <ellipse cx="28" cy="20" rx="27" ry="9" transform="rotate(-29 28 20)" fill="none" stroke="#B4842B" strokeWidth="2"/>
        <circle cx="28" cy="20" r="7"/><circle cx="50" cy="5" r="3.4" fill="#B4842B"/></svg>
        <span>Driven by Niki G</span><span className="stamp">Open Model</span></div>
      <OpenCode/>
      <div className="actions">
        <ModelSources values={values} mode={mode} grid={grid}/>
        <button className="action" title="Copy Scenario Link" aria-label="Copy scenario link" onClick={copy}>{notice==='Link copied'?<Check/>:<Link2/>}{notice==='Link copied'?notice:<span>Copy<span className="wide-only"> scenario</span> link</span>}</button>
        <a className="action share-x" id="share-x" href={shareIntent(state,run,grid,pageURL)} target="_blank" rel="noreferrer">Share on X</a>
        <button className="action primary" title="Download PNG Scenario Card" aria-label="Download PNG scenario card" onClick={()=>downloadCard(state,result,comparison).then(()=>feedback('PNG card downloaded')).catch(()=>feedback('PNG export unavailable in this browser'))}><Download/><span><span className="wide-only">Download </span>PNG</span></button>
      </div>
    </header>
    <section className="intro">
      <div><div className="eyebrow">2027 Q1 — 2036 Q4 <i/> 40 quarters</div>
        <h1>The Superintelligence <em>Simulator</em></h1>
      </div>
      <ModeToggle value={mode} change={mode=>set(s=>({...s,mode}))}/>
      <p className="thesis">{THESIS}</p>
    </section>
    <PresetBar value={preset} change={id=>set(selectPreset(id))}/>
    {preset==='spacex_tesla_merged'&&merged&&<p id="merged-caption">{mergedCaption}</p>}
    <div className={comparison?'board is-comparing':'board'}>
      <BasicSliders {...sliderProps} reset={()=>set(s=>({...s,values:selectPreset(s.preset).values}))}/>
      <div className="maincol">
        <Scoreboard result={result} values={values} merged={merged} standalone={comparison?.run}/>
        <ChartsPanel onJump={jump} grid={grid} run={run} merged={merged} values={values} seed={seed} setSeed={seed=>set(s=>({...s,seed}))}/>
      </div>
    </div>
    {comparison&&<Delta a={comparison} b={result}/>}
    <AdvancedDrawer {...sliderProps}/>
    <Fold title="Scenario results" summary={(custom?'Custom · ':'')+selected.name.replace(/^\d+\. /,'')+' · 81 scenarios'}>
      <p>{selected.description}</p>
      <h3>2036 Q4 · Single run</h3>
      <div className="scroll"><table><thead><tr><th>Lab</th><th>AI share</th><th>GW share</th><th>Cash</th><th>Cumulative FCF</th><th>Discounted FCF</th></tr></thead>
        <tbody>{labs.map(id=>{
          const s=run.final.labs[id]
          return <tr key={id}><th>{merged&&id==='spacex'?'SpaceX + Tesla':names[id]}</th><td>{pct(s.share)}</td><td>{pct((s.earth+s.orbital)/run.final.totalGW)}</td><td>{money(s.cash)}</td><td>{money(s.cumulativeFCF)}</td><td>{money(s.npv)}</td></tr>
        })}</tbody></table></div>
      <h3>All 81 scenarios</h3><p>{gridDefinition} {scoreDefinition}</p>
      <div className="scroll allgrid"><table><thead><tr>{gridHeaders.map(title=><th key={title}>{title}</th>)}</tr></thead>
        <tbody>{grid.scenarios.map((scenario,i)=><tr key={i}>
          {gridCells(scenario.axes).map((value,j)=><td key={gridHeaders[j]}>{value}</td>)}<td>{names[scenario.capabilityLeader]}<small>{capabilityCaption(scenario)}</small></td><td>{names[scenario.revenueLeader]}</td><td>{scenario.flipYear??'Never'}</td><td>{pct(scenario.share)}</td>
        </tr>)}</tbody></table></div>
      <p>{gridNote(values.orbital_delay_years)}</p>
    </Fold>
    <div id="baseline"><BaselineAuditTable mode={mode} values={values} grid={grid} run={run} standalone={comparison?.run}/></div>
    <footer><strong>@DrivenByNikiG</strong><span>Engine v2.3.2 · Inputs as of December 19, 2026 · Scenario projections</span><OpenCode/><small className="legal">Independent model · Not affiliated with ARK Invest or listed companies · Not financial advice.</small></footer>
    <div role="status" className={notice&&notice!=='Link copied'?'toast':'sr-only'}>{notice}</div>
  </main>
}
