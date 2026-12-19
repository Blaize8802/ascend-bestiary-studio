const B = require("../js/battle.js");

let passed = 0, failed = 0;
const ok = (m) => { passed++; console.log("ok:", m); };
const fail = (m) => { failed++; console.error("FAIL:", m); process.exitCode = 1; };
const rs = {base_stats:{MaxBlood:100,MaxSoul:40,MaxAura:60},resource_rules:{blood:{enabled:true,passive_drain_per_day:12,feeding_recovery:25,starvation_damage_per_day:4,impairment_thresholds:[{at_percent:50,stage:"Hungry"},{at_percent:25,stage:"Starving"}]}}};
const pools = B.createResourceState(rs); pools.blood.current=20; pools.soul.current=10;
B.bloodCondition(20,100,rs.resource_rules.blood.impairment_thresholds).stage==="Starving" ? ok("species blood thresholds identify starvation") : fail("blood threshold failed");
B.spendResource(pools,"aura",15) && pools.aura.current===45 ? ok("Aura can be spent for martial techniques") : fail("Aura spend failed");
B.regenerateResources(pools,{aura:5,soul:3}); pools.aura.current===50 && pools.soul.current===43 ? ok("Aura and Soul regenerate independently") : fail("resource regen failed");
const day=B.advanceResourceDay(rs,pools); day.drained===12 && pools.blood.current===8 && day.damage===4 ? ok("vampiric Blood hunger drains and applies configured starvation damage") : fail("blood hunger failed");
B.feedBlood(rs,pools)===25 && pools.blood.current===33 ? ok("feeding restores configured Blood") : fail("feeding recovery failed");

function mkCtx(seed) {
  let t = (seed || 1) >>> 0;
  const random = () => { t = (t + 0x6D2B79F5) >>> 0; let x = Math.imul(t ^ (t >>> 15), t | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  return {
    effStat: (c, k) => Number((c.base_stats || {})[k]) || 0,
    initiativeOf: c => (Number((c.base_stats || {}).AGI) || 0) * 2,
    offensiveRating: (atk) => (Number((atk.base_stats || {}).STR) || 5) * 2,
    skillDamageTypes: c => c._types || [],
    factionStance: (fa, fb) => (fa === "Infernal" && fb === "Verdant") ? "hostile" : "neutral",
    random
  };
}
const mk = (species, tier, str, hp) => ({ species, tier, base_stats: { STR: str, MaxHealth: hp, MaxStamina: 40, MaxMana: 20 }, pack_size: 1, rivals: [], faction: "Neutral", species_skills: [] });

const duel = B.createDeepDuel(mkCtx(7));
const strong = mk("Apex Wyrm", 5, 40, 200), weak = mk("Moss Mite", 1, 3, 40);

const r = duel(strong, weak, {});
typeof r.winner === "string" && r.winner === strong.species ? ok(`strong species wins (${r.winner}, ${r.hpA} vs ${r.hpB} HP)`) : fail(`unexpected winner: ${JSON.stringify({ winner: r.winner, hpA: r.hpA, hpB: r.hpB })}`);
r.log.length > 0 && r.log.some(l => l.includes("--- Turn 1 ---")) ? ok(`combat log populated (${r.log.length} lines)`) : fail("log empty or malformed");
r.hpA >= 0 && r.hpB >= 0 ? ok("HP values are non-negative") : fail(`negative HP: ${r.hpA}/${r.hpB}`);

const duel2 = B.createDeepDuel(mkCtx(7));
const r2 = duel2(strong, weak, {});
r2.winner === r.winner && r2.hpA === r.hpA && r2.hpB === r.hpB ? ok("same seed reproduces the same battle") : fail("seeded battles diverged");

const rng = B.createDeepDuel(mkCtx(7))(strong, weak, { pack: true, rivalry: true, factions: true, bond: true, herd: true, crossTier: true });
rng.winner === strong.species ? ok("all modifiers on: battle completes with winner") : fail("modifier run failed");

const fast = B.createDeepDuel(mkCtx(7))(mk("Blitz", 3, 50, 60), mk("Wall", 3, 10, 400), {});
["Blitz", "Wall"].includes(fast.winner) ? ok(`stat mismatch duel resolves (${fast.winner})`) : fail("no winner in stat-mismatch duel");

const home = B.createDeepDuel(mkCtx(7));
const tundra = mk("Frost Drake", 4, 30, 150); tundra.climate = { zone: "Frozen Wastes" };
const desert = mk("Dune Stalker", 4, 30, 150); desert.climate = { zone: "Ashen Dunes" };
const rh = home(tundra, desert, { homeTurf: true, environment: "Frozen Wastes" });
rh.log.some(l => l.includes("[home turf]")) ? ok("home turf modifier appears in the log when the arena matches a zone") : fail("home turf modifier never applied");
const rAllNeutral = B.createDeepDuel(mkCtx(7))(tundra, desert, { homeTurf: true, environment: "Frozen Wastes" });
rAllNeutral.log.every(l => !l.includes("[home turf]") || l.startsWith(tundra.species)) ? ok("home turf only favors the zone-matching fighter") : fail("home turf applied to the wrong fighter");

const manaFighter = mk("Arcanist", 2, 20, 80); manaFighter.base_stats.MaxMana = 8;
const mR = B.createDeepDuel(mkCtx(7))(manaFighter, mk("Golem", 2, 20, 80), {});
mR.log.some(l => l.includes("mana fizzled")) || mR.log.some(l => l.includes("MP")) ? ok("mana economy tracked in the combat log (MP readouts)") : fail("mana not represented in the log");

const st = B.createDeepDuel(mkCtx(7))(mk("Fortress", 3, 4, 500), mk("Fortress2", 3, 4, 500), {});
st.stalemate === true && st.log.some(l => l.includes("Stalemate")) ? ok("30-turn stalemate flagged and reported") : fail(`stalemate not flagged: ${st.stalemate}`);

console.log(`\npassed: ${passed}`);
if (!failed) console.log("ALL BATTLE TESTS PASSED");
