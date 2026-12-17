/* Pure battle engine — no DOM, no app state. The app injects its stat helpers. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_BATTLE = factory();
})(typeof self !== "undefined" ? self : this, function () {
  function createDeepDuel(ctx) {
    const effStat = ctx.effStat, initiativeOf = ctx.initiativeOf, offensiveRating = ctx.offensiveRating;
    const skillDamageTypes = ctx.skillDamageTypes, factionStance = ctx.factionStance, random = ctx.random || Math.random;
    return function deepDuel(a, b, opts = {}) {
      let hpA = effStat(a, "MaxHealth") || 60, hpB = effStat(b, "MaxHealth") || 60;
      let stA = effStat(a, "MaxStamina") || 40, stB = effStat(b, "MaxStamina") || 40;
      const manaA = effStat(a, "MaxMana") || 20, manaB = effStat(b, "MaxMana") || 20;
      const log = [];
      const packBoost = c => 1 + (c.pack_size > 1 && opts.pack ? 0.08 : 0);
      const rivalBoost = (x, y) => (x.rivals || []).includes(y.species) && opts.rivalry ? 1.1 : 1;
      const facMod = opts.factions && factionStance(a.faction, b.faction) === "hostile" ? 1.1 : 1;
      const bond = opts.bond && a.pair_bond === b.species && b.pair_bond === a.species ? 1.08 : 1;
      const herd = c => opts.herd && (c.pack_size || 1) > 1 ? 0.92 : 1;
      const firstA = initiativeOf(a) >= initiativeOf(b);
      const tierGap = Math.abs((Number(a.tier) || 1) - (Number(b.tier) || 1));
      const underdog = opts.crossTier && tierGap >= 2 ? 1.15 : 1;
      const intimidate = c => (Number((c.base_stats || {}).STR) || 0) >= 15 ? 0.95 : 1;
      let offA = intimidate(b), offB = intimidate(a);
      let statusA = null, statusB = null;
      const applyStatus = (atk) => {
        const types = skillDamageTypes(atk);
        if (types.includes("Poison") && random() < 0.3) return "poison";
        if (types.includes("Fire") && random() < 0.25) return "burn";
        if (types.includes("Ice") && random() < 0.2) return "freeze";
        if (types.includes("Void") && random() < 0.2) return "curse";
        return null;
      };
      for (let turn = 1; turn <= 30 && hpA > 0 && hpB > 0; turn++) {
        const order = firstA ? [a, b] : [b, a];
        log.push(`--- Turn ${turn} ---`);
        for (const atk of order) {
          const dfn = atk === a ? b : a;
          const hpBefore = dfn === a ? hpA : hpB;
          let off = offensiveRating(atk, dfn) * packBoost(atk) * rivalBoost(atk, dfn) * facMod * bond * (atk === a ? offA : offB);
          if (atk === a) off *= underdog * (tierGap >= 2 && (Number(a.tier) || 1) < (Number(b.tier) || 1) ? 1 : 1);
          const stOk = (atk === a ? stA : stB) >= 8, manaOk = ((atk === a ? manaA : manaB)) >= 6;
          const dmg = stOk ? off * 0.22 : off * 0.08;
          if (atk === a) { stA = Math.max(0, stA - (stOk ? 8 : 0)); stA = Math.min(effStat(a, "MaxStamina") || 40, stA + 3); if (!stOk && manaOk) stA += 5; }
          else { stB = Math.max(0, stB - (stOk ? 8 : 0)); stB = Math.min(effStat(b, "MaxStamina") || 40, stB + 3); }
          let d = dmg * herd(dfn);
          if ((atk === a ? statusA : statusB) === "freeze") d *= 0.6;
          if (dfn === a) hpA -= d; else hpB -= d;
          log.push(`${atk.species} hits ${dfn.species} for ${Math.round(d)}${(atk === a ? statusA : statusB) === "freeze" ? " (frozen)" : ""}${!stOk ? " (exhausted)" : ""} — ${dfn.species} at ${Math.max(0, Math.round(hpBefore - d))} HP`);
          if (turn === 1 && random() < 0.35) { const s = applyStatus(atk); if (atk === a) statusB = s; else statusA = s; if (s) log.push(`${dfn.species} is ${s}ed!`); }
          if (hpA <= 0 || hpB <= 0) break;
        }
        if (statusA === "poison") { hpA -= (effStat(a, "MaxHealth") || 60) * 0.03; log.push(`${a.species} takes poison damage`); }
        if (statusB === "poison") { hpB -= (effStat(b, "MaxHealth") || 60) * 0.03; log.push(`${b.species} takes poison damage`); }
      }
      const winner = hpA <= 0 && hpB <= 0 ? (hpA < hpB ? b : a) : hpA <= 0 ? b : hpB <= 0 ? a : (hpA / Math.max(1, effStat(a, "MaxHealth") || 60)) > (hpB / Math.max(1, effStat(b, "MaxHealth") || 60)) ? a : b;
      return { winner: winner.species, hpA: Math.max(0, Math.round(hpA)), hpB: Math.max(0, Math.round(hpB)), log };
    };
  }
  return { createDeepDuel };
});
