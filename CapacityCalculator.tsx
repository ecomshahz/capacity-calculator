"use client";

/**
 * Desert Dragon · Capacity Calculator (Next.js / React)
 * ──────────────────────────────────────────────────────────────────────────────
 * Drop-in client component. No external dependencies beyond React.
 *
 * Usage (any Next.js App Router page):
 *   import CapacityCalculator from "@/components/CapacityCalculator";
 *   export default function Page() { return <CapacityCalculator />; }
 *
 * For Pages Router, ensure the file lives outside `pages/` (e.g. `/components`)
 * and import the same way; the "use client" directive is ignored harmlessly
 * outside App Router but the component is fully client-side regardless.
 *
 * Styles are emitted via <style jsx> so there's no CSS module, Tailwind, or
 * global stylesheet dependency. Everything is namespaced under `.calc`.
 *
 * Calculation reference (see CONSTANTS and computeOutputs() below):
 *   IT load (kW)        = racks × kWPerRack
 *   Facility load (kW)  = IT load × PUE
 *   Annual energy (MWh) = facility load × 8760 h × utilization ÷ 1000
 *   Annual cost ($)     = annual energy × 1000 × $/kWh
 *   Carbon (t CO₂e)     = annual energy × grid factor (t/MWh)
 * Defaults: utilization 0.85, rate $0.04/kWh, KSA 0.650 / US 0.400 / EU 0.250
 * ──────────────────────────────────────────────────────────────────────────────
 */

import { useMemo, useState } from "react";

/* ------------------------------------------------------------
   Constants — single source of truth
   ------------------------------------------------------------ */
const COOLING = {
  air:       { name: "air-cooled",     pue: 1.30, maxKw: 20  },
  dtc:       { name: "direct-to-chip", pue: 1.12, maxKw: 80  },
  immersion: { name: "immersion",      pue: 1.06, maxKw: 100 },
} as const;

const GRID = { ksa: 0.650, us: 0.400, eu: 0.250 } as const;
const HOURS_PER_YEAR = 8760;
const UTILIZATION    = 0.85;
const RATE_PER_KWH   = 0.04;

type CoolingKey    = keyof typeof COOLING;
type WorkloadKey   = "colo" | "training" | "inference" | "hft";
type RedundancyKey = "n1" | "2n";

type State = {
  racks: number;
  density: number;
  cooling: CoolingKey;
  workload: WorkloadKey;
  redundancy: RedundancyKey;
};

/* ------------------------------------------------------------
   Pure functions — formulas + recommendation
   ------------------------------------------------------------ */
function computeOutputs(s: State) {
  const cool = COOLING[s.cooling];
  const itLoadKw      = s.racks * s.density;
  const facilityKw    = itLoadKw * cool.pue;
  const annualKwh     = facilityKw * HOURS_PER_YEAR * UTILIZATION;
  const annualMwh     = annualKwh / 1000;
  const annualCostUsd = annualKwh * RATE_PER_KWH;
  return {
    itLoadKw,
    facilityKw,
    totalPowerMw: facilityKw / 1000,
    pue: cool.pue,
    annualMwh,
    annualCostUsd,
    carbon: {
      ksa: annualMwh * GRID.ksa,
      us:  annualMwh * GRID.us,
      eu:  annualMwh * GRID.eu,
    },
  };
}

function buildRecommendation(s: State): string {
  const isAi = s.workload === "training" || s.workload === "inference";
  let coolReco: string, coolReason: string;
  if (s.density > 40 || (isAi && s.density > 20)) {
    coolReco = "immersion-cooled";
    coolReason = "At this rack density, immersion cooling is required to maintain GPU thermal envelopes and protect hardware investment.";
  } else if (s.density > 20) {
    coolReco = "direct-to-chip";
    coolReason = "At this rack density, direct-to-chip liquid cooling delivers the right thermal headroom without the complexity of full immersion.";
  } else {
    coolReco = "air-cooled";
    coolReason = "At this rack density, optimized air cooling deploys fastest with no liquid loop overhead.";
  }

  const needs2N = s.workload === "training" || s.workload === "hft" || s.redundancy === "2n";
  const powerReco = needs2N ? "2N" : "N+1";
  const powerNote = needs2N
    ? "2N power architecture protects training runs and trading workloads against a full path failure."
    : "N+1 power architecture meets Tier III standards for general production workloads.";

  return `Based on your inputs, we recommend a deployment of ${coolReco} pods with ${powerReco} power architecture. ${coolReason} ${powerNote}`;
}

/* ------------------------------------------------------------
   Formatters
   ------------------------------------------------------------ */
