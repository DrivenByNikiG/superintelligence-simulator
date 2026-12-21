import { victoryMap } from './analysis'
import { leadSurface, contourPath, paintSurface, territoryAt, type LeadSurface, type MapPoint } from './frontier'
import { formatCash } from './comparison'
import type { Grid, Lab, Mode, Parameters, Run } from '../engine/types'

// The 81-scenario score and the two-axis picture answer different questions.
// Reuse the current run and grid across both views instead of recomputing either.
export const npvNote='No terminal value. Late orbital CapEx gets no credit after 2036.'
export const distressNote='A lab had unpaid bills while its cash was at the operating buffer.'
export const mergedCaption='The merged preset’s capability gain comes mainly from the Megapack grid share and data moat assumptions. Tesla’s balance sheet plays a smaller role.'
const verdictLabels={clearSpaceX:'Clear SpaceX',contested:'Contested',clearRival:'Clear Rival'}

export function capabilityCaption({verdict,margin}:Grid['scenarios'][number]) {
  const sign=margin>0?'+':margin<0?'−':''
  return verdictLabels[verdict]+' · '+sign+(100*Math.abs(margin)).toFixed(2)+'%'
}
export function outlookMetrics(run:Run,grid:Grid) {
  const sx=run.final.labs.spacex
  const peak=run.peakNetDebtToEbitda
  return {
    counts:[
      [verdictLabels.clearSpaceX,grid.clearSpaceX],
      [verdictLabels.contested+' ±5%',grid.contested],
      [verdictLabels.clearRival,grid.clearRival]
    ],
    exit:[
      ['2036 revenue run rate',formatCash(sx.revenue*4)+'/yr'],
      ['2036 EBITDA',formatCash(sx.ebitdaTTM)+'/yr'],
      ['2036 cash',formatCash(sx.cash)]
    ],
    finance:[
      ['Cumulative FCF',formatCash(sx.cumulativeFCF)],
      ['NPV',formatCash(sx.npv)],
      ['Peak net debt / EBITDA',peak===null?'N/A':peak.toFixed(2)+'×']
    ],
    wins:[['Capability wins',grid.capabilityWins],['Revenue wins',grid.revenueWins]]
  } as const
}

function mapScores(run:Run,scores:Grid) {
  const {counts,finance,wins}=outlookMetrics(run,scores)
  const row=([label,value]:readonly [string,string|number])=>'<span>'+label+' <b>'+value+'</b></span>'
  return '<div class="map-scores" role="group" aria-label="81-scenario grid and 2027–2036 single-run financials">'+
    '<div><strong>81-scenario grid</strong>'+counts.map(row).join('')+
      '<small>'+wins.map(([name,n])=>name+' '+n+' / '+scores.total).join(' · ')+'</small></div>'+
    '<div>'+finance.map(row).join('')+'<small>'+npvNote+'</small></div></div>'
}

const territoryColors:Record<Lab,string>={
  spacex:'#805718',google:'#325577',openai:'#215f59',anthropic:'#8e4931'
}
const mapPosition=(x:number,y:number)=>'left:'+x*100+'%;top:'+y*100+'%'
const placeWithin=(point:number,start:number,end:number)=>Math.min(end,Math.max(start,point))
interface LabelBox {x:number;y:number;w:number;h:number}

// Decorative contours only. Suppress edge slivers and open paths that double
// back almost to their starting point. The zero frontier and field stay intact.
function readableContour(path:MapPoint[]) {
  if(path.length<2) return false
  const first=path[0],last=path[path.length-1]
  let length=0
  for(let i=1;i<path.length;i++) {
    length+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
  }
  if(length<.06) return false
  return first===last||Math.hypot(last[0]-first[0],last[1]-first[1])>=.2*length
}

