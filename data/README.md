# data/ — World Data (source of truth)

Plain JSON, loaded by the app through the **generated** `js/data/` parts. Edit these files, then
run `node tools/build-data.js` (or `npm run build:data`). Never edit `js/data/` by hand.

General rules for all files:

- IDs are stable keys: `species` (creatures), `node_id` (evolutions), `skill_id` (skills),
  `equip_id` (equipment). Renaming an ID breaks references — search `data/` for usages first.
- Unknown `skill_id` references, dangling evolution paths, and missing defense stats are flagged
  by the Data Health panel (`validateDataset()` in `js/app.js`).
- The 14 `defense_stats` keys come from `data/training_definitions.json → defense_stats` — copy
  them exactly (see `AGENTS.md` §2).
- Every file here has a JSON Schema in `data/schemas/` (draft-07). The build fails if a file
  violates its schema, editors autocomplete against it (`.vscode/settings.json`), and the app's
  boot lint reuses it. The build also enforces stat ranges (1–255 base, 0–255 defense, tier ≥ 1,
  temp order). Update the schema in the same commit as any shape change.

## creatures.json — field dictionary

Identity & presentation: `species`, `tier` (≥1, decimals allowed), `tags[]`, `habitat`, `diet`,
`behavior`, `size_height`, `combat_style`, `danger_rank`, `rarity` (Common/Rare/Mythic/Fallen),
`discovery_status` (discovered/secret), `prime_example` (boolean; user-curated Prime Example, defaults false), `proficiency_grants[]` (`{tag, levels}`; inherited skill-tag bonuses), `flavor_bio` (Species Bio), `images[]`, `variants[]`,
`names` (EN/JP display names), `origin_myth`, `rumors[]`, `named_specimens[]`.

Stats: `base_stats` (core ASCEND keys; sparse allowed), `defense_stats` (all 14 keys),
`stat_provenance`, `growth_curve`.

Loadout & care: `species_skills[]` (`{skill_id, level}`), `recommended_training[]`,
`trainer_difficulty` (1–5), `taming` (`{method, item}`), `role`, `faction`, `pair_bond`,
`rivals[]`, `feud_memory`, `combo_with[]`.

Ecology: `climate` (`temp_min_c`/`temp_max_c`/`zone` — where it can live), `region_ids[]`,
`altitude_band`, `territory_km2`, `weather_affinity` (`{thrives[], weakened[]}`), `migration`,
`population`, `pack_size`, `diet_web`, `activity_budget` (`{hunt, rest, active_hours}`),
`life_expectancy_years`, `maturity_days`, `reproduction` (`{season, clutch_size,
parental_care}`), `dimorphism`, `fear_triggers[]`, `vocalization` (`{language,
pack_coordination}`), `symbionts[]`, `anatomy[]`, `stealth_footprint` (0–10).

Tool use: `tool_use` = `{capability, max_complexity, notes}` where `capability` ∈
`None / Crude / Simple / Skilled / Expert / Master`; `max_complexity` describes the most complex
tool it can use or fashion; `notes` ties it to the Wild-vs-Raised rule.

Provenance & meta: `origin` blocks (human vs variant-forge/LLM), `wild_vs_raised_note`,
`starred`, `prime_example` (required boolean, defaults false; only user-curated species are true), `appearance` (required string; factual physical-reference description emphasizing differences from kin), `image_prompt` (full-body artwork prompt), `portrait_image_prompt` (close portrait/bust prompt), `detailed_image_prompt` (habitat and behavior scene prompt), `notes`, `stat_provenance`. All three artwork prompts are independent and default to empty strings; they must not be folded into `appearance`.

## Other files (shape summaries)

- **evolutions.json**: `node_id`, `source_species`, `target_species`, `path_tags[]`,
  `required_quota`, `priority` (1–100), `dojo_locked`, `requirements` (`{level, combat_stats,
  care_stats, battles, age_days, time_of_day, item_trigger, skills[], special_conditions[],
  environment, defense_stats}`), `variant_flags`, `stat_bonuses`, `evolution_lore`,
  `alternative_evolutions[]`, and `co_evo` (on some paths).
- **skills.json**: `skill_id`, `name`, `tags[]`, `activation` (`Active` / `Passive` /
  `Active + Passive`), `learning_rank`, `innate_note`, `max_level`, `milestone_evolution`,
  `effort_trigger`, `prerequisites[]`, `effect`, `stat_buffs` (`{flat, percent}`),
  `damage_types[]`, `base_power`, `cost`, `status_buildup`, `requires[]`, `danger_rank` (F/D/C/B/A/S/SS/SSS × Low/Mid/High; legacy entries default to `F-Low` until assessed).
- **equipment.json**: `equip_id`, `name`, `slot`, `effect` (passive text, shown on cards), `damage_types[]`, `physical_damage`,
  `elemental_damage`, `status_buildup`, `defense_bonuses`, `weight`, `set_bonus`, `notes`, `danger_rank` (same F–SSS × Low/Mid/High ladder; legacy entries default to `F-Low` until assessed).
  Armor buffs are combat-only and never count toward evolution requirements.
- **training_definitions.json**: monster/skill tags, `special_conditions`, `environments`,
  `blessing_patrons`, `defense_stats` (the canonical 14 keys), `world_lore_rules` (the locked
  rules echoed into every prompt), damage-affinity matrix, rarity weights, age-stage defaults,
  `next_order_rules`.
- **regions.json**: 9 regions → climate zones, with adjacency used by migration logic.

## Adding a new field (checklist)

1. Add it to **every** entry in the file (lint and analytics assume completeness).
2. `npm run build:data`.
3. Surface it in the UI (`speciesIntelHtml()` tiles or the relevant modal in `js/app.js`).
4. Add validation in `validateDataset()` if the field has an enum/required shape.
5. Mention it in `promptRulesBlock()`'s file descriptions so LLM prompts know the field exists.
6. Update this dictionary **in the same commit** (see AGENTS.md § Documentation maintenance
   protocol).
7. Extend `test/smoke.js` if the field is user-visible or rule-bearing; run `npm test` and
   `node test/ux-crawl.js`.

---

*Maintaining this doc: update the dictionary whenever a field is added/renamed/removed; keep
shape summaries in sync with migrations (`migrateDataset()` in `js/app.js` is the behavior
authority). Changelog: 2025 — created (includes tool_use dictionary).*


### Imported Stat & Ability Skills

The catalogue includes 38 passive Stat & Ability Skills from the *So I'm a Spider, So What?* Stat & Ability Skills page. These records carry `source_group`, `source_tier` (1–3), `source_japanese_name`, and `source_url`. The source does not provide complete numeric bonus values or ASCEND balance values, so imported records keep empty `stat_buffs` and describe the documented effects in `effect`; do not infer exact values from tier. Their initial `danger_rank` is the neutral `F-Low` placeholder pending balance review.
