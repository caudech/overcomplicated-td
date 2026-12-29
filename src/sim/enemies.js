// src/sim/enemies.js — 7-layer enemy anatomy, Wave 1-20/Endless director, cross-wave adaptation, multi-layer units, and neutral traffic.
import {
  ADAPTATION_GEAR,
  ALTITUDE_BANDS,
  ENEMY_ARCHETYPES,
  GRID_SIZE,
  MAX_WAVES,
  NEUTRAL_ENTITIES
} from '../config/data.js';
import { getSectorLabel, getTile, inBounds, tileIndex } from './world.js';
import { adjustResource, emitEvent, pushCorpsePile } from './logistics.js';
import { applyChemicalImpulse, triggerReaction } from './chemistry.js';
import { evaluateWaveUnlocks, isUnlocked } from './unlocks.js';

const ARCH_BY_ID = Object.fromEntries(ENEMY_ARCHETYPES.map((a) => [a.id, a]));
const NEUTRAL_BY_ID = Object.fromEntries(NEUTRAL_ENTITIES.map((n) => [n.id, n]));
const BAND_BY_ID = Object.fromEntries(ALTITUDE_BANDS.map((b) => [b.id, b]));

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function initEnemies(state) {
  if (!state.enemies || typeof state.enemies !== 'object') {
    state.enemies = {};
  }
  if (!Array.isArray(state.enemies.active)) state.enemies.active = [];
  if (!Array.isArray(state.enemies.neutrals)) state.enemies.neutrals = [];
  if (!Array.isArray(state.enemies.projectiles)) state.enemies.projectiles = [];
  if (!Array.isArray(state.enemies.spawnQueue)) state.enemies.spawnQueue = [];
  if (!Array.isArray(state.enemies.legalEnforcerQueue)) state.enemies.legalEnforcerQueue = [];
  if (!state.enemies.waveDamageByType || typeof state.enemies.waveDamageByType !== 'object') {
    state.enemies.waveDamageByType = {
      kinetic: 0, energy: 0, acid: 0, cryo: 0, sonic: 0, emp: 0, fire: 0, laser: 0, gas: 0, ice: 0
    };
  }
  if (typeof state.enemies.totalKills !== 'number') state.enemies.totalKills = 0;
  if (typeof state.enemies.neutralTimer !== 'number') state.enemies.neutralTimer = 18;
}

export function spawnEnemy(state, archetypeId = 'scout_buggy', opts = {}) {
  initEnemies(state);
  const arch = ARCH_BY_ID[archetypeId] || ENEMY_ARCHETYPES[0];
  const spawns = state.hq.spawns;
  const sp = opts.spawnId
    ? (spawns.find((s) => s.id === opts.spawnId) || spawns[0])
    : spawns[state.meta.nextEntityId % spawns.length];

  const hpScale = opts.hpScale ?? (state.meta.wave === 1 ? 0.85 : 1 + (state.meta.wave - 1) * 0.14);
  const layerZ = arch.layer === 'air' ? 2 : arch.layer === 'subterranean' ? -1 : 0;
  const band = arch.layer === 'air' ? (opts.altitudeBand || arch.altitudeBand || 'medium') : null;
  const gears = opts.adaptationGears ? [...opts.adaptationGears] : [...(state.world.adaptationProfile?.activeGears || [])];

  const makeLayerVal = (base) => Math.round(base * hpScale);
  const shieldsEnabled = isUnlocked(state, 'freqShields');
  const layers = {
    shield: shieldsEnabled ? makeLayerVal(arch.layers.shield) : 0,
    ceramic: makeLayerVal(arch.layers.ceramic),
    reactive: makeLayerVal(arch.layers.reactive),
    steel: makeLayerVal(arch.layers.steel),
    hydraulics: makeLayerVal(arch.layers.hydraulics),
    morale: arch.layers.morale,
    coreHp: makeLayerVal(arch.layers.coreHp)
  };
  const maxLayers = { ...layers };

  const enemy = {
    id: `en_${state.meta.nextEntityId++}`,
    type: arch.id,
    label: arch.label,
    layer: arch.layer,
    altitudeBand: band,
    z: layerZ,
    x: opts.x ?? sp.x,
    y: opts.y ?? sp.y,
    dirX: 1,
    dirY: 0,
    baseSpeed: arch.baseSpeed,
    weightTons: arch.weightTons,
    shieldFreqHz: opts.shieldFreqHz ?? arch.shieldFreqHz,
    layers,
    maxLayers,
    adaptationGears: gears,
    bounty: arch.bounty,
    color: arch.color,
    awakened: arch.layer !== 'subterranean',
    panicTimer: 0,
    chaffTimer: 4,
    dead: false,
    reachedHq: false
  };
  state.enemies.active.push(enemy);
  return enemy;
}