// Fit the typography to the actual winning regions and reserve the scenario
// pin first. A narrow territory gets a leader line instead of an overlapping label.
function mapLabels(surface:LeadSurface,width:number,height:number,pin:MapPoint,names:Record<Lab,string>,caption:string) {
  const small=width<470
  const px=pin[0]*width,py=pin[1]*height
  const taken:LabelBox[]=[{x:px,y:py,w:15,h:15}]
  let html=''
  const location=(box:LabelBox)=>mapPosition(box.x/width,box.y/height)
  const clear=(box:LabelBox)=>taken.every(other=>
    Math.abs(box.x-other.x)>(box.w+other.w)/2+4||Math.abs(box.y-other.y)>(box.h+other.h)/2+4)
  function fit(x:number,y:number,w:number,h:number) {
    return {x:placeWithin(x,w/2+5,width-w/2-5),y:placeWithin(y,h/2+5,height-h/2-5),w,h}
  }
  function connector(x:number,y:number,box:LabelBox,color:string) {
    const dx=box.x-x,dy=box.y-y
    if(Math.abs(dx)<box.w/2&&Math.abs(dy)<box.h/2) return
    html+='<i class="map-leader" style="'+mapPosition(x/width,y/height)+';width:'+Math.hypot(dx,dy)+
      'px;transform:rotate('+Math.atan2(dy,dx)+'rad);background:'+color+'"></i>'
  }
  const pinWidth=(small?88:102)+(caption.includes('.')?10:0)
  const side=px<width/2?1:-1
  const badge=fit(px+side*(pinWidth/2+13),py+(py<height*.3?19:-19),pinWidth,23)
  taken.push(badge)
  connector(px,py,badge,'#514a3d')
  html+='<span class="map-pin-label" style="'+location(badge)+'">'+caption+'</span>'

  const regions=surface.leaders.map(lab=>{
    const inside:MapPoint[]=[]
    for(let j=0;j<=36;j++) for(let i=0;i<=60;i++) {
      const x=i/60,y=j/36
      if(territoryAt(surface,x,y)===lab) inside.push([x,y])
    }
    const cx=inside.reduce((sum,p)=>sum+p[0],0)/inside.length
    const cy=inside.reduce((sum,p)=>sum+p[1],0)/inside.length
    return {lab,inside,cx,cy}
  }).filter(r=>r.inside.length).sort((a,b)=>a.inside.length-b.inside.length)

  for(const {lab,inside,cx,cy} of regions) {
    const label=names[lab]+' leads'
    const w=Math.min(width-12,Math.ceil(label.length*(small?6.4:8.6))+12),h=small?20:27
    let best:LabelBox|undefined,source:MapPoint=[cx,cy],cost=Infinity
    for(const [x,y] of inside) {
      const box=fit(x*width,y*height,w,h)
      if(!clear(box)) continue
      let score=Math.hypot(x-cx,y-cy)+Math.hypot(x-box.x/width,y-box.y/height)
      for(const dx of [-.5,0,.5]) for(const dy of [-.5,0,.5]) {
        if(territoryAt(surface,(box.x+w*dx)/width,(box.y+h*dy)/height)!==lab) score+=2
      }
      if(score<cost) {cost=score;best=box;source=[x,y]}
    }
    if(!best) {
      for(let y=h/2+6;y<height-h/2;y+=h+5) {
        const candidate=fit(cx*width,y,w,h)
        if(clear(candidate)){best=candidate;break}
      }
    }
    if(!best) continue
    taken.push(best)
    const color=lab==='spacex'?'#654319':territoryColors[lab]
    connector(source[0]*width,source[1]*height,best,color)
    html+='<span class="map-zone'+(cost>=2?' map-zone-compact':'')+'" style="'+location(best)+';color:'+color+'">'+label+'</span>'
  }

  const line=surface.boundaries[0]
  if(line) {
    let tag:LabelBox|undefined,anchor:MapPoint=[0,0],cost=Infinity
    line.forEach(([x,y],i)=>{
      for(const offset of [0,30,-30,58,-58]) {
        const box=fit(x*width,y*height+offset,small?112:132,23)
        if(!clear(box)) continue
        const value=Math.hypot(box.x-x*width,box.y-y*height)+Math.abs(i/line.length-.42)*34
        if(value<cost){cost=value;tag=box;anchor=[x,y]}
      }
    })
    if(tag) {
      taken.push(tag)
      connector(anchor[0]*width,anchor[1]*height,tag,'#414344')
      html+='<span class="map-frontier-label" style="'+location(tag)+'">Break-even frontier</span>'
    }
  }
  for(const ring of surface.rings) {
    if(![.10,.25,.50].includes(ring.level)) continue
    const line=ring.paths[0]
    if(line.length<12) continue
    for(const fraction of [.68,.28,.50,.84,.14]) {
      const [x,y]=line[Math.floor(fraction*line.length)]
      const box={x:x*width,y:y*height,w:32,h:15}
      if(!clear(box)||box.x<22||box.x>width-22||box.y<13||box.y>height-13) continue
      taken.push(box)
      html+='<span class="map-level" style="'+location(box)+';color:'+territoryColors[ring.lab]+'">+'+ring.level*100+'%</span>'
      break
    }
  }
  return html
}

