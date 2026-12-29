// src/sim/unlocks.js — Phase 6 Progressive Feature Unlock System (zero circular imports).
// Manages state.gameMode ('progressive' | 'full_chaos') and state.unlocks across 7 escalation tiers.

export const UNLOCK_TIERS = [
  {
    tier: 0,
    unlockWave: 1,
    title: 'Core Perimeter Operations',
    summary: 'Basic surface build, conveyor belts, FMJ ammo, shell casings, and standard ground contacts.',
    flags: ['z0', 'basicBuild', 'belts', 'fmjOnly', 'casings', 'basicEnemies'],
    tabs: ['build', 'logistics', 'intel'],
    overlays: ['standard', 'debris', 'flow'],
    zLayers: [0],
    demoAssetDesc: 'Starter site operational on stable Tier 0 power.'
  },
  {
    tier: 1,
    unlockWave: 2,
    title: 'Foundations, Heat & Subterranean Mains',
    summary: 'Concrete curing, load-bearing checks, barrel heat/wear, Z-1 layer, coolant pipes, and Janitors/Mechanics.',
    flags: ['curing', 'loadChecks', 'towerHeatWear', 'zMinus1', 'coolantPipes', 'janitorsMechanics'],
    tabs: ['hr'],
    overlays: ['thermal', 'moisture', 'load'],
    zLayers: [-1],
    demoAssetDesc: '1 free Janitor (or Mechanic if Janitor exists) assigned to site.'
  },
  {
    tier: 2,
    unlockWave: 4,
    title: '3-Phase Grid, Weather & Air Drones',
    summary: '3-phase AC/DC balance, sector breakers, brownouts, solar/wind, dynamic weather, Z+2 drones, battery & bandwidth.',
    flags: ['powerGrid3Phase', 'breakers', 'brownouts', 'solarWind', 'weather', 'dronesZPlus2', 'batteryBandwidth'],
    tabs: ['grid'],
    overlays: ['power', 'network'],
    zLayers: [2],
    demoAssetDesc: '1 free Solar Array + 25 kWh Battery Reserve (fallback: Drone Pad + Drone).'
  },
  {
    tier: 3,
    unlockWave: 6,
    title: 'Modular Engineering, Shields & Chemistry',
    summary: '6-part tower assembly, all 12 ammo types, wrong-ammo jams, Z+1 spans, flyers, Hz shields, adaptation & 10 reactions.',
    flags: ['modularAssembly', 'allAmmoTypes', 'wrongAmmoJam', 'zPlus1', 'flyingEnemies', 'freqShields', 'waveAdaptation', 'chemistryReactions'],
    tabs: ['assembly', 'overrides'],
    overlays: ['los', 'pollution', 'adaptation'],
    zLayers: [1, 'xray'],
    demoAssetDesc: 'Sample AP ammo batch delivered (+12 AP) & Shield Harmonic Hz dial unlocked.'
  },
  {
    tier: 4,
    unlockWave: 9,
    title: 'HR, Unions, Bureaucracy & Shared Roads',
    summary: 'All 6 staff roles, human error, union strikes, permits, EPA noise/carbon compliance, and neutral road traffic.',
    flags: ['fullStaff', 'humanError', 'unionsStrikes', 'bureaucracyPermits', 'noiseCarbonCompliance', 'neutralsLawsuits'],
    tabs: ['legal'],
    overlays: ['acoustic'],
    zLayers: [],
    demoAssetDesc: '1 non-penalizing intro EPA pass + 4 Bureaucracy Stamps.'
  },
  {
    tier: 5,
    unlockWave: 12,
    title: 'Nuclear Fission, Markets & Espionage',
    summary: 'Nuclear reactor physics, commodities exchange, bank loans, burrowing sappers, and disguised enemy spies.',
    flags: ['nuclearReactor', 'marketLoans', 'burrowingSappers', 'spiesSecurity'],
    tabs: ['market'],
    overlays: [],
    zLayers: [],
    demoAssetDesc: '1 free Titanium Reactor foundation pad pre-poured at (14,10).'
  },
  {
    tier: 6,
    unlockWave: 15,
    title: 'Full Escalation: Tech, Flares & Enforcers',
    summary: 'Full 24-node tech tree with patent fees, solar flares, acid rain, and Legal Enforcer units.',
    flags: ['fullTechTree', 'solarFlares', 'acidRain', 'legalEnforcers'],
    tabs: ['tech'],
    overlays: [],
    zLayers: [],
    demoAssetDesc: '+6 Bureaucracy Stamps bonus toward first Tier 6 tech node.'
  }
];

