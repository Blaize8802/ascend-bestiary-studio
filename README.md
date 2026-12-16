# ASCEND Bestiary, Skills, Equipment & Evolution Studio

A single-page studio for designing a Digimon World: Next Order-style bestiary: an evolution web,
codex book, skills compendium, equipment armory, an evolution simulator, data-health linting,
and live LLM prompt templates — all driven by plain JSON data files.

The original version of this app was one 1,299-line HTML file with everything inline.
It has been refactored into a proper project and extended with ~50 improvements.

## For AI coding assistants

Start with **[AGENTS.md](AGENTS.md)** — the world-rule lock, repo map, commands, task checklists,
and the documentation maintenance protocol (docs must be updated in the same commit as the
behavior they describe). Per-area docs: [data/README.md](data/README.md) (schema + field
dictionary), [js/README.md](js/README.md) (code tour), [test/README.md](test/README.md)
(testing), [tools/README.md](tools/README.md) (build tooling).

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
data/training_definitions.json  tags, feats, world rules, affinities, age stages
data/regions.json            9 regions mapped to climate zones
tools/build-data.js         regenerates js/data.js from data/
test/smoke.js               jsdom smoke test (44 checks)
test/ux-crawl.js            jsdom full-UI crawl (113 checks)
docs/original.html          the original single-file version (kept for reference)
AGENTS.md                   guide for LLM coding assistants (read first)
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

## Round 5: species intel, map tools, deep duel, ecosystem (98 features)

- **Species Intel panel** on every inspector: ecology/life-history tiles, diet web, symbionts,
  rivals, fear triggers, combos, origin myth, rumors, named specimens, auto strengths/weaknesses,
  confusable-with links, derived stats, z-score radar, growth preview, stat-history replay,
  power decomposition, completeness/trade-value/efficiency/exposure chips
- **Map tools**: layout select (physics relax, tier shelves, region clusters, radial), edge
  labels + requirement glyphs, power-scaled nodes, density heat, layout lock, bookmarks drawer,
  poster SVG export
- **Deep Duel**: turn-based sim with stamina/mana economy, initiative, statuses, soft-capped
  stats and pack/rival/faction/bond/herd/cross-tier modifiers
- **Ecosystem Lab**: keystone species, ecosystem pressure, winter migration collisions,
  regional champions, invasion sandbox; Interaction Matrix per species
- **Window fit**: scrollable single-row header, viewport-sized panes, Compact mode toggle

## Round 4: schema 3, 50-feature expansion

**Data model (schema 3, auto-migrating)**
- `data/regions.json`: 9 regions mapped to climate zones, with adjacency for migration
- Creatures: `names` (EN/JP with toolbar language switcher, EN fallback), `region_ids`, `growth_curve`, seasonal `migration`, `notes`, `starred` bookmarks
- Skills: `requires[]` prerequisites on 10 advanced skills; equipment: `set_bonus` (Obsidian Bulwark); trainingDefs: damage-affinity matrix, rarity weights, age-stage defaults
- Importing a schema-2 bundle or old localStorage save auto-migrates; new bundles export as schema 3

**Web & navigation**: edge hover pulse, search glow/dim, star badges, radial right-click context menu (star/focus/compare/notes/path/clone/delete), Alt-drag node-to-node path creation, region blobs, time-of-day path preview, diff-view halos vs. import baseline, named camera presets, pulsing minimap selection

**Balance Lab** (toolbar): tier-target auto-balance (real edits + undo), Monte Carlo season simulator with win-rate tables, food-chain analysis, threat-budget encounter builder, what-if global sliders (sandbox), cheapest evolution route (Dijkstra), team ladder, biome heatmaps with tier gaps; creature versioning (save/restore stat snapshots); echo lint for similar same-tier stat shapes (cosine 0.98–0.995)

**Training studio**: SFT exports in OpenAI/Anthropic/Bedrock formats with per-origin quality weights and token estimates; attribute-conditioned augmentation export; curriculum ordering; golden set; eval harness (held-out prompts + expected JSON + lint checks); DPO rejected-draft editor; training-run journal keyed to prompt_hash; auto model card

**UX**: Ctrl+K command palette; multi-file batch import; column lineage browser; rolling autosave history (last 15 saves, undoable restore); theme cycle dark/light/system/high-contrast; Export Center with printable field guide, read-only shareable snapshot HTML, and change log generated from session history; first-run onboarding tour (`?` button replays it)

## Round 3: stats deep-dive, play tools, LLM training studio, climate

**Stat system**
- Every species carries a `climate` block (`temp_min_c`, `temp_max_c`, `zone` — 9 zones from polar to volcanic) derived from habitat/tags; shown on the inspector's ecology grid and used by the encounter generator
- Radar charts show all 15 stats for every species (missing stats render at 0) and each axis caps at the highest known value in that stat across the roster, so shapes stop being distorted by one extreme creature; Health/Stamina/Mana are weighted at 1/10 on the shape so survival pools don't flatten the offensive profile
- Power score, stat percentiles vs. the roster, tier-Z (how strong for its tier), difficulty stars, defense profile classification, and a climate-range tile on every inspector
- **Stat Analytics modal**: damage-type coverage matrix (10 types × roster), defensive cluster grouping, stat histograms, milestone chains, near-duplicate detection (cosine > 0.995)

**Play tools**
- **Play Tools modal**: encounter generator (rank-appropriate, climate-matched random encounters), Variant Forge (creates stat-shifted variants with origin provenance), and a team builder that analyzes a duo for coverage, blind spots, and climate livability
- Expanded **Compare modal**: duel estimate bar, radar overlay, climate overlap
- Simulator extras: day-by-day **Lifecycle Projection** and a **Random Evolution Challenge**
- Evolution-history tracking with a stat-history modal per species (undo/redo and edits are recorded); future-evolution tree, exportable quest lines, and a per-species training plan
- **Wiki modal**: downloads the whole bestiary as browsable HTML

**LLM training studio**
- **Training Data modal**: generates SFT records with `prompt_hash` + `entry_origin` provenance, a held-out eval split, DPO preference pairs from near-duplicates, negative examples, and a critique prompt for a judge model
- Interpretability modal explaining how prompt rules map onto dataset fields
- All prompt templates have the world rules and file references (`data/creatures.json`, climate fields, provenance) baked in

**Optimization & data integrity**
- Viewport culling for web nodes/edges (offscreen nodes are not rendered); minimap throttled with rAF; `content-visibility` on codex rows
- Undo snapshots and autosave are cheap deep clones; lineage lookups are cached; state (history, env overlay, patron filter) persists to localStorage with an IndexedDB fallback restore
- Environment overlay tints edges by time-of-day rule; patron filter in the toolbar
- Lint additions in **Data Health**: climate sanity, redemption-path rule, blessing/patron consistency, same-tier strict dominance, near-duplicate warnings
- Deferred: font subsetting (fonts are already 280K of small woff2 files and `fonttools` isn't available here); ES-module splitting (kept the single `app.js` IIFE so double-clicking `index.html` on `file://` keeps working)
