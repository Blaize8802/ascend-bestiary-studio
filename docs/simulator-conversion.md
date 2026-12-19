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
- [x] Add persistent deterministic ore deposits/veins, plant entities and life stages, aquatic schools, prospecting, finite mining, planting, harvesting, fishing, inventories, and resource event records.
- [x] Add explicit, deterministic feeding, drinking, and resting action APIs with needs/resource recovery and action history.
- [x] Add autonomous behavior that selects and schedules survival actions.
- [x] Add deterministic A* pathfinding, continuous tile-relative movement, capability-aware elevation/terrain/organism collision, √2 diagonal cost, stat/size/fatigue-derived speed, terrain/elevation stamina cost, and dynamic route replanning.
- [x] Add configurable visual perception with species/individual field of view, line-of-sight opacity/elevation checks, darkness/weather modifiers, camouflage/stealth stat and skill scoring, decaying target knowledge, and encounter-based individual recognition.
- [x] Add persistent scent trails and wind-, rain-, age-, and terrain-modulated odor detection with a directional tracking bearing.
- [x] Add emitted sound events, movement footsteps, directional hearing, acoustic attenuation, wind effects, and sound-blocking obstacles.
- [x] Implement distinct thermal, magical, echolocation, and ground-vibration detection channels with modality-specific signatures, range, attenuation, barriers, and diagnostics.
- [x] Add deterministic environmental exposure from configured tile/world hazards, explicit temperature tolerances, and world-specific habitat fit.
- [x] Add persistent individual injuries with configurable mobility penalties and gradual recovery.
- [x] Add individual acclimatization to repeated hazards, temperatures, and unfamiliar biomes without changing the source species template.
- [ ] Add reproduction and individual ancestry creation.
- [ ] Add a world-level scheduler and player-facing pause/speed controls.

**Status:** The tick kernel advances needs, aging, death, passive resource regrowth, issued movement orders, and deterministic multi-channel perception. A* uses deterministic tile routing while organism positions move continuously between tile centers; diagonal edges use √2 cost, and terrain, elevation, occupancy, movement capabilities, fatigue, and stamina affect traversal. Movement orders are saved as typed command records in the world event log. Perception combines visual line-of-sight, camouflage and stealth scoring; persistent scent trails shaped by wind, rain, age, and terrain; directional sound events and acoustic obstruction; heat-signature detection; ward-aware magical signatures; acoustic echolocation; and ground-vibration propagation. Each channel reports its own detection reason, strength, bearing/position, and factor breakdown, then contributes to decaying individual awareness and encounter recognition. Organisms now choose survival actions autonomously using visible/remembered resource knowledge, urgent-vs-routine scheduling, utility scoring, individual personality, learned outcomes, and deterministic genetic variation. They route to food/water, rest, and explore frontier tiles. Environmental exposure applies configured tile/world hazards, explicit temperature limits, and world-roster habitat mismatch; acquired acclimatization is individual and does not mutate species templates. Injuries persist, can reduce movement speed, and recover over time. Reproduction, predation, advanced threat investigation, social communication, and civilization remain open.

### Phase 5 — God mode
- Select/inspect/spawn/remove/heal/injure/modify/possess individuals.
- Edit terrain, biomes, resources, weather, and events.
- Force reproduction/evolution with explicit confirmation.
- Undo, event history, and snapshots; template edits remain separate from organism edits.

### Phase 6 — RPG behavior and combat
- Expand instincts, species-authored behavior rules, sensory investigation, communication, targeting, hunting, fleeing, territory, social bonds, group formation/dissolution, and lightweight combat.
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


