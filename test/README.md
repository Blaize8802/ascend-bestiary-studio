# test/ — Verification

Self-contained Node scripts (no test framework; plain jsdom). All must pass before any commit:
`npm test` (smoke + rules + battle unit tests) and `node test/ux-crawl.js` (crawl).

## rules.test.js — 77 checks (pure logic)

Unit tests for `js/rules.js` (loaded via CommonJS, no DOM): djb2 hashing, split/condition
evaluation, `evaluatePath` lookups, cycle detection, `wouldCreateCycle` rewire guards,
reachability, schema validation (string patterns, closed-object constraints, and explicit null handling), balance
report math, stat-range rules, seeded PRNG, and storage pruning. Run alone with
`npm run test:rules`.

## battle.test.js — 10 checks (pure duel engine)

Unit tests for `js/battle.js` (CommonJS, injected stat helpers + seeded PRNG): winner
resolution, populated combat log, deterministic reproduction with the same seed, modifier
flags, stat-mismatch resolution. Run alone with `npm run test:battle`.

## simulation.test.js — 14 checks (pure simulation core)

Tests versioned world defaults, 2.5D metadata, bounded dimensions, species registration,
organism snapshot isolation, per-individual resource pools, deterministic optional stat
variation, spawn eligibility, population caps, bounds, unique IDs, world validation, deterministic habitat-aware population seeding, idempotency, fallback reporting, and population summaries.
Run with `node test/simulation.test.js`; included in `npm test`.

## Population coverage (simulation.test.js)

Additional checks cover deterministic habitat-aware initial population placement, one-time seeding, missing-template and habitat-fallback reporting, disabled species, and living/dead population summaries.

## world-generation.test.js — 13 checks (pure terrain engine)

Tests seeded terrain determinism, seed variation, bounded tile data, all world presets,
manual edit overlays surviving regeneration, atomic edit validation, clamped edits, bounds,
terrain validation, and generation limits. Run with `node test/world-generation.test.js`; included in `npm test`.

## simulation-runtime.test.js — 6 checks (pure organism runtime)

Tests pause/force behavior, deterministic age and needs progression, need clamping, dead-organism freezing, starvation/dehydration damage, deterministic death-event IDs, per-tick renewable resource regrowth, and invalid tick/rate rejection. Run with `node test/simulation-runtime.test.js`; included in `npm test`.

## smoke.js — 235 checks

Checks that the service worker precache contains every existing app script and stylesheet, then boots the real app in jsdom (`runScripts: "dangerously"`) and asserts the important surfaces:
web render counts (incl. time-gated paths rendering with time preview off), node selection + inspector (incl. card export button), radar partition (Body/Mind/Pools), inspector and tier z-score groups, compare/Tinder/print/Balance Lab/simulator radar parity, compare arena benchmark rendering, Prime Example toggle/undo persistence, unlimited multi-marking, curated Prime Skill toggles + prompt exemplars, all 38 imported Stat & Ability Skills with source metadata and empty unverified bonuses, UI badges, CSV/JSON/print/snapshot exports, Tinder exemplar selection and AI-flag reset, breadcrumbs,
all five views, keyboard shortcuts, themes, the prompts modal (usage guide, template cards,
output contract, salvage tool round-trip), training data (provenance, strict toggle), balance
lab, simulator, analytics (incl. balance report + graph checks on live data), storage pruning,
bundled schemas, save-recovery failure/fallback/retry/export flows, grouped skill/equipment bonus editors with AI-fill and save round-trips, 14-value creature defense menus including zero values, evolution stat/defense threshold pickers (comparators and ranges) with undo, proficiency-grant editor (skill/magic/attribute categories, named grants, positive levels, duplicate rejection, and persistence), evolution rearranging (edge context menu, `wouldCreateCycle` guards, functional rewire + undo, picking-mode highlight, Esc cancel), species skills editor (full-catalogue checklist with search, level stepper, apply + undo), searchable dropdown filtering + Ollama field buttons (select search narrows a 69-option species list, ✦ buttons fill bio from mocked model), play tools, monster tinder (mocked Ollama fetch: connect, deck backlog + companion skills/equipment, inspector-parity card, template picker, reject
tally, approve adds to web, template sandwich + skill merge, duplicate-name update banner, side-by-side merge menu applies fields in
place without adding a species (Keep-current honored per field), evolution drafts render rich path cards instead of raw JSON), species rename
via the Edit Entry modal (name field present, duplicate blocked, map node + inspector follow the
rename, rename back restores) plus an XSS fuzz round (a hostile species name must render as text,
never markup), tool_use data completeness, danger-rank filter (F empties the web, C narrows it, clearing restores), rank-ladder + power-axis arrangements (nodes repositioned), odd-one-out tinder mode (10-card prompt with power ladder, verdict card with Apply fix, reject logs), web-AI provider switch (OpenAI-compatible /models +
/chat/completions with Bearer key, provider toggle swaps field groups), and boot
performance (< 18s; generous
for shared CI runners).

## ux-crawl.js — 142 checks + error capture

