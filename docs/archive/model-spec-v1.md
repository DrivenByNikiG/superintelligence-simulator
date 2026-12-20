# The Superintelligence Simulator (2027–2036) — Model Specification v1.0

**Prepared for:** Nikolay Georgiev (`@DrivenByNikiG`)  
**As of:** December 19, 2026  
**Companion Data File:** `inputs.json` (schema `1.0.0`)  
**Build Handoff:** `BUILD-BRIEF.md`

---

## 1. Purpose, Architecture & Calibration

### 1.1 Purpose
ARK Invest published 81 simulation runs on Dec 15, 2026 showing SpaceX winning the AI compute race in 80 of 81 scenarios, but never open-sourced its code or assumptions. This simulator is an **independent, open-source, auditable 40-quarter model** anchored to Q3/Q4 2026 SEC filings and public disclosures for all 5 players (**SpaceX `$SPCX`**, **Tesla `$TSLA`**, **Anthropic `$ANT`**, **Alphabet/Google `$GOOGL`**, and **OpenAI**), designed so both bulls and bears can stress-test every assumption live and reproduce identical numbers from a public GitHub repo.

### 1.2 Discrete Quarterly Time-Step Engine
- **Horizon:** 40 discrete quarters, indexed $q in {1, 2, dots, 40}$ from **`2027Q1`** ($q=1$) to **`2036Q4`** ($q=40$). Let $y(q) = 2027 + lfloor (q-1)/4 floor$ and elapsed years $t(q) = (q-1)/4 in [0, 9.75]$.
- **State Calibration Anchor ($q=0$, `2026Q4`):** Initial state vectors are calibrated to 2025–2026 SEC actuals and Dec 2026 guidance in `inputs.json`:
  - **SpaceX (`$SPCX`):** Q3'26 rev `$14.575B` (SI `$7.560B`, Connectivity `$5.248B`, Space `$1.767B`), `1.7 GW` Q3 nameplate $ightarrow$ `3.0 GW` YE 2026 guidance, Q4 CapEx `$35B–$40B`, `$89.855B` cash + marketable securities, `$38.844B` debt/leases, `$51.3B` 5-year Apollo Vera Rubin GPU lease at `8.28%`, Customer B (Anthropic) `34.5%` of Q3 rev (`~$5.03B`, ramping to `$3.1B/mo`), `$33/W` terrestrial build cost.
  - **Tesla (`$TSLA`):** Q3'26 rev `$28.046B`, Energy rev `$2.881B` (`33.1%` GM, `13.7 GWh` Q3 / `50.2 GWh` TTM storage), `$45.447B` cash & investments, `$9.523B` debt, `265 MW` Q3 SI training compute $ightarrow$ `400 MW` (`0.4 GW`) YE 2026 plan, `1.74M` active FSD subs, `10M+` unsupervised Robotaxi miles, `$8B` Giga Texas 2M sq ft semiconductor research & fab learning facility (`$40M` TX grant, first test chip ~June 2027, volume late 2028).
  - **Anthropic (`$ANT`):** Q3'26 rev `$17.0B`, Oct 31 run-rate `~$81B`, `70.6%` US / `29.4%` international, `85.5%` gross margin, `$232.351B` pro-forma post-IPO cash (plus `$12.2B` greenshoe), `$15B` revolver, `$63B` Broadcom financing + `$17B` NVIDIA financing in talks, `~$2.07T` market cap (Dec 18 close `$155.07`, joining Nasdaq 100 Dec 21), `2.6 GW` YE 2026 energized compute `[Assumption / Slider]` (incl. `~1.0 GW` leased from SpaceX.AI), Nov 30 6-week pretraining delay + Dec 18 next-Opus LLM pretraining block & 14-day wait test.
  - **Alphabet/Google (`$GOOGL`):** Q3'26 rev `$127.577B`, Cloud `$30.709B` (`36.2%` op margin, `$561B` backlog), FY26 CapEx guidance `$195B–$205B`, `$265.098B` cash & marketable securities, `$125.102B` LT debt, `1.0B` Gemini app users, `6.5 GW` YE 2026 energized AI compute `[Assumption / Slider]`.
  - **OpenAI (Private):** `~$50B` annualized rev (Nov 2026), `1.2B` weekly ChatGPT users, `>$130B` cash, `$45B` 2026 / `$40B` 2027 cash burn, `$1.25T` valuation, `10+ GW` Stargate *secured* (not energized), `3.8 GW` YE 2026 energized compute `[Assumption / Slider]`, Dec 2026 safety team restructuring back under Mark Chen & Codex oversight study (`51%` vs `33%` random).

