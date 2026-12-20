import { useState } from 'react'
import data from '../../data/inputs.json'
import { fixedOpEx } from '../engine/simulator'
import type { Run } from '../engine/types'
import { allocationNotes, auditLink, auditCosts, equityAudit, equityAuditTitle, expansionNote, q3BalancesNote } from '../lib/editorial'
import { Fold, Badge } from './Controls'
import { ToggleSensitivity, type ToggleProps } from './SensitivityTable'

type Company=keyof typeof data.entities
type Entry={tag:string;value:number|string;source:string;unit:string;notes?:string;url?:string}
const companyKeys=Object.keys(data.entities) as Company[]
function readEntries(entity:Company) {
  const result:{id:string;section:string;entry:Entry;link:ReturnType<typeof auditLink>}[]=[]
  for(const [section,group] of Object.entries(data.entities[entity])) {
    if(group&&typeof group==='object') {
      for(const [id,entry] of Object.entries(group)) result.push({id,section,entry:entry as Entry,link:auditLink(entry as Entry)})
    }
  }
  return result
}
function label(id:string) {
  return id.replace(/_(pct|b|t|m|usd)$/,'').replaceAll('_',' ').replace(/\b(ai|q[1-4]|gw|usd|si|fcf|ebitda|fsd|gpu|mw|ttm|gwh|ipo|us|cfo)\b/g,s=>s.toUpperCase()).replace(/^./,s=>s.toUpperCase())
}
function amount({value,unit}:Entry) {
  const units:Record<string,string>={USD_B:'B',USD_T:'T',USD_per_W:'/W',USD_B_per_mo:'B/mo'}
  if(units[unit]) return '$'+value+units[unit]
  if(unit==='pct') return value+'%'
  if(['year','policy','quarter','YYYY-MM'].includes(unit)) return value
  return value+' '+unit.replaceAll('_',' ')
}
export function BaselineAuditTable({mode,values,grid,run,standalone}:ToggleProps&{run:Run;standalone?:Run}) {
  const equity=equityAudit(mode,run,standalone)
  const [open,setOpen]=useState(false)
  const [key,pick]=useState<Company>('spacex')
  const rows=readEntries(key)
  return <Fold title="2026 baseline audit" summary="4-way toggle sensitivity · 2026 balances and model assumptions" onOpenChange={setOpen}>
    <div id="toggle-sensitivity">{open&&<ToggleSensitivity values={values} mode={mode} grid={grid}/>}</div>
    <div className="tabs">{companyKeys.map(id=><button aria-pressed={key===id} key={id} onClick={()=>pick(id)}>{data.entities[id].name}</button>)}</div>
    <p>Cash and debt use September 30, 2026 balances. Anthropic’s opening cash includes November IPO proceeds on a pro forma basis. Expand a citation for the source and any estimates.</p>
    <div className="audit scroll"><table><thead><tr><th>Metric</th><th>Value</th><th>Source</th></tr></thead><tbody>
      {rows.map(({id,entry,section,link})=><tr key={id}>
        <th><small>{label(section)}</small>{label(id)}</th><td>{amount(entry)}<br/><Badge tag={entry.tag}/></td>
        <td><details><summary>{entry.source}</summary>
          <p>{entry.notes??data.tag_legend[entry.tag as keyof typeof data.tag_legend]}</p>
          {link&&<a href={link.href} target="_blank" rel="noreferrer">{link.label}</a>}
        </details></td>
      </tr>)}
    </tbody></table></div>
    <div className="note"><h3>2027 SpaceX expansion</h3><Badge tag={fixedOpEx.tag}/>
      <p>{expansionNote}</p>
      <p>{q3BalancesNote}</p><p>{auditCosts}</p>
      {allocationNotes.map(([title,body,ref])=><p key={title}><strong>{title}</strong> {body}{ref&&<> <a href={ref.url} target="_blank" rel="noreferrer">{ref.source} ↗</a></>}</p>)}
    </div>
    <div id="equity-audit">
      <h3>{equityAuditTitle}</h3>
      <div className="scroll"><table>
        <thead><tr>{equity.headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{equity.rows.map(([name,...amounts])=><tr key={name}><th>{name}</th>
          {amounts.map((amount,i)=><td key={equity.headers[i+1]}>{amount}</td>)}
        </tr>)}</tbody>
      </table></div>
      {equity.warnings.map(line=><p key={line}>{line}</p>)}
    </div>
  </Fold>
}
