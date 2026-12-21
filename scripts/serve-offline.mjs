// Optional local preview. Serve the standalone document and its public assets only.
import {pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
export function respond(request,response){
  const path=request.url.split('?')[0]
  const icon=path==='/og-card-v2.png'||path==='/favicon.ico'||path==='/icon.svg'
  if((!icon&&!['/','/Simulator.html'].includes(path))||!['GET','HEAD'].includes(request.method)){
    response.writeHead(404)
    return response.end()
  }
  const [asset,type]=path==='/og-card-v2.png'?['../public/og-card-v2.png','image/png']:
    path==='/favicon.ico'?['../public/favicon.ico','image/x-icon']:
    path==='/icon.svg'?['../src/app/icon.svg','image/svg+xml']:['../Simulator.html','text/html; charset=utf-8']
  const body=readFileSync(new URL(asset,import.meta.url))
  response.writeHead(200,{'Content-Type':type,'Content-Length':body.length,
    'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
  response.end(request.method==='HEAD'?undefined:body)
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const server=createServer(respond)
  server.on('error',err=>{
    console.error('Local preview unavailable ('+err.code+'). You can open Simulator.html directly.')
    process.exitCode=1
  })
  server.listen(3001,'127.0.0.1',()=>console.log('Open http://127.0.0.1:3001 · Ctrl+C stops the preview.'))
}
