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
- [ ] Add rivers, cave networks, and authored structures. Cave work should include surface entrances, connected underground passages/chambers, subterranean terrain and resources, elevation/layer transitions, species-specific cave access, and cave lighting/visibility that uses the perception system. Treat caves as explorable world spaces connected to surface navigation, not just decorative tiles; renewable resource-node behavior is tracked in Phase 4.
- [x] Add world save/load and migration support (shared persistence module).

**Status:** The foundational world-authoring milestone is implemented: deterministic generation, a browser-based isometric 2.5D map renderer, click-to-edit terrain tools, reusable custom presets, and versioned save/import/export are available in `simulator.html`. Rich region-scale climate, rivers, caves, structures, and living resource ecology remain future world-content work.

### Phase 3 — Species roster and population
- [x] Species roster registration with world-specific overrides; Bestiary templates remain read-only to the simulator.
- [x] First-run/new-world setup wizard for world seed, dimensions, preset, and initial species; searchable Bestiary species picker with multi-select and multi-dimension grouping.
- [x] Switchable roster table/card layouts and separate controls for pausing future spawning versus removing existing individuals.
- [x] Configurable starting counts (fixed, seeded range, or target with variation), species/world/regional cap settings, and soft/hard cap policy.
- [x] Per-species spawn pattern and placement settings: scattered, spatially clustered groups/packs, nests, colonies, settlements; habitat-first, multiple selected tiles, painted regions, or anywhere.
- [x] Bestiary habitat defaults mapped from common habitat terms into biome preferences, alongside world-specific preferred/tolerated biome and terrain overrides.
- [x] Deterministic spawn preview and one-time initial population creation with habitat mismatch, explicit-placement fallback, movement/terrain accessibility, and cap shortfall reporting.
- [x] Individual inspector for identity, stats, genetics, resources, skills, needs, personality, ancestry, intelligence settings, lifecycle, and history.
- [x] Sapient/feral identity rules: explicitly sapient species receive names by default; feral individuals remain unnamed until tamed, then can use a species name pool or an entered name.
- [x] Small default genetic variation and inherited personality tendencies with randomized individual traits.
- [ ] Complete natural spawn-policy execution and integrate spawning with the later reproduction/ecology systems. Automatic population replenishment is disabled by design.

**Status:** The first-run setup wizard collects world settings and starting species before generating a new world. The in-world Species Manager then lets players manage the roster, preview initial populations, create individuals, and inspect or tame them. Settings are stored on the world roster; they never write back to the creatures data or the live Bestiary catalogue. Common habitat terms map to suggested biome IDs; player overrides remain authoritative. Initial placement respects explicit movement/terrain access data and conservative aquatic/flying/climbing signals when present. Schema v3 adds explicit v1→v2→v3 migrations.

**Exit criteria still open:** natural population entry should be connected to real movement, reproduction, habitat survival, and ecology behavior. The user has explicitly chosen no automatic replenishment, so no scheduled or threshold-based population refill is planned.
### Phase 4 — Living ecosystem
- [x] Add a deterministic, manually advanced tick runtime with pause/force controls.
- [x] Advance individual age and hunger/thirst/fatigue/social need values independently; clamp need values.
- [x] Apply configurable health damage when hunger or thirst reaches its maximum.
- [x] Record deterministic death events and update day/time-of-day calendar fields without wall-clock timers.
- [x] Add deterministic renewable vegetation/herb resource-node regrowth and validated tile-harvesting primitives.
- [x] Add explicit, deterministic feeding, drinking, and resting action APIs with needs/resource recovery and action history.
- [ ] Add autonomous behavior that selects and schedules survival actions.
- [x] Add deterministic A* pathfinding, continuous tile-relative movement, capability-aware elevation/terrain/organism collision, √2 diagonal cost, stat/size/fatigue-derived speed, terrain/elevation stamina cost, and dynamic route replanning.
- [x] Add configurable visual perception with species/individual field of view, line-of-sight opacity/elevation checks, darkness/weather modifiers, camouflage/stealth stat and skill scoring, decaying target knowledge, and encounter-based individual recognition.
- [x] Add persistent scent trails and wind-, rain-, age-, and terrain-modulated odor detection with a directional tracking bearing.
- [x] Add emitted sound events, movement footsteps, directional hearing, acoustic attenuation, wind effects, and sound-blocking obstacles.
- [x] Implement distinct thermal, magical, echolocation, and ground-vibration detection channels with modality-specific signatures, range, attenuation, barriers, and diagnostics.
- [ ] Add reproduction and individual ancestry creation.
- [ ] Add a world-level scheduler and player-facing pause/speed controls.

