// src/sim/logistics.js — Physical supply chain, 12 ammo types, conveyors, pipes, drones, and waste physics.
import {
  AMMO_TYPES,
  BUILDINGS,
  FOUNDATIONS,
  GRID_SIZE,
  RESOURCE_ORDER,
  RESOURCES,
  WEATHER_TYPES
} from '../config/data.js';
import { addTelemetry, getSectorLabel, getTile, inBounds, tileIndex } from './world.js';
import { getPowerSectorId, triggerPowerSpike } from './power.js';
import { isUnlocked } from './unlocks.js';

const DIR_VECTORS = [
  { dx: 1, dy: 0 },  // 0: East
  { dx: 0, dy: 1 },  // 1: South
  { dx: -1, dy: 0 }, // 2: West
  { dx: 0, dy: -1 }  // 3: North
];

const NEIGHBORS_4 = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 }
];

const EVENT_CAP = 200;
const AMMO_BY_ID = Object.fromEntries(AMMO_TYPES.map((a) => [a.id, a]));
const PERMEABLE_SURFACES = new Set(['soil', 'mud', 'gravel', 'crater']);
const FUEL_ITEMS = new Set(['diesel_fuel', 'coal', 'fuel']);

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function getStructureById(state, id) {
  return state.structures.find((s) => s.id === id) || null;
}

function getStructureAt(state, x, y, z = 0) {
  const tile = getTile(state.world, x, y, z);
  if (!tile || !tile.structureId) return null;
  return getStructureById(state, tile.structureId);
}

// Structured ring buffer event emitter + telemetry mirror
export function emitEvent(state, type, message, severity = 'info', sector = 'LOG', data = {}) {
  if (!Array.isArray(state.events)) {
    state.events = [];
  }
  const ev = {
    id: state.meta.nextEntityId++,
    tick: state.meta.tick,
    simTime: Number(state.meta.simTime.toFixed(2)),
    type,
    severity,
    sector,
    message,
    data
  };
  state.events.push(ev);
  if (state.events.length > EVENT_CAP) {
    state.events.splice(0, state.events.length - EVENT_CAP);
  }
  addTelemetry(state, message, severity, sector);
  return ev;
}

// Accurate tracking for all 9 currencies / metrics
export function adjustResource(state, resourceId, delta) {
  if (!RESOURCES[resourceId]) return 0;
  const current = Number(state.resources[resourceId] ?? 0);
  let next = current + delta;
  if (resourceId === 'credits') {
    // Credits may go negative to represent debt/overdraft
    next = Number(next.toFixed(2));
  } else if (resourceId === 'batteryKwh') {
    const cap = state.power?.batteryMaxKwh ?? 200;
    next = clamp(next, 0, cap);
  } else {
    next = Math.max(0, next);
  }
  state.resources[resourceId] = next;
  return next;
}

export function hasResources(state, costMap) {
  if (!costMap) return true;
  for (const [resId, amt] of Object.entries(costMap)) {
    if (!RESOURCES[resId] || !amt) continue;
    if ((state.resources[resId] ?? 0) < amt) return false;
  }
  return true;
}

export function spendResources(state, costMap) {
  if (!costMap) return true;
  if (!hasResources(state, costMap)) return false;
  for (const [resId, amt] of Object.entries(costMap)) {
    if (!RESOURCES[resId] || !amt) continue;
    adjustResource(state, resId, -amt);
  }
  return true;
}

function ensureTileWasteFields(tile) {
  if (typeof tile.coolantPuddle !== 'number') tile.coolantPuddle = 0;
  if (typeof tile.corpseDecaySec !== 'number') tile.corpseDecaySec = 0;
}

function ensureStructureMeta(s) {
  if (!s.meta || typeof s.meta !== 'object') s.meta = {};
  if (typeof s.meta.inputBuffer !== 'number') s.meta.inputBuffer = 0;
  if (typeof s.meta.outputBuffer !== 'number') s.meta.outputBuffer = 0;
  if (typeof s.meta.workProgress !== 'number') s.meta.workProgress = 0;
  if (typeof s.meta.fuelCount !== 'number') s.meta.fuelCount = 0;
  if (typeof s.meta.fuelType !== 'string') s.meta.fuelType = 'diesel_fuel';
  if (typeof s.meta.leaking !== 'boolean') s.meta.leaking = false;
  if (typeof s.meta.biosRebootTimer !== 'number') s.meta.biosRebootTimer = 0;
  if (typeof s.meta.dust !== 'number') s.meta.dust = 0;
  if (typeof s.meta.bladesSheared !== 'boolean') s.meta.bladesSheared = false;
  if (typeof s.meta.braked !== 'boolean') s.meta.braked = false;
  if (s.type === 'ammo_press' && !s.meta.recipe) s.meta.recipe = 'fmj';
  if (s.type === 'extractor' && !s.meta.outputItem) s.meta.outputItem = 'iron_ore';
  if (s.type === 'basic_turret' && typeof s.meta.testFireTimer !== 'number') s.meta.testFireTimer = 2.8;
  if (typeof s.hopperCount !== 'number') s.hopperCount = 0;
  if (typeof s.hopperMax !== 'number') s.hopperMax = s.type === 'basic_turret' ? 80 : 60;
}