export function spawnNeutral(state, neutralId = 'refugee_van', opts = {}) {
  initEnemies(state);
  const def = NEUTRAL_BY_ID[neutralId] || NEUTRAL_ENTITIES[0];
  const sp = state.hq.spawns[opts.spawnIndex ?? (state.meta.nextEntityId % state.hq.spawns.length)];
  const entity = {
    id: `neu_${state.meta.nextEntityId++}`,
    type: def.id,
    label: def.label,
    x: opts.x ?? sp.x,
    y: opts.y ?? sp.y,
    z: 0,
    speed: def.speed,
    hp: 60,
    maxHp: 60,
    fineOnHit: def.fineOnHit,
    reputationHit: def.reputationHit,
    spawnsEnforcer: def.spawnsEnforcer,
    color: def.color,
    hitCount: 0,
    reachedHq: false,
    damaged: false
  };
  state.enemies.neutrals.push(entity);
  emitEvent(state, 'neutral_entered', `${def.label} entered shared road at ${getSectorLabel(entity.x, entity.y)}.`, 'info', getSectorLabel(entity.x, entity.y), { entityId: entity.id, type: def.id });
  return entity;
}

// Modest Wave 1-20 + Endless director (complexity, not unfair HP)
export function spawnWave(state, waveNumber = state.meta.wave) {
  initEnemies(state);
  state.meta.wave = waveNumber;
  state.meta.waveActive = true;
  state.meta.waveTimer = 0;

  const queue = [];
  const pushMany = (type, count, interval, opts = {}) => {
    for (let i = 0; i < count; i++) {
      queue.push({ type, delay: interval, opts });
    }
  };

  if (waveNumber === 1) {
    // Gentle intro wave: 5 scout buggies + 1 armored truck, slow 3.5s spacing
    pushMany('scout_buggy', 5, 3.5, { spawnId: 'spawn_north' });
    pushMany('armored_truck', 1, 4.5, { spawnId: 'spawn_west' });
  } else if (waveNumber === 2) {
    pushMany('scout_buggy', 6, 3.0);
    pushMany('armored_truck', 2, 4.0);
  } else {
    const scouts = Math.min(12, 4 + Math.floor(waveNumber * 0.7));
    const trucks = Math.min(8, 1 + Math.floor(waveNumber * 0.45));
    const tanks = waveNumber >= 4 ? Math.min(5, Math.floor((waveNumber - 2) * 0.35)) : 0;
    const drones = waveNumber >= 3 ? Math.min(6, Math.floor((waveNumber - 1) * 0.4)) : 0;
    const bombers = waveNumber >= 6 ? Math.min(3, Math.floor((waveNumber - 4) * 0.25)) : 0;
    const sappers = waveNumber >= 5 ? Math.min(4, Math.floor((waveNumber - 3) * 0.3)) : 0;

    pushMany('scout_buggy', scouts, Math.max(1.6, 3.2 - waveNumber * 0.08));
    pushMany('armored_truck', trucks, 3.1);
    if (drones > 0 && isUnlocked(state, 'flyingEnemies')) pushMany('recon_drone', drones, 2.8, { altitudeBand: waveNumber % 2 === 0 ? 'medium' : 'low' });
    if (tanks > 0) pushMany('heavy_tank', tanks, 4.6);
    if (bombers > 0 && isUnlocked(state, 'flyingEnemies')) pushMany('bomber_glider', bombers, 5.2, { altitudeBand: 'high' });
    if (sappers > 0 && isUnlocked(state, 'burrowingSappers')) pushMany('sapper_mole', sappers, 4.5);
  }

  let t = 0.5;
  for (const item of queue) {
    state.enemies.spawnQueue.push({
      timeUntilSpawn: t,
      type: item.type,
      opts: item.opts
    });
    t += item.delay;
  }

  emitEvent(state, 'wave_started', `Wave ${waveNumber} inbound (${queue.length} contacts queued).`, 'warn', 'HQ', { wave: waveNumber, count: queue.length });
}

