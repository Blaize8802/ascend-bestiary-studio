# ASCEND Bestiary, Skills, Equipment & Evolution — Inspiration-Driven LLM Prompts

> **CRITICAL WORLD-RULE LOCK (DO NOT CHANGE WITHOUT ASKING THE USER FIRST):**
> 1. **Wild vs. Raised**: Most monsters do NOT meet their full evolution needs in the wild, so poor and Fallen evolutions litter the wilds. A truly strong monster is raised—either by a parent or by a tamer. **Never alter or contradict this rule without asking the user.**
> 2. **Tier 0 is Banned**: Every creature starts at **Tier 1** or higher. Tier is fixed per species in `creatures.json`.
> 3. **ASCEND Stats & Defense Stats**:
>    - Core: `STR, DEX, AGI, CON, END, INT, WIS, WIL, PER, CHA, LCK, ARC` + `MaxHealth, MaxStamina, MaxMana`.
>    - Defenses (14): `Physical DEF, VS Strike, VS Slash, VS Thrust, Magic DEF, Flame DEF, Lightning DEF, Holy DEF, Void DEF, Water DEF, Poise, Bleed Resist, Poison Resist, Curse Resist`.
> 4. **Skills vs. Armor for Evolution**: Skill stat/defense buffs DO count toward evolution requirements, and owning a skill can be required. **Armor/equipment buffs do NOT count toward evolution requirements.**
> 5. **Active vs. Passive Skills**: Pure **`Active`** skills are actions (`damage_types`, `base_power`, `cost`, `status_buildup`) with **NO `stat_buffs`**. Pure **`Passive`** skills grant `stat_buffs`. Only **`Active + Passive`** hybrid skills have both.
> 6. **Separate Bios**: `flavor_bio` = **Species Bio** (the creature itself). `evolution_lore` = **How a lesser species became this species** on that path.

---

## Template 1: New Tier 1 Root Creature (`creatures.json`)
Use our existing world roster as inspiration for tone, stat scale, and ecology:
- **Existing Species**: Goblin, Orc, Kobold, Cave Spider, Skeleton, Slime, Human, Goblin Archer, Goblin Beast Tamer, Hobgoblin, Goblin Vampire, Rotting Goblin, Ogre, Half Earth Lord, Blood Lord, Orc Forgeguard, High Orc, Gaunt Orc, Orc Warlord, Orc Disaster, Blood Raid Empress, Crimson Boar, Ashen Titan, Kobold Tracker, Kobold Knight ... (63 total)
- **Existing Tags**: Humanoid, Beast, Insectoid, Dragonkin, Fae, Spirit, Cursed, Aquatic, Aberration, Celestial, Construct, Dragon, Elemental, Fiend, Giant, Monster, Ooze, Plant, Undead, DemiDemon, Voidborn, Vampiric, Fungal, Reptilian, Lycan, Avian, Shadow, Fallen, Titan
- **Existing Skill IDs**: Swordsmanship (swordsmanship), Blade Mastery (blade_mastery), Quickdraw Bowcraft (quickdraw_bowcraft), Phantom Volley (phantom_volley), Pack Ambush (pack_ambush), Shadow Stalker (shadow_stalker), Warlord Command (warlord_command), Iron Hide (iron_hide), Adamant Carapace (adamant_carapace), Crimson Bloodlust (crimson_bloodlust), Starvation Frenzy (starvation_frenzy), Spider Silk Weaving (spider_silk_weaving), Venom Glands (venom_glands), Dragon Breath (dragon_breath), Mana Circulation (mana_circulation), Astral Resonance (astral_resonance), Cellular Regeneration (regeneration), Necrotic Aura (necrotic_aura), Unbreakable Will (unbreakable_will), Skill Mimicry (skill_mimicry)

