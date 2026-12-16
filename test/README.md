# test/ — Verification

Two self-contained Node scripts (no test framework; plain jsdom). Both must pass before any
commit: `npm test` (smoke) and `node test/ux-crawl.js` (crawl).

## smoke.js — 45 checks

Boots the real app in jsdom (`runScripts: "dangerously"`), then asserts the important surfaces:
web render counts, node selection + inspector, radar, breadcrumbs, all five views, keyboard
shortcuts, themes, the prompts modal (usage guide, template cards, output contract, salvage tool
round-trip), training data (provenance, strict toggle), balance lab, simulator, analytics,
play tools, tool_use data completeness, and boot performance (< 5s).

## ux-crawl.js — 113 checks + error capture

Boots the app, dismisses the onboarding tour, then systematically: toggles every toolbar control,
applies all four layouts, opens and REOPENS every modal (stale-cache regression check),
exercises in-modal runners (Balance Lab, invasion, all training exports, play tools, simulator,
export downloads), drives the Species Intel panel (allocator, IV roll, bond, deep duel), cycles
themes/lang/season/time, switches views, opens the node context menu, fuzzy-searches, runs
undo/redo ×5, and opens the Ctrl+K command palette. Collects `window.onerror`, jsdom errors, and
`console.error`; exits non-zero on any failure or runtime error.

jsdom caveats (already handled — don't "fix" them in app code):
- No `URL.createObjectURL` → the crawl shims it (download buttons work in real browsers).
- No `localStorage` on `file://` origins → app guards its storage access; the crawl prints a skip.

## Adding checks

1. Add to the relevant script (smoke = targeted behavior assertions; crawl = "everything still
   opens and nothing throws").
2. Use the existing `$()`/`clickBtn()` helpers; wait with `sleep()` after clicks.
3. Assert the negative too where cheap (e.g., modal must REOPEN after close).
4. Run both scripts; update the check counts in this README in the same commit.

---

*Maintaining this doc: keep check counts and coverage lists current when tests change. Changelog:
2025 — created (smoke 44, crawl 113).*