### 1.3 Dual Entity Modes
Every simulation supports instant side-by-side comparison of:
1. **`standalone` (SpaceX Standalone):** 4 competing AI labs $mathcal{L} = {	ext{spacex}, 	ext{anthropic}, 	ext{google}, 	ext{openai}}$. Tesla remains external (SpaceX buys Megapacks at arm's length).
2. **`merged` (SpaceX + Tesla Merged):** At $q = 	ext{merger_close_quarter}$, Tesla's `0.4 GW` Cortex compute, `$45.447B` cash, `$9.523B` debt, Megapack/solar behind-the-meter grid bypass, Terafab silicon supply relief (post-`2028Q4`), and FSD/Optimus physical data moat merge into SpaceX — **offset by an honest 6-quarter (18-month) antitrust & governance/integration drag** (`merger_execution_drag_pct`). Side-by-side output reports: **Flip Year Delta**, **81-Grid Win Rate Delta**, **2036 Revenue & GW Share Delta**, and **Cumulative FCF Delta**.

### 1.4 Three Simulation Modes
1. **Live Single-Run Explorer:** Instant (<15ms) recomputation on any slider drag, returning all 40 quarterly series for every lab.
2. **81-Scenario Deterministic Grid ($3^4$ Factorial Sweep):** Benchmarks directly against ARK's 81 runs by crossing **Low / Base / High** values on the 4 core macro uncertainty axes while holding all other sliders at the user's current values:
   - `enterprise_wtp_share`: `[14, 22, 32]` (%)
   - `knowhow_diffusion_speed`: `[6, 12, 22]` (%/qtr)
   - `quarterly_customer_churn`: `[6, 12, 22]` (%/qtr)
   - `earth_grid_growth_cap`: `[24, 38, 55]` (%/yr)
3. **1,000-Run Seeded Monte Carlo:** Deterministic **Mulberry32** PRNG (default seed `20261219`, user-editable so any GitHub user reproduces bit-for-bit identical distributions). Draws **correlated normal/lognormal shocks** via Cholesky decomposition across 6 macro factors:
   - `orbital_delay_years` ($sigma = 0.75$ yr, clipped $[0, 4]$)
   - `earth_grid_growth_cap` ($sigma = 8%$ pts, correlation $ho = -0.35$ with `earth_political_backlash`)
   - `enterprise_wtp_share` ($sigma = 5%$ pts, correlation $ho = +0.40$ with `jevons_price_elasticity`)
   - `knowhow_diffusion_speed` ($sigma = 4%$ pts)
   - `anthropic_exit_pct` ($sigma = 25%$ pts, clipped $[0, 100]$)
   - `capital_market_freeze_quarter` (20% probability of a 4-quarter freeze drawn uniformly in $q in [3, 16]$; 80% no freeze)
   - Outputs: **P10 / P50 / P90 fan charts**, **SpaceX Capability Win %**, **SpaceX Revenue Win %**, and **Flip Year Histogram**.

---

## 2. Exact Mathematical Equations (5 Coupled Quarterly Loops)

**Strict Invariant:** Every single one of the **45 parameters** in `inputs.json` appears explicitly in at least one equation below (zero decorative/dead sliders). Every division uses $max(epsilon, cdot)$ with $epsilon = 10^{-6}$, and all shares/capacities are bounded to prevent `NaN`, `Infinity`, or negative physical GW.

### Initial State Vector ($q = 0$, `2026Q4`)
- Terrestrial GW: $G^{	ext{earth}}_{i,0} = {	ext{spacex}: 3.0, 	ext{google}: p_{	ext{google_2026_gw}}, 	ext{openai}: p_{	ext{openai_2026_gw}}, 	ext{anthropic}: p_{	ext{anthropic_2026_gw}}}$
- Orbital GW: $G^{	ext{orb}}_{i,0} = 0$ for all $i in mathcal{L}$
- Frontier Capability Index: $C_{i,0} = {	ext{spacex}: 1.00, 	ext{google}: 1.42, 	ext{openai}: 1.36, 	ext{anthropic}: 1.45}$
- Starting Algorithmic Efficiency Multiplier: $A_{i,0} = {	ext{spacex}: 0.72, 	ext{google}: 1.12, 	ext{openai}: 1.06, 	ext{anthropic}: 1.15}$
- Starting AI Revenue Share: $S_{i,0} = {	ext{spacex}: 0.12, 	ext{google}: 0.34, 	ext{openai}: 0.24, 	ext{anthropic}: 0.30}$ (sums to `1.00`)
- Starting Cash ($B): $K_{i,0} = {	ext{spacex}: 89.855, 	ext{google}: 265.098, 	ext{openai}: 130.0, 	ext{anthropic}: 232.351}$
- Starting Debt ($B): $D_{i,0} = {	ext{spacex}: 38.844, 	ext{google}: 125.102, 	ext{openai}: 15.0, 	ext{anthropic}: 15.0}$
- Terrestrial Build Cost ($B/GW = $/W): $c^{	ext{watt}}_i = {	ext{spacex}: 33.0, 	ext{google}: 48.0, 	ext{openai}: 55.0, 	ext{anthropic}: 54.0}$
- Captive Distribution Base Weight: $M^{	ext{dist}}_i = {	ext{spacex}: 0.50 (	ext{standalone}) 	ext{ or } 0.85 (	ext{merged}), 	ext{google}: 1.00, 	ext{openai}: 0.90, 	ext{anthropic}: 0.72}$

---

### Loop 1 — Compute, Power & Physics

**1.1 Merger Activation & 18-Month Integration Drag (Merged Mode only):**
At $q = p_{	ext{merger_close_quarter}}$, once only:
$$G^{	ext{earth}}_{	ext{spacex}} leftarrow G^{	ext{earth}}_{	ext{spacex}} + 0.40, qquad K_{	ext{spacex}} leftarrow K_{	ext{spacex}} + 45.447, qquad D_{	ext{spacex}} leftarrow D_{	ext{spacex}} + 9.523$$
During the 6-quarter integration window $q in [p_{	ext{merger_close_quarter}}, p_{	ext{merger_close_quarter}} + 5]$:
$$mu^{	ext{merge}}_q = 1 - rac{p_{	ext{merger_execution_drag_pct}}}{100} quad (	ext{else } 1.0)$$

**1.2 Depreciation, Obsolescence & Earth Grid Speed Limit:**
$$d^{	ext{chip}}_q = 1 - left(1 - rac{1}{p_{	ext{chip_depreciation_years}}}ight)^{0.25}, qquad d^{	ext{orb}}_q = 1 - left(1 - rac{p_{	ext{orbital_obsolescence_refresh_drag}}}{100}ight)^{0.25}$$
$$g^{	ext{grid}}_q = left[left(1 + rac{p_{	ext{earth_grid_growth_cap}}}{100}ight)^{0.25} - 1ight]left(1 - rac{p_{	ext{earth_political_backlash}}}{100}ight)$$

**1.3 Desired Terrestrial GW Additions & Credit-Freeze Affordability Cap:**
Let $mathbb{I}^{	ext{freeze}}_q = 1$ if $p_{	ext{capital_market_freeze_quarter}} > 0$ and $q in [p_{	ext{capital_market_freeze_quarter}}, p_{	ext{capital_market_freeze_quarter}} + 3]$, else $0$.
External quarterly financing capacity per lab ($B):
$$E_{i,q} = E^{	ext{base}}_i cdot left(1 - mathbb{I}^{	ext{freeze}}_q cdot rac{p_{	ext{capital_market_freeze_severity}}}{100}ight), quad E^{	ext{base}} = {	ext{google}: 50, 	ext{spacex}: 28, 	ext{anthropic}: 24, 	ext{openai}: 12}$$
Physical grid ceiling for lab $i$:
$$Delta G^{	ext{phys}}_{i,q} = G^{	ext{earth}}_{i,q-1} cdot g^{	ext{grid}}_q + mathbb{I}_{i=	ext{spacex}, q le 4}cdot maxBig(0, 2.5(1 - 0.4rac{p_{	ext{earth_political_backlash}}}{100}) - G^{	ext{earth}}_{i,q-1} g^{	ext{grid}}_qBig) + mathbb{I}_{i=	ext{spacex},	ext{merged}_q}cdot rac{p_{	ext{tesla_megapack_grid_bypass_gw}}}{4}mu^{	ext{merge}}_q$$
Affordable terrestrial additions:
$$Delta G^{	ext{des}}_{i,q} = maxleft(0, minleft(Delta G^{	ext{phys}}_{i,q}, rac{max(0, K_{i,q-1})cdot 0.30 + E_{i,q}}{c^{	ext{watt}}_i}ight)ight)$$

**1.4 SpaceX Orbital Compute Ramp & Rival Orbital Coalition:**
Orbital start quarter $q^{	ext{orb}} = 5 + 	ext{round}(4 cdot p_{	ext{orbital_delay_years}})$ ($q=5$ is `2028Q1`):
$$F^{	ext{yr}}_q = egin{cases} 0 & q < q^{	ext{orb}} \ minleft(p_{	ext{faa_launch_spectrum_cap}}, p_{	ext{starship_launches_2028}} cdot left(1 + rac{p_{	ext{starship_cadence_cagr}}}{100}ight)^{(q - q^{	ext{orb}})/4}ight) & q ge q^{	ext{orb}} end{cases}$$
$$Delta G^{	ext{orb,des}}_{	ext{spacex},q} = rac{(F^{	ext{yr}}_q / 4) cdot p_{	ext{orbital_mw_per_flight}}}{1000} cdot mu^{	ext{merge}}_q$$
Rival orbital coalition (Blue Origin / Amazon / Google), active when $y(q) ge p_{	ext{rival_orbital_coalition_year}}$:
$$Delta G^{	ext{orb,rival}}_q = rac{0.8 cdot (1.60)^{y(q) - p_{	ext{rival_orbital_coalition_year}} + ((q-1)mod 4)/4}}{4}$$
split $55%$ to Google and $45%$ to Anthropic.

**1.5 TSMC/HBM Foundry Choke Point vs. Tesla Terafab Silicon Relief:**
Global TSMC/HBM quarterly silicon capacity (GW-eq/qtr, scaling $12%$/yr):
$$Q^{	ext{tsmc}}_q = rac{p_{	ext{tsmc_hbm_foundry_cap_gw}}}{4} cdot (1.12)^{t(q)}$$
Tesla Terafab relief (active in Merged mode from `2028Q4`, $q ge 8$, ramping linearly over 8 quarters to full 2030 rate):
$$Q^{	ext{tera}}_q = mathbb{I}_{	ext{merged}_q, q ge 8} cdot rac{p_{	ext{tesla_terafab_relief_gw_2030}}}{4} cdot minleft(1, rac{q-7}{8}ight) cdot mu^{	ext{merge}}_q$$
Net TSMC demand $D^{	ext{tsmc}}_q = max(0, Delta G^{	ext{des}}_{	ext{spacex},q} + Delta G^{	ext{orb,des}}_{	ext{spacex},q} - Q^{	ext{tera}}_q) + sum_{j 
eq 	ext{spacex}} Delta G^{	ext{des}}_{j,q} + Delta G^{	ext{orb,rival}}_q$, giving rationing scalar $phi_q = min(1, Q^{	ext{tsmc}}_q / max(epsilon, D^{	ext{tsmc}}_q))$.
SpaceX effective silicon fulfillment scalar $phi^{	ext{spcx}}_q = min(1, phi_q + Q^{	ext{tera}}_q / max(0.1, Delta G^{	ext{des}}_{	ext{spacex},q} + Delta G^{	ext{orb,des}}_{	ext{spacex},q}))$.

**1.6 Physical GW State Updates (Conservation Law: $G ge 0.2$ Earth, $G ge 0$ Orbital):**
$$G^{	ext{earth}}_{i,q} = maxleft(0.2, G^{	ext{earth}}_{i,q-1}(1 - 0.5,d^{	ext{chip}}_q) + Delta G^{	ext{des}}_{i,q} cdot phi_{i,q}ight)$$
$$G^{	ext{orb}}_{i,q} = maxleft(0, G^{	ext{orb}}_{i,q-1}(1 - d^{	ext{orb}}_q) + Delta G^{	ext{orb,des}}_{i,q} cdot phi_{i,q}ight)$$

---

### Loop 2 — AI Scaling, Training vs. Reasoning, Safety Drag & Know-How

**2.1 SpaceX Compute-Leasing Optimizer & Anthropic 90-Day Cancellation Clause:**
$$G^{	ext{ant_lease}}_q = egin{cases} 1.0 & q < p_{	ext{anthropic_exit_quarter}} \ 1.0 cdot left(1 - rac{p_{	ext{anthropic_exit_pct}}}{100}ight) & q ge p_{	ext{anthropic_exit_quarter}} end{cases}$$
Market compute-lease gross margin compresses over the decade: $m^{	ext{lease}}_q = max(0.20, 0.62 - 0.025,t(q))$.
When $m^{	ext{lease}}_q > p_{	ext{spacex_lease_margin_threshold}}/100$, SpaceX dynamically leases additional excess terrestrial capacity:
$$s^{	ext{extra}}_q = egin{cases} min(0.28, 1.1,(m^{	ext{lease}}_q - p_{	ext{spacex_lease_margin_threshold}}/100)) & m^{	ext{lease}}_q > p_{	ext{spacex_lease_margin_threshold}}/100 \ 0.04 & 	ext{otherwise} end{cases}$$
$$G^{	ext{leased}}_q = minleft(0.45,G^{	ext{earth}}_{	ext{spacex},q}, G^{	ext{ant_lease}}_q + s^{	ext{extra}}_q G^{	ext{earth}}_{	ext{spacex},q}ight)$$
Conservation of leased GW: SpaceX's usable Earth GW decreases by $G^{	ext{leased}}_q$; Anthropic receives $G^{	ext{ant_lease}}_q + 0.4(G^{	ext{leased}}_q - G^{	ext{ant_lease}}_q)$; Google and OpenAI each receive $0.3(G^{	ext{leased}}_q - G^{	ext{ant_lease}}_q)$.

**2.2 Training vs. 24/7 Test-Time Agent Reasoning Split & Orbital Latency Penalty:**
$$	heta^{	ext{train}} = maxleft(0.25, 1 - 0.65rac{p_{	ext{agent_reasoning_compute_share}}}{100}ight)$$
$$G^{	ext{train}}_{i,q} = (G^{	ext{earth,net}}_{i,q} + G^{	ext{orb}}_{i,q}) cdot 	heta^{	ext{train}}$$
$$G^{	ext{inf}}_{i,q} = G^{	ext{earth,net}}_{i,q}(1 - 	heta^{	ext{train}}) + G^{	ext{orb}}_{i,q}(1 - 	heta^{	ext{train}})left(1 - rac{p_{	ext{orbital_latency_inference_penalty}}}{100}ight)$$

**2.3 Capability Scaling, Safety Cadence Drag, Know-How Diffusion, Recursive AI & Physical Data Moat:**
- Hardware perf/watt multiplier: $P_q = (1 + p_{	ext{hardware_perf_per_watt_cagr}}/100)^{t(q)}$
- Algorithmic efficiency with safety/oversight cadence drag: $A^{	ext{ind}}_q = left[1 + (p_{	ext{algorithmic_efficiency_cagr}} - 1)left(1 - rac{p_{	ext{safety_cadence_delay_pct}}}{100}ight)ight]^{t(q)}$
- Lab-specific convergence factor: $a_{i,q} = 1 - (1 - A_{i,0})e^{-0.22,t(q)}$
- Effective training FLOPs proxy: $F^{	ext{eff}}_{i,q} = G^{	ext{train}}_{i,q} cdot P_q cdot A^{	ext{ind}}_q cdot a_{i,q}$
- Recursive self-improvement multiplier: $R_{i,q} = 1 + 0.12 rac{p_{	ext{recursive_self_improvement}}}{100}ln(1 + C_{i,q-1})$
- Real-world physical data moat (Merged mode, FSD + Optimus): $Phi_{i,q} = 1 + 0.18 rac{p_{	ext{physical_data_moat_weight}}}{100}$ if $i=	ext{spacex}$ and merged, else $1.0$.
- Target capability & know-how diffusion from frontier leader $C^{max}_{q-1} = max_j C_{j,q-1}$:
$$C^{	ext{target}}_{i,q} = (F^{	ext{eff}}_{i,q})^{p_{	ext{training_compute_elasticity}}} cdot R_{i,q} cdot Phi_{i,q}$$
$$C^{	ext{diff}}_{i,q} = C_{i,q-1} + (C^{max}_{q-1} - C_{i,q-1})rac{p_{	ext{knowhow_diffusion_speed}}}{100}$$
$$C_{i,q} = 0.72,C^{	ext{diff}}_{i,q} + 0.28,max(C_{i,q-1}, C^{	ext{target}}_{i,q})$$

---

### Loop 3 — Market Demand, Barbell Routing, Adoption Lag & Pricing

**3.1 US vs. International Adoption S-Curves & Jevons Paradox:**
Let US adoption $U_q = left(1 + e^{-0.42(t(q) - 4.4)}ight)^{-1}$ and lagged international adoption $I_q = left(1 + e^{-0.42(t(q) - 4.4 - p_{	ext{us_global_adoption_lag_qtrs}}/4)}ight)^{-1}$. Blended global adoption (anchored to 45% US / 55% RoW weight):
$$sigma_q = 0.45,U_q + 0.55,I_q$$
Unit inference price index $p^{	ext{tok}}_q = max(0.01, (1 - p_{	ext{inference_cost_drop_rate}}/100)^{t(q)})$. Jevons demand multiplier:
$$J_q = 	ext{clip}left((1 / p^{	ext{tok}}_q)^{p_{	ext{jevons_price_elasticity}} - 1}, 0.35, 2.50ight)$$

**3.2 Total Addressable Quarterly AI Spend ($B):**
- Enterprise knowledge-work AI spend: $	ext{TAM}^{	ext{ent}}_q = rac{1000}{4} cdot p_{	ext{global_knowledge_wage_pool_t}} cdot sigma_q cdot rac{p_{	ext{enterprise_wtp_share}}}{100} cdot J_q$
- Consumer AI monetization spend (anchored at $25B/qtr in 2026Q4): $	ext{TAM}^{	ext{cons}}_q = 25 cdot left(1 + rac{p_{	ext{consumer_ai_take_rate}}}{100}ight)^{t(q)}$
- Robotics & autonomy cloud compute TAM: $	ext{TAM}^{	ext{rob}}_q = rac{1000}{4} cdot p_{	ext{robotics_cloud_compute_t_2036}} cdot sigma_q^{1.4}$
- Open-source / Chinese model pricing & margin compression on total revenue pool:
$$	ext{TAM}_q = maxleft(60, (	ext{TAM}^{	ext{ent}}_q + 	ext{TAM}^{	ext{cons}}_q + 	ext{TAM}^{	ext{rob}}_q)left(1 - 0.25rac{p_{	ext{opensource_chinese_margin_crush}}}{100}ight)ight)$$

**3.3 Barbell Market Multi-Model Routing & Sovereign AI Share Ceiling:**
Let $w^{	ext{front}} = p_{	ext{barbell_frontier_premium_share}}/100$ and $w^{	ext{comm}} = 1 - w^{	ext{front}}$.
- Frontier tier allocates by softmax over relative capability: $s^{	ext{front}}_{i,q} = rac{exp(4.0,C_{i,q}/C^{max}_q)}{sum_j exp(4.0,C_{j,q}/C^{max}_q)}$.
- Commodity tier (80% volume, cheapest/fastest serving) allocates by effective inference GW: $s^{	ext{comm}}_{i,q} = rac{G^{	ext{inf}}_{i,q}}{sum_j G^{	ext{inf}}_{j,q}}$.
- Sovereign AI & data-residency ceiling caps any single lab before renormalization:
$$	ilde{S}_{i,q} = minleft(rac{p_{	ext{sovereign_ai_share_ceiling}}}{100}, w^{	ext{front}} s^{	ext{front}}_{i,q} + w^{	ext{comm}} s^{	ext{comm}}_{i,q}ight), qquad S^{	ext{target}}_{i,q} = rac{	ilde{S}_{i,q}}{sum_j 	ilde{S}_{j,q}}$$

---

### Loop 4 — Competition, Captive Distribution & Contracts

**4.1 Captive Distribution Moat & Quarterly Switching:**
$$k^{	ext{eff}}_i = rac{p_{	ext{quarterly_customer_churn}}}{100} cdot left(1 - rac{p_{	ext{captive_distribution_moat}}}{100} cdot M^{	ext{dist}}_iight)$$
$$hat{S}_{i,q} = S_{i,q-1} + (S^{	ext{target}}_{i,q} - S_{i,q-1})cdot k^{	ext{eff}}_i, qquad S_{i,q} = rac{hat{S}_{i,q}}{sum_j hat{S}_{j,q}}$$
**Conservation Law:** $sum_{i in mathcal{L}} S_{i,q} = 1.0000$ in every quarter $q$.

---

### Loop 5 — Finance, Cash Flow, Burn, WACC & Enterprise Value

- SpaceX quarterly compute-lease revenue: $R^{	ext{lease}}_q = G^{	ext{leased}}_q cdot 9.3$ ($B; calibrated to Anthropic's $3.1B/mo = $9.3B/qtr per 1.0 GW contract).
- Lab quarterly total revenue: $R_{i,q} = 	ext{TAM}_q cdot S_{i,q} + R^{	ext{nonAI}}_{i,q} + mathbb{I}_{i=	ext{spacex}} R^{	ext{lease}}_q$, where $R^{	ext{nonAI}} = {	ext{google}: 95, 	ext{spacex}: 7 (	ext{standalone}) 	ext{ or } 35 (	ext{merged}), 	ext{openai}: 0, 	ext{anthropic}: 0}$.
- Gross margin (compressed by open-source/Chinese crush): $m_{i,q} = m^{	ext{base}}_i left(1 - 0.20 rac{p_{	ext{opensource_chinese_margin_crush}}}{100}ight)$, where $m^{	ext{base}} = {	ext{anthropic}: 0.80, 	ext{spacex}: 0.68, 	ext{google}: 0.65, 	ext{openai}: 0.58}$.
- Operating expenses, lease costs & CapEx:
  $$	ext{OpEx}_{i,q} = 0.22,(	ext{TAM}_q S_{i,q}) + O^{	ext{fixed}}_i, qquad 	ext{CapEx}_{i,q} = 0.70,c^{	ext{watt}}_i (Delta G^{	ext{des}}_{i,q}phi_{i,q} + Delta G^{	ext{orb,des}}_{i,q}phi_{i,q})$$
  $$	ext{FCF}_{i,q} = R_{i,q} m_{i,q} - 	ext{OpEx}_{i,q} - mathbb{I}_{i=	ext{anthropic}}(G^{	ext{ant_lease}}_q cdot 9.3) - 	ext{CapEx}_{i,q}$$
- Cash balance update (with distress floor at $-$20	ext{B}$ triggering forced CapEx halt): $K_{i,q} = max(-20, K_{i,q-1} + 	ext{FCF}_{i,q})$.
- Risk-adjusted WACC & 10-Year Discounted Cash Flow (NPV):
  $$r_i = rac{p_{	ext{lab_wacc_base}}}{100} + delta^{	ext{lev}}_i, qquad 	ext{NPV}_i = sum_{q=1}^{40} rac{	ext{FCF}_{i,q}}{(1 + r_i)^{q/4}}$$
  where $delta^{	ext{lev}} = {	ext{google}: -0.01, 	ext{spacex}: +0.005, 	ext{anthropic}: +0.01, 	ext{openai}: +0.025}$.

---

## 3. Complete Parameter Table (45 Total: 5 Basic + 40 Advanced)

### Tier 1 — 5 Basic Front-Facing Sliders (Always Visible)
| # | Parameter ID | Bucket | Unit | Min | Default | Max | Step | Tag |
|---|---|---|---|---:|---:|---:|---:|---|
| 1 | `orbital_delay_years` | Compute, Power & Physics | years | 0 | 0 | 4 | 0.5 | [Assumption / Slider] |
| 2 | `earth_grid_growth_cap` | Compute, Power & Physics | %/yr | 15 | 38 | 75 | 1 | [Assumption / Slider] |
| 3 | `recursive_self_improvement` | AI Scaling & Know-How | % | 0 | 0 | 100 | 5 | [Assumption / Slider] |
| 4 | `enterprise_wtp_share` | Market Demand & Pricing | % of value | 5 | 22 | 45 | 1 | [Assumption / Slider] |
| 5 | `anthropic_exit_pct` | Competition & Contracts | % canceled | 0 | 50 | 100 | 5 | [Assumption / Slider] |

### Tier 2 — 40 Advanced Parameters (Collapsible 5-Bucket Analyst Drawer)
- **Bucket 1 — Compute, Power & Physics (14 advanced):** `earth_political_backlash` (0/20/65%), `starship_launches_2028` (20/120/500), `starship_cadence_cagr` (20/65/130%), `faa_launch_spectrum_cap` (100/2500/10000), `orbital_mw_per_flight` (0.5/4.0/15.0 MW), `orbital_latency_inference_penalty` (0/25/75%), `orbital_obsolescence_refresh_drag` (5/18/45%/yr), `tsmc_hbm_foundry_cap_gw` (15/85/300 GW/yr), `tesla_terafab_relief_gw_2030` (0/25/100 GW/yr), `tesla_megapack_grid_bypass_gw` (0/6/25 GW/yr), `hardware_perf_per_watt_cagr` (15/35/65%/yr), `google_2026_gw` (2.0/6.5/14.0 GW), `openai_2026_gw` (1.5/3.8/10.0 GW), `anthropic_2026_gw` (1.0/2.6/7.0 GW).
- **Bucket 2 — AI Scaling, Training vs. Reasoning & Know-How (7 advanced):** `training_compute_elasticity` (0.15/0.32/0.55), `agent_reasoning_compute_share` (15/45/80%), `algorithmic_efficiency_cagr` (1.5/3.0/6.0x), `knowhow_diffusion_speed` (2/12/35%/qtr), `inference_cost_drop_rate` (25/55/80%/yr), `physical_data_moat_weight` (0/25/60%), `safety_cadence_delay_pct` (0/8/35%).
- **Bucket 3 — Market Demand, Barbell Routing & Pricing (8 advanced):** `global_knowledge_wage_pool_t` ($35T/$60T/$95T), `jevons_price_elasticity` (0.5/1.25/2.2), `opensource_chinese_margin_crush` (0/30/75%), `barbell_frontier_premium_share` (15/45/80%), `consumer_ai_take_rate` (5/18/40%/yr), `robotics_cloud_compute_t_2036` ($0.5T/$4.0T/$15.0T), `sovereign_ai_share_ceiling` (40/75/95%), `us_global_adoption_lag_qtrs` (0/4/12 qtrs).
- **Bucket 4 — Competition, Captive Distribution & Contracts (5 advanced):** `anthropic_exit_quarter` (2/4/16), `quarterly_customer_churn` (2/12/35%/qtr), `captive_distribution_moat` (0/35/75%), `rival_orbital_coalition_year` (2029/2032/2037), `spacex_lease_margin_threshold` (20/45/75%).
- **Bucket 5 — Finance, Cash Flow, Burn & Merger Drag (6 advanced):** `chip_depreciation_years` (2.5/4.0/6.0 yrs), `capital_market_freeze_quarter` (0/0/24), `capital_market_freeze_severity` (0/60/95%), `merger_close_quarter` (2/4/12), `merger_execution_drag_pct` (0/15/40%), `lab_wacc_base` (6/10/18%/yr).

*(Exact descriptions, steps, and tags for all 45 parameters live in `inputs.json`.)*

---

## 4. The 6 One-Click Presets & Verified Benchmark Outcomes

| Preset | Entity Mode | Key Overrides | Single-Run Winner (2036) | SpaceX Flip Year | 81-Grid SpaceX Wins (Cap / Rev) |
|---|---|---|---|---|---|
| **1. 2026 Neutral Baseline** | Standalone | All defaults | **SpaceX** (42.8% rev, 50.0% GW) | **2031** | **81/81** Cap · **80/81** Rev |
| **2. ARK Benchmark** | Standalone | 0% recursive, 32% grid cap, 160 flights, 6 MW/flt, no rival orbital | **SpaceX** (63.9% rev, 83.7% GW) | **2030** | **81/81** Cap · **81/81** Rev |
| **3. Try to Break SpaceX (Honest Bear)** | Standalone | 2.5-yr orbital delay, 300 FAA cap, 1.5 MW/flt, 35% refresh drag, 100% Anthropic 2027Q2 exit, 58% Earth grid, 2030 rival orbital | **Google** (SpaceX drops to 28.4% rev, 30.8% GW) | **Never** | **0/81** Cap · **0/81** Rev |
| **4. Anthropic Walks Early** | Standalone | 100% exit in 2027Q2, 35% lease hurdle, 15% churn | **SpaceX** (43.5% rev, 50.0% GW; tighter 2027–28 cash) | **2031** | **81/81** Cap · **75/81** Rev |
| **5. Orbital Delayed 2 Yrs + FAA Cap** | Standalone | 2.0-yr delay, 400/yr FAA cap, 25% refresh drag, 2031 rival orbital | **Google** (SpaceX drops to 32.8% rev, 33.7% GW) | 2032 (lost by 2036) | **0/81** Cap · **25/81** Rev |
| **6. SpaceX + Tesla Merged** | Merged | Close 2027Q4, 15% 18-mo drag, +8 GW/yr Megapack, +30 GW/yr Terafab, 30% physical moat | **SpaceX+Tesla** (64.4% rev, 76.5% GW) | **2028** (-3 yrs vs baseline!) | **81/81** Cap · **81/81** Rev |

**Why Preset 3 ("Try to Break SpaceX") Matters:** Under realistic bear assumptions (orbital slip + FAA cap + high chip refresh drag + unconstrained Earth grid + Anthropic 100% exit), **SpaceX loses 81 of 81 runs on both capability and revenue** to Google. This proves mathematically that the simulator is an honest, unrigged analytical tool — not a SpaceX marketing widget.

---

## 5. UI / UX & Verification Requirements

### 5.1 Luxury Editorial Light Theme (`@DrivenByNikiG` Brand Standard)
- **Palette:** Warm gallery ivory canvas (`#F6F4EF`), elevated pure-ivory cards (`#FFFFFF` with `1px solid #E5E0D5`), dark obsidian-charcoal text (`#111318`), muted slate labels (`#525866`), champagne-gold accent (`#B4842B`) for SpaceX/hero callouts, distinct muted editorial series colors for Google (`#2563EB`), Anthropic (`#C26D3A`), and OpenAI (`#0D9488`).
- **Source Badges:** Every starting baseline table cell and parameter tooltip displays a crisp pill badge: `SEC Filing` (emerald-slate), `Reported` (amber-slate), or `Assumption` (neutral stone).
- **Layout:**
  - Top bar: Title, **Entity Mode Toggle** (`SpaceX Standalone` | `SpaceX + Tesla Merged` | `Side-by-Side Delta`), **6 One-Click Preset Pills**, and **Shareable URL + Download PNG Card** buttons.
  - Above the fold: **5 Basic Sliders** on the left + **Hero Scoreboard** (`X / 81` Win Rate, Capability Flip Year, 2036 Revenue & GW Share, Merged vs. Standalone Delta) + **Primary 2027–2036 Interactive Charts** (Revenue Share %, Energized GW Earth vs. Orbital, Capability Index, Cumulative FCF).
  - Below the fold: Collapsible **Advanced Parameters Drawer** (5 clean tabs matching the 5 buckets), **1,000-Run Monte Carlo P10/P50/P90 Fan View**, and **Verified 2026 SEC Baseline Audit Table**.
- **URL State Encoding & PNG Card Export:** Encode all non-default slider values + entity mode + preset into URL query parameters so any X user can share a custom scenario link; render a clean 1200×675 PNG summary card with `@DrivenByNikiG` watermark and scenario stats for one-click posting on X.

### 5.2 Automated Verification Suite (Mandatory Vitest Tests)
1. **2026 Calibration Test:** Verifies $q=0$ state matches `inputs.json` SEC/Reported baselines exactly.
2. **Conservation & Bounds Test:** Across all 6 presets, all 81 grid runs, and all 1,000 Monte Carlo runs: zero `NaN`, zero `Infinity`, $sum_i S_{i,q} = 1.0 pm 10^{-6}$ for every $q in [1,40]$, and $G^{	ext{earth}}_{i,q} ge 0.2$, $G^{	ext{orb}}_{i,q} ge 0$.
3. **Zero-Dead-Slider Sensitivity Test:** Perturbing each of the 45 parameters individually from `min` to `max` (under Merged mode for merger parameters, with freeze active for freeze severity) MUST produce a non-zero change in at least one output metric.
4. **Honest Bear Flip Test:** Under Preset 3 (`honest_bear_spacex`), SpaceX loses $>60%$ of the 81-scenario grid (both capability and revenue).
5. **Determinism Test:** Running the 1,000-run Monte Carlo twice with seed `20261219` produces bit-for-bit identical summary statistics.
