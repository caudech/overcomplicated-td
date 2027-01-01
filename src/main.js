// src/main.js — Main orchestrator: 60 Hz fixed-timestep loop, camera, input, shortcuts, Save/Load, audio, and HUD.
import {
  FIXED_DT,
  GRID_SIZE,
  PRESETS,
  SAVE_VERSION,
  SPEED_OPTIONS,
  STORAGE_KEY
} from './config/data.js';
import { INCIDENT_GUIDES } from './config/guides.js';
import {
  addTelemetry,
  computeEnvironmentalFields,
  computeFlowField,
  createWorld,
  getTile,
  stepWorld
} from './sim/world.js';
import {
  emitEvent,
  initLogistics,
  placeStructure,
  pushCorpsePile,
  pushCoolantLeak,
  pushShellCasings,
  removeStructure,
  rotateStructure,
  setAmmoPressRecipe,
  spawnDeliveryDrone,
  stepLogistics
} from './sim/logistics.js';
import {
  assignPhase,
  initPowerGrid,
  resetBreaker,
  setReactorControls,
  stepPowerGrid,
  triggerPowerSpike,
  triggerScram
} from './sim/power.js';
import {
  applyChemicalImpulse,
  initChemistry,
  stepChemistry,
  triggerReaction
} from './sim/chemistry.js';
import {
  analyzeWaveAdaptation,
  initEnemies,
  spawnEnemy,
  spawnNeutral,
  spawnWave,
  stepEnemies
} from './sim/enemies.js';
import {
  assembleTower,
  initTowers,
  placeFoundation,
  repairTower,
  stepTowers
} from './sim/towers.js';
import {
  hireStaff,
  initStaff,
  negotiateUnion,
  refillEspresso,
  runSecurityScan,
  spawnSpy,
  stepStaff,
  triggerCoffeeSpill,
  triggerUnionStrike
} from './sim/staff.js';
import {
  continueEndlessMode,
  initBureaucracy,
  placeMarketOrder,
  repayLoan,
  runInspection,
  settleInjunction,
  stepBureaucracy,
  submitPermit,
  takeLoan,
  unlockTech
} from './sim/bureaucracy.js';
import {
  getRenderPerfStats,
  renderWorld,
  resetVisualFx,
  screenToWorld,
  setGraphicsSettings
} from './render/renderer.js';
import { invalidateTerrainCache } from './render/sprites.js';
import {
  closeFieldManual,
  cycleDrawerTab,
  hideHoverTooltip,
  initHud,
  isFieldManualOpen,
  openFieldManual,
  setDrawerTab,
  syncHud,
  toggleFieldManual,
  updateHoverTooltip,
  updateHud
} from './ui/hud.js';
import {
  isMuted,
  processAudioEvents,
  resetAudioState,
  setMuted,
  stepAudio,
  unlockAudio
} from './audio/synth.js';
import {
  OVERLAY_GATES,
  UNLOCK_TIERS,
  Z_LAYER_GATES,
  fileExtension88B,
  initUnlocks,
  isUnlocked,
  migrateLegacySave,
  registerUnlockHandlers,
  triggerGraceWarning,
  unlockAll,
  unlockTier
} from './sim/unlocks.js';
import {
  dismissChecklist,
  getOnboardingRuntime,
  initBootOnboarding,
  recordOnboardingInspectStructure,
  recordOnboardingItemPlaced,
  recordOnboardingModeToggle,
  recordOnboardingOverlay,
  recordOnboardingWaveStarted,
  replayWalkthrough,
  resetWaveCalloutFade,
  skipToLiveCommand,
  startGuidedShift,
  stepOnboardingTimers
} from './sim/onboarding.js';

// Register free demo-asset grant handler for progressive unlock tiers
registerUnlockHandlers({
  emitLog: (s, type, message, severity, sector, data) => emitEvent(s, type, message, severity, sector, data),
  grantDemoAsset: (s, tier) => {
    if (tier === 1) {
      const hasJanitor = s.staff.roster.some((e) => e.role === 'janitor');
      const role = hasJanitor ? 'mechanic' : 'janitor';
      const res = hireStaff(s, role, { free: true });
      return res.ok ? `1 free ${role === 'janitor' ? 'Janitor' : 'Mechanic'} (${res.employee.name})` : 'Free staff slot granted';
    }
    if (tier === 2) {
      const sol = placeStructure(s, 'solar_array', 17, 13, 0, { free: true, powerPhase: 'A' });
      s.resources.batteryKwh = Math.min(s.power?.batteryMaxKwh || 200, (s.resources.batteryKwh || 0) + 25);
      if (sol.ok) return '1 free Solar Array at (17,13) + 25 kWh Battery Reserve';
      const pad = placeStructure(s, 'drone_pad', 17, 12, 0, { free: true, powerPhase: 'C' });
      if (pad.ok) spawnDeliveryDrone(s, pad.structure.id, null, { itemType: 'fmj', amount: 12 });
      return '1 free Drone Charge Pad + Starter Drone (+25 kWh Battery)';
    }
    if (tier === 3) {
      const turret = s.structures.find((st) => st.type === 'basic_turret');
      if (turret) {
        turret.meta = turret.meta || {};
        turret.meta.sampleApBonus = 12;
        if (turret.hopperAmmo === 'fmj') turret.hopperCount = Math.min(turret.hopperMax || 80, turret.hopperCount + 12);
      }
      return '+12 sample AP batch & Shield Harmonic Hz dial unlocked';
    }
    if (tier === 4) {
      s.resources.stamps = (s.resources.stamps || 0) + 4;
      return 'Intro non-penalizing EPA pass + 4 Bureaucracy Stamps';
    }
    if (tier === 5) {
      const tile = getTile(s.world, 14, 10, 0);
      if (tile && tile.surface !== 'water') {
        tile.foundation = 'titanium';
        tile.cureProgress = 1;
        tile.maxLoadTons = 135;
      }
      return '1 free Titanium Reactor foundation pad poured at (14,10)';
    }
    if (tier === 6) {
      s.resources.stamps = (s.resources.stamps || 0) + 6;
      return '+6 Bureaucracy Stamps bonus toward first Tier 6 tech node';
    }
    return '';
  }
});