export function analyzeWaveAdaptation(state) {
  initEnemies(state);
  if (!isUnlocked(state, 'waveAdaptation')) return state.world.adaptationProfile;
  const dmg = state.enemies.waveDamageByType;
  const total = Object.values(dmg).reduce((a, b) => a + b, 0);
  if (total <= 0) return state.world.adaptationProfile;

  const shares = {};
  for (const [k, v] of Object.entries(dmg)) {
    shares[k] = Number((v / total).toFixed(3));
  }
  state.world.adaptationProfile.damageShares = {
    kinetic: shares.kinetic || 0,
    energy: shares.energy || 0,
    acid: shares.acid || 0,
    cryo: shares.cryo || 0,
    sonic: shares.sonic || 0,
    emp: shares.emp || 0,
    fire: shares.fire || 0
  };
  state.world.adaptationProfile.lastWaveAnalyzed = state.meta.wave;

  // Equip next wave with counter-gears matching highest damage shares (>= 18%)
  const newGears = [];
  for (const gear of ADAPTATION_GEAR) {
    if ((shares[gear.counters] || 0) >= 0.18) {
      newGears.push(gear.id);
    }
  }
  if (newGears.length === 0) {
    // Pick top single counter if applicable
    const ranked = ADAPTATION_GEAR
      .map((g) => ({ id: g.id, v: shares[g.counters] || 0 }))
      .sort((a, b) => b.v - a.v);
    if (ranked[0].v > 0.05) newGears.push(ranked[0].id);
  }
  state.world.adaptationProfile.activeGears = newGears;

  // Decay counters for fresh next-wave tracking
  for (const k of Object.keys(dmg)) dmg[k] = 0;

  emitEvent(state, 'wave_adaptation', `Enemy adaptation after Wave ${state.meta.wave}: equipped [${newGears.join(', ') || 'none'}].`, 'warn', 'INT', { activeGears: newGears, shares });
  return state.world.adaptationProfile;
}

function recordDamageShare(state, damageType, amount) {
  if (!damageType || amount <= 0) return;
  const map = state.enemies.waveDamageByType;
  map[damageType] = (map[damageType] || 0) + amount;
}

