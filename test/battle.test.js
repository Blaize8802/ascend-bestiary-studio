const B = require("../js/battle.js");
let passed = 0, failed = 0;
const ok = (m) => { passed++; console.log("ok:", m); };
const fail = (m) => { failed++; console.error("FAIL:", m); process.exitCode = 1; };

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

console.log(`\npassed: ${passed}`);
if (!failed) console.log("ALL BATTLE TESTS PASSED");