export function initLogistics(state) {
  if (!Array.isArray(state.events)) state.events = [];
  if (!state.logistics || typeof state.logistics !== 'object') {
    state.logistics = {
      beltItems: [],
      drones: [],
      pipePressures: {},
      throughputPerMin: { iron: 0, copper: 0, ammo: 0 }
    };
  }
  if (!Array.isArray(state.logistics.beltItems)) state.logistics.beltItems = [];
  if (!Array.isArray(state.logistics.drones)) state.logistics.drones = [];
  if (!state.logistics.pipePressures || typeof state.logistics.pipePressures !== 'object') {
    state.logistics.pipePressures = {};
  }
  if (!state.logistics.throughputPerMin) {
    state.logistics.throughputPerMin = { iron: 0, copper: 0, ammo: 0 };
  }
  if (!state.logistics.stats) {
    state.logistics.stats = {
      oreExtracted: 0,
      ingotsSmelted: 0,
      ammoCrafted: 0,
      ammoConsumed: 0,
      droneDeliveries: 0,
      droneCollisions: 0,
      coolantLeakedL: 0,
      casingsEjected: 0,
      corpseMiasmaTicks: 0,
      windowStartSimTime: state.meta.simTime || 0,
      windowOre: 0,
      windowIngots: 0,
      windowAmmo: 0
    };
  }

  for (const id of RESOURCE_ORDER) {
    if (typeof state.resources[id] !== 'number' || Number.isNaN(state.resources[id])) {
      state.resources[id] = 0;
    }
  }

  for (const layer of state.world.layers) {
    for (const tile of layer) {
      ensureTileWasteFields(tile);
    }
  }

  for (const s of state.structures) {
    ensureStructureMeta(s);
    if (s.type === 'diesel_gen' && state.meta.presetId === 'starter_site' && s.meta.fuelCount === 0 && !s.meta.fuelSeeded) {
      s.meta.fuelCount = 60;
      s.meta.fuelType = 'diesel_fuel';
      s.meta.fuelSeeded = true;
    }
    if (s.type === 'extractor' && state.meta.presetId === 'starter_site' && !s.meta.outputSeeded) {
      s.meta.outputBuffer = 2;
      s.meta.outputSeeded = true;
    }
    if (s.type === 'smelter' && state.meta.presetId === 'starter_site' && !s.meta.inputSeeded) {
      s.meta.inputBuffer = 2;
      s.meta.inputSeeded = true;
    }
    if (s.type === 'ammo_press' && state.meta.presetId === 'starter_site' && !s.meta.inputSeeded) {
      s.meta.inputBuffer = 2;
      s.meta.inputSeeded = true;
    }
  }

  // Seed initial physical items on the starter conveyor chain so movement is visible immediately
  if (state.meta.presetId === 'starter_site' && state.logistics.beltItems.length === 0 && state.meta.tick === 0) {
    const b1 = getStructureAt(state, 13, 12, 0);
    const b2 = getStructureAt(state, 15, 12, 0);
    const b3 = getStructureAt(state, 16, 11, 0);
    if (b1 && b1.type === 'conveyor') {
      state.logistics.beltItems.push({ id: `itm_${state.meta.nextEntityId++}`, itemType: 'iron_ore', x: 13, y: 12, z: 0, progress: 0.35, dir: b1.rotation });
    }
    if (b2 && b2.type === 'conveyor') {
      state.logistics.beltItems.push({ id: `itm_${state.meta.nextEntityId++}`, itemType: 'iron_ingot', x: 15, y: 12, z: 0, progress: 0.25, dir: b2.rotation });
    }
    if (b3 && b3.type === 'conveyor') {
      state.logistics.beltItems.push({ id: `itm_${state.meta.nextEntityId++}`, itemType: 'fmj', x: 16, y: 11, z: 0, progress: 0.2, dir: b3.rotation });
    }
  }
}

export function setAmmoPressRecipe(state, structureId, ammoId) {
  if (ammoId !== 'fmj' && !isUnlocked(state, 'allAmmoTypes')) {
    return { ok: false, reason: 'Non-FMJ ammo types unlock at Tier 3 (Wave 6)' };
  }
  const ammo = AMMO_BY_ID[ammoId];
  if (!ammo) return { ok: false, reason: `Unknown ammo type: ${ammoId}` };
  const s = getStructureById(state, structureId);
  if (!s || s.type !== 'ammo_press') return { ok: false, reason: 'Structure is not an Ammo Press' };
  ensureStructureMeta(s);
  s.meta.recipe = ammo.id;
  s.meta.workProgress = 0;
  emitEvent(state, 'recipe_changed', `${s.label} recipe switched to ${ammo.label}.`, 'info', s.sector, { structureId, ammoId });
  return { ok: true, ammo };
}