export function renderVictoryMap(
  container:HTMLElement,values:Parameters,mode:Mode,onJump:(delay:number,growth:number)=>void,run:Run,scores:Grid
) {
  const map=victoryMap(values,mode)
  const {delays,growths,cells}=map
  const field=leadSurface(map)
  const surface={...field,rings:field.rings.map(ring=>({
    ...ring,paths:ring.paths.filter(readableContour)
  })).filter(ring=>ring.paths.length)}
  const rows=growths.length,cols=delays.length
  const currentRow=growths.indexOf(values.earth_grid_growth_cap)
  const currentCol=delays.indexOf(values.orbital_delay_years)
  const current=cells[currentRow][currentCol]
  const names:Record<Lab,string>={
    spacex:mode==='merged'?'SpaceX + Tesla':'SpaceX',
    google:'Google',anthropic:'Anthropic',openai:'OpenAI'
  }
  const x=(col:number)=>col/(cols-1),y=(row:number)=>row/(rows-1)
  const active:MapPoint=[x(currentCol),y(currentRow)]
  const delayLabel=(years:number)=>years+(years===1?' year':' years')
  const selected=current.delay+(current.delay===1?' yr':' yrs')+' · '+current.growth+'%/yr'
  const cellId=(r:number,c:number)=>'victory-at-'+r+'-'+c
  // Keyboard exploration keeps every 1% slider position. Pointer targets snap
  // to the nine by seven model runs used to interpolate the visible field.
  const grid=cells.map((row,r)=>'<div role="row" aria-rowindex="'+(r+1)+'">'+row.map((cell,c)=>
    '<span role="gridcell" id="'+cellId(r,c)+'" aria-colindex="'+(c+1)+'" aria-selected="'+(r===currentRow&&c===currentCol)+'">'+
    delayLabel(cell.delay)+' delay, '+cell.growth+'% grid growth, '+names[cell.winner]+' leads</span>'
  ).join('')+'</div>').join('')
  const ticksX=delays.map((delay,c)=>'<span style="left:'+100*x(c)+'%">'+delay+'</span>').join('')
  const ticksY=growths.map((growth,r)=>growth%10===5?'<span style="top:'+100*y(r)+'%">'+growth+'%</span>':'').join('')
  const strokes=surface.rings.map(({lab,level,paths})=>{
    const major=[.1,.25,.5].includes(level)
    return '<path class="map-ring'+(major?' major':'')+'" data-level="'+level+'" stroke="'+territoryColors[lab]+
      '" d="'+contourPath(paths)+'"/>'
  }).join('')
  const boundary=contourPath(surface.boundaries)
  const previous=container.querySelector<HTMLElement>('.victory-surface')
  const restore=previous&&container.ownerDocument?.activeElement===previous&&previous.matches(':focus-visible')
  // The inner surface remains the coordinate system for ticks, pointer hits and paint.
  const inset=11
  const width=container.clientWidth||850
  const labels=(w:number,h:number)=>mapLabels(surface,w,h,active,names,selected)
  container.innerHTML='<section class="victory-map" aria-label="Victory map">'+
    '<div class="victory-head"><h2>Victory boundary</h2><span>Capability lead · 2036 Q4</span></div>'+
    '<div class="victory-frame" style="--map-inset:'+inset+'px">'+
    '<div class="victory-y">Earth grid growth (%/yr)</div><div class="victory-ticks-y">'+ticksY+'</div>'+
    '<div class="victory-surface" role="grid" tabindex="0" aria-rowcount="'+rows+'" aria-colcount="'+cols+
    '" aria-label="2036 capability leader. Arrow keys explore, Enter applies. Selected '+selected+
    '" aria-activedescendant="'+cellId(currentRow,currentCol)+'">'+
    '<div class="victory-readings" role="rowgroup">'+grid+'</div>'+
    '<div class="map-field" aria-hidden="true"><canvas></canvas>'+
    '<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" fill="none">'+strokes+
    (boundary?'<path class="map-halo" d="'+boundary+'"/><path class="map-frontier" d="'+boundary+'"/>':'')+
    '</svg></div>'+
    '<div class="map-annotations" aria-hidden="true">'+labels(width-(width<=520?45:58)-2*inset,(width<=520?252:222)-2*inset)+'</div>'+
    '<div class="victory-live" style="--vx:'+100*active[0]+'%;--vy:'+100*active[1]+'%" aria-hidden="true"><i></i></div>'+
    '<div class="victory-hover" aria-hidden="true" hidden></div><div class="victory-tip" role="tooltip" hidden></div>'+
    '<div class="victory-ticks-x" aria-hidden="true">'+ticksX+'</div></div>'+
    '<div class="victory-x">Orbital compute delay (years)</div></div>'+
    '<p class="victory-foot">Smooth contour across 63 live runs. Deeper shading means a wider lead.</p>'+mapScores(run,scores)+'</section>'

  const area=container.querySelector<HTMLElement>('.victory-surface')!
  const tip=container.querySelector<HTMLElement>('.victory-tip')!
  const hover=container.querySelector<HTMLElement>('.victory-hover')!
  const annotations=container.querySelector<HTMLElement>('.map-annotations')!
  paintSurface(container.querySelector<HTMLCanvasElement>('.map-field canvas')!,field)
  let row=currentRow,col=currentCol
  function inspect(r:number,c:number,keyboard=false) {
    row=placeWithin(r,0,rows-1)
    col=placeWithin(c,0,cols-1)
    const cell=cells[row][col]
    area.setAttribute('aria-activedescendant',cellId(row,col))
    hover.hidden=row===currentRow&&col===currentCol
    hover.style.left=x(col)*100+'%'
    hover.style.top=y(row)*100+'%'
    const gap=cell.margin<.0005?'less than 0.1%':(cell.margin*100).toFixed(1)+'%'
    const result=cell.margin?names[cell.winner]+' leads by '+gap:'The leaders are tied'
    tip.innerHTML='<span>'+delayLabel(cell.delay)+' delay · '+cell.growth+'%/yr grid growth</span>'+
      '<strong style="color:'+territoryColors[cell.winner]+'">'+result+'</strong>'+
      '<span class="victory-apply">'+(keyboard?'Press Enter':'Click')+' to apply</span>'
    tip.hidden=false
    const w=area.clientWidth,h=area.clientHeight
    const targetX=x(col)*w,targetY=y(row)*h
    const boxWidth=tip.offsetWidth,boxHeight=tip.offsetHeight
    const side=targetX+15+boxWidth<=w?targetX+15:targetX-15-boxWidth
    tip.style.left=placeWithin(side,0,w-boxWidth)+'px'
    tip.style.top=placeWithin(targetY<h/2?targetY+13:targetY-13-boxHeight,0,h-boxHeight)+'px'
  }
  function reset() {
    tip.hidden=true
    hover.hidden=true
    row=currentRow
    col=currentCol
    area.setAttribute('aria-activedescendant',cellId(row,col))
  }
  function locate(event:MouseEvent) {
    const rect=area.getBoundingClientRect()
    const r=Math.round((event.clientY-rect.top)*6/Math.max(1,rect.height))*10
    const c=Math.round((event.clientX-rect.left)*(cols-1)/Math.max(1,rect.width))
    if(r!==row||c!==col||tip.hidden) inspect(r,c)
  }
  area.onpointermove=locate
  area.onpointerdown=locate
  area.onpointerleave=event=>{if(event.pointerType!=='touch') reset()}
  area.onpointercancel=reset
  area.onfocus=()=>inspect(row,col,area.matches(':focus-visible'))
  area.onblur=reset
  area.onclick=event=>{
    if(event.detail!==0) locate(event)
    onJump(delays[col],growths[row])
  }
  area.onkeydown=event=>{
    if(event.key==='Escape') return reset()
    if(event.key==='Enter'||event.key===' ') {
      event.preventDefault()
      onJump(delays[col],growths[row])
      return
    }
    const movements:Record<string,[number,number]>={
      ArrowLeft:[row,col-1],ArrowRight:[row,col+1],ArrowUp:[row-1,col],ArrowDown:[row+1,col],
      PageUp:[row-10,col],PageDown:[row+10,col],Home:[row,0],End:[row,cols-1]
    }
    const target=movements[event.key]
    if(target){event.preventDefault();inspect(...target,true)}
  }
  if(restore) area.focus({preventScroll:true})
  if(typeof ResizeObserver!=='undefined') {
    const observer=new ResizeObserver(()=>{
      if(area.clientWidth>0&&area.clientHeight>0) annotations.innerHTML=labels(area.clientWidth,area.clientHeight)
    })
    observer.observe(area)
    return ()=>observer.disconnect()
  }
}
