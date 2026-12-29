// src/sim/towers.js — Foundations, curing, load-bearing collapse, 6-part modular assembly, per-tower physics, LOS, and 2.5D ballistics.
import {
  AMMO_TYPES,
  BUILDINGS,
  FOUNDATIONS,
  GRID_SIZE,
  SEASONS,
  TOWER_PARTS,
  WEATHER_TYPES
} from '../config/data.js';
import { getSectorLabel, getTile, inBounds, tileIndex } from './world.js';
import {
  emitEvent,
  getCasingRotationPenalty,
  placeStructure,
  pullHopperAmmo,
  pushShellCasings,
  removeStructure,
  spendResources
} from './logistics.js';
import {
  getPowerSectorId,
  registerPowerConsumer,
  triggerPowerSpike,
  unregisterPowerConsumer
} from './power.js';
import { applyChemicalImpulse, triggerReaction } from './chemistry.js';
import { applyDamage } from './enemies.js';
import { isInGrace, isUnlocked } from './unlocks.js';

const FOUND_BY_ID = Object.fromEntries(FOUNDATIONS.map((f) => [f.id, f]));
const AMMO_BY_ID = Object.fromEntries(AMMO_TYPES.map((a) => [a.id, a]));
const PARTS = {
  chassis: Object.fromEntries(TOWER_PARTS.chassis.map((p) => [p.id, p])),
  barrels: Object.fromEntries(TOWER_PARTS.barrels.map((p) => [p.id, p])),
  optics: Object.fromEntries(TOWER_PARTS.optics.map((p) => [p.id, p])),
  cooling: Object.fromEntries(TOWER_PARTS.cooling.map((p) => [p.id, p])),
  computers: Object.fromEntries(TOWER_PARTS.computers.map((p) => [p.id, p])),
  regulators: Object.fromEntries(TOWER_PARTS.regulators.map((p) => [p.id, p]))
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function getStructureById(state, id) {
  return state.structures.find((s) => s.id === id) || null;
}

function resolveLoadout(loadout = {}) {
  const chassis = PARTS.chassis[loadout.chassis || 'rotary_pedestal'];
  const barrel = PARTS.barrels[loadout.barrel || 'smoothbore'];
  const optics = PARTS.optics[loadout.optics || 'low_light'];
  const cooling = PARTS.cooling[loadout.cooling || 'forced_fan'];
  const computer = PARTS.computers[loadout.computer || 'cpu_8bit'];
  const regulator = PARTS.regulators[loadout.regulator || 'step_down'];
  if (!chassis || !barrel || !optics || !cooling || !computer || !regulator) {
    return null;
  }
  return { chassis, barrel, optics, cooling, computer, regulator };
}

function calcLoadoutMetrics(parts) {
  const weightTons = Number((
    parts.chassis.weightTons +
    parts.barrel.weightTons +
    parts.optics.weightTons +
    parts.cooling.weightTons +
    parts.computer.weightTons +
    parts.regulator.weightTons
  ).toFixed(1));
  const rawPowerKw = parts.barrel.powerKw + parts.optics.powerKw + parts.cooling.powerKw + parts.computer.powerKw;
  const powerDrawKw = Number((rawPowerKw * (1 + parts.regulator.lossPct)).toFixed(2));
  const bandwidthMbps = parts.optics.bandwidthMbps + parts.computer.bandwidthMbps;
  const totalCost = {};
  for (const part of Object.values(parts)) {
    for (const [k, v] of Object.entries(part.cost || {})) {
      if (k === 'creditsFee') continue;
      totalCost[k] = (totalCost[k] || 0) + v;
    }
  }
  return { weightTons, powerDrawKw, bandwidthMbps, totalCost };
}

function makeTowerRecord(state, structure, parts, loadoutIds, metrics) {
  return {
    id: `tw_${state.meta.nextEntityId++}`,
    structureId: structure.id,
    x: structure.x,
    y: structure.y,
    z: structure.z,
    loadout: { ...loadoutIds },
    weightTons: metrics.weightTons,
    heightM: parts.chassis.heightM,
    powerDrawKw: metrics.powerDrawKw,
    bandwidthMbps: metrics.bandwidthMbps,
    rangeTiles: parts.barrel.rangeTiles + parts.optics.rangeBonus,
    fireRate: parts.barrel.fireRate,
    recoil: parts.barrel.recoil,
    noiseDb: parts.barrel.noiseDb,
    tempC: state.world.time.ambientTempC,
    maxTempC: 180,
    meltTempC: 240,
    melted: false,
    durability: 100,
    maxDurability: 100,
    jammed: false,
    jamReason: null,
    biosRebootTimer: 0,
    angleRad: structure.barrelAngleRad ?? Math.PI,
    cooldown: 0,
    shotsFired: 0,
    hits: 0,
    ricochets: 0,
    misfires: 0,
    miragePenalty: 0,
    irSignature: 0,
    latencyMs: 12,
    packetLossPct: 0,
    // Clean hooks for Phase 4-5 staff/bureaucracy/overrides
    operatorMods: {
      fatigue: 0,
      caffeine: 80,
      wrongAmmoChance: 0,
      coffeeSpilled: false,
      strikeShutdown: false
    },
    permitBlocked: false
  };
}

export function initTowers(state) {
  if (!Array.isArray(state.towers)) state.towers = [];
  if (!state.overrides || typeof state.overrides !== 'object') state.overrides = {};
  if (typeof state.overrides.radarGain !== 'number') state.overrides.radarGain = 0.75;
  if (typeof state.overrides.radarPrf !== 'number') state.overrides.radarPrf = 600;
  if (typeof state.overrides.shieldFreqHz !== 'number') state.overrides.shieldFreqHz = 2400;
  if (typeof state.overrides.artilleryElevationDeg !== 'number') state.overrides.artilleryElevationDeg = 45;
  if (typeof state.overrides.artilleryAzimuthDeg !== 'number') state.overrides.artilleryAzimuthDeg = 0;
  if (typeof state.overrides.artilleryCharge !== 'number') state.overrides.artilleryCharge = 0.7;
  if (!state.overrides.aaAltitudeBand) state.overrides.aaAltitudeBand = 'medium';

  // Upgrade starter_site's Basic Turret on its Cured Concrete foundation into a full 6-part modular tower
  if (state.meta.presetId === 'starter_site') {
    const starterStruct = state.structures.find((s) => s.type === 'basic_turret');
    if (starterStruct && !state.towers.some((tw) => tw.structureId === starterStruct.id)) {
      const loadout = {
        chassis: 'rotary_pedestal',
        barrel: 'smoothbore',
        optics: 'low_light',
        cooling: 'forced_fan',
        computer: 'cpu_8bit',
        regulator: 'step_down'
      };
      const parts = resolveLoadout(loadout);
      const metrics = calcLoadoutMetrics(parts);
      // Avoid double-counting structure draw with registered modular consumer draw
      starterStruct.powerDrawKw = 0;
      starterStruct.loadTons = metrics.weightTons;
      starterStruct.noiseDb = parts.barrel.noiseDb;
      starterStruct.meta = starterStruct.meta || {};
      starterStruct.meta.regulator = loadout.regulator;
      starterStruct.foundationType = 'cured_concrete';
      const tw = makeTowerRecord(state, starterStruct, parts, loadout, metrics);
      state.towers.push(tw);
      registerPowerConsumer(state, {
        id: `pwr_${tw.id}`,
        structureId: starterStruct.id,
        sectorId: starterStruct.powerSectorId || getPowerSectorId(starterStruct.x, starterStruct.y),
        phase: starterStruct.powerPhase || 'C',
        drawKw: metrics.powerDrawKw,
        bandwidthMbps: metrics.bandwidthMbps
      });
    }
  }
}

export function placeFoundation(state, x, y, z = 0, foundationId = 'cured_concrete', opts = {}) {
  const fDef = FOUND_BY_ID[foundationId];
  if (!fDef) return { ok: false, reason: `Unknown foundation: ${foundationId}` };
  const tile = getTile(state.world, x, y, z);
  if (!tile) return { ok: false, reason: 'Tile out of bounds' };
  if (z === 0 && tile.surface === 'water') return { ok: false, reason: 'Cannot pour foundation on water' };
  if (!opts.free && !spendResources(state, fDef.cost)) {
    return { ok: false, reason: `Insufficient resources for ${fDef.label}` };
  }
  tile.foundation = fDef.id;
  tile.cureProgress = (!isUnlocked(state, 'curing') || fDef.cureTimeSec <= 0) ? 1 : 0;
  tile.maxLoadTons = fDef.maxLoadTons;
  tile.foundationCracked = false;
  emitEvent(state, 'foundation_placed', `Placed ${fDef.label} at (${x},${y},Z${z})${fDef.cureTimeSec > 0 ? ' (curing live)' : ''}.`, 'info', tile.sector, { x, y, z, foundationId });
  return { ok: true, foundation: fDef, cureProgress: tile.cureProgress };
}

function collapseTower(state, tower, reason) {
  const tile = getTile(state.world, tower.x, tower.y, tower.z);
  if (tile) {
    tile.foundationCracked = true;
    tile.debris = Math.min(20, tile.debris + 5);
    if (tower.z === 1) {
      tile.surface = 'air';
      tile.walkable = false;
      const t0 = getTile(state.world, tower.x, tower.y, 0);
      if (t0) {
        t0.debris = Math.min(20, t0.debris + 6);
        const below = state.structures.find((s) => s.x === tower.x && s.y === tower.y && s.z === 0);
        if (below && below.type !== 'hq_bunker') below.hp = Math.max(0, below.hp - 65);
      }
    }
  }
  unregisterPowerConsumer(state, `pwr_${tower.id}`);
  removeStructure(state, tower.structureId);
  state.towers = state.towers.filter((t) => t.id !== tower.id);
  state.world.flowField.dirty = true;
  emitEvent(state, 'tower_collapsed', `COLLAPSE at (${tower.x},${tower.y},Z${tower.z}): ${reason}`, 'crit', getSectorLabel(tower.x, tower.y), { x: tower.x, y: tower.y, z: tower.z, reason });
}

export function assembleTower(state, x, y, z = 0, loadout = {}, opts = {}) {
  initTowers(state);
  const parts = resolveLoadout(loadout);
  if (!parts) return { ok: false, reason: 'Invalid modular loadout part ID' };
  const tile = getTile(state.world, x, y, z);
  if (!tile) return { ok: false, reason: 'Tile out of bounds' };
  if (tile.structureId) return { ok: false, reason: 'Tile already occupied' };
  if (!parts.chassis.allowedZ.includes(z)) {
    return { ok: false, reason: `${parts.chassis.label} cannot be mounted on Z=${z}` };
  }

  const metrics = calcLoadoutMetrics(parts);
  if (!opts.free && !spendResources(state, metrics.totalCost)) {
    return { ok: false, reason: 'Insufficient resources for modular assembly' };
  }

  const placed = placeStructure(state, 'basic_turret', x, y, z, {
    free: true,
    label: opts.label || `${parts.chassis.label} (${parts.barrel.label})`,
    powerPhase: opts.powerPhase || 'A',
    foundationType: tile.foundation,
    hopperAmmo: opts.hopperAmmo || 'fmj',
    hopperCount: opts.hopperCount ?? 24
  });
  if (!placed.ok) return placed;

  const s = placed.structure;
  s.powerDrawKw = 0; // accounted via modular power consumer
  s.loadTons = metrics.weightTons;
  s.maxHp = parts.chassis.maxHp;
  s.hp = parts.chassis.maxHp;
  s.noiseDb = parts.barrel.noiseDb;
  s.meta = s.meta || {};
  s.meta.regulator = parts.regulator.id;

  const tw = makeTowerRecord(state, s, parts, {
    chassis: parts.chassis.id,
    barrel: parts.barrel.id,
    optics: parts.optics.id,
    cooling: parts.cooling.id,
    computer: parts.computer.id,
    regulator: parts.regulator.id
  }, metrics);

  // Real load-bearing check against foundation / span maxLoadTons
  const fDef = tile.foundation ? FOUND_BY_ID[tile.foundation] : null;
  const maxLoad = fDef ? fDef.maxLoadTons : (z === 1 ? tile.maxLoadTons : 18);
  tile.maxLoadTons = maxLoad;
  tile.loadTons = metrics.weightTons;

  if (isUnlocked(state, 'loadChecks') && metrics.weightTons > maxLoad) {
    state.towers.push(tw);
    collapseTower(state, tw, `${metrics.weightTons}t exceeds ${maxLoad}t ${fDef ? fDef.label : 'site'} rating`);
    return { ok: false, collapsed: true, reason: `Foundation fractured: ${metrics.weightTons}t > ${maxLoad}t` };
  }

  state.towers.push(tw);
  registerPowerConsumer(state, {
    id: `pwr_${tw.id}`,
    structureId: s.id,
    sectorId: s.powerSectorId || getPowerSectorId(x, y),
    phase: s.powerPhase || 'A',
    drawKw: metrics.powerDrawKw,
    bandwidthMbps: metrics.bandwidthMbps
  });
  emitEvent(state, 'tower_assembled', `Assembled ${s.label} (${metrics.weightTons}t, ${metrics.powerDrawKw} kW) at (${x},${y},Z${z}).`, 'good', s.sector, { towerId: tw.id });
  return { ok: true, tower: tw };
}

export function repairTower(state, towerId) {
  const tw = state.towers.find((t) => t.id === towerId);
  if (!tw) return { ok: false, reason: 'Tower not found' };
  const cost = { credits: Math.round((100 - tw.durability) * 1.5 + (tw.melted ? 140 : 0)), scrapIron: tw.melted ? 12 : 4 };
  if (!spendResources(state, cost)) return { ok: false, reason: 'Insufficient repair resources' };
  tw.durability = tw.maxDurability;
  tw.jammed = false;
  tw.jamReason = null;
  tw.melted = false;
  tw.tempC = state.world.time.ambientTempC;
  const s = getStructureById(state, tw.structureId);
  if (s) s.hp = s.maxHp;
  emitEvent(state, 'tower_repaired', `Repaired tower ${tw.id} (durability 100%, jam cleared).`, 'good', getSectorLabel(tw.x, tw.y), { towerId });
  return { ok: true, cost };
}

// 2.5D raymarch Line-of-Sight check (tall structures, elevation, weather, smoke, night, mirage)
export function checkLineOfSight(state, fromX, fromY, fromHeightM, toX, toY, toHeightM, opticsId = 'low_light') {
  const optics = PARTS.optics[opticsId] || PARTS.optics.low_light;
  const weather = WEATHER_TYPES[state.world.weather.type] || WEATHER_TYPES.clear;
  const steps = Math.max(2, Math.ceil(Math.hypot(toX - fromX, toY - fromY) * 2));
  let smokeSum = 0;
  let mirage = 0;

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const gx = clamp(Math.round(fromX + (toX - fromX) * t), 0, GRID_SIZE - 1);
    const gy = clamp(Math.round(fromY + (toY - fromY) * t), 0, GRID_SIZE - 1);
    if (gx === Math.round(fromX) && gy === Math.round(fromY)) continue;
    const tile0 = getTile(state.world, gx, gy, 0);
    const tile2 = getTile(state.world, gx, gy, 2);
    const rayH = fromHeightM + (toHeightM - fromHeightM) * t;

    if (tile0 && tile0.elevation * 1.4 > rayH + 0.8) {
      return { clear: false, blockedBy: 'terrain', visibility: 0 };
    }
    if (tile0 && tile0.structureId) {
      const blocker = getStructureById(state, tile0.structureId);
      const bDef = blocker ? BUILDINGS[blocker.type] : null;
      const bHeightM = bDef ? bDef.heightPx / 7 : 0;
      if (blocker && bHeightM > rayH + 0.6 && (gx !== Math.round(toX) || gy !== Math.round(toY))) {
        return { clear: false, blockedBy: blocker.label, visibility: 0 };
      }
      if (blocker && blocker.tempC > 110) mirage += 0.12;
    }
    if (tile2) smokeSum += tile2.smoke;
  }

  const prfNorm = clamp(((state.overrides?.radarPrf ?? 600) - 600) / 600, -0.7, 1.0);
  const avgSmoke = smokeSum / Math.max(1, steps - 1);
  const nightPen = (1 - state.world.time.sunlight) * optics.nightPenalty;
  const smokePen = avgSmoke * optics.smokePenalty * (1 - Math.max(0, prfNorm) * 0.25);
  const weatherPen = weather.opticalPenalty * (optics.id === 'ground_sonar' || optics.id === 'passive_acoustic' ? 0.1 : 0.65);
  const vis = clamp(1.0 - nightPen - smokePen - weatherPen - Math.min(0.4, mirage) + prfNorm * 0.04, 0.12, 1.0);
  return { clear: true, blockedBy: null, visibility: vis, avgSmoke };
}

