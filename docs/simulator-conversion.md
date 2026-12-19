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
- Add a standalone, DOM-free simulation core.
- Define versioned world and individual organism records.
- Create individual stat/resource snapshots from existing species templates.
- Add species roster registration and population caps.
- Validate IDs, template identity, resource ranges, and map bounds.
- Add deterministic tests and keep existing Studio behavior unchanged.

**Exit criteria:** create a world record, register a species, spawn distinct organisms, mutate one organism without changing the template or another organism, validate, and save/load the state.

### Phase 2 — Hybrid world generation and editing
- [x] Add seeded terrain and biome generation with reusable presets.
- [x] Add 2.5D tile records with elevation Z, biome, terrain, moisture, temperature, fertility, water, and deterministic resource nodes.
- [x] Add manual edit overlays that survive regeneration and are applied atomically.
- [ ] Add reusable preset editing, richer region-scale climate generation, and interactive terrain painting.
- X/Y grid plus elevation Z and isometric projection metadata.
- Terrain/biome/resource manual edits stored as overlays.
- World save/reload and deterministic regeneration tests.

### Phase 3 — Species roster and population
- [x] Species roster registration with starting population, cap, habitat overrides, spawn policy, and genetic variation settings.
- [x] Deterministic initial population seeding from the live Bestiary catalogue, including habitat-tile matching and explicit fallback reporting.
- [x] Population summaries and one-time seeding events.
- [ ] Species picker UI, editable roster controls, spawn preview, and live population panel.

### Phase 4 — Living ecosystem
- [x] Add a deterministic, manually advanced tick runtime with pause/force controls.
- [x] Advance individual age and needs independently; clamp need values and apply configurable starvation/dehydration damage.
- [x] Record deterministic death events and update the world calendar without relying on wall-clock timers.
- [ ] Add movement, navigation, food/water gathering, rest recovery, and resource regeneration.
- [ ] Add reproduction and individual ancestry.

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

## 8. Current implementation boundary

Implemented foundations now include versioned world/organism state, independent individual snapshots/resources, deterministic seeded terrain generation, biome/resource tiles, non-destructive manual terrain overlays, deterministic initial population seeding, habitat override placement, population summaries, and idempotent population seeding. The roster and runtime engines are headless: there is still no live 2.5D renderer, interactive terrain editor, pathfinding, movement/needs decision AI, combat AI, reproduction, god-mode UI, or natural evolution. Phase 4 now includes deterministic age/needs/lifecycle ticking, but food/water/rest actions and movement remain unimplemented.

---
*Maintaining this document: keep decisions, invariants, phase status, and exit criteria current.*
*Changelog: 2026-12-18 — approved conversion blueprint; Phase 1 organism foundation, Phase 2 deterministic terrain/edit-overlay kernel, Phase 3 headless population seeding, and Phase 4 initial deterministic needs/aging/lifecycle runtime implemented.*