### Phase 10 — Civilization and societal development (separate future phase)
- Governments and governance are the umbrella societal system; leadership is one component. Design legitimacy, membership, institutions, collective decisions, laws/customs, shared-resource allocation, territory and external relations, dispute resolution, alliances, fragmentation, and collapse.
- Leadership: design species-appropriate leaders who emerge, earn or lose authority, coordinate followers, face challenges, and are replaced. Connect leadership with hierarchy, relationships, loyalty, roles, intelligence, and group survival.
- Villages and settlements should form and grow organically as populations settle and organize, not only as spawn patterns or pre-placed scenery. Consider site selection, resources, water, safety, specialization, infrastructure, expansion, relocation, merging, and decline.
- Trade routes should emerge as settlements form, based on demand, surplus, resource specialization, distance, terrain, travel capability, and safety; account for discovery, use, maintenance, disruption, protection, and abandonment.
- Renegades include individuals/groups who leave, are exiled, defect, dissent, survive outside settlements, or form splinter communities. They are not inherently hostile or criminal.
- Nomadic lifestyles support mobile individuals and communities that use temporary camps or seasonal ranges rather than permanent villages; nomadism is a valid strategy, not a failed settlement state.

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

- Remaining ecology actions: reproduction, predation, and later migration/resource-caching systems. Autonomous survival selection now handles known visible resources, water, safe rest locations, and frontier exploration; multi-modal investigation of unfamiliar organisms and hazards will be expanded in the later behavior phase.
- World combat, executable skill use, status effects, equipment actions, and full resource-pool consumption.
- Authored and natural evolution execution, inheritance, mutation, selection, subspecies, and species divergence.
- Complete god-mode command history, undo/redo, world event editing, snapshots, possession, and direct manual spawn tools.
- Neural brains, learning/memory, brain inheritance/mutation.
- Analytics/lineage visualizations, background simulation workers, large-world optimization, and the remaining region-scale climate/world-content expansion.

### Roadmap interpretation

Phase 1's data/persistence foundation and Phase 2's world-authoring foundation are complete. Phase 3 now has a working player-facing species picker, roster configuration, initial population preview/seeding, and organism inspector; natural spawning remains open until the living ecosystem and reproduction systems are ready. Phase 4 now includes deterministic passive resource regrowth, harvesting, explicit feeding/drinking/resting primitives, A* movement, multi-modal sensory awareness, and the first autonomous survival decision engine. The current autonomous slice supports urgent/routine scheduling, visible/remembered resource discovery, utility scoring, experience and personality influence, deterministic heritable decision noise, movement to food/water, resting, and frontier exploration. It is not yet a self-sustaining ecosystem because reproduction, predation, injuries, advanced threat investigation, and social systems remain unimplemented. Phases 5–9 remain future implementation, aside from the data and configuration foundations listed above.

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


## 12. Behavioral decision answers and implementation boundary

The follow-up 20-answer design pass confirms these contracts:

- Scheduling and scoring: urgent needs trigger immediate decisions; routine decisions use individual intervals. Utility scoring weighs urgency, opportunity, risk, and personality. Learned outcomes adjust future preferences. Each individual carries a small deterministic decision-variation gene; the current engine stores it and accepts an inherited value for future offspring, but offspring inheritance is not active before reproduction is implemented.
- Personality, instincts, and planning: personality is a major determinant, weighted by each individual's trait strengths. Intelligence and experience influence decision intervals and planning horizon. Species instincts and authored rules remain important, but an intelligent/experienced organism can override an instinct when utility evaluation supports doing so.
- Investigation and memory: investigation of unfamiliar detections must consider danger, curiosity, intelligence, familiarity, species investigation rules, and personality. Long-term memory is intended to cover individuals, resources, locations, dangers, encounters, and environmental patterns with confidence, timestamps, and decay. Multi-sensory recognition uses every applicable modality and improves through encounters. The current survival slice implements visible-tile resource/water/rest/hazard memory; full target investigation and sensory overlays remain staged work.
- Communication and diagnostics: communication sophistication will scale with species, intelligence, and relationships. Debug overlays should be individually toggleable by modality and display strength, direction, confidence, history, and memory. These are future UI/behavior tasks; current decision traces expose action scores and factor breakdowns in organism state.
- Survival choice: food decisions should ultimately include diet, nutrition, preference, distance, danger, toxicity, freshness, individual taste, and learned aversion. The current implementation uses available explicit food metadata conservatively, with strict diet checks and no automatic assumption for unknown diets. Water quality, hazard resistance, injury effects, and sophisticated migration are future expansions.
- Rest and movement: organisms can prefer remembered shelters/dens/nests and safe locations; nomadic organisms may rest without a permanent den. Nomadic/mobile lifestyles remain a valid species and social strategy.
- Reproduction and parenting: mating decisions will combine species courtship rules with individual compatibility, preference, genetics, relationships, health, and context. Parenting will be species-specific and configurable through percentage rates (0–100) for care behaviors such as protection, feeding, teaching, group care, and abandonment/early independence. Reproduction and parental-care execution remain later.
- Social and civilization: groups may form and dissolve around relationships, compatibility, leadership, hierarchy, loyalty, and rivalry. The ecosystem keeps extensible hooks for these systems, but civilization is a separate later phase. Governments are the umbrella over leadership; village formation, organic trade routes, renegades, and nomadic communities are part of that phase. Renegades are not inherently hostile or criminal.
- Next playable milestone: autonomous survival is the next playable target. Reproduction follows; social, hunting, and combat-lite systems remain subsequent milestones. Civilization must not block the autonomous-survival slice.


