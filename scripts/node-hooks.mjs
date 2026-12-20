// Node 24 supports type stripping. Resolve the same TS/JSON modules Next and Vite use.
import {registerHooks} from 'node:module'
import {extname} from 'node:path'
registerHooks({
  resolve(specifier,context,next) {
    if(specifier.startsWith('.')&&!extname(specifier)) specifier+='.ts'
    const resolved=next(specifier,context)
    if(specifier.endsWith('.json')) return {...resolved,importAttributes:{type:'json'}}
    return resolved
  }
})
