---
name: ui-eval-loop
description: Visual QA and iterative polish loop for UI changes. Captures real rendered screenshots (with proper tab isolation), critiques layout/contrast/motion/craft, fixes defects, and re-verifies before replying.
version: 1.0.0
triggers:
  - ui-eval-loop
  - evaluate and improve
  - screenshot and evaluate
  - visual qa
  - polish the ui
metadata:
  hermes:
    tags: [ui, ux, visual-qa, screenshots, frontend, polish]
    category: software-development
---

# UI Eval Loop (Visual QA & Iteration)

Never judge UI, layout, CSS, or animation work from source code alone. Render it, look at the pixels, critique it honestly, fix what is off, and re-verify before handing back.

## 1. Capture Safely (Tab & Tool Isolation)

Pick the right capture path for your host:

- **T3 Code shared browser (`preview_*`):**
  1. Run `preview_status` first.
  2. If you do not already own a tab, call `preview_open` **without** another session's or human's `tabId`. Passing a foreign `tabId` fails with: `"This browser tab belongs to another agent session or a human. Open your own tab."`
  3. Prefer snapshot locators over raw coordinates.
  4. Close any tab you opened before finishing unless the user asked to keep it open.
- **Standalone HTML / Mockups / Charts (T3 Code):**
  - Pass the HTML file or inline HTML to `html_preview` (inspect the returned image) and `html_render` to display it. Do not start a background server just to preview static HTML.
- **Headless Browser / Playwright (Hermes, OpenCode, or when `preview_*` is unavailable):**
  - Launch headless Chromium against the local dev/preview server, capture both a **full-viewport** screenshot and a **close-up crop** of the changed element, and inspect the PNGs with your image-reading / `vision_analyze` tool.
  - Delete temporary scratch screenshots from the repo working tree before finishing (keep `.qa/` or git-untracked artifacts clean).

## 2. The Eval & Polish Loop

Run at least **one full critique-and-fix pass** after your initial implementation:

1. **Capture** the live state (initial load, scroll/sticky state, and hover/focus/active states if changed).
2. **Critique** against the checklist below — write down specific, concrete defects (pixel clearance, clipping, contrast, wrong axis/timing, stray shadows/borders).
3. **Fix** every defect you found.
4. **Re-capture & Verify** after your last edit, then run the project's build/typecheck/tests so you know the final code compiles and renders cleanly.

## 3. Visual Critique Checklist

Check every item that applies:

- **Real Components Over Fakes:** Did you use the project's actual component/engine (e.g., live canvas/SVG mascot engine, shared UI primitives) rather than a hand-drawn static SVG approximation?
- **Backgrounds, Halos & Shadows:** Are there unintended white boxes, container borders, default browser `:focus-visible` outlines on auto-focused inputs, or built-in SVG shadows/halos (`fShadow`, `fAmbient`, `fHalo`) fighting the surface?
- **Spacing & Clearance:** Do icons, mascots, badges, and placeholder text have clean breathing room with no overlap or awkward wrapping at both desktop and mobile widths?
- **Motion & Transitions:** Are curves smooth (no hard 1 px mask edges or jarring pops), and do transforms/rotations pivot around the true visual center (watch SVG `viewBox` offsets)?
- **Avoid Generic "AI Slop":** No unrequested dark-mode gradients, generic 3-card grids, or cluttered chrome when the user asked for something clean, minimal, or distinctive.
- **Console & Network:** Confirm zero new console errors or failed asset requests during the capture.