export function applyDamage(state, entityId, damageSpec = {}) {
  initEnemies(state);
  const amount = Math.max(0, Number(damageSpec.amount || 0));
  const armorPen = clamp(Number(damageSpec.armorPen ?? 0.25), 0, 1);
  const damageType = damageSpec.damageType || 'kinetic';
  const weaponFreqHz = damageSpec.freqHz ?? state.overrides?.shieldFreqHz ?? 2400;

  // Check Neutral shared-road entities first (NEVER silently delete)
  const neutral = state.enemies.neutrals.find((n) => n.id === entityId);
  if (neutral) {
    neutral.hp = Math.max(1, neutral.hp - amount); // kept alive as incident record until escorted out
    neutral.hitCount += 1;
    neutral.damaged = true;
    state.bureaucracy.finesTotal = (state.bureaucracy.finesTotal || 0) + neutral.fineOnHit;
    state.bureaucracy.lawsuitsActive = (state.bureaucracy.lawsuitsActive || 0) + 1;
    state.bureaucracy.reputation = Math.max(0, (state.bureaucracy.reputation ?? 100) - neutral.reputationHit);
    if (neutral.spawnsEnforcer) {
      state.enemies.legalEnforcerQueue.push({ sourceEntityId: neutral.id, type: neutral.type, tick: state.meta.tick });
    }
    emitEvent(state, 'neutral_hit_incident', `FRIENDLY FIRE ON ${neutral.label.toUpperCase()}! Fine $${neutral.fineOnHit}, Lawsuit #${state.bureaucracy.lawsuitsActive}${neutral.spawnsEnforcer ? ' — Legal Enforcer flagged!' : ''}`, 'crit', getSectorLabel(neutral.x, neutral.y), {
      entityId: neutral.id,
      neutralType: neutral.type,
      fine: neutral.fineOnHit,
      reputationHit: neutral.reputationHit,
      spawnsEnforcer: neutral.spawnsEnforcer
    });
    return { killed: false, ricocheted: false, shieldAbsorbed: false, neutralHit: true };
  }

  const enemy = state.enemies.active.find((e) => e.id === entityId && !e.dead);
  if (!enemy) return { killed: false, ricocheted: false, shieldAbsorbed: false, neutralHit: false };

  // Apply Counter-Adaptation Gear resistance
  let effAmount = amount;
  for (const gearId of enemy.adaptationGears) {
    const gear = ADAPTATION_GEAR.find((g) => g.id === gearId);
    if (gear && gear.counters === damageType) {
      effAmount *= (1 - gear.resistPct);
    }
  }

  let rem = effAmount;
  let shieldAbsorbed = false;
  let ricocheted = false;

  // 1. Frequency-Locked Energy Shield
  if (enemy.layers.shield > 0 && enemy.shieldFreqHz > 0) {
    const freqDelta = Math.abs(weaponFreqHz - enemy.shieldFreqHz);
    if (freqDelta > 300 && damageType !== 'emp') {
      // Mismatched frequency: shot bounces & recharges shield slightly
      enemy.layers.shield = Math.min(enemy.maxLayers.shield, enemy.layers.shield + rem * 0.25);
      shieldAbsorbed = true;
      ricocheted = true;
      return { killed: false, ricocheted: true, shieldAbsorbed: true, neutralHit: false };
    }
    const absorbed = Math.min(enemy.layers.shield, rem * (damageType === 'emp' ? 1.5 : 1.0));
    enemy.layers.shield = Math.max(0, enemy.layers.shield - absorbed);
    rem = Math.max(0, rem - absorbed / (damageType === 'emp' ? 1.5 : 1.0));
    shieldAbsorbed = absorbed > 0;
  }

  // 2. Ablative Ceramic Coating
  if (rem > 0 && enemy.layers.ceramic > 0) {
    const cerDmg = Math.min(enemy.layers.ceramic, rem * (damageType === 'fire' || damageType === 'energy' ? 0.65 : 1.0));
    enemy.layers.ceramic -= cerDmg;
    rem = Math.max(0, rem - cerDmg * 0.85);
  }

  // 3. Reactive Armor
  if (rem > 0 && enemy.layers.reactive > 0) {
    const reaDmg = Math.min(enemy.layers.reactive, rem * (1 - armorPen * 0.5));
    enemy.layers.reactive -= reaDmg;
    rem = Math.max(0, rem - reaDmg * 0.7);
  }

  // 4. Structural Steel (with Acid reaction & ricochet chance)
  if (rem > 0 && enemy.layers.steel > 0) {
    if (damageType === 'acid') {
      applyChemicalImpulse(state, enemy.x, enemy.y, 0, 'acid', 0.35, { enemy, hitsSteel: true });
    } else if (armorPen < 0.2 && (enemy.layers.steel / enemy.maxLayers.steel) > 0.6 && ((state.meta.tick + Math.round(enemy.x * 7)) % 5 === 0)) {
      ricocheted = true;
      rem *= 0.25;
    }
    const stDmg = Math.min(enemy.layers.steel, rem * (damageType === 'acid' ? 1.35 : 0.8));
    enemy.layers.steel -= stDmg;
    rem = Math.max(0, rem - stDmg * (1 - armorPen * 0.45));
  }

  // 5. Internal Hydraulics (damage slows speed/steering)
  if (rem > 0 && enemy.layers.hydraulics > 0) {
    enemy.layers.hydraulics = Math.max(0, enemy.layers.hydraulics - rem * 0.38);
  }

  // 6. Crew Morale suppression (panic/slow/retreat)
  const moraleHit = (damageType === 'sonic' ? 16 : damageType === 'fire' ? 12 : 6) * (effAmount / 20);
  enemy.layers.morale = Math.max(0, enemy.layers.morale - moraleHit);
  if (enemy.layers.morale < 25 && enemy.panicTimer <= 0) {
    enemy.panicTimer = 3.0;
  }

  // 7. Core HP
  if (rem > 0) {
    enemy.layers.coreHp = Math.max(0, enemy.layers.coreHp - rem);
  }

  recordDamageShare(state, damageType, effAmount);

  if (enemy.layers.coreHp <= 0) {
    enemy.dead = true;
    state.enemies.totalKills += 1;
    adjustResource(state, 'credits', enemy.bounty);
    if (enemy.layer === 'ground') {
      pushCorpsePile(state, Math.round(enemy.x), Math.round(enemy.y), 1);
    }
    emitEvent(state, 'enemy_killed', `${enemy.label} destroyed (+$${enemy.bounty}).`, 'good', getSectorLabel(enemy.x, enemy.y), { enemyId: enemy.id, type: enemy.type, bounty: enemy.bounty });
    return { killed: true, ricocheted, shieldAbsorbed, neutralHit: false };
  }

  return { killed: false, ricocheted, shieldAbsorbed, neutralHit: false };
}

