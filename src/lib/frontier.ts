import type { Lab } from '../engine/types'
import type { VictoryMap } from './analysis'

// The rendering lattice subdivides every half-year × ten-point interval.
// Its samples are for paint only. Tooltips and slider changes use exact runs.
export const mapWidth=256, mapHeight=144
const stride=mapWidth+1
export type MapPoint=[number,number]
export interface LeadSurface {
  leaders:Lab[]
  fields:Float32Array[]
  boundaries:MapPoint[][]
  rings:{lab:Lab;level:number;paths:MapPoint[][]}[]
}
const surfaces=new WeakMap<VictoryMap,LeadSurface>()

// Monotone cubic Hermite interpolation preserves the knots and cannot create
// a new extremum between two values. This prevents invented islands of victory.
function interpolateKnots(knots:number[],steps:number) {
  const last=knots.length-1
  const delta=knots.slice(1).map((v,i)=>v-knots[i])
  const slope=knots.map((_,i)=>{
    if(!i) return delta[0]
    if(i===last) return delta[last-1]
    const a=delta[i-1],b=delta[i]
    return a*b<=0?0:2*a*b/(a+b)
  })
  const line=new Float32Array(steps+1)
  for(let i=0;i<steps;i++) {
    const x=i*last/steps,j=Math.floor(x),t=x-j,u=1-t
    line[i]=u*u*((1+2*t)*knots[j]+t*slope[j])+t*t*((1+2*u)*knots[j+1]-u*slope[j+1])
  }
  line[steps]=knots[last]
  return line
}

function sampleMargin(knots:number[][]) {
  const across=knots.map(row=>interpolateKnots(row,mapWidth))
  const field=new Float32Array(stride*(mapHeight+1))
  for(let x=0;x<=mapWidth;x++) {
    const column=interpolateKnots(across.map(row=>row[x]),mapHeight)
    for(let y=0;y<=mapHeight;y++) field[y*stride+x]=column[y]
  }
  return field
}

// Marching squares. Integer edge IDs join adjacent segments exactly, including
// closed rings. The bilinear determinant resolves diagonal saddle cases.
function isolines(field:Float32Array,level:number):MapPoint[][] {
  const points=new Map<number,MapPoint>(),links=new Map<number,number[]>()
  function join(a:number,b:number) {
    links.get(a)!.push(b)
    links.get(b)!.push(a)
  }
  function edge(start:number,down:boolean,a:number,b:number) {
    const key=start*2+Number(down)
    if(!points.has(key)) {
      const t=a/(a-b)
      points.set(key,[(start%stride+(down?0:t))/mapWidth,(Math.floor(start/stride)+(down?t:0))/mapHeight])
      links.set(key,[])
    }
    return key
  }
  for(let y=0;y<mapHeight;y++) for(let x=0;x<mapWidth;x++) {
    const p=y*stride+x
    const a=field[p]-level,b=field[p+1]-level,c=field[p+stride+1]-level,d=field[p+stride]-level
    if((a>=0)===(b>=0)&&(b>=0)===(c>=0)&&(c>=0)===(d>=0)) continue
    const hit:number[]=[]
    if((a>=0)!==(b>=0)) hit.push(edge(p,false,a,b))
    if((b>=0)!==(c>=0)) hit.push(edge(p+1,true,b,c))
    if((d>=0)!==(c>=0)) hit.push(edge(p+stride,false,d,c))
    if((a>=0)!==(d>=0)) hit.push(edge(p,true,a,d))
    if(hit.length===2) join(hit[0],hit[1])
    else if(a*c>=b*d) {join(hit[0],hit[1]);join(hit[2],hit[3])}
    else {join(hit[0],hit[3]);join(hit[1],hit[2])}
  }
  const lines:MapPoint[][]=[]
  const seen=new Set<number>()
  function walk(start:number) {
    if(seen.has(start)) return
    const path:MapPoint[]=[]
    let key:number|undefined=start
    while(key!==undefined&&!seen.has(key)) {
      seen.add(key)
      path.push(points.get(key)!)
      const adjacent:number[]=links.get(key)!
      key=adjacent.find(k=>!seen.has(k))
      if(key===undefined&&path.length>2&&adjacent.includes(start)) path.push(path[0])
    }
    if(path.length>1) lines.push(path)
  }
  for(const [key,neighbors] of links) if(neighbors.length===1) walk(key)
  for(const key of links.keys()) walk(key)
  return lines.sort((a,b)=>b.length-a.length)
}

