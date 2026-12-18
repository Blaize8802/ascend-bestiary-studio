/* One-shot deterministic backfill + apex-band expansion (run: node tools/backfill-data.js; add --dry-run to preview).
   Fills real data gaps found in the coverage audit; every mutation is idempotent (running
   twice changes nothing). New records carry stat_provenance so their origin stays auditable. */
const fs = require("fs");
const path = require("path");
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "../data", f), "utf8"));
const DRY_RUN = process.argv.includes("--dry-run");
const write = (f, v) => { if (DRY_RUN) return; fs.writeFileSync(path.join(__dirname, "../data", f), JSON.stringify(v, null, 2) + "\n"); };
const clone = (x) => JSON.parse(JSON.stringify(x));

const creatures = read("creatures.json");
const evolutions = read("evolutions.json");
const skills = read("skills.json");
const equipment = read("equipment.json");
const bySpecies = new Map(creatures.map(c => [c.species, c]));
const PROV = "backfill (deterministic, tools/backfill-data.js)";
let changes = [];
const note = (msg) => changes.push(msg);

// ---------- 1. region_ids for species without any (family-based, then habitat keywords) ----------
const HABITAT_REGIONS = [
  [/cave|underground|tunnel|depth/i, "underdark"],
  [/swamp|mire|marsh|bog|fog/i, "mist_mire"],
  [/crypt|tomb|ruin|grave/i, "crypt_hollows"],
  [/mountain|alpine|peak|highland|cliff/i, "alpine_passes"],
  [/forest|wood|wilds|grove/i, "verdant_wilds"],
  [/sea|ocean|trench|abyss|coast|river/i, "abyssal_trench"],
  [/volcan|cinder|ash|lava|forge/i, "cinder_reach"],
  [/tundra|frozen|glacier|snow|ice/i, "frost_crown"],
];
function regionsFor(c) {
  if (Array.isArray(c.region_ids) && c.region_ids.length) return null;
  const incoming = evolutions.filter(e => e.target_species === c.species);
  for (const p of incoming) {
    const src = bySpecies.get(p.source_species);
    if (src && Array.isArray(src.region_ids) && src.region_ids.length) return src.region_ids.slice();
  }
  for (const p of evolutions.filter(e => e.source_species === c.species)) {
    const tgt = bySpecies.get(p.target_species);
    if (tgt && Array.isArray(tgt.region_ids) && tgt.region_ids.length) return tgt.region_ids.slice();
  }
  const hay = `${c.habitat || ""} ${(c.climate || {}).zone || ""}`;
  for (const [re, rid] of HABITAT_REGIONS) if (re.test(hay)) return [rid];
  return ["everywhere"];
}
creatures.forEach(c => {
  const r = regionsFor(c);
  if (r) { c.region_ids = r; c.stat_provenance = c.stat_provenance || PROV; note(`region_ids: ${c.species} -> ${r.join(",")}`); }
});

// ---------- 2. equipment effect text (new optional field) ----------
const EQUIP_EFFECTS = {
  goblin_shortblade: "Passive: fast draw — the wielder's first attack each battle ignores 5 VS Slash on the defender.",
  iron_warhammer: "Passive: cleaving weight — strikes build +10 extra Poise damage against shielded foes.",
  dawn_spear: "Passive: first light — at Dawn the spear's thrusts treat target Holy DEF as 10 lower.",
  obsidian_plate: "Passive: void-tempered plates absorb the first Void strike in a battle entirely.",
  poisonbite_ring: "Passive: envenomed grip — the wearer's bites and claws add +6 Poison buildup.",
  abyssal_ward_charm: "Passive: trench ward — Void and Water DEF apply a 5-point floor in the wearer's home region.",
};
equipment.forEach(eq => {
  if (!eq.effect && EQUIP_EFFECTS[eq.equip_id]) { eq.effect = EQUIP_EFFECTS[eq.equip_id]; note(`effect: ${eq.equip_id}`); }
});

