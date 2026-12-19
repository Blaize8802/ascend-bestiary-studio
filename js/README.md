# js/ — Application Code

Loaded in order by `index.html`: `data/creatures.js` … `data/schemas.js` (7 generated parts) → `prompts.js` → `i18n.js` → `rules.js` → `battle.js` → `simulation/core.js` → `simulation/world.js` → `simulation/ecology.js` → `simulation/survival.js` → `simulation/population.js` → `simulation/runtime.js` → `simulation/persistence.js` → `app.js` (the standalone `simulator.html` loads the simulation editor, then the Species Manager separately).

## i18n.js — UI chrome strings

`window.ASCEND_I18N` holds en/jp tables for the main chrome (view tabs, header menus,
mode labels, common toasts), a `t(key, fallback)` helper, and `applyChrome($)` which
re-labels the static header by element id. The app calls `setLang(state.lang)` +
`applyChrome()` at boot and whenever the language select changes. Extend the tables to
cover more UI; missing keys fall back to English. Species names localize separately
via each creature's `names` field.

## data/ — GENERATED, never hand-edit

One file per entity in `js/data/` (`creatures.js`, `evolutions.js`, `skills.js`, `equipment.js`,
`training_definitions.js`, `regions.js`, `schemas.js`), each assigning its slice of
`window.ASCEND_DATA`, written by `tools/build-data.js` from `data/*.json`. Regenerate with
`npm run build:data`. Splitting keeps diffs reviewable (a skill tweak no longer rewrites a
17k-line blob). `schemas` holds the JSON Schemas from `data/schemas/` (used by boot lint +
Data Health).

## Persistence and structured editor controls

`saveStateLocal()` only marks a workspace saved after localStorage or the IndexedDB
transaction confirms the write. If both stores fail, the header shows a retry/recovery action
and the user can download the current workspace as recovery JSON. IndexedDB snapshots carry
`saved_at` timestamps so boot restore can select a newer database copy when the local copy
is stale.

`keyValueEditorHtml()` / `bindKeyValueEditor()` / `readKeyValueEditor()` /
`fillKeyValueEditor()` provide grouped key-and-value controls for skill flat and percentage
buffs, skill status buildup, equipment defense/element/status maps, creature defense sheets,
and evolution combat/defense thresholds. Evolution threshold editors preserve `>=`, `<=`,
`>`, `<`, and range expressions.

## rules.js — pure logic (`window.ASCEND_RULES`)

No DOM access, shared with tests via CommonJS export. Contains: path evaluation
(`evaluatePath`, `condMet`, `evalSplit`), graph checks (`findEvolutionCycles`,
`findUnreachableSpecies`), the balance report (`balanceReport`, including rarity pyramid and
per-tier rarity coverage), schema validation
(`validateAgainstSchema` — types, required fields, patterns, and closed objects — plus `inferSchema`), localStorage-safe payload pruning
(`stripForLocal`, `payloadHasBase64`), and deterministic placeholder sigils
(`placeholderSigil` — seeded by species name, used wherever a species has no image).
`app.js` wraps/delegates to these — put any new
pure logic here with unit tests in `test/rules.test.js`, and keep `app.js` for DOM wiring
only.

## simulation/core.js — pure simulation foundation (`window.ASCEND_SIMULATION` / CommonJS)

DOM-free, renderer-independent Phase 1 engine contract. `createWorld()` creates a schema-version-3,
paused hybrid-RPG world with isometric 2.5D map metadata and the approved god-mode/hybrid
intelligence/evolution defaults. `addSpeciesToWorld()` registers a species key and population
policy without copying or mutating the catalogue. `createOrganism()` makes an independent
individual record with a deep-cloned species snapshot, per-individual stats, defenses, skills,
proficiency grants, species-specific resource pools, needs, position, genetics, hybrid-intelligence state,
lifecycle, ancestry, and history. `spawnOrganism()` enforces registration, enabled state,
population caps, unique IDs, and world bounds. `validateWorld()` checks state invariants.
Stat variation is opt-in and deterministic from a seed; default individuals preserve the
species base stats. The separate `simulation/world.js` module provides deterministic terrain generation and edit overlays. The core omits resource pools the species does not possess; an explicit `resource_rules[pool].enabled: false` suppresses a pool. `simulation/persistence.js` provides validated serialization, storage adapters, and explicit schema v1→v2→v3 migrations. The standalone `simulator.html` links from the main toolbar and provides a 2.5D renderer, tile inspection/editing, local save/restore, and JSON import/export.

