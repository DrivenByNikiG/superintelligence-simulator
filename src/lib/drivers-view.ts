import { sliderReadout } from './units'
import { topDrivers } from './analysis'
import type { Parameters, Mode } from '../engine/types'

// Short chart labels keep all eight rows visible. Each popup uses the input's full label.
const driverCaptions: Record<keyof Parameters, string> = {
  apollo_lease_treatment:'Apollo lease treatment',
  net_debt_ebitda_limit:'Net debt / EBITDA',
  equity_pct:'Equity issuance limit',
  earth_ceiling_2035_gw:'2035 Earth ceiling',
  earth_allocation_rule:'Earth allocation rule',
  orbital_cost_per_watt_usd:'Orbital cost per watt',
  research_edge_persistence:'Research edge persistence',
  orbital_delay_years:'Orbital compute delay',
  earth_grid_growth_cap:'Earth grid growth',
  earth_political_backlash:'Power & water backlash',
  starship_launches_2028:'First-year Starship flights',
  starship_cadence_cagr:'Starship launch growth',
  faa_launch_spectrum_cap:'Launch ceiling',
  orbital_mw_per_flight:'Orbital MW per flight',
  orbital_latency_inference_penalty:'Orbital latency penalty',
  orbital_obsolescence_refresh_drag:'Orbital chip refresh',
  tsmc_hbm_foundry_cap_gw:'TSMC & HBM supply',
  tesla_terafab_relief_gw_2030:'Tesla Terafab supply',
  tesla_megapack_grid_bypass_gw:'Megapack grid share',
  hardware_perf_per_watt_cagr:'Chip efficiency gains',
  google_2026_gw:'Google starting GW',
  openai_2026_gw:'OpenAI starting GW',
  anthropic_2026_gw:'Anthropic own GW',
  recursive_self_improvement:'AI self-improvement',
  training_compute_elasticity:'Training elasticity',
  agent_reasoning_compute_share:'Agent reasoning share',
  algorithmic_efficiency_cagr:'Algorithmic efficiency',
  knowhow_diffusion_speed:'Knowledge diffusion',
  inference_cost_drop_rate:'Inference cost decline',
  physical_data_moat_weight:'Physical data advantage',
  safety_cadence_delay_pct:'Safety review delays',
  enterprise_wtp_share:'Willingness to pay',
  global_knowledge_wage_pool_t:'Global wage ceiling',
  jevons_price_elasticity:'Price elasticity',
  opensource_chinese_margin_crush:'Margin compression',
  barbell_frontier_premium_share:'Frontier revenue share',
  consumer_ai_take_rate:'Consumer AI take rate',
  robotics_cloud_compute_t_2036:'Robotics cloud demand',
  sovereign_ai_share_ceiling:'Sovereign share ceiling',
  us_global_adoption_lag_qtrs:'Global adoption lag',
  anthropic_exit_pct:'Anthropic lease exit',
  anthropic_exit_quarter:'Anthropic exit timing',
  quarterly_customer_churn:'Customer churn',
  captive_distribution_moat:'Distribution advantage',
  rival_orbital_coalition_year:'Rival orbital entry',
  spacex_lease_margin_threshold:'Lease margin hurdle',
  chip_depreciation_years:'Chip lifespan',
  capital_market_freeze_quarter:'Credit freeze timing',
  capital_market_freeze_severity:'Credit freeze severity',
  merger_close_quarter:'Merger close',
  merger_execution_drag_pct:'Integration drag',
  lab_wacc_base:'Cost of capital',
}