const BUILDING_GATES = {
  pipe: { flag: 'coolantPipes', tier: 1 },
  sump_pump: { flag: 'coolantPipes', tier: 1 },
  solar_array: { flag: 'solarWind', tier: 2 },
  wind_turbine: { flag: 'solarWind', tier: 2 },
  drone_pad: { flag: 'dronesZPlus2', tier: 2 },
  bridge_span: { flag: 'zPlus1', tier: 3 },
  nuclear_reactor: { flag: 'nuclearReactor', tier: 5 }
};

export function placeStructure(state, type, x, y, z = 0, opts = {}) {
  const def = BUILDINGS[type];
  if (!def) return { ok: false, reason: `Unknown building type: ${type}` };
  const bGate = BUILDING_GATES[type];
  if (!opts.free && bGate && !isUnlocked(state, bGate.flag)) {
    return { ok: false, reason: `${def.label} unlocks at Tier ${bGate.tier}` };
  }
  if (!inBounds(x, y, z)) return { ok: false, reason: `Tile (${x},${y},Z${z}) out of bounds` };

  const tile = getTile(state.world, x, y, z);
  if (!tile) return { ok: false, reason: 'Tile missing' };
  if (tile.structureId) return { ok: false, reason: `Tile (${x},${y},Z${z}) already occupied` };
  if (z === 0 && tile.surface === 'water' && type !== 'pipe' && type !== 'power_line' && type !== 'bridge_span') {
    return { ok: false, reason: 'Cannot build directly on open water' };
  }
  if (z === 1 && tile.surface === 'air' && type !== 'bridge_span') {
    return { ok: false, reason: 'No elevated platform on Z+1' };
  }
  if (!opts.free && !spendResources(state, def.cost)) {
    return { ok: false, reason: `Insufficient resources for ${def.label}` };
  }

  const sector = getSectorLabel(x, y);
  const powerSector = getPowerSectorId(x, y);
  const id = `str_${state.meta.nextEntityId++}`;
  const rotation = ((opts.rotation ?? state.meta.buildRotation ?? 0) % 4 + 4) % 4;
  const phase = opts.powerPhase !== undefined
    ? opts.powerPhase
    : (def.powerDrawKw > 0 || def.powerOutputKw > 0 || type === 'power_line') ? 'A' : null;

  const s = {
    id,
    type,
    label: opts.label || `${def.label} #${state.meta.nextEntityId - 1}`,
    x,
    y,
    z,
    rotation,
    hp: def.maxHp,
    maxHp: def.maxHp,
    active: opts.active ?? true,
    powerPhase: phase,
    powerDrawKw: def.powerDrawKw,
    powerOutputKw: def.powerOutputKw,
    voltage: 1.0,
    tempC: state.world.time.ambientTempC,
    noiseDb: def.noiseDb,
    latencyMs: 12,
    loadTons: def.loadTons,
    foundationType: opts.foundationType || null,
    cureProgress: 1,
    operatorId: null,
    hopperAmmo: opts.hopperAmmo || null,
    hopperCount: opts.hopperCount || 0,
    hopperMax: type === 'basic_turret' ? 80 : 60,
    cooldown: 0,
    barrelAngleRad: Math.PI,
    firingAnim: 0,
    sector,
    powerSectorId: powerSector,
    meta: {}
  };
  ensureStructureMeta(s);
  if (type === 'ammo_press' && opts.recipe && AMMO_BY_ID[opts.recipe]) {
    s.meta.recipe = opts.recipe;
  }
  if (type === 'diesel_gen' && typeof opts.fuelCount === 'number') {
    s.meta.fuelCount = opts.fuelCount;
  }
  if (type === 'nuclear_reactor' && state.power?.reactor) {
    state.power.reactor.built = true;
    state.power.reactor.x = x;
    state.power.reactor.y = y;
    state.power.reactor.scrammed = false;
    state.power.reactor.meltdownTimer = 0;
  }
  if (opts.foundationType && FOUNDATIONS.some((f) => f.id === opts.foundationType)) {
    tile.foundation = opts.foundationType;
    tile.cureProgress = opts.foundationType === 'wet_concrete' ? 0 : 1;
    s.cureProgress = tile.cureProgress;
  }

  state.structures.push(s);
  tile.structureId = id;
  if (!def.walkable) {
    tile.walkable = false;
    tile.moveCost = 99;
  }
  if (type === 'power_line' || def.powerOutputKw > 0) {
    tile.hasPowerLine = true;
    tile.powerPhase = phase;
  }
  if (type === 'pipe') tile.hasPipe = true;
  if (type === 'fiber_cable' || type === 'wireless_relay') tile.hasFiber = true;

  if (type === 'bridge_span' && z === 1) {
    tile.surface = 'bridge_span';
    tile.walkable = true;
    tile.moveCost = 0.85;
    tile.maxLoadTons = 45;
  }

  state.world.flowField.dirty = true;
  emitEvent(state, 'structure_placed', `Placed ${s.label} at (${x},${y},Z${z})${phase ? ` [Φ${phase}]` : ''}.`, 'info', sector, { structureId: id, type, x, y, z });
  return { ok: true, structure: s };
}