function triggerJamOrMisfire(state, tower, struct, ammoId, reason, misfire = false) {
  tower.jammed = true;
  tower.jamReason = reason;
  if (misfire) {
    tower.misfires += 1;
    tower.durability = Math.max(0, tower.durability - 24);
    struct.hp = Math.max(15, struct.hp - 35);
    applyChemicalImpulse(state, tower.x, tower.y, 0, 'fire', 0.45);
    emitEvent(state, 'wrong_ammo_misfire', `MISFIRE EXPLOSION on ${struct.label}: ${reason} (${ammoId.toUpperCase()})!`, 'crit', struct.sector, { towerId: tower.id, ammoId });
  } else {
    emitEvent(state, 'barrel_jam', `BARREL JAM on ${struct.label}: ${reason}`, 'warn', struct.sector, { towerId: tower.id, ammoId });
  }
}

function fireTowerProjectile(state, tower, struct, target, ammo, parts, vis) {
  const angle = Math.atan2(target.y - tower.y, target.x - tower.x);
  tower.angleRad = angle;
  struct.barrelAngleRad = angle;
  struct.firingAnim = 1.0;

  // Accuracy factors: barrel overheat warp, BIOS computer, operator modifiers, smoke/weather
  const heatWarp = isUnlocked(state, 'towerHeatWear') && tower.tempC > 130 ? (tower.tempC - 130) * 0.004 : 0;
  const opErr = isUnlocked(state, 'humanError')
    ? ((tower.operatorMods.coffeeSpilled ? 0.14 : 0) + Math.max(0, (60 - tower.operatorMods.caffeine) * 0.002) + tower.operatorMods.fatigue * 0.0012)
    : 0;
  const spread = Math.max(0.02, 0.18 + heatWarp + opErr - parts.computer.accuracyBonus - (1 - (1 - vis)) * 0.06);
  const jitter = (((state.meta.tick * 13 + tower.shotsFired * 7) % 100) / 100 - 0.5) * 2 * spread;

  // Laser scattering in smoke (Chemical Reaction #6)
  let dmgAmount = ammo.damage;
  let extraSpikeKw = 2.4;
  if (parts.barrel.id === 'laser_diode') {
    const t2 = getTile(state.world, Math.round(target.x), Math.round(target.y), 2);
    if (t2 && t2.smoke > 0.12) {
      const sc = triggerReaction(state, 'smoke_laser', target.x, target.y, 0);
      dmgAmount *= sc.dpsMult || 0.5;
      extraSpikeKw += sc.extraPowerKw || 4;
    }
  }

  const dist = Math.hypot(target.x - tower.x, target.y - tower.y);
  const projSpeed = ammo.speed;
  const t0 = getTile(state.world, tower.x, tower.y, 0);
  const startElev = (t0 ? t0.elevation : 0) + tower.heightM * 0.4;
  const targetTile = getTile(state.world, clamp(Math.round(target.x), 0, GRID_SIZE - 1), clamp(Math.round(target.y), 0, GRID_SIZE - 1), 0);
  const targetElev = target.z === 2 ? 4.5 : (targetTile ? targetTile.elevation : 0);

  state.enemies.projectiles.push({
    id: `prj_${state.meta.nextEntityId++}`,
    towerId: tower.id,
    x: tower.x,
    y: tower.y,
    zHeight: startElev,
    startX: tower.x,
    startY: tower.y,
    targetId: target.id,
    targetX: target.x,
    targetY: target.y,
    targetZ: target.z,
    vx: Math.cos(angle + jitter) * projSpeed,
    vy: Math.sin(angle + jitter) * projSpeed,
    vz: ((targetElev - startElev) / Math.max(0.15, dist / projSpeed)) + 1.8, // slight gravity arc
    damage: dmgAmount,
    armorPen: ammo.armorPen,
    damageType: ammo.damageType,
    ammoId: ammo.id,
    freqHz: state.overrides?.shieldFreqHz ?? 2400,
    isLaser: parts.barrel.id === 'laser_diode',
    color: ammo.color,
    life: Math.max(0.8, (dist / projSpeed) * 2.2 + 0.5)
  });

  // Update per-tower physics (gated by Tier 1 'towerHeatWear')
  tower.shotsFired += 1;
  if (isUnlocked(state, 'towerHeatWear')) {
    tower.tempC += Math.max(-6, ammo.heatPerShot);
    tower.durability = Math.max(0, tower.durability - parts.barrel.wearPerShot);
    tower.irSignature = clamp((tower.tempC - 20) / 160, 0, 1);
    struct.tempC = tower.tempC;
  }
  triggerPowerSpike(state, struct.id, extraSpikeKw, 0.45);

  // Recoil stress transferred into foundation & adjacent wet concrete (Tier 1 loadChecks)
  if (isUnlocked(state, 'loadChecks') && parts.barrel.recoil > 0.4 && t0) {
    if (t0.foundation === 'wet_concrete' || t0.foundation === 'wood') {
      t0.foundationCracked = true;
    }
    const adj = getTile(state.world, tower.x + 1, tower.y, 0);
    if (adj && adj.foundation === 'wet_concrete' && parts.barrel.recoil > 0.65) {
      adj.foundationCracked = true;
    }
  }

  // Brass shell casing ejection onto neighboring tile
  const cx = clamp(tower.x - 1, 0, GRID_SIZE - 1);
  pushShellCasings(state, cx, tower.y, 1);
}

