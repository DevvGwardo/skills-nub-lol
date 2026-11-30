---
name: nub-mascot
description: Integrate the real @nub/mascot-engine (MascotEngine + MascotV5) into React or static web apps, wire the waitlist.nub.lol intro choreography, and strip unwanted SVG shadows or white boxes.
version: 1.0.0
triggers:
  - nub-mascot
  - nub mascot
  - mascot engine
  - nub agent mascot
metadata:
  hermes:
    tags: [nub, mascot, ui, animation, svg, frontend]
    category: software-development
---

# Nub Mascot Integration (`@nub/mascot-engine`)

Never hand-draw a static SVG or CSS-keyframe substitute when asked to use the Nub mascot. Always use the real `@nub/mascot-engine`.

## 1. Source Package & Vendoring

- **Local repo:** `C:\Users\torre\nub-mascot-engine` (`@nub/mascot-engine`, React `>=18` peer dependency)
- **Build library output:** `npm run build:lib` (runs `tsc -p tsconfig.lib.json` → `dist-lib/index.js` + `dist-lib/index.d.ts`)
- **Key exports:** `MascotEngine` (`dist-lib/v5/engine.js`) and `MascotV5` (`dist-lib/v5/MascotV5.js`)

**How to integrate by project type:**
- **React / Vite / CRA apps:** Vendor the compiled `dist-lib/` into `src/vendor/nub-mascot-engine/` (or link the package) and render `<MascotV5>` or drive `MascotEngine` directly.
- **Vanilla HTML/JS static sites:** Bundle `@nub/mascot-engine` (e.g. via `esbuild` into `src/vendor/mascot-engine.js`) and mount `MascotEngine` into a host element (e.g. `#brandMascotHost`). Do **not** fall back to a static `favicon.svg` for header/brand logos when the user wants the live animated mascot.

## 2. Core Engine API & Geometry Rules

- **Engine methods:** `setState(...)`, `spinOnce()` (fake-3D yaw), `setLookTarget(...)` (pointer gaze tracking), and `setOrbPalette(...)`.
- **Spin axis:** Use the engine's `spinOnce()` for yaw spins; do not apply naive CSS `rotateY`/`rotate` that breaks the mascot's 3D-style yaw or `viewBox` pivot.
- **ViewBox offset:** `MascotV5`'s SVG `viewBox` starts at `-15, -15`, so any manual canvas/transform-origin calculation needs `+15` on X and Y.
- **Orb bleed:** The engine paints orbiting motes outside the nominal box. Keep the wrapper `overflow: visible;` and `line-height: 0;`.

## 3. Stripping Shadows & White Boxes

When placing the mascot inside a pill, search bar, or crisp white/colored surface, keep the button/host `background: transparent; border: 0;` and hide the engine's built-in SVG shadow and halo filters:

```css
.mascot-host svg ellipse[filter*="fShadow"],
.mascot-host svg g[filter*="fAmbient"],
.mascot-host svg g[filter*="fHalo"] {
  display: none !important;
}
```

For hover/press feedback on an inline mascot button, use CSS `scale` (e.g. `scale: 1.07` on hover, `scale: 0.94` on active) instead of `transform`, so it does not clobber positioning `transform: translateY(-50%)`.

## 4. `waitlist.nub.lol` Intro Choreography Pattern

Reference implementation: `C:\Users\torre\hermes-deploy\src\components\nub-landing\nub-intro.tsx` and `C:\Users\torre\hermes-deploy\src\app\globals.css`.

1. Mount live `MascotEngine` in `loading` pop-in state.
2. Trigger `spinOnce()` (~720 ms) → settle to `idle`.
3. Switch to `happy` with `"hi, i'm nub agent"` speech bubble.
4. Shrink and exit via a **feathered radial iris** (`±6%` soft gradient edge over `0.82s cubic-bezier(0.16, 1, 0.3, 1)` — avoid a hard 1 px mask edge), overlapping the page reveal slightly (~360 ms into exit).
5. Hand off to a live `MascotEngine` header/logo mark with subtle pointer gaze tracking (`setLookTarget`).

## 5. Verification

Pair this skill with `ui-eval-loop`: capture a real screenshot (full page + close-up) after wiring the engine to confirm no stray white background, no residual `fShadow`/`fHalo`, clean text clearance, and smooth motion.