export const ALL_FLAGS = UNLOCK_TIERS.flatMap((t) => t.flags);

const FLAG_TO_TIER = {};
for (const t of UNLOCK_TIERS) {
  for (const f of t.flags) FLAG_TO_TIER[f] = t.tier;
}

// UI gate mappings using exact implemented IDs from data.js / hud.js
export const CURRENCY_GATES = {
  credits: { flag: 'basicBuild', tier: 0 },
  scrapIron: { flag: 'basicBuild', tier: 0 },
  refinedCopper: { flag: 'basicBuild', tier: 0 },
  coolantL: { flag: 'coolantPipes', tier: 1 },
  liquidNitrogenL: { flag: 'allAmmoTypes', tier: 3 },
  batteryKwh: { flag: 'batteryBandwidth', tier: 2 },
  bandwidthMbps: { flag: 'batteryBandwidth', tier: 2 },
  stamps: { flag: 'bureaucracyPermits', tier: 4 },
  enrichedUranium: { flag: 'nuclearReactor', tier: 5 }
};

export const Z_LAYER_GATES = {
  '0': { flag: 'z0', tier: 0 },
  '-1': { flag: 'zMinus1', tier: 1 },
  '2': { flag: 'dronesZPlus2', tier: 2 },
  '1': { flag: 'zPlus1', tier: 3 },
  'xray': { flag: 'zPlus1', tier: 3 }
};

export const OVERLAY_GATES = {
  standard: { flag: 'z0', tier: 0 },
  debris: { flag: 'casings', tier: 0 },
  flow: { flag: 'basicEnemies', tier: 0 },
  thermal: { flag: 'towerHeatWear', tier: 1 },
  moisture: { flag: 'coolantPipes', tier: 1 },
  load: { flag: 'loadChecks', tier: 1 },
  power: { flag: 'powerGrid3Phase', tier: 2 },
  network: { flag: 'batteryBandwidth', tier: 2 },
  los: { flag: 'modularAssembly', tier: 3 },
  pollution: { flag: 'chemistryReactions', tier: 3 },
  adaptation: { flag: 'waveAdaptation', tier: 3 },
  acoustic: { flag: 'noiseCarbonCompliance', tier: 4 }
};

export const TAB_GATES = {
  build: { flag: 'basicBuild', tier: 0 },
  logistics: { flag: 'belts', tier: 0 },
  intel: { flag: 'basicEnemies', tier: 0 },
  hr: { flag: 'janitorsMechanics', tier: 1 },
  grid: { flag: 'powerGrid3Phase', tier: 2 },
  assembly: { flag: 'modularAssembly', tier: 3 },
  overrides: { flag: 'freqShields', tier: 3 },
  legal: { flag: 'bureaucracyPermits', tier: 4 },
  market: { flag: 'marketLoans', tier: 5 },
  tech: { flag: 'fullTechTree', tier: 6 }
};

let externalHandlers = {
  grantDemoAsset: null,
  emitLog: null
};

export function registerUnlockHandlers(handlers = {}) {
  externalHandlers = { ...externalHandlers, ...handlers };
}

function logUnlockEvent(state, type, message, severity = 'info', sector = 'SYS', data = {}) {
  if (typeof externalHandlers.emitLog === 'function') {
    externalHandlers.emitLog(state, type, message, severity, sector, data);
    return;
  }
  if (!Array.isArray(state.events)) state.events = [];
  state.events.push({
    id: (state.meta?.nextEntityId || 1),
    tick: state.meta?.tick || 0,
    simTime: Number((state.meta?.simTime || 0).toFixed(2)),
    type,
    severity,
    sector,
    message,
    data
  });
  if (state.meta) state.meta.nextEntityId = (state.meta.nextEntityId || 1) + 1;
  if (state.events.length > 200) state.events.splice(0, state.events.length - 200);
}