### Water access refinement
Autonomous drinking routes land-dwelling organisms to a reachable tile beside a known water tile and uses an explicit adjacent-bank interaction. Water tiles remain impassable to non-swimmers/non-fliers. The manual survival API retains same-tile behavior unless adjacent access is explicitly enabled.


## 13. Investigation, danger, and environment decision answers

The next behavior pass confirms these design contracts:

- **Investigation:** Every signal an organism can sense may become an investigation target, including unfamiliar creatures, potential resources, threats, and magical/environmental anomalies. Investigation style is species-specific and shaped by personality, intelligence, experience, and estimated danger.
- **Danger estimation:** Organisms consider relative size and physical capability, visible behavior and current actions, familiarity and reputation, group relationships, and uncertainty. Access to another creature's actual stats or abilities requires an appropriate skill; ordinary senses do not grant hidden-stat knowledge.
- **Threat response:** Fleeing, hiding, observing, defending, or fighting are contextual options selected through species rules, individual temperament, intelligence, experience, capabilities, and relationships rather than a universal strength comparison.
- **Needs:** Each need is evaluated through an individual/species-adjustable priority system. Survival thresholds remain influential, but personality, learning, capability, and context can affect the chosen response.
- **Depleted resources:** Recheck nearby alternatives, expand the search, preserve failed-location memory, use environmental clues, and migrate when continued local searching is no longer viable.
- **Sensory resource discovery:** All applicable modalities can independently identify likely resources before visual confirmation; species instincts and learned associations refine confidence and interpretation.
- **Aversions:** Severity, repetition, intelligence, personality, inherited tendencies, and species resistance determine how strongly dangerous foods, water, and locations become avoided.
- **Exploration:** Search patterns and migration respond flexibly to species, needs, memory, personality, and environmental clues.
- **Implementation priority:** Environmental hazards, injuries, and habitat adaptation are the next staged subsystem. The first implementation provides configured hazard exposure, explicit temperature tolerance, roster-based habitat stress, per-individual acclimatization, injury penalties, and recovery. Acclimatization is individual physiological adjustment/learning, not genetic evolution or species-template editing.

*Changelog addendum — 2026-12-19: recorded the latest investigation/threat/resource-search decisions and implemented the first deterministic environmental-exposure and injury subsystem.*


## 14. Resource industries, cultivation, and flight — future design notes

These are approved backlog topics for later design and implementation. They are not yet implemented. Build them on the existing deterministic world, resource, navigation, perception, survival, and species-snapshot systems; avoid adding disconnected parallel catalogues or mutating Bestiary templates from live simulation.

### Ore, geology, and mining
- Add non-renewable ore deposits generated from geological regions, rock layers, elevation, depth, and world-generation seed. Deposit quantity, concentration/grade, accessibility, and associated host rock should be explicit data rather than inferred from a generic ore resource node.
- Support multiple ore/material families (to be selected in the design pass), mixed/low-grade deposits, veins, surface outcrops, and deeper deposits. Prospecting may use observation, tools, skills, mining knowledge, and species-specific senses; discovery should reveal information gradually rather than grant global map knowledge.
- Mining should be an action loop: locate and assess a deposit, reach it, prepare access, extract with suitable tools/skills, transport the material, and record remaining stock. Extraction rates, tool wear, workload, and material losses should be configurable.
- Connect underground mining to the future cave network: shafts, tunnels, chambers, elevation/layer transitions, and entrances should be traversable world spaces. Mining hazards may include collapse, flooding, toxic gas, heat, poor air, and unsupported excavation; apply the existing exposure/injury framework where appropriate.
- Deposits are finite and do not passively regenerate. Preserve resource provenance, quality, quantity, and extraction history in world saves and event records.