**Status:** The tick kernel advances needs, aging, death, passive resource regrowth, issued movement orders, and deterministic multi-channel perception. A* uses deterministic tile routing while organism positions move continuously between tile centers; diagonal edges use √2 cost, and terrain, elevation, occupancy, movement capabilities, fatigue, and stamina affect traversal. Movement orders are saved as typed command records in the world event log. Perception combines visual line-of-sight, camouflage and stealth scoring; persistent scent trails shaped by wind, rain, age, and terrain; directional sound events and acoustic obstruction; heat-signature detection; ward-aware magical signatures; acoustic echolocation; and ground-vibration propagation. Each channel reports its own detection reason, strength, bearing/position, and factor breakdown, then contributes to decaying individual awareness and encounter recognition. Organisms still do not autonomously choose movement or survival targets. Autonomous decisions, reproduction, predation, and social/ecology systems remain open.

### Phase 5 — God mode
- Select/inspect/spawn/remove/heal/injure/modify/possess individuals.
- Edit terrain, biomes, resources, weather, and events.
- Force reproduction/evolution with explicit confirmation.
- Undo, event history, and snapshots; template edits remain separate from organism edits.

### Phase 6 — RPG behavior and combat
- Instincts, behavior rules, sensory inputs, targeting, hunting, fleeing, territory, and social behavior.
- **Governments and governance — brainstorm, design, and implement (the umbrella system).** Treat government as the broader societal and political system, with the existing leadership-system idea as one component. Brainstorm how communities organize, establish and legitimize authority, make and enforce collective decisions, define laws or customs, allocate shared resources, manage territory and external relations, resolve disputes, form alliances, and change, fragment, or collapse. Keep government forms, scope, legitimacy, membership, institutions, and mechanics open for a dedicated design pass.
  - **Leadership system — brainstorm, design, and implement as part of governance.** Establish species-appropriate leadership structures and determine how leaders emerge, are recognized, earn or lose authority, make group decisions, coordinate followers, face challenges, and are replaced through succession. Define how leadership interacts with hierarchy, relationships, loyalty, group roles, intelligence, and group survival.
- **Village formation and growth — brainstorm, design, and implement.** Villages should be able to form and develop as populations settle and organize, rather than existing only as spawn-pattern labels or pre-placed scenery. Explore settlement site selection, population needs, resource access, water, safety, specialization, infrastructure, social organization, and how settlements expand, relocate, merge, or decline.
- **Trade routes and inter-settlement trade — brainstorm, design, and implement.** Trade routes should emerge as villages and other settlements form and develop, connecting communities through demand, surplus, resource specialization, distance, terrain, travel capability, and route safety. Explore how routes are discovered, established, used, maintained, disrupted, protected, and abandoned, alongside the exchange and transport of goods and the relationships created by trade.
- **Renegades — brainstorm, design, and implement.** Explore individuals and groups who operate outside, leave, are exiled from, defect from, or break away from established villages and governments. Consider varied causes and outcomes—such as independence, conflict, exile, dissent, survival, or splinter communities—and how renegades interact with settlements, leadership, governments, and trade routes. Do not assume all renegades are inherently hostile or criminal.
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

The following status describes branch fix/species-proficiency-validation. A checked item means the underlying engine or player-facing behavior exists as stated.

### Implemented

