import { runMonteCarlo } from '../engine/montecarlo'
import type { Mode, Parameters } from '../engine/types'

self.onmessage=({data}:MessageEvent<{values:Parameters;mode:Mode;seed:number}>)=>{
  self.postMessage(runMonteCarlo(data.values,data.mode,data.seed))
}