### Forging, smelting, and metalworking
- Treat forging as a production chain downstream of mining, not as a direct conversion of a generic ore node into finished equipment. Plan for ore preparation, smelting/refining, usable metal, alloying, forging/forming, finishing, and repair as distinct optional stages.
- Design recipes around input materials, fuel, facilities, tools, heat/processing requirements, byproducts, time, and skill requirements. Recipe definitions should support species-specific material compatibility without forcing every species to use humanoid furnaces or anvils.
- Finished quality may depend on material grade, recipe, equipment/facility quality, artisan skill, relevant stats, time, and environmental conditions. Track durability, repairability, material provenance, and failure/waste outcomes.
- Keep forging and crafting separate from species proficiency grants unless a future design explicitly connects a species trait or skill tag to a production bonus. Allow future professions, specialist artisans, workshops, and settlement supply chains to build on the same recipes.

### Fishing and aquatic harvesting
- Design fishing around actual aquatic life and habitat, rather than treating every catch as a replenishing item node. Account for water body type, depth, flow, temperature, biome, water quality, time/season, spawning, migration, and population sustainability.
- Support multiple methods such as hand capture, line-and-hook, nets, spears, traps, and species-specific abilities. Method effectiveness should consider gear, bait/lure, skill, patience, water visibility/flow, target behavior, and the fisher's sensory capabilities.
- Catch outcomes may include fish and other aquatic resources, escapes, damaged catches, bycatch, and unsuccessful attempts. Record catch quantity/quality and reduce the relevant population or stock; avoid instant replenishment.
- Aquatic species should remain compatible with the broader organism lifecycle, reproduction, movement, predator-prey, and habitat systems. Fishing can later connect to food storage, trade, and village specialization.

### Trees, plants, natural growth, and planting
- Expand plant resources into persistent world ecology. Cover trees, shrubs, grasses, crops, herbs, fungi, and other plant forms through shared growth concepts with species-specific parameters.
- Plan life stages such as seed, germination, seedling, sapling, mature, old-growth, damaged, dead, and decomposing where they make sense. Growth should depend on species, light, temperature, moisture, soil, nutrients/fertility, space, season, weather, disease, and nearby competition.
- Natural reproduction should support seed production, dispersal, germination, spreading roots/rhizomes, spores, and other species-appropriate propagation. Plant populations should expand or decline through deterministic ecological processes rather than arbitrary tile refills.
- Planting should be a deliberate action: obtain seeds, saplings, cuttings, or other viable propagules; prepare a suitable site; plant; and optionally water, protect, prune, transplant, or tend the plant. Suitability and care should influence survival and growth.
- Harvesting should be species- and life-stage-aware. Trees and plants can provide different outputs (wood, fruit, nuts, leaves, bark, fibers, herbs, roots, sap, seeds, or other materials); harvesting may damage, partially harvest, kill, or sustainably prune a plant depending on method.
- Forestry, wild gathering, orchards, gardens, and planted forests should reuse the same plant-growth foundation while keeping wild ecology distinct from intentionally managed plots.

### Farming and managed cultivation
- Farming should be a managed production system layered over plant growth, not a separate crop counter. Crops should use plant life stages, environmental suitability, seasonal growth, harvest products, and reproductive material.
- Design field preparation, soil quality, planting density, spacing, irrigation, water access, nutrients/fertilizers, crop rotation, weeds, pests, disease, weather protection, and harvest timing as configurable systems. Avoid requiring every crop to use every mechanic.
- Support small gardens, fields, orchards, greenhouses, terraced plots, hydroponic or magical cultivation, and species-specific alternatives where appropriate. Terrain, slope, water, climate, tools, labor, and species capability should constrain suitable methods.
- Farming decisions should account for labor/time, food needs, risk, seed reserves, expected yield, storage, and future planting. Failed harvests, spoilage, pests, and overuse of soil/water should have persistent consequences.
- Keep the natural ecosystem and managed farms connected: wild species may eat or damage crops, cultivated plants can escape/spread, and agricultural output can later support settlements, specialization, trade routes, and population growth.