## simulation/world.js — deterministic 2.5D world generation (`window.ASCEND_SIM_WORLD` / CommonJS)

Generates a seeded X/Y tile grid with elevation Z, biome, terrain type, moisture, temperature,
fertility, water, and deterministic resource-node placement. Presets include temperate forest,
volcanic, swamp, arid desert, and highlands. `createPresetLibrary()`, `savePreset()`, `deletePreset()`, and `getPreset()` support reusable custom presets. `regenerateTerrain()` stores generated tiles
separately from composed tiles, then reapplies saved manual edits so regeneration does not erase
player work. `applyTerrainEdit()` validates an allowlist of fields, clamps numeric values, and
applies edits atomically before recording them. `validateTerrain()` checks tile count, bounds,
elevation, and climate values. The standalone editor renders an isometric tile map and supports tile inspection, elevation raise/lower, water toggling, biome painting, custom presets, and world save/import/export. Rich climate, brush editing, and broader ecology content remain future work.

## simulation/runtime.js — deterministic organism runtime (`window.ASCEND_SIM_RUNTIME` / CommonJS)

Pure, timer-free Phase 4 runtime. `advanceWorld()` advances an explicit number of ticks only when the world is unpaused (unless forced), updates each living organism's age and bounded hunger/thirst/fatigue/social needs, advances renewable tile resources, applies configurable starvation/dehydration health damage, records deterministic death events, and advances the in-world calendar. It does not use wall-clock time, rendering, or app state; speed controls belong to the future UI scheduler. Resource regeneration is climate-modulated and capped by each node's maximum quantity. The companion `simulation/ecology.js` exposes `advanceResourceEcology()` and validated `consumeResourceAt()` primitives. `simulation/resources.js` adds persistent, seeded ore deposits, individual plant entities, aquatic schools, per-owner inventories, confidence-based prospecting, finite repeated mining, planting, method-dependent harvesting/catching, plant growth/seed spread, and aquatic population recovery. These world records are optional save extensions and never modify Bestiary templates. Organism-directed food/water gathering, rest recovery, movement, navigation, autonomous behavior, and reproduction remain unimplemented.

## prompts.js — the prompt pack

One constant, `EXPAND_PROMPTS_MD`: a Markdown string whose `## Template N: ...` sections are
split on `\n---\n\n` by `promptTemplates()` in `app.js`. Each template contains an inspiration
example and a `RULES:` tail. Template 3 contains the literal marker
`<PASTE CREATURE JSON HERE>` which the app replaces with the selected species.

Do not put world rules here that are already dynamic — `promptRulesBlock()` (app.js) generates
the rules + file-reference block from `trainingDefs.world_lore_rules` at copy time so prompts
always match the data.

## app.js — all logic (one IIFE)

Grep by function name; line numbers drift. Major areas (see also AGENTS.md §6):

- **State & persistence**: top of the IIFE (`state`), `saveStateLocal()`, `migrateDataset()`,
  `bootIdbRestore()`, IndexedDB fallback, undo/redo (`pushUndoSnapshot()`, `btnUndoShift`).
  Appearance editing uses a detailed evolution-kin interview; factual `appearance` is separate from three independent prompts (`image_prompt`, `portrait_image_prompt`, `detailed_image_prompt`). Legacy records default missing prompt fields safely. Species Bio generation targets a longer natural-history entry and long bios can expand/collapse in the species card. `migrateDataset()` also repairs clone-artifact display names — cloning under a new species
  key must set `names: { en: <new key>, jp: "" }` (see AGENTS.md).