export function rotateStructure(state, structureId, rotation) {
  const s = getStructureById(state, structureId);
  if (!s) return { ok: false, reason: 'Structure not found' };
  const nextRot = rotation === undefined ? (s.rotation + 1) % 4 : (((rotation % 4) + 4) % 4);
  s.rotation = nextRot;
  for (const item of state.logistics.beltItems) {
    if (item.x === s.x && item.y === s.y && item.z === s.z) {
      item.dir = nextRot;
    }
  }
  emitEvent(state, 'structure_rotated', `Rotated ${s.label} to dir ${nextRot}.`, 'info', s.sector, { structureId, rotation: nextRot });
  return { ok: true, rotation: nextRot };
}

export function removeStructure(state, structureId) {
  const idx = state.structures.findIndex((s) => s.id === structureId);
  if (idx === -1) return { ok: false, reason: 'Structure not found' };
  const s = state.structures[idx];
  state.structures.splice(idx, 1);

  const tile = getTile(state.world, s.x, s.y, s.z);
  if (tile && tile.structureId === structureId) {
    tile.structureId = null;
    if (s.type === 'pipe') tile.hasPipe = false;
    if (s.type === 'power_line') tile.hasPowerLine = false;
    if (s.type === 'fiber_cable') tile.hasFiber = false;
    tile.walkable = tile.surface !== 'water' && tile.surface !== 'bedrock' && tile.surface !== 'air';
    tile.moveCost = tile.walkable ? 1.0 : 99;
  }

  state.logistics.beltItems = state.logistics.beltItems.filter(
    (it) => !(it.x === s.x && it.y === s.y && it.z === s.z)
  );

  if (s.type === 'nuclear_reactor' && state.power?.reactor) {
    state.power.reactor.built = state.structures.some((st) => st.type === 'nuclear_reactor');
  }

  state.world.flowField.dirty = true;
  emitEvent(state, 'structure_removed', `Removed ${s.label} at (${s.x},${s.y},Z${s.z}).`, 'info', s.sector, { structureId, type: s.type });
  return { ok: true };
}

// Consumer / hopper interfaces for Phase 3+
export function enqueueItem(state, structureId, itemType, amount = 1) {
  const s = getStructureById(state, structureId);
  if (!s || amount <= 0) return false;
  ensureStructureMeta(s);

  if (AMMO_BY_ID[itemType]) {
    if (s.hopperAmmo && s.hopperAmmo !== itemType && s.hopperCount > 0) {
      // Mismatched ammo stored in meta queue so Phase 3 can detect wrong-ammo jams
      s.meta.mismatchedAmmo = itemType;
      s.meta.mismatchedCount = (s.meta.mismatchedCount || 0) + amount;
      emitEvent(state, 'ammo_mismatch_queued', `${s.label} received mismatched ${itemType.toUpperCase()} while holding ${s.hopperAmmo.toUpperCase()}!`, 'warn', s.sector, { structureId, itemType });
      return true;
    }
    const space = Math.max(0, (s.hopperMax || 80) - s.hopperCount);
    const added = Math.min(space, amount);
    if (added <= 0) return false;
    s.hopperAmmo = itemType;
    s.hopperCount += added;
    return true;
  }

  if (FUEL_ITEMS.has(itemType) && s.type === 'diesel_gen') {
    s.meta.fuelCount += amount;
    s.meta.fuelType = itemType;
    return true;
  }

  if (itemType === 'iron_ore' || itemType === 'copper_ore') {
    s.meta.inputBuffer += amount;
    if (s.type === 'smelter') s.meta.inputItem = itemType;
    return true;
  }

  if (itemType === 'iron_ingot' || itemType === 'copper_ingot') {
    if (s.type === 'ammo_press') {
      s.meta.inputBuffer += amount;
    } else if (s.type === 'hq_bunker') {
      adjustResource(state, itemType === 'copper_ingot' ? 'refinedCopper' : 'scrapIron', amount);
    } else {
      s.meta.inputBuffer += amount;
    }
    return true;
  }

  if (RESOURCES[itemType]) {
    adjustResource(state, itemType, amount);
    return true;
  }

  s.meta.inputBuffer += amount;
  return true;
}

export function pullHopperAmmo(state, structureId, count = 1) {
  const s = getStructureById(state, structureId);
  if (!s || !s.hopperAmmo || s.hopperCount <= 0 || count <= 0) {
    return { ok: false, ammoType: s?.hopperAmmo || null, taken: 0, remaining: s?.hopperCount || 0 };
  }
  const taken = Math.min(s.hopperCount, count);
  s.hopperCount -= taken;
  if (state.logistics?.stats) {
    state.logistics.stats.ammoConsumed += taken;
  }
  return { ok: true, ammoType: s.hopperAmmo, taken, remaining: s.hopperCount };
}

// Physical waste helpers on tiles
export function pushShellCasings(state, x, y, count = 1) {
  const tile = getTile(state.world, x, y, 0);
  if (!tile || count <= 0) return false;
  ensureTileWasteFields(tile);
  const prev = tile.casings;
  tile.casings = Math.min(60, tile.casings + count);
  if (state.logistics?.stats) state.logistics.stats.casingsEjected += count;
  if (prev < 12 && tile.casings >= 12) {
    emitEvent(state, 'casing_pileup', `Brass casing pileup at (${x},${y}) slowing turret traverse.`, 'warn', tile.sector, { x, y, casings: tile.casings });
  }
  return true;
}