function createInitialState(presetId = 'starter_site', seed = 1337, gameMode = 'progressive') {
  const preset = PRESETS[presetId] || PRESETS.starter_site;
  const { world, structures, hq, starterStaff, nextEntityId } = createWorld(preset.id, seed);

  const state = {
    gameMode: gameMode === 'full_chaos' ? 'full_chaos' : 'progressive',
    unlocks: null,
    meta: {
      saveVersion: SAVE_VERSION,
      presetId: preset.id,
      seed,
      rngState: seed >>> 0,
      tick: 0,
      simTime: 0,
      paused: false,
      planningMode: false,
      speed: 1,
      wave: 1,
      waveTimer: preset.waveTimer,
      waveActive: false,
      wavesCleared: 0,
      gameStatus: 'playing',
      endlessMode: false,
      defeatReason: null,
      activeZ: 0,
      activeOverlay: 'standard',
      selectedTile: preset.id === 'starter_site' ? { x: 16, y: 10, z: 0 } : { x: hq.x, y: hq.y, z: 0 },
      hoveredTile: null,
      activeTool: 'inspect',
      selectedBuildType: 'conveyor',
      selectedFoundation: 'cured_concrete',
      selectedPhase: 'A',
      assemblyLoadout: {
        chassis: 'rotary_pedestal',
        barrel: 'smoothbore',
        optics: 'low_light',
        cooling: 'forced_fan',
        computer: 'cpu_8bit',
        regulator: 'step_down'
      },
      buildRotation: 0,
      drawerOpen: true,
      activeDrawerTab: 'build',
      muted: false,
      nextEntityId
    },
    hq,
    resources: { ...preset.resources },
    camera: { x: 0, y: 0, zoom: 1.0, minZoom: 0.45, maxZoom: 2.6 },
    world,
    structures,
    towers: [],
    logistics: { beltItems: [], drones: [], pipePressures: {}, throughputPerMin: { iron: 0, copper: 0, ammo: 0 } },
    power: {
      sectors: {
        A: { label: 'Sector A (North)', breakerTripped: false, ratingKw: 120, phaseLoad: { A: 0, B: 0, C: 0 } },
        B: { label: 'Sector B (Central)', breakerTripped: false, ratingKw: 120, phaseLoad: { A: 0, B: 0, C: 0 } },
        C: { label: 'Sector C (HQ)', breakerTripped: false, ratingKw: 160, phaseLoad: { A: 0, B: 0, C: 0 } }
      },
      generationKw: preset.id === 'starter_site' ? 75 : 0,
      demandKw: preset.id === 'starter_site' ? 60.4 : 8,
      imbalancePct: 0,
      brownoutActive: false,
      carbonEmissions: 0,
      reactor: { built: false, controlRodPct: 75, coolantValvePct: 50, coreTempC: 310, xenonPoison: 0, meltdownTimer: 0, scrammed: false }
    },
    chemistry: { hazards: [], reactionCounts: {} },
    enemies: { active: [], neutrals: [], projectiles: [], spawnQueue: [] },
    staff: { roster: starterStaff, unionized: false, strikeActive: false, espressoLevel: 100 },
    bureaucracy: { permits: {}, pendingPermits: [], finesTotal: 0, carbonTaxRate: 0.05, noiseCapDb: 88, lawsuitsActive: 0, injunctionTimer: 0, reputation: 100, loans: [] },
    market: { prices: {}, history: {}, pendingShipments: [], tariffRate: 0.08 },
    tech: { unlocked: [], researching: null, progress: 0, patentFeesDue: 0 },
    overrides: { radarGain: 0.75, radarPrf: 600, shieldFreqHz: 2400, artilleryElevationDeg: 45, artilleryAzimuthDeg: 0, artilleryCharge: 0.7, aaAltitudeBand: 'medium' },
    telemetry: [],
    events: [],
    planningQueue: [],
    guides: {
      enabled: true,
      autoPause: true,
      seen: {},
      seenOrder: [],
      queue: [],
      activeModal: null,
      activeToast: null
    }
  };

  initUnlocks(state, gameMode);
  initAllSystems(state);
  addTelemetry(state, `Site initialized: ${preset.label} [${state.gameMode === 'full_chaos' ? 'Full Chaos' : 'Progressive Campaign T0'}].`, 'good', 'SYS');
  if (preset.id === 'starter_site') {
    addTelemetry(state, state.gameMode === 'full_chaos' ? 'All 7 escalation tiers active immediately.' : 'Tier 0 active: Turret #1 firing FMJ on stable power; new mechanics unlock as waves progress.', 'info', 'B4');
  } else {
    addTelemetry(state, 'Blank Lot granted with bonus funds and Bureaucracy Stamps.', 'info', 'SYS');
  }
  return state;
}

function ensureGuidesState(s) {
  if (!s.guides || typeof s.guides !== 'object') {
    s.guides = {
      enabled: true,
      autoPause: true,
      seen: {},
      seenOrder: [],
      queue: [],
      activeModal: null,
      activeToast: null
    };
    return s.guides;
  }
  if (typeof s.guides.enabled !== 'boolean') s.guides.enabled = true;
  if (typeof s.guides.autoPause !== 'boolean') s.guides.autoPause = true;
  if (!s.guides.seen || typeof s.guides.seen !== 'object') s.guides.seen = {};
  if (!Array.isArray(s.guides.seenOrder)) s.guides.seenOrder = [];
  if (!Array.isArray(s.guides.queue)) s.guides.queue = [];
  if (!('activeModal' in s.guides)) s.guides.activeModal = null;
  if (!('activeToast' in s.guides)) s.guides.activeToast = null;
  return s.guides;
}

