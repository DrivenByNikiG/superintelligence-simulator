import './node-hooks.mjs'
import {test} from 'node:test'
const {acceptance}=await import('../src/engine/__tests__/acceptance.ts')
const {accounting}=await import('../src/engine/__tests__/accounting.ts')
const {calibrationTests}=await import('../src/engine/__tests__/calibration.ts')
for(const suite of [acceptance,accounting,calibrationTests]) suite((name,check)=>test(name,check))
await import('./test-analysis.mjs')
