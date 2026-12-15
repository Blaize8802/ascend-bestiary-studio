# ASCEND Bestiary, Skills, Equipment & Evolution Studio

A single-page studio for designing a Digimon World: Next Order-style bestiary: an evolution web,
codex book, skills compendium, equipment armory, an evolution simulator, data-health linting,
and live LLM prompt templates — all driven by plain JSON data files.

The original version of this app was one 1,299-line HTML file with everything inline.
It has been refactored into a proper project and extended with ~50 improvements.

## Run it

No build step needed to use the app:

```bash
# open index.html directly in a browser (double-click works), or serve it:
npx serve .
```

## Project layout

```
index.html                  app shell (markup only)
css/tailwind.css            prebuilt Tailwind (generated; do not edit)
css/tailwind.src.css        Tailwind entry
css/fonts.css               self-hosted Cinzel + Inter @font-face
css/styles.css              custom styles (rarity/tier accents, minimap, print, light theme)
fonts/                      woff2 files (Cinzel 600-800, Inter 400-700)
js/app.js                   all application logic (IIFE)
js/data.js                  GENERATED from data/*.json — do not edit
js/prompts.js               the LLM prompt pack (constant)
data/creatures.json         source of truth: 63 species
data/evolutions.json        56 evolution paths
data/skills.json            20 skills
data/equipment.json         6 items
data/training_definitions.json  tags, feats, world rules
tools/build-data.js         regenerates js/data.js from data/
test/smoke.js               jsdom smoke test
docs/original.html          the original single-file version (kept for reference)
```

## Development

```bash
npm install          # dev deps: tailwindcss, jsdom
npm run build        # regenerate js/data.js + css/tailwind.css
npm test             # jsdom smoke test (boots the app, clicks through the UI)
```

Edit world data in `data/*.json`, then run `npm run build:data`.
If you change markup or class lists in `index.html`/`js/app.js`, run `npm run build:css`.

## What changed vs. the original single file

**Architecture**
- Data split out of code into `data/*.json` (bundled into `js/data.js` so double-clicking `index.html` still works without a server)
- Tailwind CDN replaced with a prebuilt, minified `css/tailwind.css` (Tailwind CLI scans markup + JS)
- Cinzel/Inter self-hosted as woff2 (no Google Fonts request)
- Styles moved to `css/styles.css`; logic wrapped in an IIFE with cached DOM lookups
- Debounced search inputs; rAF-batched re-renders; index lists cap at 200 rows with "show all"

**Data integrity**
- Import now shows a diff preview (added/removed/changed per dataset) with validation errors before anything is applied
- Full bundle export/import (`schema: 2`) plus per-file export
- Duplicate species / `node_id` detection at creation time
- Unknown `skill_id` references render an inline warning
- Dangling-path, orphan-skill, tier-0, missing-defense-stats, and world-rule checks in the **Data Health** panel
- Confirm dialogs for destructive actions; multi-level undo/redo (Ctrl+Z / Ctrl+Shift+Z); unsaved-changes guard; save indicator

**UX**
- Keyboard: `/` search, `E` mode toggle, `R` random, `F` fit, `Esc` close, arrow keys walk the tree, Ctrl+Z/Y undo/redo
- Minimap with click/drag navigation; Fit-to-screen; Focus Lineage (dims everything unrelated)
- Shift-click multi-select + group drag; bulk edit modal (tags, stats, rarity, danger rank)
- Hover tooltips on web nodes; lineage breadcrumbs; pinned species strip; recently-edited dropdown
- Resizable/collapsible inspector; persisted UI state (view, zoom, pan, filters, theme)
- Fuzzy search across stats, skills, defenses; clone creature; inline species-bio editing; image galleries

**Visual**
- Stat radar chart (base vs. skill-boosted totals) on every entry
- Tier color accents on web nodes; legend panel; edge draw animation on layout/insert
- Empty states for filtered lists; Fallen Gallery view; print stylesheet; experimental light theme

**World rules**
- **Evolution Simulator**: enter a live specimen (level, stats, care, battles, feats, skills) and see every qualifying path with per-condition checkmarks and quota math
- Prompts modal: per-template copy buttons; Template 3 auto-fills the selected creature's JSON
- Evolution lore species names and required skills are clickable cross-links

## World rule lock

The embedded prompt pack enforces the project's locked world rules (Wild vs. Raised, Tier 0 banned,
skills-vs-armor evolution rule, active/passive skill shape, separate bios). Do not weaken these
checks without asking the data owner.
