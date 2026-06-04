# Developer Handoff

For the Desert Dragon developer integrating the calculator into the Next.js site.

## TL;DR

Everything you need is in **this public repo** — no Vercel access required.

- **Live preview:** https://ecomshahz.github.io/capacity-calculator/desert-dragon.html
- **Source code:** https://github.com/ecomshahz/capacity-calculator
- **Formula spec:** [`FORMULAS.md`](./FORMULAS.md)
- **Next.js component:** [`CapacityCalculator.tsx`](./CapacityCalculator.tsx)

## Recommended integration (Next.js)

Skip the iframe. Drop the React component in directly — it ships with
self-contained styles and zero external dependencies beyond React itself.

1. Copy `CapacityCalculator.tsx` into your components directory, e.g.
   `components/CapacityCalculator.tsx`.
2. Render it on any page:
   ```tsx
   import CapacityCalculator from "@/components/CapacityCalculator";

   export default function CalculatorPage() {
     return <CapacityCalculator />;
   }
   ```
3. That's it. The styles are emitted via `<style jsx>` and namespaced under
   `.calc` — they will not collide with your site's global styles, header,
   or footer.

### Wiring the CTAs

Two buttons in the component currently have placeholder behavior:

```tsx
// "Get a precision quote" — currently scrolls to #contact
onClick={() => { window.location.hash = "#contact"; }}

// "Open detailed calculator" — currently shows an alert
onClick={() => alert("...");}
```

Swap these for whatever fits the DD site (Next.js `<Link>`, a modal, a
contact form, etc.).

## If you must use the static HTML instead

`desert-dragon.html` works as a drop-in iframe. You don't need to change
`next.config.js` unless your CSP explicitly blocks framing — Next.js does
not block same-origin or simple cross-origin iframes by default.

```tsx
<iframe
  src="https://ecomshahz.github.io/capacity-calculator/desert-dragon.html"
  style={{ width: "100%", height: 1100, border: 0 }}
  loading="lazy"
  title="Capacity Calculator"
/>
```

But the React component approach is strictly better: same render, same
styling, no extra HTTP request, no scroll quirks, no header/footer issues.

## Why no Vercel access is needed

The math is fully open in [`FORMULAS.md`](./FORMULAS.md) and in three
working implementations in this repo. There is no server-side calculation
— every value is derived from the inputs using the formulas documented.
The reference example in the spec produces the exact numbers shown in the
live preview.

## Questions

If anything in the formulas, recommendation logic, or component port needs
adjusting (different rates, different grid factors, additional inputs),
the changes are confined to two pure functions: `computeOutputs()` and
`buildRecommendation()`. Both are at the top of `CapacityCalculator.tsx`
and documented in `FORMULAS.md`.
