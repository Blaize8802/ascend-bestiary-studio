/* Deterministic renewable resource regrowth and validated tile harvesting. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_SIM_ECOLOGY = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const DEFAULT_REGENERATION = Object.freeze({ vegetation: 0.45, herbs: 0.16 });
  function finite(value, fallback) { const number = Number(value); return Number.isFinite(number) ? number : fallback; }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function round(value) { return Number(value.toFixed(4)); }
  function climateFactor(tile) {
    const fertility = clamp(finite(tile.fertility, 0.5), 0, 1);
    const moisture = clamp(finite(tile.moisture, 0.5), 0, 1);
    return clamp(0.2 + fertility * 0.8, 0, 1) * clamp(0.25 + moisture * 0.75, 0, 1);
  }
  function advanceResourceEcology(world, options = {}) {
    if (!world || !world.map || !Array.isArray(world.map.tiles)) throw new TypeError("A world with generated terrain is required.");
    const days = finite(options.days, 1);
    if (days < 0 || days > 10000) throw new RangeError("Ecology days must be between 0 and 10000.");
    const totals = { regenerated: 0, by_type: {}, updated_nodes: 0 };
    if (days === 0) return totals;
    world.map.tiles.forEach(tile => {
      if (!tile || !Array.isArray(tile.resource_nodes)) return;
      const environment = climateFactor(tile);
      tile.resource_nodes.forEach(node => {
        if (!node || typeof node !== "object" || Array.isArray(node)) return;
        const knownRate = DEFAULT_REGENERATION[node.type];
        if (node.renewable == null && knownRate != null) {
          node.renewable = true;
          node.max_quantity = Math.max(0, finite(node.quantity, 0));
          node.regeneration_per_day = knownRate;
        }
        if (node.renewable !== true) return;
        const quantity = Math.max(0, finite(node.quantity, 0));
        const maximum = Math.max(0, finite(node.max_quantity, quantity));
        const rate = Math.max(0, finite(node.regeneration_per_day, knownRate || 0));
        const before = clamp(quantity, 0, maximum);
        const after = round(clamp(before + rate * environment * days, 0, maximum));
        node.max_quantity = maximum;
        node.quantity = after;
        const restored = round(after - before);
        if (restored <= 0) return;
        totals.regenerated = round(totals.regenerated + restored);
        totals.by_type[node.type] = round((totals.by_type[node.type] || 0) + restored);
        totals.updated_nodes++;
      });
    });
    return totals;
  }
  function consumeResourceAt(world, x, y, type, amount) {
    const quantity = Number(amount);
    if (!Number.isFinite(quantity) || quantity <= 0) throw new RangeError("Resource consumption amount must be a positive finite number.");
    const tileX = Math.floor(Number(x)), tileY = Math.floor(Number(y));
    if (!Number.isInteger(tileX) || !Number.isInteger(tileY) || !world || !world.map ||
        tileX < 0 || tileY < 0 || tileX >= world.map.width || tileY >= world.map.height ||
        !Array.isArray(world.map.tiles)) {
      return { consumed: 0, remaining: 0, type: String(type || ""), x: tileX, y: tileY };
    }
    const tile = world.map.tiles.find(item => item && item.x === tileX && item.y === tileY);
    const node = tile && Array.isArray(tile.resource_nodes) ? tile.resource_nodes.find(item => item && item.type === type) : null;
    if (!node) return { consumed: 0, remaining: 0, type: String(type || ""), x: tileX, y: tileY };
    const before = Math.max(0, finite(node.quantity, 0));
    const knownRate = DEFAULT_REGENERATION[node.type];
    if (node.renewable == null && knownRate != null) {
      node.renewable = true;
      node.max_quantity = before;
      node.regeneration_per_day = knownRate;
    }
    const consumed = round(Math.min(before, quantity));
    node.quantity = round(Math.max(0, before - consumed));
    return { consumed, remaining: node.quantity, type: String(type), x: tileX, y: tileY };
  }
  return Object.freeze({
    DEFAULT_REGENERATION: Object.assign({}, DEFAULT_REGENERATION),
    advanceResourceEcology,
    consumeResourceAt
  });
});