// ---------- 3. new skills (under-served roles + apex actives) ----------
const NEW_SKILLS = [
  { skill_id: "ember_sprint", name: "Ember Sprint", tags: ["Survival", "Active"], activation: "Active", learning_rank: "Common", innate_note: "", max_level: 5, milestone_evolution: null, effort_trigger: "Win a battle after taking the first hit", prerequisites: [], effect: "Kicks off with a burst of searing speed; the next Physical strike this battle gains +10 power.", stat_buffs: { flat: {}, percent: {} }, damage_types: ["Physical - Regular"], base_power: 22, cost: "10 Stamina", status_buildup: { "Bleed": 10 } },
  { skill_id: "storm_call", name: "Storm Call", tags: ["Magic", "Active"], activation: "Active", learning_rank: "Rare", innate_note: "", max_level: 5, milestone_evolution: null, effort_trigger: "Battle during a Clear-sky storm front", prerequisites: ["Mana Circulation"], effect: "Pulls a localized gale-front down onto the field; strikes with charged wind pressure.", stat_buffs: { flat: {}, percent: {} }, damage_types: ["Magic"], base_power: 42, cost: "26 Mana", status_buildup: {} },
  { skill_id: "worldsight", name: "Worldsight", tags: ["Magic", "Passive"], activation: "Passive", learning_rank: "Rare", innate_note: "", max_level: 5, milestone_evolution: null, effort_trigger: "Track a quarry across two regions without losing it", prerequisites: [], effect: "Reads terrain and intent at a glance; the holder acts first in the opening exchange of any battle.", stat_buffs: { flat: { PER: 2 }, percent: {} }, damage_types: [], base_power: 0, cost: "", status_buildup: {} },
  { skill_id: "titan_quake", name: "Titan Quake", tags: ["Combat", "Active"], activation: "Active", learning_rank: "Mythic", innate_note: "", max_level: 10, milestone_evolution: null, effort_trigger: "Shatter a fortified position in a single battle", prerequisites: ["Adamant Carapace"], effect: "Slams the ground with mass-only force; the shockwave ignores VS Slash and VS Thrust entirely.", stat_buffs: { flat: {}, percent: {} }, damage_types: ["Physical - Regular"], base_power: 78, cost: "40 Stamina", status_buildup: {} },
  { skill_id: "heavenrend_roar", name: "Heavenrend Roar", tags: ["Dragon", "Active"], activation: "Active", learning_rank: "Mythic", innate_note: "", max_level: 10, milestone_evolution: null, effort_trigger: "Hold the Mountain Gate against three challengers", prerequisites: ["Dragon Breath"], effect: "A roar that tears the sky open; flame rides the pressure wave and scorches formations.", stat_buffs: { flat: {}, percent: {} }, damage_types: ["Fire"], base_power: 82, cost: "45 Mana", status_buildup: { "Bleed": 15 } },
  { skill_id: "void_lace_weaving", name: "Voidlace Weaving", tags: ["Voidborn", "Active"], activation: "Active", learning_rank: "Mythic", innate_note: "", max_level: 10, milestone_evolution: null, effort_trigger: "Weave a snare that holds a Tier 4 or higher foe", prerequisites: ["Spider Silk Weaving"], effect: "Spins silk threaded with void-stuff; bound foes lose stamina as the weave tightens.", stat_buffs: { flat: {}, percent: {} }, damage_types: ["Void"], base_power: 66, cost: "38 Mana", status_buildup: { "Curse": 25 } },
  { skill_id: "requiem_bell", name: "Requiem Bell", tags: ["Spirit", "Active"], activation: "Active", learning_rank: "Mythic", innate_note: "", max_level: 10, milestone_evolution: null, effort_trigger: "Guide a lost soul to rest", prerequisites: ["Necrotic Aura"], effect: "Rings a dirge only the dying hear clearly; saps the foe's will to fight on.", stat_buffs: { flat: {}, percent: {} }, damage_types: ["Magic"], base_power: 70, cost: "42 Mana", status_buildup: { "Curse": 30 } },
  { skill_id: "apocalypse_edict", name: "Apocalypse Edict", tags: ["Magic", "Cursed", "Active"], activation: "Active", learning_rank: "Mythic", innate_note: "Granted only through a god's blessing — never learned by choice.", max_level: 10, milestone_evolution: null, effort_trigger: "Receive and survive a god's blessing", prerequisites: ["Astral Resonance"], effect: "Speaks a single word of ending; the battlefield itself erodes while the edict stands.", stat_buffs: { flat: {}, percent: {} }, damage_types: ["Magic", "Void"], base_power: 95, cost: "60 Mana", status_buildup: { "Curse": 40 } },
  { skill_id: "magma_plating", name: "Magma Plating", tags: ["Racial", "Passive"], activation: "Passive", learning_rank: "Rare", innate_note: "", max_level: 5, milestone_evolution: null, effort_trigger: "Forge while the plating is white-hot", prerequisites: [], effect: "Living plate-rock flows and reseals; Flame DEF bonuses apply double against fire damage.", stat_buffs: { flat: { "Flame DEF": 4 }, percent: {} }, damage_types: [], base_power: 0, cost: "", status_buildup: {} },
  { skill_id: "sovereign_aura", name: "Sovereign Aura", tags: ["Tamer", "Passive"], activation: "Passive", learning_rank: "Mythic", innate_note: "", max_level: 5, milestone_evolution: null, effort_trigger: "Lead an allied pack to victory without striking yourself", prerequisites: ["Unbreakable Will"], effect: "Projects command presence; allied creatures fighting alongside gain +5% STR and never flee.", stat_buffs: { flat: { MaxHealth: 6 }, percent: { STR: 5 } }, damage_types: [], base_power: 0, cost: "", status_buildup: {} },
];
const skillIds = new Set(skills.map(s => s.skill_id));
NEW_SKILLS.forEach(s => { if (!skillIds.has(s.skill_id)) { skills.push(s); note(`new skill: ${s.skill_id}`); } });
const attachSkill = (sp, id, lvl) => {
  const c = bySpecies.get(sp); if (!c) return;
  c.species_skills = c.species_skills || [];
  if (!c.species_skills.some(e => e.skill_id === id)) { c.species_skills.push({ skill_id: id, level: lvl }); c.stat_provenance = c.stat_provenance || PROV; note(`species_skills: ${sp} + ${id}`); }
};
attachSkill("Crimson Boar", "ember_sprint", 1);
attachSkill("Goblin Beast Tamer", "ember_sprint", 1);
attachSkill("Storm Wyvern", "storm_call", 2);
attachSkill("Kobold Tracker", "worldsight", 1);
attachSkill("Ashen Titan", "magma_plating", 3);
attachSkill("Skeleton Knight", "sovereign_aura", 1);