// Multiplier in [0.45, 1.0] reflecting brass casing drag on turret rotation
export function getCasingRotationPenalty(state, x, y) {
  let total = 0;
  const center = getTile(state.world, x, y, 0);
  if (center) total += center.casings;
  for (const nb of NEIGHBORS_4) {
    const t = getTile(state.world, x + nb.dx, y + nb.dy, 0);
    if (t) total += t.casings * 0.5;
  }
  return clamp(1.0 - total * 0.015, 0.45, 1.0);
}

export function pushCorpsePile(state, x, y, count = 1) {
  const tile = getTile(state.world, x, y, 0);
  if (!tile || count <= 0) return false;
  ensureTileWasteFields(tile);
  tile.corpses = Math.min(20, tile.corpses + count);
  if (tile.corpseDecaySec <= 0) tile.corpseDecaySec = 40;
  if (isUnlocked(state, 'chemistryReactions')) {
    emitEvent(state, 'corpse_dropped', `Corpse/scrap pile left at (${x},${y}) — decay timer active.`, 'warn', tile.sector, { x, y, corpses: tile.corpses });
  }
  return true;
}

export function pushCoolantLeak(state, x, y, z = 0, amount = 0.25) {
  if (!isUnlocked(state, 'coolantPipes')) return false;
  const tile = getTile(state.world, x, y, z);
  if (!tile || amount <= 0) return false;
  ensureTileWasteFields(tile);
  tile.coolantPuddle = clamp(tile.coolantPuddle + amount, 0, 1);
  tile.moisture = clamp(tile.moisture + amount * 0.6, 0, 1);
  if (state.logistics?.stats) state.logistics.stats.coolantLeakedL += amount * 8;
  adjustResource(state, 'coolantL', -amount * 4);
  if (tile.coolantPuddle >= 0.4) {
    emitEvent(state, 'coolant_leak', `Slippery coolant puddle at (${x},${y},Z${z}) (${Math.round(tile.coolantPuddle * 100)}%).`, 'warn', tile.sector, { x, y, z, puddle: tile.coolantPuddle });
  }
  return true;
}

export function cleanTileWaste(state, x, y, z = 0, capacity = 5) {
  const tile = getTile(state.world, x, y, z);
  if (!tile || capacity <= 0) return 0;
  ensureTileWasteFields(tile);
  let remaining = capacity;
  let cleaned = 0;
  if (tile.casings > 0 && remaining > 0) {
    const c = Math.min(tile.casings, remaining);
    tile.casings -= c;
    remaining -= c;
    cleaned += c;
  }
  if (tile.coolantPuddle > 0 && remaining > 0) {
    const p = Math.min(tile.coolantPuddle, remaining * 0.25);
    tile.coolantPuddle = Math.max(0, tile.coolantPuddle - p);
    remaining -= p * 4;
    cleaned += p * 4;
  }
  if (tile.corpses > 0 && remaining > 0) {
    const cr = Math.min(tile.corpses, Math.ceil(remaining * 0.5));
    tile.corpses -= cr;
    if (tile.corpses === 0) tile.corpseDecaySec = 0;
    remaining -= cr * 2;
    cleaned += cr;
  }
  if (tile.debris > 0 && remaining > 0) {
    const d = Math.min(tile.debris, remaining);
    tile.debris -= d;
    cleaned += d;
  }
  return cleaned;
}

// Autonomous Delivery Drones (Z=+2 flight)
export function spawnDeliveryDrone(state, padId, targetId, payload = { itemType: 'fmj', amount: 12 }) {
  if (!isUnlocked(state, 'dronesZPlus2')) return null;
  const pad = padId ? getStructureById(state, padId) : state.structures.find((s) => s.type === 'drone_pad');
  const startX = pad ? pad.x : state.hq.x;
  const startY = pad ? pad.y : state.hq.y;
  const target = targetId ? getStructureById(state, targetId) : state.structures.find((s) => s.type === 'basic_turret') || state.structures[0];
  if (!target) return null;

  const drone = {
    id: `drn_${state.meta.nextEntityId++}`,
    x: startX,
    y: startY,
    z: 2,
    padId: pad ? pad.id : null,
    homeX: startX,
    homeY: startY,
    targetId: target.id,
    targetX: target.x,
    targetY: target.y,
    payload: { itemType: payload.itemType, amount: payload.amount },
    battery: 100,
    state: 'delivering', // 'delivering' | 'returning' | 'charging' | 'disabled'
    speed: 2.35,
    hp: 100,
    rotorPhase: 0
  };
  state.logistics.drones.push(drone);
  emitEvent(state, 'drone_launched', `Drone ${drone.id} launched -> ${target.label} (${payload.amount}x ${payload.itemType}).`, 'info', getSectorLabel(startX, startY), { droneId: drone.id, targetId: target.id });
  return drone;
}