function initAllSystems(s) {
  if (!Array.isArray(s.events)) s.events = [];
  if (!Array.isArray(s.planningQueue)) s.planningQueue = [];
  ensureGuidesState(s);
  migrateLegacySave(s);
  initPowerGrid(s);
  initLogistics(s);
  initChemistry(s);
  initEnemies(s);
  initTowers(s);
  initStaff(s);
  initBureaucracy(s);
  computeFlowField(s.world, s.hq);
  computeEnvironmentalFields(s);
  stepPowerGrid(s, 0);
}

function focusCameraOnTile(camera, x, y, zoom = camera.zoom) {
  const centerBias = (GRID_SIZE - 1) * 0.5;
  const rx = x - centerBias;
  const ry = y - centerBias;
  camera.x = (rx - ry) * 26;
  camera.y = (rx + ry) * 13;
  camera.zoom = Math.max(camera.minZoom, Math.min(camera.maxZoom, zoom));
}

function validateLoadedState(data) {
  return data && typeof data === 'object' && data.meta && data.world && Array.isArray(data.world.layers) && data.world.layers.length === 4 && data.hq && data.resources && Array.isArray(data.structures);
}

function executeToolAtTile(picked) {
  const tool = state.meta.activeTool || 'inspect';
  if (tool === 'inspect') return;

  if (state.meta.planningMode && tool !== 'demolish') {
    state.planningQueue.push({
      kind: tool,
      id: tool === 'foundation' ? state.meta.selectedFoundation : tool === 'assemble' ? state.meta.assemblyLoadout.chassis : state.meta.selectedBuildType,
      x: picked.x,
      y: picked.y,
      z: picked.z,
      rotation: state.meta.buildRotation,
      phase: state.meta.selectedPhase,
      loadout: tool === 'assemble' ? { ...state.meta.assemblyLoadout } : null
    });
    recordOnboardingItemPlaced();
    emitEvent(state, 'plan_queued', `Queued ${tool} at (${picked.x},${picked.y},Z${picked.z}).`, 'info', 'PLAN');
    return;
  }

  if (tool === 'foundation') {
    const res = placeFoundation(state, picked.x, picked.y, picked.z, state.meta.selectedFoundation);
    if (res?.ok) recordOnboardingItemPlaced();
  } else if (tool === 'build') {
    const res = placeStructure(state, state.meta.selectedBuildType, picked.x, picked.y, picked.z, {
      rotation: state.meta.buildRotation,
      powerPhase: state.meta.selectedPhase
    });
    if (res?.ok) recordOnboardingItemPlaced();
  } else if (tool === 'assemble') {
    const res = assembleTower(state, picked.x, picked.y, picked.z, state.meta.assemblyLoadout, {
      powerPhase: state.meta.selectedPhase
    });
    if (res?.ok) recordOnboardingItemPlaced();
  } else if (tool === 'demolish') {
    const t = getTile(state.world, picked.x, picked.y, picked.z);
    if (t?.structureId) {
      const s = state.structures.find((x) => x.id === t.structureId);
      if (s && s.type !== 'hq_bunker') removeStructure(state, s.id);
    }
  }
}

function executePlanningQueue() {
  const q = [...state.planningQueue];
  state.planningQueue = [];
  for (const order of q) {
    if (order.kind === 'foundation') {
      placeFoundation(state, order.x, order.y, order.z, order.id);
    } else if (order.kind === 'build') {
      placeStructure(state, order.id, order.x, order.y, order.z, { rotation: order.rotation, powerPhase: order.phase });
    } else if (order.kind === 'assemble' && order.loadout) {
      assembleTower(state, order.x, order.y, order.z, order.loadout, { powerPhase: order.phase });
    }
  }
  emitEvent(state, 'plan_executed', `Executed ${q.length} queued planning order(s).`, 'good', 'PLAN');
}

function fireManualSalvo() {
  const ov = state.overrides;
  const azRad = (ov.artilleryAzimuthDeg * Math.PI) / 180;
  const elRad = (ov.artilleryElevationDeg * Math.PI) / 180;
  const speed = 9 + ov.artilleryCharge * 11;
  state.enemies.projectiles.push({
    id: `prj_${state.meta.nextEntityId++}`,
    towerId: null,
    x: state.hq.x,
    y: state.hq.y,
    zHeight: 2.8,
    startX: state.hq.x,
    startY: state.hq.y,
    targetId: null,
    targetX: state.hq.x + Math.cos(azRad) * 10,
    targetY: state.hq.y + Math.sin(azRad) * 10,
    targetZ: 0,
    vx: Math.cos(azRad) * Math.cos(elRad) * speed,
    vy: Math.sin(azRad) * Math.cos(elRad) * speed,
    vz: Math.sin(elRad) * speed * 0.65,
    damage: 45 * ov.artilleryCharge,
    armorPen: 0.6,
    damageType: 'kinetic',
    ammoId: 'ap',
    freqHz: ov.shieldFreqHz,
    isLaser: false,
    color: '#fb923c',
    life: 2.8
  });
  emitEvent(state, 'manual_artillery', `Manual salvo fired (AZ ${ov.artilleryAzimuthDeg}°, EL ${ov.artilleryElevationDeg}°, CHG ${Math.round(ov.artilleryCharge * 100)}%).`, 'warn', 'HQ');
}

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
let viewW = 800;
let viewH = 600;
let lastAudioEventId = 0;
let lastGuideEventId = 0;

let state = createInitialState('starter_site', 1337, 'progressive');
setMuted(Boolean(state.meta.muted));