### Trapping and capture
- Design traps as world objects with placement, construction materials, recipe/tool requirements, trigger conditions, effective target size/type, durability, concealment, bait/lure, maintenance, and reset/retrieval state.
- Support varied methods (for example snares, pits, cages, nets, deadfalls, and species-appropriate magical or biological traps) without assuming a single universal trap model. Consider capture alive, injury, escape, death, and bycatch as distinct outcomes.
- Trap effectiveness should depend on target movement and habits, route/location choice, scent and visibility, weather, bait, trap quality, target capability, and the trapper's skill. Flight, climbing, burrowing, size, and intelligence may change whether a species is vulnerable.
- Organisms should be able to detect, investigate, avoid, trigger, escape, learn from, or communicate warnings about traps according to their senses, intelligence, experience, and species-specific behavior. Repeated exposure should update memory and aversion rather than making every organism omniscient.
- Trapping should create persistent events and world state, permit non-lethal research/relocation or taming where compatible, and avoid turning captured creatures into automatic resource replenishment.

### Flying species and aerial movement
- Extend movement capabilities beyond a binary can_fly flag. Plan species/individual flight profiles for takeoff, landing, hovering, gliding, flapping, soaring, dive movement, carrying limits, preferred altitude bands, maneuverability, and flight stamina/energy costs.
- Preserve the 2.5D model, but make vertical position and altitude meaningful to navigation, line of sight, collision, movement speed, landing, and interactions. Define how aerial routes pass over obstacles, cliffs, water, structures, forests, and other organisms without making all airspace universally traversable.
- Weather and atmospheric conditions (wind direction/strength, updrafts, storms, precipitation, temperature, and air density where modeled) should affect flight effort, drift, range, safety, and the feasibility of takeoff or landing.
- Flying organisms need behavior for selecting safe launch/landing sites, nesting, roosting, migration, aerial foraging/hunting, evasion, and resting. Species that glide or soar should not be forced to use the same stamina model as powered fliers.
- Aerial perception and investigation should use existing modality-specific detection and knowledge rules while accounting for altitude, occlusion, air currents, and species sensory capability. Underground/cave flight, aquatic flight, and swimming/flying hybrids need explicit compatibility rules.

### Cross-system architecture notes
- Model plants, ore deposits, fish populations, traps, and crafted products as different world entities with shared validation, deterministic updates, event history, and persistence. Do not collapse all of them into renewable resource nodes.
- Keep natural resources distinct from harvested inventory, stored settlement stock, and finished goods. Define transfer, consumption, spoilage, quality, ownership, and provenance before adding trade or economic simulation.
- Use the existing no-omniscience rule: organisms learn about resources, deposits, traps, and routes only through available senses, skills, communication, and experience.
- Keep world generation deterministic and separate generated ecology from manual edits and player-placed structures. Add targeted tests for seeding, growth, depletion, reproduction, harvesting, crafting inputs/outputs, trap interaction, flight navigation, save/load, and replay.
- Integrate in stages: geology/ore and plant growth with world ecology; fishing and planting/farming with survival and resource loops; mining/forging and trapping with actions, skills, and equipment; flight with navigation/perception; then connect production and surplus to future villages, professions, and trade routes.

*Changelog addendum — 2026-12-19: added future design notes for ore/mining, forging, fishing, persistent trees and plant growth, planting, farming, trapping, flying species, and cross-system resource architecture.*



## 15. Resource, industry, cultivation, and flight decisions

The 50-question design pass is complete. These are the selected requirements; where multiple answers were supplied, they are cumulative unless the behavior is explicitly context-dependent.

### Geology, ore, and mining