function stepFoundations(state, dt) {
  const weather = WEATHER_TYPES[state.world.weather.type] || WEATHER_TYPES.clear;
  const season = SEASONS[state.world.time.seasonIndex] || SEASONS[0];
  const z0 = state.world.layers[1];
  const rainMult = (state.world.weather.type === 'rain' || state.world.weather.type === 'acid_rain') ? 0.55 : 1.0;
  const tempMult = state.world.time.ambientTempC > 26 ? 1.35 : state.world.time.ambientTempC < 4 ? 0.45 : 1.0;

  for (const t of z0) {
    if (t.foundation === 'wet_concrete' && t.cureProgress < 1) {
      const fDef = FOUND_BY_ID.wet_concrete;
      const rate = (1 / fDef.cureTimeSec) * season.curingMult * rainMult * tempMult;
      t.cureProgress = clamp(t.cureProgress + dt * rate, 0, 1);
      if (t.cureProgress >= 1) {
        t.foundation = 'cured_concrete';
        t.maxLoadTons = FOUND_BY_ID.cured_concrete.maxLoadTons;
        emitEvent(state, 'foundation_cured', `Wet Concrete cured at (${t.x},${t.y}) — load rating now ${t.maxLoadTons}t.`, 'good', t.sector, { x: t.x, y: t.y });
      }
    }
  }
}