function popNextGuideModal(s) {
  const g = ensureGuidesState(s);
  if (g.activeModal || g.queue.length === 0) return false;
  const next = g.queue.shift();
  const autoPausedNow = Boolean(g.autoPause && !s.meta.paused && s.meta.gameStatus === 'playing');
  if (autoPausedNow) {
    s.meta.paused = true;
  }
  next.wasAutoPaused = Boolean(next.wasAutoPaused || autoPausedNow);
  g.activeModal = next;
  return true;
}

function enqueueGuide(s, guideId, { eventData = null, sector = 'SYS', tick = s.meta.tick, force = false, recordSeen = true } = {}) {
  const def = INCIDENT_GUIDES[guideId];
  if (!def) return false;
  const g = ensureGuidesState(s);
  if (!force && !g.enabled) return false;
  if (!force && g.seen[guideId]) return false;

  if (recordSeen) {
    if (!g.seen[guideId]) {
      g.seen[guideId] = true;
    }
    g.seenOrder = [guideId, ...g.seenOrder.filter((id) => id !== guideId)];
  }

  if (def.mode === 'toast') {
    g.activeToast = {
      guideId,
      eventData: eventData && typeof eventData === 'object' ? { ...eventData } : null,
      sector,
      tick,
      remainingSec: 7.0
    };
    return true;
  }

  g.queue.push({
    guideId,
    eventData: eventData && typeof eventData === 'object' ? { ...eventData } : null,
    sector,
    tick,
    wasAutoPaused: false
  });
  popNextGuideModal(s);
  return true;
}

function processGuideEvents(s, realDt) {
  const g = ensureGuidesState(s);
  if (g.activeToast) {
    g.activeToast.remainingSec -= realDt;
    if (g.activeToast.remainingSec <= 0) {
      g.activeToast = null;
    }
  }

  let maxId = lastGuideEventId;
  for (const ev of s.events || []) {
    const id = ev.id || 0;
    if (id <= lastGuideEventId) continue;
    if (id > maxId) maxId = id;
    if (ev.type && INCIDENT_GUIDES[ev.type] && !g.seen[ev.type] && g.enabled) {
      enqueueGuide(s, ev.type, {
        eventData: ev.data || null,
        sector: ev.sector || 'SYS',
        tick: ev.tick ?? s.meta.tick
      });
    }
  }
  lastGuideEventId = maxId;

  // Lightweight one-time detection for weather transitions and smoke_laser (no sim math changes)
  if (g.enabled) {
    const wType = s.world?.weather?.type;
    if (wType === 'solar_flare' && !g.seen.weather_solar_flare) {
      enqueueGuide(s, 'weather_solar_flare', { sector: 'MET', tick: s.meta.tick });
    } else if (wType === 'acid_rain' && !g.seen.weather_acid_rain) {
      enqueueGuide(s, 'weather_acid_rain', { sector: 'MET', tick: s.meta.tick });
    } else if (wType === 'blizzard' && !g.seen.weather_blizzard) {
      enqueueGuide(s, 'weather_blizzard', { sector: 'MET', tick: s.meta.tick });
    }
    if ((s.chemistry?.reactionCounts?.smoke_laser || 0) > 0 && !g.seen.chem_smoke_laser) {
      enqueueGuide(s, 'chem_smoke_laser', { sector: 'OPT', tick: s.meta.tick });
    }
  }
}

function dismissGuideModal(resumeIfAutoPaused = true) {
  const g = ensureGuidesState(state);
  const current = g.activeModal;
  if (!current) return false;
  g.activeModal = null;

  if (g.queue.length > 0) {
    const next = g.queue.shift();
    // Preserve auto-pause ownership if the previous modal auto-paused the simulation
    const carryPause = Boolean(current.wasAutoPaused && state.meta.paused);
    const autoPausedNow = Boolean(!carryPause && g.autoPause && !state.meta.paused && state.meta.gameStatus === 'playing');
    if (autoPausedNow) state.meta.paused = true;
    next.wasAutoPaused = carryPause || autoPausedNow;
    g.activeModal = next;
  } else if (resumeIfAutoPaused && current.wasAutoPaused && state.meta.paused && state.meta.gameStatus === 'playing') {
    state.meta.paused = false;
  }
  syncHud(state);
  updateHud(state);
  return true;
}

function dismissGuideToast() {
  const g = ensureGuidesState(state);
  g.activeToast = null;
  syncHud(state);
}

