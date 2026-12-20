import assert from 'node:assert/strict'
import data from '../../../data/inputs.json'
import { controls } from '../../lib/scenario'
import { runSimulation } from '../simulator'
import { classifyMargin, run81ScenarioGrid } from '../grid'
import { labs, type ParameterId, type Parameters } from '../types'

function near(a:number,b:number) {
  assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)
}

export function calibrationTests(it:(name:string,check:()=>void)=>void) {
  it('opens at $65B of customer AI sales with plausible lab shares and 2027 OpenAI burn',()=>{
    const {quarters}=runSimulation()
    const q=quarters[0]
    assert.deepEqual([q.enterprise,q.consumer,q.robotics,q.tam],[40,25,0,65])
    const ranges={spacex:[4,6],google:[20,24],openai:[12,15],anthropic:[18,22]}
    for(const id of labs) {
      const [low,high]=ranges[id]
      assert.ok(q.labs[id].aiRevenue>=low&&q.labs[id].aiRevenue<=high,id)
    }
    near(labs.reduce((total,i)=>total+q.labs[i].aiRevenue,0),65)
    const firstYear=quarters.slice(0,4)
    assert.ok(firstYear.every(q=>q.labs.openai.fcf<0))
    const burn=-firstYear.reduce((total,q)=>total+q.labs.openai.fcf,0)
    assert.ok(Math.abs(burn-data.entities.openai.financials.cash_burn_2027_b.value)<5)
    assert.ok(quarters.every((q,i)=>i===0 || (q.tam>quarters[i-1].tam && q.tam<quarters[i-1].tam*1.2)))
  })

  it('keeps the starting market fixed and bounds effective spending through demand shocks',()=>{
    for(const enterprise_wtp_share of [5,22,45]) for(const jevons_price_elasticity of [0.5,1.25,2.2]) {
      for(const global_knowledge_wage_pool_t of [35,95]) {
        const settings={enterprise_wtp_share,jevons_price_elasticity,global_knowledge_wage_pool_t}
        const fast=runSimulation({...settings,us_global_adoption_lag_qtrs:0})
        const slow=runSimulation({...settings,us_global_adoption_lag_qtrs:12})
        assert.equal(fast.quarters[0].tam,65)
        assert.equal(slow.quarters[0].tam,65)
        for(const [i,q] of fast.quarters.entries()) {
          assert.ok(q.sigma>0&&q.sigma<1)
          assert.ok(q.jevons>=0.35&&q.jevons<=1.35)
          assert.ok(q.enterprise<=250*global_knowledge_wage_pool_t*0.45)
          near(q.tam,q.enterprise+q.consumer+q.robotics)
          if(i) {
            assert.ok(q.sigma>fast.quarters[i-1].sigma)
            assert.ok(q.sigma>slow.quarters[i].sigma)
          }
        }
        if(jevons_price_elasticity>1) assert.equal(fast.final.jevons,1.35)
      }
    }
  })

  it('exposes the v2.3.2 controls and retains the Tesla preset ranges',()=>{
    const bounds=(key:ParameterId)=>{
      const c=controls.find(p=>p.id===key)!
      return [c.min,c.default,c.max]
    }
    assert.deepEqual(bounds('earth_ceiling_2035_gw'),[55,85,130])
    assert.deepEqual(bounds('orbital_mw_per_flight'),[4,6,20])
    assert.deepEqual(bounds('starship_launches_2028'),[50,100,500])
    assert.deepEqual(bounds('faa_launch_spectrum_cap'),[500,3000,10000])
    assert.deepEqual(bounds('apollo_lease_treatment'),[0,0,1])
    assert.equal(controls.find(c=>c.id==='apollo_lease_treatment')?.tier,'basic')
    assert.equal(controls.find(c=>c.id==='tesla_megapack_grid_bypass_gw')?.label,'Megapack Grid Share Advantage')
    assert.deepEqual(bounds('net_debt_ebitda_limit'),[2,3,5])
    assert.deepEqual(bounds('earth_allocation_rule'),[0,1,1])
    assert.deepEqual(bounds('equity_pct'),[0,2.5,5])
    assert.deepEqual(bounds('orbital_cost_per_watt_usd'),[15,42,100])
    assert.deepEqual(bounds('research_edge_persistence'),[0,40,100])
    assert.deepEqual(bounds('tesla_terafab_relief_gw_2030'),[0,5,25])
    assert.deepEqual(bounds('tesla_megapack_grid_bypass_gw'),[0,2,10])
    const ark:Partial<Parameters>=data.presets.find(p=>p.id==='ark_benchmark')!.overrides
    assert.deepEqual([ark.starship_launches_2028,ark.orbital_cost_per_watt_usd],[160,32])
    const merger:Partial<Parameters>=data.presets.find(p=>p.id==='spacex_tesla_merged')!.overrides
    assert.deepEqual([merger.tesla_terafab_relief_gw_2030,merger.tesla_megapack_grid_bypass_gw],[5,2])
  })

  it('turns annual launch cadence and MW per flight into a quarterly plan before funding and chip limits',()=>{
    const runs=[
      {cadence:100,flightMW:6,cap:3000},
      {cadence:200,flightMW:6,cap:3000},
      {cadence:200,flightMW:10,cap:10000},
      {cadence:500,flightMW:20,cap:500},
      {cadence:50,flightMW:4,cap:10000}
    ]
    for(const {cadence,flightMW,cap} of runs) {
      const {quarters}=runSimulation({starship_launches_2028:cadence,orbital_mw_per_flight:flightMW,
        faa_launch_spectrum_cap:cap,starship_cadence_cagr:65})
      for(const q of quarters) {
        const launches=q.q<5?0:Math.min(cap,cadence*1.65**((q.q-5)/4))
        const plan=launches*flightMW/4000
        near(q.labs.spacex.orbitalPlan,plan)
        assert.ok(q.labs.spacex.orbitalAdditions<=plan+1e-8)
      }
    }
    const base=runSimulation()
    near(base.quarters[4].labs.spacex.orbitalPlan,0.15)
    assert.equal(base.quarters.find(q=>q.labs.spacex.orbitalPlan===4.5)?.label,'2035Q1')
  })

  it('separates the merged Megapack and data advantages from the unchanged Tesla balance sheet',()=>{
    const preset=data.presets[5].overrides
    const withLevers=(pack:number,moat:number)=>runSimulation({...preset,tesla_megapack_grid_bypass_gw:pack,
      physical_data_moat_weight:moat},'merged')
    const merged=withLevers(2,30),noPack=withLevers(0,30),noMoat=withLevers(2,0),neither=withLevers(0,0)
    const base=runSimulation()
    for(const other of [noPack,noMoat,neither]) {
      assert.deepEqual(other.initial,merged.initial)
      assert.deepEqual(other.quarters.slice(0,3),merged.quarters.slice(0,3))
      near(other.quarters[3].labs.spacex.equityRoom,merged.quarters[3].labs.spacex.equityRoom)
    }
    assert.ok(merged.final.labs.spacex.earth>noPack.final.labs.spacex.earth)
    assert.ok(merged.final.labs.spacex.capability>noMoat.final.labs.spacex.capability)
    assert.ok(merged.final.labs.spacex.share>base.final.labs.spacex.share)
    assert.ok(neither.final.labs.spacex.share<base.final.labs.spacex.share)
    assert.equal(neither.flipYear,base.flipYear)
    assert.deepEqual([merged.flipYear,base.flipYear],[2031,2032])
  })

  it('preserves both advantages and disadvantages in proportion to research edge persistence',()=>{
    const start={spacex:0.72,google:1.12,openai:1.06,anthropic:1.15}
    const fade=runSimulation({research_edge_persistence:0})
    const base=runSimulation()
    const keep=runSimulation({research_edge_persistence:100})
    for(const [i,q] of base.quarters.entries()) for(const id of labs) {
      const parity=1+(start[id]-1)*Math.exp(-0.22*i/4)
      near(keep.quarters[i].labs[id].researchEfficiency,start[id])
      near(fade.quarters[i].labs[id].researchEfficiency,parity)
      near(q.labs[id].researchEfficiency,0.4*start[id]+0.6*parity)
    }
  })

  it('shifts the neutral scoreboard with the selected delay without clipping the two later stress cases',()=>{
    for(const [delay,years,score] of [
      [0,[0,1.5,3],[43,33,5,62,62]],
      [1.5,[1.5,3,4.5],[20,44,17,42,39]],
      [4,[4,5.5,7],[0,36,45,9,10]]
    ] as const) {
      const g=run81ScenarioGrid({orbital_delay_years:delay})
      assert.deepEqual([g.clearSpaceX,g.contested,g.clearRival,g.capabilityWins,g.revenueWins],score)
      assert.equal(g.total,81)
      for(const year of years) {
        const cells=g.scenarios.filter(s=>s.axes.orbital_delay_years===year)
        assert.equal(cells.length,27)
        for(const gw of [55,85,130])assert.equal(cells.filter(s=>s.axes.earth_ceiling_2035_gw===gw).length,9)
      }
    }
  })

  it('matches all 81 shifted combinations in merged mode while retaining non-axis controls',()=>{
    const p={orbital_delay_years:4,earth_grid_growth_cap:15,orbital_cost_per_watt_usd:100,earth_allocation_rule:0,
      google_2026_gw:14,apollo_lease_treatment:1,
      research_edge_persistence:75,enterprise_wtp_share:28,quarterly_customer_churn:25,knowhow_diffusion_speed:30}
    const grid=run81ScenarioGrid(p,'merged')
    assert.equal(grid.scenarios.length,81)
    let i=0
    for(const orbital_delay_years of [4,5.5,7]) for(const google_2026_gw of [5,6.5,8])
      for(const earth_ceiling_2035_gw of [55,85,130]) for(const research_edge_persistence of [0,50,100]) {
        const axes={orbital_delay_years,google_2026_gw,earth_ceiling_2035_gw,research_edge_persistence}
        const {final,flipYear,gwShare}=runSimulation({...p,...axes},'merged')
        const sx=final.labs.spacex.capability
        const rival=Math.max(...labs.filter(id=>id!=='spacex').map(id=>final.labs[id].capability))
        const margin=(sx-rival)/Math.max(sx,rival)
        const verdict=Math.abs(margin)<=0.05?'contested':sx>rival?'clearSpaceX':'clearRival'
        assert.deepEqual(grid.scenarios[i++],{axes,margin,verdict,flipYear,gwShare,share:final.labs.spacex.share,
          capabilityLeader:final.capabilityLeader,revenueLeader:final.revenueLeader})
      }
    assert.equal(grid.capabilityWins,grid.scenarios.filter(s=>s.capabilityLeader==='spacex').length)
    assert.equal(grid.revenueWins,grid.scenarios.filter(s=>s.revenueLeader==='spacex').length)
  })

  it('keeps a five percent lead contested and compares SpaceX to the strongest of all three rivals',()=>{
    assert.deepEqual([-0.050001,-0.05,0,0.05,0.050001].map(classifyMargin),
      ['clearRival','contested','contested','contested','clearSpaceX'])
    const bear={...data.presets[2].overrides,rival_orbital_coalition_year:2037}
    const leaders=new Set<string>()
    for(const p of [{},{...bear,openai_2026_gw:10,chip_depreciation_years:6},
      {...bear,openai_2026_gw:2,anthropic_2026_gw:7,chip_depreciation_years:6}]) {
      const g=run81ScenarioGrid(p)
      const counts={clearRival:0,contested:0,clearSpaceX:0}
      for(const row of g.scenarios) {
        const {labs:v}=runSimulation({...p,...row.axes}).final
        const rival=Math.max(v.google.capability,v.anthropic.capability,v.openai.capability)
        const sx=v.spacex.capability
        const relativeLead=(sx-rival)/Math.max(sx,rival)
        near(row.margin,relativeLead)
        const key=Math.abs(relativeLead)<=0.05?'contested':sx>rival?'clearSpaceX':'clearRival'
        assert.equal(row.verdict,key)
        counts[key]++
        leaders.add(row.capabilityLeader)
      }
      assert.deepEqual({clearRival:g.clearRival,contested:g.contested,clearSpaceX:g.clearSpaceX},counts)
      assert.equal(g.clearRival+g.contested+g.clearSpaceX,81)
      assert.ok(g.capabilityWins>=g.clearSpaceX&&g.capabilityWins<=g.clearSpaceX+g.contested)
    }
    assert.deepEqual(leaders,new Set(labs))
  })

  it('isolates the exit and checks the same exit under the earlier bundled churn and leasing settings',()=>{
    const exit=data.presets.find(p=>p.id==='anthropic_walks_early')!.overrides
    assert.deepEqual(exit,{anthropic_exit_pct:100,anthropic_exit_quarter:2})
    const sx=(p:Partial<Parameters>)=>runSimulation(p).final.labs.spacex
    assert.ok(sx(exit).share<sx({}).share)
    for(const settings of [{},{spacex_lease_margin_threshold:35,quarterly_customer_churn:15}]) {
      const hold=sx({...settings,anthropic_exit_pct:0})
      const cancel=sx({...settings,...exit})
      if('quarterly_customer_churn' in settings) assert.ok(cancel.share>hold.share,'the bundled churn assumption changes the sign')
      else assert.ok(cancel.share<hold.share,'early cancellation reduces baseline share')
    }
  })

  it('ties both allocation rules and the merged preset to the versioned peak debt, grid, capacity and first-lead audit',()=>{
    const expected=[
      {index:0,rule:1,apollo:0,mode:'standalone',wins:[62,62],bins:[43,33,5],flip:2032,gw:86.33145459338539,share:0.43178096015539513,peak:686.6992938014042,date:'2035Q3'},
      {index:0,rule:0,apollo:0,mode:'standalone',wins:[43,35],bins:[26,35,20],flip:2033,gw:81.00432521591961,share:0.3984340553545832,peak:697.4637625039711,date:'2035Q3'},
      {index:0,rule:1,apollo:1,mode:'standalone',wins:[44,34],bins:[27,37,17],flip:2033,gw:80.91764135705264,share:0.39607590190305586,peak:720.639696062357,date:'2035Q3'},
      {index:0,rule:0,apollo:1,mode:'standalone',wins:[34,20],bins:[20,32,29],flip:2034,gw:77.21212496292497,share:0.37241448704769425,peak:745.9208804966847,date:'2035Q4'},
      {index:5,rule:1,apollo:0,mode:'merged',wins:[79,76],bins:[70,11,0],flip:2031,gw:90.66999568133866,share:0.4515211570480999,peak:449.7905076071405,date:'2035Q2'},
      {index:5,rule:0,apollo:0,mode:'merged',wins:[78,77],bins:[70,11,0],flip:2031,gw:91.49139030205963,share:0.4565694215447482,peak:451.2992091556381,date:'2035Q2'}
    ] as const
    for(const e of expected) {
      const x={...data.presets[e.index].overrides,earth_allocation_rule:e.rule,apollo_lease_treatment:e.apollo}
      const {final,quarters,flipYear}=runSimulation(x,e.mode)
      const peak=quarters.reduce((a,b)=>a.labs.spacex.debt>=b.labs.spacex.debt?a:b)
      const g=run81ScenarioGrid(x,e.mode)
      assert.deepEqual([g.capabilityWins,g.revenueWins],e.wins)
      assert.deepEqual([g.clearSpaceX,g.contested,g.clearRival],e.bins)
      assert.equal(flipYear,e.flip)
      assert.equal(peak.label,e.date)
      near(peak.labs.spacex.debt,e.peak)
      near(final.labs.spacex.earth+final.labs.spacex.orbital,e.gw)
      near(final.labs.spacex.share,e.share)
    }
  })

  it('reproduces v2.3.2 baseline leaders and reconciles ten years of cash, facility principal and revolver flows',()=>{
    const run=runSimulation()
    assert.equal(run.final.capabilityLeader,'spacex')
    const ending={spacex:279.1624979898315,google:2438.3619808332032,openai:569.5147421523365,anthropic:259.8527771942362}
    const issuance={spacex:426.9375,google:0,openai:23.757667768193972,anthropic:52.40484611048541}
    near(run.final.labs.spacex.cumulativeFCF,-497.85792234544544)
    near(run.final.labs.spacex.npv,-427.5567062615142)
    assert.ok(run.peakNetDebtToEbitda!==null)
    near(run.peakNetDebtToEbitda,2.5408293666204247)
    for(const id of labs) {
      const lab=run.final.labs[id]
      near(lab.cash,ending[id])
      near(lab.creditDrawn,id==='spacex'?311.52792033527663:0)
      near(lab.cumulativeEquity,issuance[id])
      near(lab.fundingGap,0)
      const principal=id==='spacex'?51.3:0
      near(lab.cash,run.initial[id].cash+lab.cumulativeFCF+lab.creditDrawn+lab.cumulativeEquity-principal)
      near(lab.debt,run.initial[id].debt+lab.creditDrawn)
      near(lab.cumulativeFCF,run.quarters.reduce((total,q)=>total+q.labs[id].fcf,0))
    }
  })
}
