import { readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { Script } from 'node:vm'
import './node-hooks.mjs'

const { previewOrigin, previewImage }=await import('../src/lib/preview.ts')
const { PRODUCT_TITLE, PREVIEW_DESCRIPTION, PREVIEW_ALT, GITHUB_REPO_URL, THESIS }=await import('../src/lib/editorial.ts')

const read=path=>readFileSync(path,'utf8')
const modules=[
  'engine/types.ts','engine/simulator.ts','engine/grid.ts','engine/prng.ts',
  'engine/montecarlo.ts','lib/scenario.ts','lib/editorial.ts','lib/units.ts',
  'lib/analysis.ts','lib/comparison.ts','lib/sensitivities.ts','lib/timeline.ts','lib/frontier.ts','lib/victory-view.ts',
  'lib/drivers-view.ts','components/ShareCardModal.tsx'
]
// All these modules have only single-line internal imports. Keep math and
// PNG drawing identical by stripping types straight from their source files.
const body=modules.map(name=>{
  const code=stripTypeScriptTypes(read('src/'+name))
  return code.replace(/^import .*$/gm,'').replace(/^export /gm,'')
}).join('\n')
const json=read('data/inputs.json').replaceAll('<','\\u003c')
const contents=['"use strict";','const data='+json+';',body,read('scripts/offline-charts.js'),read('scripts/offline-ui.js')].join('\n')
new Script(contents,{filename:'offline.js'})
const css=[read('src/app/globals.css').replace(/^@tailwind .*$/gm,''),
  ...['controls','victory','drivers','experience','milestones'].map(name=>read('src/components/'+name+'.css'))
].join('\n')
const image=previewImage(previewOrigin(process.env.SITE_URL))
const attributes={title:PRODUCT_TITLE,description:PREVIEW_DESCRIPTION,image,'image:alt':PREVIEW_ALT}
function tags(prefix,items){
  return Object.entries(items).map(([key,value])=>{
    const safe=String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
    return '<meta '+(prefix==='og'?'property':'name')+'="'+prefix+':'+key+'" content="'+safe+'">'
  }).join('\n')
}
const preview=tags('og',{...attributes,type:'website','image:width':1200,'image:height':630})+
  '\n'+tags('twitter',{...attributes,card:'summary_large_image',creator:'@DrivenByNikiG'})
const page=read('scripts/offline-template.html')
  .replace('{{PREVIEW}}',()=>preview)
  .replaceAll('{{PRODUCT_TITLE}}',()=>PRODUCT_TITLE)
  .replaceAll('{{GITHUB_REPO_URL}}',()=>GITHUB_REPO_URL)
  .replace('{{ORBIT_ICON}}',()=>'data:image/svg+xml;base64,'+readFileSync('src/app/icon.svg').toString('base64'))
  .replace('{{THESIS}}',()=>THESIS)
  .replace('/* APPLICATION_CSS */',()=>css)
  .replace('/* APPLICATION_JS */',()=>contents.replace(/<\/script/gi,'<\\/script'))
writeFileSync('Simulator.html',page)
console.log('Built Simulator.html ('+Buffer.byteLength(page)+' bytes)')