const fmtInt = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtMw  = (n: number) => n.toFixed(2) + " MW";
const fmtUsd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const fmtCo2 = (n: number) => fmtInt(n) + " t CO₂e";

/* ------------------------------------------------------------
   Component
   ------------------------------------------------------------ */
export default function CapacityCalculator() {
  const [state, setState] = useState<State>({
    racks: 50,
    density: 65,
    cooling: "immersion",
    workload: "training",
    redundancy: "n1",
  });

  const out  = useMemo(() => computeOutputs(state), [state]);
  const reco = useMemo(() => buildRecommendation(state), [state]);

  const racksPct = ((state.racks - 1) / (1500 - 1)) * 100;
  const usPct = (out.carbon.us / out.carbon.ksa) * 100;
  const euPct = (out.carbon.eu / out.carbon.ksa) * 100;

  const set = <K extends keyof State>(key: K, value: State[K]) =>
    setState((s) => ({ ...s, [key]: value }));

  return (
    <main className="calc" aria-labelledby="calc-title">
      <p className="calc__eyebrow">Capacity Calculator</p>
      <h1 className="calc__title" id="calc-title">Size your deployment.</h1>
      <p className="calc__lede">A reference estimate for your team&apos;s planning. We&apos;ll follow up with a precision quote tailored to site, workload, and timing.</p>

      <div className="calc__grid">

        {/* Inputs */}
        <section className="calc-card" aria-label="Deployment inputs">
          <header className="calc-card__head">
            <h2 className="calc-card__title">Your deployment</h2>
            <p className="calc-card__sub">Adjust the inputs. Numbers update live.</p>
          </header>

          <div className="field">
            <div className="field__label-row">
              <label className="field__label" htmlFor="racks">Number of racks</label>
              <span className="field__value">{fmtInt(state.racks)}</span>
            </div>
            <input
              id="racks"
              className="slider"
              type="range"
              min={1}
              max={1500}
              value={state.racks}
              onChange={(e) => set("racks", Number(e.target.value))}
              style={{ ["--p" as string]: `${racksPct}%` }}
            />
            <div className="slider-bounds"><span>1</span><span>1,500</span></div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="density">Power density per rack</label>
            <div style={{ height: 10 }} />
            <select
              id="density"
              className="select"
              value={state.density}
              onChange={(e) => set("density", Number(e.target.value))}
            >
              <option value={8}>8 kW (Traditional)</option>
              <option value={20}>20 kW (Modern)</option>
              <option value={40}>40 kW (High-density)</option>
              <option value={65}>65 kW (AI inference)</option>
              <option value={100}>100 kW (AI training)</option>
            </select>
          </div>

          <div className="field" role="radiogroup" aria-label="Cooling preference">
            <label className="field__label">Cooling preference</label>
            <div style={{ height: 10 }} />
            <div className="radio-stack">
              {([
                ["air",       "Air-cooled",     "Up to 20 kW · PUE 1.30 · Fastest deploy"],
                ["dtc",       "Direct-to-Chip", "Up to 80 kW · PUE 1.12 · Liquid where it matters"],
                ["immersion", "Immersion",      "Up to 100 kW · PUE 1.06 · Zero water consumption"],
              ] as const).map(([value, name, desc]) => (
                <label
                  key={value}
                  className={"radio-card" + (state.cooling === value ? " is-on" : "")}
                  onClick={() => set("cooling", value)}
                >
                  <span className="dot" aria-hidden="true" />
                  <span className="body">
                    <span className="name">{name}</span>
                    <span className="desc">{desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="workload">Workload type</label>
            <div style={{ height: 10 }} />
            <select
              id="workload"
              className="select"
              value={state.workload}
              onChange={(e) => set("workload", e.target.value as WorkloadKey)}
            >
              <option value="colo">General colocation</option>
              <option value="training">AI training</option>
              <option value="inference">AI inference</option>
              <option value="hft">High-frequency trading</option>
            </select>
          </div>

          <div className="field" role="radiogroup" aria-label="Redundancy">
            <label className="field__label">Redundancy</label>
            <div style={{ height: 10 }} />
            <div className="radio-row">
              {([
                ["n1", "N+1", "Tier III standard. One spare component per system."],
                ["2n", "2N",  "Tier IV-class. Fully duplicated power paths."],
              ] as const).map(([value, title, desc]) => (
                <label
                  key={value}
                  className={"radio-tile" + (state.redundancy === value ? " is-on" : "")}
                  onClick={() => set("redundancy", value)}
                >
                  <div className="tile-title">{title}</div>
                  <div className="tile-desc">{desc}</div>
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* Results */}
        <section className="results" aria-live="polite">
          <div className="kpi-grid">
            <div className="kpi">
              <div className="kpi__label">Total Power</div>
              <div className="kpi__value">{fmtMw(out.totalPowerMw)}</div>
              <div className="kpi__sub">{fmtInt(out.facilityKw)} kW facility load</div>
            </div>
            <div className="kpi">
              <div className="kpi__label">Annualized PUE</div>
              <div className="kpi__value">{out.pue.toFixed(2)}</div>
              <div className="kpi__sub">Among the lowest in operation</div>
            </div>
            <div className="kpi">
              <div className="kpi__label">Annual Energy</div>
              <div className="kpi__value">{fmtInt(out.annualMwh)} MWh</div>
              <div className="kpi__sub">At 85% utilization</div>
            </div>
            <div className="kpi">
              <div className="kpi__label">Estimated Annual Cost</div>
              <div className="kpi__value">{fmtUsd(out.annualCostUsd)}</div>
              <div className="kpi__sub">At KSA reference rate $0.04/kWh</div>
            </div>
          </div>

          <div className="reco">
            <div className="reco__icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M12 2l2.39 6.95L21 10l-5.5 4.36L17.27 22 12 18.27 6.73 22l1.77-7.64L3 10l6.61-1.05L12 2z" fill="currentColor"/>
              </svg>
            </div>
            <div>
              <p className="reco__title">Our recommendation</p>
              <p className="reco__body">{reco}</p>
            </div>
          </div>

          <div className="carbon">
            <div className="carbon__head">Carbon comparison · annual</div>
            <div className="bar">
              <div className="bar__row"><span>At a Desert Dragon (KSA grid mix)</span><span className="val">{fmtCo2(out.carbon.ksa)}</span></div>
              <div className="bar__track"><div className="bar__fill" style={{ width: "100%" }} /></div>
            </div>
            <div className="bar">
              <div className="bar__row"><span>If deployed at a US average facility</span><span className="val">{fmtCo2(out.carbon.us)}</span></div>
              <div className="bar__track"><div className="bar__fill bar__fill--dim" style={{ width: usPct.toFixed(1) + "%" }} /></div>
            </div>
            <div className="bar">
              <div className="bar__row"><span>If deployed at an EU average facility</span><span className="val">{fmtCo2(out.carbon.eu)}</span></div>
              <div className="bar__track"><div className="bar__fill bar__fill--dim" style={{ width: euPct.toFixed(1) + "%" }} /></div>
            </div>
            <p className="carbon__note">Reference grid factors. KSA factor improves as renewable integration scales through 2029.</p>
          </div>

          <div className="actions">
            <button type="button" className="btn btn--primary" onClick={() => { window.location.hash = "#contact"; }}>Get a precision quote →</button>
            <button type="button" className="btn btn--ghost" onClick={() => alert("Detailed calculator: link to the engineering-grade tool here.")}>Open detailed calculator</button>
          </div>
          <p className="calc__footnote">Reference estimate for planning. We respond to qualified RFPs with site-specific pricing within one business day.</p>
        </section>
      </div>

      {/* ------------------------------------------------------------
          Styles (Desert Dragon palette, namespaced under .calc)
          ------------------------------------------------------------ */}
      <style jsx>{`
        .calc {
          --c-teal: #109F7E;
          --c-teal-hi: #55b198;
          --c-navy: #104674;
          --c-navy-deep: #0c3455;
          --c-border: #124875;
          --c-bg: #FFFFFF;
          --c-bg-2: #EDF4F7;
          --c-bg-3: #DCE7EE;
          --c-line: #D5E1E9;
          --c-line-2: #B7C7D3;
          --c-text: #0c3455;
          --c-text-dim: #4B5C70;
          --c-text-mute: #7B8A99;
          --c-tint: #E8F2EE;
          --grad: linear-gradient(135deg, #109F7E 0%, #104674 100%);
          --grad-90: linear-gradient(90deg, #109F7E 0%, #104674 100%);

          max-width: 1200px;
          margin: 0 auto;
          padding: 64px 24px 96px;
          color: var(--c-text);
          font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          line-height: 1.5;
        }
        .calc__eyebrow { font-size: 12px; letter-spacing: .22em; text-transform: uppercase; font-weight: 700; color: var(--c-teal); margin: 0 0 14px; }
        .calc__title { font-size: clamp(34px, 5vw, 56px); font-weight: 700; letter-spacing: -0.02em; margin: 0 0 18px; line-height: 1.05; color: var(--c-navy-deep); }
        .calc__lede { font-size: 17px; color: var(--c-text-dim); max-width: 640px; margin: 0 0 40px; }

        .calc__grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 28px; }
        @media (max-width: 960px) {
          .calc { padding: 40px 18px 64px; }
          .calc__grid { grid-template-columns: 1fr; gap: 20px; }
        }

        .calc-card { background: var(--c-bg); border: 1px solid var(--c-line); border-radius: 20px; padding: 30px; box-shadow: 0 1px 2px rgba(12,52,85,.06); }
        @media (max-width: 600px) { .calc-card { padding: 22px; border-radius: 15px; } }
        .calc-card__head { margin-bottom: 22px; }
        .calc-card__title { font-size: 20px; font-weight: 700; margin: 0 0 6px; color: var(--c-navy-deep); letter-spacing: -0.01em; }
        .calc-card__sub { color: var(--c-text-mute); font-size: 14px; margin: 0; }

        .field { margin-top: 22px; }
        .field__label-row { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 10px; }
        .field__label { font-size: 14px; font-weight: 600; color: var(--c-text); }
        .field__value { font-size: 18px; font-weight: 700; color: var(--c-teal); font-variant-numeric: tabular-nums; }

        .slider { width: 100%; -webkit-appearance: none; appearance: none; background: transparent; }
        .slider::-webkit-slider-runnable-track { height: 6px; border-radius: 999px; background: linear-gradient(to right, var(--c-teal) 0%, var(--c-navy) var(--p,0%), var(--c-bg-3) var(--p,0%)); }
        .slider::-moz-range-track { height: 6px; border-radius: 999px; background: linear-gradient(to right, var(--c-teal) 0%, var(--c-navy) var(--p,0%), var(--c-bg-3) var(--p,0%)); }
        .slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 22px; height: 22px; border-radius: 50%; background: #fff; border: 2px solid var(--c-teal); margin-top: -8px; cursor: pointer; box-shadow: 0 2px 6px rgba(12,52,85,.18); }
        .slider::-moz-range-thumb { width: 22px; height: 22px; border-radius: 50%; background: #fff; border: 2px solid var(--c-teal); cursor: pointer; box-shadow: 0 2px 6px rgba(12,52,85,.18); }
        .slider-bounds { display: flex; justify-content: space-between; color: var(--c-text-mute); font-size: 12px; margin-top: 6px; font-variant-numeric: tabular-nums; }

        .select { width: 100%; padding: 14px 16px; border-radius: 12px; border: 1px solid var(--c-line-2); background: #fff; color: var(--c-text); font-size: 15px; font-weight: 500; font-family: inherit; appearance: none; background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'><path fill='%234B5C70' d='M6 8 0 0h12z'/></svg>"); background-repeat: no-repeat; background-position: right 16px center; background-size: 10px; cursor: pointer; transition: border-color .15s ease, box-shadow .15s ease; }
        .select:hover { border-color: var(--c-teal); }
        .select:focus-visible { outline: none; border-color: var(--c-teal); box-shadow: 0 0 0 4px rgba(16,159,126,.15); }

        .radio-stack { display: flex; flex-direction: column; gap: 10px; }
        .radio-card { display: flex; align-items: flex-start; gap: 14px; padding: 14px 16px; border: 1px solid var(--c-line-2); border-radius: 12px; cursor: pointer; transition: border-color .15s ease, background .15s ease, box-shadow .15s ease; }
        .radio-card:hover { border-color: var(--c-teal); background: var(--c-tint); }
        .radio-card .dot { flex: 0 0 18px; height: 18px; margin-top: 3px; border-radius: 50%; border: 2px solid var(--c-line-2); position: relative; transition: border-color .15s ease; }
        .radio-card.is-on { border-color: var(--c-teal); background: var(--c-tint); box-shadow: 0 0 0 1px var(--c-teal) inset; }
        .radio-card.is-on .dot { border-color: var(--c-teal); }
        .radio-card.is-on .dot::after { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: var(--c-teal); }
        .radio-card .body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .radio-card .name { font-weight: 600; font-size: 15px; color: var(--c-text); }
        .radio-card .desc { font-size: 13px; color: var(--c-text-mute); }

        .radio-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        @media (max-width: 480px) { .radio-row { grid-template-columns: 1fr; } }
        .radio-tile { padding: 16px; border: 1px solid var(--c-line-2); border-radius: 12px; cursor: pointer; transition: border-color .15s ease, background .15s ease, box-shadow .15s ease; }
        .radio-tile:hover { border-color: var(--c-teal); background: var(--c-tint); }
        .radio-tile.is-on { border-color: var(--c-teal); background: var(--c-tint); box-shadow: 0 0 0 1px var(--c-teal) inset; }
        .radio-tile .tile-title { font-weight: 700; font-size: 15px; color: var(--c-navy-deep); margin-bottom: 4px; }
        .radio-tile .tile-desc { font-size: 12.5px; color: var(--c-text-mute); }

        .results { display: flex; flex-direction: column; gap: 20px; }

        .kpi-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0; border: 1px solid var(--c-line); border-radius: 20px; overflow: hidden; background: var(--c-bg); box-shadow: 0 1px 2px rgba(12,52,85,.06); }
        @media (max-width: 480px) { .kpi-grid { grid-template-columns: 1fr; } }
        .kpi { padding: 22px 24px; border-bottom: 1px solid var(--c-line); }
        .kpi:nth-child(odd) { border-right: 1px solid var(--c-line); }
        @media (max-width: 480px) { .kpi:nth-child(odd) { border-right: 0; } }
        .kpi:nth-last-child(-n+2) { border-bottom: 0; }
        @media (max-width: 480px) { .kpi:last-child { border-bottom: 0; } .kpi:nth-last-child(2) { border-bottom: 1px solid var(--c-line); } }
        .kpi__label { font-size: 11.5px; letter-spacing: .18em; text-transform: uppercase; color: var(--c-text-mute); font-weight: 600; margin-bottom: 6px; }
        .kpi__value { font-size: clamp(26px, 3vw, 32px); font-weight: 700; color: var(--c-navy-deep); letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
        .kpi__sub { font-size: 13px; color: var(--c-text-mute); margin-top: 6px; }

        .reco { background: var(--c-bg); border: 1px solid var(--c-line); border-radius: 20px; padding: 22px 24px; display: flex; gap: 14px; align-items: flex-start; box-shadow: 0 1px 2px rgba(12,52,85,.06); }
        .reco__icon { flex: 0 0 36px; height: 36px; background: var(--grad); border-radius: 10px; display: grid; place-items: center; color: #fff; box-shadow: 0 4px 12px rgba(16,159,126,.30); }
        .reco__title { font-size: 16px; font-weight: 700; color: var(--c-navy-deep); margin: 0 0 4px; }
        .reco__body { font-size: 14.5px; color: var(--c-text-dim); margin: 0; }

        .carbon { background: var(--c-bg); border: 1px solid var(--c-line); border-radius: 20px; padding: 22px 24px; box-shadow: 0 1px 2px rgba(12,52,85,.06); }
        .carbon__head { font-size: 11.5px; letter-spacing: .18em; text-transform: uppercase; color: var(--c-text-mute); font-weight: 600; margin-bottom: 14px; }
        .bar { margin-top: 14px; }
        .bar__row { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; color: var(--c-text); margin-bottom: 6px; }
        .bar__row .val { font-weight: 600; color: var(--c-text-dim); font-variant-numeric: tabular-nums; }
        .bar__track { height: 6px; border-radius: 999px; background: var(--c-bg-3); overflow: hidden; }
        .bar__fill { height: 100%; border-radius: 999px; background: var(--grad-90); transition: width .4s cubic-bezier(.4,0,.2,1); }
        .bar__fill--dim { background: linear-gradient(90deg, #A8C2CF, #C5D4DE); }
        .carbon__note { font-size: 12.5px; color: var(--c-text-mute); margin: 18px 0 0; }

        .actions { display: grid; grid-template-columns: 1.4fr 1fr; gap: 12px; margin-top: 6px; }
        @media (max-width: 480px) { .actions { grid-template-columns: 1fr; } }
        .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 14px 20px; border-radius: 12px; font-size: 15px; font-weight: 600; cursor: pointer; transition: transform .15s ease, box-shadow .3s ease, filter .3s ease; font-family: inherit; border: 1px solid transparent; }
        .btn--primary { background: var(--grad); color: #fff; box-shadow: 0 6px 18px rgba(16,159,126,.32); }
        .btn--primary:hover { transform: translateY(-1px); box-shadow: 0 10px 26px rgba(12,52,85,.32); filter: brightness(1.05); }
        .btn--ghost { background: #fff; color: var(--c-navy-deep); border-color: var(--c-line-2); }
        .btn--ghost:hover { border-color: var(--c-teal); color: var(--c-teal); }

        .calc__footnote { font-size: 12.5px; color: var(--c-text-mute); margin-top: 14px; }
      `}</style>
    </main>
  );
}
