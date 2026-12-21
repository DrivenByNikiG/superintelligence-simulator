# The Superintelligence Simulator

**v9.2.1 · Engine v2.3.2** · Explore how power, chips, model capability and customer demand shape the AI compute race over 40 quarters, from 2027 Q1 to 2036 Q4. Start with one of six presets, change any of 52 settings and compare standalone SpaceX with a hypothetical Tesla merger. Calculations run locally.

**Try it immediately.** Open [Simulator.html](Simulator.html) in a browser. No installation or server is required. Open **Model & Sources** for the five feedback loops and the starting figures, or expand **2026 baseline audit** to inspect the source records.

## Run the test suite in two commands

From the root of a fresh checkout, use Node.js 24 with npm. The first command needs registry access to install dependencies. The second runs the Vitest acceptance suite.

```sh
npm install
npm test
```

The shared engine tests check opening balances, customer spending, all 52 controls, the 81 combinations, funding and foundry limits, quarterly lease and cash reconciliation, merger timing, and seeded Monte Carlo reproducibility. See [verification.txt](verification.txt) for the latest recorded checks and any limits on verification.

### Without installing packages

With Node.js 24, run the same engine checks and the separate offline interface tests directly.

```sh
node scripts/test.mjs
node scripts/test-offline.mjs
```

Vitest and the Node runner register the same [acceptance](src/engine/__tests__/acceptance.ts), [accounting](src/engine/__tests__/accounting.ts) and [calibration](src/engine/__tests__/calibration.ts) tests. The Node runner also checks the map, endpoint rankings, merger differences and milestones in [test-analysis.mjs](scripts/test-analysis.mjs). Offline tests use simulated DOM and canvas objects to check controls, chart markup and export calls. Inspect the rendered layout and downloaded image in a browser separately.

Run `node scripts/audit-accounting.mjs` to reconcile 1,968 simulations across the six presets, both Earth allocation rules and both Apollo treatments. The audit checks all 40 quarters in each run and compares the 24 selected ledgers and grids with [Simulator.html](Simulator.html).

## Explore a scenario

