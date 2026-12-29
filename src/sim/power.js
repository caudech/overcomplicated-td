// src/sim/power.js — 3-phase AC/DC grid, I^2*R voltage drops, breakers, 4 generator types, nuclear reactor, battery, and network bandwidth.
import {
  GRID_SIZE,
  SEASONS,
  WEATHER_TYPES
} from '../config/data.js';
import { getTile, tileIndex } from './world.js';
import { adjustResource, emitEvent } from './logistics.js';
import { isInGrace, isUnlocked } from './unlocks.js';

const SECTOR_META = {
  A: { label: 'Sector A (North)', ratingKw: 120 },
  B: { label: 'Sector B (Central)', ratingKw: 120 },
  C: { label: 'Sector C (HQ)', ratingKw: 160 }
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function getPowerSectorId(x, y) {
  if (y < 8) return 'A';
  if (y < 16) return 'B';
  return 'C';
}

function getStructureById(state, id) {
  return state.structures.find((s) => s.id === id) || null;
}

export function initPowerGrid(state) {
  if (!state.power || typeof state.power !== 'object') {
    state.power = {};
  }
  if (!state.power.sectors) state.power.sectors = {};
  for (const id of ['A', 'B', 'C']) {
    const existing = state.power.sectors[id] || {};
    state.power.sectors[id] = {
      label: existing.label || SECTOR_META[id].label,
      breakerTripped: Boolean(existing.breakerTripped),
      tripReason: existing.tripReason || null,
      ratingKw: existing.ratingKw || SECTOR_META[id].ratingKw,
      phaseLoad: existing.phaseLoad || { A: 0, B: 0, C: 0 },
      totalLoadKw: existing.totalLoadKw || 0,
      imbalancePct: existing.imbalancePct || 0,
      voltage: typeof existing.voltage === 'number' ? existing.voltage : 1.0,
      autoRelay: Boolean(existing.autoRelay),
      autoResetTimer: existing.autoResetTimer || 0
    };
  }
  if (!Array.isArray(state.power.consumers)) state.power.consumers = [];
  if (!Array.isArray(state.power.spikes)) state.power.spikes = [];
  if (typeof state.power.batteryMaxKwh !== 'number') state.power.batteryMaxKwh = 200;
  if (typeof state.power.generationKw !== 'number') state.power.generationKw = 0;
  if (typeof state.power.demandKw !== 'number') state.power.demandKw = 0;
  if (typeof state.power.imbalancePct !== 'number') state.power.imbalancePct = 0;
  if (typeof state.power.brownoutActive !== 'boolean') state.power.brownoutActive = false;
  if (typeof state.power.carbonEmissions !== 'number') state.power.carbonEmissions = 0;

  if (!state.power.reactor) {
    state.power.reactor = {
      built: false,
      controlRodPct: 75,
      coolantValvePct: 50,
      coreTempC: 310,
      xenonPoison: 0,
      meltdownTimer: 0,
      scrammed: false,
      outputKw: 0,
      x: null,
      y: null
    };
  } else {
    if (typeof state.power.reactor.outputKw !== 'number') state.power.reactor.outputKw = 0;
    const nStruct = state.structures.find((s) => s.type === 'nuclear_reactor');
    if (nStruct) {
      state.power.reactor.built = true;
      state.power.reactor.x = nStruct.x;
      state.power.reactor.y = nStruct.y;
    }
  }

  if (!state.power.network) {
    state.power.network = {
      capacityMbps: state.resources.bandwidthMbps || 120,
      usedMbps: 0,
      packetLossPct: 0,
      solarFlareDisrupted: false
    };
  }

  // Ensure every structure has a powerSectorId and valid meta
  for (const s of state.structures) {
    if (!s.powerSectorId) s.powerSectorId = getPowerSectorId(s.x, s.y);
    if (!s.meta) s.meta = {};
    if (typeof s.meta.biosRebootTimer !== 'number') s.meta.biosRebootTimer = 0;
    if (typeof s.meta.dust !== 'number') s.meta.dust = 0;
    if (typeof s.meta.bladesSheared !== 'boolean') s.meta.bladesSheared = false;
    if (typeof s.meta.braked !== 'boolean') s.meta.braked = false;
  }
}

// Phase 3+ hook to attach dynamic electrical loads
export function registerPowerConsumer(state, spec) {
  if (!spec || !spec.id) return false;
  if (!Array.isArray(state.power.consumers)) state.power.consumers = [];
  const idx = state.power.consumers.findIndex((c) => c.id === spec.id);
  const entry = {
    id: spec.id,
    structureId: spec.structureId || null,
    sectorId: spec.sectorId || 'B',
    phase: spec.phase || 'A',
    drawKw: Number(spec.drawKw || 0),
    bandwidthMbps: Number(spec.bandwidthMbps || 0)
  };
  if (idx >= 0) state.power.consumers[idx] = entry;
  else state.power.consumers.push(entry);
  return true;
}

export function unregisterPowerConsumer(state, id) {
  if (!Array.isArray(state.power.consumers)) return false;
  const before = state.power.consumers.length;
  state.power.consumers = state.power.consumers.filter((c) => c.id !== id);
  return state.power.consumers.length !== before;
}

// Transient high-draw spike (e.g. coilgun/plasma/turret firing)
export function triggerPowerSpike(state, structureId, extraKw, durationSec = 0.8) {
  const s = structureId ? getStructureById(state, structureId) : null;
  const sectorId = s ? (s.powerSectorId || getPowerSectorId(s.x, s.y)) : 'B';
  const phase = s?.powerPhase || 'C';
  state.power.spikes.push({
    id: `spk_${state.meta.nextEntityId++}`,
    structureId: structureId || null,
    sectorId,
    phase,
    extraKw: Math.max(0, extraKw),
    remainingSec: Math.max(0.1, durationSec)
  });
}

export function assignPhase(state, structureId, phase) {
  if (!['A', 'B', 'C'].includes(phase)) return false;
  const s = getStructureById(state, structureId);
  if (!s) return false;
  s.powerPhase = phase;
  const tile = getTile(state.world, s.x, s.y, s.z);
  if (tile) tile.powerPhase = phase;
  emitEvent(state, 'phase_assigned', `${s.label} reassigned to Phase ${phase}.`, 'info', s.sector, { structureId, phase });
  return true;
}

export function resetBreaker(state, sectorId) {
  const sec = state.power.sectors[sectorId];
  if (!sec) return false;
  sec.breakerTripped = false;
  sec.tripReason = null;
  sec.autoResetTimer = 0;
  emitEvent(state, 'breaker_reset', `${sec.label} breaker manually reset.`, 'good', `SEC-${sectorId}`, { sectorId });
  return true;
}

export function cleanSolarArray(state, structureId) {
  const s = getStructureById(state, structureId);
  if (!s || s.type !== 'solar_array') return false;
  if (!s.meta) s.meta = {};
  s.meta.dust = 0;
  emitEvent(state, 'solar_cleaned', `${s.label} dust buildup cleaned (100% transmittance).`, 'good', s.sector, { structureId });
  return true;
}

export function setReactorControls(state, { controlRodPct, coolantValvePct } = {}) {
  const r = state.power.reactor;
  if (typeof controlRodPct === 'number') {
    r.controlRodPct = clamp(controlRodPct, 0, 100);
    if (r.controlRodPct < 95 && r.coreTempC < 700) r.scrammed = false;
  }
  if (typeof coolantValvePct === 'number') {
    r.coolantValvePct = clamp(coolantValvePct, 0, 100);
  }
  return { controlRodPct: r.controlRodPct, coolantValvePct: r.coolantValvePct };
}

export function triggerScram(state) {
  if (!isUnlocked(state, 'nuclearReactor')) return false;
  const r = state.power.reactor;
  r.controlRodPct = 100;
  r.coolantValvePct = 100;
  r.scrammed = true;
  r.xenonPoison = Math.min(100, r.xenonPoison + 35);
  emitEvent(state, 'reactor_scram', 'EMERGENCY SCRAM: Control rods dropped to 100%, coolant valves wide open!', 'crit', 'NUC', { coreTempC: r.coreTempC });
  return true;
}

function executeMeltdown(state) {
  const r = state.power.reactor;
  const rx = r.x ?? 14;
  const ry = r.y ?? 14;
  const z0 = state.world.layers[1];
  const zm1 = state.world.layers[0];
  const z2 = state.world.layers[3];

  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const dist = Math.hypot(dx, dy);
      if (dist > 3.1) continue;
      const nx = rx + dx;
      const ny = ry + dy;
      if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
      const idx = tileIndex(nx, ny);
      const t0 = z0[idx];
      const tm1 = zm1[idx];
      const t2 = z2[idx];

      t0.surface = 'crater';
      t0.craterDepth = 1.0;
      t0.debris = Math.min(10, t0.debris + 6);
      t0.acid = 0.9;
      t0.gas = 1.0;
      t0.pollution = 1.0;
      t0.tempC = Math.max(t0.tempC, 420 - dist * 75);
      t0.fire = dist < 1.8 ? 1.0 : 0.45;
      t0.walkable = true;
      t0.moveCost = 2.6;

      tm1.surface = 'geothermal_vent';
      tm1.tempC = Math.max(tm1.tempC, 500 - dist * 80);
      tm1.acid = 0.95;
      tm1.gas = 1.0;
      tm1.pollution = 1.0;

      t2.smoke = 1.0;
      t2.pollution = 1.0;
    }
  }

  // Destroy structures within meltdown radius
  const surviving = [];
  for (const s of state.structures) {
    if (Math.hypot(s.x - rx, s.y - ry) <= 3.1 && s.type !== 'hq_bunker') {
      const tile = getTile(state.world, s.x, s.y, s.z);
      if (tile) tile.structureId = null;
      continue;
    }
    surviving.push(s);
  }
  state.structures = surviving;
  r.built = false;
  r.outputKw = 0;
  state.world.flowField.dirty = true;
  state.meta.gameStatus = 'defeat';
  state.meta.defeatReason = 'Nuclear Reactor Meltdown breached containment';
  emitEvent(state, 'reactor_meltdown', `NUCLEAR MELTDOWN at (${rx},${ry})! Z=0 and Z=-1 destroyed within 3-tile radius.`, 'crit', 'NUC', { x: rx, y: ry });
}

