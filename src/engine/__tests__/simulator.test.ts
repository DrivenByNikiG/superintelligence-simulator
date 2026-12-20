import { it } from 'vitest'
import { acceptance } from './acceptance'
import { accounting } from './accounting'
import { calibrationTests } from './calibration'

for(const suite of [acceptance,accounting,calibrationTests]) {
  suite((name,check)=>{ it(name,check,30000) })
}