- Generate deposits from geological regions and layered/vein structures. Deposit identity, host rock, grade, depth, quality, and remaining quantity are explicit and seed-deterministic.
- Support the full material range: common metals, rare fantasy ores, magical materials, and world-/biome-specific resources, with extensible custom definitions.
- Use geology and depth to influence quality and deposit composition. Deposits can occupy multiple tiles and form traceable veins, while still exposing useful outcrops/nodes.
- Prospecting combines observation, tools, skills, species-specific senses, and geological clues. Discovery has confidence/uncertainty and is recorded per discoverer; it does not reveal the entire map.
- Mining is repeated work, not an instant harvest. Tool durability, stamina/workload, species capability, tools, and skills affect extraction. God mode supports both direct intervention and autonomous job assignment.
- Support surface mining and underground infrastructure (tunnels, shafts, supports, carts, storage, lighting, ventilation), with requirements driven by depth and local conditions.
- Hazards include collapse, flooding, toxic gas, heat, poor air, magical contamination, and underground creatures. Use the environmental exposure/injury system where appropriate.
- Depletion leaves persistent exhausted deposits and finite low-grade/deeper remnants; ore never passively regenerates.
- Future dungeon note: caves may sometimes lead to an unexpectedly discovered, deliberately authored-feeling “Lazy Dungeon Master”-style dungeon. This is a separate future exploration/content system, not a guarantee that every cave contains a dungeon.

### Forging and metalworking

- Make processing depth configurable, from direct/simple conversion to staged preparation, smelting, refining, alloying, forging, finishing, and repair.
- Support separate and specialized workstations, plus species-appropriate alternative facilities and production methods.
- Fuel may be simple or temperature-driven; fuel type, heat control, and processing conditions can affect quality and efficiency.
- Support predefined alloys and custom alloy recipes. Recipes may be fixed, player-authored, discovered, or learned.
- Quality depends on all relevant inputs: material grade, artisan skill/stats, tools, facility, time, temperature, and technique.
- Equipment can gain higher stats, different attributes/resistances, technique or quality bonuses, and unique/magical effects. Durability, degradation, repair, and breakage are supported design requirements.

### Fishing and aquatic harvesting

- Represent aquatic life as individual organisms and schools/populations (a hybrid), not only generic resource nodes.
- Catchable outputs include fish, shellfish, aquatic plants, rare materials, and magical resources. Fishing methods determine which outcomes are possible.
- Support hand capture, rods/lines, nets, spears and other active methods, traps, and species-specific abilities.
- Gear ranges from basic tools to broad specialized equipment; material and quality influence results.
- Fishing skill affects catch chance, quality, rare discoveries, distinct techniques, and experience-based unlocks.
- Water type/depth, temperature, season, weather, flow, visibility, water quality, time, spawning, and migration all influence aquatic populations and catches.
- Populations reproduce naturally, can be managed, and can collapse under overfishing. Catch outcomes and sustainability depend on method (for example, selective capture differs from indiscriminate netting).

### Plants, trees, and planting

- Use a hybrid representation: individual persistent plants plus grouped vegetation where that is more efficient or ecologically appropriate.
- Growth stages are species-specific and configurable, from seed/germination through mature, old, damaged, dead, and decomposition states as relevant.
- Growth responds to all relevant factors: climate, moisture, soil, light, space, competition, weather, disease, nutrients, and species-specific requirements.
- Natural reproduction supports seed dispersal and vegetative propagation such as roots, rhizomes, and spores.
- Trees may occupy multiple tiles and have canopy/root footprints; individual trees and grouped vegetation both exist.
- Planting supports seeds, saplings, cuttings, and other species-appropriate propagules. Care is configurable, from simple planting through watering, fertilizing, pruning, transplanting, and protection.
- Plant outputs include food, wood, fibers, bark, leaves, roots, herbs, seeds, medicine, poisons, and magical materials.
- Harvesting may remove, damage, partially harvest, or sustainably prune a plant according to species, life stage, and method.

### Farming

- Support fields, gardens, orchards, greenhouses, terraces, and magical/hydroponic alternatives where the species, technology, and setting allow them.
- Field preparation includes clearing, preparation, tilling, and fertility management/degradation.
- Seasons affect planting windows and yields; greenhouses and magic may bypass or modify seasonal limits.
- Include irrigation, channels/storage, watering, fertilizers, nutrient management, and advanced soil/rotation practices.
- Pests and disease can propagate; organisms may actively detect and counter them.
- Farming labor can be autonomous and species-driven, with job assignment and manual control available through God mode.
- Harvest output can be transported and stored, with spoilage and quality changes; surplus can support settlement growth and later trade.

