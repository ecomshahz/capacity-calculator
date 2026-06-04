# Capacity Calculator

A self-contained reference sizing tool for data center deployments. Two brand themes ship side-by-side; pick the one that matches your site.

**Live preview:** https://ecomshahz.github.io/capacity-calculator/

## Files

| File | Brand | Palette |
|---|---|---|
| `nanolite.html` | NanoLite | Navy · Blue · Cyan on white |
| `desert-dragon.html` | Desert Dragon | Teal · Navy on light blue-grey |
| `index.html` | Landing page linking to both | — |

Each calculator HTML is **fully self-contained** — markup, styles, and logic in one file. Open it in any browser; no build step.

## Inputs

- Number of racks (slider, 1–1,500)
- Power density per rack (8 / 20 / 40 / 65 / 100 kW)
- Cooling preference (air / direct-to-chip / immersion)
- Workload type (colocation / AI training / AI inference / HFT)
- Redundancy (N+1 / 2N)

## Outputs

- Total power (MW) and facility load (kW)
- Annualized PUE
- Annual energy (MWh) at 85% utilization
- Estimated annual cost at $0.04/kWh KSA reference rate
- Carbon comparison vs US and EU grid averages
- Input-driven cooling + power architecture recommendation

## Formulas

```
IT load (kW)        = racks × kWPerRack
Facility load (kW)  = IT load × PUE
Annual energy (MWh) = facility load × 8760 h × 0.85 ÷ 1000
Annual cost ($)     = annual energy × 1000 × $0.04
Carbon (t CO₂e)     = annual energy × grid factor
```

Grid factors (t CO₂e per MWh): KSA 0.650 · US 0.400 · EU 0.250.

## Integration

Three integration paths, documented in the comment header of each calculator file:

1. **Drop-in iframe** — zero changes to the host site
2. **Inline embed** — copy the `<main>`, `<style>`, and `<script>` blocks. CSS is namespaced under `.calc`
3. **Component port** — `computeOutputs()` and `buildRecommendation()` are the only two pure functions you need

## For developers integrating this

- **Developer handoff:** [`HANDOFF.md`](./HANDOFF.md) — recommended integration path for Next.js, no Vercel access required
- **Formula spec:** [`FORMULAS.md`](./FORMULAS.md) — every constant, formula, and recommendation rule written out
- **React component:** [`CapacityCalculator.tsx`](./CapacityCalculator.tsx) — Next.js drop-in, no dependencies beyond React

## License

MIT.