function moveTowardHq(state, entity, speed, dt, reverse = false) {
  const gx = clamp(Math.round(entity.x), 0, GRID_SIZE - 1);
  const gy = clamp(Math.round(entity.y), 0, GRID_SIZE - 1);
  const idx = tileIndex(gx, gy);
  let dx = state.world.flowField.dirX[idx];
  let dy = state.world.flowField.dirY[idx];
  if (dx === 0 && dy === 0) {
    dx = Math.sign(state.hq.x - entity.x);
    dy = Math.sign(state.hq.y - entity.y);
  }
  if (reverse) {
    dx = -dx;
    dy = -dy;
  }
  const len = Math.hypot(dx, dy) || 1;
  entity.dirX = dx / len;
  entity.dirY = dy / len;
  entity.x = clamp(entity.x + entity.dirX * speed * dt, 0, GRID_SIZE - 1);
  entity.y = clamp(entity.y + entity.dirY * speed * dt, 0, GRID_SIZE - 1);
}

export function stepEnemies(state, dt) {
  initEnemies(state);
  const { enemies, hq, world } = state;

  // Wave countdown auto-start
  if (!enemies.spawnQueue.length && enemies.active.length === 0 && !state.meta.waveActive && state.meta.gameStatus === 'playing') {
    if (state.meta.waveTimer <= 0) {
      spawnWave(state, state.meta.wave);
    }
  }

  // Drain spawn queue
  for (let i = enemies.spawnQueue.length - 1; i >= 0; i--) {
    const item = enemies.spawnQueue[i];
    item.timeUntilSpawn -= dt;
    if (item.timeUntilSpawn <= 0) {
      spawnEnemy(state, item.type, item.opts);
      enemies.spawnQueue.splice(i, 1);
    }
  }

  // Periodic shared-road neutral traffic (gated by Tier 4 neutralsLawsuits)
  if (isUnlocked(state, 'neutralsLawsuits')) {
    enemies.neutralTimer -= dt;
    if (enemies.neutralTimer <= 0 && enemies.neutrals.length < 2) {
      enemies.neutralTimer = 28 + (state.meta.nextEntityId % 14);
      const pick = NEUTRAL_ENTITIES[state.meta.nextEntityId % NEUTRAL_ENTITIES.length];
      spawnNeutral(state, pick.id);
    }
  }

  // Move active enemies
  for (const e of enemies.active) {
    if (e.dead) continue;
    const tx = clamp(Math.round(e.x), 0, GRID_SIZE - 1);
    const ty = clamp(Math.round(e.y), 0, GRID_SIZE - 1);
    const t0 = getTile(world, tx, ty, 0);

    // Subterranean sappers awaken on high-dB towers nearby
    if (e.layer === 'subterranean' && !e.awakened) {
      if (t0 && t0.noiseDb > 82) {
        e.awakened = true;
        emitEvent(state, 'sapper_awakened', `Subterranean Sapper awakened by ${t0.noiseDb.toFixed(0)} dB noise at (${tx},${ty})!`, 'warn', t0.sector, { enemyId: e.id });
      }
      continue;
    }

    const hydroFactor = e.maxLayers.hydraulics > 0 ? clamp(0.4 + 0.6 * (e.layers.hydraulics / e.maxLayers.hydraulics), 0.35, 1.0) : 1.0;
    const terrainFactor = e.layer === 'ground' && t0 ? clamp(1.0 / Math.max(0.8, t0.moveCost * 0.85), 0.42, 1.15) : 1.0;
    const panic = e.panicTimer > 0;
    if (panic) e.panicTimer = Math.max(0, e.panicTimer - dt);
    const effSpeed = e.baseSpeed * hydroFactor * terrainFactor * (panic ? 0.55 : 1.0);

    if (e.layer === 'air') {
      const dx = hq.x - e.x;
      const dy = hq.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.dirX = dx / d;
      e.dirY = dy / d;
      e.x += e.dirX * effSpeed * dt;
      e.y += e.dirY * effSpeed * dt;
      if (e.type === 'bomber_glider') {
        e.chaffTimer -= dt;
        if (e.chaffTimer <= 0) {
          e.chaffTimer = 5;
          applyChemicalImpulse(state, e.x, e.y, 2, 'chaff', 0.65);
        }
      }
    } else if (e.layer === 'subterranean') {
      const dx = hq.x - e.x;
      const dy = hq.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.dirX = dx / d;
      e.dirY = dy / d;
      e.x += e.dirX * effSpeed * dt;
      e.y += e.dirY * effSpeed * dt;
    } else {
      moveTowardHq(state, e, effSpeed, dt, panic);
      // Ice + Heavy unit traction loss
      if (t0 && (t0.surface === 'ice' || t0.ice > 0.45) && e.weightTons >= 16 && !e.adaptationGears.includes('spiked_treads')) {
        if (state.meta.tick % 60 === 0) {
          triggerReaction(state, 'ice_heavy', tx, ty, 0, { enemy: e });
        }
      }
    }

    if (Math.hypot(e.x - hq.x, e.y - hq.y) <= 0.75) {
      const dmg = Math.max(15, Math.round(e.weightTons * 2.5));
      hq.integrity = Math.max(0, hq.integrity - dmg);
      e.reachedHq = true;
      e.dead = true;
      emitEvent(state, 'hq_hit', `${e.label} breached HQ for ${dmg} integrity! (${Math.round(hq.integrity)}/${hq.maxIntegrity})`, 'crit', 'HQ', { dmg, integrity: hq.integrity });
      if (hq.integrity <= 0 && state.meta.gameStatus === 'playing') {
        state.meta.gameStatus = 'defeat';
        state.meta.defeatReason = 'HQ Integrity reached 0';
      }
    }
  }

  enemies.active = enemies.active.filter((e) => !e.dead);

  // Move neutral shared-road entities
  for (const n of enemies.neutrals) {
    moveTowardHq(state, n, n.speed, dt, false);
    if (Math.hypot(n.x - hq.x, n.y - hq.y) <= 0.85) {
      n.reachedHq = true;
    }
  }
  enemies.neutrals = enemies.neutrals.filter((n) => !n.reachedHq);

  // Detect wave clear -> cross-wave adaptation -> next wave / victory (bureaucracy.js validates solvency/reactor)
  if (state.meta.waveActive && enemies.spawnQueue.length === 0 && enemies.active.length === 0 && state.meta.gameStatus === 'playing') {
    state.meta.waveActive = false;
    state.meta.wavesCleared = Math.max(state.meta.wavesCleared || 0, state.meta.wave);
    analyzeWaveAdaptation(state);
    if (state.meta.wave >= MAX_WAVES && !state.meta.endlessMode) {
      emitEvent(state, 'wave_final_cleared', `Wave ${MAX_WAVES} cleared! Awaiting solvency & compliance sign-off.`, 'good', 'HQ');
    } else {
      state.meta.wave += 1;
      state.meta.waveTimer = 28;
      emitEvent(state, 'wave_cleared', `Wave ${state.meta.wave - 1} cleared! Next wave in ${state.meta.waveTimer}s.`, 'good', 'HQ', { nextWave: state.meta.wave });
      evaluateWaveUnlocks(state);
    }
  }
}