function stepGenerators(state, dt) {
  const weather = WEATHER_TYPES[state.world.weather.type] || WEATHER_TYPES.clear;
  const season = SEASONS[state.world.time.seasonIndex] || SEASONS[0];
  const sun = state.world.time.sunlight;
  const z2 = state.world.layers[3];
  const hasWindBrakeTech = Boolean(state.tech?.unlocked?.includes('grd_windbrake'));
  let totalGenKw = 0;
  const activeGenerators = [];

  for (const s of state.structures) {
    if (!s.meta) s.meta = {};
    if (s.type === 'diesel_gen') {
      if (s.active && (s.meta.fuelCount || 0) > 0) {
        if (isUnlocked(state, 'powerGrid3Phase')) {
          const fuelBurn = dt * 0.14;
          s.meta.fuelCount = Math.max(0, s.meta.fuelCount - fuelBurn);
        }
        const out = 75;
        s.powerOutputKw = out;
        if (isUnlocked(state, 'noiseCarbonCompliance')) {
          state.power.carbonEmissions += dt * 0.55;
        }
        totalGenKw += out;
        activeGenerators.push(s);
        if (s.meta.fuelCount === 0) {
          emitEvent(state, 'generator_no_fuel', `${s.label} exhausted fuel hopper — offline!`, 'crit', s.sector, { structureId: s.id });
        }
      } else {
        s.powerOutputKw = 0;
      }
    } else if (s.type === 'solar_array') {
      if (!isUnlocked(state, 'solarWind')) {
        s.powerOutputKw = s.active ? 38 : 0;
        if (s.powerOutputKw > 0) { totalGenKw += s.powerOutputKw; activeGenerators.push(s); }
        continue;
      }
      // Accumulate dust; rain washes part of it away
      if (state.world.weather.type === 'rain' || state.world.weather.type === 'acid_rain') {
        s.meta.dust = Math.max(0, (s.meta.dust || 0) - dt * 0.04);
      } else {
        s.meta.dust = clamp((s.meta.dust || 0) + dt * 0.004, 0, 0.9);
      }
      const out = s.active ? 38 * sun * weather.solarMult * season.solarMult * (1 - (s.meta.dust || 0) * 0.65) : 0;
      s.powerOutputKw = Number(out.toFixed(1));
      if (out > 0.5) {
        totalGenKw += out;
        activeGenerators.push(s);
      }
    } else if (s.type === 'wind_turbine') {
      if (!isUnlocked(state, 'solarWind')) {
        s.powerOutputKw = s.active ? 26 : 0;
        if (s.powerOutputKw > 0) { totalGenKw += s.powerOutputKw; activeGenerators.push(s); }
        continue;
      }
      const tile2 = z2[tileIndex(s.x, s.y)];
      const localWind = tile2 ? Math.hypot(tile2.windVx, tile2.windVy) : state.world.weather.windSpeed;
      if (localWind > 7.2 && !s.meta.bladesSheared && !s.meta.braked && !hasWindBrakeTech) {
        s.meta.bladesSheared = true;
        s.powerOutputKw = 0;
        emitEvent(state, 'blade_shear', `${s.label} blades sheared in ${localWind.toFixed(1)} m/s gust!`, 'crit', s.sector, { structureId: s.id, windSpeed: localWind });
      } else if (s.active && !s.meta.bladesSheared && !s.meta.braked) {
        const raw = 52 * clamp(localWind / 6.0, 0.08, 1.45) * (hasWindBrakeTech ? 0.88 : 1.0);
        s.powerOutputKw = Number(raw.toFixed(1));
        totalGenKw += s.powerOutputKw;
        activeGenerators.push(s);
      } else {
        s.powerOutputKw = 0;
      }
    } else if (s.type === 'nuclear_reactor') {
      const r = state.power.reactor;
      r.built = true;
      r.x = s.x;
      r.y = s.y;

      const hasFuel = state.resources.enrichedUranium > 0;
      const rodInsertion = clamp(r.controlRodPct, 0, 100) / 100;
      const coolantValve = clamp(r.coolantValvePct, 0, 100) / 100;
      const reactivity = (r.scrammed || !hasFuel) ? 0 : Math.max(0, (1 - rodInsertion) * (1 - r.xenonPoison * 0.006));

      // Xenon buildup & slow decay
      const xenonScrub = state.tech?.unlocked?.includes('grd_xenon') ? 0.5 : 1.0;
      r.xenonPoison = clamp(r.xenonPoison + (reactivity * 1.4 - 0.55) * dt * xenonScrub, 0, 100);

      // Consume enriched uranium & coolant
      if (reactivity > 0) {
        adjustResource(state, 'enrichedUranium', -reactivity * dt * 0.015);
      }
      const coolantNeed = coolantValve * dt * 1.6 * (xenonScrub < 1 ? 1.18 : 1.0);
      const hasCoolant = state.resources.coolantL >= coolantNeed * 0.2;
      if (hasCoolant) {
        adjustResource(state, 'coolantL', -coolantNeed);
      }

      const coolingPower = hasCoolant ? coolantValve * 135 : 8;
      const heatGen = reactivity * 190 + (r.scrammed ? 12 : 0);
      r.coreTempC = clamp(r.coreTempC + (heatGen - coolingPower - (r.coreTempC - 260) * 0.14) * dt, 90, 1450);
      s.tempC = r.coreTempC;

      // Passive gravity SCRAM tech safeguard
      if (r.coreTempC >= 880 && !r.scrammed && state.tech?.unlocked?.includes('grd_passive_scram')) {
        triggerScram(state);
      }

      if (r.coreTempC >= 950 && isUnlocked(state, 'nuclearReactor')) {
        if (isInGrace(state, 5)) {
          r.coreTempC = Math.min(r.coreTempC, 990);
          r.meltdownTimer = 0;
          if (state.meta.tick % 120 === 0) {
            emitEvent(state, 'reactor_grace_warn', `[GRACE] Reactor core ${Math.round(r.coreTempC)}°C — meltdown paused during intro wave!`, 'warn', 'NUC');
          }
        } else {
          r.meltdownTimer += dt;
          if (Math.floor(r.meltdownTimer) !== Math.floor(r.meltdownTimer - dt)) {
            emitEvent(state, 'reactor_overheat', `REACTOR CRITICAL: Core ${Math.round(r.coreTempC)}°C — meltdown in ${Math.max(0, Math.ceil(10 - r.meltdownTimer))}s!`, 'crit', 'NUC', { coreTempC: r.coreTempC, meltdownTimer: r.meltdownTimer });
          }
          if (r.meltdownTimer >= 10 || r.coreTempC >= 1200) {
            executeMeltdown(state);
            return { totalGenKw: 0, activeGenerators: [] };
          }
        }
      } else {
        r.meltdownTimer = Math.max(0, r.meltdownTimer - dt * 0.6);
      }

      const thermalEfficiency = r.scrammed ? 0 : clamp((r.coreTempC - 160) / 520, 0, 1.05);
      r.outputKw = Number((420 * thermalEfficiency).toFixed(1));
      s.powerOutputKw = r.outputKw;
      if (r.outputKw > 1) {
        totalGenKw += r.outputKw;
        activeGenerators.push(s);
      }
    }
  }

  return { totalGenKw, activeGenerators };
}