- **Web map**: `renderWeb()`, `selectSpecies()`, layouts (`relaxLayout`, `layoutTierShelves`,
  `layoutByRegion`, `layoutRadial`), overlays (env, diff, edge labels, node power, density),
  context menu (`openNodeContextMenu()`), edge rearranging (`openEdgeMenu()` right-click:
  rewire / move species into path / insert / delete — cycle-guarded via
  `ASCEND_RULES.wouldCreateCycle`, confirm dialog with lore + Ollama lore + tier shift).
- **Inspector**: `buildBestiaryEntryHtml()` (the Bestiary entry), `speciesIntelHtml()` +
  `bindSpeciesIntel()` (ecology tiles, tool-use tile, intel buttons), allocator/bond/deep-duel
  modals.
- **Feature modals**: analytics, balance lab, ecosystem lab, interaction matrix, play tools,
  simulator, training data studio, export center, prompts, lint, import/export diff.
- **Monster Tinder** (`openTinderModal()` + `tinder*` helpers): one-press drafts from a local
  Ollama server (`http://localhost:11434/api/chat`, `format: "json"`), run as a **deck**:
  `tinderPump()` keeps `state.tinderBacklog` topped to `TINDER_BACKLOG_TARGET` in the
  background while you review `backlog[0]`; approve/reject/skip auto-advance. Two prompt
  sources: the built-in single-species prompt (`tinderPrompt()`), or any of the 9 single-job
  templates — `tinderPromptFor()` reuses `promptTemplates()`'s filled sandwich and
  `tinderAutoAttach()` injects live project data (names, example entry, skill registry,
  example paths, tags) superseding the templates' static lists. Replies are classified by
  `tinderClassify()` (creature/skill/equipment/evolution/trainingdef); creature previews
  render through the real inspector (`buildBestiaryEntryHtml()` + `speciesIntelHtml()`,
  read-only); other records as JSON cards. `tinderApprove()` merges into the matching state
  array with an undo snapshot and duplicate-ID blocking, stamping `stat_provenance` as
  `"ollama-tinder (<model>)"`. Settings (host/model/template) live in `tinderCfg` (memory)
  persisted to `localStorage["ascend_tinder"]` when available.
- **LLM tooling**: `promptRulesBlock()` (rules + file refs), `outputContract()` (strict
  JSON-or-nothing appended to everything), `promptTemplates()` + `TEMPLATE_USES` (task header →
  rules → body → contract sandwich), `sftRecords()` / `dpoPairs()` / `negativeExamples()` /
  `critiquePrompt()` (exports), `extractJsonBlock()` + `validateExtracted()` +
  `bindSalvageTool()` (salvage chatty replies), `promptHash()`.
- **Validation**: `validateDataset()` — the authority on world-rule compliance; backs the Data
  Health modal and import diff.
- **Chrome/UX**: command palette (`openCommandPalette()`) with text filtering, Up/Down + Home/End
  result navigation, Enter activation, Escape/outside-click dismissal, and focus restoration; tour
  (`startTour()`), themes, compact mode, keyboard shortcuts — bound in `bindExtensionEvents()` near the bottom.

Conventions: DOM lookups via the cached `loader.$()`; templates are template-literal HTML strings
with `escapeHtml()` on all interpolated data; re-renders go through `renderAll()` / targeted
`render*()` functions.

---

*Maintaining this doc: update the area list and conventions when architecture changes; keep
function names accurate (grep to verify). Changelog: 2025 — created.*

## simulation/population.js — deterministic population seeding (window.ASCEND_SIM_POPULATION / CommonJS)

Seeds each enabled roster entry once from the live Bestiary catalogue. Supports fixed, seeded range, and target-variation counts; Bestiary habitat-to-biome defaults; preferred/tolerated habitat ranking; movement/terrain capability filtering; multiple selected or painted spawn tiles; scattered/group/nest/colony/settlement patterns; small stat and personality variation; sapience-aware naming; and a non-mutating spawn preview. Habitat fallback, mismatches, and population-cap shortfalls are reported. Exposes populationSummary() with living, dead, removed, and per-species totals.

## simulation/species-manager.js — player-facing Phase 3 interface

