# DESIGN.md: Copydesk

The review UI in `web/` has one job: a person checks AI-written product copy before it ships. It should feel calm and easy to read: few boxes, generous space, one obvious next action. Tokens live in `web/src/styles.css`; components use the Tailwind names below, never raw colors.

## Concept

An editor's desk. The batch sits on the left; the product being reviewed fills the rest. Two ideas carry it:

- **Pencil vs ink.** AI text that is not accepted is set in `pencil` under the line "Not accepted. Do not publish this text."; accepted copy is set in ink (`ink-900`) under "Accepted copy". Color is never the only channel.
- **Proof marks.** The exact words a rule flagged carry a wavy underline in place: `oxblood-600` for errors, `saffron-600` for warnings. Overlapping flags merge into one mark that names every rule.

The copy itself (SEO title and description) is set in a serif, so the shopper-facing text reads as the document and the interface recedes.

## Journey

1. **Write copy.** First run: the batch panel says "5 products are waiting for copy." with exactly one filled button, "Write copy for all 5". The selected product explains how it works in three lines (facts only, every draft checked, failures come to you).
2. **Review.** The batch panel shows a thin progress bar, a legend ("4 accepted", "1 rejected"), a "Needs a person" block with an outline button to the product that needs a person, then the batch actions. The product opens with its title and a "Rewrite this product" outline button on one row, then the verdict ("Accepted. Ready to publish." or "Rejected. Needs a person."), a short try timeline when the AI wrote more than once, then the draft as a document, then "What we checked" with failures shown and passes folded. Product facts sit in a closed disclosure under the copy.
3. **Download.** Once every product is written, "Download results" becomes the one filled button and "Rewrite every product" drops to an outline button. Rewriting a single product is an outline control on the product title row.

There is no step tracker. The button always names the next step, and the bar shows how far along the batch is.

The brief's words "accepted" and "rejected" stay as the labels; the hint next to them says what they mean.

## Color

Warm paper neutrals, one muted blue for actions, status colors only for status. Every token is a `light-dark()` pair; values are in `styles.css`.

| Token                             | Light                     | Use                                                   |
| --------------------------------- | ------------------------- | ----------------------------------------------------- |
| `paper-0`                         | `oklch(0.977 .004 85)`    | Canvas                                                |
| `paper-1`                         | `oklch(0.996 .002 85)`    | Cards, header                                         |
| `paper-2`                         | `oklch(0.953 .006 85)`    | Hover, chips, skeletons                               |
| `rule` / `edge`                   | `0.905` / `0.62`          | Hairlines / control borders (3:1)                     |
| `ink-900` / `ink-600` / `ink-400` | `0.255` / `0.46` / `0.56` | Text, secondary text, icons only                      |
| `brand-500` / `brand-600`         | muted blue `0.47 .1 250`  | Primary button / primary hover                        |
| `brand-50` / `brand-700`          |                           | Selected product row, how-it-works icons / brand text |
| `pencil`                          | `oklch(0.44 .035 285)`    | AI text not yet accepted, and nothing else            |
| `fern-600` / `fern-50`            |                           | Accepted                                              |
| `saffron-600` / `saffron-50`      |                           | Warnings (reported, do not reject)                    |
| `oxblood-600` / `oxblood-50`      |                           | Rejected, flagged words, errors                       |

Dark is a warm charcoal (`paper-0` `oklch(0.185 .006 75)`), never blue-black. Status colors are never decorative, and status is always a glyph plus a word.

### Light and dark

The page follows the system. The header toggle (moon or sun icon, labelled "Switch to dark theme" or "Switch to light theme") flips to the opposite of what is on screen. Flipping away from the system stores the choice in `localStorage` (`color-scheme`); flipping back to what the system wants removes it, so the page follows the system again. The choice is written to `<meta name="color-scheme">` by a tiny inline script in `index.html` before first paint, and `:root` maps that meta back to the `color-scheme` property, so `light-dark()` follows it. The build (Lightning CSS) rewrites `light-dark()` for browsers that lack it.

## Type

- **Figtree** (variable, Fontsource) for the interface. Product title 24px bold; section titles 18px bold; body 15 to 16px; metadata 12 to 14px.
- **Source Serif 4** (variable, Fontsource) for the copy only: SEO title 22px semibold, description 18px at 1.75 line height, using the full width of the draft card.