export function stepPowerGrid(state, dt) {
  initPowerGrid(state);
  const power = state.power;

  // Decay active power spikes
  const remainingSpikes = [];
  for (const sp of power.spikes) {
    sp.remainingSec -= dt;
    if (sp.remainingSec > 0) remainingSpikes.push(sp);
  }
  power.spikes = remainingSpikes;

  // Step all 4 generator types
  const { totalGenKw, activeGenerators } = stepGenerators(state, dt);
  power.generationKw = Number(totalGenKw.toFixed(1));

  // Reset per-sector phase accumulators
  for (const sid of ['A', 'B', 'C']) {
    const sec = power.sectors[sid];
    sec.phaseLoad = { A: 0, B: 0, C: 0 };
    sec.totalLoadKw = 0;
  }

  // Sum structure draws
  let totalDemandKw = 0;
  let totalBandwidthUsed = 0;
  for (const s of state.structures) {
    if (s.meta.biosRebootTimer > 0) {
      s.meta.biosRebootTimer = Math.max(0, s.meta.biosRebootTimer - dt);
    }
    if (!s.active || s.powerDrawKw <= 0) continue;
    const sid = s.powerSectorId || getPowerSectorId(s.x, s.y);
    const sec = power.sectors[sid];
    const phase = s.powerPhase || 'A';
    sec.phaseLoad[phase] = Number((sec.phaseLoad[phase] + s.powerDrawKw).toFixed(2));
    sec.totalLoadKw = Number((sec.totalLoadKw + s.powerDrawKw).toFixed(2));
    totalDemandKw += s.powerDrawKw;
    if (s.type === 'basic_turret') totalBandwidthUsed += 8;
    if (s.type === 'operator_desk') totalBandwidthUsed += 4;
  }

  // Sum registered Phase 3+ dynamic consumers
  for (const c of power.consumers) {
    const sec = power.sectors[c.sectorId] || power.sectors.B;
    const ph = ['A', 'B', 'C'].includes(c.phase) ? c.phase : 'A';
    sec.phaseLoad[ph] = Number((sec.phaseLoad[ph] + c.drawKw).toFixed(2));
    sec.totalLoadKw = Number((sec.totalLoadKw + c.drawKw).toFixed(2));
    totalDemandKw += c.drawKw;
    totalBandwidthUsed += c.bandwidthMbps || 0;
  }

  // Sum transient high-draw spikes
  for (const sp of power.spikes) {
    const sec = power.sectors[sp.sectorId] || power.sectors.B;
    const ph = ['A', 'B', 'C'].includes(sp.phase) ? sp.phase : 'A';
    sec.phaseLoad[ph] = Number((sec.phaseLoad[ph] + sp.extraKw).toFixed(2));
    sec.totalLoadKw = Number((sec.totalLoadKw + sp.extraKw).toFixed(2));
    totalDemandKw += sp.extraKw;
  }

  power.demandKw = Number(totalDemandKw.toFixed(1));

  // Tier 0-1 stable power mode: zero trips, zero brownouts, zero BIOS locks
  if (!isUnlocked(state, 'powerGrid3Phase')) {
    power.imbalancePct = 0;
    power.brownoutActive = false;
    for (const sid of ['A', 'B', 'C']) {
      const sec = power.sectors[sid];
      sec.breakerTripped = false;
      sec.tripReason = null;
      sec.imbalancePct = 0;
      sec.voltage = 1.0;
    }
    const z0 = state.world.layers[1];
    for (let i = 0; i < z0.length; i++) z0[i].voltage = 1.0;
    for (const s of state.structures) {
      s.voltage = 1.0;
      if (s.meta) s.meta.biosRebootTimer = 0;
    }
    power.network = { capacityMbps: 120, usedMbps: totalBandwidthUsed, packetLossPct: 0, solarFlareDisrupted: false };
    state.resources.bandwidthMbps = 120;
    return;
  }

  // Evaluate 3-phase imbalance & breaker tripping per sector (Tier 2+)
  const hasAutoRelayTech = Boolean(state.tech?.unlocked?.includes('grd_autorelay'));
  const breakersActive = isUnlocked(state, 'breakers');
  const gridGrace = isInGrace(state, 2);
  let maxImbalance = 0;

  for (const sid of ['A', 'B', 'C']) {
    const sec = power.sectors[sid];
    const loads = [sec.phaseLoad.A, sec.phaseLoad.B, sec.phaseLoad.C];
    const maxP = Math.max(...loads);
    const minP = Math.min(...loads);
    const imb = maxP > 0.1 ? Math.round(((maxP - minP) / maxP) * 100) : 0;
    sec.imbalancePct = imb;
    if (sec.totalLoadKw >= 15 && imb > maxImbalance) maxImbalance = imb;

    if (!breakersActive) continue;
    if (sec.breakerTripped) {
      if (sec.autoRelay || hasAutoRelayTech) {
        sec.autoResetTimer += dt;
        if (sec.autoResetTimer >= 6.0) {
          sec.breakerTripped = false;
          sec.tripReason = null;
          sec.autoResetTimer = 0;
          emitEvent(state, 'breaker_autoreset', `${sec.label} auto-relay reset breaker.`, 'good', `SEC-${sid}`, { sectorId: sid });
        }
      }
      continue;
    }

    if (sec.totalLoadKw >= 15 && imb > 20) {
      if (gridGrace) {
        if (state.meta.tick % 180 === 0) {
          emitEvent(state, 'grace_warning', `[GRACE T2] Sector ${sid} imbalance ${imb}% — soft dip instead of breaker trip during intro wave.`, 'warn', `SEC-${sid}`);
        }
      } else {
        sec.breakerTripped = true;
        sec.tripReason = `Phase imbalance ${imb}% (>20%)`;
        sec.autoResetTimer = 0;
        emitEvent(state, 'breaker_tripped', `Breaker ${sid} TRIPPED: Phase imbalance ${imb}% (A:${sec.phaseLoad.A} B:${sec.phaseLoad.B} C:${sec.phaseLoad.C} kW)!`, 'crit', `SEC-${sid}`, { sectorId: sid, imbalancePct: imb, phaseLoad: { ...sec.phaseLoad } });
      }
    } else if (sec.totalLoadKw > sec.ratingKw) {
      if (gridGrace) {
        if (state.meta.tick % 180 === 0) {
          emitEvent(state, 'grace_warning', `[GRACE T2] Sector ${sid} overload warning (${sec.totalLoadKw.toFixed(1)} kW).`, 'warn', `SEC-${sid}`);
        }
      } else {
        sec.breakerTripped = true;
        sec.tripReason = `Overload ${sec.totalLoadKw.toFixed(1)}/${sec.ratingKw} kW`;
        sec.autoResetTimer = 0;
        emitEvent(state, 'breaker_tripped', `Breaker ${sid} TRIPPED: Overload ${sec.totalLoadKw.toFixed(1)} kW > ${sec.ratingKw} kW rating!`, 'crit', `SEC-${sid}`, { sectorId: sid, totalLoadKw: sec.totalLoadKw });
      }
    }
  }
  power.imbalancePct = maxImbalance;

  // Battery Storage charge/discharge buffering (kWh over dt seconds -> /3600)
  const netKw = power.generationKw - power.demandKw;
  let globalSag = 1.0;
  if (netKw >= 0) {
    adjustResource(state, 'batteryKwh', (netKw * dt) / 3600 * 12); // slight gameplay scaling so buffering is visible
  } else {
    const neededKwh = ((-netKw) * dt) / 3600 * 12;
    if (state.resources.batteryKwh >= neededKwh && state.resources.batteryKwh > 0.05) {
      adjustResource(state, 'batteryKwh', -neededKwh);
    } else {
      adjustResource(state, 'batteryKwh', -state.resources.batteryKwh);
      globalSag = power.demandKw > 0 ? clamp(power.generationKw / power.demandKw, 0.2, 1.0) : 1.0;
    }
  }

  // Cable resistance (I^2 * R) voltage drops & sector brownout detection
  const resistanceMult = state.tech?.unlocked?.includes('grd_copper') ? 0.6 : 1.0;
  const z0 = state.world.layers[1];
  let anyBrownout = globalSag < 0.78;

  for (let i = 0; i < z0.length; i++) {
    const t = z0[i];
    const sid = getPowerSectorId(t.x, t.y);
    const sec = power.sectors[sid];
    if (sec.breakerTripped || activeGenerators.length === 0) {
      t.voltage = 0;
      continue;
    }
    let minDist = 999;
    for (const g of activeGenerators) {
      const d = Math.hypot(t.x - g.x, t.y - g.y);
      if (d < minDist) minDist = d;
    }
    const currentNorm = clamp(sec.totalLoadKw / Math.max(1, sec.ratingKw), 0.1, 1.8);
    // I^2 * R drop scaled by distance from nearest energized generator
    const drop = (currentNorm * currentNorm) * (minDist * 0.022) * resistanceMult;
    t.voltage = Number(clamp(globalSag - drop, 0, 1).toFixed(2));
  }

  for (const sid of ['A', 'B', 'C']) {
    const sec = power.sectors[sid];
    if (sec.breakerTripped || activeGenerators.length === 0) {
      sec.voltage = 0;
    } else {
      const currentNorm = clamp(sec.totalLoadKw / Math.max(1, sec.ratingKw), 0.1, 1.8);
      sec.voltage = Number(clamp(globalSag - currentNorm * currentNorm * 0.06 * resistanceMult, 0, 1).toFixed(2));
      if (sec.voltage < 0.78) anyBrownout = true;
    }
  }

  for (const s of state.structures) {
    const sid = s.powerSectorId || getPowerSectorId(s.x, s.y);
    const sec = power.sectors[sid];
    const tile = getTile(state.world, s.x, s.y, s.z);
    const v = sec.breakerTripped ? 0 : (tile ? tile.voltage : sec.voltage);
    s.voltage = v;

    // Trigger BIOS reboot hook on brownout for unprotected computerized structures (skipped in Tier 2 grace)
    if (isUnlocked(state, 'brownouts') && !gridGrace && s.active && s.powerDrawKw > 0 && !sec.breakerTripped && v < 0.78 && v > 0.05) {
      const reg = s.meta?.regulator || 'direct_tap';
      if (reg !== 'isolated_ups' && s.meta.biosRebootTimer <= 0 &&
          (s.type === 'basic_turret' || s.type === 'ammo_press' || s.type === 'wireless_relay')) {
        s.meta.biosRebootTimer = 10.0;
        emitEvent(state, 'bios_reboot', `Brownout (${Math.round(v * 100)}V) forced 10s BIOS reboot on ${s.label}!`, 'crit', s.sector, { structureId: s.id, voltage: v });
      }
    }
  }

  if (anyBrownout && !power.brownoutActive && isUnlocked(state, 'brownouts')) {
    emitEvent(state, 'brownout', gridGrace ? `[GRACE T2] Voltage sag detected (soft fire-rate dip, no BIOS lock).` : `Grid brownout detected! Demand ${power.demandKw} kW vs Gen ${power.generationKw} kW.`, 'warn', 'GRID', { demandKw: power.demandKw, generationKw: power.generationKw });
  }
  power.brownoutActive = anyBrownout;

  // Relay / Fiber Network Bandwidth calculation
  const relays = state.structures.filter((s) => s.type === 'wireless_relay' && s.active && s.voltage >= 0.65 && (s.meta?.biosRebootTimer || 0) <= 0);
  const fiberCount = state.structures.filter((s) => s.type === 'fiber_cable').length;
  const flare = isUnlocked(state, 'solarFlares') && Boolean(state.world.weather.solarFlareActive);
  const prfExtraMbps = Math.max(0, Math.round(((state.overrides?.radarPrf ?? 600) - 600) / 150)) * (state.towers?.length || 0);
  totalBandwidthUsed += prfExtraMbps;
  const rawWirelessCap = relays.length * 100 + 20; // HQ baseline 20 Mbps
  const effWirelessCap = flare ? Math.round(rawWirelessCap * 0.3) : rawWirelessCap;
  const totalCap = effWirelessCap + fiberCount * 30;
  const lossPct = !isUnlocked(state, 'batteryBandwidth') ? 0 : (totalCap <= 0 ? 100 : totalBandwidthUsed <= totalCap ? 0 : Math.min(95, Math.round(((totalBandwidthUsed - totalCap) / totalBandwidthUsed) * 100)));

  power.network = {
    capacityMbps: totalCap,
    usedMbps: totalBandwidthUsed,
    packetLossPct: lossPct,
    solarFlareDisrupted: flare
  };
  state.resources.bandwidthMbps = Math.max(0, totalCap - totalBandwidthUsed);
}
