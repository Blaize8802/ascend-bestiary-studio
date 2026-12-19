# Simulator Conversion Blueprint

**Status:** Architecture approved; implementation staged.
**Design:** RPG ecosystem · hybrid intelligence · 2.5D isometric world · hybrid world generation · hybrid species introduction · god mode · hybrid evolution.

This document is the implementation contract for extending ASCEND Bestiary Studio into a living fantasy ecosystem simulator. It supplements the existing Next Order-style Evolution Simulator; it does not replace or rename that feature.

## 1. Product boundary

Keep Bestiary Studio as the authoritative authoring environment for species, skills, equipment, proficiencies, titles, stats, resource rules, and authored evolution paths. Add a separate World Simulator that consumes those definitions.

The existing Evolution Simulator answers: "Does this specimen qualify for an authored evolution path?" The new World Simulator answers: "What happens when independently simulated organisms live, interact, reproduce, and evolve in a world?"

Do not duplicate the species catalogue or make the renderer the owner of simulation state.

## 2. Locked design decisions

| Area | Decision | Contract |
|---|---|---|
| Direction | RPG | Preserve fantasy species, skills, magic, combat, titles, and authored evolution paths. |
| Intelligence | Hybrid | Combine species instincts, configurable behavior rules, and later evolving neural-network brains. |
| World | 2.5D | Use X/Y world coordinates plus elevation Z, isometric presentation, and depth sorting; avoid full 3D physics initially. |
| World generation | Hybrid | Generate terrain/biomes/resources from a seed, then permit manual edits and reusable presets. |
| Species introduction | Hybrid | Player chooses eligible starting species and initial populations; ecological spawning and evolution continue naturally. |
| Player role | God mode | Provide world, organism, species, and event intervention, with validation, undo, and event history. |
| Evolution | Hybrid | Authored evolution paths coexist with heritable variation, mutation, selection, and population divergence. |

## 3. Data ownership and invariants

1. Species templates remain the source of truth in `data/creatures.json`; skills/equipment/evolutions remain in their existing JSON catalogues.
2. An organism is a separate persistent record with a stable individual ID, species key, generation, parent IDs, independent stats/resources, needs, position, genetics, intelligence state, lifecycle, and history.
3. Organisms receive deep-cloned template snapshots for the fields needed to preserve their starting identity. Never retain mutable references to species template objects.
4. Editing an organism must not modify the species template. Editing a species template must not silently rewrite existing organisms.
5. Resource maxima derive from the organism's individual stat snapshot: MaxHealth, MaxStamina, MaxMana, MaxBlood, MaxSoul, and MaxAura. Current values are per organism.
6. New simulation saves are versioned and validated. Migrations must be explicit; never silently discard unknown user data.
7. World generation is seeded and reproducible. Manual edits are stored separately from generated terrain so regeneration does not erase authored changes.
8. Simulation logic is independent of rendering, camera state, and UI timing.
9. God-mode actions pass through the same validation and event-recording layer as normal simulation changes.
10. Keep existing locked ASCEND rules intact, including Tier 0 prohibition, skill-vs-armor evolution requirements, and Wild-vs-Raised distinctions.

## 4. Architecture boundaries

- **Content adapter:** reads existing Bestiary data; does not create a second catalogue.
- **Simulation core:** pure deterministic functions for world/organism state, validation, and state transitions.
- **World engine:** seeded terrain, biomes, elevation, climate, resources, and navigation.
- **Organism runtime:** per-individual needs, aging, health, resource pools, reproduction, and lifecycle.
- **Behavior engine:** species instincts and authored rules first; evolving brains later.
- **Combat/skill adapter:** reuses existing battle and skill definitions, adding runtime effects through a tested adapter.
- **Genetics/evolution:** inheritance, mutation, selection, authored evolution qualification, divergence.
- **God mode:** validated commands, undoable changes, event log.
- **Renderer:** 2.5D display only; never authoritative for organism position or simulation time.
- **Persistence/analytics:** versioned world snapshots, event history, population and lineage analysis.

## 5. Phased implementation

### Phase 1 — Simulation data foundation
- [x] Add a standalone, DOM-free simulation core.
- [x] Define versioned world and individual organism records.
- [x] Create individual stat/resource snapshots from existing species templates.
- [x] Add species roster registration and population caps.
- [x] Validate IDs, template identity, resource ranges, and map bounds.
- [x] Add world save/load round-trips, explicit migrations, and persistence tests.
- [x] Add deterministic unit tests and keep existing Studio behavior unchanged.

**Status:** Complete for the Phase 1 foundation. Core records, isolated template snapshots, deterministic individual stat variation, species-specific resource pools, roster registration, spawn limits, structural validation, versioned JSON save/load, and explicit schema migrations are implemented and tested.

**Exit criteria:** create a world record, register a species, spawn distinct organisms, mutate one organism without changing the template or another organism, validate, and save/load the state.