```text
You are designing a brand-new Tier 1 root monster for the ASCEND Bestiary.
Use the existing Tier 1 creature below as your reference for stat scale, defense balance, Species Bio tone, and JSON structure—then invent a completely new, original species that fits the same world.

INSPIRATION EXAMPLE (existing Tier 1 creature):
{
  "species": "Goblin",
  "tier": 1,
  "tags": [
    "Humanoid",
    "Monster"
  ],
  "habitat": "Forest edges & caves",
  "diet": "Omnivore",
  "behavior": "Cunning pack-hunter",
  "size_height": "1.1m",
  "combat_style": "Agile ambush & traps",
  "danger_rank": "D",
  "rarity": "Common",
  "discovery_status": "discovered",
  "flavor_bio": "A Tier 1 Goblin that adapts rapidly based on combat, care, and environment.",
  "base_stats": {
    "STR": 5,
    "DEX": 5,
    "AGI": 5,
    "CON": 5,
    "END": 5,
    "MaxHealth": 60,
    "MaxStamina": 60
  },
  "recommended_training": [
    "Endurance Drills",
    "Basic Sparring"
  ],
  "images": [],
  "variants": [],
  "species_skills": [
    {
      "skill_id": "pack_ambush",
      "level": 1
    }
  ],
  "wild_vs_raised_note": "Wild specimens survive on instinct, but parent- or tamer-raised individuals reach higher stat quotas and stronger branches.",
  "defense_stats": {
    "Physical DEF": 22,
    "VS Strike": 18,
    "VS Slash": 28,
    "VS Thrust": 22,
    "Magic DEF": 18,
    "Flame DEF": 18,
    "Lightning DEF": 18,
    "Holy DEF": 18,
    "Void DEF": 18,
    "Water DEF": 18,
    "Poise": 26,
    "Bleed Resist": 50,
    "Poison Resist": 50,
    "Curse Resist": 43
  }
}

RULES:
- Tier MUST be 1 (Tier 0 is banned).
- Do NOT duplicate any existing species name.
- Include all 14 `defense_stats` (armored/scaled forms usually have higher VS Slash and lowest VS Strike).
- Include 1-2 starter `species_skills` using valid `skill_id`s or propose matching new skills.
- Keep the Wild vs. Raised world rule intact (wild specimens rarely meet full quotas; strong forms are parent/tamer-raised).
- Output ONLY valid JSON for the new creature.
```

---

## Template 2: Next-Order Evolution Path (`evolutions.json`)
Use these real paths (one standard/class path and one Fallen/bad path) as inspiration for quotas, care stats, defense reqs, and separate `evolution_lore`:

