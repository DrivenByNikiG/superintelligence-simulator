import { useMemo } from 'react'
import type { Grid, Parameters, View } from '../engine/types'
import { toggleSensitivity } from '../lib/sensitivities'

interface TableProps {
  id?:string
  title:string
  model:{headers:string[];rows:string[][];active:number}
}

export function SensitivityTable({id,title,model:{headers,rows,active}}:TableProps) {
  return <table id={id} className="sensitivity">
    <caption>{title}</caption>
    <thead><tr>{headers.map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(([label,...cells],i)=>
      <tr key={i} aria-current={active===i?'true':undefined}>
        <th scope="row">{label}</th>
        {cells.map((v,j)=><td key={headers[j+1]}>{v}</td>)}
      </tr>)}</tbody>
  </table>
}

export interface ToggleProps {values:Parameters;mode:View;grid:Grid}

// Mount only inside an open audit or sources panel. Three extra grids need
// recalculating when assumptions change, even with the current grid reused.
export function ToggleSensitivity({values,mode,grid}:ToggleProps) {
  const model=useMemo(()=>toggleSensitivity(values,mode==='standalone'?'standalone':'merged',grid),[values,mode,grid])
  return <div className="toggle-panel">
    <SensitivityTable title="4-way toggle sensitivity" model={model}/>
    <p>Each row tests 81 scenarios. Apollo’s $51.3B sits inside or on top of the $150B 2027 CapEx plan. Gold marks your settings.</p>
  </div>
}