function jumpFromGuide(guide, eventData = null, fromToast = false) {
  if (!guide) return;
  if (fromToast) {
    dismissGuideToast();
  } else if (state.guides?.activeModal?.guideId === guide.id) {
    dismissGuideModal(true);
  }
  closeFieldManual();

  if (guide.jumpTab) {
    setDrawerTab(guide.jumpTab);
  }
  if (guide.jumpZ !== undefined && guide.jumpZ !== null) {
    const zGate = Z_LAYER_GATES[String(guide.jumpZ)];
    if (!zGate || isUnlocked(state, zGate.flag)) {
      state.meta.activeZ = guide.jumpZ;
      if (state.meta.selectedTile && guide.jumpZ !== 'xray') {
        state.meta.selectedTile.z = guide.jumpZ;
      }
    }
  }
  if (guide.jumpOverlay) {
    const ovGate = OVERLAY_GATES[guide.jumpOverlay];
    if (!ovGate || isUnlocked(state, ovGate.flag)) {
      state.meta.activeOverlay = guide.jumpOverlay;
    }
  }
  if (guide.focusEventTile && eventData && typeof eventData.x === 'number' && typeof eventData.y === 'number') {
    focusCameraOnTile(state.camera, eventData.x, eventData.y, Math.max(1.2, state.camera.zoom));
    state.meta.selectedTile = {
      x: Math.max(0, Math.min(GRID_SIZE - 1, Math.round(eventData.x))),
      y: Math.max(0, Math.min(GRID_SIZE - 1, Math.round(eventData.y))),
      z: guide.jumpZ !== undefined && guide.jumpZ !== null && guide.jumpZ !== 'xray' ? guide.jumpZ : 0
    };
  }
  syncHud(state);
  updateHud(state);
}

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = Math.max(100, Math.floor(rect.width));
  viewH = Math.max(100, Math.floor(rect.height));
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const actions = {
  onResize: resizeCanvas,
  focusCamera: (x, y, zoom) => focusCameraOnTile(state.camera, x, y, zoom),
  loadPreset: (presetId, gameMode = state.gameMode) => {
    state = createInitialState(presetId, state.meta.seed + 17, gameMode);
    lastAudioEventId = 0;
    lastGuideEventId = 0;
    accumulator = 0;
    resetAudioState();
    resetVisualFx();
    invalidateTerrainCache();
    resetWaveCalloutFade();
    focusCameraOnTile(state.camera, presetId === 'starter_site' ? 14 : 11.5, presetId === 'starter_site' ? 12 : 11.5, 0.96);
    syncHud(state);
    updateHud(state);
  },
  startGuidedShift: () => {
    const rt = getOnboardingRuntime();
    if (rt.bootPresetId !== state.meta.presetId || rt.bootGameMode !== state.gameMode) {
      actions.loadPreset(rt.bootPresetId, rt.bootGameMode);
    }
    startGuidedShift();
    state.meta.paused = false;
    if (state.meta.presetId === 'starter_site') {
      focusCameraOnTile(state.camera, 14.2, 11.4, 1.02);
    } else {
      focusCameraOnTile(state.camera, 15, 14, 0.96);
    }
    syncHud(state);
    updateHud(state);
  },
  skipToLiveCommand: () => {
    const rt = getOnboardingRuntime();
    if (rt.bootPresetId !== state.meta.presetId || rt.bootGameMode !== state.gameMode) {
      actions.loadPreset(rt.bootPresetId, rt.bootGameMode);
    }
    skipToLiveCommand();
    state.meta.paused = false;
    syncHud(state);
    updateHud(state);
  },
  dismissChecklist: () => {
    dismissChecklist();
    syncHud(state);
  },
  replayWalkthrough: () => {
    replayWalkthrough(state);
    if (state.meta.presetId === 'starter_site') {
      focusCameraOnTile(state.camera, 14.2, 11.4, 1.02);
    }
    syncHud(state);
    updateHud(state);
  },
  setSpeed: (spd) => { state.meta.speed = spd; syncHud(state); },
  setActiveZ: (z) => {
    const gate = Z_LAYER_GATES[String(z)];
    if (gate && !isUnlocked(state, gate.flag)) {
      emitEvent(state, 'z_layer_locked', `Z-layer ${z} unlocks at Tier ${gate.tier} (Wave ${UNLOCK_TIERS[gate.tier].unlockWave}).`, 'info', 'SYS');
      syncHud(state);
      return;
    }
    state.meta.activeZ = z;
    if (state.meta.selectedTile && z !== 'xray') state.meta.selectedTile.z = z;
    syncHud(state);
  },
  setOverlay: (ov) => {
    const gate = OVERLAY_GATES[ov];
    if (gate && !isUnlocked(state, gate.flag)) {
      state.meta.activeOverlay = 'standard';
      emitEvent(state, 'overlay_locked', `Overlay "${ov}" unlocks at Tier ${gate.tier} (Wave ${UNLOCK_TIERS[gate.tier].unlockWave}).`, 'info', 'SYS');
      syncHud(state);
      return;
    }
    state.meta.activeOverlay = ov;
    recordOnboardingOverlay(ov);
    syncHud(state);
  },
  togglePause: () => {
    state.meta.paused = !state.meta.paused;
    recordOnboardingModeToggle();
    addTelemetry(state, state.meta.paused ? 'Tactical Pause engaged.' : 'Simulation resumed.', 'info', 'SIM');
    syncHud(state);
  },
  togglePlanningMode: () => {
    state.meta.planningMode = !state.meta.planningMode;
    if (state.meta.planningMode) state.meta.paused = true;
    recordOnboardingModeToggle();
    addTelemetry(state, state.meta.planningMode ? 'Planning Mode enabled (paused blueprints).' : 'Planning Mode closed.', 'info', 'SIM');
    syncHud(state);
  },
  toggleMute: () => {
    const next = setMuted(!isMuted());
    state.meta.muted = next;
    syncHud(state);
  },
  startNextWave: () => {
    if (!state.meta.waveActive) {
      spawnWave(state, state.meta.wave);
      recordOnboardingWaveStarted(state.meta.wave);
    }
    syncHud(state);
  },
  rotateBuild: () => {
    state.meta.buildRotation = (state.meta.buildRotation + 1) % 4;
    const sel = state.meta.selectedTile;
    if (sel) {
      const t = getTile(state.world, sel.x, sel.y, sel.z);
      if (t?.structureId) {
        const s = state.structures.find((x) => x.id === t.structureId);
        if (s && s.type === 'conveyor') rotateStructure(state, s.id);
      }
    }
    syncHud(state);
  },
  assembleAtSelected: () => {
    const sel = state.meta.selectedTile;
    if (sel) assembleTower(state, sel.x, sel.y, sel.z, state.meta.assemblyLoadout, { powerPhase: state.meta.selectedPhase });
  },
  executeQueue: executePlanningQueue,
  fireManualSalvo,
  continueEndless: () => continueEndlessMode(state),
  dismissGuideModal,
  dismissGuideToast,
  jumpFromGuide,
  toggleGuidesEnabled: () => {
    const g = ensureGuidesState(state);
    g.enabled = !g.enabled;
    syncHud(state);
    return g.enabled;
  },
  toggleGuidesAutoPause: () => {
    const g = ensureGuidesState(state);
    g.autoPause = !g.autoPause;
    syncHud(state);
    return g.autoPause;
  },
  resetSeenGuides: () => {
    const g = ensureGuidesState(state);
    g.seen = {};
    g.seenOrder = [];
    g.queue = [];
    addTelemetry(state, 'Incident Memo history reset — popups will trigger again.', 'info', 'SYS');
    syncHud(state);
    updateHud(state);
  },
  openFieldManual: (tabId) => {
    openFieldManual(tabId);
    syncHud(state);
  },
  reopenGuideFromLog: (guideId) => {
    if (!INCIDENT_GUIDES[guideId]) return;
    closeFieldManual();
    enqueueGuide(state, guideId, { sector: 'LOG', tick: state.meta.tick, force: true, recordSeen: false });
    syncHud(state);
    updateHud(state);
  },
  saveLocal: () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      addTelemetry(state, 'Full state saved to localStorage.', 'good', 'SYS');
    } catch (err) {
      addTelemetry(state, `Save failed: ${err.message}`, 'crit', 'SYS');
    }
    updateHud(state);
  },
  loadLocal: () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) { addTelemetry(state, 'No localStorage save found.', 'warn', 'SYS'); updateHud(state); return; }
      const parsed = JSON.parse(raw);
      if (!validateLoadedState(parsed)) { addTelemetry(state, 'Invalid save schema.', 'crit', 'SYS'); updateHud(state); return; }
      state = parsed;
      setMuted(Boolean(state.meta.muted));
      initAllSystems(state);
      accumulator = 0;
      resetAudioState();
      resetVisualFx();
      invalidateTerrainCache();
      lastAudioEventId = state.events.reduce((m, e) => Math.max(m, e.id || 0), 0);
      lastGuideEventId = lastAudioEventId;
      addTelemetry(state, `Loaded save (${state.meta.presetId}, tick ${state.meta.tick}).`, 'good', 'SYS');
      syncHud(state);
      updateHud(state);
    } catch (err) {
      addTelemetry(state, `Load failed: ${err.message}`, 'crit', 'SYS');
      updateHud(state);
    }
  },
  exportJson: () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `overcomplicated-td-w${state.meta.wave}-d${state.world.time.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addTelemetry(state, 'Exported JSON save file.', 'good', 'SYS');
  },
  importJsonFile: (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!validateLoadedState(parsed)) { addTelemetry(state, 'Imported JSON invalid.', 'crit', 'SYS'); return; }
        state = parsed;
        setMuted(Boolean(state.meta.muted));
        initAllSystems(state);
        accumulator = 0;
        resetAudioState();
        resetVisualFx();
        invalidateTerrainCache();
        lastAudioEventId = state.events.reduce((m, e) => Math.max(m, e.id || 0), 0);
        lastGuideEventId = lastAudioEventId;
        addTelemetry(state, `Imported save: ${file.name}.`, 'good', 'SYS');
        syncHud(state);
        updateHud(state);
      } catch (err) {
        addTelemetry(state, `Import error: ${err.message}`, 'crit', 'SYS');
      }
    };
    reader.readAsText(file);
  }
};

// Gate DEBUG_TD behind ?debug=1 so production global scope stays clean
if (new URLSearchParams(window.location.search).get('debug') === '1') {
  window.DEBUG_TD = {
    getState: () => state,
    placeBelt: (x, y, rotation = 0, free = false) => placeStructure(state, 'conveyor', x, y, 0, { rotation, free }),
    placeBuilding: (type, x, y, z = 0, opts = {}) => placeStructure(state, type, x, y, z, opts),
    placeFoundation: (x, y, z = 0, id = 'cured_concrete', free = true) => placeFoundation(state, x, y, z, id, { free }),
    assembleTower: (x, y, z = 0, loadout = {}, opts = { free: true }) => assembleTower(state, x, y, z, loadout, opts),
    repairTower: (towerId) => repairTower(state, towerId || state.towers[0]?.id),
    setAmmoRecipe: (ammoId) => {
      const press = state.structures.find((s) => s.type === 'ammo_press');
      return press ? setAmmoPressRecipe(state, press.id, ammoId) : { ok: false };
    },
    unbalancePhase: (sectorId = 'B', phase = 'A', kw = 40) => {
      triggerPowerSpike(state, null, kw, 12);
      const sp = state.power.spikes[state.power.spikes.length - 1];
      sp.sectorId = sectorId; sp.phase = phase;
      stepPowerGrid(state, 0.016);
      return state.power.sectors[sectorId];
    },
    resetBreaker: (sectorId = 'B') => resetBreaker(state, sectorId),
    spikeReactor: (tempC = 980) => {
      if (!state.power.reactor.built) placeStructure(state, 'nuclear_reactor', 14, 10, 0, { free: true, powerPhase: 'B' });
      state.power.reactor.coreTempC = tempC;
      setReactorControls(state, { controlRodPct: 10, coolantValvePct: 5 });
      return { ...state.power.reactor };
    },
    scram: () => triggerScram(state),
    spawnDrone: (itemType = 'fmj', amount = 12) => spawnDeliveryDrone(state, null, null, { itemType, amount }),
    leakCoolant: (x = 5, y = 12, amount = 0.6) => pushCoolantLeak(state, x, y, 0, amount),
    addCasings: (x = 15, y = 10, count = 10) => pushShellCasings(state, x, y, count),
    addCorpses: (x = 14, y = 10, count = 2) => pushCorpsePile(state, x, y, count),
    assignPhase: (id, ph) => assignPhase(state, id, ph),
    spawnWave: (w = state.meta.wave) => spawnWave(state, w),
    spawnEnemy: (type = 'scout_buggy', opts = {}) => spawnEnemy(state, type, opts),
    spawnNeutral: (type = 'refugee_van', opts = {}) => spawnNeutral(state, type, opts),
    analyzeAdaptation: () => analyzeWaveAdaptation(state),
    triggerReaction: (id, x = 14, y = 10, z = 0, ctx = {}) => triggerReaction(state, id, x, y, z, ctx),
    impulse: (x, y, z, chem, amt = 0.5) => applyChemicalImpulse(state, x, y, z, chem, amt),
    hireStaff: (roleId = 'mechanic', free = false) => hireStaff(state, roleId, { free }),
    refillEspresso: (amount = 60) => refillEspresso(state, amount),
    spillCoffee: () => triggerCoffeeSpill(state),
    triggerStrike: (reason) => triggerUnionStrike(state, reason),
    negotiateUnion: (demandId = 'all') => negotiateUnion(state, demandId),
    spawnSpy: (disguise = 'mechanic') => spawnSpy(state, disguise),
    securityScan: (force = true) => runSecurityScan(state, { force }),
    failInspection: () => runInspection(state, true),
    settleInjunction: () => settleInjunction(state),
    submitPermit: (id = 'noise_variance', opts = {}) => submitPermit(state, id, opts),
    buyCommodity: (id = 'scrapIron', qty = 10) => placeMarketOrder(state, id, 'buy', qty),
    sellCommodity: (id = 'scrapIron', qty = 10) => placeMarketOrder(state, id, 'sell', qty),
    takeLoan: (amt = 1000) => takeLoan(state, amt),
    repayLoan: (id, amt) => repayLoan(state, id, amt),
    unlockTech: (id = 'hr_espresso', opts = {}) => unlockTech(state, id, opts),
    continueEndless: () => continueEndlessMode(state),
    // Phase 6: Progressive Feature Unlock helpers
    unlockTier: (tier = 1) => {
      const res = unlockTier(state, tier, 'debug');
      syncHud(state);
      updateHud(state);
      return res;
    },
    unlockAll: () => {
      const res = unlockAll(state);
      syncHud(state);
      updateHud(state);
      return res;
    },
    triggerGraceWarning: (tier = 2) => triggerGraceWarning(state, tier),
    fileExtension88B: () => {
      const res = fileExtension88B(state);
      syncHud(state);
      return res;
    },
    // Phase 7: Visual QA helpers
    setTimeOfDay: (hour = 22) => {
      const h = ((Number(hour) % 24) + 24) % 24;
      state.world.time.hour = h;
      state.world.time.sunlight = Math.max(0.14, Math.min(1, Math.sin(((h - 6) / 12) * Math.PI) * 0.86 + 0.14));
      return { hour: state.world.time.hour, sunlight: state.world.time.sunlight };
    },
    setWeather: (type = 'rain') => {
      state.world.weather.type = type;
      return state.world.weather.type;
    },
    setGraphics: (opts = {}) => {
      const next = setGraphicsSettings(opts);
      syncHud(state);
      return next;
    },
    getRenderPerf: () => getRenderPerfStats(),
    triggerGuide: (guideId, eventData = null) => {
      const ok = enqueueGuide(state, guideId, { eventData, sector: 'DBG', tick: state.meta.tick });
      syncHud(state);
      updateHud(state);
      return ok;
    }
  };
}

// Pointer Pan, Zoom-to-Cursor, Audio Unlock & Tile Interaction
let isDragging = false;
let dragMoved = false;
let dragStartX = 0;
let dragStartY = 0;
let camStartX = 0;
let camStartY = 0;
let pointerInCanvas = false;
let pointerScreenX = 0;
let pointerScreenY = 0;

window.addEventListener('pointerdown', () => unlockAudio(), { once: true });
window.addEventListener('keydown', () => unlockAudio(), { once: true });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  isDragging = true; dragMoved = false;
  dragStartX = e.clientX; dragStartY = e.clientY;
  camStartX = state.camera.x; camStartY = state.camera.y;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  pointerInCanvas = true;
  pointerScreenX = sx;
  pointerScreenY = sy;
  if (isDragging) {
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (Math.hypot(dx, dy) > 5) dragMoved = true;
    if (dragMoved) {
      state.camera.x = camStartX - dx / state.camera.zoom;
      state.camera.y = camStartY - dy / state.camera.zoom;
      state.meta.hoveredTile = null;
      hideHoverTooltip();
    }
  } else {
    state.meta.hoveredTile = screenToWorld(sx, sy, state.meta.activeZ, state.world, state.camera, viewW, viewH);
    updateHoverTooltip(state, sx, sy, viewW, viewH, false);
  }
});

canvas.addEventListener('pointerleave', () => {
  pointerInCanvas = false;
  if (!isDragging) {
    state.meta.hoveredTile = null;
    hideHoverTooltip();
  }
});

canvas.addEventListener('pointercancel', () => {
  isDragging = false;
  dragMoved = false;
  pointerInCanvas = false;
  state.meta.hoveredTile = null;
  hideHoverTooltip();
});

canvas.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  const wasDrag = dragMoved;
  isDragging = false;
  dragMoved = false;
  if (!wasDrag && e.button === 0) {
    const rect = canvas.getBoundingClientRect();
    const picked = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, state.meta.activeZ, state.world, state.camera, viewW, viewH);
    if (picked) {
      state.meta.selectedTile = picked;
      const clickedTile = getTile(state.world, picked.x, picked.y, picked.z);
      if (clickedTile?.structureId) {
        const clickedStruct = state.structures.find((x) => x.id === clickedTile.structureId);
        recordOnboardingInspectStructure(clickedStruct, state.meta.presetId);
      }
      executeToolAtTile(picked);
      syncHud(state);
      updateHud(state);
    }
  } else if (pointerInCanvas) {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    pointerScreenX = sx;
    pointerScreenY = sy;
    state.meta.hoveredTile = screenToWorld(sx, sy, state.meta.activeZ, state.world, state.camera, viewW, viewH);
    updateHoverTooltip(state, sx, sy, viewW, viewH, false);
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const cam = state.camera;
  const worldXBefore = (mx - viewW * 0.5) / cam.zoom + cam.x;
  const worldYBefore = (my - viewH * 0.5) / cam.zoom + cam.y;
  cam.zoom = Math.max(cam.minZoom, Math.min(cam.maxZoom, cam.zoom * (e.deltaY < 0 ? 1.12 : 0.89)));
  cam.x = worldXBefore - (mx - viewW * 0.5) / cam.zoom;
  cam.y = worldYBefore - (my - viewH * 0.5) / cam.zoom;
}, { passive: false });

// Full Keyboard Shortcuts
const keysDown = new Set();
window.addEventListener('keydown', (e) => {
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  const k = e.key.toLowerCase();
  keysDown.add(k);

  if (e.code === 'Space') { e.preventDefault(); actions.togglePause(); }
  else if (k === 'p') { actions.togglePlanningMode(); }
  else if (k === '1') { actions.setActiveZ(-1); }
  else if (k === '2') { actions.setActiveZ(0); }
  else if (k === '3') { actions.setActiveZ(1); }
  else if (k === '4') { actions.setActiveZ(2); }
  else if (k === '0') { actions.setActiveZ('xray'); }
  else if (e.key === 'Tab') { e.preventDefault(); cycleDrawerTab(); }
  else if (k === 'r') { actions.rotateBuild(); }
  else if (k === 'b') { setDrawerTab('grid'); }
  else if (k === 'm') { actions.toggleMute(); }
  else if (k === 'h') { toggleFieldManual(); syncHud(state); }
  else if (e.key === 'Escape') {
    if (isFieldManualOpen()) {
      closeFieldManual();
      syncHud(state);
    } else if (state.guides?.activeModal) {
      dismissGuideModal(true);
    } else {
      state.meta.activeTool = 'inspect';
      syncHud(state);
    }
  }
  else if (e.key === 'Home') { focusCameraOnTile(state.camera, 11.5, 11.5, 0.92); }
  else if (e.key === '[') {
    const idx = SPEED_OPTIONS.indexOf(state.meta.speed);
    if (idx > 0) actions.setSpeed(SPEED_OPTIONS[idx - 1]);
  } else if (e.key === ']') {
    const idx = SPEED_OPTIONS.indexOf(state.meta.speed);
    if (idx < SPEED_OPTIONS.length - 1) actions.setSpeed(SPEED_OPTIONS[idx + 1]);
  }
});
window.addEventListener('keyup', (e) => keysDown.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keysDown.clear());
window.addEventListener('resize', resizeCanvas);

// Initialize Boot Onboarding (auto-pause fresh launch until player starts)
const bootPaused = initBootOnboarding(state.meta.presetId, state.gameMode);
if (bootPaused) {
  state.meta.paused = true;
}

// Initialize UI & Start 60 Hz Loop
initHud(() => state, actions);
resizeCanvas();
focusCameraOnTile(state.camera, 12.5, 11.5, 0.94);

let lastFrameMs = performance.now();
let accumulator = 0;
let animTime = 0;
let uiTimer = 0;

function frame(nowMs) {
  const realDt = Math.min(0.1, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  animTime += realDt;

  const panSpeed = 420 / state.camera.zoom;
  if (keysDown.has('w') || keysDown.has('arrowup')) state.camera.y -= panSpeed * realDt;
  if (keysDown.has('s') || keysDown.has('arrowdown')) state.camera.y += panSpeed * realDt;
  if (keysDown.has('a') || keysDown.has('arrowleft')) state.camera.x -= panSpeed * realDt;
  if (keysDown.has('d') || keysDown.has('arrowright')) state.camera.x += panSpeed * realDt;
  if (keysDown.has('q')) state.camera.zoom = Math.max(state.camera.minZoom, state.camera.zoom * (1 - 0.9 * realDt));
  if (keysDown.has('e')) state.camera.zoom = Math.min(state.camera.maxZoom, state.camera.zoom * (1 + 0.9 * realDt));

  if (!state.meta.paused && state.meta.gameStatus === 'playing') {
    accumulator += realDt * state.meta.speed;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 20) {
      stepWorld(state, FIXED_DT);
      stepPowerGrid(state, FIXED_DT);
      stepLogistics(state, FIXED_DT);
      stepChemistry(state, FIXED_DT);
      stepEnemies(state, FIXED_DT);
      stepTowers(state, FIXED_DT);
      stepStaff(state, FIXED_DT);
      stepBureaucracy(state, FIXED_DT);
      if (state.world.flowField.dirty) computeFlowField(state.world, state.hq);
      state.meta.tick += 1;
      state.meta.simTime += FIXED_DT;
      accumulator -= FIXED_DT;
      steps += 1;
    }
  }

  lastAudioEventId = processAudioEvents(state, lastAudioEventId);
  processGuideEvents(state, realDt);
  stepOnboardingTimers(state, realDt);
  stepAudio(state, realDt);
  const isPanKey = keysDown.has('w') || keysDown.has('arrowup') || keysDown.has('s') || keysDown.has('arrowdown') || keysDown.has('a') || keysDown.has('arrowleft') || keysDown.has('d') || keysDown.has('arrowright');
  renderWorld(ctx, state, viewW, viewH, animTime);
  if (pointerInCanvas && !isPanKey && !(isDragging && dragMoved)) {
    updateHoverTooltip(state, pointerScreenX, pointerScreenY, viewW, viewH, false);
  } else {
    hideHoverTooltip();
  }

  uiTimer += realDt;
  if (uiTimer >= 0.1) {
    uiTimer = 0;
    syncHud(state);
    updateHud(state);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
