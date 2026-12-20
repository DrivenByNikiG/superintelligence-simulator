# The Superintelligence Simulator · v9.2.1 · Engine v2.3.2

The engine runs 40 quarters from 2027 Q1 through 2036 Q4. [data/inputs.json](data/inputs.json) holds the 52 controls, six presets, source records and fixed v2.3.2 calibrations. [simulator.ts](src/engine/simulator.ts) implements the five loops below. The [v1 specification](docs/archive/model-spec-v1.md) and the [original build brief](BUILD-BRIEF.md) describe an earlier model.

All results are conditional scenarios. Source tags and historical figures come from the supplied dataset. Year-end estimates, opening revenue allocations, spending plans, unit economics and the terms of later financing are model assumptions. The ARK comparison, including the 80/81 result, never enters an equation.

## Time and units

Quarter index `q` runs from 1 to 40. Elapsed years `t=(q−1)/4` run from 0 to 9.75. Dollar amounts are USD billions and flows are quarterly unless marked annual. Power is in GW. A capital cost of $1/W equals $1B/GW. A $1T annual flow equals $250B per quarter. In formulas below, convert percentage controls to fractions. Live sliders use the units shown in the interface.

## Opening audit · 2026 finances and year-end operating estimates

| Lab | Earth GW¹ | Cash | Debt and leases | AI share² | Capability | Research efficiency | Earth $/W | Base quarterly line | Distribution weight | WACC adjustment |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| SpaceX | 3.0 | 89.855 | 38.844 | 6.0% | 1.00 | 0.72 | 33 | 28 | 0.50 | +0.5 pp |
| Google | 6.5 | 265.098 | 126.118 | 36.6% | 1.42 | 1.12 | 48 | 50 | 1.00 | −1 pp |
| OpenAI | 3.8 | 100 | 0 | 22.8% | 1.36 | 1.06 | 55 | 12 | 0.90 | +2.5 pp |
| Anthropic | 1.6 | 232.351 | 6.2 | 34.6% | 1.45 | 1.15 | 54 | 24 | 0.72 | +1 pp |

¹ Capacity excludes inter-lab transfers. Anthropic's starting available total of 2.6 GW includes 1 GW from SpaceX. Google, OpenAI and Anthropic have adjustable starting Earth capacity. No lab has orbital capacity, cumulative FCF, incremental credit, a funding gap or discounted cash flows at opening.

² Opening shares allocate customer sales only. They are estimates chosen to bring the first quarter after customer switching into the supplied ranges. Lease revenue is an intercompany transfer. Google’s and Tesla’s other businesses and SpaceX Starlink and Launch are excluded from the AI market.

September 30, 2026 is the cash and debt reference date. SpaceX cash and securities total $51.294B + $38.561B = $89.855B. Alphabet debt includes the $1.016B current portion. OpenAI uses a lower-bound cash proxy of $100B and an assumed $0 of funded debt because its detailed balance sheet was unavailable. Google’s 6.5 GW opening estimate is **Assumed / modeled**. Google does not disclose this figure in GW.