function buildFlagMap(maxTier) {
  const flags = {};
  for (const t of UNLOCK_TIERS) {
    const enabled = t.tier <= maxTier;
    for (const f of t.flags) flags[f] = enabled;
  }
  return flags;
}

export function initUnlocks(state, mode = 'progressive') {
  const resolvedMode = mode === 'full_chaos' ? 'full_chaos' : 'progressive';
  state.gameMode = resolvedMode;
  const maxTier = resolvedMode === 'full_chaos' ? 6 : 0;

  state.unlocks = {
    currentTier: maxTier,
    flags: buildFlagMap(maxTier),
    graceWavesRemaining: {},
    extensionsUsed: 0,
    waveOffset: 0,
    autoPauseOnUnlock: resolvedMode === 'progressive',
    grantedDemoAssets: {},
    activeBriefing: null,
    waveStartHqIntegrity: state.hq?.integrity ?? 1000,
    lastEvaluatedWave: state.meta?.wave ?? 1
  };
  return state.unlocks;
}

// Backward-compatibility migration for older Phase 5 saves lacking state.unlocks
export function migrateLegacySave(state) {
  if (!state.unlocks || typeof state.unlocks !== 'object' || !state.unlocks.flags) {
    initUnlocks(state, 'full_chaos');
    logUnlockEvent(
      state,
      'save_migrated',
      'Legacy Phase 5 save migrated to Full Chaos mode (all tiers unlocked).',
      'warn',
      'SYS'
    );
    return true;
  }
  if (state.gameMode !== 'progressive' && state.gameMode !== 'full_chaos') {
    state.gameMode = state.unlocks.currentTier >= 6 ? 'full_chaos' : 'progressive';
  }
  // Ensure any newly introduced flags exist cleanly without NaNs
  for (const f of ALL_FLAGS) {
    if (typeof state.unlocks.flags[f] !== 'boolean') {
      state.unlocks.flags[f] = state.gameMode === 'full_chaos' || (FLAG_TO_TIER[f] <= (state.unlocks.currentTier || 0));
    }
  }
  if (!state.unlocks.graceWavesRemaining || typeof state.unlocks.graceWavesRemaining !== 'object') {
    state.unlocks.graceWavesRemaining = {};
  }
  if (!state.unlocks.grantedDemoAssets || typeof state.unlocks.grantedDemoAssets !== 'object') {
    state.unlocks.grantedDemoAssets = {};
  }
  if (typeof state.unlocks.extensionsUsed !== 'number') state.unlocks.extensionsUsed = 0;
  if (typeof state.unlocks.waveOffset !== 'number') state.unlocks.waveOffset = 0;
  if (typeof state.unlocks.autoPauseOnUnlock !== 'boolean') state.unlocks.autoPauseOnUnlock = state.gameMode === 'progressive';
  return false;
}

export function getFlagTier(flag) {
  return FLAG_TO_TIER[flag] ?? 0;
}

export function isUnlocked(state, flag) {
  if (!state || state.gameMode === 'full_chaos') return true;
  const u = state.unlocks;
  if (!u || !u.flags) return true;
  return Boolean(u.flags[flag]);
}

export function isInGrace(state, tier) {
  if (!state || state.gameMode === 'full_chaos') return false;
  const g = state.unlocks?.graceWavesRemaining?.[tier];
  return typeof g === 'number' && g > 0;
}

export function getNextTierInfo(state) {
  const cur = state.unlocks?.currentTier ?? 6;
  if (cur >= 6 || state.gameMode === 'full_chaos') return null;
  const next = UNLOCK_TIERS[cur + 1];
  if (!next) return null;
  return {
    ...next,
    effectiveWave: next.unlockWave + (state.unlocks?.waveOffset || 0)
  };
}