export function renderTopDrivers(container:HTMLElement,values:Parameters,mode:Mode):void {
  const {baseline,drivers}=topDrivers(values,mode)
  const name=mode==='merged'?'SpaceX + Tesla':'SpaceX'
  const bound=Math.max(1e-9,...drivers.flatMap(d=>[Math.abs(d.lowPP),Math.abs(d.highPP)]))
  const position=(pp:number)=>50+pp/bound*50
  const percent=(ratio:number)=>(100*ratio).toFixed(2)+'%'
  const escape=(str:string)=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const tone=(pp:number)=>pp>0?'up':pp<0?'down':'base'
  function points(n:number,signed=true) {
    const abs=Math.abs(n)
    const sign=!signed||!n?'':n<0?'−':'+'
    return sign+(abs>0&&abs<0.005?'&lt;0.01':abs.toFixed(2))
  }
  function parameter(n:number,unit:string) {
    if(unit==='plan')return escape(sliderReadout(n,unit,true))
    if(unit==='rule'||unit==='x')return escape(sliderReadout(n,unit))
    if(unit.startsWith('qtr')) return n===0?'0 (none)':n+' · '+(2027+Math.floor((n-1)/4))+' Q'+((n-1)%4+1)
    if(unit.startsWith('year (')) return n===2037?'2037 (none)':String(n)
    if(unit.startsWith('%')) return n+unit.split(' ')[0]
    if(unit==='$T') return '$'+n+'T'
    if(unit==='$/W') return '$'+n+'/W'
    if(unit==='x/yr') return n+'×/yr'
    if(unit==='years') return n+(n===1?' yr':' yrs')
    if(unit==='quarters') return n+(n===1?' qtr':' qtrs')
    if(unit==='elasticity'||unit==='exponent') return String(n)
    return n+' '+escape(unit)
  }
  const rows=drivers.map((d,i)=>{
    // The minimum input can be the bullish case. Draw only the observed interval
    // if both endpoint outcomes are above or both below the current scenario.
    const left=Math.min(d.lowPP,d.highPP),right=Math.max(d.lowPP,d.highPP)
    const start=position(left),end=position(right)
    const split=Math.max(start,Math.min(50,end))
    const segment=(x:number,y:number,side:string)=>y>x?
      '<span class="drivers-bar drivers-'+side+'" style="left:'+x+'%;width:'+(y-x)+'%"></span>':''
    const label=(pp:number,x:number,side:string)=>
      '<span class="drivers-edge drivers-'+tone(pp)+' drivers-'+side+'" style="left:'+x+'%">'+points(pp)+'</span>'
    const detail=(key:string,n:number,share:number,pp:number)=>
      '<span class="drivers-detail"><span>'+key+'</span><b>'+parameter(n,d.unit)+'</b><span>'+percent(share)+'</span>'+
      '<span class="drivers-'+tone(pp)+'">'+(pp===0?'0.00':points(pp))+' pp</span></span>'
    const tipId='drivers-info-'+d.id
    return '<div class="drivers-row" data-driver="'+d.id+'">'+
      '<button class="drivers-trigger" type="button" aria-describedby="'+tipId+'">'+
      '<span class="drivers-name"><span>'+String(i+1).padStart(2,'0')+'</span>'+escape(driverCaptions[d.id]??d.label)+'</span>'+
      '<span class="drivers-track">'+segment(start,split,'down')+segment(split,end,'up')+
      label(left,start,'left')+label(right,end,'right')+'</span>'+
      '<span class="drivers-swing">'+points(d.swingPP,false)+' pp</span></button>'+
      '<div id="'+tipId+'" class="drivers-tip" role="tooltip">'+
      '<strong>'+escape(d.label)+'</strong>'+
      '<span class="drivers-detail drivers-key"><span></span><span>Input</span><span>Share</span><span>Change</span></span>'+
      detail('Min',d.min,d.lowShare,d.lowPP)+detail('Now',values[d.id],baseline,0)+detail('Max',d.max,d.highShare,d.highPP)+
      '</div></div>'
  }).join('')

  container.innerHTML='<section class="drivers-view" aria-label="Top eight revenue share drivers">'+
    '<div class="drivers-head"><h2>What moves the needle most?</h2><span>2036 '+name+' AI revenue share <b>'+percent(baseline)+'</b></span></div>'+
    '<div class="drivers-header"><span>Top 8 of '+Object.keys(driverCaptions).length+'</span><span class="drivers-axis"><span>Downside</span><b>0 pp</b><span>Upside</span></span><span>Swing</span></div>'+
    rows+'<p class="drivers-note">Each bar spans the two endpoint results, in percentage points from the current share. Select a row to inspect its inputs.</p></section>'

  const view=container.querySelector<HTMLElement>('.drivers-view')!
  // Explicit focus covers touch browsers that do not focus buttons on tap.
  view.onclick=event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('.drivers-trigger')
    if(button){
      button.removeAttribute('data-dismissed')
      button.focus({preventScroll:true})
    }
  }
  view.onkeydown=event=>{
    const button=(event.target as Element).closest('.drivers-trigger')
    if(event.key==='Escape') button?.setAttribute('data-dismissed','')
    if(event.key==='Tab') button?.removeAttribute('data-dismissed')
  }
  view.onpointerover=event=>{
    const button=(event.target as Element).closest('.drivers-trigger')
    if(button && !button.contains(event.relatedTarget as Node|null)) button.removeAttribute('data-dismissed')
  }
}
