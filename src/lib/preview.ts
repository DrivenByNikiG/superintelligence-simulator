// Use the deployment's public origin for crawlers. Static exports may not know
// their host until deployment, so leave the asset root-relative in that case.
export function previewOrigin(siteURL?:string, request?:Pick<Headers,'get'>):URL | undefined {
  if(siteURL?.trim()){
    const site=new URL(siteURL)
    if(!/^https?:$/.test(site.protocol)||site.username||site.password)
      throw new Error('SITE_URL must be a public HTTP or HTTPS origin')
    return new URL(site.origin)
  }
  if(!request)return
  const first=(key:string)=>request.get(key)?.split(',')[0].trim()
  const scheme=first('x-forwarded-proto')
  for(const host of [first('x-forwarded-host'),first('host')]){
    if(!host||!/^(?:[\w.-]+|\[[a-f\d:]+\])(?::\d{1,5})?$/i.test(host))continue
    const local=/^(localhost|127\.0\.0\.1|\[::1\])(:|$)/i.test(host)
    const protocol=scheme==='http'||scheme==='https'?scheme:local?'http':'https'
    const candidate=protocol+'://'+host
    if(URL.canParse(candidate))return new URL(candidate)
  }
  throw new Error('Set SITE_URL when the hosting origin is unavailable')
}

export function previewImage(origin?:URL){
  return origin?new URL('/og-card-v2.png',origin).href:'/og-card-v2.png'
}