export function leadSurface(map:VictoryMap):LeadSurface {
  const saved=surfaces.get(map)
  if(saved) return saved
  const samples=map.cells.filter((_,r)=>map.growths[r]%10===5)
  const leaders=[...new Set(samples.flat().map(c=>c.winner))]
  const signed=leaders.map(lab=>sampleMargin(samples.map(row=>row.map(cell=>
    cell.winner===lab?cell.margin:-cell.margin))))
  // If a third lab wins, compare each interpolated field with its nearest
  // competitor. For two winners these fields are already exact opposites.
  const fields=leaders.length<=2?signed:signed.map((values,j)=>values.map((v,i)=>{
    let other=-Infinity
    for(let k=0;k<signed.length;k++) if(k!==j) other=Math.max(other,signed[k][i])
    return (v-other)/2
  }))
  const boundaries=fields.slice(0,-1).flatMap(f=>isolines(f,0)).sort((a,b)=>b.length-a.length)
  const rings:LeadSurface['rings']=[]
  fields.forEach((field,i)=>{
    let max=0
    for(const v of field) max=Math.max(max,v)
    for(const level of [.05,.1,.15,.2,.25,.3,.4,.5,.6,.7,.8,.9]) {
      if(max<level) break
      const paths=isolines(field,level)
      if(paths.length) rings.push({lab:leaders[i],level,paths})
    }
  })
  const result={leaders,fields,boundaries,rings}
  surfaces.set(map,result)
  return result
}

// SVG paths and their labels share normalized coordinates, independent of DPI.
export function contourPath(paths:MapPoint[][]) {
  const xy=(x:number,y:number)=>(x*1000).toFixed(2)+' '+(y*1000).toFixed(2)
  return paths.map(points=>{
    let path='M'+xy(...points[0])
    for(let i=1;i<points.length-1;i++) {
      const [x,y]=points[i],[nx,ny]=points[i+1]
      path+='Q'+xy(x,y)+' '+xy((x+nx)/2,(y+ny)/2)
    }
    return path+'L'+xy(...points[points.length-1])
  }).join('')
}

export function territoryAt(surface:LeadSurface,x:number,y:number) {
  const index=Math.round(y*mapHeight)*stride+Math.round(x*mapWidth)
  let first=0
  for(let i=1;i<surface.fields.length;i++) {
    if(surface.fields[i][index]>surface.fields[first][index]) first=i
  }
  return surface.leaders[first]
}

const washColors:Record<Lab,number[]>={
  spacex:[235,195,119], google:[134,172,209], openai:[121,188,178], anthropic:[217,154,126]
}
const textures=new WeakMap<LeadSurface,ImageData>()
export function paintSurface(canvas:HTMLCanvasElement,surface:LeadSurface) {
  const ctx=canvas.getContext?.('2d')
  if(!ctx) return
  // Subpixel color ramps and a separate vector overlay keep the contour strokes
  // hairline-sharp. Cache one texture per active set of the non-map assumptions.
  const w=mapWidth*7+1,h=mapHeight*4+1
  canvas.width=w
  canvas.height=h
  let image=textures.get(surface)
  if(!image) {
    image=ctx.createImageData(w,h)
    const {fields,leaders}=surface
    const pixels=image.data
    const ivory=[255,252,245]
    const coarse=new Float32Array(fields[0].length*3)
    for(let i=0;i<fields[0].length;i++) {
      let winner=0
      for(let j=1;j<fields.length;j++) if(fields[j][i]>fields[winner][i]) winner=j
      const gap=Math.max(0,fields[winner][i])
      const shade=washColors[leaders[winner]]
      const amount=Math.sqrt(gap/(gap+(leaders[winner]==='spacex' ? .18 : .075)))
      for(let k=0;k<3;k++) coarse[i*3+k]=ivory[k]+(shade[k]-ivory[k])*amount
    }
    for(let y=0;y<h;y++) {
      const row=Math.min(mapHeight-1,Math.floor(y/4)),v=y/4-row
      for(let x=0;x<w;x++) {
        const col=Math.min(mapWidth-1,Math.floor(x/7)),u=x/7-col
        const a=(row*stride+col)*3,b=a+stride*3,p=(y*w+x)*4
        for(let k=0;k<3;k++) {
          pixels[p+k]=(1-v)*((1-u)*coarse[a+k]+u*coarse[a+k+3])+v*((1-u)*coarse[b+k]+u*coarse[b+k+3])
        }
        pixels[p+3]=255
      }
    }
    textures.set(surface,image)
  }
  ctx.putImageData(image,0,0)
}
