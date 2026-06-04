# Capacity Calculator — Formula Specification

This document is the engineering spec for the calculator. Everything below
is also implemented identically in `nanolite.html`, `desert-dragon.html`,
and `CapacityCalculator.tsx` — those files are the executable source of truth.

---

## 1. Constants

```ts
HOURS_PER_YEAR = 8760           // hours in a year
UTILIZATION    = 0.85           // 85% average facility utilization
RATE_PER_KWH   = 0.04           // USD, KSA reference electricity rate
```

### Cooling profiles

| Key         | Display name     | PUE  | Max kW/rack |
|-------------|------------------|------|-------------|
| `air`       | Air-cooled       | 1.30 | 20          |
| `dtc`       | Direct-to-Chip   | 1.12 | 80          |
| `immersion` | Immersion        | 1.06 | 100         |

### Grid emission factors (tonnes CO₂e per MWh)

| Region | Factor |
|--------|--------|
| KSA    | 0.650  |
| US     | 0.400  |
| EU     | 0.250  |

---

## 2. Inputs

| Input          | Type       | Allowed values                                                     | Default     |
|----------------|------------|--------------------------------------------------------------------|-------------|
| `racks`        | integer    | 1 – 1,500                                                          | 50          |
| `density`      | integer kW | 8, 20, 40, 65, 100                                                 | 65          |
| `cooling`      | enum       | `air`, `dtc`, `immersion`                                          | `immersion` |
| `workload`     | enum       | `colo`, `training`, `inference`, `hft`                             | `training`  |
| `redundancy`   | enum       | `n1`, `2n`                                                         | `n1`        |

---

## 3. Output formulas

Given the inputs above and the cooling profile's PUE:

```
itLoadKw       = racks × density
facilityKw     = itLoadKw × PUE
totalPowerMw   = facilityKw ÷ 1000
annualKwh      = facilityKw × HOURS_PER_YEAR × UTILIZATION
annualMwh      = annualKwh ÷ 1000
annualCostUsd  = annualKwh × RATE_PER_KWH

carbonKsaT     = annualMwh × 0.650
carbonUsT      = annualMwh × 0.400
carbonEuT      = annualMwh × 0.250
```

### Worked reference example

Inputs: `racks=50`, `density=65`, `cooling=immersion` (PUE 1.06).

```
itLoadKw      = 50 × 65                       = 3,250 kW
facilityKw    = 3,250 × 1.06                  = 3,445 kW
totalPowerMw  = 3,445 ÷ 1000                  = 3.44 MW         ✓
annualKwh     = 3,445 × 8760 × 0.85           = 25,651,470 kWh
annualMwh     = 25,651,470 ÷ 1000             = 25,651 MWh      ✓
annualCostUsd = 25,651,470 × 0.04             = $1,026,059      ✓
carbonKsaT    = 25,651 × 0.650                = 16,673 t CO₂e   ✓
carbonUsT     = 25,651 × 0.400                = 10,261 t CO₂e   ✓
carbonEuT     = 25,651 × 0.250                = 6,413  t CO₂e   ✓
```

---

## 4. Display formatting

| Field           | Format                                                      |
|-----------------|-------------------------------------------------------------|
| Total Power     | `3.44 MW` — 2 decimals, " MW" suffix                        |
| Facility load   | `3,445 kW facility load` — integer with thousands separator |
| PUE             | `1.06` — 2 decimals                                         |
| Annual Energy   | `25,651 MWh` — integer with thousands separator             |
| Annual Cost     | `$1,026,059` — `$` prefix, integer with thousands separator |
| Carbon          | `16,673 t CO₂e` — integer with thousands separator          |

All formatting uses `Math.round()` → `toLocaleString("en-US")`.

---

## 5. Recommendation logic (deterministic)

### Cooling recommendation
```
isAi = workload === "training" OR workload === "inference"

if density > 40 OR (isAi AND density > 20):
    recommend "immersion-cooled"
    reason = "At this rack density, immersion cooling is required to maintain
              GPU thermal envelopes and protect hardware investment."

else if density > 20:
    recommend "direct-to-chip"
    reason = "At this rack density, direct-to-chip liquid cooling delivers
              the right thermal headroom without the complexity of full immersion."

else:
    recommend "air-cooled"
    reason = "At this rack density, optimized air cooling deploys fastest
              with no liquid loop overhead."
```

### Power architecture recommendation
```
needs2N = workload === "training" OR workload === "hft" OR redundancy === "2n"

if needs2N:
    recommend "2N"
    note = "2N power architecture protects training runs and trading workloads
            against a full path failure."

else:
    recommend "N+1"
    note = "N+1 power architecture meets Tier III standards for general
            production workloads."
```

### Output sentence
```
"Based on your inputs, we recommend a deployment of {cooling} pods with
 {power} power architecture. {coolingReason} {powerNote}"
```

---

## 6. Carbon bar widths

The bars are scaled relative to the KSA value (always shown at 100%):

```
ksaWidth = 100%
usWidth  = (carbonUsT  / carbonKsaT) × 100   →  ≈ 61.5% (constant ratio)
euWidth  = (carbonEuT  / carbonKsaT) × 100   →  ≈ 38.5% (constant ratio)
```

The KSA bar uses the brand gradient; US and EU use a desaturated grey gradient.

---

## 7. Implementations in this repo

| File                       | Stack                | Lines |
|----------------------------|----------------------|-------|
| `nanolite.html`            | Static HTML/CSS/JS   | ~520  |
| `desert-dragon.html`       | Static HTML/CSS/JS   | ~520  |
| `CapacityCalculator.tsx`   | Next.js / React      | ~360  |

The two pure functions any port must preserve:

```ts
computeOutputs(state)        // returns all KPI + carbon numbers
buildRecommendation(state)   // returns the recommendation string
```

If the developer changes anything outside those two functions, the math will
remain identical.