After installation, run `npm run dev` and open [http://localhost:3001](http://localhost:3001). The production server uses the same port. Stop one server before starting the other.

- **Play the decade** on Revenue share, Compute GW, Capability or Cash & FCF. Each chart opens with all 40 quarters visible. Play, pause or scrub to any quarter from 2027 Q1 to 2036 Q4. Markers flag the first orbital capacity, merger close and first SpaceX capability lead when they occur.
- **Victory map** shows the 2036 Q4 capability leader at each combination of orbital delay (0–4 years) and annual Earth grid growth (15–75%). The other 50 settings stay fixed. The surface interpolates the lead over the runner-up on a 9 × 7 grid of 63 exact runs. The axes step by half a year and 10 percentage points. Lead margins use the capability gap divided by the leader’s capability. The charcoal line marks an estimated tie where the leader changes. Click to apply the nearest grid point. The pin follows the exact sliders, including values between rows. Use the arrow keys to explore annual growth in one-point steps and press Enter to apply. The tooltip always uses the selected simulation. The separate 81-scenario summary in the same tab uses the four stress axes described below.
- **Top drivers** tests each of the 52 inputs at its minimum and maximum, changing one at a time. The chart ranks the eight largest swings in 2036 Q4 SpaceX AI revenue share, in percentage points. Hover over a row to inspect both endpoints and their effects relative to your current scenario.
- **Side-by-Side Delta** compares the first capability lead year, 2036 Q4 revenue share, energized compute, quarterly free cash flow and ending cash. Each difference is merged minus standalone. A negative year difference means the merger brings the first lead forward. Only exact ties read **Unchanged**. Small dollar changes that would round to zero in billions appear in smaller units. Cash and free cash flow of $1 trillion or more appear in trillions. The Delta PNG shows one figure per cell.

### Share a run

- **Model & Sources** includes **Copy 2026 Filing Summary** for the starting figures and fixed operating expense assumptions.
- **Copy scenario link** saves the mode, preset, overrides and custom seed in the URL. A local link depends on the recipient having the same file path or local server. Share a hosted URL for access across devices.
- **Share on X** opens an editable draft with the live verdict, capability and revenue wins, 2036 revenue share and @DrivenByNikiG. On HTTP and HTTPS the draft includes the encoded scenario URL. When you open `Simulator.html` from disk, it omits the local path. Opening the draft requires an internet connection.
- **Download PNG** creates a 1200 × 675 card with the mode, preset, grid scores, first lead, 2036 AI revenue and compute shares, key assumptions and `@DrivenByNikiG`. In Side-by-Side Delta, the card shows standalone and merged results and the change in each metric.
- **Open Code** in the header and footer uses the single `GITHUB_REPO_URL` constant in [editorial.ts](src/lib/editorial.ts). If you change that address, regenerate the standalone file with `node scripts/offline-build.mjs`.

On macOS, [Run.command](Run.command) installs packages, runs tests and lint, builds the app and starts the development server when npm is available. With Node alone, it serves the standalone file at [http://127.0.0.1:3001](http://127.0.0.1:3001). You can also run `node scripts/serve-offline.mjs` directly. Press Control+C to stop the server.

## Audit the source

| File or directory | What to inspect |
|---|---|
| [model-spec.md](model-spec.md) | Engine v2.3.2 equations, inputs and validation. [BUILD-BRIEF.md](BUILD-BRIEF.md) records the original v1 handoff. |
| [inputs.json](inputs.json) and [data/inputs.json](data/inputs.json) | Engine v2.3.2 inputs and the byte-identical copy imported by the engine. The suite checks that they match. |
| [src/engine/simulator.ts](src/engine/simulator.ts) and [types.ts](src/engine/types.ts) | Quarterly calculations, merger timing, fixed expenses and state definitions. The engine runs independently of React. |
| [grid.ts](src/engine/grid.ts), [prng.ts](src/engine/prng.ts) and [montecarlo.ts](src/engine/montecarlo.ts) | The 81 combinations, random generator, correlated shocks and percentiles |
| [analysis.ts](src/lib/analysis.ts) | Runs the simulator across map cells and slider endpoints, ranks drivers, computes merger differences and identifies milestones |
| [sensitivities.ts](src/lib/sensitivities.ts) | Recomputes the four Earth/Apollo grids and three orbital-cost ledgers |
| [victory-view.ts](src/lib/victory-view.ts), [drivers-view.ts](src/lib/drivers-view.ts), [frontier.ts](src/lib/frontier.ts) and [timeline.ts](src/lib/timeline.ts) | Interactive map, tornado chart and quarterly playback shared by the web and standalone versions |
| [src/app](src/app), [src/components](src/components) and [scenario.ts](src/lib/scenario.ts) | Next.js 15 interface, controls, charts, source audit, PNG renderer and URL handling |
| [scripts](scripts) | Native Node tests, result reports and the standalone build, which embeds the same engine and PNG renderer |

Run `npm run report` for all six preset summaries or `npm run report -- --full` to include the initial state, all 40 quarters and all 81 grid rows per preset. Without npm, use `node --import ./scripts/node-hooks.mjs scripts/report.ts --full`. The [saved summaries](preset-results.json) include the opening quarter, 2027 OpenAI FCF, full-precision final states, aggregate cash, three-way and binary grid counts, first lead years, peak leverage, Monte Carlo bands, histograms and distressed draw numbers.

For the web build, run `npx tsc --noEmit`, `npm run lint`, `npx vitest run` and `npm run build` after installation. Run `npm start` to serve the production build. For the standalone build, regenerate [Simulator.html](Simulator.html) with `node scripts/offline-build.mjs` after changing its inputs or source, then rerun the offline tests.

Hosted pages use the static [1200 × 630 preview](public/og-card.png) for Open Graph and X. Both builds accept an optional `SITE_URL` at build time, set to the public HTTP or HTTPS origin. Without it, Next.js uses the request origin and standalone metadata points to `/og-card.png`. For static hosting, serve the image at the domain root. Share a publicly reachable URL so crawlers can retrieve it. The downloadable 1200 × 675 PNG reflects the selected scenario.

## Reading the v9.2.1 results

In the neutral standalone run, SpaceX first leads on capability in **2032 Q2**. It ends 2036 with **43.18% of customer AI revenue** and **86.33 GW** of compute, including 48.47 GW in orbit. Its **54.69% compute share** exceeds its revenue share because orbital inference carries a 25% latency discount and customers switch gradually. Revenue share rises from 42.65% in 2036 Q3 to 43.18% in Q4.

### How to read a win

The grid compares SpaceX with the strongest of Google, OpenAI and Anthropic in 2036 Q4. Divide SpaceX’s capability minus its strongest rival’s by the larger score. **Clear SpaceX** means a lead above 5%. **Contested** includes every margin from −5% through +5%. **Clear Rival** means a rival lead above 5%. The three counts sum to 81. The secondary binary counts award a win to the highest score even in a close race. Revenue wins use customer AI sales.

| Preset | Clear SpaceX | Contested | Clear Rival | Capability wins | Revenue wins | First lead |
|---|---:|---:|---:|---:|---:|---|
| Neutral baseline | 43 | 33 | 5 | 62 | 62 | 2032 Q2 |
| ARK benchmark | 78 | 3 | 0 | 81 | 81 | 2031 Q3 |
| Honest bear | 0 | 0 | 81 | 0 | 0 | Never |
| Anthropic exits | 39 | 34 | 8 | 59 | 58 | 2032 Q3 |
| Orbital delay | 0 | 36 | 45 | 10 | 14 | Never |
| SpaceX + Tesla | 70 | 11 | 0 | 79 | 76 | 2031 Q2 |

**First lead** records the first quarter that SpaceX tops the capability ranking in the selected run, even if the lead later changes hands. The ARK benchmark preset assumes an initial annualized pace of 160 compute flights and $32/W in orbit. Neutral starts at 100 and $42/W.

| Stress axis | Low | Middle | High |
|---|---:|---:|---:|
| Orbital delay | Selected delay | Selected delay + 1.5 years | Selected delay + 3 years |
| Google starting Earth capacity at year-end 2026 | 5.0 GW | 6.5 GW | 8.0 GW |
| Global four-lab Earth capacity in 2035 | 55 GW | 85 GW | 130 GW |
| Research edge persistence | 0% | 50% | 100% |

The delay slider sets the earliest grid case. At 4 years, the grid tests 4, 5.5 and 7 years. The extra delay applies only to stress cases. Every grid includes all three Earth ceilings (55, 85 and 130 GW). The other 48 settings stay fixed, including annual Earth grid growth, orbital cost, Apollo treatment and the Earth allocation rule. Google’s starting capacity is labeled **Assumed / modeled**. Each of the 81 combinations has equal weight. The counts measure sensitivity to those choices and carry no probability interpretation. ARK’s 80/81 and 2033–2034 figures provide external comparisons only. Its private grid is unknown.

### Four-way toggle sensitivity

Each row below reruns the 81-case grid with the other neutral settings unchanged. The last two columns use the same 1,000 random draws across rows so you can isolate the effect of the switches.

| Earth allocation | Apollo treatment | Clear SpaceX | Contested | Clear Rival | Cap wins / 81 | MC cap wins / 1,000 | MC revenue wins / 1,000 |
|---|---|---:|---:|---:|---:|---:|---:|
| 2027 guided | On top | 43 | 33 | 5 | 62 | 968 | 948 |
| 2027 guided | Inside $150B | 27 | 37 | 17 | 44 | 870 | 744 |
| Existing base share | On top | 26 | 35 | 20 | 43 | 856 | 730 |
| Existing base share | Inside $150B | 20 | 32 | 29 | 34 | 714 | 510 |

### Financial results for each selected run

The first two columns identify the 2036 Q4 leaders. Shares and financial metrics refer to SpaceX or the merged company. Compute share counts physical capacity before lease transfers. Dollar values are USD billions.

| Preset | Capability leader | Revenue leader | AI revenue share | GW share | Cumulative FCF | NPV | Peak net debt / EBITDA |
|---|---|---|---:|---:|---:|---:|---:|
| Neutral baseline | SpaceX | SpaceX | 43.178% | 54.691% | −497.86 | −427.56 | 2.541× |
| ARK benchmark | SpaceX | SpaceX | 47.226% | 61.752% | −715.49 | −580.74 | 2.424× |
| Honest bear | Google | Google | 26.229% | 27.062% | 1,022.42 | 359.50 | 3.425× |
| Anthropic exits | SpaceX | SpaceX | 42.584% | 53.614% | −569.30 | −457.27 | 3.328× |
| Orbital delay | Google | Google | 33.745% | 37.441% | 1,176.34 | 380.98 | 2.541× |
| SpaceX + Tesla | SpaceX | SpaceX | 45.152% | 57.366% | −439.72 | −397.10 | 2.179× |
| Neutral · existing base share | SpaceX | SpaceX | 39.843% | 51.316% | −596.39 | −447.77 | 2.541× |
| Neutral · Apollo inside plan | SpaceX | SpaceX | 39.608% | 51.070% | −625.81 | −449.51 | 2.047× |

- **Cumulative FCF** sums quarterly operating cash flow after cash CapEx from 2027 through 2036. **NPV** discounts those 40 flows at the lab’s annual cost of capital, 10.5% for SpaceX at baseline. There is no terminal value, so late orbital purchases receive no credit for cash generated after 2036.
- **Peak net debt / EBITDA** uses quarter-end debt less cash divided by annualized trailing EBITDA, excluding quarters with nonpositive EBITDA. The **3× borrowing limit** tests opening net debt and limits new draws. A fall in earnings or use of cash can push the closing ratio above 3×. In neutral, the ratio peaks at 2.54× in 2027 Q4. Gross debt peaks at $686.70B in 2035 Q3 with $186.74B cash.
- **Apollo $51.3B Lease Treatment** changes the size of the 2027 SpaceX construction plan. **On top** allows $201.3B of equipment, while **Inside** limits the total to $150B. Both cases carry exactly the same lease obligation.
- **Earth Allocation Rule** is under **Advanced parameters → Compute & power**. The default **2027 guided build rate** requests at least the spending-limited quarterly 2027 plan. **Existing base share** scales with installed capacity. Both pay for chip replacement first and respect affordability and the same power and chip limits.
- **SpaceX + Tesla** assumes a Megapack grid share advantage and a physical data advantage. Setting both to zero in that preset delays the first lead to 2032 Q2 and lowers 2036 AI share to 42.522%, with Tesla’s financial contribution unchanged. Terafab helps when silicon is scarce. Removing Terafab trims 2036 merged compute from 90.67 to 90.29 GW at the baseline foundry limit. Reducing that limit to 15 GW/year widens the difference to 7.06 GW.

### Orbital cost sensitivity

Each row changes only the installed price per watt. SpaceX and its orbital rivals pay the same price, a generous assumption for rivals. Neutral assumes the global AI market grows from $260B annualized in 2027 Q1 to about $12T annualized in 2036 Q4. Even with that much demand, SpaceX’s cumulative FCF at $42/W is **−$497.86B**. Dollar columns below are in billions.

| Installed price | SpaceX 2036 orbit GW | Cumulative FCF | NPV | Peak gross debt |
|---|---:|---:|---:|---:|
| $32/W | 48.47 | 221.18 | −88.15 | 259.93 |
| $42/W | 48.47 | −497.86 | −427.56 | 686.70 |
| $70/W | 43.44 | −2,050.00 | −1,160.54 | 1,851.13 |

### Cash and equity audit

The **2026 baseline audit** shows cumulative equity issuance by lab and updates with the controls. Delta mode shows both runs. The neutral standalone ledger below uses USD billions.

| Lab | 2027 Q1 customer AI | 2027 Q1 total revenue | 2036 Q4 cash | Cumulative FCF | Equity issued |
|---|---:|---:|---:|---:|---:|
| SpaceX | 4.20 | 18.62 | 279.16 | −497.86 | 426.94 |
| Google | 23.96 | 118.96 | 2,438.36 | 2,173.26 | 0.00 |
| OpenAI | 14.98 | 14.98 | 569.51 | 445.76 | 23.76 |
| Anthropic | 21.86 | 21.86 | 259.85 | −24.90 | 52.40 |
| **Four labs** | **65.00** | **174.43** | **3,546.89** | **2,096.26** | **503.10** |

Totals use unrounded figures. Every dollar of SpaceX’s $7.425B first-quarter lease revenue has a matching customer expense. OpenAI generates −$38.52B in 2027 FCF, including −$9.77B in Q1. Over ten years the labs spend $9,182.30B on gross CapEx, $1,516.35B on tax and $295.43B on interest.

Closing cash reconciles to $687.304B opening cash plus $2,096.260B cumulative FCF, $503.100B equity issuance and $311.528B net revolver draws, less $51.300B Apollo principal. Only SpaceX ends with drawn credit. All four labs end with no unpaid bills.

### Monte Carlo

With the default seed `20261219`, SpaceX wins **968/1,000** neutral draws on capability and **948/1,000** on revenue. The grid places equal weight on its extreme and middle cases. Monte Carlo samples around the current settings and keeps the selected Earth and Apollo rules. These are conditional results under assumed distributions.

The engine multiplies the initial flight rate, annual launch cap and orbital price by `exp(σZ)` with σ of 0.40, 0.55 and 0.30 respectively. It adds `σZ` to payload, Earth ceiling and Google’s opening capacity with σ of 1.5 MW, 18 GW and 1.5 GW. Each Z is standard normal. The flight-rate shock correlates +0.60 with the launch-cap shock and −0.50 with the cost shock. The cap and cost shocks correlate −0.30. Payload, Earth and Google shocks are independent. The engine clips the continuous draws to the slider limits.

The other seven normal shocks use standard deviations of 0.75 years for delay, 8 percentage points for grid growth, 8⅔ points for backlash, 5 points for willingness to pay, 0.2125 for Jevons elasticity, 4 points for diffusion and 25 points for lease exit. Before clipping, grid growth and backlash have correlation −0.35, and willingness to pay and elasticity have correlation +0.40. A separate 20% draw triggers a four-quarter credit freeze starting uniformly in quarters 3–16. The fan chart interpolates P10, P50 and P90 from the 1,000 ordered SpaceX revenue shares in each quarter. See [the specification](model-spec.md#stress-tests-and-reproducibility) for the random streams.

A **Distressed** run has at least one quarter in which any lab carries unpaid bills to protect the operating cash reserve. The model counts each affected draw once, even if the lab later pays the bills. `monteCarlo.distressedRuns` lists one-based draw numbers. These draws remain in the distribution.

## Sources and assumptions

The five main sliders, Apollo toggle and 46 advanced controls are editable. The dataset distinguishes filings, management guidance, reporting and model assumptions. Source records explain the reference points behind a calibration. The [full specification](model-spec.md) gives the equations and limitations.

- **Starting cash and debt.** The September 30, 2026 figures for cash and investments / debt in billions are $89.855 / $38.844 for SpaceX and $265.098 / $126.118 for Alphabet. OpenAI uses labeled proxies of $100B cash and $0 funded debt. Anthropic keeps $6.2B debt and opens with the [prospectus](https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm) pro forma as-adjusted cash and short-term investments of $232.351B after the November IPO and concurrent placement. This replaces the $131.845B historical balance and excludes proceeds from additional shares under the underwriters’ option.
- **Orbital deployment.** The [SpaceX S-1](https://www.sec.gov/Archives/edgar/data/1181412/000162828026036936/spaceexplorationtechnologi.htm) >100 kW/t planning spec implies ~10 MW per 100 t Starship V3 flight. The model assumes 6 MW of usable power per flight, with a 4–20 MW range. The upper bound requires a future 200-ton payload at similar power density. The [October earnings call](https://s21.q4cdn.com/184289198/files/content_files/SpaceX-Third-Quarter-2026-Webcast-Transcript.pdf) discussed twice-weekly or faster flights in late 2027, equivalent to at least 104 flights a year across all uses. Neutral starts 2028 at an annualized 100 compute flights, grows the rate 65% per year and reaches 1 GW in 2029 Q2. The assumed ceiling is 3,000 flights per year. At 10 MW per flight, the S-1’s long-term 100 GW/year ambition would require 10,000 flights annually. The slider allows that pace across Texas, Florida and the ten proposed Louisiana pads. Licensing, reuse and the share of flights devoted to compute remain uncertain.
- **Cost ordering.** The $42/W default is an early deployment assumption. [Independent hardware estimates](https://fundaai.substack.com/p/deepspace-compute-spcx-could-reach) put 1.05 GW at $42–45B using terrestrial prices. All-in orbital costs remain uncertain. The [CFO’s discussion](https://www.youtube.com/watch?v=UTueSKjzdto) of low-to-mid $30s/W on Earth and potential orbital parity after reuse scales motivates the $32/W comparison. The slider spans $15–$100/W. Annual Earth cost includes $0.70/W for power and cooling in the investment comparison. Operating margins already include these expenses.
- **Annual benchmarks.** [ARK’s 2030 cost estimates](https://dealroom.co/news/175607-spacex-s-orbital-ai-compute-can-match-data-centres-on-earth-on-cost-by-2/) measure annual costs per usable IT GW. The central orbital case is $6.7B/GW-year, SpaceX’s terrestrial benchmark is $9.7B/GW-year and the industry terrestrial benchmark is $14.9B/GW-year.
- **Global four-lab grid.** The [July 21, 2026 BloombergNEF forecast](https://news.bloombergtax.com/financial-accounting/data-centers-on-track-to-suck-up-a-fifth-of-us-power-use-by-2035) puts US data centers at 194 GW by 2035. [Same-day coverage](https://techcrunch.com/2026/07/21/data-centers-expected-to-use-4x-more-electricity-by-2035/) reports that AI could use nearly half. The model assigns roughly half of that AI capacity to Google, OpenAI, Anthropic and SpaceX, with the remainder for Microsoft, Amazon/AWS, Meta, Oracle and others. The estimated four-lab US range is about 48–55 GW. The model uses its upper end plus an assumed 30 GW across the Middle East, Europe, Canada and Asia to reach 85 GW globally. The company split and international buildout are assumptions. The low and high global cases are 55 and 130 GW. The neutral run adds 12.83 GW globally in 2027. For context, US connections reached a [reported annual record of 7.1 GW](https://news.bloombergtax.com/financial-accounting/data-centers-on-track-to-suck-up-a-fifth-of-us-power-use-by-2035). From 2028 the ceiling compounds to 85 GW at year-end 2035 and 97.78 GW at year-end 2036. The neutral fleet reaches both limits.
- **Construction.** Annual 2027 visibility is 10, 4, 2.5 and 2 GW for SpaceX, Google, OpenAI and Anthropic. The SpaceX default combines $150B cash and $51.3B Apollo equipment. At $33/W that funds 6.10 GW, leaving a $128.7B gap to the 10 GW target. The alternative funds 4.55 GW. At $55/W, OpenAI’s 2.5 GW would cost $137.5B. Its $40B spending plan uses projected burn as a proxy. The engine calculates FCF independently. Paid chip replacements take priority. Unrefreshed capacity retires. The shared silicon proxy starts at 22 GW/year and grows 12% annually.
- **Demand.** Opening enterprise and consumer spending are $40B and $25B. Two calibrated S-curves model US and international adoption. The Jevons response tops out at 1.35×. The model caps effective enterprise capture at 45% of the wage pool. The neutral run reaches 16.34% in 2036 Q4.
- **Leasing.** Anthropic’s 2.6 GW opening estimate comprises 1.6 GW outside SpaceX plus 1 GW leased. The blended rate starts at $5.5B/GW-quarter and declines by 3% per year independently of chip performance. The model assumes an unused contract allowance at opening, caps contracted payments from 2027 at $120.5B and prices spot GW separately. The three recipients’ expenses sum to SpaceX lease revenue every quarter.
- **Margins.** Base AI margins are 60%, 62%, 58% and 52% in lab order. Only AI gross profit faces open-source pressure. Quarterly non-AI sales and operating margins are $7B at 34% for SpaceX, $95B at 31.8% for Google and $28B at 2.6% for Tesla after close. The operating margins are estimates for future non-AI sales.
- **Fixed expenses.** Additional quarterly AI overhead is $4.5B for SpaceX in either mode, $4B for OpenAI and $2.5B for Anthropic. Google and Tesla margins include their fixed costs. All four labs also pay 22% of AI sales in variable operating costs.
- **Equity.** The 2.5% annual allowance uses the size of [Alphabet’s announced $84.75B program](https://www.sec.gov/Archives/edgar/data/1652044/000119312526257724/d83560dex992.htm) relative to $3.44T. The announcement included a possible $40B of at-the-market sales. [June net proceeds](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000066/googexhibit991q22026.htm) were $49.6B. The estimated issuance benchmarks for SpaceX and Anthropic are 4.1% and 5.1%, respectively, using different proceeds bases.
- **Financing and taxes.** The construction budget uses positive operating cash generation, 30% of opening cash above the buffer, debt room and equity room. The 3× borrowing limit applies to net debt relative to trailing EBITDA. To protect one quarter of cash operating costs the model issues equity first, draws debt second and reduces purchases as needed. Unpaid operating bills in extreme cases appear as separate liabilities. Apollo principal falls $2.565B quarterly over 20 quarters, with annual interest of 8.28% on the declining balance. Ordinary debt costs 6.5% annually. Cash taxes are 21% of positive profit after depreciation and losses carried forward. Only paid and delivered replacements keep aging capacity energized.
- **Merger.** Tesla contributes $45.447B of cash, $9.523B of debt and 0.4 GW once. Integration drag lasts six quarters. Terafab relief defaults to 5 GW/year (0–25). Megapack Grid Share Advantage defaults to 2 GW/year (0–10). Both operate inside the shared Earth power limit. Research edge persistence defaults to 40% and applies to every lab.

The OpenAI opening GW control preserves the 3.8 default and 10 maximum alongside 0.2 increments from 1.5. Shared URLs reject invalid values and preserve deliberate resets within a preset. Regenerate the standalone file and the preset report together after any model change.

## License and disclaimer

Copyright © 2026 Driven by Niki G / Nikolay Georgiev. All rights reserved. The source is published for viewing and audit only; see [LICENSE](LICENSE) for the permitted uses and restrictions. Third-party open-source packages listed in `package.json` keep their own MIT, ISC or OFL licenses.

The Superintelligence Simulator is an independent model. It is not affiliated with, endorsed by or sponsored by ARK Invest or any listed company. ARK’s published 81-scenario results are used only as an external public benchmark and as inspiration for the comparison. Scenario projections are not financial advice.