function defaultDemoAssetFallback(state, tier) {
  if (!state.resources) return 'No resources container';
  if (tier === 1) return 'Demo grant queued: 1 free Janitor/Mechanic';
  if (tier === 2) {
    state.resources.batteryKwh = Math.min(state.power?.batteryMaxKwh || 200, (state.resources.batteryKwh || 0) + 25);
    return '+25 kWh Battery Reserve';
  }
  if (tier === 3) {
    const turret = state.structures?.find((s) => s.type === 'basic_turret');
    if (turret) {
      turret.meta = turret.meta || {};
      turret.meta.sampleApBonus = (turret.meta.sampleApBonus || 0) + 12;
    }
    return '+12 sample AP rounds & Shield Hz dial unlocked';
  }
  if (tier === 4) {
    state.resources.stamps = (state.resources.stamps || 0) + 4;
    return 'Intro EPA waiver pass + 4 Bureaucracy Stamps';
  }
  if (tier === 5) {
    const tile = state.world?.layers?.[1]?.[10 * 24 + 14];
    if (tile && tile.surface !== 'water') {
      tile.foundation = 'titanium';
      tile.cureProgress = 1;
      tile.maxLoadTons = 135;
    }
    return 'Free Titanium Reactor foundation pad at (14,10)';
  }
  if (tier === 6) {
    state.resources.stamps = (state.resources.stamps || 0) + 6;
    return '+6 Bureaucracy Stamps toward first Tier 6 tech';
  }
  return UNLOCK_TIERS[tier]?.demoAssetDesc || '';
}

export function unlockTier(state, targetTier, source = 'wave') {
  if (!state.unlocks) initUnlocks(state, 'progressive');
  const clampedTier = Math.max(0, Math.min(6, Math.floor(targetTier)));
  const u = state.unlocks;

  if (clampedTier <= u.currentTier && source === 'wave') {
    return { ok: false, reason: `Tier ${clampedTier} already unlocked`, currentTier: u.currentTier };
  }

  let latestGrantedMsg = '';
  for (let t = 0; t <= clampedTier; t++) {
    const def = UNLOCK_TIERS[t];
    for (const f of def.flags) u.flags[f] = true;

    if (t > 0 && !u.grantedDemoAssets[t]) {
      u.grantedDemoAssets[t] = true;
      if (state.gameMode === 'progressive') {
        u.graceWavesRemaining[t] = 1;
      }
      if (typeof externalHandlers.grantDemoAsset === 'function') {
        latestGrantedMsg = externalHandlers.grantDemoAsset(state, t) || def.demoAssetDesc;
      } else {
        latestGrantedMsg = defaultDemoAssetFallback(state, t);
      }
    }
  }

  const prevTier = u.currentTier;
  u.currentTier = Math.max(u.currentTier, clampedTier);
  const def = UNLOCK_TIERS[clampedTier];

  if (clampedTier > prevTier) {
    u.activeBriefing = {
      tier: clampedTier,
      title: def.title,
      summary: def.summary,
      tabs: [...def.tabs],
      overlays: [...def.overlays],
      zLayers: [...def.zLayers],
      demoAsset: latestGrantedMsg || def.demoAssetDesc,
      graceActive: state.gameMode === 'progressive' && clampedTier > 0,
      source
    };
    if (u.autoPauseOnUnlock && source === 'wave' && state.meta) {
      state.meta.paused = true;
    }
    logUnlockEvent(
      state,
      'tier_unlocked',
      `TIER ${clampedTier} UNLOCKED: ${def.title} — ${latestGrantedMsg || def.demoAssetDesc}`,
      'good',
      'SYS',
      { tier: clampedTier, source }
    );
  }

  return { ok: true, tier: clampedTier, briefing: u.activeBriefing };
}

export function unlockAll(state) {
  state.gameMode = 'full_chaos';
  if (!state.unlocks) initUnlocks(state, 'full_chaos');
  const u = state.unlocks;
  u.currentTier = 6;
  u.flags = buildFlagMap(6);
  u.graceWavesRemaining = {};
  u.activeBriefing = null;
  logUnlockEvent(state, 'unlock_all', 'FULL CHAOS MODE: All 7 escalation tiers unlocked immediately.', 'warn', 'SYS');
  return { ok: true, currentTier: 6 };
}

