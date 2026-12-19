# AGENTS.md — Guide for LLM Coding Assistants

You are assisting on the **ASCEND Bestiary Studio** without (yet) knowing its world. This file
gives you everything a "creature crafter" would know. Read it fully before changing anything.

**Golden rule:** world-data rules and the docs below are load-bearing. If you find a conflict
between a doc and the code, the code wins for *behavior*, and you must fix the doc in the same
commit — see [Documentation maintenance protocol](#documentation-maintenance-protocol).

---

## 1. What this project is

A single-page, no-server studio (open `index.html` in a browser) for designing a Digimon World:
Next Order-style bestiary: an evolution web of 68 species connected by 61 evolution paths, plus a
codex, skills, equipment, a simulator, data-health linting, and LLM prompt/training-data tooling.
All world data lives in plain JSON files in `data/`; the app is vanilla JS.

## 2. The locked world rules (do not violate or weaken)

These are enforced in code (`validateDataset()` in `js/app.js`) and baked into every LLM prompt
(`promptRulesBlock()`). Never weaken checks or prompts without asking the data owner:

1. **Wild vs. Raised** — most monsters do NOT meet their evolution needs in the wild, so poor and
   Fallen evolutions litter the wilds. Strong monsters are parent/tamer-raised.
2. **Tier 0 is banned** — every creature starts at Tier 1+; tier is fixed per species.
3. **ASCEND stats** — core: `STR, DEX, AGI, CON, END, INT, WIS, WIL, PER, CHA, LCK, ARC` +
   `MaxHealth, MaxStamina, MaxMana`. Defenses (exactly 14 keys): `Physical DEF, VS Strike,
   VS Slash, VS Thrust, Magic DEF, Flame DEF, Lightning DEF, Holy DEF, Void DEF, Water DEF,
   Poise, Bleed Resist, Poison Resist, Curse Resist` (keys live in
   `data/training_definitions.json → defense_stats`).
4. **Skills vs. armor** — skill buffs count toward evolution requirements; equipment/armor buffs
   never do.
5. **Skill shape** — pure `Active` skills have `damage_types`/`base_power`/`cost` and EMPTY
   `stat_buffs`; pure `Passive` skills have `stat_buffs` and no `base_power`; only
   `Active + Passive` hybrids have both.
6. **Separate bios** — `flavor_bio` = the species itself; `evolution_lore` (on paths) = how the
   source species becomes the target.
7. **`tool_use`** on every creature — `capability` is one of `None / Crude / Simple / Skilled /
   Expert / Master`, plus `max_complexity` and a Wild-vs-Raised `notes`.

## 3. Repo map

| Path | What it is | Editable? |
|---|---|---|
| `index.html` | App shell markup (modals, panels, toolbar) | Yes |
| `js/app.js` | ALL application logic (one IIFE, ~7800 lines) | Yes |
| `js/prompts.js` | The LLM prompt pack (`EXPAND_PROMPTS_MD` constant) | Yes |
| `js/i18n.js` | UI-chrome string tables (`ASCEND_I18N`: en/jp) + `t()` + `applyChrome()`; extend tables to cover more UI | Yes |
| `js/rules.js` | Pure logic module (`ASCEND_RULES`): path eval, graph checks, schema validation (types, required, enum, bounds, lengths, patterns, closed objects, explicit null handling), balance report, stat-range rules, danger-rank bands (`normalizeDangerRank`, `powerBandsByDanger`, `dangerBandCheck`), seeded PRNG (mulberry32), storage pruning, placeholder sigils/portraits — no DOM access; also CommonJS for tests | Yes |
| `js/battle.js` | Pure duel engine (`ASCEND_BATTLE.createDeepDuel`): turn loop, stamina, statuses, modifiers. App injects stat helpers; also CommonJS for tests | Yes |
| `js/simulation/core.js` | Pure simulation foundation (`ASCEND_SIMULATION`): versioned world state, species roster, independent organism snapshots, per-individual resources, population caps, validation; CommonJS for tests | Yes |
| `js/simulation/world.js` | Pure deterministic 2.5D terrain generator (`ASCEND_SIM_WORLD`): seeded biome/elevation/climate/resource tiles, manual edit overlays, regeneration, terrain validation; CommonJS for tests | Yes |
| `js/simulation/resources.js` | Persistent seeded ore deposits, plants, aquatic populations, prospecting/mining, planting/harvesting, fishing, inventories, and resource validation | Yes |
| `js/simulation/population.js` | Pure population seeder (`ASCEND_SIM_POPULATION`): deterministic habitat-aware initial spawning, one-time seeding, event records, population summaries; CommonJS for tests | Yes |
| `js/simulation/runtime.js` | Pure deterministic organism runtime (`ASCEND_SIM_RUNTIME`): needs, aging, starvation/dehydration, lifecycle events, calendar ticks; CommonJS for tests | Yes |
| `js/simulation/persistence.js` | Versioned world save serialization, validation, storage adapters, and schema migrations (`ASCEND_SIM_PERSISTENCE`) | Yes |
| `js/simulation/editor.js` | Standalone World Simulator browser UI: isometric renderer, tile inspection/editing, local saves, preset controls, and the editor bridge | Yes |
| `js/simulation/species-manager.js` | Phase 3 first-run world setup wizard, species roster manager, population preview/seeding, and individual inspector | Yes |
| `simulator.html` / `css/simulator.css` | Standalone 2.5D World Simulator page and its dedicated layout styles | Yes |
| `js/data/` | **GENERATED** from `data/*.json` — one file per entity (`creatures.js`, `evolutions.js`, `skills.js`, `equipment.js`, `training_definitions.js`, `regions.js`, `schemas.js`); never hand-edit | No |
| `data/creatures.json` | 68 species (source of truth) | Yes |
| `data/evolutions.json` | 61 evolution paths | Yes |
| `data/skills.json` | 68 skills (including 38 imported Stat & Ability Skills; each carries `danger_rank`: F–SSS × Low/Mid/High) | Yes |
| `data/equipment.json` | 15 items (each carries `danger_rank`: F–SSS × Low/Mid/High) | Yes |
| `data/training_definitions.json` | Tags, conditions, world rules, affinities | Yes |
| `data/regions.json` | 9 regions → climate zones | Yes |
| `data/schemas/` | JSON Schema (draft-07) per data file — used by build, boot lint, and editors | Yes |
| `sw.js` | Service worker: network-first shell cache for offline Pages use (bump `CACHE` to drop old assets) | Edit with care |
| `css/tailwind.css` | **GENERATED** by Tailwind CLI — never hand-edit | No |
| `css/styles.css` | Custom CSS (themes, window-fit, intel panel) | Yes |
| `tools/build-data.js` | Regenerates `js/data/`; validates schemas, stat ranges (1-255 base / 0-255 defense / tier >= 1 / temp order) + cross-file references; writes `docs/coverage.json` | Yes |
| `tools/backfill-data.js` | Idempotent data-gap backfill (region_ids, equipment effects) + apex-band expansion; safe to re-run | Yes |
| `tools/release.js` | Stamps a release: moves CHANGELOG [Unreleased] to a dated section, bumps package version | Yes |
| `docs/coverage.json` | **GENERATED** data-coverage snapshot (consumed by README table + nightly integrity job) | No |
| `.github/workflows/integrity.yml` | Nightly world-integrity job: build + coverage print + full suite + drift check | Edit with care |
| `test/smoke.js` | jsdom smoke test (235 checks; includes SSS/catalogue ranks, Skill Map, grouped radars, Prime Examples, Appearance, save recovery, grouped skill/equipment/creature/evolution editors, AI estimates, Tinder companion estimates, and provider-aware model recommendations) | Yes |
| `test/rules.test.js` | Pure unit tests for `js/rules.js` (77 checks) | Yes |
| `test/battle.test.js` | Pure unit tests for the `js/battle.js` duel engine (10 checks) | Yes |
| `test/simulation.test.js` | Pure unit tests for `js/simulation/core.js` and population behavior (29 cases) | Yes |
| `test/world-generation.test.js` | Pure unit tests for `js/simulation/world.js` (14 cases) | Yes |
| `test/simulation-runtime.test.js` | Pure unit tests for `js/simulation/runtime.js` (6 cases) | Yes |
| `test/simulation-resources.test.js` | Deterministic resource seeding, mining, plants, fishing, inventories, and save/load tests | Yes |
| `test/simulation-persistence.test.js` | Versioned world save/load, schema v1→v2→v3 migration, and storage-adapter tests (5 cases) | Yes |
| `test/simulation-ui.test.js` | Static setup-wizard, Species Manager, resource-inspector, editor-bridge, dependency-order, and offline-cache checks (8 cases) | Yes |
| `test/ux-crawl.js` | jsdom full-UI crawl (142 checks; includes command-palette keyboard/a11y coverage, render-size/CSS assertions + a11y lint) | Yes |
| `.github/workflows/ci.yml` | CI: build + test + generated-file drift check on every push; UX crawl is a separate job skipped for docs-only changes | Edit with care |
| `.github/workflows/deploy-pages.yml` | GitHub Pages deploy on push to `main` | Edit with care |
| `docs/ollama.md` | User guide for the AI connects: local Ollama + web (OpenAI-compatible) providers (install, CORS, tinder + field buttons, model picks) | Keep in sync with tinder UI |
| `docs/original-single-file.html` | Historical reference only | Do not edit |

Per-area docs: `data/README.md` (schema + field dictionary), `js/README.md` (code tour),
`test/README.md` (testing), `tools/README.md` (build tooling).

## 4. Commands

```bash
npm install
npm run build:data   # data/*.json -> js/data/  (REQUIRED after any data/*.json edit)
npm run build:css    # rebuild css/tailwind.css   (REQUIRED after index.html / class-list changes)
npm test             # smoke test + rules + battle unit tests; must stay green
npm run test:rules   # unit tests for js/rules.js only
npm run test:battle  # unit tests for js/battle.js only
node test/simulation.test.js  # pure simulation foundation tests
node test/simulation-runtime.test.js  # deterministic needs/aging/lifecycle tests
node test/simulation-resources.test.js  # persistent world resource tests
node test/simulation-persistence.test.js  # schema v1→v2→v3 save/load migrations
node test/simulation-ui.test.js  # setup wizard, Species Manager, and service-worker integration
node test/ux-crawl.js  # full UI crawl; must stay green (exit 0, "no failures", "no runtime errors")
node --check js/app.js  # quick syntax gate before committing
npm run release -- X.Y.Z  # stamp CHANGELOG Unreleased -> dated section + bump package version
```

CI (`.github/workflows/ci.yml`) runs the build, the drift check
(`git diff --exit-code -- js/data css/tailwind.css` — commit generated files or CI fails),
and all tests on every push; the UX crawl runs as its own job and is skipped when a
push/PR touches only docs (README/CHANGELOG/LICENSE/AGENTS.md, `docs/`, `.github/`, `.vscode/`).
If CI fails on the drift check, run
`npm run build:data` and/or `npm run build:css` and commit the regenerated files.

## 5. Common tasks

### Add or change a creature/path/skill/item
Edit the JSON in `data/`, then `npm run build:data`, then `npm test`. The app validates on boot
and in the Data Health panel; `validateDataset()` is the authority on required shape.

### Renaming a species
Species names are reference keys (map nodes, `state.nodePositions`, evolution endpoints, pins,
recents, selection), so never rename one with a plain field assignment. Use the Edit Entry
modal's "Species Name" field: `openEditCreatureModal()` resolves the live entry via
`getCreature(c.species)` (some panes keep older object copies), and `applySpeciesRename(c, newName)`
migrates every reference in one place. Duplicate names are blocked before the undo snapshot.

### Add a brand-new creature field (end-to-end checklist)
1. Add the field to every entry in the relevant `data/*.json`.
2. `node tools/build-data.js` (regenerates `js/data/`).
3. Display it: inspector tiles live in `speciesIntelHtml()` / `buildBestiaryEntryHtml()` in `js/app.js`.
4. Validate it: add a check in `validateDataset()`.
5. Teach the prompts: mention it in the file descriptions inside `promptRulesBlock()` (and in the
   relevant `## Template` body in `js/prompts.js` if the field is part of the output shape).
6. Update the field dictionary in `data/README.md` (same commit).
7. Add/extend a smoke check in `test/smoke.js`; run `npm test` and `node test/ux-crawl.js`.

### Change the UI
Markup in `index.html`, logic in `js/app.js`. If you add/alter class strings, run
`npm run build:css` (Tailwind only generates classes it can see). Modals are opened via
`openModal(title, html)` and bound in the same feature function. `openModal`/`closeModal`
manage dialog ARIA attributes and focus (restore on close) — keep that behavior when touching
them. The Ctrl+K palette lists commands plus every species, skill, and evolution path
(`COMMANDS()`). Shift+drag on empty web space opens the region-assign editor
(`openRegionAssignModal`) which sets `region_ids` on the enclosed species (undoable).

### UI/UX and interaction design standards for coding assistants

These standards apply to changes to the application's interface and workflows. Preserve the
existing ASCEND visual identity and component patterns unless the task calls for a redesign.
Prefer clear, predictable interfaces over decoration or novelty.

**Design goals:** make controls easy to find, understand, operate, and recover from. Give the
most important actions the strongest hierarchy; let less-frequent options remain discoverable
without competing with everyday work.

**Menus and navigation**

- Group actions by the user's task or outcome, not by implementation details. Use short section
  headings and spacing/dividers to make groups scannable.
- Keep primary navigation and frequent actions visible. Use progressive disclosure for
  secondary or advanced options; avoid turning every toolbar into a wall of controls.
- Prefer one level of dropdown grouping. Avoid deeply nested menus and giant, undifferentiated
  lists; when a menu becomes crowded, regroup it or move a coherent group into a dedicated
  panel.
- Put related actions in predictable places and keep their order consistent across views.
  Contextual actions should appear near the object or workflow they affect.
- Use concise, specific, action-oriented labels. Spell out unfamiliar abbreviations; do not make
  users guess what a control does. Add brief helper text or a tooltip only when the label alone
  is not enough.
- Make toggle state explicit in text (for example, `Portraits: ON` or `Layout lock: OFF`).
  Do not communicate state through color alone.

**Forms, editors, and dialogs**

- Group related fields into clearly named sections and put persistent labels beside/above inputs;
  placeholders are examples or hints, never the only label.
- Use sensible defaults, explain unusual units or constraints, and validate close to the field
  that needs attention. Preserve entered values when validation fails.
- Keep each dialog focused on one task. Give actions clear names such as Save, Apply, or Cancel;
  keep the primary action visually distinct without making every button look primary.
- For long dialogs, keep the title and important actions reachable while the body scrolls.
  Do not let sticky actions cover the final fields or validation messages.
- Separate destructive actions from routine actions. Prefer undo for reversible changes and ask
  for confirmation only when an action is destructive or difficult to recover from.

**Visual hierarchy and feedback**

- Use alignment, spacing, typography, and restrained section headings to establish hierarchy.
  Use the existing palette and accents consistently; do not add color, gradients, borders, or
  cards merely for decoration.
- Maintain readable contrast and comfortable click/tap targets. Avoid tiny controls and dense
  clusters of unrelated actions.
- Give interactive elements clear hover, focus, active, selected, and disabled states where
  applicable. A disabled control should look disabled and explain why when the reason is not
  obvious.
- Show feedback after meaningful actions and make saved, unsaved, loading, success, and error
  states understandable. Avoid noisy notifications for routine, self-evident interactions.
- Use icons to reinforce labels, not replace them, unless the icon is universally recognizable
  and the control still has an accessible name.

**Accessibility and responsive behavior**

- Prefer native semantic HTML controls. Associate labels with inputs, use buttons for actions,
  and do not add ARIA roles unless the corresponding interaction pattern is implemented correctly.
- Ensure important workflows work with a keyboard: visible focus, logical tab order, usable
  menus, and predictable Escape/close behavior with focus returned to the opener when appropriate.
- Never make an action available only through hover, color, drag, or an icon with no accessible
  name; provide an alternate discoverable interaction where practical.
- Check narrow and short viewports. Menus and dialogs must stay within the viewport, remain
  scrollable when needed, and not hide essential actions behind clipped content.

**Avoid these common design mistakes**

- Deep menu nesting, oversized flat menus, unexplained abbreviations, inconsistent placement,
  and controls whose labels do not describe their outcome.
- Placeholder-only labels, hover-only actions, color-only state indicators, icon-only controls
  without accessible names, and low-contrast or undersized click targets.
- Asking for confirmation on every action, placing destructive actions beside frequent safe
  actions, and clearing user input unexpectedly.
- Replacing a familiar workflow with a decorative redesign that adds clicks or hides common
  actions without a clear usability benefit.

**UI change review checklist**

Before considering a UI task complete, verify that a new user can find the action, understand
its result, and recover from mistakes; that the current state is visible; and that keyboard and
narrow-viewport use remain practical. Add or update smoke/UX-crawl coverage for meaningful
interaction changes. Run `npm run build:css` after changing Tailwind class usage,
`node --check js/app.js` after JavaScript changes, and the relevant tests described above.
These are coding standards, not bestiary-generation instructions: do not copy them into the
Monster Tinder prompt flow, `js/prompts.js`, or training-data prompts/templates unless a task
explicitly requests a change to those systems.

### Species images
No creature ships a raster image yet; every imageless species renders a deterministic seeded
sigil (`ASCEND_RULES.placeholderSigil(name)` — same name, same emblem everywhere). Drop data
URLs into `images[]` (or use the portrait uploader) to replace a sigil; `docs/coverage.json`
tracks the images count.

### Change LLM prompts
`js/prompts.js` holds the template bodies (`## Template N: ...` sections split on `
---
`).
There are **9 single-job templates** — one template does exactly one thing (T3 updater and T4
Fallen-variant creator are separate; T7/T8/T9 are separate monster-tag / skill-tag /
special-condition generators). `js/app.js` wraps them at copy time: `promptTemplates()` prepends
a **YOUR TASK** header and appends `outputContract()` (strict JSON-or-nothing) to everything, and
`promptRulesBlock()` prepends the world rules + file references. **`TEMPLATE_USES` is keyed by
template index** — if you add, remove, or reorder templates in `js/prompts.js`, remap
`TEMPLATE_USES` and re-check `promptTemplates()`'s Monster-Card auto-fill in the same commit.
Live "Copy Prompt Using X" buttons build their own prompt strings in `openPromptsModal()`. If you
change any of this, keep the sandwich intact: **task header → world rules → template body →
output contract**.

### Change the Monster Tinder (AI drafts: Ollama or web)
The toolbar "Monster Tinder" button (`openTinderModal()` in `js/app.js`) talks to a local
Ollama server or, with the **AI provider** select set to *Web AI*, to any OpenAI-compatible
endpoint: `ollamaFetch()` (`GET /api/tags` for models, `POST /api/chat` with `format: "json"`
for drafts) or `webFetch()`/`webChatRaw()` (`GET /models`, `POST /chat/completions`, SSE
streaming) — `ollamaChat()`/`ollamaChatText()` dispatch on `tinderCfg.provider` so every
call site (tinder pump, ✦ field buttons, lore regen) works with both. The web API key
(`tinderCfg.webApiKey`) lives in localStorage only and is stripped from backup exports
(`delete t.webApiKey`) and preserved across backup imports (`delete inc.webApiKey`). It works like a **deck**: `tinderPump()` keeps
`state.tinderBacklog` topped up to `TINDER_BACKLOG_TARGET` (2) in the background while you
review `backlog[0]` — approve/reject/skip advance to the next card automatically; a status
line shows deck depth + session tally. Two prompt sources: the built-in one-species prompt
(`tinderPrompt()`), or any AI-Prompts-pack template (`tinderPromptFor()` reuses
`promptTemplates()`'s filled sandwich; changing the template clears the deck and regenerates).
A third source is **balance mode** (`tinderCfg.balanceMode`, checkbox in the modal): instead
of drafting new species it rebalances an existing monster so its power fits its danger-rank
band — target is the selected card, or a random species with the `tinderRandomTarget`
checkbox; the prompt carries the derived power ladder (`ASCEND_RULES.powerBandsByDanger`)
and a same-band peer. Approving a balance draft routes through the normal duplicate →
side-by-side merge flow. A fourth source is **odd-one-out** (`tinderCfg.oddMode`, checkbox,
mutually exclusive with balance): the model sees 10 random cards + the power ladder, replies
`{ odd_one, reason, fix }`, and the verdict renders as a special `oddverdict` card
(`tinderOddCardHtml()`) whose **Apply fix** button unwraps `fix` into the normal creature
approve path (side-by-side merge). Every resolved verdict is logged to
`state.tinderOddLog` (kept in-session, exportable via Export session).
Danger ranks are `RANK−band` strings (`C-Mid`); bare ranks are
treated as `-Mid` (`ASCEND_RULES.normalizeDangerRank`), the ladder is F…SSS × Low/Mid/High
(24 options; F and SSS ship fixed default power bands until real data exists), the editor rank select offers all 24
options, and Data Health warns when a creature's power falls outside its band.
Creature prompts carry the **skills catalogue + skill/equipment blueprints**
(`tinderCompanionRules()`) and ask for a `{ creature, new_skills, new_equipment }` envelope;
`tinderSplitCompanions()` splits the reply so **companion records queue AHEAD of the
creature** (skills → equipment → creature) so you can settle abilities first: rejecting a
companion records it in `state.tinderCompanionRejects`, drops the queued creature card, and
the regenerated prompt carries a "REJECTED ABILITIES — do not include" section; approving a
companion re-syncs the queued creature (`tinderSyncCompanionCreature()`: `__companionSync`
banner + `species_skills` gets the approved skill id). Template prompts get **live data auto-attached**
by `tinderAutoAttach(target)` — species names, a randomly selected Prime Example when available (otherwise the current species), the skill registry, live
example paths, tags/conditions (handles object-map vs array shapes in `trainingDefs`). Replies
are classified by `tinderClassify()`; creature previews render through the **real inspector
HTML** (`buildBestiaryEntryHtml()` + `speciesIntelHtml()`, defense drawer forced open,
read-only); non-creature records get **rich preview cards** instead of raw JSON:
`tinderEvolutionBody()` (source→target chips with roster tiers, quota/priority/level/age chips,
difficulty stars, variant-flag chips, requirement groups, stat bonuses, evolution_lore quote),
`tinderSkillBody()` (rank/activation badges, effect, active-action block, Lv.1 stat buffs,
milestone/effort/prereqs), `tinderEquipmentBody()` (slot, damage, defense bonuses) and a
key/value card for training definitions; only unclassified records still fall back to a JSON
`<pre>`. `tinderApprove()` merges records into the
matching state array with an undo snapshot, duplicate-ID blocking, and `stat_provenance`
stamped `ollama-tinder (<model>)`. A creature draft whose species name already exists is not
blocked: approving it opens the **side-by-side merge view** (`tinderMergeView()`) — one row per
field with "Keep current" / "Use new" radios (`tinderMergeRows()` builds the union of keys;
`TINDER_MERGE_KEEP` fields like images/origin/stat_provenance default to Keep), Apply
(`tinderApplyMerge()`) replaces the entry in place with an undo snapshot; `new_skills` /
`new_equipment` companions are excluded from the rows and handled separately. After a creature
`ollamaChat()` makes ONE automatic JSON-repair call when the model returns near-JSON; a
"lite prompt" checkbox (`tinderCfg.litePrompt`) swaps the full sandwich for a context-saver
(task + core rules + shape example only); the generating screen shows a token estimate
(`tinderTokenEstimate()`); **Batch: 10** (`tinderBatchRun()/tinderBatchStep()`) auto-approves
non-duplicates and skips duplicates until the count runs out; **Export session** downloads the
approve/reject tally as markdown; creature cards show the 3 closest existing species by shared
tags (`tinderNeighbors()`); the offline panel shows platform-specific setup (macOS vs Windows
`OLLAMA_ORIGINS`). After a creature
is added or updated, `state.tinderLastApproved` holds its name and the deck line shows a
**"show <species> on the map"** link (delegated listener in `openTinderModal()`) that closes the
modal, selects the species on the Evolution Web, and zooms to its node — new species get a
collision-free spot from `freeNodePosition()` (rejects positions overlapping existing nodes,
widening the search area up to a bounded fallback), so they never stack on top of another node.
Settings live in
the `tinderCfg` cache persisted to
`localStorage["ascend_tinder"]` (guarded — jsdom/file:// may lack localStorage). Smoke
coverage mocks `window.fetch` — see `test/smoke.js`.

### Change schemas/imports
`migrateDataset()` and `detectImportPlan()` handle old bundles; bumps bump `schema:` numbers in
exports. Test with an old-format import if you touch this. `migrateDataset()` also repairs
clone-artifact display names (`names.en` matching another species' key) and backfills missing
`names.en` — the map renders `displayName()` = `names.en`, so any flow that clones a creature
under a new species key MUST set `names: { en: <new key>, jp: "" }`.

### Change data shape validation
`data/schemas/*.schema.json` is the shared contract: `tools/build-data.js` validates every file
against its schema before bundling, `validateDataset()` runs the same schemas at boot/Data Health
(via `ASCEND_RULES.validateAgainstSchema`), and `.vscode/settings.json` wires them into editor
autocomplete. If you add a required creature field, update both the schema and `validateDataset()`
(see the checklist above). Structural graph rules (cycles, reachability, balance) live in
`js/rules.js` (`findEvolutionCycles`, `findUnreachableSpecies`, `balanceReport`) and are surfaced
in the Data Health panel and the Stat Analytics modal. Keep pure logic in `js/rules.js` with unit
tests in `test/rules.test.js`; only touch `js/app.js` for DOM wiring.

## 6. Where things live in `js/app.js`

Find by function name (line numbers drift — grep instead):

- Boot/state: IIFE top, `saveStateLocal()`, `migrateDataset()`, `bootIdbRestore()`; successful-save status waits for localStorage or IndexedDB confirmation, failures stay dirty and expose retry + recovery JSON
- Skill Map: `renderSkillMap()` / `skillMapBuildGraph()`; prerequisite + milestone edges, multi-prerequisite AND joins, missing-reference ghosts, tag/type/rank chips, chain highlighting, draggable nodes, separate persisted camera/positions, SVG export.
- Stat radars: `RADAR_GROUPS` partitions all `COMBAT_STAT_KEYS` into Body, Mind, and Pools; `renderRadarSvg()` is the shared three-chart renderer for the inspector, Tinder, Balance Lab, and simulator; `radarOverlaySvg()` powers compare; `zRadarSvg()` powers tier-relative z-scores; `printRadarHtml()` powers the field guide. Each axis uses its own roster maximum. Keep duel calculations in `js/battle.js` unchanged when editing these visualizations.
- Prime Examples: `prime_example` is a user-curated boolean (default false, unlimited); `btnTogglePrimeExample` changes it with undo/autosave; `primeExampleBadgeHtml()` marks the inspector, map, Codex, pins, and exports; `pickTinderShapeExample()` chooses a marked creature before falling back to the current selection. New AI drafts, clones, and variants start unmarked.
- Web map: `renderWeb()`, `selectSpecies()`, layout fns (`layoutTierShelves`, `layoutRankLadder`
  (columns F→SSS with Low/Mid/High sub-rows), `layoutPowerAxis` (continuous weak→strong axis
  with 4 collision lanes), `layoutByRegion`,
  `layoutRadial`, `relaxLayout`), `fitToScreen()`; header rank filter (`state.filterRank`,
  single-select, hides out-of-rank nodes + their edges everywhere `getFilteredCreatures()`
  feeds); edge interactions (click = insert between,
  right-click = `openEdgeMenu` → rewire / move species / insert / delete; picking mode
  `state.rewireCtx` + `rewirePickNode()` dims cycle-creating targets via
  `ASCEND_RULES.wouldCreateCycle`)
- Structured editors: `keyValueEditorHtml()`, `bindKeyValueEditor()`, `readKeyValueEditor()`, `fillKeyValueEditor()` provide grouped menus for skill flat/percent/status values, equipment defense/element/status values, creature defense sheets, and evolution stat/defense thresholds; retain threshold comparator/range expressions.
- Inspector: `buildBestiaryEntryHtml()`, `speciesIntelHtml()` + `bindSpeciesIntel()`,
  `openAllocatorModal()`, `openBondModal()`, `openDeepDuelModal()`, `openSpeciesSkillsModal()`
  (Edit Skills checklist over the live skill catalogue)
- Modals/tools: `openAnalyticsModal`, `openBalanceLabModal`, `openEcosystemLab`,
  `interactionMatrixModal`, `openPlayToolsModal`, `openSimulatorModal`, `openTrainingDataModal`,
  `openExportCenterModal`, `openPromptsModal`, `openLintModal`. `openModal()` auto-wraps
  long `<select>`s with a search box (`enhanceSelects()`); `bindOllamaField()` +
  `ollamaMiniBtnHtml()` add ✦ Ollama fill buttons to editable text fields (edit entry,
  notes, skill/equipment editors, path lore).
- Training data: `sftRecords()`, `dpoPairs()`, `negativeExamples()`, `critiquePrompt()`,
  `evalSplit()`, `promptHash()`
- Prompts: `promptRulesBlock()`, `outputContract()`, `promptTemplates()`, `TEMPLATE_USES`,
  `extractJsonBlock()`, `validateExtracted()`, `bindSalvageTool()`
- Validation: `validateDataset()` / `validateAll()` (backing for the Data Health modal)
- Chrome: `openCommandPalette()`, `startTour()`, theme/compact handling at the bottom of
  `bindExtensionEvents()`

## 7. Verification expectations

- Never commit with `node --check js/app.js` failing, `npm test` red, or the crawl reporting
  failures/runtime errors.
- Tests boot the real app in jsdom; jsdom lacks `URL.createObjectURL` (crawl shims it) and has no
  `localStorage` on `file://` origins (app already guards its storage access).
- Stage files by path; never `git add -A`.

---

## Documentation maintenance protocol

These docs exist so any LLM (or human) can assist without tribal knowledge. Stale docs are worse
than no docs — they poison the shared mind. Therefore:

1. **Same-commit rule.** Any commit that changes behavior described by a doc must update that doc
   in the same commit: world rules, schema, prompts sandwich, commands, repo map, function map.
2. **Verify before trusting.** Docs describe intent. Before acting on a claim ("`tool_use`
   capability is an enum"), confirm it in code/data. If it moved, you just found a stale doc —
   fix it while you are in there (and mention it in your summary).
3. **How to update a doc.** Edit the doc, keep its structure, and update its
   "Maintaining this doc" footer (date + one-line changelog). Do not delete the footer or the
   protocol section: every doc links back here.
4. **What belongs in docs.** Invariants, checklists, maps, and rules that outlive a single task.
   Do not paste task-specific notes, line numbers (they drift — use function/file names), or
   generated output.
5. **Contradiction resolution.** If two docs disagree, the more specific doc wins
   (`data/README.md` over `AGENTS.md` for field details), and you fix the loser in the same commit.
6. **When unsure, ask the data owner** rather than silently bending a world rule or dropping a
   check.

*Maintaining this doc: update sections 2–6 whenever rules, layout, or workflows change; bump the
changelog line below.*
*Changelog: 2025 — created (task-first prompt sandwich, tool_use field, salvage tool, strict
contract, window-fit shell). 2026-12-18 — added UI/UX design standards and the simulator foundation.*


## World Simulator ecology contract

The simulator is a deterministic state machine. Renewable vegetation/herb resource nodes carry `renewable`, `max_quantity`, and `regeneration_per_day`; mineral nodes do not regenerate. Passive regrowth is invoked by explicit runtime ticks and is modulated by tile fertility/moisture. Use `js/simulation/ecology.js` for renewable tile-node advancement/harvesting and `js/simulation/resources.js` for persistent ore, plant, and aquatic entities. These are distinct resource layers; do not collapse finite deposits, living populations, and inventories into renewable tile nodes. Resource extensions are validated by persistence and must remain isolated from Bestiary templates. Harvest amounts must stay non-negative and never exceed node stock; regrowth must respect each node's cap. Keep organism behavior (choosing targets, movement, feeding/drinking/rest) separate until the action/sensory contract is implemented. Cover pure logic in `test/simulation-ecology.test.js` and runtime wiring in `test/simulation-runtime.test.js`.


## World Simulator survival-action contract

Use `js/simulation/survival.js` for explicit per-organism feed, drink, and rest actions. Feeding must check the individual's immutable species-template diet against a resource node food category before consuming stock through `ecology.js`. Drinking requires an actual water tile. Resting can reduce fatigue and restore only an existing stamina pool, capped at its maximum. Successful actions record a deterministic world event and individual history record. Do not silently auto-run these actions from the tick loop; autonomous action selection and movement require a separately tested behavior/sensory layer.


## World Simulator navigation contract

Use js/simulation/navigation.js for pathfinding and organism movement. A* routes are deterministic; diagonal edges cost √2 and may not cut blocked corners. Explicit species movement capabilities and terrain allow-lists take precedence; infer flight/swimming/climbing from tags or habitat only when capability data is absent. Elevation step limits, terrain obstacles, structures marked as movement-blocking, and other living organisms are considered during routing. Positions remain continuous even though route waypoints are tile-based. Movement speed is derived from individual stats, size, fatigue, and optional explicit movement modifiers. Stamina expenditure scales with physical distance and terrain/elevation; do not bypass navigation by directly teleporting organisms. Player movement orders must be recorded as typed command events with deterministic IDs. Runtime ticks replan active routes so newly introduced obstacles or occupants are handled. Keep visual perception, scent/hearing, and autonomous decision selection in separate tested modules.


## World Simulator perception contract

Use js/simulation/perception.js for deterministic multi-modal detection and awareness. Sensory configuration is layered: species template defaults, world-specific species-roster overrides, then individual overrides. Sight uses facing, field of view, line of sight, terrain/elevation/obstacle opacity, light/weather, camouflage, stealth stats/skills, and observer perception. Smell must use source trail history with wind alignment, rain, decay, and scent-absorbing terrain; hearing must use emitted sound events, directional bearings, distance attenuation, wind, acoustic opacity, and sound-blocking barriers. `emitScent()` and `emitSound()` are the deterministic source APIs. Thermal detection uses heat contrast and thermal-specific barriers; magical sight requires a target magical signature/resource and respects wards; echolocation uses acoustic reflectivity and acoustic barriers independently of visible light; vibration sensing uses ground-coupled signatures, substrate conductivity, and vibration blockers. Keep each modality's range, sensitivity, threshold, reason code, source position, and factor breakdown explicit—never collapse them into a generic radius or grant omniscience. Successful detections update shared per-individual last-known position, confidence, and source channels. Awareness decays; intelligence improves retention; recognition increments only across distinct ticks, not repeated calls in one tick.


## Autonomous survival behavior contract

js/simulation/behavior.js is the pure, deterministic Phase 4 autonomy layer. It depends on navigation, perception, and survival action primitives; runtime.js calls it after movement and perception each tick. Keep all decisions per-individual and based on that organism's visible/remembered knowledge, never global omniscience. Routine decision intervals depend on INT/WIS and learned experience; urgent survival needs bypass the interval. Utility scoring must preserve the urgency/opportunity/risk/personality factors, learned action outcomes, and small seeded noise controlled by the heritable genetics.decision_variation value. Offspring callers can pass an inherited value through inherited_genetics.decision_variation; until reproduction is built, do not claim that inheritance execution exists.

Do not silently infer unknown diets. Route to known food/water, evaluate explicit hazard/toxicity metadata and available resistances, and preserve manual movement orders. Memory confidence decays; do not refresh stale resource observations from tiles outside current field of view/line of sight. Keep decision traces and stable failure reasons. Nomadic rest must not require a permanent home. Civilization, leadership/governments, village formation, trade routes, renegades, social communication, parenting, and percentage-based parental-care settings belong to a separate later civilization/social phase and must not delay the autonomous-survival playable milestone.