function tryOutputToAdjacent(state, s, itemType) {
  const order = [s.rotation % 4, (s.rotation + 1) % 4, (s.rotation + 3) % 4, (s.rotation + 2) % 4];
  for (const r of order) {
    const d = DIR_VECTORS[r];
    const nx = s.x + d.dx;
    const ny = s.y + d.dy;
    if (!inBounds(nx, ny, s.z)) continue;
    const target = getStructureAt(state, nx, ny, s.z);
    if (!target) continue;
    if (target.type === 'conveyor') {
      const occupied = state.logistics.beltItems.some(
        (it) => it.x === nx && it.y === ny && it.z === s.z && it.progress < 0.45
      );
      if (!occupied) {
        state.logistics.beltItems.push({
          id: `itm_${state.meta.nextEntityId++}`,
          itemType,
          x: nx,
          y: ny,
          z: s.z,
          progress: 0.02,
          dir: target.rotation
        });
        return true;
      }
    } else if (
      (itemType === 'iron_ore' || itemType === 'copper_ore') && target.type === 'smelter' ||
      (itemType === 'iron_ingot' || itemType === 'copper_ingot') && (target.type === 'ammo_press' || target.type === 'hq_bunker') ||
      AMMO_BY_ID[itemType] && (target.type === 'basic_turret' || target.type === 'hq_bunker') ||
      FUEL_ITEMS.has(itemType) && target.type === 'diesel_gen'
    ) {
      return enqueueItem(state, target.id, itemType, 1);
    }
  }
  return false;
}

function canCraftAmmo(state, ammo) {
  return hasResources(state, ammo.craftCost);
}

function consumeAmmoCraftCost(state, ammo) {
  return spendResources(state, ammo.craftCost);
}

function stepMachines(state, dt) {
  const stats = state.logistics.stats;
  for (const s of state.structures) {
    ensureStructureMeta(s);
    const powered = s.active && s.voltage >= 0.65 && s.meta.biosRebootTimer <= 0;
    if (!powered) continue;

    const voltageFactor = clamp((s.voltage - 0.5) * 2, 0.25, 1.0);
    if (s.type === 'extractor') {
      s.meta.workProgress += dt * 0.42 * voltageFactor;
      if (s.meta.workProgress >= 1) {
        s.meta.workProgress -= 1;
        if (s.meta.outputBuffer < 8) {
          s.meta.outputBuffer += 1;
          stats.oreExtracted += 1;
          stats.windowOre += 1;
          adjustResource(state, s.meta.outputItem === 'copper_ore' ? 'refinedCopper' : 'scrapIron', 0.25);
        }
      }
      if (s.meta.outputBuffer > 0 && tryOutputToAdjacent(state, s, s.meta.outputItem)) {
        s.meta.outputBuffer -= 1;
      }
    } else if (s.type === 'smelter') {
      if (s.meta.inputBuffer > 0 && s.meta.outputBuffer < 8) {
        s.meta.workProgress += dt * 0.36 * voltageFactor;
        if (s.meta.workProgress >= 1) {
          s.meta.workProgress -= 1;
          s.meta.inputBuffer -= 1;
          s.meta.outputBuffer += 1;
          stats.ingotsSmelted += 1;
          stats.windowIngots += 1;
          if (state.power) state.power.carbonEmissions += 0.35;
        }
      }
      const ingot = s.meta.inputItem === 'copper_ore' ? 'copper_ingot' : 'iron_ingot';
      if (s.meta.outputBuffer > 0 && tryOutputToAdjacent(state, s, ingot)) {
        s.meta.outputBuffer -= 1;
      }
    } else if (s.type === 'ammo_press') {
      const ammo = AMMO_BY_ID[s.meta.recipe] || AMMO_TYPES[0];
      if (s.meta.inputBuffer > 0 && s.meta.outputBuffer < 12 && canCraftAmmo(state, ammo)) {
        s.meta.workProgress += dt * 0.34 * voltageFactor;
        if (s.meta.workProgress >= 1) {
          s.meta.workProgress -= 1;
          s.meta.inputBuffer -= 1;
          consumeAmmoCraftCost(state, ammo);
          s.meta.outputBuffer += 1;
          stats.ammoCrafted += 1;
          stats.windowAmmo += 1;
        }
      }
      if (s.meta.outputBuffer > 0 && tryOutputToAdjacent(state, s, ammo.id)) {
        s.meta.outputBuffer -= 1;
      }
    } else if (s.type === 'basic_turret' && state.meta.presetId === 'starter_site') {
      // Phase 2 fallback test-consumer cycle (skipped when Phase 3 modular tower owns this structure)
      const managedByTowers = Array.isArray(state.towers) && state.towers.some((tw) => tw.structureId === s.id);
      if (managedByTowers) continue;
      s.meta.testFireTimer -= dt;
      if (s.meta.testFireTimer <= 0 && s.hopperCount > 0) {
        s.meta.testFireTimer = 3.5;
        const pulled = pullHopperAmmo(state, s.id, 1);
        if (pulled.ok) {
          s.firingAnim = 1.0;
          triggerPowerSpike(state, s.id, 2.5, 0.6);
          pushShellCasings(state, Math.max(0, s.x - 1), s.y, 1);
        }
      }
    }
  }
}