### Trapping

- Support snares, pits, deadfalls, cages, nets/aquatic traps, magical traps, and other species-appropriate methods.
- Construction uses recipes, tools, skills, material quality, customization, and upgrades.
- Placement and trigger logic account for target size, weight, movement, behavior, concealment, bait, and likely routes.
- Organisms may detect, investigate, trigger, avoid, learn from, disarm, escape, or repurpose traps according to senses, intelligence, experience, and species behavior.
- Outcomes include capture, injury, death, escape, relocation, taming, study, and transport; the trap and target determine the result.

### Flight

- Use detailed flight profiles, including takeoff/landing, altitude, maneuverability, load, and individual inherited variation—not a binary `can_fly` flag.
- Flight movement accounts for wind and flight style; modes such as powered flight, gliding, and soaring have distinct movement and stamina/energy properties.
- Altitude is continuous within the 2.5D model, with altitude bands used for rules; it affects senses, line of sight, and collisions.
- Aerial survival includes launch/landing-site selection, nesting/roosting, hunting, migration, evasion, weather, wind, carried load, fatigue, and injury.

### Implementation interpretation

These selections describe the eventual system, not a requirement to ship every subsystem in one change. Keep the engine deterministic, modular, and data-driven. Implement the shared world-entity and persistence foundations first, then connect plant/ore/fish populations to survival and gathering actions. Follow with production/farming/trapping job loops, and then extend navigation/perception for flight. Do not mutate Bestiary species templates, invent hidden knowledge, or treat all world resources as renewable tile counters.

*Changelog addendum — 2026-12-19: recorded all 50 approved resource, industry, cultivation, trapping, and flight design answers, including the future accidental-dungeon discovery concept.*



## 16. First persistent resource implementation

The first resource implementation is now in `js/simulation/resources.js`, integrated with the deterministic runtime and world-creation flow.

### Implemented in this slice

- Seeded persistent ore deposits with vein IDs, host rock, depth, grade, quality, finite initial/remaining quantity, and product definitions. Ore data lives separately from renewable tile resource nodes.
- Per-observer prospecting records and confidence estimates. A deposit cannot be mined by an actor until that actor has discovered it.
- Repeated mining work with stamina/work and tool-durability cost reporting. Extracted materials enter an actor-specific inventory, and mining is recorded in world events. Deposits do not regenerate.
- Individual persistent plants with form-specific growth stages, tile-climate/fertility-driven growth, health, harvest products, tree canopy/root footprint metadata, and bounded local seed spread.
- Planting of species/form-specific propagules into suitable unoccupied tiles, plus method-dependent gathering, pruning, stripping, uprooting, and chopping outcomes.
- Aquatic schools with population/carrying-capacity state, natural population recovery, method-dependent catches, net bycatch, and actor inventories.
- Resource state is an optional versioned world-save extension. Existing schema-v3 saves remain valid; the Bestiary catalogue and organism species snapshots are not rewritten.
- The standalone editor seeds these records when a new world is generated. Runtime ticks advance plant and aquatic ecology alongside existing renewable tile nodes.

### Explicit limits of this first slice

This is an engine foundation, not a completed player-facing industry UI. Ore generation currently uses deterministic local geology/host-rock/depth heuristics; full region/layer maps, multi-tile vein traversal, cave excavation and infrastructure, mining hazards, and underground dungeon generation remain future work. Plant growth does not yet model full species-authored crop definitions, all nutrients/light/season/disease/competition, or grouped vegetation. Aquatic schools do not yet implement individual fish movement, full spawning/migration, water-quality simulation, or every catchable resource type. Forging, alloy/recipe discovery, farm plots and job assignment, persistent traps and trap-AI interactions, and aerial navigation/flight profiles remain unimplemented.

The next safe increments should build on these saved entities: richer geology and cave networks; configurable plant species and managed farm plots; fishing population dynamics and aquatic movement; then recipe-driven production and trap objects. Flight should be integrated into navigation/perception only after altitude and collision contracts are specified.

