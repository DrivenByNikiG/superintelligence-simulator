// The offline page needs no server, fonts, or remote scripts.
;(()=>{
const el=id=>document.getElementById(id)
const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pct=x=>(x*100).toFixed(1)+'%'
const money=formatCash
const delta=(a,b)=>signedChange((b-a)*100,' pp',1)
const company={spacex:'SpaceX',google:'Google',openai:'OpenAI',anthropic:'Anthropic'}
const modes=['standalone','merged','delta']
const names=presets.map(p=>presetLabels[p.id]??p.name)
const labels={
  orbital_delay_years:'Orbital compute delay',earth_grid_growth_cap:'Earth grid growth',
  recursive_self_improvement:'Recursive self-improvement',enterprise_wtp_share:'Enterprise willingness to pay',
  anthropic_exit_pct:'Anthropic lease exit'
}
const basic=controls.filter(p=>p.tier==='basic')
const groups=[...new Set(controls.filter(p=>p.tier==='advanced').map(p=>p.group))]
const table=(head,rows)=>'<table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i?'<td>'+v+'</td>':'<th>'+v+'</th>').join('')+'</tr>').join('')+'</tbody></table>'
const badge=tag=>'<span class="badge '+(tag==='SEC Filing'?'sec':tag==='Reported'?'reported':'assumed')+'">'+escape(tag)+'</span>'
let state=decode(location.hash.startsWith('#?')?location.hash.slice(1):location.search)
let tab=0, group=0, companyIndex=0, current, comparison, mc, waiting, noticeTimer, linkTimer
function message(text){
  const toast=el('toast')
  toast.textContent=text
  toast.hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>toast.hidden=true,3000)
}
function buttons(id,items,active,change){
  const target=el(id)
  target.innerHTML=items.map((text,i)=>'<button type="button" aria-pressed="'+(i===active)+'">'+text+'</button>').join('')
  Array.from(target.children).forEach((button,i)=>{button.onclick=()=>change(i)})
}
function navigation(){
  buttons('modes',modes.map(k=>'<span class="mode-long">'+modeLabels[k]+'</span><span class="mode-short">'+compactModes[k]+'</span>'),modes.indexOf(state.mode),i=>{
    state.mode=modes[i];rebuild()
  })
  Array.from(el('modes').children).forEach((b,i)=>b.title=modeLabels[modes[i]])
  buttons('presets',names.map((name,i)=>'<span>'+(presets[i].id===state.preset?'✓':'0'+(i+1))+'</span>'+name),presets.findIndex(p=>p.id===state.preset),i=>{
    state=selectPreset(presets[i].id);rebuild()
  })
  el('merged-caption').hidden=state.preset!=='spacex_tesla_merged'||state.mode==='standalone'
  el('merged-caption').textContent=mergedCaption
  Array.from(el('presets').children).forEach((b,i)=>b.title=presets[i].description)
}
function microSource(p) {
  const reference=sliderReferences[p.id]
  const anchor=reference?'<span class="reference '+reference.kind+'" title="'+escape(reference.source)+'">'+escape(reference.label)+'</span>':''
  return '<span class="slider-sources"><span class="micro-source" title="'+escape(p.tag)+'">'+escape(p.id==='google_2026_gw'?'Assumed / modeled':shortSource(p.tag))+'</span>'+anchor+'</span>'
}
function slider(p){
  const id=p.id, cur=state.values[id], values=sliderSteps(p,cur), pos=values.indexOf(cur)
  const advanced=p.tier==='advanced', f=n=>sliderReadout(n,p.unit),bound=n=>sliderReadout(n,p.unit,true)
  const options=id==='earth_allocation_rule'?allocationRules:id==='apollo_lease_treatment'?apolloTreatments:null
  const title=labels[id]??p.label
  const condition=/^(merger_|tesla_|physical_data)/.test(id)&&state.mode==='standalone'?'Applies in merged mode':''
  const target=options?'id="'+id+'-label"':'for="'+id+'"'
  const heading='<div class="slider"><div class="row gap-2"><label '+target+'>'+escape(title)+'</label>'+
    '<div class="tip-wrap"><button class="hint" aria-label="About '+escape(title)+'" aria-describedby="info-'+id+'">?</button>'+
    '<div class="tip" role="tooltip" id="info-'+id+'">'+badge(p.tag)+'<p>'+escape(p.description)+'</p>Default '+bound(p.default)+' · ' +sliderUnitLabel(p.unit)+'</div></div>'
  if(options)return heading+'</div>'+
    '<div id="'+id+'" class="modes" role="group" aria-labelledby="'+id+'-label" aria-describedby="info-'+id+'"></div>'+
    '<div class="'+(advanced?'row gap-2 mt-2 flex-wrap':'plan-source')+'">'+microSource(p)+'<button type="button" class="tiny" id="reset-'+id+'" title="Restore default setting">↺ Default</button></div></div>'
  return heading+'<output id="out-'+id+'" class="whitespace-nowrap tabular-nums" for="'+id+'">'+f(cur)+'</output></div>'+
    '<div class="slider-track"><i class="default-tick" aria-hidden="true" style="left:'+values.indexOf(p.default)*100/(values.length-1)+'%"></i>'+
    '<input id="'+id+'" type="range" min="0" max="'+(values.length-1)+'" value="'+pos+'" aria-valuetext="'+f(cur)+'" style="background:'+track(pos,values.length-1)+'"></div>'+
    '<div class="extents"><span>'+bound(p.min)+'</span>'+(advanced?'<button id="reset-'+id+'">↺ Default '+bound(p.default)+'</button>':microSource(p))+'<span>'+bound(p.max)+'</span></div>'+
    (advanced?'<div class="row gap-2 mt-2 flex-wrap">'+microSource(p)+'<small>' +sliderUnitLabel(p.unit)+'</small></div>':'')+
    (condition?'<small>'+condition+'</small>':'')+(id==='capital_market_freeze_severity'?'<small id="freeze-note"></small>':'')+'</div>'
}
function track(pos,end){return 'linear-gradient(to right, var(--gold) '+(100*pos/end)+'%, #e9e6df 0)'}
function wire(p){
  const range=el(p.id), values=sliderSteps(p,state.values[p.id])
  const options=p.id==='earth_allocation_rule'?allocationRules:p.id==='apollo_lease_treatment'?apolloTreatments:null
  if(options){
    const choose=index=>{
      state.values[p.id]=values[index]
      Array.from(range.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
      update()
    }
    buttons(p.id,options,values.indexOf(state.values[p.id]),choose)
    el('reset-'+p.id).onclick=()=>choose(values.indexOf(p.default))
    return
  }
  range.oninput=()=>{
    const n=values[Number(range.value)]
    state.values[p.id]=n
    const text=sliderReadout(n,p.unit)
    el('out-'+p.id).textContent=text
    range.setAttribute('aria-valuetext',text)
    range.style.background=track(Number(range.value),values.length-1)
    update()
  }
  if(p.tier==='advanced')el('reset-'+p.id).onclick=()=>{
    range.value=String(values.indexOf(p.default));range.oninput()
  }
}
function drawAdvanced(){
  buttons('groups',['Compute & power','AI scaling','Demand & pricing','Competition','Finance & merger'],group,i=>{group=i;drawAdvanced()})
  const selected=controls.filter(p=>p.tier==='advanced'&&p.group===groups[group])
  el('parameters').innerHTML=selected.map(slider).join('')
  selected.forEach(wire)
  updateSummary()
}
function updateSummary(){
  const changed=controls.filter(p=>state.values[p.id]!==p.default).length
  el('changed').textContent=changed?changed+' changed':String(controls.length-basic.length)
  if(el('freeze-note'))el('freeze-note').textContent=state.values.capital_market_freeze_quarter?'':'Set a freeze quarter to activate'
}
function rebuild(){
  navigation()
  el('basic').innerHTML='<div class="row gap-2"><svg viewBox="0 0 24 24" width="18" height="18" fill="white" stroke="currentColor" stroke-width="1.8"><path d="M2 5h20M2 12h20M2 19h20"/><circle cx="8" cy="5" r="2.3"/><circle cx="16" cy="12" r="2.3"/><circle cx="8" cy="19" r="2.3"/></svg><h2>Assumptions</h2><button id="restore" class="tiny ml-auto">↺ Reset</button></div>'+
    basic.map(slider).join('')+'<button id="expand" class="advanced-link">Advanced parameters <span id="changed"></span> ↗</button>'
  basic.forEach(wire)
  el('restore').onclick=()=>{state.values=selectPreset(state.preset).values;rebuild()}
  el('expand').onclick=()=>{el('advanced').open=true;el('advanced').scrollIntoView({behavior:'smooth'})}
  drawAdvanced()
  el('seed').value=String(state.seed)
  update()
}
function sensitivityTable(title,{headers,rows,active},id=''){
  return '<table'+(id?' id="'+id+'"':'')+' class="sensitivity"><caption>'+title+'</caption><thead><tr>'+
    headers.map(h=>'<th scope="col">'+escape(h)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(([label,...cells],i)=>'<tr'+(active===i?' aria-current="true"':'')+'><th scope="row">'+escape(label)+'</th>'+
      cells.map(value=>'<td>'+escape(value)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
}
// The open audit and the methodology dialog can share the same three extra grids.
let toggleHTML
function togglePanel(){
  if(!toggleHTML){
    const model=toggleSensitivity(state.values,state.mode==='standalone'?'standalone':'merged',current.grid)
    toggleHTML='<div class="toggle-panel">'+sensitivityTable('4-way toggle sensitivity',model)+
      '<p>Each row tests 81 scenarios. Apollo’s $51.3B sits inside or on top of the $150B 2027 CapEx plan. Gold marks your settings.</p></div>'
  }
  return toggleHTML
}
function updateTogglePanel(){
  if(el('audit').open)el('toggle-sensitivity').innerHTML=togglePanel()
}
function score(){
  const {run,grid}=current,x=run.final.labs.spacex
  const {counts,exit,finance,wins}=outlookMetrics(run,grid)
  const sensitivity=orbitalSensitivity(state.values,state.mode==='standalone'?'standalone':'merged',run)
  const metric=([title,n])=>'<div><span>'+title+'</span><b>'+escape(n)+'</b></div>'
  const comparisonLines=benchmarkLines(grid,run.flipYear).map(({name,score,flip})=>
    '<p><strong>'+name+':</strong> <span>'+score+' wins · Flip '+flip+'</span></p>').join('')
  const jump=comparison?'<button class="jump-delta" type="button" id="see-delta">Merger deltas ↓</button>':''
  const strip=comparison?'<div class="executive" role="group" aria-label="Standalone to merged, 2036 Q4">'+
    '<div class="exec-caption">Standalone → Merged <span>Change at 2036 Q4</span></div>'+
    executiveMetrics(comparison.run,run).map(([label,from,to,change,preciseChange])=>
      '<div><span>'+label+'</span><b aria-label="'+preciseChange+'">'+change+'</b><small>'+from+' → '+to+'</small></div>').join('')+'</div>':''
  el('board').className=comparison?'board is-comparing':'board'
  const distress=run.distressed?'<b class="distress-flag" title="'+distressNote+'">Distressed</b>':''
  el('scores').innerHTML='<div class="score-top"><strong>'+(state.mode==='standalone'?'SpaceX':'SpaceX + Tesla')+' outlook</strong>'+distress+jump+'<span>81 scenarios · 2027 Q1 – 2036 Q4</span></div>'+strip+
    '<div class="metrics"><div class="counts" role="group" aria-label="81 scenarios by capability margin">'+counts.map(metric).join('')+
    '<p>'+wins.map(([title,n])=>'<span>'+title+' <strong>'+n+'<small> / '+grid.total+'</small></strong></span>').join('')+'</p></div>'+
    '<div class="finance" role="group" aria-label="2036 exit scale and 2027 to 2036 single-run financials">'+
    '<div class="finance-exit" role="group" aria-label="SpaceX 2036 exit business scale">'+exit.map(metric).join('')+'</div>'+
    '<div class="finance-history" role="group" aria-label="2027 to 2036 single-run financials">'+finance.map(metric).join('')+'<p>'+npvNote+
    ' <strong title="The limit applies to new borrowing. Falling EBITDA can push the ratio higher.">'+state.values.net_debt_ebitda_limit+'× borrowing limit</strong></p></div></div></div>'+
    '<div class="outlook-sensitivity"><div class="finance-context">'+financingContext(run,state.values).map(line=>'<p>'+escape(line)+'</p>').join('')+
    '</div><div class="orbital-cost">'+sensitivityTable('Orbital cost sensitivity',sensitivity,'orbital-sensitivity')+'</div></div>'+
    '<div class="outlook-details" role="group" aria-label="2036 Q4"><span>Capability flip <b>'+(run.flipYear??'Never')+'</b>'+(run.flipYear&&run.final.capabilityLeader!=='spacex'?'<small>Lead later lost</small>':'')+'</span>'+
    '<span>Revenue share <b>'+pct(x.share)+'</b><small>'+pct(run.gwShare)+' of compute</small></span>'+
    '<span>Total compute <b>'+(x.earth+x.orbital).toFixed(1)+'<small> GW</small></b><small>'+x.earth.toFixed(1)+' Earth · '+x.orbital.toFixed(1)+' orbital</small></span></div>'+
    '<div class="benchmark" role="group" aria-label="Capability wins and first lead">'+comparisonLines+'<small>'+benchmarkNote+'</small></div>'
  el('comparison').hidden=!comparison
  if(!comparison)return
  el('see-delta').onclick=()=>el('comparison').focus()
  const a=comparison,b=current,sa=a.run.final.labs.spacex,sb=b.run.final.labs.spacex
  const d=sb.cumulativeFCF-sa.cumulativeFCF
  const change=(label,l,r)=>[label,pct(l),pct(r),delta(l,r)]
  const rows=[
    ...comparisonRows(a.run,b.run),
    change('Capability win rate',a.grid.capabilityWins/81,b.grid.capabilityWins/81),
    change('Revenue win rate',a.grid.revenueWins/81,b.grid.revenueWins/81),
    ['Cumulative FCF',money(sa.cumulativeFCF),money(sb.cumulativeFCF),money(d,true)]
  ]
  el('comparison').innerHTML='<h2>Merger impact</h2><p>Matched assumptions. Changes show merged minus standalone.</p><div class="scroll">'+table(['SpaceX','Standalone','Merged','Change'],rows)+'</div>'
}
function results(){
  const p=presets.find(p=>p.id===state.preset), original=selectPreset(p.id)
  const custom=controls.some(c=>state.values[c.id]!==original.values[c.id])
  el('grid-summary').textContent=(custom?'Custom · ':'')+p.name.replace(/^\d+\. /,'')+' · 81 scenarios'
  if(!el('grid').open)return
  const {run,grid}=current
  const single=labs.map(id=>{
    const lab=run.final.labs[id]
    return [id==='spacex'&&state.mode!=='standalone'?'SpaceX + Tesla':company[id],pct(lab.share),pct((lab.earth+lab.orbital)/run.final.totalGW),money(lab.cash),money(lab.cumulativeFCF),money(lab.npv)]
  })
  const rows=grid.scenarios.map(s=>[...gridCells(s.axes),company[s.capabilityLeader]+'<small>'+capabilityCaption(s)+'</small>',company[s.revenueLeader],s.flipYear??'Never',pct(s.share)])
  el('all-results').innerHTML='<p>'+escape(p.description)+'</p><h3>2036 Q4 · Single run</h3><div class="scroll">'+table(['Lab','AI share','GW share','Cash','Cumulative FCF','Discounted FCF'],single)+
    '</div><h3>All 81 scenarios</h3><p>'+gridDefinition+' '+scoreDefinition+'</p><div class="scroll allgrid">'+
    table(gridHeaders,rows)+'</div><p>'+gridNote(state.values.orbital_delay_years)+'</p>'
}
let quarter=40,playing=false,stopPlayback,stopMap
function prepareTimeline(){
  if(stopPlayback)stopPlayback()
  quarter=40
  playing=false
  const host=el('timeline')
  host.hidden=tab>3
  host.innerHTML=''
  stopPlayback=tab>3?undefined:mountTimeline(host,current.run,(q,active)=>{
    quarter=q;playing=active;plot()
  })
}
function plot(){
  clearTimeout(waiting)
  stopMap?.()
  stopMap=undefined
  const merged=state.mode!=='standalone'
  const mode=merged?'merged':'standalone'
  if(tab===5){
    stopMap=renderVictoryMap(el('chart'),state.values,mode,(delay,growth)=>{
      state.values.orbital_delay_years=delay
      state.values.earth_grid_growth_cap=growth
      rebuild()
    },current.run,current.grid)
    return
  }
  if(tab===6)return renderTopDrivers(el('chart'),state.values,mode)
  renderChart(el('chart'),current.run,tab,mc,merged,quarter,playing)
  if(tab===4&&!mc)waiting=setTimeout(()=>{
    mc=runMonteCarlo(state.values,merged?'merged':'standalone',state.seed)
    plot()
  },125)
}
function renderTabs(){
  buttons('chart-tabs',['Revenue share','Compute GW','Capability','Cash & FCF','Monte Carlo','Victory map','Top drivers'],tab,i=>{if(tab===i)return;tab=i;renderTabs();prepareTimeline();plot()})
  el('seed-form').hidden=tab!==4
}
function update(){
  const calc=mode=>({run:runSimulation(state.values,mode),grid:run81ScenarioGrid(state.values,mode)})
  current=calc(state.mode==='standalone'?'standalone':'merged')
  comparison=state.mode==='delta'?calc('standalone'):undefined
  el('share-x').href=shareIntent(state,current.run,current.grid,location.href)
  toggleHTML=null
  updateTogglePanel()
  mc=null
  const equity=equityAudit(state.mode,current.run,comparison?.run)
  el('equity-audit').innerHTML='<h3>'+escape(equityAuditTitle)+'</h3><div class="scroll">'+table(equity.headers,equity.rows)+'</div>'+
    equity.warnings.map(line=>'<p>'+escape(line)+'</p>').join('')
  updateSummary();score();results();prepareTimeline();plot()
  clearTimeout(linkTimer)
  linkTimer=setTimeout(()=>{
    try{history.replaceState(null,'',location.protocol==='file:'?'#'+encode(state):encode(state))}
    catch{ /* Copy still constructs a full URL in embedded read-only previews. */ }
  },120)
}
function paragraphs(items){
  return items.map(([name,body,ref])=>'<p><strong>'+escape(name)+'</strong> '+escape(body)+(ref?' <a href="'+escape(ref.url)+'" target="_blank" rel="noreferrer">'+escape(ref.source)+' ↗</a>':'')+'</p>').join('')
}
function audit(){
  const companies=Object.values(data.entities)
  buttons('companies',companies.map(c=>c.name),companyIndex,i=>{companyIndex=i;audit()})
  const label=s=>s.replace(/_(pct|b|t|m|usd)$/,'').replaceAll('_',' ').replace(/\b(ai|q[1-4]|gw|usd|si|fcf|ebitda|fsd|gpu|mw|ttm|gwh|ipo|us|cfo)\b/g,s=>s.toUpperCase()).replace(/^./,s=>s.toUpperCase())
  const rows=[]
  for(const [group,entries] of Object.entries(companies[companyIndex])){
    if(!entries||typeof entries!=='object')continue
    for(const [key,{value,unit,tag,source,notes,url}] of Object.entries(entries)){
      const suffix={USD_B:'B',USD_T:'T',USD_per_W:'/W',USD_B_per_mo:'B/mo'}
      const amount=suffix[unit]?'$'+value+suffix[unit]:unit==='pct'?value+'%':['year','quarter','policy','YYYY-MM'].includes(unit)?value:value+' '+unit.replaceAll('_',' ')
      const citation=auditLink({tag,source,url})
      const link=citation?'<a rel="noreferrer" target="_blank" href="'+escape(citation.href)+'">'+escape(citation.label)+'</a>':''
      rows.push(['<small>'+label(group)+'</small>'+label(key),escape(amount)+'<br>'+badge(tag),'<details><summary>'+escape(source)+'</summary><p>'+escape(notes??data.tag_legend[tag])+'</p>'+link+'</details>'])
    }
  }
  el('entries').innerHTML=table(['Metric','Value','Source'],rows)
  el('entries').scrollTop=0
  el('method').innerHTML='<h3>2027 SpaceX expansion</h3>'+badge(fixedOpEx.tag)+'<p>'+escape(expansionNote)+'</p><p>'+escape(q3BalancesNote)+'</p><p>'+escape(auditCosts)+'</p>'+paragraphs(allocationNotes)
}
const dialog=el('model-dialog')
el('copy-summary').onclick=async()=>{
  if(await copyFilingSummary()) el('copy-summary').textContent='Filing summary copied'
}
el('open-model').onclick=()=>{
  el('copy-summary').textContent='Copy 2026 Filing Summary'
  const ordered=feedbackLoops.map(([name,body])=>'<li><div><strong>'+name+'</strong> '+body+'</div></li>').join('')
  const records=filingAnchors.map(({name,metric,record})=>
    '<div><dt>'+name+'<small>'+metric+'</small></dt><dd><b>$'+record.value+'B</b>'+badge(record.tag)+'</dd></div>').join('')
  const costs=fixedCosts.map(([name,cost])=>'<div><dt>'+name+'</dt><dd>$'+cost.toFixed(1)+'B</dd></div>').join('')
  const content=el('model-content')
  content.innerHTML='<section><h3>Five feedback loops</h3><ol>'+ordered+'</ol></section>'+
    '<section><h3>Reading the scores</h3><p>'+gridDefinition+'</p><p>'+scoreDefinition+'</p>'+togglePanel()+'</section>'+
    '<section><h3>2026 filing and reporting anchors</h3><dl class="source-rows">'+records+'</dl>'+
    '<p class="guidance"><span class="badge reported" title="'+escape(guidanceAnchor.source)+'">Guidance</span> '+guidanceText+'</p><p>'+sourceNote+'</p></section>'+
    '<section><h3>Engine v2.3.2 assumptions</h3>'+paragraphs(modelNotes)+'</section>'+
    '<section><h3>Fixed operating expenses <code>O_fixed</code></h3><p>'+badge(fixedOpEx.tag)+' '+fixedCostNote+
    '</p><dl class="cost-rows">'+costs+'</dl></section>'+
    '<section><h3>What changes at merger close</h3>'+paragraphs(mergerNotes(state.values))+'</section>'
  dialog.showModal()
  content.scrollTop=0
}
el('close-model').onclick=()=>dialog.close()
dialog.onclick=event=>{if(event.target===dialog) dialog.close()}
el('show-audit').onclick=()=>{
  dialog.close()
  const audit=el('audit')
  audit.open=true
  updateTogglePanel()
  audit.scrollIntoView({block:'start'})
  audit.querySelector('summary').focus({preventScroll:true})
}
el('seed-form').onsubmit=e=>{e.preventDefault();state.seed=Number(el('seed').value);update()}
el('seed-reset').onclick=()=>{state.seed=defaultSeed;el('seed').value=String(defaultSeed);update()}
el('grid').ontoggle=results
el('audit').ontoggle=updateTogglePanel
el('copy').onclick=async()=>{
  const link=new URL(location.href)
  link.hash=''
  link.search=encode(state)
  try{await navigator.clipboard.writeText(link.href);message(location.protocol==='file:'?'Local link copied. The recipient needs the same HTML file path.':'Link copied')}
  catch{window.prompt('Copy the scenario link',link.href)}
}
el('download').onclick=()=>downloadCard(state,current,comparison).then(()=>message('PNG card downloaded')).catch(()=>message('PNG export unavailable in this browser'))
window.addEventListener('resize',plot)
window.addEventListener('popstate',()=>{state=decode(location.hash.startsWith('#?')?location.hash.slice(1):location.search);rebuild()})
renderTabs();audit();rebuild()
})()
