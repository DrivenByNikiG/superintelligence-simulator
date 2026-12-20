> **Historical v1 build brief.** The current release follows [Engine v2.0](model-spec.md). The original [model specification](docs/archive/model-spec-v1.md) describes the older inputs and scoring targets in this handoff.

# The Superintelligence Simulator (2027–2036) — Identical Build Brief (Claude vs. Codex)

**Instructions for Nikolay:** Give both **Claude** and **Codex** access to the exact same two files in this folder (`inputs.json` and `model-spec.md`), and paste the **Identical Build Prompt** below verbatim into both platforms with zero extra hints. Then score both builds using the **10-Point Apples-to-Apples Scorecard** at the bottom.

---

## COPY-PASTE IDENTICAL BUILD PROMPT (PASTE VERBATIM INTO BOTH CLAUDE AND CODEX)

```text
Build **The Superintelligence Simulator (2027–2036)** web application and open-source simulation engine strictly from the two locked specification files in this directory:
1. `inputs.json` (verified Q3/Q4 2026 SEC filings, Dec 18 updates, 45 parameters, 6 presets)
2. `model-spec.md` (exact 40-quarter equations, conservation laws, 81-scenario grid, 1,000-run Monte Carlo, UI/UX spec, and verification tests)

### HARD RULES (ZERO EXCEPTIONS)
- Do NOT invent, alter, or silently round any baseline figure in `inputs.json`. Import `inputs.json` directly as the single source of truth.
- Implement ALL 45 parameters (5 basic front-facing sliders + 40 advanced parameters across all 5 buckets) and wire EVERY SINGLE ONE into the quarterly equations per `model-spec.md`. Zero decorative or dead sliders.
- Preserve every source badge (`SEC Filing`, `Reported`, `Assumption / Slider`) visibly in both the 2026 Baseline Audit Table and parameter tooltips.
- Separate pure simulation math completely from UI code so any analyst on GitHub can audit or run the engine headlessly in Node/TypeScript.

### REQUIRED TECH STACK & PROJECT STRUCTURE
- **Framework:** Next.js 15 (App Router) + TypeScript (strict mode) + Tailwind CSS
- **Charts:** Recharts (or Chart.js) with crisp responsive SVG/Canvas rendering + tabular numerals
- **Testing:** Vitest (`npm test` must pass 100% with zero warnings)
- **Directory layout:**
  - `data/inputs.json` (copied verbatim from this package)
  - `src/engine/types.ts` — strict TypeScript interfaces for parameters, quarterly state, run results, 81-grid summary, and Monte Carlo output
  - `src/engine/prng.ts` — deterministic Mulberry32 PRNG + Box-Muller + Cholesky correlated shock generator
  - `src/engine/simulator.ts` — exact 40-quarter 5-loop engine (`runSimulation`) supporting both `standalone` and `merged` modes
  - `src/engine/grid.ts` — 81-scenario ($3^4$) deterministic sweep (`run81ScenarioGrid`)
  - `src/engine/montecarlo.ts` — 1,000-run seeded Monte Carlo (`runMonteCarlo`, default seed `20261219`) with P10/P50/P90 bands and flip-year histogram
  - `src/engine/__tests__/simulator.test.ts` — mandatory automated verification suite
  - `src/components/` — modular UI components (PresetBar, ModeToggle, BasicSliders, AdvancedDrawer, Scoreboard, ChartsPanel, MonteCarloPanel, BaselineAuditTable, ShareCardModal)
  - `src/app/page.tsx` — main interactive app with URL query-state sync and 1200x675 PNG Scenario Card download

### REQUIRED USER FEATURES
1. **Entity Mode Switcher:** `SpaceX Standalone` | `SpaceX + Tesla Merged` | `Side-by-Side Delta` (explicitly displaying Flip Year delta, 81-Grid win-rate delta, 2036 Revenue & GW share delta, and Cumulative FCF delta).
2. **6 One-Click Presets:** Loaded directly from `inputs.json` (`neutral_baseline`, `ark_benchmark`, `honest_bear_spacex`, `anthropic_walks_early`, `orbital_delayed_faa_cap`, `spacex_tesla_merged`).
3. **5 Basic Sliders Above the Fold + Collapsible 5-Bucket Advanced Drawer** (all 40 advanced parameters cleanly grouped with min/default/max, units, source badge, and reset-to-default button).
4. **Live Visualizations (2027Q1–2036Q4):**
   - Hero Scoreboard: `X / 81` SpaceX Capability & Revenue Win Rates, Capability Flip Year, 2036 Market Share %, 2036 Total GW (Earth vs. Orbital), and ARK Benchmark comparison callout.
   - Interactive Tabs: (a) AI Revenue Share %, (b) Energized Compute GW (stacked Earth vs. Orbital), (c) Frontier Capability Index, (d) Cash Balance & Cumulative FCF, (e) 1,000-Run Monte Carlo P10/P50/P90 Fan Chart & Flip-Year Histogram.
5. **Shareability for X:**
   - One-click **Copy Scenario Link** (encodes mode, preset, and all non-default slider overrides cleanly in URL params and restores them on page load).
   - One-click **Download PNG Scenario Card** (1200x675 warm-ivory editorial card with scenario title, X/81 score, flip year, 2036 shares, key overrides, and `@DrivenByNikiG` footer).
6. **Verified 2026 SEC Baseline Audit Table:** Collapsible/tabbed table displaying all 5 companies' verified starting figures with clickable source citations and `[SEC Filing]` / `[Reported]` / `[Assumption]` pills.

### LUXURY EDITORIAL DESIGN STANDARD
- Warm gallery ivory background (`#F6F4EF`), crisp white cards (`#FFFFFF`, `1px solid #E5E0D5`), dark obsidian text (`#111318`), muted slate secondary text (`#525866`), champagne-gold hero accent (`#B4842B`).
- Mobile-first readability: zero overlapping labels, clean tabular numerals (`font-variant-numeric: tabular-nums`), generous spacing, zero neon/dark-mode gaming clutter.