- **Simulation core —** js/simulation/core.js creates schema-version-3 worlds and individual organisms; snapshots species templates without shared mutable references; creates species-specific resource pools; stores genetics, personality, identity, needs, skills, ancestry, lifecycle, and history; registers world-specific species settings; validates organism identity, resources, IDs, and map bounds; supports roster updates, pausing future spawning, removing existing individuals, and taming/naming.
- **World generation/editor —** js/simulation/world.js, simulator.html, and js/simulation/editor.js provide deterministic terrain, elevation, biome/climate/resource tiles, five built-in presets, reusable custom presets, an isometric 2.5D renderer, tile inspection, elevation/biome/water editing, save/restore, and JSON import/export.
- **Species Manager —** js/simulation/species-manager.js provides a searchable multi-select Bestiary picker, optional climate-fit filtering, selectable multi-dimension grouping, switchable table/card roster layouts, world-specific configuration, spawn preview, pause/resume, and separate existing-organism removal controls.
- **Population engine —** js/simulation/population.js supports fixed/range/target-variation starting counts, deterministic habitat preference ranking and fallback reporting, selected/painted spawn tiles, scattered/group/nest/colony/settlement patterns, one-time seeding, cap-aware shortfall reporting, and living/dead population summaries.
- **Organism inspection and naming —** the inspector exposes identity, stats/defenses, genetics/ancestry, skills/proficiencies, resource pools, needs/personality, instincts/rules, lifecycle, and history. Sapient naming is enabled per roster species; feral individuals are unnamed until tamed.
- **Persistence —** js/simulation/persistence.js validates and serializes world saves, preserves unknown extension fields, rejects future/invalid saves, and migrates schema v1→v2→v3.
- **Navigation —** js/simulation/navigation.js provides deterministic A* route planning, capability-aware terrain/elevation/occupancy checks, diagonal corner protection, stat/size/fatigue-derived continuous movement, terrain-sensitive stamina use, route replanning, and typed movement command events.
- **Perception —** js/simulation/perception.js provides deterministic visual, smell, hearing, thermal, magical, echolocation, and vibration detection. Scent trails persist with age decay and wind/rain/terrain attenuation; sounds are emitted as events (including movement footsteps) and propagate with directional bearings, wind, acoustic opacity, and sound-blocking obstacles. Thermal vision uses heat contrast and thermal barriers; magical sight requires detectable magic and respects wards; echolocation uses acoustic reflections independently of light/visual opacity; vibration sense uses ground-contact signatures, substrate conductivity, and vibration-blocking barriers. All channels feed the same per-individual memory with source labels, last-known positions, decaying confidence, reason codes, and factor breakdowns.
- **Integration —** the standalone simulator loads the Bestiary data as its catalogue, uses the same world save, and includes the Species Manager and navigation scripts in the offline service-worker cache.

### Partially implemented / important limits

- Bestiary habitat prose is preserved and displayed, with conservative keyword mappings for common forest, grassland, desert, swamp, mountain, volcanic, and aquatic habitats. Unrecognized habitat prose remains descriptive only; player-defined world overrides drive the exact biome/terrain filter.
- Species recommendations combine available temperature-range overlap with biome keyword mapping. They do not yet consider region-specific resource abundance, seasonal changes, or full biome/ecology compatibility.
- Painted spawn areas and multiple selected map tiles are supported. Existing explicit movement/terrain access fields and conservative aquatic/flying/climbing cues screen inaccessible tiles; missing capability data does not invent elevation restrictions. Region-based population caps only apply when terrain tiles have a region_id; the current terrain generator does not yet assign full administrative/ecological regions.
- Group, pack, nest, colony, and settlement patterns create deterministic spatial clusters and group identities, not rendered nests, colonies, buildings, or social structures.
- Habitat-mismatch placements are reported, but survival consequences are not active until the living ecosystem/habitat simulation is implemented.
- Species sapience is conservative: explicit sapience/sentience data or an exact Sapient/Sentient tag is recognized automatically. Other species can be marked sapient in the world-specific roster.
- The simulator stores natural/hybrid spawn-policy settings, but does not yet run autonomous births or ecological migration. No automatic replenishment is implemented, per the approved design.
- God-mode cap override policy is represented in the core; a dedicated manual spawn/override interaction is still part of the later God Mode phase.
- The runtime advances needs, aging, starvation/dehydration damage, death, passive renewable resource regrowth, active navigation orders, and all implemented sensory channels. Movement uses A*, continuous positions, capability-aware elevation/terrain/occupancy checks, √2 diagonal cost, stat/size/fatigue-derived speed, terrain/elevation stamina costs, and per-tick replanning. A separate survival action module supports explicit feeding/drinking/resting with history/event records. Feeding and drinking require the organism to occupy the resource/water tile; remote tile consumption is rejected. Autonomous scheduling, reproduction, combat, and full dynamic weather simulation remain future work.

### Not implemented

- Full ecology actions: autonomous survival-action selection, reproduction, and predation. Navigation and all current sensory channels work, but organisms do not yet choose destinations or survival actions autonomously. Resource regrowth, tile harvesting, and explicit feeding/drinking/resting actions are not yet driven by autonomous behavior.
- World combat, executable skill use, status effects, equipment actions, and full resource-pool consumption.
- Authored and natural evolution execution, inheritance, mutation, selection, subspecies, and species divergence.
- Complete god-mode command history, undo/redo, world event editing, snapshots, possession, and direct manual spawn tools.
- Neural brains, learning/memory, brain inheritance/mutation.
- Analytics/lineage visualizations, background simulation workers, large-world optimization, and the remaining region-scale climate/world-content expansion.

### Roadmap interpretation