*Changelog addendum — 2026-12-19: implemented the first persistent resource-entity slice and integrated it with world generation, runtime, saves, tests, and offline asset caching.*


## 17. Shared player operations and industry implementation

The first player-facing operations slice is implemented as a separate js/simulation/operations.js module with a dedicated Operations tab and selected-tile quick-action panel.

### Implemented

- Shared inventory views and transfers across player, organism, world, workshop, farm, and named storage-container owners (chests, barrels, stockpiles, warehouses, carts, and vaults). Quantities, weighted item quality, transfer events, provenance, and optional container capacities are tracked.
- Persistent work orders can be issued for prospecting, mining, planting, harvesting, fishing, farm tending/harvesting, forging, trap placement, and flight. Jobs support manual actor assignment or autonomous assignment to an available nearby living worker, with priority, status, progress, errors, and event history.
- The runtime advances operation jobs each simulation tick and exposes aggregate claimed/progressed/completed/blocked counts.
- Forging includes starter smelting, alloying, blade, and tool recipes; workshop types and optional tile locations; material requirements; multi-tick preparation/heat/smelt/refine/forge/finish work-order stages; heat/temperature fit; artisan skill; technique; workshop quality; and quality/provenance-tracked output. Players can author custom recipes and alloy input ratios.
- Farms can be designated from a selected tile and radius with field/garden/orchard/greenhouse/terrace/hydroponic/magical types. Plots can be planted, watered/fertilized, and harvested. Automation settings can schedule plant, tending, and mature-crop harvesting jobs at a bounded daily cadence.
- Traps are persistent world objects with material requirements or God-mode free construction, trap types, bait, concealment, target size limits, trigger mechanism, durability, deterministic trigger outcomes, captured-organism inspection, recovery, release, and reset.
- Flying-capable organisms can receive powered, glide, soar, or hover waypoint plans (including multiple user-authored stops) with continuous altitude values, movement speed, load-related stamina cost, landing state, and an explicit God-mode capability override.
- Operations state is an optional world-save extension and is validated during serialization/import. Schema remains v3; existing saved worlds without operations still load. The shared runtime loads the new module without editing Bestiary species data.

### Current boundaries — do not treat the first slice as the final simulation

- Work-order assignment is a simple nearest-available-worker policy. It does not yet score skills, equipment, species-specific work ability, travel cost, workshop proximity, or social preference. Manual jobs can still be created for player/God-mode control.
- Farming uses existing persistent plant entities and simple tile moisture/fertility adjustments. There is not yet full field clearing/tilling, species-authored crop calendars, soil nutrient balances/rotation, pest/disease ecology, irrigation networks, storage/spoilage, or village-scale farm planning.
- Forging has a starter recipe chain and configurable recipe records, but not all requested production stations, custom alloy-ratio UI, recipe discovery, species-appropriate alternate methods, failure/byproduct simulation, or equipment-stat/defense property generation.
- Trap triggers are currently checked when living organisms enter the exact trap tile. Outcomes use deterministic rolls and a simplified sensory/personality alertness estimate. Full investigation, warning communication, learned trap avoidance/disarming, transport/taming/study workflows, and advanced trigger geometry remain future work.
- Flight plans move individuals along waypoints and update altitude, but flight is not yet integrated into A* pathfinding, aerial obstacle/line-of-sight rules, wind/weather/updrafts, takeoff/landing-site selection, roosts/nests, migration, or complete species-specific flight profiles. God-mode override is explicit.
- The first UI exposes direct actions and work-order creation. Some advanced controls are currently module/API-level rather than configurable in the UI; this is a functional first slice, not yet a full production simulator.
- No Bestiary species templates or the existing species tree are changed by these additions.

*Changelog addendum — 2026-12-19: added player-facing operations, persistent work orders, shared inventories, starter forging, managed-farm automation, traps, and waypoint flight controls.*


*Changelog addendum — 2026-12-19: expanded operations UI with custom alloy recipes, multi-stop flight routes, trap inspections and target conditions, separately configurable farm automation, named storage containers with capacity checks, and provenance for gathered, caught, and mined goods.*
