/* Deterministic A* navigation and continuous organism movement over a tile grid. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_SIM_NAVIGATION = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SQRT2 = Math.sqrt(2);
  const NEIGHBORS = [
    [-1, -1], [0, -1], [1, -1], [-1, 0],
    [1, 0], [-1, 1], [0, 1], [1, 1]
  ];
  const TERRAIN_COST = Object.freeze({
    mud: 1.5, swamp: 1.5, marsh: 1.4, sand: 1.22,
    desert: 1.22, rock: 1.2, ash: 1.12, snow: 1.3,
    ice: 1.24, forest: 1.12, water: 1.45
  });

  function finite(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function key(x, y) { return y + ":" + x; }
  function hash(value) {
    let result = 2166136261;
    const source = String(value);
    for (let i = 0; i < source.length; i++) {
      result ^= source.charCodeAt(i);
      result = Math.imul(result, 16777619);
    }
    return (result >>> 0).toString(36);
  }
  function tileMap(world) {
    const map = new Map();
    (world && world.map && Array.isArray(world.map.tiles) ? world.map.tiles : []).forEach(tile => {
      if (tile && Number.isInteger(tile.x) && Number.isInteger(tile.y)) map.set(key(tile.x, tile.y), tile);
    });
    return map;
  }
  function getTile(world, x, y, tiles) {
    if (!world || !world.map || x < 0 || y < 0 || x >= world.map.width || y >= world.map.height) return null;
    return (tiles || tileMap(world)).get(key(x, y)) || null;
  }
  function normalizeCapabilities(organism) {
    const template = organism && organism.template_snapshot || {};
    const raw = template.movement_capabilities || template.terrain_capabilities || template.mobility;
    const explicit = Array.isArray(raw) ? raw.length > 0 : Boolean(raw && typeof raw === "object" && Object.keys(raw).length);
    const declared = Array.isArray(raw)
      ? raw.map(value => String(value).toLowerCase())
      : explicit ? Object.keys(raw).filter(name => raw[name] === true).map(name => name.toLowerCase()) : [];
    const text = [
      ...(Array.isArray(template.tags) ? template.tags : []),
      template.habitat || "",
      template.appearance || ""
    ].join(" ").toLowerCase();
    const has = aliases => declared.some(value => aliases.includes(value)) ||
      (!explicit && aliases.some(value => text.includes(value)));
    const numeric = (name, fallback) => raw && typeof raw === "object" && Number.isFinite(Number(raw[name]))
      ? Number(raw[name]) : fallback;
    const flying = has(["flight", "flying", "fly", "can_fly", "aerial"]);
    const swimming = has(["swimming", "swim", "can_swim", "aquatic", "amphibious", "waterborne", "marine"]);
    const climbing = has(["climbing", "climb", "can_climb", "mountaineering"]);
    const allowed = template.terrain_access || template.allowed_terrain || template.allowed_biomes;
    return {
      flying, swimming, climbing,
      max_step_up: flying ? Infinity : numeric("max_step_up", climbing ? 3 : 1),
      max_step_down: flying ? Infinity : numeric("max_step_down", climbing ? 3 : 2),
      allowed: Array.isArray(allowed) ? allowed.map(value => String(value).toLowerCase()) : []
    };
  }
  function blockedTile(tile) {
    if (!tile) return true;
    if (tile.blocked === true || tile.impassable === true || tile.movement_blocked === true) return true;
    if (tile.obstacle === true) return true;
    if (Array.isArray(tile.obstacles) && tile.obstacles.some(item => !item || item.blocks_movement !== false)) return true;
    if (Array.isArray(tile.structures) && tile.structures.some(item => item && item.blocks_movement === true)) return true;
    return false;
  }
  function occupiedByOther(world, x, y, organism) {
    return (world.organisms || []).some(other =>
      other && other !== organism &&
      (!organism || other.individual_id !== organism.individual_id) &&
      (!other.lifecycle || other.lifecycle.state === "alive") &&
      other.position && Math.floor(finite(other.position.x, -1)) === x &&
      Math.floor(finite(other.position.y, -1)) === y
    );
  }
  function tileAccessible(world, tile, organism, capabilities, options = {}) {
    if (!tile || blockedTile(tile)) return false;
    if (tile.water === true || String(tile.terrain || "").toLowerCase() === "water" ||
        String(tile.biome || "").toLowerCase() === "lake") {
      if (!capabilities.flying && !capabilities.swimming) return false;
    }
    if (capabilities.allowed.length &&
        !capabilities.allowed.includes(String(tile.terrain || "").toLowerCase()) &&
        !capabilities.allowed.includes(String(tile.biome || "").toLowerCase())) return false;
    if (options.avoid_organisms !== false && occupiedByOther(world, tile.x, tile.y, organism)) return false;
    return true;
  }
  function elevationAccessible(fromTile, toTile, capabilities) {
    if (!fromTile || !toTile || capabilities.flying) return true;
    const difference = finite(toTile.elevation, 0) - finite(fromTile.elevation, 0);
    return difference <= capabilities.max_step_up && -difference <= capabilities.max_step_down;
  }
  function terrainFactor(tile) {
    const terrain = String(tile && tile.terrain || "").toLowerCase();
    const biome = String(tile && tile.biome || "").toLowerCase();
    return Math.max(1, TERRAIN_COST[terrain] || TERRAIN_COST[biome] || 1);
  }
  function elevationFactor(fromTile, toTile) {
    const difference = finite(toTile && toTile.elevation, 0) - finite(fromTile && fromTile.elevation, 0);
    return difference > 0 ? 1 + difference * 0.18 : 1 + Math.abs(difference) * 0.07;
  }
  function edgeCost(fromTile, toTile, dx, dy) {
    const distance = dx && dy ? SQRT2 : 1;
    return distance * terrainFactor(toTile) * elevationFactor(fromTile, toTile);
  }
  function heuristic(x, y, goalX, goalY) {
    const dx = Math.abs(goalX - x), dy = Math.abs(goalY - y);
    return Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy);
  }
  function compareNodes(a, b) {
    return a.f - b.f || a.h - b.h || a.y - b.y || a.x - b.x;
  }
  function heapPush(heap, node) {
    heap.push(node);
    let index = heap.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (compareNodes(heap[parent], node) <= 0) break;
      heap[index] = heap[parent];
      index = parent;
    }
    heap[index] = node;
  }
  function heapPop(heap) {
    if (!heap.length) return null;
    const first = heap[0], last = heap.pop();
    if (heap.length) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1, right = left + 1;
        if (left >= heap.length) break;
        let child = left;
        if (right < heap.length && compareNodes(heap[right], heap[left]) < 0) child = right;
        if (compareNodes(last, heap[child]) <= 0) break;
        heap[index] = heap[child];
        index = child;
      }
      heap[index] = last;
    }
    return first;
  }
  function failure(reason, expanded = 0) {
    return { found: false, reason, path: [], cost: Infinity, expanded };
  }
  function findPath(world, organism, targetX, targetY, options = {}) {
    if (!world || !world.map || !Array.isArray(world.map.tiles) || !organism || !organism.position) return failure("invalid_world");
    const startX = Math.floor(finite(organism.position.x, -1));
    const startY = Math.floor(finite(organism.position.y, -1));
    const goalX = Math.floor(Number(targetX)), goalY = Math.floor(Number(targetY));
    if (!Number.isFinite(Number(targetX)) || !Number.isFinite(Number(targetY))) return failure("invalid_coordinates");
    if (startX < 0 || startY < 0 || goalX < 0 || goalY < 0 ||
        startX >= world.map.width || startY >= world.map.height ||
        goalX >= world.map.width || goalY >= world.map.height) return failure("outside_world");
    const tiles = tileMap(world);
    const start = getTile(world, startX, startY, tiles);
    const goal = getTile(world, goalX, goalY, tiles);
    if (!start || !goal) return failure("missing_tile");
    const capabilities = normalizeCapabilities(organism);
    if (blockedTile(goal) || !tileAccessible(world, goal, organism, capabilities, options)) return failure("goal_blocked");
    if (startX === goalX && startY === goalY) return { found: true, reason: null, path: [], cost: 0, expanded: 0 };
    const startKey = key(startX, startY), goalKey = key(goalX, goalY);
    const open = [];
    const gScore = new Map([[startKey, 0]]);
    const cameFrom = new Map();
    const startH = heuristic(startX, startY, goalX, goalY);
    heapPush(open, { x: startX, y: startY, key: startKey, g: 0, h: startH, f: startH });
    const maxExpansions = clamp(Math.floor(finite(options.max_expansions, world.map.width * world.map.height)), 1, 262144);
    let expanded = 0;

    while (open.length && expanded < maxExpansions) {
      const current = heapPop(open);
      if (current.g !== gScore.get(current.key)) continue;
      if (current.key === goalKey) {
        const path = [];
        let cursor = goalKey;
        while (cursor !== startKey) {
          const [y, x] = cursor.split(":").map(Number);
          const tile = getTile(world, x, y, tiles);
          path.push({ x, y, z: finite(tile && tile.elevation, 0) });
          cursor = cameFrom.get(cursor);
          if (!cursor) return failure("path_reconstruction_failed", expanded);
        }
        path.reverse();
        return { found: true, reason: null, path, cost: current.g, expanded };
      }
      expanded++;
      const currentTile = getTile(world, current.x, current.y, tiles);
      NEIGHBORS.forEach(([dx, dy]) => {
        const x = current.x + dx, y = current.y + dy;
        const tile = getTile(world, x, y, tiles);
        if (!tile || !tileAccessible(world, tile, organism, capabilities, options) ||
            !elevationAccessible(currentTile, tile, capabilities)) return;
        if (dx !== 0 && dy !== 0) {
          const sideA = getTile(world, current.x + dx, current.y, tiles);
          const sideB = getTile(world, current.x, current.y + dy, tiles);
          if (!tileAccessible(world, sideA, organism, capabilities, options) ||
              !tileAccessible(world, sideB, organism, capabilities, options) ||
              !elevationAccessible(currentTile, sideA, capabilities) ||
              !elevationAccessible(currentTile, sideB, capabilities)) return;
        }
        const nextKey = key(x, y);
        const tentative = current.g + edgeCost(currentTile, tile, dx, dy);
        if (tentative >= (gScore.has(nextKey) ? gScore.get(nextKey) : Infinity) - 1e-12) return;
        cameFrom.set(nextKey, current.key);
        gScore.set(nextKey, tentative);
        const h = heuristic(x, y, goalX, goalY);
        heapPush(open, { x, y, key: nextKey, g: tentative, h, f: tentative + h });
      });
    }
    return failure(open.length ? "expansion_limit" : "no_path", expanded);
  }
  function movementSpeed(organism) {
    const stats = organism && organism.stats || {};
    const agility = Math.max(0, finite(stats.AGI, 5));
    const dexterity = Math.max(0, finite(stats.DEX, 5));
    const endurance = Math.max(0, finite(stats.END, 5));
    const strength = Math.max(0, finite(stats.STR, 5));
    const fatigue = clamp(finite(organism && organism.needs && organism.needs.fatigue, 0), 0, 100);
    const sizeText = String(organism && organism.template_snapshot && organism.template_snapshot.size_height || "");
    const height = Number((sizeText.match(/[0-9]+(?:\.[0-9]+)?/) || [])[0]);
    const sizeFactor = Number.isFinite(height) && height > 0
      ? clamp(Math.pow(1.7 / height, 0.12), 0.82, 1.18) : 1;
    const conditionFactor = clamp(finite(organism && organism.movement_modifiers && organism.movement_modifiers.speed_multiplier, 1), 0.1, 2);
    const injuryFactor = (Array.isArray(organism && organism.injuries) ? organism.injuries : []).reduce((factor, injury) => {
      const severity = clamp(finite(injury && injury.severity, 0), 0, 1);
      const impact = clamp(finite(injury && injury.mobility_impact, 0), 0, 0.75);
      return factor * (1 - severity * impact);
    }, 1);
    const base = 0.3 + agility * 0.055 + dexterity * 0.02 + endurance * 0.012 + strength * 0.008;
    return clamp(base * sizeFactor * (1 - fatigue * 0.0045) * conditionFactor * clamp(injuryFactor, 0.35, 1), 0.05, 4);
  }
  function recordHistory(organism, entry) {
    organism.history = Array.isArray(organism.history) ? organism.history : [];
    organism.history.push(Object.assign({ tick: 0 }, entry));
  }
  function recordCommand(world, organism, commandType, args, eventType) {
    world.events = Array.isArray(world.events) ? world.events : [];
    const tick = Math.max(0, Math.floor(finite(world.tick, 0)));
    const commandId = "cmd-" + hash([world.world_id, tick, organism.individual_id, commandType, world.events.length].join("|"));
    const event = {
      event_id: commandId,
      type: eventType,
      tick,
      organism_id: organism.individual_id,
      species_key: organism.species_key,
      command: { command_id: commandId, type: commandType, args: JSON.parse(JSON.stringify(args)) }
    };
    world.events.push(event);
    recordHistory(organism, { tick, type: eventType, command_id: commandId, details: JSON.parse(JSON.stringify(args)) });
    return event;
  }
  function setMovementGoal(world, individualId, targetX, targetY, options = {}) {
    const organism = world && Array.isArray(world.organisms) && world.organisms.find(item => item && item.individual_id === individualId);
    if (!organism || !organism.lifecycle || organism.lifecycle.state !== "alive") return { ordered: false, reason: "organism_unavailable" };
    const x = Math.floor(Number(targetX)), y = Math.floor(Number(targetY));
    if (!Number.isFinite(Number(targetX)) || !Number.isFinite(Number(targetY))) return { ordered: false, reason: "invalid_coordinates" };
    const route = findPath(world, organism, x, y, options);
    if (!route.found) return { ordered: false, reason: route.reason, route };
    const args = { organism_id: individualId, target: { x, y } };
    const event = recordCommand(world, organism, "move_organism", args, "organism_movement_ordered");
    organism.navigation = {
      goal: { x, y },
      route: route.path,
      route_cost: route.cost,
      command_id: event.command.command_id,
      moving: route.path.length > 0,
      last_failure: null
    };
    return { ordered: true, reason: null, command_id: event.command.command_id, route };
  }
  function stopMovement(world, individualId) {
    const organism = world && Array.isArray(world.organisms) && world.organisms.find(item => item && item.individual_id === individualId);
    if (!organism || !organism.navigation || !organism.navigation.goal) return { stopped: false, reason: "no_active_order" };
    recordCommand(world, organism, "stop_movement", { organism_id: individualId }, "organism_movement_stopped");
    organism.navigation = Object.assign({}, organism.navigation, { goal: null, route: [], moving: false, last_failure: null });
    return { stopped: true };
  }
  function arrive(world, organism) {
    const navigation = organism.navigation;
    const event = {
      event_id: "evt-" + hash([world.world_id, world.tick, organism.individual_id, "arrived", world.events.length].join("|")),
      type: "organism_arrived",
      tick: Math.max(0, Math.floor(finite(world.tick, 0))),
      organism_id: organism.individual_id,
      species_key: organism.species_key,
      position: { x: organism.position.x, y: organism.position.y, z: organism.position.z },
      command_id: navigation.command_id
    };
    world.events.push(event);
    recordHistory(organism, { tick: event.tick, type: event.type, command_id: navigation.command_id, position: event.position });
    organism.navigation = Object.assign({}, navigation, { goal: null, route: [], moving: false, last_failure: null, arrived_at_tick: event.tick });
  }
  function advanceOrganismMovement(world, organism, options = {}) {
    const navigation = organism && organism.navigation;
    if (!navigation || !navigation.goal || !organism.lifecycle || organism.lifecycle.state !== "alive") {
      return { moved: false, arrived: false, blocked: false, distance: 0, stamina_spent: 0, reason: "no_active_order" };
    }
    const elapsedHours = finite(options.elapsed_hours, 1);
    if (elapsedHours < 0 || elapsedHours > 24) throw new RangeError("elapsed_hours must be between 0 and 24.");
    if (elapsedHours === 0) return { moved: false, arrived: false, blocked: false, distance: 0, stamina_spent: 0, reason: "no_time_elapsed" };
    const goal = navigation.goal;
    const route = findPath(world, organism, goal.x, goal.y, options);
    if (!route.found) {
      navigation.last_failure = { reason: route.reason, tick: world.tick, expanded: route.expanded };
      navigation.route = [];
      return { moved: false, arrived: false, blocked: true, distance: 0, stamina_spent: 0, reason: route.reason };
    }
    navigation.route = route.path;
    navigation.route_cost = route.cost;
    navigation.last_failure = null;
    if (!route.path.length) {
      arrive(world, organism);
      return { moved: false, arrived: true, blocked: false, distance: 0, stamina_spent: 0, reason: null };
    }

    let budget = movementSpeed(organism) * elapsedHours;
    const stamina = organism.resources && organism.resources.stamina;
    const staminaRate = Math.max(0, finite(options.stamina_per_tile, 0.35));
    let distanceMoved = 0, staminaSpent = 0, reason = "in_progress";
    const tiles = tileMap(world);
    for (const step of route.path) {
      const fromX = Math.floor(organism.position.x), fromY = Math.floor(organism.position.y);
      const fromTile = getTile(world, fromX, fromY, tiles);
      const toTile = getTile(world, step.x, step.y, tiles);
      if (!fromTile || !toTile) { reason = "missing_tile"; break; }
      const targetX = step.x + 0.5, targetY = step.y + 0.5;
      const dx = targetX - organism.position.x, dy = targetY - organism.position.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= 1e-8) continue;
      const multiplier = terrainFactor(toTile) * elevationFactor(fromTile, toTile);
      const segmentCost = distance * multiplier;
      if (budget <= 1e-8) break;
      let fraction = Math.min(1, budget / segmentCost);
      if (stamina && staminaRate > 0) {
        const available = Math.max(0, finite(stamina.current, 0));
        const required = distance * staminaRate * multiplier;
        if (required > available) fraction = Math.min(fraction, available / required);
      }
      if (fraction <= 1e-8) { reason = "insufficient_stamina"; break; }
      const traveled = distance * fraction;
      const spent = stamina ? traveled * staminaRate * multiplier : 0;
      organism.position.x = Number((organism.position.x + dx * fraction).toFixed(6));
      organism.position.y = Number((organism.position.y + dy * fraction).toFixed(6));
      const directionLength = Math.hypot(dx, dy) || 1;
      organism.facing = { x: Number((dx / directionLength).toFixed(6)), y: Number((dy / directionLength).toFixed(6)) };
      organism.position.z = Number((finite(organism.position.z, finite(fromTile.elevation, 0)) +
        (finite(toTile.elevation, 0) - finite(organism.position.z, finite(fromTile.elevation, 0))) * fraction).toFixed(6));
      if (stamina) stamina.current = Number(clamp(finite(stamina.current, 0) - spent, 0, finite(stamina.max, 0)).toFixed(4));
      distanceMoved += traveled;
      staminaSpent += spent;
      budget = Math.max(0, budget - segmentCost * fraction);
      if (fraction < 1 - 1e-8) {
        reason = stamina && stamina.current <= 1e-8 && staminaRate > 0 ? "insufficient_stamina" : "in_progress";
        break;
      }
    }
    const reached = Math.floor(organism.position.x) === goal.x && Math.floor(organism.position.y) === goal.y;
    if (reached) {
      arrive(world, organism);
      return { moved: distanceMoved > 0, arrived: true, blocked: false, distance: Number(distanceMoved.toFixed(6)), stamina_spent: Number(staminaSpent.toFixed(4)), reason: null };
    }
    if (reason === "insufficient_stamina") navigation.last_failure = { reason, tick: world.tick };
    return {
      moved: distanceMoved > 0, arrived: false, blocked: reason !== "in_progress",
      distance: Number(distanceMoved.toFixed(6)), stamina_spent: Number(staminaSpent.toFixed(4)), reason
    };
  }
  function advanceWorldMovement(world, options = {}) {
    if (!world || !Array.isArray(world.organisms) || !Array.isArray(world.events)) throw new TypeError("A valid simulation world is required.");
    const totals = { moved_organisms: 0, arrived: 0, blocked: 0, distance: 0, stamina_spent: 0 };
    world.organisms.forEach(organism => {
      if (!organism || !organism.navigation || !organism.navigation.goal || !organism.lifecycle || organism.lifecycle.state !== "alive") return;
      const result = advanceOrganismMovement(world, organism, options);
      if (result.moved) totals.moved_organisms++;
      if (result.arrived) totals.arrived++;
      if (result.blocked) totals.blocked++;
      totals.distance = Number((totals.distance + result.distance).toFixed(6));
      totals.stamina_spent = Number((totals.stamina_spent + result.stamina_spent).toFixed(4));
    });
    return totals;
  }

  return Object.freeze({
    findPath, movementSpeed, setMovementGoal, stopMovement,
    advanceOrganismMovement, advanceWorldMovement,
    normalizeCapabilities, tileAccessible
  });
});