function stepBelts(state, dt) {
  const hasTorqueTech = state.tech?.unlocked?.includes('log_belts');
  const baseSpeed = hasTorqueTech ? 1.15 : 0.85;
  const items = state.logistics.beltItems;
  const kept = [];

  for (const item of items) {
    const belt = getStructureAt(state, item.x, item.y, item.z);
    if (!belt || belt.type !== 'conveyor') {
      continue;
    }
    const powered = belt.active && belt.voltage >= 0.55;
    if (!powered) {
      kept.push(item);
      continue;
    }

    item.dir = belt.rotation;
    item.progress += dt * baseSpeed * clamp(belt.voltage, 0.4, 1.0);
    if (item.progress < 1.0) {
      kept.push(item);
      continue;
    }

    const d = DIR_VECTORS[belt.rotation % 4];
    const nx = item.x + d.dx;
    const ny = item.y + d.dy;
    const target = inBounds(nx, ny, item.z) ? getStructureAt(state, nx, ny, item.z) : null;

    if (target && target.type === 'conveyor') {
      const blocked = items.some(
        (other) => other !== item && other.x === nx && other.y === ny && other.z === item.z && other.progress < 0.42
      );
      if (blocked) {
        item.progress = 0.98;
        kept.push(item);
      } else {
        item.x = nx;
        item.y = ny;
        item.progress = 0.02;
        item.dir = target.rotation;
        kept.push(item);
      }
    } else if (target && target.type !== 'conveyor') {
      const deposited = enqueueItem(state, target.id, item.itemType, 1);
      if (!deposited) {
        item.progress = 0.98;
        kept.push(item);
      }
    } else {
      item.progress = 0.98;
      kept.push(item);
    }
  }
  state.logistics.beltItems = kept;
}

function stepPipes(state, dt) {
  if (!isUnlocked(state, 'coolantPipes')) return;
  const pressures = {};
  const z0 = state.world.layers[1];
  const zm1 = state.world.layers[0];
  const hasCoolant = state.resources.coolantL > 0;

  for (let i = 0; i < z0.length; i++) {
    const t0 = z0[i];
    const tm1 = zm1[i];
    if (!t0.hasPipe && !tm1.hasPipe && !tm1.hasWaterMain) continue;
    const key = `${t0.x},${t0.y}`;
    const struct = t0.structureId ? getStructureById(state, t0.structureId) : null;
    const leaking = struct && struct.type === 'pipe' && (struct.meta?.leaking || struct.hp < struct.maxHp * 0.45);
    const pressure = hasCoolant ? (leaking ? 0.32 : 0.88) : 0.08;
    pressures[key] = pressure;
    if (leaking && dt > 0) {
      pushCoolantLeak(state, t0.x, t0.y, t0.z, dt * 0.09);
    }
  }
  state.logistics.pipePressures = pressures;
}

function stepDrones(state, dt) {
  if (!isUnlocked(state, 'dronesZPlus2')) return;
  const drones = state.logistics.drones;
  const wDef = WEATHER_TYPES[state.world.weather.type] || WEATHER_TYPES.clear;
  const z2 = state.world.layers[3];
  const stats = state.logistics.stats;
  const weatherSlow = (state.world.weather.type === 'rain' || state.world.weather.type === 'acid_rain')
    ? 0.72 : state.world.weather.type === 'blizzard' ? 0.52 : 1.0;

  for (const d of drones) {
    if (d.state === 'disabled') continue;
    d.rotorPhase = (d.rotorPhase + dt * 24) % (Math.PI * 2);

    if (d.state === 'charging') {
      const pad = d.padId ? getStructureById(state, d.padId) : null;
      const padPowered = !pad || (pad.active && pad.voltage >= 0.65);
      if (padPowered) {
        d.battery = Math.min(100, d.battery + dt * 22);
        adjustResource(state, 'batteryKwh', -dt * 0.15);
      }
      if (d.battery >= 99) {
        d.state = d.payload ? 'delivering' : 'charging';
      }
      continue;
    }

    const tx = d.state === 'delivering' ? d.targetX : d.homeX;
    const ty = d.state === 'delivering' ? d.targetY : d.homeY;
    const dx = tx - d.x;
    const dy = ty - d.y;
    const dist = Math.hypot(dx, dy);

    const tile2 = z2[tileIndex(clamp(Math.round(d.x), 0, GRID_SIZE - 1), clamp(Math.round(d.y), 0, GRID_SIZE - 1))];
    const windSpeed = tile2 ? Math.hypot(tile2.windVx, tile2.windVy) : 1.5;
    const windPenalty = clamp(1.0 - windSpeed * (state.tech?.unlocked?.includes('log_drones') ? 0.035 : 0.065), 0.35, 1.0);
    const effSpeed = d.speed * weatherSlow * windPenalty * (d.battery <= 10 ? 0.45 : 1.0);

    d.battery = Math.max(0, d.battery - dt * (1.4 + windSpeed * 0.2));
    if (d.battery <= 0) {
      d.state = 'disabled';
      emitEvent(state, 'drone_battery_depleted', `Drone ${d.id} lost battery mid-air at (${d.x.toFixed(1)},${d.y.toFixed(1)}).`, 'warn', getSectorLabel(d.x, d.y), { droneId: d.id });
      continue;
    }

    if (dist <= 0.18) {
      if (d.state === 'delivering') {
        if (d.payload && d.targetId) {
          enqueueItem(state, d.targetId, d.payload.itemType, d.payload.amount);
          stats.droneDeliveries += 1;
          emitEvent(state, 'drone_delivered', `Drone ${d.id} delivered ${d.payload.amount}x ${d.payload.itemType}.`, 'good', getSectorLabel(tx, ty), { droneId: d.id, targetId: d.targetId });
          d.payload = null;
        }
        d.state = 'returning';
      } else {
        d.state = 'charging';
      }
    } else {
      const step = Math.min(dist, effSpeed * dt);
      d.x += (dx / dist) * step;
      d.y += (dy / dist) * step;
    }
  }

  // Mid-air collision checks on Z=+2
  for (let i = 0; i < drones.length; i++) {
    const a = drones[i];
    if (a.state === 'disabled' || a.state === 'charging') continue;
    for (let j = i + 1; j < drones.length; j++) {
      const b = drones[j];
      if (b.state === 'disabled' || b.state === 'charging') continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 0.42) {
        a.hp -= 45;
        b.hp -= 45;
        stats.droneCollisions += 1;
        // Separate drones slightly so they don't collide infinitely every tick
        a.x += 0.28;
        b.x -= 0.28;
        emitEvent(state, 'drone_collision', `Mid-air collision between ${a.id} and ${b.id} in Z+2 (${wDef.label})!`, 'crit', getSectorLabel(a.x, a.y), { a: a.id, b: b.id });
        if (a.hp <= 0) a.state = 'disabled';
        if (b.hp <= 0) b.state = 'disabled';
      }
    }
  }
}

