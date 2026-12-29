// src/sim/chemistry.js — All 10 live chemical/environmental reactions, wind drift, fire/smoke/gas, runoff, and corrosion.
import { GRID_SIZE, REACTIONS } from '../config/data.js';
import { getTile, inBounds, tileIndex } from './world.js';
import { emitEvent } from './logistics.js';
import { isUnlocked } from './unlocks.js';

const NEIGHBORS_4 = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 }
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function ensureTileChemFields(t) {
  if (typeof t.oil !== 'number') t.oil = 0;
  if (typeof t.fire !== 'number') t.fire = 0;
  if (typeof t.acid !== 'number') t.acid = 0;
  if (typeof t.gas !== 'number') t.gas = 0;
  if (typeof t.smoke !== 'number') t.smoke = 0;
  if (typeof t.steam !== 'number') t.steam = 0;
  if (typeof t.cryo !== 'number') t.cryo = 0;
  if (typeof t.flammableGas !== 'number') t.flammableGas = 0;
  if (typeof t.chaff !== 'number') t.chaff = 0;
  if (typeof t.craterDepth !== 'number') t.craterDepth = 0;
  if (typeof t.foundationCracked !== 'boolean') t.foundationCracked = false;
  if (typeof t.coolantPuddle !== 'number') t.coolantPuddle = 0;
}

function pushEffect(state, type, x, y, z, color, durationSec = 0.9, radius = 1.0, extra = {}) {
  if (!Array.isArray(state.chemistry.activeEffects)) state.chemistry.activeEffects = [];
  state.chemistry.activeEffects.push({
    id: state.meta.nextEntityId++,
    type,
    x,
    y,
    z,
    color,
    radius,
    life: durationSec,
    maxLife: durationSec,
    ...extra
  });
  if (state.chemistry.activeEffects.length > 60) {
    state.chemistry.activeEffects.splice(0, state.chemistry.activeEffects.length - 60);
  }
}

export function initChemistry(state) {
  if (!state.chemistry || typeof state.chemistry !== 'object') {
    state.chemistry = {};
  }
  if (!Array.isArray(state.chemistry.hazards)) state.chemistry.hazards = [];
  if (!Array.isArray(state.chemistry.activeEffects)) state.chemistry.activeEffects = [];
  if (!state.chemistry.reactionCounts || typeof state.chemistry.reactionCounts !== 'object') {
    state.chemistry.reactionCounts = {};
  }
  for (const r of REACTIONS) {
    if (typeof state.chemistry.reactionCounts[r.id] !== 'number') {
      state.chemistry.reactionCounts[r.id] = 0;
    }
  }
  if (typeof state.chemistry.miasmaMoralePenalty !== 'number') state.chemistry.miasmaMoralePenalty = 0;
  if (typeof state.chemistry.diseaseRisk !== 'boolean') state.chemistry.diseaseRisk = false;

  for (const layer of state.world.layers) {
    for (const t of layer) {
      ensureTileChemFields(t);
    }
  }
}

function damageStructuresNear(state, x, y, z, radius, damage) {
  const hit = [];
  for (const s of state.structures) {
    if (s.z !== z || s.type === 'hq_bunker') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d <= radius) {
      const dmg = damage * (1 - (d / (radius + 0.5)) * 0.45);
      s.hp = Math.max(0, s.hp - dmg);
      hit.push(s);
    }
  }
  return hit;
}

function damageEnemiesNear(state, x, y, radius, damage, damageType = 'fire') {
  const enemies = state.enemies?.active;
  if (!Array.isArray(enemies)) return 0;
  let count = 0;
  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d <= radius) {
      const mult = 1 - (d / (radius + 0.6)) * 0.4;
      e.layers.coreHp = Math.max(0, e.layers.coreHp - damage * mult);
      if (damageType === 'emp' && e.layers.hydraulics > 0) {
        e.layers.hydraulics = Math.max(0, e.layers.hydraulics - 12);
      }
      if (e.layers.coreHp <= 0) e.dead = true;
      count += 1;
    }
  }
  return count;
}