Boots the app, dismisses the onboarding tour, then systematically: toggles every toolbar control,
applies all four layouts, opens and REOPENS every modal (stale-cache regression check),
exercises in-modal runners (Balance Lab, invasion, all training exports, play tools, simulator,
export downloads), drives the Species Intel panel (allocator, IV roll, bond, deep duel), cycles
themes/lang/season/time, switches views, opens the node context menu, fuzzy-searches, runs
undo/redo ×5, opens the Ctrl+K command palette, verifies dialog semantics, Up/Down + Home/End selection, filtering, Enter activation, Escape and outside-click dismissal with focus restoration, then asserts render sanity (nodes positioned
with content, stylesheets + CSS rules parsed, utility classes applied) and runs a hand-rolled
a11y lint (inputs labeled, buttons named, images alt'd, modal dialog role). Collects `window.onerror`, jsdom errors, and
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

Rules tests: 77 checks (path eval, cycles + rewire cycle guards, schema, balance report incl. rarity pyramid + per-tier
coverage, sigil determinism, storage pruning).

*Maintaining this doc: keep check counts and coverage lists current when tests change. Changelog:
2025 — created (smoke 44, crawl 113).*

## Simulation persistence tests

`node test/simulation-persistence.test.js` (5 cases) verifies versioned world serialization, schema v1→v2→v3 migration, preservation of extension fields, invalid/future save rejection, and storage-adapter round-trips. `test/simulation.test.js` (29 cases) covers isolated world-specific roster settings, sapient/feral naming, inherited personality, taming, removal, population ranges/previews, terrain-access filters, and hard/soft/god-mode cap behavior. `test/world-generation.test.js` (14 cases) covers custom preset creation, validation, lookup, and deletion. `test/simulation-ui.test.js` checks setup-wizard/manager markup, script ordering, editor bridges, and offline cache integration.

## Phase 3 UI integration tests

`node test/simulation-ui.test.js` guards the first-run world setup wizard, the in-world Species Manager, persistent ore/plant/aquatic tile-inspector output, key control IDs, script dependency order, new-world editor API, and service-worker caching of the resource and manager modules. These checks complement the pure simulation tests; they do not replace browser-level interaction testing.


## simulation-ecology.test.js — 5 checks (pure resource ecology)

Tests renewable resource metadata, climate-modulated regrowth and maximum stock, static mineral nodes, bounded harvesting, legacy-node defaults, deterministic replay, and invalid elapsed-time handling. Run with `node test/simulation-ecology.test.js`; included in `npm test`.


## simulation-survival.test.js — 7 checks (explicit survival actions)

Tests diet-compatible feeding and resource consumption, plant/animal diet restrictions, water-tile drinking, fatigue/stamina recovery, invalid/dead-organism handling, and unique deterministic action events. Run with `node test/simulation-survival.test.js`; included in `npm test`.


## simulation-navigation.test.js — deterministic navigation and movement

Tests A* route stability and √2 diagonal costs, diagonal corner protection, capability-aware elevation and water traversal, occupied/obstacle collision, stat/size/fatigue speed derivation, replayable movement command records, continuous movement and stamina costs, dynamic replanning, runtime integration/replay determinism, and invalid movement orders. Run with node test/simulation-navigation.test.js; included in npm test.


## simulation-perception.test.js — multi-modal sensory detection and awareness

Tests configurable species/world/individual sensory profile inheritance; visual field-of-view, terrain/elevation/obstacle line-of-sight, partial opacity, darkness, weather, camouflage, stealth, and perception skills; scent emission/trail retention, wind direction, rain washout, terrain absorption, and scent blocking; explicit sound events, movement-footstep support, directional hearing, wind and acoustic blockers; thermal heat contrast and thermal barriers; magical signatures, resource-pool sensing and wards; echolocation reflectivity and acoustic occlusion; vibration signatures, substrate conductivity and vibration barriers; shared multi-channel awareness, source labels, recognition, decay, and deterministic runtime integration. Run with `node test/simulation-perception.test.js`; included in `npm test`.


## Autonomous behavior tests

simulation-behavior.test.js covers urgent-vs-routine scheduling, autonomous feeding and drinking, remote resource routing, strict unknown-diet handling, field-of-view-limited resource knowledge, deterministic/inheritable decision-variation genes, experience-scaled decision timing and planning horizon, runtime integration, and nomadic rest behavior. Run with node test/simulation-behavior.test.js; included in npm test.


## simulation-environment.test.js — environmental exposure and injuries

Tests defense-mitigated configured hazards, explicit heat/cold tolerance, the absence of invented climate weaknesses, habitat mismatch and biome acclimatization, injury movement penalties/recovery, environmental runtime integration, and acquired hazard resistance. Run with `node test/simulation-environment.test.js`; included in `npm test`.


## simulation-resources.test.js — persistent world resource systems

Tests deterministic seeding and idempotency for ore veins, plants, and aquatic populations; non-omniscient prospecting; finite ore extraction and inventory; plant growth, propagation, sustainable harvesting and planting; method-dependent fishing and population recovery. Run with `node test/simulation-resources.test.js`; included in `npm test`.


## simulation-operations.test.js — shared operations and industry

Covers inventory transfers and provenance; assigned and autonomous work orders; runtime advancement of operations; recipe/facility/temperature/quality-aware forging; managed plots, planting, tending, harvesting, and autonomous farm scheduling; persistent traps and capture recovery; flight capability/waypoint/altitude handling; and save/load validation of operation state. The UI integration test also checks operation-tab markup, script dependency order, and offline caching. Run with `node test/simulation-operations.test.js`; included in `npm test`.


The operations suite additionally checks container capacity constraints, mining/harvesting/fishing provenance, custom alloy ratios and compatible alloy furnaces, multi-tick forging-stage progression, and God-mode flight overrides/multi-stop routes.
