---
version: alpha
name: Effect-Lab-design-system
description: Dark, cinematic hub for a set of anime web-effect demos. Near-black canvas, full-bleed anime key art under a heavy gradient scrim, tight grotesk display type paired with an uppercase tracked monospace caption face, one electric-yellow accent reserved for focus and highlights.

colors:
  canvas: "#07070b"
  canvas-card: "#14141b"
  ink: "#f2efe9"
  ink-mute: "rgba(242,239,233,.55)"
  on-image: "#ffffff"
  hairline: "rgba(255,255,255,.5)"
  accent-focus: "#ffe53b"
  scrim-top: "rgba(0,0,0,.15)"
  scrim-bottom: "rgba(0,0,0,.8)"

typography:
  display-xl:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "clamp(38px, 7vw, 96px)"
    fontWeight: 700
    lineHeight: 0.92
    letterSpacing: "-0.045em"
  display-card:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "clamp(30px, 3.6vw, 48px)"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "-0.04em"
  caption-mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: 10.5px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0.08em"
    textTransform: uppercase
  index-mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: 12px
    fontWeight: 500
    letterSpacing: "0.18em"

rounded:
  card: 14px
  pill: 9999px

spacing:
  gap: 12px
  card-pad: 20px
  page-x: "clamp(18px, 4vw, 56px)"

components:
  effect-block:
    backgroundColor: "{colors.canvas-card}"
    textColor: "{colors.on-image}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-pad}"
    minHeight: "clamp(220px, 30vw, 340px)"
  go-button:
    size: 40px
    borderColor: "{colors.hairline}"
    rounded: "{rounded.pill}"
---

## Overview

Effect Lab is a menu, not a product page. Its only job is to name each effect and get the visitor into it in one click. Every block is a poster: one piece of anime key art, a number, a title, one line of mono description. The effect pages themselves each own their own look (red hand scene, white zero-gravity, dark spiral); the hub stays neutral and dark so none of them feels second to it.

## Colors

- **Canvas `#07070b`** is the only page surface.
- **Ink `#f2efe9`** is warm off-white for the title. Never pure white for body text on canvas.
- **Accent `#ffe53b`** appears only as the keyboard focus ring (and the gallery's pill). It is not a brand fill.
- Text on images always sits on the bottom scrim (`.15` → `.8` black), never on the raw art.
- Light-art blocks (Dynamic Hand, Zero Gravity) flip to dark text on a white scrim instead of darkening the art.

## Typography

Space Grotesk for display, JetBrains Mono for everything small. Display type is tightly tracked (−0.04em and tighter) and tightly leaded (< 1). Mono captions are uppercase with positive tracking. Never bold the mono. Use `…` rather than `...`.

## Layout

Auto-fill grid, `minmax(min(100%, 340px), 1fr)`, 12px gap. Page padding follows `clamp(18px, 4vw, 56px)`. Blocks are equal height; art is `background-size: cover`, centred. One column on phones, up to three on wide screens. No sidebar, no JS layout measurement.

## Elevation & Depth

No drop shadows. Depth comes from the image, the scrim and a hover lift (`translateY(-5px) scale(1.012)`). Art zooms to 1.08 and brightens on hover over 0.9s with `cubic-bezier(.2,.8,.2,1)`.

## Shapes

Cards 14px radius. Anything interactive and small (the arrow button) is a full circle or pill. Do not mix other radii.

## Components

- **Effect block** (`<a>`): number top-left (index-mono), circular arrow top-right (rotates −45° and fills white on hover), title and one-line description bottom-left.
- **Back link** on every effect page: top corner, mono, uppercase, "← all effects", opacity .8.
- **Focus**: 2px `#ffe53b` outline, 3px offset, via `:focus-visible` only.

## Motion

Transform and opacity only. Never `transition: all`. Every page honours `prefers-reduced-motion` (CSS duration collapse plus JS autoplay/drift off). Motion must be interruptible: drag, wheel and keys always win over idle drift.

## Do's and Don'ts

### Do
- Keep imagery anime only; replace with licensed or original art before commercial use.
- Name every effect in plain words with one verb in the description ("Click", "Scroll", "Drag").
- Give every icon-only control an `aria-label`; use real `<a>` / `<button>`, never clickable divs.
- Keep one `<h1>` per page (visually hidden is fine on full-screen effects).

### Don't
- Don't add a sidebar or a persistent nav to the hub.
- Don't add drop shadows to cards.
- Don't use the yellow accent as a fill.
- Don't put body text directly on unscrimmed art.
- Don't animate layout properties.

## Responsive Behavior

Single column under ~700px; blocks keep a minimum height so art stays readable. Touch targets ≥ 40px. Effect pages that rely on a cursor (hand, hologram, gravity) must still work with touch drag; pages that are gesture-only need a button or key alternative.

## Agent Prompt Guide

- "Add a new effect block": append `{n, d, url, img}` to the `FX` array in `index.html`; description starts with the input verb; pick art with a dark lower third, or set `light:1`.
- "Build a new effect page": standalone HTML, no libraries, `← all effects` link to `index.html`, theme-color + color-scheme meta, reduced-motion handled, keyboard alternative for any drag.
- Quick palette: canvas `#07070b`, ink `#f2efe9`, accent `#ffe53b`, scrim `rgba(0,0,0,.8)`.