function stepProjectiles(state, dt) {
  const projs = state.enemies.projectiles;
  const z2 = state.world.layers[3];
  const kept = [];

  for (const p of projs) {
    p.life -= dt;
    if (p.life <= 0) continue;

    // Wind drift from Z=+2
    const wx = clamp(Math.round(p.x), 0, GRID_SIZE - 1);
    const wy = clamp(Math.round(p.y), 0, GRID_SIZE - 1);
    const t2 = z2[tileIndex(wx, wy)];
    const windMult = p.isLaser ? 0 : 0.08;
    p.x += (p.vx + (t2 ? t2.windVx * windMult : 0)) * dt;
    p.y += (p.vy + (t2 ? t2.windVy * windMult : 0)) * dt;
    p.vz -= (p.isLaser ? 0 : 3.6) * dt;
    p.zHeight += p.vz * dt;

    if (!inBounds(Math.round(p.x), Math.round(p.y), 0)) continue;

    let hitSomething = false;

    // Check friendly fire against Neutral shared-road entities
    for (const n of state.enemies.neutrals) {
      if (Math.hypot(n.x - p.x, n.y - p.y) <= 0.45 && p.targetZ === 0) {
        applyDamage(state, n.id, { amount: p.damage, armorPen: p.armorPen, damageType: p.damageType, freqHz: p.freqHz });
        hitSomething = true;
        break;
      }
    }
    if (hitSomething) continue;

    // Check enemy hits
    for (const e of state.enemies.active) {
      if (e.dead) continue;
      if (p.targetZ === 2 && e.z !== 2) continue;
      if (p.targetZ !== 2 && e.z === 2 && p.ammoId !== 'flak') continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) <= 0.62) {
        const res = applyDamage(state, e.id, { amount: p.damage, armorPen: p.armorPen, damageType: p.damageType, freqHz: p.freqHz });
        const tw = state.towers.find((t) => t.id === p.towerId);
        if (tw) {
          tw.hits += 1;
          if (res.ricocheted) tw.ricochets += 1;
        }
        // Trigger elemental/chemical impact impulse
        if (['incendiary', 'cryo', 'acid', 'emp', 'sonic'].includes(p.ammoId)) {
          applyChemicalImpulse(state, e.x, e.y, 0, p.ammoId === 'incendiary' ? 'fire' : p.ammoId, 0.35, { enemy: e });
        }
        hitSomething = true;
        break;
      }
    }
    if (hitSomething) continue;

    // Ground impact / friendly fire on missed shots near player structures
    if (p.zHeight <= 0.1 && !p.isLaser) {
      const gx = Math.round(p.x);
      const gy = Math.round(p.y);
      const st = state.structures.find((s) => s.x === gx && s.y === gy && s.z === 0 && s.id !== state.towers.find((tw) => tw.id === p.towerId)?.structureId);
      if (st && st.type !== 'hq_bunker') {
        st.hp = Math.max(5, st.hp - p.damage * 0.22);
      }
      if (p.ammoId === 'incendiary') applyChemicalImpulse(state, gx, gy, 0, 'fire', 0.3);
      if (p.ammoId === 'acid') applyChemicalImpulse(state, gx, gy, 0, 'acid', 0.3);
      continue;
    }

    kept.push(p);
  }
  state.enemies.projectiles = kept;
}