```text
Create a Digimon World: Next Order-style evolution path for `evolutions.json`.
Match the style, balance, and split-bio tone of these existing paths from our project:

INSPIRATION EXAMPLE A (Class/Variant Path):
{
  "node_id": "goblin_to_goblin_archer",
  "source_species": "Goblin",
  "target_species": "Goblin Archer",
  "path_tags": [
    "Humanoid",
    "Monster"
  ],
  "required_quota": 3,
  "priority": 60,
  "dojo_locked": false,
  "requirements": {
    "level": 5,
    "combat_stats": {
      "DEX": ">= 16",
      "PER": ">= 16"
    },
    "care_stats": {
      "care_mistakes": "<= 4",
      "weight": "20-40",
      "discipline": ">= 16"
    },
    "battles": {
      "battles_won": 8,
      "battles_total": 11,
      "win_rate": 0.5
    },
    "age_days": 3,
    "time_of_day": "any",
    "item_trigger": null,
    "skills": [
      "archery",
      "Aiming",
      "stealth"
    ],
    "special_conditions": [],
    "environment": "ancient_forest",
    "defense_stats": {}
  },
  "variant_flags": {
    "is_variant": true,
    "is_class_variant": true,
    "is_bad_evolution": false,
    "is_secret": false,
    "blessing_required": false,
    "blessing_patron": "none",
    "rare_species": false,
    "gender_role": "neutral"
  },
  "stat_bonuses": {
    "DEX": 4,
    "PER": 3,
    "AGI": 2
  },
  "evolution_lore": "Practicing bowcraft and ambush aiming at low level lets a Goblin specialize into a nimble ranged skirmisher before committing to a full tier jump.",
  "alternative_evolutions": [
    "goblin_to_hobgoblin"
  ]
}

INSPIRATION EXAMPLE B (Fallen/Neglect Path):
{
  "node_id": "goblin_to_rotting_goblin",
  "source_species": "Goblin",
  "target_species": "Rotting Goblin",
  "path_tags": [
    "Humanoid",
    "Cursed",
    "Fallen"
  ],
  "required_quota": 3,
  "priority": 40,
  "dojo_locked": false,
  "requirements": {
    "level": 12,
    "combat_stats": {
      "CON": "<= 12"
    },
    "care_stats": {
      "care_mistakes": ">= 5",
      "weight": "<= 15",
      "happiness": "<= 25"
    },
    "battles": {
      "battles_won": 16,
      "battles_total": 100,
      "win_rate": 0.0
    },
    "age_days": 6,
    "time_of_day": "any",
    "item_trigger": null,
    "skills": [
      "rot_curse",
      "Self Healing"
    ],
    "special_conditions": [
      "survived_100_losses",
      "starving_state"
    ],
    "environment": "polluted_swamp",
    "defense_stats": {}
  },
  "variant_flags": {
    "is_variant": false,
    "is_class_variant": false,
    "is_bad_evolution": true,
    "is_secret": false,
    "blessing_required": false,
    "blessing_patron": "none",
    "rare_species": false,
    "gender_role": "neutral"
  },
  "stat_bonuses": {
    "CON": -2,
    "STR": -1,
    "ARC": 3,
    "MaxHealth": 10
  },
  "evolution_lore": "Constant defeat and starvation in a polluted mire forces a Goblin to survive on filth and rot, resulting in a degraded Fallen form.",
  "alternative_evolutions": [
    "goblin_to_hobgoblin"
  ]
}

RULES:
- `required_quota`: e.g. 3 of 6 conditions.
- `priority`: 1-100 (auto-decides ties in Simulation mode; Play mode lets the player choose).
- Include `combat_stats`, `defense_stats` (when relevant), `care_stats`, `battles`, `age_days`, `time_of_day`, `item_trigger`, and `skills` (remember: skills count toward reqs, armor does NOT).
- `evolution_lore` MUST explain HOW `source_species` transforms into `target_species` (separate from the Species Bio).
- Output ONLY valid JSON for one object in `evolutions.json`.
```

---

## Template 3: Single Monster Card Updater / Fallen Variant (`creatures.json`)
```text
Enrich or revise this Bestiary creature JSON entry so it matches the depth and balance of our current roster.
Use this existing Fallen creature as inspiration for tone if revising a neglected/wild form:
{
  "species": "Rotting Goblin",
  "tier": 2,
  "tags": [
    "Humanoid",
    "Cursed",
    "Fallen"
  ],
  "habitat": "Polluted Swamp",
  "diet": "Omnivore",
  "behavior": "Degraded & desperate",
  "size_height": "1.8m",
  "combat_style": "rot curse, Self Healing",
  "danger_rank": "C",
  "rarity": "Fallen",
  "discovery_status": "discovered",
  "flavor_bio": "Constant defeat and starvation in a polluted mire forces a Goblin to survive on filth and rot, resulting in a degraded Fallen form.",
  "base_stats": {
    "CON": 4,
    "STR": 4,
    "ARC": 6
  },
  "recommended_training": [
    "Train Rot Curse",
    "Train Self Healing"
  ],
  "images": [],
  "variants": [],
  "species_skills": [
    {
      "skill_id": "pack_ambush",
      "level": 2
    },
    {
      "skill_id": "swordsmanship",
      "level": 2
    },
    {
      "skill_id": "necrotic_aura",
      "level": 1
    },
    {
      "skill_id": "starvation_frenzy",
      "level": 2
    }
  ],
  "wild_vs_raised_note": "Common in the wild: harsh neglect and unmet evolution needs push wild monsters into Fallen forms.",
  "defense_stats": {
    "Physical DEF": 34,
    "VS Strike": 27,
    "VS Slash": 42,
    "VS Thrust": 34,
    "Magic DEF": 28,
    "Flame DEF": 28,
    "Lightning DEF": 28,
    "Holy DEF": 16,
    "Void DEF": 48,
    "Water DEF": 28,
    "Poise": 30,
    "Bleed Resist": 110,
    "Poison Resist": 70,
    "Curse Resist": 91
  }
}

RULES:
- Keep `tier` unchanged unless explicitly told otherwise.
- Ensure all 14 `defense_stats`, `species_skills`, `wild_vs_raised_note`, ecology fields, and `flavor_bio` (Species Bio) are complete.
- Input creature JSON to update:
<PASTE CREATURE JSON HERE>
```