Counts use tabular numerals. Sentence case everywhere; no uppercase eyebrow labels.

## Logo

An SVG master (`web/public/brand/logo.svg`): the approved folded-paper C in fixed brand blue with two paper-tone folds. `web/src/components/Logo.tsx` renders it in the header as a home link, and `scripts/export-brand.ts` exports the favicon, app icons, wordmarks and social preview from the same master. The palette is fixed so the mark keeps its identity on light and dark surfaces. No tagline in the header.

## Shape, elevation, motion

- Radius: 10px controls, 16px cards and callouts, 12px list rows. Cards are `paper-1`, `rule` border, soft `shadow-card`. Never a card inside a card.
- Buttons (`.btn`): primary (blue fill), outline (paper with a rule border), ghost. Secondary and tertiary actions are always outline buttons, never text links. 44px default, 48px for the batch action (`.btn-lg`), 36px for inline copy buttons (`.btn-sm`, `.btn-icon-sm`), 44px square icon buttons (`.btn-icon`).
- The draft's two copy actions are square icon buttons beside their field labels, with the length on the other end of the header row. The icon carries its name for screen readers and a tooltip.
- Callouts (verdict, errors): tinted `fern-50` or `oxblood-50`, no border.
- Toasts: fixed bottom stack, soft float shadow, auto-dismiss for copy feedback.
- Motion: 180ms `cubic-bezier(.2,.7,.2,1)`, zero under `prefers-reduced-motion`. Loading is a pulsing skeleton that mirrors the layout, never a centered spinner.

## Layout

```
┌ header: [mark] Copydesk ···························· (i) Demo mode   [moon] ┐
├ Batch (18rem, sticky) ┬ Product ─────────────────────────────────────────────┤
│ Products              │ Title                          [Rewrite this product] │
│ 1 product needs a…    │ verdict + what to do                                 │
│ 4 of 5 accepted.      │ try timeline (First / Try 2 / Final) when needed     │
│ ████████████░░        │ document: SEO title [copy], description [copy]       │
│ ✓ 4 accepted ✕ 1 rej. │ What we checked (fails open, passes folded)          │
│ Needs a person        │ ▸ Product facts (collapsed)                          │
│ [Review Oak Salad →]  │                                                      │
│ [Download results]    │                                                      │
│  Rewrite every…       │                                                      │
│ ─ product list ─      │                                                      │
└───────────────────────┴──────────────────────────────────────────────────────┘
```

- ≥ 1024px: two columns. Product facts are a closed `<details>` under the copy, not a third column. < 1024px: one column, picking a product scrolls to it, and an "All products" outline button returns to the list.
- The product title and "Rewrite this product" share a row from 640px up; on phones the action sits under the title so a long name is not squeezed.
- On phones the field label and its copy icon stay together; the length line wraps below them when there is no room.
- Length is plain text ("52 characters · limit 60"), not a progress meter chrome.
- 16px side gutter on phones; no horizontal scroll at 375px (tested).

## Accessibility

WCAG 2.2 AA, checked with axe in light and dark at 1280px and 375px. Skip link to the copy. 2px brand focus ring. Passing checks and product facts fold into native `<details>` (searchable with Find in page). A failed check row says "Failed", a failing warning says "Warning only", and a skipped audit says "Not run", so status never relies on colour. Copy feedback is a named Notifications region with a toast; the copy button is never disabled. The progress bar is hidden from assistive tech; the summary sentence and the legend carry the same information in words. Status is always a glyph plus a word.

## Never

Gradients, glass, glow, sparkles for AI, KPI tile grids, card-in-card, colored side borders, emoji in chrome, a third typeface, uppercase labels, text-link actions, or status shown by color alone.

## Provenance

Quiet desk pass on 3 Dec 2026 after review feedback that the three-column layout, "Show me which one", duplicate rewrite actions, inline "Copied" text, technical length meters and draft tabs still felt confusing (decision D16 in `docs/decisions.md`). Builds on the calm system in D15.

Second owner pass on 3 Dec 2026: no text-link actions, icon-only copy buttons beside their labels, a full-width description, the rewrite action on the product title row, and a batch panel split into summary, "Needs a person" and actions (D17).