Phase 1's data/persistence foundation and Phase 2's world-authoring foundation are complete. Phase 3 now has a working player-facing species picker, roster configuration, initial population preview/seeding, and organism inspector; natural spawning remains open until the living ecosystem and reproduction systems are ready. Phase 4 now includes deterministic passive resource regrowth, harvesting, explicit feeding/drinking/resting action primitives, A* movement, and multi-modal sensory awareness across sight, smell, hearing, thermal, magical, echolocation, and vibration. It remains far from a self-sustaining ecosystem because autonomous action selection, reproduction, and predation are not implemented. Phases 5–9 remain future implementation, aside from the data and configuration foundations listed above.

The existing Bestiary evolution-path “Simulator” remains separate from the standalone World Simulator and its Species Manager.
---
*Maintaining this document: keep decisions, invariants, phase status, and exit criteria current.*
*Changelog: 2026-12-18 — approved conversion blueprint; completed Phase 1 persistence/resource-pool foundation and Phase 2 renderer/editor/preset foundation; added Phase 3 schema v3, species roster UI, population setup, and individual inspection; began Phase 4 passive resource ecology and explicit survival actions. 2026-12-19 — added deterministic A* navigation and continuous movement orders; completed deterministic multi-modal perception (sight, scent, hearing, thermal, magical, echolocation, vibration) and inherited target sensory signatures; expanded the Phase 6 civilization-systems brainstorming scope to include governments as the umbrella for leadership, organic village formation, settlement-linked trade routes, and renegades.*

## 10. Runtime decisions and staged playable-slice sequence

The 50-question runtime design pass adopts hybrid/configurable behavior, but implementation is deliberately staged. A feature being selected does not mean it must be implemented before the first playable ecosystem slice.

### Milestone order

| Order | Stage | Scope | Gate |
|---|---|---|---|
| 1 | **A — Movement and senses** | Continuous organism positions over tile-based A* navigation; diagonal distance uses √2; movement speed derives from individual stats; terrain, elevation, and organism occupancy constrain traversal; stamina cost reflects distance and terrain; paths dynamically reroute. Use visual line-of-sight, scent trails, directional hearing, special sensory modalities, decaying knowledge, and encounter-based recognition. | Organisms can receive a deterministic movement order, navigate a small world, avoid invalid terrain/occupied tiles, and explain route failures. |
| 2 | **B — Autonomous survival** | Utility scoring using urgency × opportunity × risk × personality; modular condition/priority/action/fallback rules; seeded personality-based variation; route-aware foraging, drinking, and safety-scored rest; diet inference must be cautious and report uncertainty. | An organism can independently find and complete a survival action without a player-issued action. |
| 3 | **D — Reproduction** | Species-compatible mate selection, maturity/season/genetic/health considerations, inheritance, offspring creation, and species-specific parental care. | Populations can reproduce without automatic replenishment or template mutation. |
| 4 | **C — Social, hunting, and combat-lite** | Territory, coordinated groups, deep relationships, expandable homes, threat responses, pack hunting, fleeing, and lightweight combat integrated with ASCEND skills/resources. | Small-world populations can interact and persist as an ecosystem. |

### Movement and perception contracts

- Navigation is tile-based and deterministic; visual positions are continuous. A* is the initial pathfinder. Flow fields are a later optimization for many organisms sharing destinations, not a prerequisite.
- Diagonal edges cost √2 times the corresponding orthogonal movement distance. Diagonal corner-cutting is prohibited when either adjoining orthogonal tile is impassable.
- Traversal uses explicit species movement/terrain capabilities when available, with conservative inference from existing species tags/habitat only when those fields are absent. Elevation changes and tile/organism collisions are checked during pathfinding and movement.
- Movement speed is derived from individual movement-relevant stats. Stamina cost includes distance and terrain/elevation modifiers. A changed obstacle or newly occupied tile triggers dynamic replanning.
- Perception is separated from navigation. Species/individual profiles define field of view, range, low-light sensitivity, special senses, smell, hearing, and recognition thresholds. Vision combines field of view, terrain/elevation-aware partial line-of-sight, light/weather modifiers, target camouflage, stealth stats, and stealth/perception skills. Smell tracks persistent source trails through wind, rain, time decay, and terrain attenuation; hearing propagates emitted sounds through acoustic obstruction and wind. Thermal, magical, echolocation, and vibration channels each use independent signatures and propagation rules. All successful modalities update shared decaying knowledge and distinct-tick recognition.
- A failed route or action should expose a stable reason code and useful diagnostic context rather than silently doing nothing.

### Intelligence and autonomy contracts