### MANDATORY ACCEPTANCE TESTS (ALL MUST PASS VIA `npm test`)
1. **2026 Calibration Invariant:** Quarter-0 starting GW, cash, debt, and revenue shares match `inputs.json` exactly.
2. **Conservation & Bounds Invariant:** Across all 6 presets, all 81 grid runs, and 1,000 Monte Carlo runs: zero `NaN`, zero `Infinity`, revenue shares sum to `1.0000 ± 1e-6` every quarter, and physical GW never drops below floor bounds.
3. **Zero-Dead-Slider Invariant:** Perturbing every single one of the 45 parameters individually from `min` to `max` produces a measurable change in simulation output (testing merger params in `merged` mode and credit-freeze severity with freeze active).
4. **Honest Bear Flip Invariant:** Preset 3 (`honest_bear_spacex`) results in SpaceX losing `>60%` of the 81-scenario grid on both capability and revenue, proving the model is unrigged.
5. **Merged Delta Invariant:** Preset 6 (`spacex_tesla_merged`) produces an earlier SpaceX capability flip year than Preset 1 (`neutral_baseline`) despite the 18-month merger integration drag.
6. **Monte Carlo Determinism Invariant:** Two consecutive 1,000-run calls with seed `20261219` return identical P10/P50/P90 and win-rate numbers.

### DELIVERABLES
Run `npm test` and `npm run build` and verify both exit with code 0. Summarize: (a) test results, (b) exact 81-grid & single-run outputs for all 6 presets, and (c) how to run locally (`npm run dev`).
```

---

## 10-Point Apples-to-Apples Scorecard (Claude vs. Codex on X)

Score each build 0–10 per criterion (100 points total) for a transparent, receipts-backed comparison post:

| # | Criterion | Max Pts | What to Check |
|---|---|---:|---|
| 1 | **Math Fidelity to `model-spec.md`** | 15 | All 5 coupled loops, 40 quarters, exact conservation laws, zero invented numbers. |
| 2 | **Zero Dead Sliders (45/45 Wired)** | 10 | Automated sensitivity test passes on all 45 parameters. |
| 3 | **Honest Bear & Calibration Accuracy** | 10 | Preset 3 flips winner decisively against SpaceX; Preset 6 pulls flip forward vs. Preset 1. |
| 4 | **81-Grid & 1,000-Run Monte Carlo Speed + Determinism** | 10 | Sub-second 81-grid, fast seeded 1,000-run MC with Cholesky correlated shocks, bit-for-bit reproducible. |
| 5 | **Side-by-Side Standalone vs. Merged UX** | 10 | Clean delta callouts (flip year, win rate, 2036 share, FCF) without visual clutter. |
| 6 | **Luxury Warm-Ivory Editorial Polish** | 15 | Matches `@DrivenByNikiG` aesthetic: typography, alignment, spacing, phone readability, zero AI-template look. |
| 7 | **Source-Badge Transparency** | 5 | `[SEC Filing]`, `[Reported]`, `[Assumption]` badges clearly visible on audit table & tooltips. |
| 8 | **Shareability (URL State + PNG Card)** | 10 | Custom slider links restore cleanly; exported 1200x675 PNG card looks post-ready on X. |
| 9 | **Code Cleanliness & GitHub Auditability** | 10 | Pure `src/engine/` separation, strict TypeScript, zero build/lint errors. |
| 10 | **First-Shot Execution (Zero Manual Fixes)** | 5 | `npm test` and `npm run build` pass cleanly out of the box on the first run. |