function stepWasteAndDecay(state, dt) {
  const z0 = state.world.layers[1];
  const zm1 = state.world.layers[0];
  const stats = state.logistics.stats;

  for (let i = 0; i < z0.length; i++) {
    const t0 = z0[i];
    const tm1 = zm1[i];
    ensureTileWasteFields(t0);
    ensureTileWasteFields(tm1);

    // Coolant puddle seepage to Z=-1 on permeable/cracked tiles (Tier 1)
    if (isUnlocked(state, 'coolantPipes') && t0.coolantPuddle > 0.005) {
      const permeable = PERMEABLE_SURFACES.has(t0.surface) || t0.craterDepth > 0 || t0.moisture > 0.65;
      if (permeable) {
        const seep = Math.min(t0.coolantPuddle, dt * 0.045);
        t0.coolantPuddle -= seep;
        tm1.coolantPuddle = clamp(tm1.coolantPuddle + seep * 0.9, 0, 1);
        tm1.moisture = clamp(tm1.moisture + seep * 0.35, 0, 1);
      } else {
        // Slowly evaporates on sealed concrete/asphalt
        t0.coolantPuddle = Math.max(0, t0.coolantPuddle - dt * 0.008);
      }
    }

    // Corpse/scrap pile decay -> toxic miasma gas (Tier 3 chemistryReactions)
    if (isUnlocked(state, 'chemistryReactions') && t0.corpses > 0) {
      const heatRate = t0.tempC > 28 ? 1.8 : t0.tempC < 2 ? 0.35 : 1.0;
      t0.corpseDecaySec -= dt * heatRate;
      if (t0.corpseDecaySec <= 0) {
        t0.gas = clamp(t0.gas + 0.08 * t0.corpses, 0, 1);
        t0.pollution = clamp(t0.pollution + 0.06 * t0.corpses, 0, 1);
        t0.corpseDecaySec = 18;
        stats.corpseMiasmaTicks += 1;
        emitEvent(state, 'miasma_emission', `Unburned corpses at (${t0.x},${t0.y}) emitted toxic miasma!`, 'warn', t0.sector, { x: t0.x, y: t0.y, gas: t0.gas });
      }
    }
  }
}

export function stepLogistics(state, dt) {
  stepMachines(state, dt);
  stepBelts(state, dt);
  stepPipes(state, dt);
  stepDrones(state, dt);
  stepWasteAndDecay(state, dt);

  // Rolling throughput-per-minute update
  const stats = state.logistics.stats;
  const elapsed = state.meta.simTime - stats.windowStartSimTime;
  if (elapsed >= 5) {
    const scale = 60 / elapsed;
    state.logistics.throughputPerMin = {
      iron: Number((stats.windowOre * scale).toFixed(1)),
      copper: Number((stats.windowIngots * scale).toFixed(1)),
      ammo: Number((stats.windowAmmo * scale).toFixed(1))
    };
    stats.windowStartSimTime = state.meta.simTime;
    stats.windowOre = 0;
    stats.windowIngots = 0;
    stats.windowAmmo = 0;
  }
}