### Phase 2 — Hybrid world generation and editing
- [x] Add seeded terrain and biome generation with predefined presets (temperate forest, volcanic, swamp, arid desert, highlands).
- [x] Add 2.5D tile records with elevation Z, biome, terrain, moisture, temperature, fertility, water, and deterministic resource nodes.
- [x] Add tile-level manual edit overlays that survive regeneration and are applied atomically.
- [x] Add deterministic generation, edit validation, and regeneration tests.
- [x] Add user-created/editable preset management and interactive terrain painting.
- [ ] Add richer region-scale climate generation.
- [ ] Add rivers, caves, structures, vegetation placement, and full resource/ecology simulation.
- [x] Add world save/load and migration support (shared persistence module).

**Status:** The foundational world-authoring milestone is implemented: deterministic generation, a browser-based isometric 2.5D map renderer, click-to-edit terrain tools, reusable custom presets, and versioned save/import/export are available in `simulator.html`. Rich region-scale climate, rivers, caves, structures, and living resource ecology remain future world-content work.

### Phase 3 — Species roster and population
- [x] Species roster registration with starting population, cap, habitat overrides, spawn policy, and genetic variation settings.
- [x] Deterministic initial population seeding from the live Bestiary catalogue, including habitat-tile matching and explicit fallback reporting.
- [x] Population summaries and one-time seeding events.
- [ ] Species picker UI, editable roster controls, spawn preview, and live population panel.
- [ ] Autonomous spawn-policy behavior after initial seeding.

**Status:** The roster and population seeder are headless engines. `spawn_policy` is stored as configuration but does not yet drive natural spawning; initial seeding is a one-time operation.

### Phase 4 — Living ecosystem
- [x] Add a deterministic, manually advanced tick runtime with pause/force controls.
- [x] Advance individual age and hunger/thirst/fatigue/social need values independently; clamp need values.
- [x] Apply configurable health damage when hunger or thirst reaches its maximum.
- [x] Record deterministic death events and update day/time-of-day calendar fields without wall-clock timers.
- [ ] Add movement, navigation, food/water gathering, rest recovery, and resource regeneration.
- [ ] Add reproduction and individual ancestry creation.
- [ ] Add a world-level scheduler and player-facing pause/speed controls.

**Status:** This is an initial needs/aging/death tick kernel, not yet a self-sustaining ecosystem. Needs currently rise; no organism action reduces them, and movement, reproduction, and autonomous behavior are absent.

### Phase 5 — God mode
- Select/inspect/spawn/remove/heal/injure/modify/possess individuals.
- Edit terrain, biomes, resources, weather, and events.
- Force reproduction/evolution with explicit confirmation.
- Undo, event history, and snapshots; template edits remain separate from organism edits.

### Phase 6 — RPG behavior and combat
- Instincts, behavior rules, sensory inputs, targeting, hunting, fleeing, territory, and social behavior.
- Integrate skills, proficiency grants, damage/status effects, equipment, and all six resource pools.
- Reuse the battle engine where its duel abstraction fits; do not force world movement into duel code.

### Phase 7 — Genetics and hybrid evolution
- Inherited traits, mutation, selection, isolation, subspecies, and divergence.
- Authored evolution path qualification and transformations.
- Preserve parentage and historical species identity across transformations.

### Phase 8 — Hybrid intelligence
- Species instincts and rule priorities remain available at every intelligence level.
- Add neural-network brains as an optional evolving decision layer.
- Add memory/learning, brain mutation, and inheritance only after sensory/action contracts are stable.

### Phase 9 — Analytics and scale
- Population, birth/death, lineage, mutation, evolution, extinction, and event timelines.
- Background processing, deterministic replay, profiling, and large-world save optimization.

## 6. First playable milestone

A small editable forest with 3–5 existing species, individually generated organisms, movement, hunger/health/resource needs, simple hunting/fleeing/combat, reproduction, god-mode spawning/editing, pause/speed controls, persistence, and population statistics.

Neural-network learning and unconstrained species divergence are deliberately later milestones.

## 7. Required quality gates

- Unit tests for pure simulation logic.
- Deterministic replay tests for seeded generation and organism variation.
- Isolation tests proving no species-template or cross-organism mutation.
- Save/load round-trip and migration tests.
- Bounds, population-cap, and resource-invariant tests.
- Existing `npm test` and `node test/ux-crawl.js` stay green.
- Generated files are rebuilt where applicable; service-worker shell assets remain synchronized.
- Update AGENTS.md, js/README.md, test/README.md, and README.md in the same change as architecture behavior.

## 8. Current implementation boundary (audited 2026-12-19)

The following status describes the code on branch `fix/species-proficiency-validation` after the Phase 1–2 foundation milestone. A checked item means the underlying engine or player-facing behavior exists as stated.

### Implemented