- The first decision layer is a deterministic utility score over need urgency, opportunity, risk, personality, and available capability. Modular behavior rules provide conditions, priorities, actions, and fallbacks.
- Random variation must be seeded and reproducible. Learning initially records individual experience/memory; neural brains and inherited learned behavior remain later extensions.
- Unknown diets are inferred conservatively, can be overridden, and must surface uncertainty. Food value, contamination, shelter safety, injury consequences, and habitat mismatch become progressively richer rather than being approximated as fully modeled on day one.
- Social coordination, territory, relationship depth, homes, and group parenting are Next/Later systems. They must not block the first autonomous survival milestone.

### Replay, controls, and performance contracts

- God-mode interventions are commands, not unstructured state edits. Commands carry deterministic IDs, tick/order information, validated parameters, and event-log records so a seeded simulation can replay player interventions.
- Simulation controls ultimately include a speed slider, pause, single-step, and fast-forward. The current tick kernel remains manually advanced until the scheduler/UI is implemented.
- Deterministic replay is a quality gate. Random decisions derive from stable seeded streams; diagnostic output explains why an organism chose, failed, moved, or died.
- Adaptive level-of-detail is not implemented pre-emptively. Profile real workloads first; only add distant-organism simplification when measured performance demonstrates a need.
- The first playable target remains a deliberately small editable world. Larger regional weather, full hydrology, elaborate plant life cycles, neural learning, and large-world optimization must not expand the initial slice beyond its exit criteria.



## 11. Perception and sensory-awareness decisions

The sensory design pass confirms configurable hybrid perception across species and individuals:

- **Vision:** Field of view is configurable per species/individual. Detection combines range, facing direction, terrain-aware ray checks, elevation, opaque obstacles, and partial obstruction rather than treating every tile in range as visible.
- **Lighting and weather:** Darkness, fog, rain, snow, smoke, ashfall, and sandstorms reduce visual range/clarity. Species and individual sensory profiles can counter those penalties through low-light sensitivity, special senses, and weather resistance.
- **Camouflage and stealth:** Detection incorporates camouflage rating, terrain affinity, movement/posture signature, explicit stealth-related stats, stealth skill descriptions/tags/levels, and observer perception stats/skills. Detection returns reason codes and a factor breakdown for later AI diagnostics.
- **Smell:** Organisms leave deterministic scent-trail samples. Detection considers trail age, species/individual scent strength, observer sensitivity/range, downwind or upwind alignment, rain washout, terrain absorption, and a directional bearing toward the strongest trail sample. `emitScent()` also supports explicit scent sources.
- **Hearing:** `emitSound()` records deterministic, short-lived sound events; active movement orders emit footstep cues. Hearing considers source strength, distance falloff, directional bearing, wind, tile acoustic opacity, and sound-blocking obstacles. Hearing is not a visual-radius check.
- **Thermal vision:** Requires a thermal/infrared sense declaration, detects heat signatures through darkness, compares target/body heat with ambient temperature, applies thermal concealment, and respects thermal opacity/barriers.
- **Magical sight:** Requires magical sight, detects configured mana/aura/soul pools or explicit magical signatures, and respects magical wards/opacity. Targets without a detectable magical signature are not revealed.
- **Echolocation:** Emits scheduled conceptual pings and detects returned acoustic echoes according to range, sensitivity, reflectivity, acoustic transmission, and ping interval. It does not require visible light and is independently blocked by acoustic barriers.
- **Vibration sensing:** Detects ground-coupled movement or configured stationary vibrations according to range, target vibration signature, both endpoint substrate conductivities, intermediate ground transmission, and vibration-blocking barriers.
- **Knowledge and recognition:** Sightings preserve last-known individual positions and confidence. Confidence decays over time, with intelligence improving retention. Familiarity accumulates only across distinct simulation ticks; recognition can reveal an individual's name after the configured encounter threshold.

Sensory configuration is layered and non-destructive: template profile defaults, world-specific species roster overrides, then individual overrides. Modality tuning lives under `sensory_profile.smell`, `hearing`, `thermal`, `magical`, `echolocation`, and `vibration`; special-sense declarations remain in `sensory_profile.vision.special_senses`. Targets may expose optional `sensory_signature` values such as `scent_strength`, `footstep_strength`, `heat_strength`, `temperature_c`, `magical_strength`, `echo_reflectivity`, and `vibration_strength`. Terrain and obstacle records may supply channel-specific opacity, blocking, or conductivity fields. Existing schema-v3 saves remain compatible because these are additive optional fields. The engine advances sensory trails/events and awareness after movement on each unpaused tick; it does not yet make movement or survival decisions autonomously.