Adds the first-run/new-world setup wizard and the in-world Species Manager. The wizard configures world seed, dimensions, preset, and initial species before generating a world. New worlds are not silently generated before first-run setup. The manager supports multi-select Bestiary search, estimated biome/climate suitability, multi-dimension grouping, table/cards, world-specific population/habitat/spawn settings, preview/seeding, pause-future-spawning vs remove-existing controls, and individual inspection/taming. It never mutates the source Bestiary catalogue. species-manager.js depends on the editor bridge exported by simulation/editor.js.

## simulation/persistence.js — versioned world saves (`window.ASCEND_SIM_PERSISTENCE` / CommonJS)

Validates and serializes world saves, deserializes and migrates schema v1→v2→v3, rejects unsupported future schemas and invalid worlds, and provides storage adapters. Migrations preserve unrecognized top-level data, remove legacy zero-maximum resource placeholders, and add Phase 3 population, habitat, personality, and identity defaults.

## simulator.html / simulation/editor.js — World Simulator interface

Standalone browser-based 2.5D world authoring surface linked from the Bestiary toolbar. It renders generated terrain as isometric diamonds with elevation faces, supports zoom and tile inspection, and applies validated raise/lower, water, biome, and spawn-region edits. Custom preset definitions are stored in browser storage and reused for generation. The editor exports a small bridge for world creation, selected-tile access, rendering, saving, and unsaved-state feedback. World save/restore uses the versioned persistence module; JSON import/export supports portable backups. Organism behavior remains a separate simulation system and this page does not replace the Bestiary Evolution Simulator.


## simulation/ecology.js — deterministic world resource ecology (`window.ASCEND_SIM_ECOLOGY` / CommonJS)

Advances renewable vegetation and herb nodes using per-tile fertility/moisture, with a per-node regeneration rate and hard maximum stock. Mineral nodes remain non-renewable. Legacy vegetation/herb nodes without explicit renewal metadata receive conservative defaults on first advancement. `consumeResourceAt()` validates positive amounts and tile bounds, harvests only the matching node, and never permits negative stock. The module is renderer-free and deterministic; runtime ticks invoke passive regrowth. Organisms do not yet autonomously seek or consume these resources.


## simulation/survival.js — explicit individual survival actions (`window.ASCEND_SIM_SURVIVAL` / CommonJS)

Provides deterministic `feedOrganism()`, `drinkOrganism()`, and `restOrganism()` actions. Feeding checks the individual's preserved species diet against the resource node's food category, then consumes stock through the ecology module and lowers hunger. Drinking requires a water tile and lowers thirst. Resting lowers fatigue and restores an existing stamina pool without exceeding its maximum. Successful actions append deterministic world events and individual history records. These are explicit action primitives; they do not yet select targets, move organisms, or run autonomously.


## simulation/navigation.js — deterministic A* movement (window.ASCEND_SIM_NAVIGATION / CommonJS)

Provides deterministic A* tile routing while keeping individual X/Y positions continuous. Diagonal edges cost √2, corner-cutting is prevented, and traversal accounts for explicit or conservatively inferred swimming/flying/climbing capabilities, terrain allow-lists, elevation steps, map obstacles, and occupied organisms. Movement speed derives from individual AGI/DEX/END/STR, size, fatigue, and optional condition modifiers. Terrain/elevation influence stamina expenditure; routes are replanned each tick when the world changes. setMovementGoal() and stopMovement() write typed, deterministic command records to the world event log, making player-issued movement reproducible. The runtime advances active movement orders; it does not yet choose destinations autonomously. Visual perception and sensory memory are separate follow-on systems.


## simulation/perception.js — multi-modal perception and awareness (ASCEND_SIM_PERCEPTION / CommonJS)