export function fileExtension88B(state) {
  if (!state.unlocks) initUnlocks(state, 'progressive');
  const u = state.unlocks;
  if (state.gameMode === 'full_chaos' || u.currentTier >= 6) {
    return { ok: false, reason: 'All tiers already unlocked' };
  }
  if (u.extensionsUsed >= 3) {
    return { ok: false, reason: 'Maximum 3 Form 88-B Extensions used this run' };
  }
  const useStamps = isUnlocked(state, 'bureaucracyPermits');
  if (useStamps) {
    if ((state.resources.stamps || 0) < 2) {
      return { ok: false, reason: 'Need 2 Bureaucracy Stamps for Form 88-B' };
    }
    state.resources.stamps -= 2;
  } else {
    if ((state.resources.credits || 0) < 500) {
      return { ok: false, reason: 'Need $500 credits for Form 88-B' };
    }
    state.resources.credits -= 500;
  }
  u.extensionsUsed += 1;
  u.waveOffset += 1;
  const costLabel = useStamps ? '2 Stamps' : '$500';
  logUnlockEvent(
    state,
    'extension_88b',
    `Form 88-B Extension approved (${costLabel}): next tier delayed 1 wave (${u.extensionsUsed}/3 used).`,
    'info',
    'LEG',
    { extensionsUsed: u.extensionsUsed, waveOffset: u.waveOffset }
  );
  return { ok: true, extensionsUsed: u.extensionsUsed, waveOffset: u.waveOffset };
}

export function evaluateWaveUnlocks(state) {
  if (!state.unlocks || state.gameMode === 'full_chaos') return null;
  const u = state.unlocks;
  const wave = state.meta?.wave ?? 1;
  if (wave <= u.lastEvaluatedWave) return null;
  u.lastEvaluatedWave = wave;

  // Decrement grace period counters from previous wave
  for (const key of Object.keys(u.graceWavesRemaining)) {
    if (u.graceWavesRemaining[key] > 0) {
      u.graceWavesRemaining[key] = Math.max(0, u.graceWavesRemaining[key] - 1);
    }
  }

  // Auto-delay if HQ Integrity dropped below 40% during the previous wave
  const curHq = state.hq?.integrity ?? 1000;
  const maxHq = state.hq?.maxIntegrity ?? 1000;
  if (curHq < maxHq * 0.4 && u.waveStartHqIntegrity >= maxHq * 0.4) {
    u.waveOffset += 1;
    u.waveStartHqIntegrity = curHq;
    logUnlockEvent(
      state,
      'tier_auto_delayed',
      `HQ Integrity below 40% (${Math.round(curHq)}/${maxHq}) — next tier auto-delayed 1 wave.`,
      'warn',
      'SYS',
      { waveOffset: u.waveOffset }
    );
    return { delayed: true, waveOffset: u.waveOffset };
  }
  u.waveStartHqIntegrity = curHq;

  // Check next eligible tier
  let unlocked = null;
  for (const def of UNLOCK_TIERS) {
    if (def.tier > u.currentTier && wave >= def.unlockWave + u.waveOffset) {
      unlocked = unlockTier(state, def.tier, 'wave');
    }
  }
  return unlocked;
}

export function triggerGraceWarning(state, tier = 2) {
  const def = UNLOCK_TIERS[Math.max(0, Math.min(6, tier))];
  const msgs = {
    1: `[GRACE T1] Thermal warning: barrel heat climbing — no permanent melt during intro wave.`,
    2: `[GRACE T2] Grid advisory: phase imbalance warning (soft fire-rate dip instead of hard breaker trip).`,
    3: `[GRACE T3] Ballistics advisory: mismatched ammo detected (warning only during grace wave).`,
    4: `[GRACE T4] EPA $0 warning citation issued — compliance enforcement begins next wave.`,
    5: `[GRACE T5] Nuclear advisory: core temperature warning — meltdown escalation paused during grace wave.`,
    6: `[GRACE T6] Solar Flare interference warning — relay resilience buffer active during grace wave.`
  };
  const msg = msgs[def.tier] || `[GRACE T${def.tier}] Intro grace warning active.`;
  logUnlockEvent(state, 'grace_warning', msg, 'warn', 'SYS', { tier: def.tier });
  return { ok: true, tier: def.tier, message: msg };
}
