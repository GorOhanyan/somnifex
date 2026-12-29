# Erazahan design — theme «Миниатюра» (owner-approved 2026-12-16)

Reference: `public/concepts/b/index.html` (open http://localhost:3000/concepts/b/index.html), plus the particle
field from `public/concepts/c/index.html` (home only). Read concept B's CSS before you start — it is the source of truth.
Owner's words about the old design: «отвратительный, колхозно, старо, плохо продуманный UX». He wants modern, abstract, beautiful.

## Idea
A contemporary museum poster / magazine. Warm paper, deep ink, big confident flat shapes that ENCODE data
(moon phase as a half-disc, 12 signs as a ring of coloured tiles, the sonnik as an open-book arch, card of the day in a lapis arch).
Chrome is quiet; colour lives in the shapes.

## Tokens (app/globals.css, already switched — use Tailwind names)
- `bg-bg` paper #F3EBDB · `bg-card` #FFFAF0 · `bg-raised` paper-2 #E8DCC5
- `text-ink` #17162B · `text-ink-2` · `text-ink-3`
- accent `candle` = cinnabar #C93A1C (`bg-candle text-on-accent`, hover `bg-candle-deep`)
- `lapis` #2342A6 · `ochre` #DFA325 — for shapes, bands, data, never for body text on paper
- Elements: fire = cinnabar, earth = ochre, air = ink, water = lapis (`ELEMENT_COLOR`, `SIGN_ELEMENT` in components/ui.tsx)
- `border-line` = hairline (12 % ink); `border-line-strong` = near-solid ink. Structural borders are **2px solid ink** (`border-2 border-ink`).
- Fonts: `font-display` = Unbounded 400–600 (headings only, weight 500), body = Onest. Tabular numbers are on globally.

## Primitives (components/ui.tsx — use them, extend locally if needed, do not edit ui.tsx)
`btnPrimary`, `btnSecondary`, `chip`, `chipOn`, `input`, `card`, `link`, `ButtonLink`, `PageHero`, `Section` (bands: lapis / paper2 / ink),
`Arch`, `PhaseDisc`.

## Rules
- Buttons and chips are pills (`rounded-full`), min height 48 (buttons) / 36 (chips). Inputs: 2px ink border, rounded-2xl, ochre focus ring.
- Cards: `rounded-3xl border-2 border-ink bg-card` OR flat colour blocks (`bg-raised`, `bg-lapis text-bg`, `bg-ochre`) with no border. Grids of tiles may use 4px gaps between flat blocks (poster mosaic, see concept B `.tiles`).
- NO drop shadows (remove every `shadow-[...]`), no glows, no gradients, no blur, no glass. Depth = flat colour + 2px ink lines.
- Headings: `font-display font-medium`, sentence case, sizes h1 clamp(32px,4.4vw,60px), h2 clamp(26px,3vw,40px), h3 18–22px.
- Text 16–18px, line-height 1.5, max ~60ch. Weights 400/500/600 only. No uppercase tracked labels, no italics, no emoji, no exclamation marks.
- Layout width `max-w-[1320px] px-4 sm:px-6`. Generous vertical rhythm (sections 56–88px). Asymmetric splits, not everything centred.
- Every page gets ONE abstract visual moment built in SVG/CSS that means something for that page (e.g. tarot: cards in arches; luna: phase discs strip; natal: wheel in poster colours; horoscope: sign tile in its element colour; journal: rubric shapes). Reuse concept B's shape vocabulary: circles, half-discs, arches, star polygons, rings of tiles.
- Mobile (390px) first-class: stack in reading order, tap targets ≥ 44px, primary action reachable, no horizontal scroll, text ≥ 14px.
- Motion: only `rise`/`fade` entrance, colour transitions 150ms, `prefers-reduced-motion` respected. No hover scale, no transition-all.
- Icons: lucide-react, strokeWidth 2, size 18–20, colour of text.
- Copy: Russian, short, specific. Keep all functionality, routes, data fetching and SEO metadata. Improve UX where obviously clumsy (clear primary action, fewer clicks, visible results, sensible empty/loading/error states).

## Process
- Own files only (listed in your brief). Do not edit components/ui.tsx, app/globals.css, components/Shell.tsx, components/fonts.ts — if you need a global change, write it in your final report.
- Dev server: http://localhost:3000 (already running, hot reload). Several agents share the browser pane: FIRST create your own tab with mcp__Claude_Browser__tabs_create and pass that tabId to every browser call (navigate, computer, resize_window, javascript_tool); close it at the end. Look at your pages at 1440×900 and 390×844 (resize_window with your tabId). Max ~3 screenshot rounds per page.
- Shell (header/footer) is being redesigned in parallel by another agent; ignore its look.
- `npx tsc --noEmit` must pass. No git, no chmod/chown, no package installs, do not restart servers.
- Final reply: files changed, what visual moment each page got, anything unverified.