Anthropic is the one cash adjustment. The [November prospectus](https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm) shows $131.845B of historical liquidity and $232.351B pro forma as adjusted. The latter includes the IPO and concurrent private placement and excludes the additional shares under the underwriters’ option. The engine uses this opening proxy with $6.2B of Q3 debt. It records no second inflow for the [November closing](https://www.sec.gov/Archives/edgar/data/2130357/000162828026075973/ant-20261119.htm). Opening proceeds are outside simulated equity issuance.

Quarterly operations use installed capacity at the opening of the quarter, including any Tesla assets transferred at close. Current sales, interest and tax determine how much cash can fund deliveries. Delivered GW appear in closing balances and earn revenue starting next quarter. This timing avoids using an order to finance itself.

## 1. Fund and deliver compute

In merged mode the closing quarter adds Tesla’s 0.4 GW, $45.447B cash and $9.523B debt once, before sizing budgets and accruing interest. Integration efficiency is one minus the selected execution drag for six quarters beginning at close and one otherwise. In standalone mode Tesla stays external. There is no change before the close.

### First-year visibility

Use the same 2027 rule for every lab. Quarterly planned additions equal one fourth of the smaller of annual power visibility and the annual equipment spending limit divided by Earth $/W. This is the entire 2027 Earth order, before financing and foundry limits.

| Lab | Annual visibility | Annual spending limit | Basis for spending limit |
|---|---:|---:|---|
| SpaceX · on top (default) | 10 GW | $201.3B | $150B cash plus $51.3B Apollo equipment |
| SpaceX · inside | 10 GW | $150B | $98.7B cash plus $51.3B Apollo equipment |
| Google | 4 GW | $200B | Supplied FY26 guidance midpoint |
| OpenAI | 2.5 GW | $40B | Projected burn used as a spending proxy |
| Anthropic | 2 GW | $108B | 2 GW at $54/W |

The **Apollo $51.3B Lease Treatment** toggle sets `apollo_lease_treatment` to 0 for on top or 1 for inside. Only the construction limit and the corresponding guided request change. At $33/W, the default buys up to 6.10 GW and the inside case buys 4.55 GW. With 3 GW at opening, the two year-end standalone plans reach 9.10 GW and 7.55 GW. The guided 10 GW increase to 13 GW would require $330B, leaving $128.7B and $180B unfunded, respectively.

Both settings recognize the $51.3B Apollo liability and equipment right together in 2027 Q1. One quarter of the facility becomes available each quarter during 2027. Unused credit carries into 2028 and offsets purchased terrestrial equipment only. The facility generates no cash. Both settings carry the same principal and interest schedule.

The plans are estimates. Power visibility is a ceiling. For example, funding all 2.5 GW at OpenAI would require $137.5B of CapEx. The proxy permits at most 0.7273 GW of new construction in 2027. The model then calculates actual burn using the same profit and FCF equations as for the other labs.

### Quarterly orders, funding and silicon

Quarterly operations, leasing and the EBITDA calculation use opening equipment. End-of-quarter deliveries enter service in the following quarter. The engine records leased power on that same opening basis to avoid subtracting leases from a fleet that has already retired the leased chips.

SpaceX orbital launch starts at quarter `5 + round(4 × delayYears)`. Annual flights start at the selected year-one cadence and compound at the selected growth rate for elapsed fractional years since start, subject to the assumed launch ceiling. Quarterly planned GW equal flights per year times usable MW per flight times integration efficiency divided by 4,000. From the chosen rival entry year, Google and Anthropic split `0.8 × 1.60^(2027 + t − entryYear) / 4` quarterly orbital GW 55% and 45%.

#### Orbital planning assumptions

| Control | Default | Range | Interpretation |
|---|---:|---:|---|
| Usable MW per flight | 6 | 4–20 | 40% discount to 100 metric tons × 100 kW per ton |
| Initial compute flights/year | 100 | 50–500 | Annualized pace at the start of the ramp |
| Annual launch ceiling | 3,000 | 500–10,000 | Long-term limit across sites, about 8 launches a day at the default |
| Installed orbital cost | $42/W | $15–$100/W | Capital cost including launches, satellites and thermal systems |

The [May 2026 SpaceX S-1](https://www.sec.gov/Archives/edgar/data/1181412/000162828026036936/spaceexplorationtechnologi.htm) >100 kW/t planning spec implies ~10 MW per 100 t Starship V3 flight. At this reference density a future 200-ton vehicle could deliver roughly 20 MW per flight. The long-term target of 100 GW per year would require 10,000 launches at 10 MW each. The model’s 6 MW default and 3,000-flight ceiling imply up to 18 GW of gross annual launch capacity before funding, integration and silicon constraints.

The [October 2026 earnings call](https://s21.q4cdn.com/184289198/files/content_files/SpaceX-Third-Quarter-2026-Webcast-Transcript.pdf#page=2) outlined weekly flights in the first half of 2027 and twice weekly or more in the second. Twice weekly gives about 104 annual flights across all missions. The model assumes 100 compute flights per year at the start of 2028, growing at 65% annually with fractional-year compounding. Neutral reaches 0.685 GW in orbit by year-end 2028 and passes 1 GW in 2029 Q2. The ARK benchmark preset starts at 160 flights per year and assumes $32/W. Both runs assume capacity in Texas and at Florida’s Pad 39A. The long-term ceiling also assumes successful expansion into Louisiana, where [ten pads have been proposed](https://louisianaradionetwork.com/2026/12/17/49324/) with a first flight targeted for 2029. The [FCC Starmind order](https://docs.fcc.gov/public/attachments/DA-26-1273A1.pdf) covers a constellation of up to one million satellites. Launch approvals, pad throughput, reuse and the proportion of flights dedicated to compute are separate uncertainties.

### Financing capacity

The opening reference for the credit line is $65B times opening customer share plus non-AI revenue and, for SpaceX, the $5.5B contract run rate. Include Tesla sales in both current and reference revenue after close. The credit freeze affects the line for four quarters. Annualize the average EBITDA of the most recent four quarters including the current one, using all available quarters if fewer than four exist.

```text
EBITDA = profitBeforeDepreciation + interest
EBITDA_TTM = 4 × mean(last up to four EBITDA values)
buffer = prior quarter cash operating expenses + interest + lease expense
creditLine = baseLine × (revenue / referenceRevenue)^0.30 × (1 − freezeHaircut)
openingNetDebt = openingDebt + newApolloObligation − openingCash
debtRoom = clamp(k × EBITDA_TTM − openingNetDebt, 0, creditLine)
equityRoom = annualEquityFraction × marketValue2026 / 4
budget = max(0, operatingCashFlow) + 0.30 × max(0, openingCash − buffer) + debtRoom + equityRoom
cashLimit = openingCash − priorUnpaid + operatingCashFlow + debtRoom + equityRoom − ApolloPrincipal − buffer
spendable = min(budget, max(0, cashLimit))
```

The first quarter uses current operating expenses, interest and lease payments as a proxy for missing prior-quarter costs. The **3× borrowing limit** uses trailing EBITDA. This model convention is adjustable from 2× to 5×. Existing loans stay outstanding when headroom contracts. Cash and ordinary debt include any Tesla transfer at close. Apollo enters net debt before principal amortization.

The model uses 2026 market values of $2,070B for SpaceX, $3,440B for Alphabet and $2,070B for Anthropic, plus a $1,250B private valuation for OpenAI. In merged mode Tesla adds $1,490B after close. A 2.5% annual allowance, adjustable from 0% to 5%, approximates the [announced Alphabet program](https://www.sec.gov/Archives/edgar/data/1652044/000119312526257724/d83560dex992.htm) of $84.75B divided by $3,440B. It includes up to $40B of potential future issuance. The two other benchmarks are about 4.1% for SpaceX and 5.1% for Anthropic. The financing ledger records the amount drawn each quarter and cumulative issuance.

### Chip replacements and power allocation

Opening Earth accelerators come due evenly during the final four quarters of their selected life. Later additions, replacement vintages and Tesla chips come due one full life after delivery or transfer. Replacing chips costs half the Earth site cost per watt and uses one GW of silicon per GW refreshed. Reserve the available replacement budget and deliver replacement silicon before expansion. Unfunded or undelivered replacements retire immediately. A retired vintage cannot enter the next cycle. Orbital retention remains `(1 − annualRefreshDrag)^0.25` on the prior fleet.

From 2028 Q1, the four labs share one global Earth ceiling. Let E be actual 2027 Q4 total Earth GW and C be the 2035 ceiling. Earth in the calculation below is the opening fleet after any merger transfer and retirements. Use the formula through 2036, so C is reached at quarter 36. An acquisition can bring already-connected sites above the cap. That leaves zero room for additional connections.

```text
cap(q) = E × (C / E)^((q − 4) / 32)
pool = max(0, cap(q) − sum(earth))
grid = ((1 + annualGridGrowth)^0.25 − 1) × (1 − backlash)
growthRequest = earth × grid + eligibleMegapackAdvantage
existingBasePlan = growthRequest
guidedRatePlan = max(growthRequest, spendingLimited2027PlanPerQuarter)
```

The default, **2027 guided build rate** (`earth_allocation_rule=1`), uses the spending-limited quarterly plan as a minimum request. **Existing base share** (`0`) scales requests with the installed fleet. In both cases the **Megapack Grid Share Advantage** adds its annual rate times integration efficiency divided by four to merged SpaceX’s growth request. Its default is 2 GW/year. The common pool stays fixed. The internal key `tesla_megapack_grid_bypass_gw` remains available for existing scenario links.

The [July 21, 2026 BloombergNEF forecast](https://news.bloombergtax.com/financial-accounting/data-centers-on-track-to-suck-up-a-fifth-of-us-power-use-by-2035) puts US data centers at 194 GW by 2035. [Same-day coverage](https://techcrunch.com/2026/07/21/data-centers-expected-to-use-4x-more-electricity-by-2035/) reports that AI could use nearly half. The model assigns roughly half of that AI capacity to Google, OpenAI, Anthropic and SpaceX, with the remainder for Microsoft, Amazon/AWS, Meta, Oracle and others. The estimated four-lab US range is about 48–55 GW. The model uses its upper end plus an assumed 30 GW across the Middle East, Europe, Canada and Asia to reach 85 GW globally. The company split and international buildout are assumptions. The low and high global cases are 55 and 130 GW.

The approximately 11 GW guided comparison and the 12.827 GW delivered in the neutral 2027 simulation cover all four labs globally. The US benchmark is the [7.1 GW connection record reported in July](https://news.bloombergtax.com/financial-accounting/data-centers-on-track-to-suck-up-a-fifth-of-us-power-use-by-2035). The four labs finish 2027 with 27.727 GW on Earth. The neutral fleet reaches its global ceiling of 85 GW in 2035 Q4 and 97.776 GW one year later. Actual installations can fall short if financing, demand or chip supply constrains delivery.

### Cost ordering

```text
theta = max(0.25, 1 − 0.65 × agentShare)
usefulness = theta + (1 − theta) × (1 − orbitalLatencyPenalty)
WACC = baseWACC + labAdjustment
kE = EarthCost × (WACC + 0.5 / chipLifeYears) + 0.70
kO = orbitalCost × (WACC + annualRefreshDrag) / usefulness
remaining = spendable − deliveredRefreshCost
```

Both unit costs are USD per useful watt per year. For Earth, a constant watt consumes 8.76 kWh annually. At an assumed all-in $0.08/kWh including cooling, this adds $0.7008, rounded to $0.70. The model assumes no purchased electricity in orbit. The adjustment affects ordering only. Operating margins already account for power, so no second expense enters EBITDA or cash flow. At the defaults, SpaceX’s annual comparison is $8.29 per useful watt on Earth versus about $12.91 in orbit.

The $42/W default is an early deployment assumption. [Independent hardware estimates](https://fundaai.substack.com/p/deepspace-compute-spcx-could-reach) put 1.05 GW at $42–45B using terrestrial prices. All-in orbital costs remain uncertain. The [CFO’s discussion](https://www.youtube.com/watch?v=UTueSKjzdto) of low-to-mid $30s/W on Earth and potential orbital parity after reuse scales motivates the $32/W comparison. All labs share the same installed price for orbital compute throughout a run. This is a generous assumption for rivals without SpaceX’s launch economics.

[ARK’s 2030 cost estimates](https://dealroom.co/news/175607-spacex-s-orbital-ai-compute-can-match-data-centres-on-earth-on-cost-by-2/) measure annual costs per usable IT GW. The central orbital case is $6.7B/GW-year, SpaceX’s terrestrial benchmark is $9.7B/GW-year and the industry terrestrial benchmark is $14.9B/GW-year. These annual estimates serve as external comparisons. The installed cost slider specifies upfront capital in dollars per physical watt.

When kO is lower, reserve the smaller of the orbital plan and remaining cash divided by orbital cost. Otherwise reserve zero. Earth wins ties. For 2027 use the guided orders with no shared grid haircut. From 2028 the selected rule supplies the Earth plan.

```text
EarthRequest = min(EarthPlan, (remaining − reservedOrbitCost + eligibleApolloCredit) / EarthCost)
EarthRation = min(1, pool / sum(EarthRequest)) when demand is positive, otherwise 1
fundedEarth = EarthRequest × EarthRation
EarthCashBill = max(0, fundedEarth × EarthCost − eligibleApolloCredit)
fundedOrbit = reservedOrbit when orbit is cheaper
              otherwise min(orbitPlan, (remaining − EarthCashBill) / orbitalCost)
```

Shared chip supply equals `22 × 1.12^(calendarYear − 2027) / 4` GW per quarter by default. The [Hana Securities outlook, pp. 10–11](https://file.hanaw.com/download/research/FileServer/WEB/industry/industry/2026/11/22/2027_Semi.pdf#page=10) implies 24 GW of NVIDIA and AMD facility load. The model assumes 90% compute load and rounds 21.6 GW to 22 GW. From 2030 merged SpaceX also receives up to 5 GW/year of dedicated Terafab capacity. Both replacement and expansion rounds use dedicated silicon before shared supply. Ration residual orders proportionally across labs, then deliver each lab’s cheaper expansion first. Charge only delivered assets.

Terafab affects deliveries only if shared silicon would otherwise constrain an order. At the baseline foundry cap, the merged preset avoids rationing with Terafab. Without it, silicon limits deliveries in the final quarters of 2034 and 2035. Lowering the cap can increase the impact of dedicated supply.

## 2. Lease compute and train models

The hardware multiplier is `H=(1+hardwareGain)^t`. The inference price index is `P=(1−costDrop)^t`. A GW-quarter of physical power and colocation costs $5.5B × 0.97^t. The assumed 3% annual decline is independent of hardware throughput and inference prices.

SpaceX can lease at most 45% of Earth power. First allocate Anthropic’s 1 GW contract, reduced by the exit percentage starting in the exit quarter. Restrict the charge to the remaining $120.5B aggregate contract allowance and reduce delivered GW proportionally in the last paid quarter. The model has no confirmed opening payment history against this cap and counts modeled contract payments from 2027. The cap is separate from spot spending.

Define spread as `max(0.20,0.62 − 0.025t) − leaseMarginHurdle`. Offer a fraction `min(0.28,1.1 × spread)` if positive and 0.04 otherwise, subject to remaining leasable GW. Google, OpenAI and Anthropic receive 30%, 30% and 40% of that spot pool. Each pays the price times all GW it received. SpaceX takes their summed payments as lease revenue and subtracts the transferred GW from its own available Earth capacity. The two transfer ledgers each sum to zero.

Training uses fraction `θ=max(0.25,1−0.65 × agentShare)` of net Earth plus orbital capacity. Inference uses fraction `1−θ` with only orbital capacity reduced by the latency penalty. Let `A₀` be a lab’s initial research efficiency and `r` be persistence, default 40%, range 0–100%.

```text
research = 1 + (A₀ − 1) × (r + (1 − r) × exp(−0.22t))
algorithm = (1 + (algorithmicGain − 1) × (1 − safetyDrag))^t
effectiveTraining = trainingGW × H × algorithm × research
recursive = 1 + 0.12 × selfImprovement × log(1 + previousCapability)
target = effectiveTraining^trainingElasticity × recursive × moat
diffused = previousCapability + (previousBest − previousCapability) × diffusion
capability = 0.72 × diffused + 0.28 × max(previousCapability, target)
```

Moat equals one plus 0.18 times physical data weight for merged SpaceX, and one otherwise. A persistent edge can preserve a disadvantage as well as an advantage.

## 3. Estimate spending

The first quarter has $40B of enterprise and $25B of consumer spending and zero incremental robotics demand. Let `W` be the annual wage pool in trillions multiplied by 250, `w` the willingness-to-pay fraction and `L` the international lag in quarters. Both logistic curves start at the same adoption level. Shifting the second curve’s midpoint slows international adoption without a step at the lag date.

```text
a = W × w / 40 − 1
σ₀ = 1 / (1 + a)
g = exp(0.5t)
progress(b) = (g − 1) / (g + b)
u = 0.45 × progress(a) + 0.55 × progress(a × exp(0.5L/4))
σ = σ₀ + (1 − σ₀) × u
J = clamp((1 / max(0.01,P))^(elasticity − 1), 0.35, 1.35)
enterprise = 40 × (σ / σ₀) × min(0.45 / w, J)
consumer = 25 × (1 + consumerGrowth)^t
robotics = 250 × roboticsCeilingTrillions × u^1.4
AI spending = enterprise + consumer + robotics
```

At time zero, `u=0` and `J=1`. With all supported sliders, spending opens at $65B. The 45% effective wage capture limit prevents extreme willingness-to-pay and elasticity from compounding above the control's own upper bound. Margin compression affects only AI gross profit. In neutral, annualized worldwide customer AI spending rises from $260B in 2027 Q1 to about $12T in 2036 Q4. Each endpoint multiplies that quarter’s spending by four.

## 4. Allocate customer revenue

Compute frontier scores as `exp(4 × capability / highestCapability)`. Normalize scores and inference GW separately. Weight the normalized frontier scores by the frontier premium share and normalized inference by its complement. Clip these raw weights at the sovereign ceiling and renormalize. The ceiling applies before normalization and does not guarantee a final hard share bound.

For each lab, move the previous customer share toward this target at rate `churn × (1 − distributionMoat × distributionWeight)`. The merged SpaceX distribution weight is 0.85. Normalize moved shares to sum to one. Customer AI revenue equals the resulting share times AI spending. Use a denominator floor of 0.000001 on normalized weights.

## 5. Reconcile the quarterly accounts

Base customer AI margins for SpaceX, Google, OpenAI and Anthropic are 60%, 62%, 58% and 52%. The model applies these before explicit inter-lab settlement. Non-AI sales contribute $7B at 34% for SpaceX, $95B at 31.8% for Google and $28B at 2.6% for Tesla after close. SpaceX uses the rounded operating margin outside SI. Alphabet and Tesla use consolidated operating margins as estimates for those businesses. Fixed quarterly AI overhead is $4.5B for SpaceX in either mode, $4B for OpenAI and $2.5B for Anthropic. The specified legacy margins already include other fixed expenses.

```text
AI gross profit = customer AI revenue × base margin × (1 − 0.20 × marginCrush)
AI operating cost = 0.22 × customer AI revenue + fixed AI overhead
total revenue = customer AI revenue + non-AI revenue + lease revenue
profitBeforeDepreciation = AI gross profit + non-AI operating profit + lease revenue
                           − lease expense − AI operating cost − interest
preTaxProfit = profitBeforeDepreciation − depreciation
nolUsed = min(openingNOL, max(0, preTaxProfit))
closingNOL = openingNOL + max(0, −preTaxProfit) − nolUsed
tax = 0.21 × max(0, preTaxProfit − nolUsed)
operatingCashFlow = preTaxProfit − tax + depreciation
grossCapex = Earth CapEx + refresh CapEx + orbital CapEx
cashCapex = grossCapex − Apollo equipment applied
closingNetPPE = openingNetPPE + grossCapex − depreciation
FCF = operatingCashFlow − cashCapex
```

Straight-line depreciation starts the quarter after delivery and runs for four times the chip life in years, normally 16 quarters. The tax basis includes Apollo-funded equipment. Initial depreciable basis and loss carryforwards are assumed zero. Losses offset later profits without expiration or cash refunds.

Ordinary debt costs 6.5% annually on the opening balance including any acquired Tesla debt. Apollo interest accrues quarterly at 8.28% per year on outstanding principal before each of 20 payments of $2.565B. New revolver draws start incurring interest the next quarter.

After actual purchases, issue equity only for the amount needed to restore the buffer, then draw within the credit limit. The upfront cash limit already cuts purchases if both sources together would fall short. Repay the revolver only from positive FCF beyond principal and only from liquidity above the buffer. Extreme cases can leave operating bills unpaid even after cash purchases reach zero. The model carries those amounts as a separate obligation, deducts them from next quarter’s available funds and reports the peak and closing shortfall in the audit.

```text
closingCash − closingUnpaid = openingCash − openingUnpaid + FCF
                              + equityIssued + draw − repayment − Apollo principal
closingDebt = openingDebt + new Apollo obligation + draw − repayment − Apollo principal
cumulativeEquity = priorCumulativeEquity + equityIssued
```

Opening balances in the close quarter include Tesla once. The model excludes working capital movements, deferred taxes, payouts and amortization of pre-existing ordinary debt.

### Value and leverage for the selected run

The scorecard reports SpaceX’s financial measures for the selected 40-quarter path alongside the scenario counts. In merged mode the cash flows incorporate Tesla from close.

```text
cumulativeFCF = sum(FCF[q]) for q = 1 … 40
NPV = sum(FCF[q] / (1 + baseWACC + labAdjustment)^(q/4)) for q = 1 … 40
peakNetDebtToEbitda = max((closingDebt[q] − closingCash[q]) / EBITDA_TTM[q])
                       over quarters with EBITDA_TTM[q] > 0
```

The annual discount rate is 10.5% for SpaceX at baseline. There is no terminal value. Late orbital CapEx receives no credit for cash generated after 2036. The leverage ratio excludes quarters with nonpositive EBITDA and returns null if none qualify. The 3× borrowing limit tests opening net debt and limits new draws. Lower EBITDA or cash spending can leave the realized closing ratio above 3×. Negative ratios indicate net cash.

## Stress tests and reproducibility

- The first capability flip records the year of the first quarter in which SpaceX leads. A missing flip remains null, displayed as **Never**. A capability or revenue win is decided in 2036 Q4 using the largest capability or customer AI share. Ties follow the lab order in the opening table.
- The [grid](src/engine/grid.ts) uses the selected orbital delay d as the first value. The three delays are d, d + 1.5 and d + 3 years, even when the stress cases exceed the slider’s four-year maximum. Each delay is combined with Google’s 2026 starting Earth capacity of 5.0, 6.5 or 8.0 GW, the global four-lab 2035 Earth ceiling of 55, 85 or 130 GW, and research persistence of 0%, 50% or 100%. All 48 other settings remain fixed, including annual Earth grid growth, orbital unit cost, Apollo treatment and Earth allocation rule. All 81 cases receive equal weight.
- For the three-way grid, let S be SpaceX’s 2036 Q4 capability and R the maximum of Google, OpenAI and Anthropic. The signed margin is `(S − R) / max(S, R)`, or zero if both scores are zero. **Clear SpaceX** requires a margin above +5%. **Clear Rival** requires one below −5%. **Contested** includes both boundaries. Categories use unrounded values and sum to 81. Each scenario stores its margin and verdict alongside the exact winning companies. The binary counts include close wins.
- The [sensitivity tables](src/lib/sensitivities.ts) rerun the grid under both Earth allocation rules crossed with both Apollo treatments. The orbital-cost comparison runs a single 40-quarter ledger at each of $32/W, $42/W and $70/W, holding the other controls fixed. Each row reports SpaceX’s closing orbital GW, cumulative FCF, NPV and maximum quarterly gross debt before deducting cash.
- The Victory map shows 63 native points with half-year delay and ten-point grid growth increments. Keyboard steps also cover every whole percent. This two-axis map holds 50 other controls fixed and is distinct from the 81-run stress grid. The tornado compares the two endpoints of each of the 52 controls, then ranks the largest eight swings in final customer AI share.

### Monte Carlo

[Monte Carlo](src/engine/montecarlo.ts) uses 1,000 draws with default seed `20261219`. For each draw the engine shocks the selected inputs once and runs the full 40 quarters. It clips continuous draws to slider bounds without rounding to slider steps. Both allocation and Apollo toggles, the equity allowance and the borrowing limit stay fixed. The distributions are assumptions.

The first Mulberry32 stream uses Box–Muller and Cholesky decomposition. Additive normal shocks have standard deviations of 0.75 years for delay, 8 percentage points for grid growth, 8⅔ points for backlash, 5 points for willingness to pay, 0.2125 for Jevons elasticity, 4 points for diffusion and 25 points for contract exit. Latent correlations are −0.35 for growth and backlash and +0.40 for willingness and elasticity. A separate 20% draw triggers a four-quarter freeze starting uniformly in quarters 3–16. All other draws have no freeze.

A second Mulberry32 stream, initialized with `seed XOR 0x9e3779b9`, supplies three independent Box–Muller pairs `(F, P)`, `(A, B)` and `(E, G)` of standard normals. Let x be the selected input before the shock.

| Input | Value before clipping | Bounds |
|---|---|---:|
| Initial compute flights/year | `x × exp(0.40 F)` | 50–500 |
| Usable MW/flight | `x + 1.5 P` | 4–20 |
| Annual launch cap | `x × exp(0.55 × (0.60 F + 0.80 A))` | 500–10,000 |
| Orbital $/W | `x × exp(0.30 × (−0.50 F + sqrt(0.75) × B))` | 15–100 |
| Four-lab 2035 Earth ceiling in GW | `x + 18 E` | 55–130 |
| Google’s opening GW | `x + 1.5 G` | 2–14 |

A shared launch factor captures how reuse could raise throughput and lower the unit cost. Log shocks to the initial pace correlate +0.60 with the cap and −0.50 with cost. The cap and cost log shocks correlate −0.30. The three additive shocks in this stream are independent. Each slider is the median of its unclipped distribution. Using the same seed across toggles preserves the shocks.

The engine interpolates P10, P50 and P90 from sorted SpaceX customer revenue shares each quarter. At default settings SpaceX wins 968 of 1,000 draws on capability and 948 on revenue. The separate 81-case grid gives equal weight to each stress combination, including orbital delays of three years. The neutral Monte Carlo centers delay at zero years and clips negative draws to zero.

The `distressed` flag is true if any lab carries a positive funding gap in any quarter, including cases it later repays. These unpaid bills arise after the cash budget is exhausted and the lab holds the operating reserve. Gaps up to 10⁻¹⁰ USD billion count as numerical noise. Monte Carlo records each affected draw’s one-based index once in `distressedRuns`. These draws stay in the bands, histograms and win counts.

[README.md](README.md) gives the six preset results and verification commands. Reproduce the quarter-level ledger with `node --import ./scripts/node-hooks.mjs scripts/report.ts --full`.