// Execute any of the 10 active chemical/environmental reactions
export function triggerReaction(state, reactionId, x, y, z = 0, context = {}) {
  initChemistry(state);
  if (!isUnlocked(state, 'chemistryReactions')) {
    return { ok: false, gated: true, reason: 'Chemistry reactions unlock at Tier 3 (Wave 6)' };
  }
  const cx = clamp(Math.round(x), 0, GRID_SIZE - 1);
  const cy = clamp(Math.round(y), 0, GRID_SIZE - 1);
  const cz = clamp(Math.round(z), -1, 2);
  const t = getTile(state.world, cx, cy, cz);
  const t0 = getTile(state.world, cx, cy, 0);
  const tm1 = getTile(state.world, cx, cy, -1);
  const t1 = getTile(state.world, cx, cy, 1);
  const t2 = getTile(state.world, cx, cy, 2);
  if (!t || !t0 || !tm1 || !t1 || !t2) return { ok: false, reason: 'Out of bounds' };

  state.chemistry.reactionCounts[reactionId] = (state.chemistry.reactionCounts[reactionId] || 0) + 1;
  const sector = t0.sector;

  switch (reactionId) {
    case 'water_electricity': {
      // 1. Chain Shock arc across up to 4 connected wet/water/puddle tiles
      const visited = new Set([`${cx},${cy}`]);
      const queue = [{ x: cx, y: cy }];
      const shocked = [];
      while (queue.length > 0 && shocked.length < 4) {
        const cur = queue.shift();
        shocked.push(cur);
        for (const nb of NEIGHBORS_4) {
          const nx = cur.x + nb.dx;
          const ny = cur.y + nb.dy;
          const key = `${nx},${ny}`;
          if (!inBounds(nx, ny, 0) || visited.has(key)) continue;
          const nt = getTile(state.world, nx, ny, 0);
          if (nt && (nt.surface === 'water' || nt.moisture > 0.55 || nt.coolantPuddle > 0.15)) {
            visited.add(key);
            queue.push({ x: nx, y: ny });
          }
        }
      }
      let enemiesHit = 0;
      let shorted = 0;
      for (const p of shocked) {
        enemiesHit += damageEnemiesNear(state, p.x, p.y, 0.85, 22, 'emp');
        pushEffect(state, 'chain_shock', p.x, p.y, 0, '#38bdf8', 0.65, 0.8, { toX: cx, toY: cy });
        const st = state.structures.find((s) => s.x === p.x && s.y === p.y && s.z === 0);
        if (st && st.powerDrawKw > 0) {
          const reg = st.meta?.regulator || 'direct_tap';
          if (reg !== 'isolated_ups' && reg !== 'surge_arrestor') {
            st.meta = st.meta || {};
            st.meta.biosRebootTimer = Math.max(st.meta.biosRebootTimer || 0, 10);
            shorted += 1;
          }
        }
      }
      emitEvent(state, 'chem_water_electricity', `Chain Shock arced across ${shocked.length} wet tiles (${enemiesHit} enemies, ${shorted} shorted).`, 'warn', sector, { x: cx, y: cy, shocked: shocked.length, shorted });
      return { ok: true, reactionId, shocked: shocked.length, enemiesHit, shorted };
    }

    case 'oil_fire': {
      // 2. Infernal Blaze + dense Black Smoke + upward thermal wind
      t0.oil = Math.max(0, t0.oil - 0.6);
      t0.fire = 1.0;
      t0.tempC = Math.max(t0.tempC, 220);
      t2.smoke = 1.0;
      t2.pollution = 1.0;
      t2.windVy = clamp(t2.windVy - 1.8, -10, 10);
      damageEnemiesNear(state, cx, cy, 1.3, 28, 'fire');
      damageStructuresNear(state, cx, cy, 0, 1.1, 14);
      pushEffect(state, 'blaze', cx, cy, 0, '#f97316', 1.4, 1.3);
      emitEvent(state, 'chem_oil_fire', `Infernal Blaze ignited at (${cx},${cy})! Black smoke blinding optics.`, 'warn', sector, { x: cx, y: cy });
      return { ok: true, reactionId, smoke: t2.smoke, fire: t0.fire };
    }

    case 'acid_steel': {
      // 3. Corrosion Gas plume melting enemy steel armor & adjacent player belts/barrels
      t0.acid = clamp(t0.acid + 0.35, 0, 1);
      t0.gas = clamp(t0.gas + 0.55, 0, 1);
      t0.pollution = clamp(t0.pollution + 0.5, 0, 1);
      t2.smoke = clamp(t2.smoke + 0.35, 0, 1);
      if (context.enemy && context.enemy.layers) {
        context.enemy.layers.steel = Math.max(0, context.enemy.layers.steel - 18);
      }
      let corroded = 0;
      for (const s of state.structures) {
        if (s.z === 0 && Math.hypot(s.x - cx, s.y - cy) <= 1.5 && (s.type === 'conveyor' || s.type === 'basic_turret' || s.type === 'pipe')) {
          s.hp = Math.max(10, s.hp - 12);
          corroded += 1;
        }
      }
      if (Array.isArray(state.towers)) {
        for (const tw of state.towers) {
          if (tw.z === 0 && Math.hypot(tw.x - cx, tw.y - cy) <= 1.5) {
            tw.durability = Math.max(0, tw.durability - 10);
          }
        }
      }
      pushEffect(state, 'acid_plume', cx, cy, 0, '#a3e635', 1.1, 1.4);
      emitEvent(state, 'chem_acid_steel', `Corrosion Gas plume at (${cx},${cy}) melted armor & ${corroded} structures.`, 'warn', sector, { x: cx, y: cy, corroded });
      return { ok: true, reactionId, corroded };
    }

    case 'cryo_fire': {
      // 4. Thermal Shock Shatter (burst damage + ceramic shrapnel)
      t0.fire = 0;
      t0.cryo = 0;
      t0.steam = clamp(t0.steam + 0.85, 0, 1);
      t2.smoke = clamp(t2.smoke + 0.35, 0, 1);
      const hit = damageEnemiesNear(state, cx, cy, 1.6, 38, 'kinetic');
      damageStructuresNear(state, cx, cy, 0, 1.5, 16);
      t0.debris = Math.min(20, t0.debris + 1);
      pushEffect(state, 'thermal_shock', cx, cy, 0, '#67e8f9', 0.9, 1.6);
      emitEvent(state, 'chem_cryo_fire', `Thermal Shock Shatter at (${cx},${cy}) hit ${hit} enemies with shrapnel!`, 'warn', sector, { x: cx, y: cy, enemiesHit: hit });
      return { ok: true, reactionId, enemiesHit: hit };
    }

    case 'ice_heavy': {
      // 5. Traction Loss skid on Ice for heavy units
      let rammed = 0;
      if (context.enemy) {
        const e = context.enemy;
        const skidX = clamp(Math.round(e.x + (e.dirX || 1)), 0, GRID_SIZE - 1);
        const skidY = clamp(Math.round(e.y + (e.dirY || 0)), 0, GRID_SIZE - 1);
        e.x = skidX;
        e.y = skidY;
        const st = state.structures.find((s) => s.x === skidX && s.y === skidY && s.z === 0);
        if (st && st.type !== 'hq_bunker') {
          st.hp = Math.max(0, st.hp - 18);
          rammed = 1;
        }
      }
      pushEffect(state, 'skid', cx, cy, 0, '#bae6fd', 0.7, 0.9);
      emitEvent(state, 'chem_ice_heavy', `Heavy unit lost traction on ice at (${cx},${cy})${rammed ? ' and rammed structure!' : '.'}`, 'info', sector, { x: cx, y: cy, rammed });
      return { ok: true, reactionId, rammed };
    }

    case 'smoke_laser': {
      // 6. Beam scattering reducing DPS & wasting power
      const smokeAmt = Math.max(0.25, t2.smoke, t0.smoke, t0.steam * 0.7);
      const dpsMult = clamp(1.0 - smokeAmt * 0.65, 0.25, 0.9);
      const extraPowerKw = Number((smokeAmt * 6).toFixed(1));
      pushEffect(state, 'beam_scatter', cx, cy, 0, '#94a3b8', 0.45, 0.7);
      return { ok: true, reactionId, dpsMult, extraPowerKw };
    }

    case 'gas_spark': {
      // 7. Fuel-Air Detonation -> permanent Crater + debris + repathing
      t0.flammableGas = 0;
      t0.gas = Math.max(0, t0.gas - 0.5);
      t0.surface = 'crater';
      t0.craterDepth = 1.0;
      t0.debris = Math.min(20, t0.debris + 4);
      t0.walkable = true;
      t0.moveCost = 2.2;
      t0.fire = Math.max(t0.fire, 0.55);
      t2.smoke = clamp(t2.smoke + 0.85, 0, 1);
      const hit = damageEnemiesNear(state, cx, cy, 2.2, 65, 'fire');
      damageStructuresNear(state, cx, cy, 0, 2.0, 38);
      state.world.flowField.dirty = true;
      pushEffect(state, 'fuel_air_blast', cx, cy, 0, '#fb7185', 1.2, 2.2);
      emitEvent(state, 'chem_gas_spark', `FUEL-AIR DETONATION at (${cx},${cy})! Permanent crater formed; ${hit} enemies blasted.`, 'crit', sector, { x: cx, y: cy, enemiesHit: hit });
      return { ok: true, reactionId, cratered: true, enemiesHit: hit };
    }

    case 'rain_acid': {
      // 8. Diluted Acid Runoff downhill & seepage to Z=-1 groundwater
      const acidAmt = Math.max(0.2, t0.acid);
      let seeped = 0;
      tm1.acid = clamp(tm1.acid + acidAmt * 0.45, 0, 1);
      tm1.pollution = clamp(tm1.pollution + acidAmt * 0.4, 0, 1);
      seeped += 1;
      for (const nb of NEIGHBORS_4) {
        const nt = getTile(state.world, cx + nb.dx, cy + nb.dy, 0);
        if (nt && nt.elevation <= t0.elevation) {
          nt.acid = clamp(nt.acid + acidAmt * 0.25, 0, 1);
          nt.moisture = clamp(nt.moisture + 0.15, 0, 1);
        }
      }
      t0.acid = Math.max(0, t0.acid * 0.65);
      pushEffect(state, 'acid_runoff', cx, cy, 0, '#bef264', 0.8, 1.1);
      emitEvent(state, 'chem_rain_acid', `Acid rain runoff seeped into Z-1 groundwater beneath (${cx},${cy}).`, 'warn', sector, { x: cx, y: cy, zm1Acid: tm1.acid });
      return { ok: true, reactionId, seeped, zm1Acid: tm1.acid };
    }

    case 'sonic_cracked': {
      // 9. Structural Collapse breaking cracked concrete foundations & Z=+1 bridges
      let collapsedBridge = false;
      if (t0.foundation === 'cured_concrete' || t0.foundation === 'wet_concrete' || t0.foundation === 'wood' || t0.foundationCracked) {
        t0.foundationCracked = true;
        t0.debris = Math.min(20, t0.debris + 3);
      }
      if (t1.surface === 'bridge_span' || t1.surface === 'scaffolding' || t1.surface === 'sniper_deck') {
        t1.surface = 'air';
        t1.walkable = false;
        t1.moveCost = 99;
        t0.debris = Math.min(20, t0.debris + 5);
        collapsedBridge = true;
        state.world.flowField.dirty = true;
      }
      damageStructuresNear(state, cx, cy, 0, 1.0, 35);
      pushEffect(state, 'collapse', cx, cy, collapsedBridge ? 1 : 0, '#c084fc', 1.0, 1.3);
      emitEvent(state, 'chem_sonic_cracked', `Sonic resonance collapsed ${collapsedBridge ? 'Z+1 bridge span' : 'cracked foundation'} at (${cx},${cy})!`, 'crit', sector, { x: cx, y: cy, collapsedBridge });
      return { ok: true, reactionId, collapsedBridge };
    }

    case 'corpse_heat': {
      // 10. Unburned Corpses + Heat -> Miasma Cloud (morale/disease penalty for Phase 4)
      const count = Math.max(1, t0.corpses);
      t0.gas = clamp(t0.gas + 0.16 * count, 0, 1);
      t0.pollution = clamp(t0.pollution + 0.14 * count, 0, 1);
      t2.smoke = clamp(t2.smoke + 0.12, 0, 1);
      state.chemistry.miasmaMoralePenalty = clamp(state.chemistry.miasmaMoralePenalty + 4 * count, 0, 50);
      state.chemistry.diseaseRisk = true;
      pushEffect(state, 'miasma', cx, cy, 0, '#84cc16', 1.2, 1.2);
      emitEvent(state, 'chem_corpse_heat', `Miasma cloud erupted from ${count} decaying corpses at (${cx},${cy})! Morale -${state.chemistry.miasmaMoralePenalty}.`, 'warn', sector, { x: cx, y: cy, count });
      return { ok: true, reactionId, miasmaPenalty: state.chemistry.miasmaMoralePenalty };
    }

    default:
      return { ok: false, reason: `Unknown reaction: ${reactionId}` };
  }
}