// ---------- 4. new equipment (fills slot/element gaps, apex tier) ----------
const NEW_EQUIPMENT = [
  { equip_id: "ember_fang_dagger", name: "Ember Fang Dagger", slot: "Weapon", damage_types: ["Physical - Slash", "Fire"], physical_damage: 24, elemental_damage: { Fire: 12 }, status_buildup: { Bleed: 14 }, defense_bonuses: {}, effect: "Passive: smoldering edge — bleed caused by this dagger cannot be staunchened while it stays hot.", notes: "A cheap fang re-forged with a cinder core; common among Cinder Reach outriders.", weight: 1 },
  { equip_id: "rift_shard_caster", name: "Rift Shard Caster", slot: "Weapon", damage_types: ["Void", "Magic"], physical_damage: 8, elemental_damage: { Void: 30 }, status_buildup: { Curse: 12 }, defense_bonuses: {}, effect: "Passive: thread-puller — each Void hit steals 4 of the target's stamina into the wielder.", notes: "Focus weapon grown around a stabilized rift shard; hums near the Abyssal Trench.", weight: 2 },
  { equip_id: "magma_weave_mail", name: "Magma Weave Mail", slot: "Armor", damage_types: [], physical_damage: 0, elemental_damage: {}, status_buildup: {}, defense_bonuses: { "Physical DEF": 34, "VS Strike": 30, "VS Slash": 36, "VS Thrust": 30, "Magic DEF": 22, "Flame DEF": 58, "Lightning DEF": 18, "Holy DEF": 16, "Void DEF": 16, "Water DEF": 10, "Poise": 40, "Bleed Resist": 45, "Poison Resist": 35, "Curse Resist": 20 }, effect: "Passive: heat sink — the first Fire strike against the wearer each battle heals 8 health instead.", notes: "Interlocking basalt scales over a magma-silk weave; heavy but kind to fire-blooded wearers.", weight: 9 },
  { equip_id: "empyrean_scale_harness", name: "Empyrean Scale Harness", slot: "Armor", damage_types: [], physical_damage: 0, elemental_damage: {}, status_buildup: {}, defense_bonuses: { "Physical DEF": 46, "VS Strike": 38, "VS Slash": 50, "VS Thrust": 38, "Magic DEF": 34, "Flame DEF": 30, "Lightning DEF": 30, "Holy DEF": 44, "Void DEF": 28, "Water DEF": 24, "Poise": 52, "Bleed Resist": 55, "Poison Resist": 45, "Curse Resist": 45 }, effect: "Passive: sky-girt — while airborne or on high ground, all DEF bonuses count +5 higher.", notes: "Harness cut from shed apex-dragon scale; only obeys a wearer it deems worthy.", weight: 8 },
  { equip_id: "abyssal_silk_cloak", name: "Abyssal Silk Cloak", slot: "Accessory", damage_types: [], physical_damage: 0, elemental_damage: {}, status_buildup: {}, defense_bonuses: { "Physical DEF": 12, "VS Strike": 10, "VS Slash": 14, "VS Thrust": 12, "Magic DEF": 18, "Flame DEF": 10, "Lightning DEF": 10, "Holy DEF": 12, "Void DEF": 34, "Water DEF": 20, "Poise": 14, "Bleed Resist": 20, "Poison Resist": 30, "Curse Resist": 40 }, effect: "Passive: deep-current — the wearer's first ambush each battle is treated as undetected.", notes: "Woven from Empress-grade silk; movements read one beat late to onlookers.", weight: 1 },
  { equip_id: "sovereign_sigil", name: "Sovereign Sigil", slot: "Accessory", damage_types: [], physical_damage: 0, elemental_damage: {}, status_buildup: {}, defense_bonuses: { "Physical DEF": 16, "VS Strike": 14, "VS Slash": 14, "VS Thrust": 14, "Magic DEF": 16, "Flame DEF": 14, "Lightning DEF": 14, "Holy DEF": 14, "Void DEF": 14, "Water DEF": 14, "Poise": 30, "Bleed Resist": 25, "Poison Resist": 25, "Curse Resist": 30 }, effect: "Passive: banner unseen — allies fighting beside the bearer gain +5% STR and +5 Poise.", notes: "Command-badge of a dead kingdom; resonates with creatures that lead packs.", weight: 1 },
  { equip_id: "cataclysm_crown", name: "Cataclysm Crown", slot: "Accessory", damage_types: [], physical_damage: 0, elemental_damage: {}, status_buildup: {}, defense_bonuses: { "Physical DEF": 22, "VS Strike": 18, "VS Slash": 18, "VS Thrust": 18, "Magic DEF": 26, "Flame DEF": 22, "Lightning DEF": 22, "Holy DEF": 18, "Void DEF": 26, "Water DEF": 18, "Poise": 44, "Bleed Resist": 35, "Poison Resist": 35, "Curse Resist": 55 }, effect: "Passive: word of ending — once per battle, the wearer's next skill treats all target DEF as 10 lower.", notes: "Only a blessed apex sovereign can wear it without the crown's verdict.", weight: 2 },
  { equip_id: "titan_anvil_hammer", name: "Titan Anvil Hammer", slot: "Weapon", damage_types: ["Physical - Regular"], physical_damage: 58, elemental_damage: {}, status_buildup: {}, defense_bonuses: {}, effect: "Passive: forge rhythm — consecutive hits on the same target add +6 power each, up to +24.", notes: "Forged in the Ashen Titan's own kilns; doubles as a smithing anvil at rest.", weight: 14 },
  { equip_id: "requiem_chime", name: "Requiem Chime", slot: "Accessory", damage_types: [], physical_damage: 0, elemental_damage: {}, status_buildup: {}, defense_bonuses: { "Physical DEF": 10, "VS Strike": 8, "VS Slash": 8, "VS Thrust": 8, "Magic DEF": 20, "Flame DEF": 12, "Lightning DEF": 12, "Holy DEF": 30, "Void DEF": 20, "Water DEF": 12, "Poise": 12, "Bleed Resist": 18, "Poison Resist": 18, "Curse Resist": 44 }, effect: "Passive: last rites — curses on the wearer decay twice as fast as they build.", notes: "A small silver bell carried by those who lay the restless dead to sleep.", weight: 1 },
];
const equipIds = new Set(equipment.map(e => e.equip_id));
NEW_EQUIPMENT.forEach(e => { if (!equipIds.has(e.equip_id)) { equipment.push(e); note(`new equipment: ${e.equip_id}`); } });