- **Simulation core —** `js/simulation/core.js` creates schema-version-2 world records and individual organism records; deep-clones a defined subset of species-template fields; generates per-individual stats; creates only applicable resource pools (positive maximum or explicitly enabled); stores genetics/intelligence/lifecycle/history placeholders; registers species; enforces enabled state, population caps, unique IDs, and map bounds; and validates basic world integrity.
- **2.5D terrain and editor —** `js/simulation/world.js` deterministically generates X/Y tiles with elevation, biome, terrain, moisture, temperature, fertility, water, and resource-node data. Five built-in presets and validated custom reusable presets are supported. Manual tile edits are validated, recorded as overlays, and reapplied after terrain regeneration. `simulator.html` and `js/simulation/editor.js` provide an isometric renderer, zoom, tile inspection, elevation/biome/water editing, and responsive controls.
- **Population seeder —** `js/simulation/population.js` reads the live Bestiary catalogue, deterministically seeds initial populations into matching biome/terrain tiles (with explicit fallback reporting), prevents repeat initial seeding, records a seed event, and summarizes total/living/dead organisms by species.
- **Initial runtime —** `js/simulation/runtime.js` advances explicit ticks, age, hunger, thirst, fatigue, and social-need values; clamps needs; applies configurable starvation/dehydration health damage; marks organisms dead and records deterministic death events; and updates day/time-of-day fields.
- **Persistence —** `js/simulation/persistence.js` serializes validated world saves, loads them, migrates schema v1 to v2, rejects future/invalid saves, and preserves unrecognized user fields. Browser UI supports local save/restore plus JSON import/export.
- **Integration/tests —** Simulation modules are loaded in the standalone simulator, linked from `index.html`, included in the service-worker shell cache, and covered by core/population, terrain-generation, runtime, and persistence tests.

### Partially implemented / important limits

- World records carry an isometric projection flag and Z elevation, but there is **no 2.5D renderer, camera, depth sorting, or playable map view**.
- Terrain generation has five fixed presets, not a user-facing preset editor. It does not yet generate the full planned world content (for example rivers, caves, structures, or a living vegetation/resource ecology).
- The map editor currently provides tile inspection, raise/lower, water toggle, and biome painting. It does not yet provide brush-radius painting, selection tools, undo/redo, or richer structure/vegetation placement.
- Species roster fields currently store enabled state, initial/max population, spawn policy, habitat overrides, genetic stat variation, and an initial-seeded flag. Planned fields such as starting generation and per-species can-evolve/can-diverge controls are not yet present. The seeder performs only the initial population pass; stored spawn policies do not yet cause autonomous population growth or spawning.
- Organism records contain placeholder genetics, intelligence, parentage, and history fields. These are data shapes, not functioning inheritance, mutation, neural brains, memory, or relationship systems.
- Resource pools are now species-specific: pools with no positive maximum are omitted unless explicitly enabled by the species `resource_rules`; explicit `enabled: false` suppresses a pool.
- The runtime increases needs and applies starvation/dehydration damage. There are no feeding, drinking, resting, movement, navigation, action selection, reproduction, or resource-regeneration systems. Social need currently has no behavioral consequence.
- Calendar support is currently day and time-of-day only; weather, seasons, and environmental effects are not simulated.
- Event recording currently covers initial population seeding and runtime deaths. There is no general validated command/event system, undo/redo, snapshots, or god-mode tooling.

### Not implemented

- Player-facing World Simulator section, species roster UI, spawn preview, organism inspector, live population dashboard, world renderer, and terrain editor.
- Movement/pathfinding, senses, instincts, configurable behavior rules, hunting/fleeing/territory, world combat, executable skill use, and status effects.
- Food/water/rest actions, reproduction, inherited parentage, mutation, natural selection, authored evolution execution, subspecies/species divergence.
- God-mode selection/manipulation, world events, undo/history controls, snapshots, and possession.
- Neural-network brains, learning/memory, brain inheritance/mutation.
- Analytics/lineage visualizations, background worker, large-world optimization, and richer climate/ecology simulation. World persistence and schema v1→v2 migration are implemented.

### Roadmap interpretation

Phase 1 foundation is **complete**: organism/template snapshots, species-specific pools, validation, versioned saves, and explicit migrations are in place. Phase 2 authoring foundation is **complete**: the world can be generated, viewed, edited, saved, restored, and customized with reusable presets. Broader region-scale climate and world ecology content remain incomplete and should be treated as later Phase 2 expansion rather than a blocker for starting Phase 3. Phase 3 has headless roster/population seeding but is **not complete** because the player-facing UI is absent. Phase 4 has only its initial tick/needs/aging/death kernel; it is **not a living ecosystem yet**. Phases 5–9 remain unimplemented apart from the data placeholders described above.

The existing toolbar item named “Simulator” belongs to the Bestiary's existing evolution-path qualification workflow; it is not the planned World Simulator interface.

---
*Maintaining this document: keep decisions, invariants, phase status, and exit criteria current.*
*Changelog: 2026-12-18 — approved conversion blueprint; audited implementation status; completed Phase 1 persistence/resource-pool foundation and Phase 2 renderer/editor/preset foundation.*