---

## Template 4: New Skill Generator (`skills.json`)
Use these 4 existing skills (Pure Active, Pure Passive, Hybrid Active+Passive, and Innate Only) as your exact blueprint for balance and formatting:
- **Existing Skill Tags**: Weapon, Magic, Racial, Passive, Active, Survival, Cursed, Tamer

```text
Create a new skill for `skills.json` inspired by our existing skills below:

1) PURE ACTIVE EXAMPLE (Action only, NO stat_buffs):
{
  "skill_id": "swordsmanship",
  "name": "Swordsmanship",
  "tags": [
    "Weapon",
    "Active",
    "Combat"
  ],
  "activation": "Active",
  "learning_rank": "Common",
  "innate_note": "",
  "max_level": 5,
  "milestone_evolution": {
    "at_level": 5,
    "evolves_to": "Blade Mastery"
  },
  "effort_trigger": "Land 20 melee sword strikes in battle",
  "prerequisites": [],
  "effect": "Channels martial form into sword strikes, improving accuracy and cutting power.",
  "stat_buffs": {
    "flat": {},
    "percent": {}
  },
  "damage_types": [
    "Physical - Slash"
  ],
  "base_power": 35,
  "cost": "14 Stamina",
  "status_buildup": {
    "Bleed": 20
  }
}

2) PURE PASSIVE EXAMPLE (Stat/Defense buffs, NO base_power/damage_types):
{
  "skill_id": "iron_hide",
  "name": "Iron Hide",
  "tags": [
    "Passive",
    "Survival"
  ],
  "activation": "Passive",
  "learning_rank": "Common",
  "innate_note": "",
  "max_level": 5,
  "milestone_evolution": {
    "at_level": 5,
    "evolves_to": "Adamant Carapace"
  },
  "effort_trigger": "Endure 50 physical hits in training or combat",
  "prerequisites": [],
  "effect": "Thickens skin and muscle density to shrug off glancing blows.",
  "stat_buffs": {
    "flat": {
      "CON": 3,
      "Physical DEF": 10,
      "VS Slash": 14,
      "Poise": 8
    },
    "percent": {
      "CON": 5
    }
  },
  "damage_types": [],
  "base_power": 0,
  "cost": "None (Passive)",
  "status_buildup": {}
}

3) HYBRID ACTIVE + PASSIVE EXAMPLE:
{
  "skill_id": "warlord_command",
  "name": "Warlord Command",
  "tags": [
    "Tamer",
    "Active",
    "Passive"
  ],
  "activation": "Active + Passive",
  "learning_rank": "Rare",
  "innate_note": "",
  "max_level": 5,
  "milestone_evolution": null,
  "effort_trigger": "Lead 20 battles with high Discipline and Bond",
  "prerequisites": [
    "pack_ambush"
  ],
  "effect": "Rallies nearby allies, boosting morale, endurance, and physical might.",
  "stat_buffs": {
    "flat": {
      "CHA": 4,
      "WIL": 3,
      "Poise": 12
    },
    "percent": {
      "MaxStamina": 8
    }
  },
  "damage_types": [
    "Physical - Regular"
  ],
  "base_power": 25,
  "cost": "20 Stamina",
  "status_buildup": {}
}

4) INNATE ONLY EXAMPLE (Biological trait, cannot learn by effort without mimicry/skill-steal):
{
  "skill_id": "spider_silk_weaving",
  "name": "Spider Silk Weaving",
  "tags": [
    "Racial",
    "Active"
  ],
  "activation": "Active",
  "learning_rank": "Innate Only",
  "innate_note": "Cannot be learned by effort unless you possess a skill-steal ability or mimicry magic.",
  "max_level": 5,
  "milestone_evolution": null,
  "effort_trigger": null,
  "prerequisites": [],
  "effect": "Spins razor-sharp or adhesive silk threads from biological spinnerets.",
  "stat_buffs": {
    "flat": {},
    "percent": {}
  },
  "damage_types": [
    "Physical - Slash"
  ],
  "base_power": 22,
  "cost": "15 Stamina",
  "status_buildup": {}
}

RULES:
- Pure `Active` skills MUST have `stat_buffs: {"flat": {}, "percent": {}}`.
- `damage_types` must use: Physical - Regular, Physical - Strike, Physical - Slash, Physical - Thrust, Magic, Fire, Lightning, Holy, Void, Water.
- Output ONLY valid JSON for one new skill.
```