// ---------- 5. apex band: 4x Tier 6 + 1x secret Tier 7, one path each ----------
const APEX = [
  {
    species: "Worldshaker Titan", source: "Ashen Titan", tier: 6, rarity: "Mythic", secret: false,
    tags: ["Giant", "Titan", "Elemental"], habitat: "Cinder Reach kilns", diet: "Lithovore", behavior: "Slow & territorial",
    size_height: "12m", combat_style: "seismic strikes, forge-fire body", danger_rank: "SS",
    bio: "The Ashen Titan's final forge-form: a walking mountain whose heartbeat is a kiln, said to have shaped the Cinder Reach itself.",
    skills: [["titan_quake", 4], ["magma_plating", 5], ["adamant_carapace", 5]],
    training: ["Train Combat Mastery", "Train Blacksmithing"], statBonuses: { STR: 8, CON: 7, END: 5 },
    lore: "When an Ashen Titan's kiln-heart has absorbed a century of forge-fire, it ceases shaping metal and begins shaping the land itself.",
    requirements: { level: 48, combat_stats: { STR: ">= 95", CON: ">= 90" }, care_stats: { discipline: ">= 40" }, battles: { battles_won: 60, battles_total: 80, win_rate: 0.7 }, age_days: 120, time_of_day: "any", item_trigger: null, skills: ["Magma Plating", "Adamant Carapace"], special_conditions: [], environment: "cinder_reach", defense_stats: {} },
  },
  {
    species: "Empyrean Dragon Sovereign", source: "Apex Sky Dragon", tier: 6, rarity: "Mythic", secret: false,
    tags: ["Dragon", "Celestial", "Elemental"], habitat: "Above the Mountain Gate", diet: "Carnivore", behavior: "Regal & far-seeing",
    size_height: "9m", combat_style: "sky dominion, heavenrend flame", danger_rank: "SS",
    bio: "An Apex Sky Dragon that has outflown every challenger and every horizon; the sky under its wings is considered claimed territory.",
    skills: [["heavenrend_roar", 4], ["dragon_breath", 5], ["storm_call", 4]],
    training: ["Train Wind Magic", "Train Lightning Magic"], statBonuses: { STR: 7, INT: 8, CON: 5 },
    lore: "The Mountain Gate accepts many, but the sky above it is a second gate with no door — only the Sovereign has ever flown back down through it.",
    requirements: { level: 52, combat_stats: { STR: ">= 100", INT: ">= 100" }, care_stats: { discipline: ">= 45" }, battles: { battles_won: 70, battles_total: 85, win_rate: 0.75 }, age_days: 150, time_of_day: "any", item_trigger: null, skills: ["Dragon Breath", "Adamant Carapace"], special_conditions: ["witnessed by another apex species"], environment: "alpine_passes", defense_stats: {} },
  },
  {
    species: "Voidlace Matriarch", source: "Abyssal Silk Empress", tier: 6, rarity: "Mythic", secret: false,
    tags: ["Insectoid", "Voidborn", "DemiDemon"], habitat: "Abyssal trench shelves", diet: "Carnivore", behavior: "Patient & calculating",
    size_height: "6m", combat_style: "void snares, layered ambush", danger_rank: "SS",
    bio: "The Empress's web has grown past the trench walls and into the spaces between; her larder of lost travelers is the stuff of sailor's hymns.",
    skills: [["void_lace_weaving", 4], ["venom_glands", 5], ["spider_silk_weaving", 5]],
    training: ["Train Stealth", "Train Ambush"], statBonuses: { ARC: 7, INT: 6, AGI: 6 },
    lore: "Sailors say the trench learned to weave where the Empress taught it, and that her oldest snare has been closing for three generations.",
    requirements: { level: 50, combat_stats: { ARC: ">= 95", AGI: ">= 90" }, care_stats: { care_mistakes: "<= 2" }, battles: { battles_won: 60, battles_total: 78, win_rate: 0.72 }, age_days: 130, time_of_day: "Midnight", item_trigger: null, skills: ["Spider Silk Weaving", "Venom Glands"], special_conditions: [], environment: "abyssal_trench", defense_stats: {} },
  },
  {
    species: "Sepulcher Archon", source: "Ossuary Seraph", tier: 6, rarity: "Mythic", secret: false,
    tags: ["Undead", "Celestial", "Spirit"], habitat: "Crypt Hollows reliquaries", diet: "None (undead)", behavior: "Ceremonial & inexorable",
    size_height: "4m", combat_style: "requiem magic, wardentomb", danger_rank: "SS",
    bio: "A Seraph that has heard every confession the crypts could hold; it does not hunt the living so much as administer them.",
    skills: [["requiem_bell", 4], ["necrotic_aura", 5], ["astral_resonance", 5]],
    training: ["Train Necrotic Aura", "Train Astral Resonance"], statBonuses: { WIS: 8, CHA: 6, WIL: 6 },
    lore: "Every reliquary bell in the Crypt Hollows is tuned to one note; the Archon is what answers when they are all rung at once.",
    requirements: { level: 50, combat_stats: { WIS: ">= 95", WIL: ">= 90" }, care_stats: { discipline: ">= 40" }, battles: { battles_won: 55, battles_total: 75, win_rate: 0.7 }, age_days: 140, time_of_day: "Midnight", item_trigger: null, skills: ["Necrotic Aura", "Astral Resonance"], special_conditions: [], environment: "crypt_hollows", defense_stats: {} },
  },
  {
    species: "Cataclysm Sovereign", source: "Empyrean Dragon Sovereign", tier: 7, rarity: "Mythic", secret: true,
    tags: ["Dragon", "Celestial", "Cursed"], habitat: "Wherever the edict lands", diet: "None (blessed)", behavior: "Inevitable",
    size_height: "14m", combat_style: "apocalypse edict, world-shaping flame", danger_rank: "SS",
    bio: "The god-touched terminus of dragon lineage: a sovereign that has spoken the Edict and must now carry it until the world agrees.",
    skills: [["apocalypse_edict", 5], ["heavenrend_roar", 5], ["sovereign_aura", 5]],
    training: ["Train Astral Resonance", "Train Combat Mastery"], statBonuses: { STR: 10, INT: 10, WIL: 8 },
    lore: "The old hymns end mid-verse when they reach this name. Whatever the first Sovereign asked of its god, the answer is still being delivered.",
    requirements: { level: 65, combat_stats: { STR: ">= 130", INT: ">= 130" }, care_stats: { discipline: ">= 60" }, battles: { battles_won: 100, battles_total: 115, win_rate: 0.85 }, age_days: 365, time_of_day: "any", item_trigger: { item: "holy_relic", mode: "gradual" }, skills: ["Heavenrend Roar", "Sovereign Aura"], special_conditions: ["survived a god's blessing"], environment: "any", defense_stats: {} },
    flags: { is_secret: true, blessing_required: true, blessing_patron: "god", rare_species: true },
  },
];
const RATIO = 1.3;
APEX.forEach(spec => {
  if (bySpecies.has(spec.species)) return;
  const src = bySpecies.get(spec.source);
  const c = clone(src);
  c.species = spec.species;
  c.tier = spec.tier;
  c.tags = spec.tags.slice();
  c.habitat = spec.habitat; c.diet = spec.diet; c.behavior = spec.behavior;
  c.size_height = spec.size_height; c.combat_style = spec.combat_style; c.danger_rank = spec.danger_rank;
  c.rarity = spec.rarity; c.discovery_status = spec.secret ? "secret" : "discovered";
  c.flavor_bio = spec.bio;
  const bs = {};
  Object.entries(src.base_stats || {}).forEach(([k, v]) => { bs[k] = Math.round((Number(v) || 0) * RATIO); });
  c.base_stats = bs;
  c.recommended_training = spec.training.slice();
  c.species_skills = spec.skills.map(([id, lvl]) => ({ skill_id: id, level: lvl }));
  const ds = {};
  Object.entries(src.defense_stats || {}).forEach(([k, v]) => { ds[k] = Math.round((Number(v) || 0) * RATIO); });
  c.defense_stats = ds;
  c.names = { en: spec.species, jp: "" };
  c.growth_curve = "late";
  c.life_expectancy_years = Math.round((src.life_expectancy_years || 40) * 1.5);
  c.maturity_days = Math.round((src.maturity_days || 30) * 1.4);
  c.reproduction = { season: (src.reproduction || {}).season || "spring", clutch_size: 1, parental_care: false };
  c.fear_triggers = ["nothing recorded"];
  c.territory_km2 = Math.round((src.territory_km2 || 50) * 3);
  c.rumors = [
    `Trappers speak of ${spec.species} signs near ${spec.habitat.toLowerCase()} — none have brought back proof.`,
    `An old ranger claims the ${spec.species} only shows itself when the ${(c.climate || {}).zone || "winds"} turn.`,
  ];
  c.trainer_difficulty = 5;
  c.stealth_footprint = Math.max(1, Math.round((src.stealth_footprint || 5) * 0.6));
  c.population = { [(c.region_ids || ["everywhere"])[0]]: "mythic" };
  c.origin_myth = spec.lore;
  c.named_specimens = [];
  c.stat_provenance = PROV;
  c.tool_use = { capability: src.tool_use?.capability || "None", max_complexity: src.tool_use?.max_complexity || "none observed" };
  creatures.push(c);
  bySpecies.set(spec.species, c);
  note(`new creature: ${spec.species} (T${spec.tier}, from ${spec.source})`);

  const flags = spec.flags || { is_variant: false, is_class_variant: false, is_bad_evolution: false, is_secret: !!spec.secret, blessing_required: false, blessing_patron: "none", rare_species: false, gender_role: "neutral" };
  const path = {
    node_id: `${spec.source.toLowerCase().replace(/\s+/g, "_")}_to_${spec.species.toLowerCase().replace(/\s+/g, "_")}`,
    source_species: spec.source, target_species: spec.species,
    path_tags: spec.tags.slice(), required_quota: 5, priority: 90, dojo_locked: false,
    requirements: spec.requirements,
    variant_flags: flags,
    stat_bonuses: spec.statBonuses,
    evolution_lore: spec.lore,
    alternative_evolutions: [],
  };
  if (!evolutions.some(e => e.node_id === path.node_id)) { evolutions.push(path); note(`new path: ${path.node_id}`); }
});

// ---------- write back ----------
write("creatures.json", creatures);
write("evolutions.json", evolutions);
write("skills.json", skills);
write("equipment.json", equipment);
console.log(changes.length ? changes.map(s => "  " + s).join("\n") : "  nothing to do");
console.log(`backfill ${DRY_RUN ? "DRY RUN" : "complete"}: ${changes.length} change(s)${DRY_RUN ? " (no files written)" : ""}`);
