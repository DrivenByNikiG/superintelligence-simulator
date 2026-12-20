import data from '../../data/inputs.json'
import { defaults, runSimulation } from './simulator'
import type { Grid, Mode, Parameters, Run, Verdict } from './types'

// A symmetric fraction of the leading score. Exactly five percent on
// either side stays contested. Binary ranks are retained independently.
export function classifyMargin(margin:number):Verdict {
  return margin>0.05?'clearSpaceX':margin < -0.05?'clearRival':'contested'
}

// The slider sets the earliest delay. Stress cases may exceed its 4-year limit.
export function gridDelays(delay=defaults.orbital_delay_years) {
  return data.calibration.grid_axes.orbital_delay_years.map(offset=>delay+offset)
}

export function run81ScenarioGrid(p:Partial<Parameters>={},mode:Mode='standalone',inspect?:(run:Run)=>void):Grid {
  const scenarios:Grid['scenarios']=[]
  let capabilityWins=0, revenueWins=0
  const counts={clearSpaceX:0,contested:0,clearRival:0}
  const grid=data.calibration.grid_axes
  for(const orbital_delay_years of gridDelays(p.orbital_delay_years))
    for(const google_2026_gw of grid.google_2026_gw)
      for(const earth_ceiling_2035_gw of grid.earth_ceiling_2035_gw)
        for(const research_edge_persistence of grid.research_edge_persistence) {
          const axes={orbital_delay_years,google_2026_gw,earth_ceiling_2035_gw,research_edge_persistence}
          const run=runSimulation({...p,...axes},mode)
          inspect?.(run)
          const {final:{capabilityLeader,revenueLeader,labs},flipYear,gwShare}=run
          if(capabilityLeader==='spacex') capabilityWins++
          if(revenueLeader==='spacex') revenueWins++
          const sx=labs.spacex.capability
          const rival=Math.max(labs.google.capability,labs.openai.capability,labs.anthropic.capability)
          const leading=Math.max(sx,rival)
          const margin=leading>0?(sx-rival)/leading:0
          const verdict=classifyMargin(margin)
          counts[verdict]++
          scenarios.push({axes,margin,verdict,capabilityLeader,revenueLeader,share:labs.spacex.share,flipYear,gwShare})
        }
  return {...counts,capabilityWins,revenueWins,total:scenarios.length,scenarios}
}
