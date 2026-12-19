/* Pure battle engine — no DOM, no app state. The app injects its stat helpers. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_BATTLE = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const MANA_COST = 5, MANA_REGEN = 2, STAMINA_COST = 8, STAMINA_REGEN = 3;
  const RESOURCE_KEYS = ["blood", "soul", "aura"];
  function createResourceState(species) { const stats = species && species.base_stats || {}, out = {}; RESOURCE_KEYS.forEach(k => { const key = "Max" + k[0].toUpperCase() + k.slice(1), max = Math.max(0, Number(stats[key]) || 0); out[k] = { max, current: max }; }); return out; }
  function spendResource(state, key, amount) { const p = state && state[key], cost = Math.max(0, Number(amount) || 0); if (!p || p.current < cost) return false; p.current = Math.max(0, p.current - cost); return true; }
  function regenerateResources(state, rates = {}) { RESOURCE_KEYS.forEach(k => { const p = state && state[k]; if (p) p.current = Math.min(p.max, Math.max(0, p.current + (Number(rates[k]) || 0))); }); return state; }
  function bloodCondition(current, maximum, thresholds = []) { const pct = maximum > 0 ? Math.max(0, current) / maximum * 100 : 100; const active = (thresholds || []).filter(t => pct <= Number(t.at_percent)).sort((a,b) => Number(a.at_percent)-Number(b.at_percent)); return { percent: pct, stage: active.length ? active[active.length - 1].stage : "Healthy" }; }
  function advanceResourceDay(species, state) { const rule = ((species || {}).resource_rules || {}).blood || {}, p = state && state.blood; if (!p || rule.enabled === false) return { drained: 0, damage: 0, condition: bloodCondition(p ? p.current : 0, p ? p.max : 0, rule.impairment_thresholds) }; const drained = Math.min(p.current, Math.max(0, Number(rule.passive_drain_per_day) || 0)); p.current -= drained; const condition = bloodCondition(p.current, p.max, rule.impairment_thresholds); const damage = ["Starving", "Frenzied"].includes(condition.stage) ? Math.max(0, Number(rule.starvation_damage_per_day) || 0) : 0; return { drained, damage, condition }; }
  function feedBlood(species, state, amount) { const p = state && state.blood, rule = ((species || {}).resource_rules || {}).blood || {}; if (!p) return 0; const restored = Math.min(p.max - p.current, Math.max(0, Number(amount == null ? rule.feeding_recovery : amount) || 0)); p.current += restored; return restored; }
  function createDeepDuel(ctx) {
    const effStat = ctx.effStat, initiativeOf = ctx.initiativeOf, offensiveRating = ctx.offensiveRating;
    const skillDamageTypes = ctx.skillDamageTypes, factionStance = ctx.factionStance, random = ctx.random || Math.random;
    return function deepDuel(a, b, opts = {}) {
      let hpA = effStat(a, "MaxHealth") || 60, hpB = effStat(b, "MaxHealth") || 60;
      let stA = effStat(a, "MaxStamina") || 40, stB = effStat(b, "MaxStamina") || 40;
      let manaA = effStat(a, "MaxMana") || 20, manaB = effStat(b, "MaxMana") || 20;
      const maxManaA = manaA, maxManaB = manaB;
      const resourcesA = createResourceState(a), resourcesB = createResourceState(b);
      const log = [];
      const packBoost = c => 1 + (c.pack_size > 1 && opts.pack ? 0.08 : 0);
      const rivalBoost = (x, y) => (x.rivals || []).includes(y.species) && opts.rivalry ? 1.1 : 1;
      const facMod = opts.factions && factionStance(a.faction, b.faction) === "hostile" ? 1.1 : 1;
      const bond = opts.bond && a.pair_bond === b.species && b.pair_bond === a.species ? 1.08 : 1;
      const herd = c => opts.herd && (c.pack_size || 1) > 1 ? 0.92 : 1;
      const zone = c => String((c.climate || {}).zone || "").toLowerCase();
      const homeTurfOf = atk => {
        if (!opts.homeTurf || !opts.environment) return null;
        return zone(atk) && zone(atk) === String(opts.environment).toLowerCase() ? atk : null;
      };
      const firstA = initiativeOf(a) >= initiativeOf(b);
      const tierGap = Math.abs((Number(a.tier) || 1) - (Number(b.tier) || 1));
      const underdog = opts.crossTier && tierGap >= 2 ? 1.15 : 1;
      const strOf = c => (Number((c.base_stats || {}).STR) || 0);
      const intimidate = (atk, dfn) => strOf(dfn) >= 1.25 * Math.max(1, strOf(atk)) ? 0.95 : 1;
      let offA = intimidate(a, b), offB = intimidate(b, a);
      let statusA = null, statusB = null;
      const applyStatus = (atk) => {
        const types = skillDamageTypes(atk);
        if (types.includes("Poison") && random() < 0.3) return "poison";
        if (types.includes("Fire") && random() < 0.25) return "burn";
        if (types.includes("Ice") && random() < 0.2) return "freeze";
        if (types.includes("Void") && random() < 0.2) return "curse";
        return null;
      };
      const statusDur = s => ({ poison: 3, burn: 2, freeze: 2, curse: 3 }[s] || 1);
      let stalemate = true;
      for (let turn = 1; turn <= 30 && hpA > 0 && hpB > 0; turn++) {
        const order = firstA ? [a, b] : [b, a];
        log.push(`--- Turn ${turn} ---`);
        for (const atk of order) {
          const dfn = atk === a ? b : a;
          const hpBefore = dfn === a ? hpA : hpB;
          const mods = [];
          let off = offensiveRating(atk, dfn);
          if (packBoost(atk) !== 1) { off *= packBoost(atk); mods.push("pack"); }
          if (rivalBoost(atk, dfn) !== 1) { off *= rivalBoost(atk, dfn); mods.push("rival"); }
          if (facMod !== 1) { off *= facMod; mods.push("faction"); }
          if (bond !== 1) { off *= bond; mods.push("bond"); }
          off *= (atk === a ? offA : offB);
          if ((atk === a ? offA : offB) !== 1) mods.push("intimidated");
          if (atk === a) { off *= underdog; if (underdog !== 1) mods.push("underdog"); }
          const turf = homeTurfOf(atk);
          if (turf === atk) { off *= 1.06; mods.push("home turf"); }
          const isA = atk === a;
          const stOk = (isA ? stA : stB) >= STAMINA_COST;
          const manaOk = (isA ? manaA : manaB) >= MANA_COST;
          let dmg = stOk ? off * 0.22 : off * 0.08;
          const pools = isA ? resourcesA : resourcesB, rules = atk.resource_rules || {};
          const auraCost = Number((rules.aura || {}).combat_cost) || 0, auraBoost = Number((rules.aura || {}).reinforcement_multiplier) || 1;
          if (auraCost > 0 && spendResource(pools, "aura", auraCost)) { dmg *= auraBoost; mods.push("aura reinforcement"); }
          if (!manaOk) { dmg *= 0.6; mods.push("mana fizzled"); }
          regenerateResources(pools, { soul: Number((rules.soul || {}).regen_per_turn) || 0, aura: Number((rules.aura || {}).regen_per_turn) || 0 });
          if (isA) {
            stA = Math.max(0, stA - (stOk ? STAMINA_COST : 0));
            stA = Math.min(effStat(a, "MaxStamina") || 40, stA + STAMINA_REGEN);
            if (!stOk) stA += 5;
            manaA = Math.min(maxManaA, Math.max(0, manaA - (manaOk ? MANA_COST : 0)) + MANA_REGEN);
          } else {
            stB = Math.max(0, stB - (stOk ? STAMINA_COST : 0));
            stB = Math.min(effStat(b, "MaxStamina") || 40, stB + STAMINA_REGEN);
            manaB = Math.min(maxManaB, Math.max(0, manaB - (manaOk ? MANA_COST : 0)) + MANA_REGEN);
          }
          const status = isA ? statusA : statusB;
          if (status === "freeze") { dmg *= 0.6; mods.push("frozen"); }
          if (status === "curse") { dmg *= 0.85; mods.push("cursed"); }
          if (status === "burn") { dmg *= 1.1; mods.push("burning"); }
          let d = dmg * herd(dfn);
          if (herd(dfn) !== 1) mods.push("herd");
          if (dfn === a) hpA -= d; else hpB -= d;
          log.push(`${atk.species} hits ${dfn.species} for ${Math.round(d)}${mods.length ? ` [${mods.join(", ")}]` : ""} — ${dfn.species} at ${Math.max(0, Math.round(hpBefore - d))} HP (MP ${Math.round(isA ? manaA : manaB)}/${isA ? maxManaA : maxManaB})`);
          if (turn === 1 && random() < 0.35) {
            const s = applyStatus(atk);
            if (s) {
              if (isA) statusB = { type: s, turns: statusDur(s) }; else statusA = { type: s, turns: statusDur(s) };
              log.push(`${dfn.species} is ${s}ed!`);
            }
          }
          if (hpA <= 0 || hpB <= 0) break;
        }
        if (hpA <= 0 || hpB <= 0) break;
        [["A", a, s => { statusA = s; }, () => statusA], ["B", b, s => { statusB = s; }, () => statusB]].forEach(([, c, set, get]) => {
          const st = get();
          if (!st) return;
          if (st.type === "poison") {
            const dot = (effStat(c, "MaxHealth") || 60) * 0.03;
            if (c === a) hpA -= dot; else hpB -= dot;
            log.push(`${c.species} takes ${Math.round(dot)} poison damage (${st.turns - 1} turns left)`);
          }
          const left = st.turns - 1;
          set(left > 0 ? { type: st.type, turns: left } : null);
        });
      }
      if (hpA > 0 && hpB > 0) { log.push("Stalemate — 30 turns elapsed; winner resolved by remaining HP ratio."); }
      else stalemate = false;
      const winner = hpA <= 0 && hpB <= 0 ? (hpA < hpB ? b : a) : hpA <= 0 ? b : hpB <= 0 ? a : (hpA / Math.max(1, effStat(a, "MaxHealth") || 60)) > (hpB / Math.max(1, effStat(b, "MaxHealth") || 60)) ? a : b;
      return { winner: winner.species, hpA: Math.max(0, Math.round(hpA)), hpB: Math.max(0, Math.round(hpB)), resourcesA, resourcesB, log, stalemate };
    };
  }
  return { createDeepDuel, createResourceState, spendResource, regenerateResources, bloodCondition, advanceResourceDay, feedBlood };
});