export function applyChemicalImpulse(state, x, y, z = 0, chemical = 'fire', amount = 0.4, context = {}) {
  initChemistry(state);
  const t = getTile(state.world, Math.round(x), Math.round(y), z);
  if (!t) return null;
  ensureTileChemFields(t);
  const t2 = getTile(state.world, Math.round(x), Math.round(y), 2);

  if (chemical === 'oil') {
    t.oil = clamp(t.oil + amount, 0, 1);
    if (t.fire > 0.1) return triggerReaction(state, 'oil_fire', x, y, z, context);
  } else if (chemical === 'fire') {
    t.fire = clamp(t.fire + amount, 0, 1);
    if (t.oil > 0.1) return triggerReaction(state, 'oil_fire', x, y, z, context);
    if (t.cryo > 0.1) return triggerReaction(state, 'cryo_fire', x, y, z, context);
    if (t.flammableGas > 0.1) return triggerReaction(state, 'gas_spark', x, y, z, context);
  } else if (chemical === 'cryo') {
    t.cryo = clamp(t.cryo + amount, 0, 1);
    if (t.fire > 0.1) return triggerReaction(state, 'cryo_fire', x, y, z, context);
  } else if (chemical === 'acid') {
    t.acid = clamp(t.acid + amount, 0, 1);
    if (context.hitsSteel || context.enemy) return triggerReaction(state, 'acid_steel', x, y, z, context);
    if (state.world.weather.type === 'rain' || state.world.weather.type === 'acid_rain') {
      return triggerReaction(state, 'rain_acid', x, y, z, context);
    }
  } else if (chemical === 'spark' || chemical === 'electricity' || chemical === 'emp') {
    if (t.flammableGas > 0.15) return triggerReaction(state, 'gas_spark', x, y, z, context);
    if (t.surface === 'water' || t.moisture > 0.55 || t.coolantPuddle > 0.15) {
      return triggerReaction(state, 'water_electricity', x, y, z, context);
    }
  } else if (chemical === 'flammable_gas' || chemical === 'gas') {
    t.flammableGas = clamp(t.flammableGas + amount, 0, 1);
    t.gas = clamp(t.gas + amount * 0.6, 0, 1);
    if (t.fire > 0.15) return triggerReaction(state, 'gas_spark', x, y, z, context);
  } else if (chemical === 'sonic') {
    if (t.foundationCracked || t.foundation === 'wet_concrete' || t.foundation === 'wood' || getTile(state.world, Math.round(x), Math.round(y), 1)?.surface === 'bridge_span') {
      return triggerReaction(state, 'sonic_cracked', x, y, z, context);
    }
  } else if (chemical === 'smoke' && t2) {
    t2.smoke = clamp(t2.smoke + amount, 0, 1);
  } else if (chemical === 'chaff' && t2) {
    t2.chaff = clamp(t2.chaff + amount, 0, 1);
  }
  return null;
}

