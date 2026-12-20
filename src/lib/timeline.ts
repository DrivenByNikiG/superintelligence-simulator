import type { Run } from '../engine/types'
import { timelineEvents } from './analysis'

// Both front ends own one controller per active chart. Scrubbing never runs the engine.
export function mountTimeline(host:HTMLElement,run:Run,onFrame:(q:number,playing:boolean)=>void) {
  const end=run.quarters.length
  const events=timelineEvents(run)
  const position=(q:number)=>100*(q-1)/(end-1)+'%'
  const date=(q:number)=>run.quarters[q-1].label.replace('Q',' Q')
  const eventAt=(q:number)=>events.filter(e=>e.q===q).map(e=>e.label).join(' · ')
  // Keep markers at their exact quarter. Captions stagger for adjacent events
  // and use two lanes on narrow charts, including coincident milestones.
  const short:Record<string,string>={
    'Merger closes':'Merger',
    'Orbital compute online':'Orbital',
    'SpaceX leads on capability':'Flip'
  }
  const marks=[...events.map(e=>({q:e.q,name:short[e.label]??e.label})),{q:end,name:'End'}]
  const crowded=marks.some((mark,i)=>i>0&&mark.q-marks[i-1].q<8)
  const ticks=marks.map(({q,name},i)=>{
    const previous=marks[i-2]
    const lane=(marks.length-i)%2===0?'above':'below'
    const peer=previous?' second':marks[i+2]?' first':''
    const anchors='--tick:'+position(q)+(previous?';--peer:'+position(previous.q):'')
    const text=run.quarters[q-1].year+' '+name
    return '<span class="time-mark '+lane+peer+'" style="'+anchors+'">'+
      '<i></i><span>'+text+'</span></span>'
  }).join('')
  const description=marks.map(({q,name})=>date(q)+' '+name).join(', ')
  host.innerHTML='<button type="button" id="play-decade"></button>'+
    '<div class="time-track"><div class="time-marks'+(crowded?' crowded':'')+'" aria-hidden="true">'+ticks+'</div>'+
    '<input id="quarter-scrub" type="range" aria-label="Quarter from 2027 Q1 through 2036 Q4" aria-description="'+description+'" min="1" max="'+end+'" step="1" value="'+end+'">'+
    '<span class="time-event" role="status" hidden></span></div>'+
    '<output for="quarter-scrub" class="time-date"></output>'+
    '<button id="time-end" type="button" aria-label="Show full decade" title="Show full decade">'+
    '<svg viewBox="0 0 16 16" fill="currentColor" width="13" height="13" aria-hidden="true"><path d="M2 2 11 8 2 14ZM12 2h2v12h-2z"/></svg></button>'
  const play=host.querySelector<HTMLButtonElement>('#play-decade')!
  const scrub=host.querySelector<HTMLInputElement>('#quarter-scrub')!
  const stamp=host.querySelector<HTMLOutputElement>('.time-date')!
  const note=host.querySelector<HTMLElement>('.time-event')!
  const reset=host.querySelector<HTMLButtonElement>('#time-end')!
  let quarter=end,playing=false,timer:number|undefined
  function paint() {
    const event=eventAt(quarter)
    const label=playing?'Pause':quarter===end?'Play the decade':'Play'
    const path=playing?'M3 2h4v12H3zm6 0h4v12H9z':'M4 2 14 8 4 14z'
    play.innerHTML='<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="'+path+'"/></svg><span>'+label+'</span>'
    play.setAttribute('aria-label',label)
    play.setAttribute('aria-pressed',String(playing))
    reset.disabled=quarter===end
    scrub.value=String(quarter)
    scrub.setAttribute('aria-valuetext',date(quarter)+(event?' · '+event:''))
    scrub.style.background='linear-gradient(to right,#ad7f30 '+position(quarter)+',#ddd8cb 0)'
    stamp.textContent=date(quarter)
    note.hidden=!event
    note.textContent=event
    note.style.left='clamp(72px, '+position(quarter)+', 100% - 72px)'
  }
  function show(q:number,advance:boolean) {
    window.clearTimeout(timer)
    quarter=Math.max(1,Math.min(end,q))
    playing=advance&&quarter<end
    paint()
    onFrame(quarter,playing)
    if(playing) timer=window.setTimeout(()=>show(quarter+1,true),eventAt(quarter)?1250:360)
  }
  play.onclick=()=>show(quarter===end?1:quarter,!playing)
  scrub.oninput=()=>show(Number(scrub.value),false)
  reset.onclick=()=>show(end,false)
  paint()
  return ()=>window.clearTimeout(timer)
}