Normalizes layered species/world/individual profiles for sight, smell, hearing, thermal, magical, echolocation, vibration, and recognition. Sight uses field of view, line-of-sight opacity/elevation, light/weather, camouflage, stealth stats, and skills. Smell uses persistent deterministic trails with wind direction/strength, rain washout, trail age decay, and terrain scent absorption; `emitScent()` can add explicit trails. Hearing uses short-lived `emitSound()` events plus movement footsteps, directional bearings, distance attenuation, wind, acoustic tile transmission, and sound-blocking obstacles. Thermal vision compares target heat with ambient temperature, respects thermal concealment and thermal barriers, and works independently of visible light. Magical sight detects configured mana/aura/soul pools or explicit magical signatures and respects magical wards. Echolocation uses scheduled conceptual pings and acoustic reflectivity/occlusion without requiring light or visual line-of-sight. Vibration sensing requires ground-coupled signatures and considers endpoint substrate conductivity, intermediate transmission, and vibration blockers. `detectBy*()` exports expose per-channel diagnostics; `detectAllModalities()` combines them; `advanceWorldPerception()` emits/decays sensory traces, spatially checks nearby sources, and records modality-labelled awareness. Confidence decays over time, intelligence improves retention, and distinct-tick encounters build familiarity and recognition.


## simulation/behavior.js — autonomous survival decisions (ASCEND_SIM_BEHAVIOR / CommonJS)

Runs deterministic, per-organism survival utility decisions after movement and perception. Urgent hunger, thirst, and fatigue can trigger immediate decisions; routine decisions use individual intervals influenced by INT/WIS and learned experience. Candidate actions are scored from need urgency, visible/remembered opportunity, route cost, food quality/freshness/preference, hazard/toxicity risk, personality, learned action outcomes, and a small reproducible decision-variation gene stored in genetics.decision_variation. The gene can be supplied through inherited_genetics.decision_variation for future offspring inheritance; reproduction itself remains a later phase.

Organisms discover tiles through their own field of view and line of sight. Resource/water/rest-site memory has confidence and time decay; stale knowledge is not refreshed from unseen tiles. The engine can autonomously route to forage or water, rest at a safe current location or remembered shelter, and explore nearby frontier tiles when no known food/water target is viable. It preserves manual movement orders, records decision traces and action events, learns from action outcomes, and exposes reason/factor data for debugging. Nomadic rest strategy is supported without requiring a permanent den. Advanced investigation rules, communication, injuries, predation, social systems, and multi-stage plans remain later work.


Autonomous drinking resolves a traversable approach tile next to a known water tile, allowing terrestrial organisms to drink from a bank without entering water. The survival action supports this through an explicit allow_adjacent_access option; the default direct-action behavior remains unchanged.


## simulation/environment.js — environmental exposure, injuries, and acclimatization

Applies configured world/tile hazards using damage-type defenses and optional environmental resistance; species/individual temperature tolerances create heat/cold exposure only when explicitly configured. World-specific preferred/tolerated habitat lists create gradual habitat stress when an organism lives outside those zones. Individual acclimatization tracks hazard, temperature, and biome exposure without modifying species templates or other individuals. Injuries are persistent records with configurable mobility impact and recovery rate; navigation applies their movement penalty. Runtime events capture exposure, injuries, recovery, and environmental death causes.


## simulation/operations.js and operations-ui.js — player-facing world operations

Provides the persisted operations extension for actor/world/workshop/farm inventories; quality- and provenance-preserving transfers; persistent direct/manual/autonomous work orders; workshop creation and staged recipe processing; configurable farm plots with planting, tending, harvest, and cadence-limited autonomous jobs; trap placement, triggering, capture/release/reset; and waypoint flight plans with altitude and movement modes. The simulator's Operations tab and selected-tile quick actions expose these capabilities. The operations extension is validated and saved alongside schema-v3 worlds without changing Bestiary templates or requiring a schema-version bump. This is an initial playable foundation: weather-aware flight physics, altitude-aware navigation/collision, advanced organism trap learning, detailed farming agronomy, full forging station chains/recipe discovery, and complete autonomous skill/job suitability remain follow-on work.


Operations refinements include named chest/barrel/stockpile/warehouse/cart/vault inventories with optional capacity checks; provenance records for mined ore, gathered plants, aquatic catches, farm harvests, custom recipe outputs, and transfers; multi-tick forging work-order stages; custom alloy-ratio recipes; separate farm automation switches; configurable trap target/trigger fields and capture inspection; and multi-stop altitude-aware flight route input. This remains a first-pass model: storage containers do not yet implement physical hauling/pathfinding, and most advanced station/environment rules remain future work.