---

## Template 5: New Equipment / Weapon / Armor Generator (`equipment.json`)
```text
Create a new weapon, armor, or accessory for `equipment.json`, matching the style and balance of our existing gear:

WEAPON INSPIRATION:
{
  "equip_id": "dawn_spear",
  "name": "Spear of Dawn",
  "slot": "Weapon",
  "damage_types": [
    "Physical - Thrust",
    "Holy"
  ],
  "physical_damage": 38,
  "elemental_damage": {
    "Holy": 26
  },
  "status_buildup": {},
  "defense_bonuses": {},
  "notes": "Piercing Thrust spear infused with Holy light against Cursed and Fallen foes."
}

ARMOR INSPIRATION:
{
  "equip_id": "obsidian_plate",
  "name": "Obsidian Plate Armor",
  "slot": "Armor",
  "damage_types": [],
  "physical_damage": 0,
  "elemental_damage": {},
  "status_buildup": {},
  "defense_bonuses": {
    "Physical DEF": 32,
    "VS Slash": 44,
    "VS Thrust": 30,
    "VS Strike": 18,
    "Flame DEF": 24,
    "Poise": 38
  },
  "notes": "Combat armor only \u2014 does NOT count toward evolution stat requirements."
}

RULES:
- Armors generally have highest `VS Slash`, roughly equal `Physical DEF` and `VS Thrust`, and lowest `VS Strike`.
- Explicitly note that Equipment/Armor buffs apply in combat only and do NOT count toward evolution requirements.
- Output ONLY valid JSON for one object in `equipment.json`.
```

---

## Template 6: New Monster Tag, Skill Tag, or Feat (`training_definitions.json`)
```text
Create a new tag or special condition for `training_definitions.json` that fits alongside our existing tags:
- Monster Tags: Humanoid, Beast, Insectoid, Dragonkin, Fae, Spirit, Cursed, Aquatic, Aberration, Celestial, Construct, Dragon, Elemental, Fiend, Giant, Monster, Ooze, Plant, Undead, DemiDemon, Voidborn, Vampiric, Fungal, Reptilian, Lycan, Avian, Shadow, Fallen, Titan
- Skill Tags: Weapon, Magic, Racial, Passive, Active, Survival, Cursed, Tamer

Output ONLY valid JSON:
{ "<NewKey>": "<1-2 sentence RPG definition matching our world rules>" }
```