export function stepChemistry(state, dt) {
  initChemistry(state);
  const effects = state.chemistry.activeEffects;
  for (let i = effects.length - 1; i >= 0; i--) {
    effects[i].life -= dt;
    if (effects[i].life <= 0) effects.splice(i, 1);
  }
  if (!isUnlocked(state, 'chemistryReactions')) return;

  // Throttle full grid chemistry diffusion to 2 Hz for clean 60 FPS
  if (state.meta.tick % 30 !== 0) return;
  const stepDt = dt * 30;
  const z0 = state.world.layers[1];
  const z2 = state.world.layers[3];
  const raining = state.world.weather.type === 'rain' || state.world.weather.type === 'acid_rain';
  let miasmaSources = 0;

  for (let i = 0; i < z0.length; i++) {
    const t0 = z0[i];
    const t2 = z2[i];
    ensureTileChemFields(t0);
    ensureTileChemFields(t2);

    // Passive Oil + Fire
    if (t0.oil > 0.1 && t0.fire > 0.1) {
      triggerReaction(state, 'oil_fire', t0.x, t0.y, 0);
    }

    // Rain + Acid runoff
    if (raining && t0.acid > 0.2) {
      triggerReaction(state, 'rain_acid', t0.x, t0.y, 0);
    }

    // Fire burn/spread/extinguish
    if (t0.fire > 0.02) {
      const extRate = raining ? 0.22 : (t0.surface === 'water' ? 0.6 : 0.06);
      t0.fire = Math.max(0, t0.fire - extRate * stepDt);
      t2.smoke = clamp(t2.smoke + t0.fire * 0.15 * stepDt, 0, 1);
      if (t0.fire > 0.5) {
        damageEnemiesNear(state, t0.x, t0.y, 0.7, 6 * stepDt, 'fire');
      }
    }

    // Fade transient gases/steam/cryo/chaff
    t0.steam = Math.max(0, t0.steam - 0.04 * stepDt);
    t0.cryo = Math.max(0, t0.cryo - 0.05 * stepDt);
    t0.gas = Math.max(0, t0.gas - 0.015 * stepDt);
    t0.flammableGas = Math.max(0, t0.flammableGas - 0.012 * stepDt);
    t2.chaff = Math.max(0, t2.chaff - 0.03 * stepDt);

    // Drift chaff & steam along Z=+2 wind velocity
    if (t2.chaff > 0.03) {
      const ax = clamp(t0.x + Math.round(Math.sign(t2.windVx)), 0, GRID_SIZE - 1);
      const ay = clamp(t0.y + Math.round(Math.sign(t2.windVy)), 0, GRID_SIZE - 1);
      const target2 = z2[tileIndex(ax, ay)];
      if (target2 && target2 !== t2) {
        const move = t2.chaff * 0.18;
        t2.chaff -= move;
        target2.chaff = clamp(target2.chaff + move, 0, 1);
      }
    }

    if (t0.corpses > 0) {
      miasmaSources += t0.corpses;
      if (t0.tempC > 26 && state.meta.tick % 300 === 0) {
        triggerReaction(state, 'corpse_heat', t0.x, t0.y, 0);
      }
    }
  }

  state.chemistry.miasmaMoralePenalty = clamp(miasmaSources * 2.5, 0, 50);
  state.chemistry.diseaseRisk = miasmaSources >= 3;
}