export function stepTowers(state, dt) {
  initTowers(state);
  stepFoundations(state, dt);

  const ambient = state.world.time.ambientTempC;
  const net = state.power?.network || { packetLossPct: 0 };

  for (const tw of state.towers) {
    const s = getStructureById(state, tw.structureId);
    if (!s) continue;
    const parts = resolveLoadout(tw.loadout);
    if (!parts) continue;

    // Sync BIOS reboot timer with structure state (set by brownouts/EMP/water+electricity)
    if ((s.meta?.biosRebootTimer || 0) > tw.biosRebootTimer) {
      tw.biosRebootTimer = s.meta.biosRebootTimer;
    } else if (tw.biosRebootTimer > 0) {
      tw.biosRebootTimer = Math.max(0, tw.biosRebootTimer - dt);
      s.meta.biosRebootTimer = tw.biosRebootTimer;
    }

    // Active cooling dissipation & overheat/wear gates (Tier 1)
    if (isUnlocked(state, 'towerHeatWear')) {
      const coolRate = s.voltage >= 0.65 ? parts.cooling.dissipationCPerSec : parts.cooling.dissipationCPerSec * 0.35;
      tw.tempC = clamp(tw.tempC - coolRate * dt, ambient, 320);
      s.tempC = tw.tempC;
      if (tw.tempC >= tw.meltTempC && !tw.melted) {
        if (isInGrace(state, 1)) {
          tw.tempC = tw.meltTempC - 10;
          if (state.meta.tick % 120 === 0) {
            emitEvent(state, 'grace_warning', `[GRACE T1] ${s.label} barrel overheating (${Math.round(tw.tempC)}°C) — melt lock delayed during intro wave.`, 'warn', s.sector);
          }
        } else {
          tw.melted = true;
          tw.jammed = true;
          tw.jamReason = 'Barrel melted/locked';
          emitEvent(state, 'barrel_melted', `${s.label} barrel MELTED at ${Math.round(tw.tempC)}°C!`, 'crit', s.sector, { towerId: tw.id });
        }
      }
      if (tw.durability <= 0 && !tw.jammed) {
        tw.jammed = true;
        tw.jamReason = 'Durability exhausted';
        emitEvent(state, 'tower_worn_out', `${s.label} suffered wear failure (0% durability)!`, 'crit', s.sector, { towerId: tw.id });
      }
    }

    tw.latencyMs = s.latencyMs || 12;
    tw.packetLossPct = isUnlocked(state, 'batteryBandwidth') ? (net.packetLossPct || 0) : 0;

    // Operational gates
    if (!s.active || s.voltage < 0.65 || tw.biosRebootTimer > 0 || tw.jammed || tw.melted || tw.operatorMods.strikeShutdown || tw.permitBlocked) {
      continue;
    }

    // Cooldown affected by brass casing drag + Tier 2 grace brownout soft dip
    const casingMult = getCasingRotationPenalty(state, tw.x, tw.y);
    const graceDip = (isInGrace(state, 2) && state.power?.brownoutActive) ? 0.65 : 1.0;
    tw.cooldown = Math.max(0, tw.cooldown - dt * casingMult * graceDip);
    if (tw.cooldown > 0) continue;

    // Network packet loss skip
    if (tw.packetLossPct > 0 && ((state.meta.tick + tw.shotsFired) % 100) < tw.packetLossPct) {
      tw.cooldown = 0.25;
      continue;
    }

    // Acquire target within range honoring Z=+2 AA altitude band dial & Radar Gain/PRF
    let bestTarget = null;
    const prfBonus = clamp(((state.overrides?.radarPrf ?? 600) - 600) / 1200, -0.35, 0.5);
    let bestDist = tw.rangeTiles + (state.overrides?.radarGain || 0.75) * 0.8 + prfBonus;
    const isAA = parts.chassis.id === 'aa_battery' || parts.chassis.id === 'flak_rig';
    const dialedBand = state.overrides?.aaAltitudeBand || 'medium';

    for (const e of state.enemies.active) {
      if (e.dead || !e.awakened) continue;
      if (e.z === 2 && !isAA && e.altitudeBand === 'high') continue;
      if (e.z === 2 && isAA && e.altitudeBand !== dialedBand) continue;
      if (e.z === -1 && parts.chassis.id !== 'subterranean_mortar') continue;
      const d = Math.hypot(e.x - tw.x, e.y - tw.y);
      if (d <= bestDist) {
        bestDist = d;
        bestTarget = e;
      }
    }
    if (!bestTarget) continue;

    // 2.5D Line-of-Sight check (full tall-tower LOS blocking gates at Tier 3 modularAssembly)
    const los = isUnlocked(state, 'modularAssembly')
      ? checkLineOfSight(state, tw.x, tw.y, tw.heightM, bestTarget.x, bestTarget.y, bestTarget.z === 2 ? 6 : 1.2, parts.optics.id)
      : { clear: true, visibility: 1.0 };
    if (!los.clear) continue;

    // Check hopper ammo & compatibility (fmjOnly forces safe FMJ before Tier 3 wrongAmmoJam)
    const allowWrongAmmo = isUnlocked(state, 'wrongAmmoJam') && !isInGrace(state, 3);
    const ammoId = (!isUnlocked(state, 'allAmmoTypes'))
      ? 'fmj'
      : (s.meta?.mismatchedAmmo && s.meta.mismatchedCount > 0 ? s.meta.mismatchedAmmo : (s.hopperAmmo || null));
    if (!ammoId || (s.hopperCount <= 0 && !(s.meta?.mismatchedCount > 0))) continue;
    const ammo = AMMO_BY_ID[ammoId] || AMMO_TYPES[0];
    if (allowWrongAmmo && !ammo.compatibleBarrels.includes(parts.barrel.id)) {
      triggerJamOrMisfire(state, tw, s, ammoId, `${ammo.label} incompatible with ${parts.barrel.label}`, true);
      if (s.meta?.mismatchedCount > 0) s.meta.mismatchedCount -= 1;
      continue;
    }

    const pulled = pullHopperAmmo(state, s.id, 1);
    if (!pulled.ok) continue;

    fireTowerProjectile(state, tw, s, bestTarget, ammo, parts, los.visibility);
    tw.cooldown = 1 / Math.max(0.1, tw.fireRate);
  }

  stepProjectiles(state, dt);
}
