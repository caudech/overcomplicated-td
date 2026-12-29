// src/ui/hud.js — Full "Nuclear Submarine Command Cockpit" HUD with 10 interactive drawer tabs.
import {
  ADAPTATION_GEAR,
  ALTITUDE_BANDS,
  AMMO_TYPES,
  BUILDINGS,
  FOUNDATIONS,
  MARKET_COMMODITIES,
  MAX_WAVES,
  OVERLAYS,
  PERMITS,
  RESOURCE_ORDER,
  RESOURCES,
  SEASONS,
  SPEED_OPTIONS,
  STAFF_ROLES,
  SURFACES,
  TECH_TREE,
  TOWER_PARTS,
  WEATHER_TYPES
} from '../config/data.js';
import { getTile, tileIndex } from '../sim/world.js';
import {
  cleanTileWaste,
  setAmmoPressRecipe,
  spawnDeliveryDrone
} from '../sim/logistics.js';
import {
  assignPhase,
  cleanSolarArray,
  resetBreaker,
  setReactorControls,
  triggerScram
} from '../sim/power.js';
import { repairTower } from '../sim/towers.js';
import {
  assignStaff,
  fireStaff,
  hireStaff,
  negotiateUnion,
  refillEspresso,
  runSecurityScan
} from '../sim/staff.js';
import {
  placeMarketOrder,
  repayLoan,
  runInspection,
  settleInjunction,
  startResearch,
  submitPermit,
  takeLoan,
  unlockTech
} from '../sim/bureaucracy.js';
import { isMuted, playSfx } from '../audio/synth.js';
import {
  getGraphicsSettings,
  getRenderPerfStats,
  setGraphicsSettings
} from '../render/renderer.js';
import {
  CURRENCY_GATES,
  OVERLAY_GATES,
  TAB_GATES,
  UNLOCK_TIERS,
  Z_LAYER_GATES,
  fileExtension88B,
  getNextTierInfo,
  isUnlocked,
  unlockTier
} from '../sim/unlocks.js';

export const DRAWER_TABS = [
  { id: 'build', label: 'Build' },
  { id: 'assembly', label: 'Parts' },
  { id: 'logistics', label: 'Logist' },
  { id: 'grid', label: 'Grid/Nuc' },
  { id: 'hr', label: 'HR/Union' },
  { id: 'legal', label: 'Legal' },
  { id: 'market', label: 'Market' },
  { id: 'tech', label: 'Tech' },
  { id: 'intel', label: 'Intel' },
  { id: 'overrides', label: 'Override' }
];

const BUILDABLE_LIST = Object.values(BUILDINGS).filter((b) => b.id !== 'hq_bunker' && b.id !== 'basic_turret');
const BUILDING_UI_GATES = {
  pipe: { flag: 'coolantPipes', tier: 1 },
  sump_pump: { flag: 'coolantPipes', tier: 1 },
  solar_array: { flag: 'solarWind', tier: 2 },
  wind_turbine: { flag: 'solarWind', tier: 2 },
  drone_pad: { flag: 'dronesZPlus2', tier: 2 },
  bridge_span: { flag: 'zPlus1', tier: 3 },
  nuclear_reactor: { flag: 'nuclearReactor', tier: 5 }
};
const DIR_NAMES = ['EAST', 'SOUTH', 'WEST', 'NORTH'];

let getStateRef = null;
let actionsRef = null;
let els = {};
let selectedCommodityId = 'scrapIron';
let selectedDroneItem = 'fmj';
let lastTabRendered = null;
let lastStructuralKey = '';

function fmtCost(cost) {
  if (!cost) return 'Free';
  const parts = [];
  if (cost.credits) parts.push(`$${cost.credits}`);
  if (cost.scrapIron) parts.push(`${cost.scrapIron}Fe`);
  if (cost.refinedCopper) parts.push(`${cost.refinedCopper}Cu`);
  if (cost.enrichedUranium) parts.push(`${cost.enrichedUranium}U`);
  if (cost.coolantL) parts.push(`${cost.coolantL}L`);
  if (cost.liquidNitrogenL) parts.push(`${cost.liquidNitrogenL}LN2`);
  return parts.join(' ') || 'Free';
}

function formatHour(h) {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h - Math.floor(h)) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function barHtml(pct, cls = '') {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  return `<div class="bar-track"><div class="bar-fill ${cls}" style="width:${p}%"></div></div>`;
}

function getSelectedStructAndTower(state) {
  const ref = state.meta.selectedTile;
  if (!ref) return { tile: null, struct: null, tower: null };
  const tile = getTile(state.world, ref.x, ref.y, ref.z);
  const struct = tile?.structureId ? state.structures.find((s) => s.id === tile.structureId) : null;
  const tower = struct ? state.towers.find((t) => t.structureId === struct.id) : null;
  return { tile, struct, tower };
}

function buildStaticBars() {
  // 9 Resource chips
  els.resourcesBar.innerHTML = '';
  for (const id of RESOURCE_ORDER) {
    const def = RESOURCES[id];
    const chip = document.createElement('div');
    chip.className = 'res-chip';
    chip.title = `${def.label} (${def.unit})`;
    chip.innerHTML = `<span class="res-abbr" style="color:${def.color}">${def.abbr}</span><span id="res-${id}">0</span>`;
    els.resourcesBar.appendChild(chip);
  }

  // Speed strip (0.1x..4x)
  els.speedButtons.innerHTML = '';
  for (const spd of SPEED_OPTIONS) {
    const btn = document.createElement('button');
    btn.className = 'ctrl-btn speed-btn';
    btn.textContent = `${spd}x`;
    btn.dataset.speed = String(spd);
    btn.addEventListener('click', () => {
      playSfx('uiClick');
      actionsRef.setSpeed(spd);
    });
    els.speedButtons.appendChild(btn);
  }

  // Z-Layer buttons
  const zItems = [
    { value: 2, label: 'Z+2 AIR', key: '4' },
    { value: 1, label: 'Z+1 ELEV', key: '3' },
    { value: 0, label: 'Z0 GND', key: '2' },
    { value: -1, label: 'Z-1 SUB', key: '1' },
    { value: 'xray', label: 'X-RAY ALL Z-LAYERS', key: '0', cls: 'z-btn-xray' }
  ];
  els.zLayerButtons.innerHTML = '';
  for (const item of zItems) {
    const btn = document.createElement('button');
    btn.className = `ctrl-btn sm ${item.cls || ''}`;
    btn.dataset.z = String(item.value);
    btn.title = `${item.label} (Key ${item.key})`;
    btn.textContent = item.label;
    btn.addEventListener('click', () => {
      playSfx('uiClick');
      actionsRef.setActiveZ(item.value);
    });
    els.zLayerButtons.appendChild(btn);
  }

  // 12 Live Heatmap Overlay buttons
  els.overlayButtons.innerHTML = '';
  for (const ov of OVERLAYS) {
    const btn = document.createElement('button');
    btn.className = 'overlay-btn';
    btn.dataset.overlay = ov.id;
    btn.title = ov.desc;
    btn.innerHTML = `<span>${ov.label}</span><span class="overlay-tag">${ov.short}</span>`;
    btn.addEventListener('click', () => {
      playSfx('uiClick');
      actionsRef.setOverlay(ov.id);
    });
    els.overlayButtons.appendChild(btn);
  }

  // 10 Command Drawer tabs
  els.drawerTabs.innerHTML = '';
  for (const tab of DRAWER_TABS) {
    const btn = document.createElement('button');
    btn.className = 'tab-btn';
    btn.dataset.tab = tab.id;
    btn.textContent = tab.label;
    btn.addEventListener('click', () => {
      playSfx('uiClick');
      setDrawerTab(tab.id);
    });
    els.drawerTabs.appendChild(btn);
  }
}

export function setDrawerTab(tabId) {
  const state = getStateRef();
  if (!DRAWER_TABS.some((t) => t.id === tabId)) return;
  state.meta.activeDrawerTab = tabId;
  if (!state.meta.drawerOpen) toggleDrawer();
  syncHud(state);
  renderActiveTab(state, true);
}

export function cycleDrawerTab() {
  const state = getStateRef();
  if (!state.meta.drawerOpen) {
    toggleDrawer();
    return;
  }
  const idx = DRAWER_TABS.findIndex((t) => t.id === state.meta.activeDrawerTab);
  const next = DRAWER_TABS[(idx + 1) % DRAWER_TABS.length];
  setDrawerTab(next.id);
}

export function toggleDrawer() {
  const state = getStateRef();
  state.meta.drawerOpen = !state.meta.drawerOpen;
  els.rightDrawer.classList.toggle('collapsed', !state.meta.drawerOpen);
  els.btnToggleDrawer.textContent = state.meta.drawerOpen ? 'DRAWER ▸' : '◂ DRAWER';
  actionsRef.onResize();
}

export function initHud(getState, actions) {
  getStateRef = getState;
  actionsRef = actions;

  els = {
    presetSelect: document.getElementById('preset-select'),
    modeSelect: document.getElementById('mode-select'),
    btnResetSite: document.getElementById('btn-reset-site'),
    btnStartWave: document.getElementById('btn-start-wave'),
    unlockBanner: document.getElementById('unlock-banner'),
    resourcesBar: document.getElementById('resources-bar'),
    speedButtons: document.getElementById('speed-buttons'),
    zLayerButtons: document.getElementById('z-layer-buttons'),
    overlayButtons: document.getElementById('overlay-buttons'),
    btnPause: document.getElementById('btn-pause'),
    btnPlan: document.getElementById('btn-plan'),
    btnMute: document.getElementById('btn-mute'),
    gfxQuality: document.getElementById('gfx-quality'),
    btnShake: document.getElementById('btn-shake'),
    btnScanlines: document.getElementById('btn-scanlines'),
    vpScanlines: document.getElementById('vp-scanlines'),
    btnSave: document.getElementById('btn-save'),
    btnLoad: document.getElementById('btn-load'),
    btnExport: document.getElementById('btn-export'),
    btnImport: document.getElementById('btn-import'),
    btnScramTop: document.getElementById('btn-scram-top'),
    importFileInput: document.getElementById('import-file-input'),
    btnToggleDrawer: document.getElementById('btn-toggle-drawer'),
    rightDrawer: document.getElementById('right-drawer'),
    drawerTabs: document.getElementById('drawer-tabs'),
    drawerBody: document.getElementById('drawer-tab-body'),
    telemetryLog: document.getElementById('telemetry-log'),
    modeLed: document.getElementById('mode-led'),
    modeText: document.getElementById('mode-text'),
    sysLed: document.getElementById('sys-led'),
    vpCursorBadge: document.getElementById('vp-cursor-badge'),
    hudWave: document.getElementById('hud-wave'),
    hudWaveTimer: document.getElementById('hud-wave-timer'),
    hudHq: document.getElementById('hud-hq'),
    hudClock: document.getElementById('hud-clock'),
    hudSeason: document.getElementById('hud-season'),
    hudWeather: document.getElementById('hud-weather'),
    hudTemp: document.getElementById('hud-temp'),
    hudWind: document.getElementById('hud-wind'),
    endgameModal: document.getElementById('endgame-modal'),
    endgameTitle: document.getElementById('endgame-title'),
    endgameReason: document.getElementById('endgame-reason'),
    endgameStats: document.getElementById('endgame-stats'),
    btnEndgameEndless: document.getElementById('btn-endgame-endless'),
    btnEndgameRestart: document.getElementById('btn-endgame-restart')
  };

  buildStaticBars();

  // Top bar listeners
  els.presetSelect.addEventListener('change', () => actionsRef.loadPreset(els.presetSelect.value, els.modeSelect?.value));
  els.modeSelect?.addEventListener('change', () => actionsRef.loadPreset(els.presetSelect.value, els.modeSelect.value));
  els.btnResetSite.addEventListener('click', () => actionsRef.loadPreset(getStateRef().meta.presetId, getStateRef().gameMode));
  els.btnStartWave.addEventListener('click', () => { playSfx('uiClick'); actionsRef.startNextWave(); });
  els.btnPause.addEventListener('click', () => { playSfx('uiClick'); actionsRef.togglePause(); });
  els.btnPlan.addEventListener('click', () => { playSfx('uiClick'); actionsRef.togglePlanningMode(); });
  els.btnMute.addEventListener('click', () => actionsRef.toggleMute());
  els.gfxQuality?.addEventListener('change', () => {
    setGraphicsSettings({ quality: els.gfxQuality.value });
    playSfx('uiClick');
    syncHud(getStateRef());
  });
  els.btnShake?.addEventListener('click', () => {
    const cur = getGraphicsSettings();
    setGraphicsSettings({ cameraShake: !cur.cameraShake });
    playSfx('uiClick');
    syncHud(getStateRef());
  });
  els.btnScanlines?.addEventListener('click', () => {
    const cur = getGraphicsSettings();
    setGraphicsSettings({ scanlines: !cur.scanlines });
    playSfx('uiClick');
    syncHud(getStateRef());
  });
  els.btnSave.addEventListener('click', () => { playSfx('stampThud'); actionsRef.saveLocal(); });
  els.btnLoad.addEventListener('click', () => { playSfx('uiClick'); actionsRef.loadLocal(); });
  els.btnExport.addEventListener('click', () => { playSfx('uiClick'); actionsRef.exportJson(); });
  els.btnImport.addEventListener('click', () => els.importFileInput.click());
  els.importFileInput.addEventListener('change', (ev) => {
    const file = ev.target.files?.[0];
    if (file) actionsRef.importJsonFile(file);
    els.importFileInput.value = '';
  });
  els.btnScramTop.addEventListener('click', () => {
    triggerScram(getStateRef());
    syncHud(getStateRef());
    renderActiveTab(getStateRef(), true);
  });

  els.btnToggleDrawer.addEventListener('click', toggleDrawer);
  document.getElementById('btn-cam-reset').addEventListener('click', () => actionsRef.focusCamera(11.5, 11.5, 0.92));
  document.getElementById('btn-cam-starter').addEventListener('click', () => actionsRef.focusCamera(15, 12, 1.35));
  document.getElementById('btn-cam-hq').addEventListener('click', () => {
    const s = getStateRef();
    actionsRef.focusCamera(s.hq.x, s.hq.y, 1.35);
  });

  els.btnEndgameEndless.addEventListener('click', () => {
    actionsRef.continueEndless();
    syncHud(getStateRef());
  });
  els.btnEndgameRestart.addEventListener('click', () => {
    actionsRef.loadPreset(getStateRef().meta.presetId);
  });

  const s = getStateRef();
  syncHud(s);
  renderActiveTab(s, true);
}

export function syncHud(state) {
  els.presetSelect.value = state.meta.presetId;
  if (els.modeSelect) els.modeSelect.value = state.gameMode || 'progressive';
  els.btnPause.classList.toggle('warn-active', state.meta.paused);
  els.btnPause.textContent = state.meta.paused ? 'RESUME' : 'PAUSE';
  els.btnPlan.classList.toggle('active', state.meta.planningMode);
  els.btnMute.classList.toggle('warn-active', isMuted());
  els.btnMute.textContent = isMuted() ? 'MUTE' : 'SFX';
  const gfx = getGraphicsSettings();
  if (els.gfxQuality) els.gfxQuality.value = gfx.quality;
  if (els.btnShake) els.btnShake.classList.toggle('active', gfx.cameraShake);
  if (els.btnScanlines) els.btnScanlines.classList.toggle('active', gfx.scanlines);
  if (els.vpScanlines) els.vpScanlines.classList.toggle('hidden', !gfx.scanlines);
  if (els.btnScramTop) {
    const nucOn = isUnlocked(state, 'nuclearReactor');
    els.btnScramTop.classList.toggle('locked-ctrl', !nucOn);
    els.btnScramTop.disabled = !nucOn;
  }

  for (const btn of els.speedButtons.querySelectorAll('button')) {
    btn.classList.toggle('active', Number(btn.dataset.speed) === state.meta.speed);
  }
  // Apply locked padlock badges to Z-layer buttons
  for (const btn of els.zLayerButtons.querySelectorAll('button')) {
    const gate = Z_LAYER_GATES[btn.dataset.z];
    const locked = gate && !isUnlocked(state, gate.flag);
    btn.classList.toggle('active', btn.dataset.z === String(state.meta.activeZ));
    btn.classList.toggle('locked-ctrl', Boolean(locked));
    const existing = btn.querySelector('.lock-badge');
    if (locked && !existing) {
      btn.insertAdjacentHTML('beforeend', `<span class="lock-badge">🔒W${UNLOCK_TIERS[gate.tier].unlockWave}</span>`);
    } else if (!locked && existing) {
      existing.remove();
    }
  }
  // Apply locked padlock badges to heatmap overlay buttons
  for (const btn of els.overlayButtons.querySelectorAll('button')) {
    const gate = OVERLAY_GATES[btn.dataset.overlay];
    const locked = gate && !isUnlocked(state, gate.flag);
    btn.classList.toggle('active', btn.dataset.overlay === state.meta.activeOverlay);
    btn.classList.toggle('locked-ctrl', Boolean(locked));
    const tag = btn.querySelector('.overlay-tag');
    if (tag) {
      tag.textContent = locked ? `🔒W${UNLOCK_TIERS[gate.tier].unlockWave}` : (OVERLAYS.find((o) => o.id === btn.dataset.overlay)?.short || '');
    }
  }
  // Apply locked padlock badges to 10 drawer tabs
  for (const btn of els.drawerTabs.querySelectorAll('button')) {
    const gate = TAB_GATES[btn.dataset.tab];
    const locked = gate && !isUnlocked(state, gate.flag);
    const baseLabel = DRAWER_TABS.find((t) => t.id === btn.dataset.tab)?.label || btn.dataset.tab;
    btn.classList.toggle('active', btn.dataset.tab === state.meta.activeDrawerTab);
    btn.classList.toggle('locked-ctrl', Boolean(locked));
    btn.textContent = locked ? `🔒${baseLabel}` : baseLabel;
  }
  // Apply locked dimming to resource chips
  for (const id of RESOURCE_ORDER) {
    const gate = CURRENCY_GATES[id];
    const locked = gate && !isUnlocked(state, gate.flag);
    const chip = document.getElementById(`res-${id}`)?.parentElement;
    if (chip) chip.classList.toggle('locked-ctrl', Boolean(locked));
  }

  const zLabel = state.meta.activeZ === 'xray' ? 'X-RAY' : `Z${state.meta.activeZ >= 0 ? '+' : ''}${state.meta.activeZ}`;
  const anyAlert = (isUnlocked(state, 'nuclearReactor') && state.power.reactor.coreTempC >= 850) ||
    (isUnlocked(state, 'unionsStrikes') && state.staff.strikeActive) ||
    (isUnlocked(state, 'bureaucracyPermits') && state.bureaucracy.injunctionActive) ||
    (isUnlocked(state, 'breakers') && Object.values(state.power.sectors).some((sc) => sc.breakerTripped));
  if (anyAlert) {
    els.modeLed.className = 'led led-crimson';
    els.sysLed.className = 'led led-crimson';
  } else if (state.meta.planningMode || state.meta.paused) {
    els.modeLed.className = 'led led-amber';
    els.sysLed.className = 'led led-amber';
  } else {
    els.modeLed.className = 'led led-green';
    els.sysLed.className = 'led led-green';
  }
  const toolTag = state.meta.activeTool !== 'inspect' ? ` · ${state.meta.activeTool.toUpperCase()}` : '';
  const modeTag = state.gameMode === 'progressive' ? `T${state.unlocks?.currentTier ?? 0} · ` : '';
  els.modeText.textContent = `${modeTag}${state.meta.planningMode ? 'PLAN' : state.meta.paused ? 'PAUSED' : `LIVE ${state.meta.speed}x`} · ${zLabel}${toolTag}`;

  // Non-blocking Unlock Briefing Banner
  renderUnlockBanner(state);

  // Endgame modal visibility
  if (state.meta.gameStatus === 'victory' || state.meta.gameStatus === 'defeat') {
    els.endgameModal.classList.remove('hidden');
    const isWin = state.meta.gameStatus === 'victory';
    els.endgameTitle.textContent = isWin ? 'VICTORY — COMPLIANCE ACHIEVED' : 'DEFEAT — SYSTEMIC COLLAPSE';
    els.endgameTitle.className = `modal-title ${isWin ? 'green' : 'crimson'}`;
    els.endgameReason.textContent = isWin
      ? `Survived Wave ${MAX_WAVES} solvent, reactor intact, and EPA compliance satisfied.`
      : (state.meta.defeatReason || 'Critical operational failure.');
    els.endgameStats.innerHTML = [
      ['Wave Reached', String(state.meta.wave)],
      ['HQ Integrity', `${Math.round(state.hq.integrity)}/${state.hq.maxIntegrity}`],
      ['Credits', `$${Math.round(state.resources.credits)}`],
      ['Kills', String(state.enemies.totalKills || 0)],
      ['Fines Paid', `$${state.bureaucracy.finesTotal}`],
      ['Tech Unlocked', `${state.tech.unlocked.length}/${TECH_TREE.length}`]
    ].map(([k, v]) => `<div class="kv-k">${k}</div><div class="kv-v">${v}</div>`).join('');
    els.btnEndgameEndless.classList.toggle('hidden', !isWin);
  } else {
    els.endgameModal.classList.add('hidden');
  }
}

export function updateHud(state) {
  els.hudWave.textContent = `${state.meta.wave}/${MAX_WAVES}`;
  els.hudWaveTimer.textContent = state.meta.waveActive ? 'LIVE' : `${Math.ceil(state.meta.waveTimer)}s`;
  els.hudHq.textContent = String(Math.round(state.hq.integrity));
  els.hudHq.className = `val ${state.hq.integrity > 500 ? 'green' : state.hq.integrity > 250 ? 'amber' : 'crimson'}`;

  for (const id of RESOURCE_ORDER) {
    const el = document.getElementById(`res-${id}`);
    if (el) el.textContent = String(Math.round(state.resources[id] ?? 0));
  }

  const t = state.world.time;
  const w = state.world.weather;
  const season = SEASONS[t.seasonIndex] || SEASONS[0];
  const wDef = WEATHER_TYPES[w.type] || WEATHER_TYPES.clear;
  els.hudClock.textContent = `D${t.day} ${formatHour(t.hour)}`;
  els.hudSeason.textContent = season.label.slice(0, 3).toUpperCase();
  els.hudSeason.style.color = season.color;
  els.hudWeather.textContent = wDef.label.toUpperCase();
  els.hudWeather.style.color = wDef.color;
  els.hudTemp.textContent = `${t.ambientTempC.toFixed(1)}°C`;
  els.hudWind.textContent = `${w.windSpeed.toFixed(1)}m/s`;

  const cursor = state.meta.hoveredTile || state.meta.selectedTile;
  const perf = getRenderPerfStats();
  if (cursor) {
    const tile = getTile(state.world, cursor.x, cursor.y, cursor.z);
    els.vpCursorBadge.textContent = `TILE: (${cursor.x},${cursor.y},Z${cursor.z}) | SEC: ${tile ? tile.sector : '—'} | ELEV: ${tile ? tile.elevation : 0} | ZOOM: ${Math.round(state.camera.zoom * 100)}% | ${perf.fps}fps (${perf.avgDrawMs.toFixed(1)}ms)`;
  }

  // Telemetry Ticker fed from state.events (fallback state.telemetry)
  const feed = (state.events && state.events.length > 0 ? state.events : state.telemetry).slice(-10).reverse();
  els.telemetryLog.innerHTML = feed.map((ev) => {
    const cls = ev.severity === 'crit' ? 'tel-crit' : ev.severity === 'warn' ? 'tel-warn' : ev.severity === 'good' ? 'tel-good' : 'tel-info';
    return `<span class="tel-item ${cls}"><span class="tel-sec">[${esc(ev.sector)}]</span>${esc(ev.message)}</span>`;
  }).join('');

  if (!state.meta.drawerOpen) return;

  // Avoid wiping DOM while user interacts with slider/select inside drawer
  const active = document.activeElement;
  const interacting = active && els.drawerBody.contains(active) && (active.tagName === 'INPUT' || active.tagName === 'SELECT');
  if (interacting) {
    if (state.meta.activeDrawerTab === 'market') drawMarketChart(state);
    return;
  }

  const key = `${state.meta.activeDrawerTab}|${state.meta.selectedTile?.x},${state.meta.selectedTile?.y},${state.meta.selectedTile?.z}|${state.meta.activeTool}|${state.meta.selectedBuildType}|${state.meta.selectedFoundation}|${state.meta.buildRotation}|${state.planningQueue.length}|${state.staff.roster.length}|${state.staff.strikeActive}|${state.bureaucracy.injunctionActive}|${state.bureaucracy.loans.length}|${state.tech.unlocked.length}|${state.power.sectors.A.breakerTripped}${state.power.sectors.B.breakerTripped}${state.power.sectors.C.breakerTripped}|${Math.floor(state.meta.simTime * 2)}`;
  if (key !== lastStructuralKey) {
    lastStructuralKey = key;
    renderActiveTab(state, false);
  } else if (state.meta.activeDrawerTab === 'market') {
    drawMarketChart(state);
  }
}

function drawMarketChart(state) {
  const canvas = document.getElementById('market-spark-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#070a0f';
  ctx.fillRect(0, 0, w, h);

  const hist = state.market.history[selectedCommodityId] || [];
  if (hist.length < 2) return;
  const minP = Math.min(...hist) * 0.94;
  const maxP = Math.max(...hist) * 1.06;
  const span = Math.max(0.1, maxP - minP);

  // Subtle horizontal grid
  ctx.strokeStyle = 'rgba(148,163,184,0.12)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const gy = (h * i) / 4;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.beginPath();
  hist.forEach((p, idx) => {
    const px = (idx / Math.max(1, hist.length - 1)) * (w - 16) + 8;
    const py = h - 10 - ((p - minP) / span) * (h - 22);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  const last = hist[hist.length - 1];
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 10px monospace';
  ctx.fillText(`${selectedCommodityId.toUpperCase()}: $${last.toFixed(2)}`, 8, 13);
  ctx.fillStyle = '#64748b';
  ctx.fillText(`HI $${maxP.toFixed(1)}`, w - 68, 13);
  ctx.fillText(`LO $${minP.toFixed(1)}`, w - 68, h - 4);
}

function renderUnlockBanner(state) {
  if (!els.unlockBanner) return;
  const brief = state.unlocks?.activeBriefing;
  if (!brief) {
    els.unlockBanner.classList.add('hidden');
    return;
  }
  const next = getNextTierInfo(state);
  const extLeft = Math.max(0, 3 - (state.unlocks?.extensionsUsed || 0));
  const extCost = isUnlocked(state, 'bureaucracyPermits') ? '2 Stamps' : '$500';
  els.unlockBanner.classList.remove('hidden');
  els.unlockBanner.innerHTML = `
    <div class="unlock-banner-head">
      <span>TIER ${brief.tier} UNLOCKED — ${esc(brief.title)}</span>
      <button class="ctrl-btn xs" id="btn-banner-dismiss">DISMISS</button>
    </div>
    <div class="unlock-banner-meta">${esc(brief.summary)}${brief.graceActive ? ' <strong class="amber">[1-Wave Soft Grace Active]</strong>' : ''}</div>
    <div class="unlock-banner-demo">FREE DEMO GRANT: ${esc(brief.demoAsset)}</div>
    <div class="unlock-banner-actions">
      <label class="unlock-toggle">
        <input type="checkbox" id="chk-auto-pause" ${state.unlocks.autoPauseOnUnlock ? 'checked' : ''} />
        Auto-Pause on Unlock
      </label>
      ${next ? `<button class="ctrl-btn xs" id="btn-ext-88b" ${extLeft <= 0 ? 'disabled' : ''}>Form 88-B Delay W${next.effectiveWave} (${extCost}, ${extLeft} left)</button>` : ''}
    </div>`;

  els.unlockBanner.querySelector('#btn-banner-dismiss')?.addEventListener('click', () => {
    state.unlocks.activeBriefing = null;
    els.unlockBanner.classList.add('hidden');
  });
  els.unlockBanner.querySelector('#chk-auto-pause')?.addEventListener('change', (ev) => {
    state.unlocks.autoPauseOnUnlock = Boolean(ev.target.checked);
  });
  els.unlockBanner.querySelector('#btn-ext-88b')?.addEventListener('click', () => {
    fileExtension88B(state);
    playSfx('stampThud');
    syncHud(state);
  });
}

function renderActiveTab(state, force) {
  const tab = state.meta.activeDrawerTab || 'build';
  if (!force && lastTabRendered === tab && document.activeElement && els.drawerBody.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') {
    return;
  }
  lastTabRendered = tab;
  const body = els.drawerBody;
  const { tile, struct, tower } = getSelectedStructAndTower(state);

  // Graceful locked-tab view with "Unlock Tier [N] Early" action
  const tabGate = TAB_GATES[tab];
  if (tabGate && !isUnlocked(state, tabGate.flag)) {
    const tDef = UNLOCK_TIERS[tabGate.tier];
    const effWave = tDef.unlockWave + (state.unlocks?.waveOffset || 0);
    const extLeft = Math.max(0, 3 - (state.unlocks?.extensionsUsed || 0));
    body.innerHTML = `
      <div class="panel-card">
        <div class="card-title"><span>🔒 LOCKED — TIER ${tDef.tier}</span><span>WAVE ${effWave}</span></div>
        <div class="help-line"><strong>${esc(tDef.title)}</strong></div>
        <div class="help-line">${esc(tDef.summary)}</div>
        <div class="unlock-banner-demo">Demo grant on unlock: ${esc(tDef.demoAssetDesc)}</div>
        <div class="btn-row">
          <button class="ctrl-btn sm active" id="btn-early-unlock">UNLOCK TIER ${tDef.tier} EARLY</button>
          <button class="ctrl-btn sm" id="btn-tab-ext88b" ${extLeft <= 0 ? 'disabled' : ''}>FORM 88-B (${extLeft}/3)</button>
        </div>
      </div>`;
    body.querySelector('#btn-early-unlock')?.addEventListener('click', () => {
      unlockTier(state, tDef.tier, 'early');
      playSfx('stampThud');
      syncHud(state);
      renderActiveTab(state, true);
    });
    body.querySelector('#btn-tab-ext88b')?.addEventListener('click', () => {
      fileExtension88B(state);
      playSfx('stampThud');
      syncHud(state);
      renderActiveTab(state, true);
    });
    return;
  }

  if (tab === 'build') {
    const queue = state.planningQueue || [];
    body.innerHTML = `
      <div class="panel-card">
        <div class="card-title"><span>TOOL MODE</span><span class="dim">ROT: ${DIR_NAMES[state.meta.buildRotation % 4]} [R]</span></div>
        <div class="btn-row">
          <button class="ctrl-btn sm ${state.meta.activeTool === 'inspect' ? 'active' : ''}" data-tool="inspect">INSPECT</button>
          <button class="ctrl-btn sm ${state.meta.activeTool === 'foundation' ? 'active' : ''}" data-tool="foundation">FOUND.</button>
          <button class="ctrl-btn sm ${state.meta.activeTool === 'build' ? 'active' : ''}" data-tool="build">BUILD</button>
          <button class="ctrl-btn sm ${state.meta.activeTool === 'demolish' ? 'danger-btn' : ''}" data-tool="demolish">RAZOR</button>
        </div>
        <div class="btn-row">
          <button class="ctrl-btn sm" id="btn-rot-build">ROTATE [R]</button>
          ${['A', 'B', 'C'].map((ph) => `<button class="ctrl-btn sm ${state.meta.selectedPhase === ph ? 'active' : ''}" data-bphase="${ph}">Φ${ph}</button>`).join('')}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">FOUNDATIONS (6)</div>
        <div class="build-grid">
          ${FOUNDATIONS.map((f) => `<button class="ctrl-btn build-btn ${state.meta.activeTool === 'foundation' && state.meta.selectedFoundation === f.id ? 'active' : ''}" data-found="${f.id}"><span>${f.label}</span><span class="build-cost">${f.maxLoadTons}t · ${fmtCost(f.cost)}</span></button>`).join('')}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">INFRASTRUCTURE (${BUILDABLE_LIST.length})</div>
        <div class="build-grid">
          ${BUILDABLE_LIST.map((b) => {
            const g = BUILDING_UI_GATES[b.id];
            const locked = g && !isUnlocked(state, g.flag);
            return `<button class="ctrl-btn build-btn ${locked ? 'locked-ctrl' : ''} ${!locked && state.meta.activeTool === 'build' && state.meta.selectedBuildType === b.id ? 'active' : ''}" data-build="${b.id}" ${locked ? 'disabled' : ''}><span>${locked ? '🔒' : ''}${b.label}</span><span class="build-cost">${locked ? `W${UNLOCK_TIERS[g.tier].unlockWave}` : fmtCost(b.cost)}</span></button>`;
          }).join('')}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title"><span>PLANNING QUEUE (${queue.length})</span><span class="dim">${state.meta.planningMode ? 'QUEUING' : 'LIVE'}</span></div>
        <div class="btn-row">
          <button class="ctrl-btn sm good-active" id="btn-exec-plan" ${queue.length === 0 ? 'disabled' : ''}>EXECUTE QUEUE</button>
          <button class="ctrl-btn sm" id="btn-clear-plan" ${queue.length === 0 ? 'disabled' : ''}>CLEAR</button>
        </div>
        ${queue.length ? `<div class="help-line">${queue.slice(0, 6).map((q) => `• ${q.kind}: ${q.id} @ (${q.x},${q.y},Z${q.z})`).join('<br/>')}</div>` : '<div class="help-line">Enable PLAN [P] to queue orders while paused.</div>'}
      </div>`;

    body.querySelectorAll('[data-tool]').forEach((el) => el.addEventListener('click', () => {
      state.meta.activeTool = el.dataset.tool; syncHud(state); renderActiveTab(state, true);
    }));
    body.querySelectorAll('[data-bphase]').forEach((el) => el.addEventListener('click', () => {
      state.meta.selectedPhase = el.dataset.bphase; renderActiveTab(state, true);
    }));
    body.querySelectorAll('[data-found]').forEach((el) => el.addEventListener('click', () => {
      state.meta.activeTool = 'foundation'; state.meta.selectedFoundation = el.dataset.found; syncHud(state); renderActiveTab(state, true);
    }));
    body.querySelectorAll('[data-build]').forEach((el) => el.addEventListener('click', () => {
      state.meta.activeTool = 'build'; state.meta.selectedBuildType = el.dataset.build; syncHud(state); renderActiveTab(state, true);
    }));
    body.querySelector('#btn-rot-build')?.addEventListener('click', () => { actionsRef.rotateBuild(); renderActiveTab(state, true); });
    body.querySelector('#btn-exec-plan')?.addEventListener('click', () => { actionsRef.executeQueue(); renderActiveTab(state, true); });
    body.querySelector('#btn-clear-plan')?.addEventListener('click', () => { state.planningQueue = []; renderActiveTab(state, true); });
    return;
  }

  if (tab === 'assembly') {
    const lo = state.meta.assemblyLoadout;
    const ch = TOWER_PARTS.chassis.find((p) => p.id === lo.chassis) || TOWER_PARTS.chassis[0];
    const br = TOWER_PARTS.barrels.find((p) => p.id === lo.barrel) || TOWER_PARTS.barrels[0];
    const op = TOWER_PARTS.optics.find((p) => p.id === lo.optics) || TOWER_PARTS.optics[0];
    const cl = TOWER_PARTS.cooling.find((p) => p.id === lo.cooling) || TOWER_PARTS.cooling[0];
    const cm = TOWER_PARTS.computers.find((p) => p.id === lo.computer) || TOWER_PARTS.computers[0];
    const rg = TOWER_PARTS.regulators.find((p) => p.id === lo.regulator) || TOWER_PARTS.regulators[0];
    const weight = ch.weightTons + br.weightTons + op.weightTons + cl.weightTons + cm.weightTons + rg.weightTons;
    const drawKw = (br.powerKw + op.powerKw + cl.powerKw + cm.powerKw) * (1 + rg.lossPct);
    const foundMax = tile?.maxLoadTons ?? 28;
    const overload = weight > foundMax;

    const makeSel = (key, label, list) => `
      <div class="field-row">
        <span class="field-label">${label} (${list.length})</span>
        <select class="ctrl-select full" data-part="${key}">
          ${list.map((p) => `<option value="${p.id}" ${lo[key] === p.id ? 'selected' : ''}>${p.label} (${p.weightTons}t)</option>`).join('')}
        </select>
      </div>`;

    body.innerHTML = `
      <div class="panel-card ${overload ? 'alert-crit' : ''}">
        <div class="card-title"><span>6-PART MODULAR ASSEMBLY</span><span>${weight.toFixed(1)}/${foundMax}t</span></div>
        ${makeSel('chassis', 'CHASSIS', TOWER_PARTS.chassis)}
        ${makeSel('barrel', 'BARREL', TOWER_PARTS.barrels)}
        ${makeSel('optics', 'OPTICS / SENSOR', TOWER_PARTS.optics)}
        ${makeSel('cooling', 'COOLING SYSTEM', TOWER_PARTS.cooling)}
        ${makeSel('computer', 'FIRE-CONTROL CPU', TOWER_PARTS.computers)}
        ${makeSel('regulator', 'POWER REGULATOR', TOWER_PARTS.regulators)}
        <div class="kv-grid">
          <div class="kv-k">Est. Power</div><div class="kv-v">${drawKw.toFixed(1)} kW (Φ${state.meta.selectedPhase})</div>
          <div class="kv-k">Bandwidth</div><div class="kv-v">${op.bandwidthMbps + cm.bandwidthMbps} Mbps</div>
          <div class="kv-k">Target Tile</div><div class="kv-v">${tile ? `(${tile.x},${tile.y},Z${tile.z}) ${tile.foundation || 'native'}` : 'None'}</div>
          <div class="kv-k">Load Check</div><div class="kv-v ${overload ? 'crimson' : 'green'}">${overload ? 'OVERLOAD RISK!' : 'SAFE'}</div>
        </div>
        <div class="btn-row">
          <button class="ctrl-btn sm good-active" id="btn-assemble-now">ASSEMBLE ON TILE</button>
          <button class="ctrl-btn sm ${state.meta.activeTool === 'assemble' ? 'active' : ''}" id="btn-assemble-tool">ARM TOOL</button>
        </div>
      </div>
      ${tower ? `
      <div class="panel-card">
        <div class="card-title"><span>SELECTED TOWER</span><span>${tower.melted ? 'MELTED' : tower.jammed ? 'JAMMED' : 'OK'}</span></div>
        <div class="kv-grid">
          <div class="kv-k">Temp / Dur.</div><div class="kv-v">${tower.tempC.toFixed(0)}°C / ${Math.round(tower.durability)}%</div>
          <div class="kv-k">Shots / Hits</div><div class="kv-v">${tower.shotsFired} / ${tower.hits}</div>
          <div class="kv-k">Ping / Loss</div><div class="kv-v">${tower.latencyMs}ms / ${tower.packetLossPct}%</div>
        </div>
        <button class="ctrl-btn sm full" id="btn-repair-tw">REPAIR / UNJAM TOWER</button>
      </div>` : ''}`;

    body.querySelectorAll('[data-part]').forEach((el) => el.addEventListener('change', () => {
      state.meta.assemblyLoadout[el.dataset.part] = el.value;
      renderActiveTab(state, true);
    }));
    body.querySelector('#btn-assemble-now')?.addEventListener('click', () => {
      actionsRef.assembleAtSelected();
      renderActiveTab(state, true);
    });
    body.querySelector('#btn-assemble-tool')?.addEventListener('click', () => {
      state.meta.activeTool = 'assemble'; syncHud(state); renderActiveTab(state, true);
    });
    body.querySelector('#btn-repair-tw')?.addEventListener('click', () => {
      if (tower) { repairTower(state, tower.id); renderActiveTab(state, true); }
    });
    return;
  }

  if (tab === 'logistics') {
    const press = struct?.type === 'ammo_press' ? struct : state.structures.find((s) => s.type === 'ammo_press');
    const tp = state.logistics.throughputPerMin;
    body.innerHTML = `
      <div class="panel-card">
        <div class="card-title">SUPPLY CHAIN TELEMETRY</div>
        <div class="kv-grid">
          <div class="kv-k">Belt Items</div><div class="kv-v">${state.logistics.beltItems.length}</div>
          <div class="kv-k">Active Drones</div><div class="kv-v">${state.logistics.drones.length}</div>
          <div class="kv-k">Ore / Ingot / Ammo</div><div class="kv-v">${tp.iron} / ${tp.copper} / ${tp.ammo} /m</div>
          <div class="kv-k">Total Crafted</div><div class="kv-v">${state.logistics.stats?.ammoCrafted || 0}</div>
          <div class="kv-k">Coolant Leaked</div><div class="kv-v">${(state.logistics.stats?.coolantLeakedL || 0).toFixed(1)} L</div>
          <div class="kv-k">Drone Collisions</div><div class="kv-v">${state.logistics.stats?.droneCollisions || 0}</div>
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">AMMO PRESS RECIPE (12 TYPES)</div>
        ${press ? `
        <select class="ctrl-select full" id="sel-press-recipe">
          ${AMMO_TYPES.map((a) => {
            const locked = a.id !== 'fmj' && !isUnlocked(state, 'allAmmoTypes');
            return `<option value="${a.id}" ${press.meta?.recipe === a.id ? 'selected' : ''} ${locked ? 'disabled' : ''}>${locked ? '🔒W6 ' : ''}${a.label} (${a.legalTier})</option>`;
          }).join('')}
        </select>
        <div class="help-line">${press.label}: In ${press.meta?.inputBuffer || 0} / Out ${press.meta?.outputBuffer || 0}</div>` : '<div class="empty-msg">No Ammo Press placed yet.</div>'}
      </div>
      <div class="panel-card ${!isUnlocked(state, 'dronesZPlus2') ? 'locked-ctrl' : ''}">
        <div class="card-title"><span>DRONE DISPATCH (Z+2)</span>${!isUnlocked(state, 'dronesZPlus2') ? '<span>🔒W4</span>' : ''}</div>
        <select class="ctrl-select full" id="sel-drone-item" ${!isUnlocked(state, 'dronesZPlus2') ? 'disabled' : ''}>
          ${AMMO_TYPES.map((a) => `<option value="${a.id}" ${selectedDroneItem === a.id ? 'selected' : ''}>${a.label}</option>`).join('')}
        </select>
        <button class="ctrl-btn sm full" id="btn-launch-drone" ${!isUnlocked(state, 'dronesZPlus2') ? 'disabled' : ''}>LAUNCH DRONE (12x -> ${struct ? esc(struct.label) : 'Turret'})</button>
      </div>
      <div class="panel-card">
        <div class="card-title">WASTE &amp; JANITORIAL</div>
        <div class="kv-grid">
          <div class="kv-k">Tile Casings</div><div class="kv-v">${tile?.casings || 0}</div>
          <div class="kv-k">Tile Corpses</div><div class="kv-v">${tile?.corpses || 0}</div>
          <div class="kv-k">Coolant Puddle</div><div class="kv-v">${Math.round((tile?.coolantPuddle || 0) * 100)}%</div>
        </div>
        <button class="ctrl-btn sm full" id="btn-sweep-tile" ${!tile ? 'disabled' : ''}>SWEEP SELECTED TILE</button>
      </div>`;

    body.querySelector('#sel-press-recipe')?.addEventListener('change', (ev) => {
      if (press) {
        const res = setAmmoPressRecipe(state, press.id, ev.target.value);
        if (!res.ok) ev.target.value = press.meta?.recipe || 'fmj';
        else playSfx('uiClick');
      }
    });
    body.querySelector('#sel-drone-item')?.addEventListener('change', (ev) => { selectedDroneItem = ev.target.value; });
    body.querySelector('#btn-launch-drone')?.addEventListener('click', () => {
      spawnDeliveryDrone(state, null, struct?.id || null, { itemType: selectedDroneItem, amount: 12 });
      playSfx('uiClick');
      renderActiveTab(state, true);
    });
    body.querySelector('#btn-sweep-tile')?.addEventListener('click', () => {
      if (tile) cleanTileWaste(state, tile.x, tile.y, tile.z, 20);
      playSfx('uiClick');
      renderActiveTab(state, true);
    });
    return;
  }

  if (tab === 'grid') {
    const pwr = state.power;
    const r = pwr.reactor;
    const batPct = (state.resources.batteryKwh / Math.max(1, pwr.batteryMaxKwh)) * 100;
    const net = pwr.network;
    body.innerHTML = `
      <div class="panel-card">
        <div class="card-title"><span>3-PHASE GRID STATUS</span><span class="${pwr.brownoutActive ? 'crimson' : 'green'}">${pwr.brownoutActive ? 'BROWNOUT' : 'NOMINAL'}</span></div>
        <div class="kv-grid">
          <div class="kv-k">Gen / Demand</div><div class="kv-v">${pwr.generationKw} / ${pwr.demandKw} kW</div>
          <div class="kv-k">Carbon Output</div><div class="kv-v">${pwr.carbonEmissions.toFixed(1)} kg</div>
          <div class="kv-k">Bandwidth</div><div class="kv-v">${net.usedMbps}/${net.capacityMbps} Mbps (${net.packetLossPct}% loss)</div>
          <div class="kv-k">Battery</div><div class="kv-v">${state.resources.batteryKwh.toFixed(1)}/${pwr.batteryMaxKwh} kWh</div>
        </div>
        ${barHtml(batPct, batPct > 40 ? 'green' : batPct > 15 ? 'amber' : 'crimson')}
      </div>
      ${['A', 'B', 'C'].map((sid) => {
        const sc = pwr.sectors[sid];
        const maxL = Math.max(25, sc.ratingKw / 3);
        return `
        <div class="panel-card ${sc.breakerTripped ? 'alert-crit' : ''}">
          <div class="card-title"><span>${sc.label}</span><span class="${sc.breakerTripped ? 'crimson' : 'green'}">${sc.breakerTripped ? 'TRIPPED' : `${sc.imbalancePct}% IMB`}</span></div>
          <div class="phase-bars">
            <span class="crimson">ΦA</span>${barHtml((sc.phaseLoad.A / maxL) * 100, 'crimson')}<span>${sc.phaseLoad.A.toFixed(1)}kW</span>
            <span class="amber">ΦB</span>${barHtml((sc.phaseLoad.B / maxL) * 100, 'amber')}<span>${sc.phaseLoad.B.toFixed(1)}kW</span>
            <span class="cyan">ΦC</span>${barHtml((sc.phaseLoad.C / maxL) * 100, '')}<span>${sc.phaseLoad.C.toFixed(1)}kW</span>
          </div>
          <div class="btn-row">
            <button class="ctrl-btn sm ${sc.breakerTripped ? 'danger-btn' : ''}" data-reset-brk="${sid}">RESET BREAKER</button>
            <button class="ctrl-btn sm ${sc.autoRelay ? 'good-active' : ''}" data-auto-brk="${sid}">AUTO: ${sc.autoRelay ? 'ON' : 'OFF'}</button>
          </div>
        </div>`;
      }).join('')}
      ${struct ? `
      <div class="panel-card">
        <div class="card-title">SELECTED: ${esc(struct.label)}</div>
        <div class="btn-row">
          ${['A', 'B', 'C'].map((ph) => `<button class="ctrl-btn sm ${struct.powerPhase === ph ? 'active' : ''}" data-assign-ph="${ph}">Φ${ph}</button>`).join('')}
          ${struct.type === 'solar_array' ? '<button class="ctrl-btn sm" id="btn-clean-solar">CLEAN DUST</button>' : ''}
        </div>
      </div>` : ''}
      <div class="panel-card ${!isUnlocked(state, 'nuclearReactor') ? 'locked-ctrl' : r.coreTempC >= 850 ? 'alert-crit' : ''}">
        <div class="card-title"><span>NUCLEAR REACTOR</span><span>${!isUnlocked(state, 'nuclearReactor') ? '🔒W12' : r.built ? `${Math.round(r.coreTempC)}°C` : 'UNBUILT'}</span></div>
        <div class="kv-grid">
          <div class="kv-k">Output / Xenon</div><div class="kv-v">${r.outputKw} kW / ${Math.round(r.xenonPoison)}%</div>
          <div class="kv-k">SCRAM State</div><div class="kv-v ${r.scrammed ? 'crimson' : 'green'}">${r.scrammed ? 'SCRAMMED' : 'ACTIVE'}</div>
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>Control Rod Insertion</span><strong>${Math.round(r.controlRodPct)}%</strong></div>
          <input type="range" id="sl-rods" min="0" max="100" value="${Math.round(r.controlRodPct)}" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''} />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>Coolant Flow Valve</span><strong>${Math.round(r.coolantValvePct)}%</strong></div>
          <input type="range" id="sl-coolant" min="0" max="100" value="${Math.round(r.coolantValvePct)}" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''} />
        </div>
        <button class="ctrl-btn sm danger-btn full" id="btn-scram-tab" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''}>EMERGENCY SCRAM</button>
      </div>`;

    body.querySelectorAll('[data-reset-brk]').forEach((el) => el.addEventListener('click', () => {
      resetBreaker(state, el.dataset.resetBrk); playSfx('breakerTrip'); renderActiveTab(state, true);
    }));
    body.querySelectorAll('[data-auto-brk]').forEach((el) => el.addEventListener('click', () => {
      const sc = state.power.sectors[el.dataset.autoBrk];
      sc.autoRelay = !sc.autoRelay; renderActiveTab(state, true);
    }));
    body.querySelectorAll('[data-assign-ph]').forEach((el) => el.addEventListener('click', () => {
      if (struct) assignPhase(state, struct.id, el.dataset.assignPh);
      renderActiveTab(state, true);
    }));
    body.querySelector('#btn-clean-solar')?.addEventListener('click', () => {
      if (struct) cleanSolarArray(state, struct.id);
      renderActiveTab(state, true);
    });
    body.querySelector('#sl-rods')?.addEventListener('input', (ev) => {
      const v = Number(ev.target.value);
      setReactorControls(state, { controlRodPct: v });
      const lbl = ev.target.previousElementSibling?.querySelector('strong');
      if (lbl) lbl.textContent = `${Math.round(v)}%`;
    });
    body.querySelector('#sl-coolant')?.addEventListener('input', (ev) => {
      const v = Number(ev.target.value);
      setReactorControls(state, { coolantValvePct: v });
      const lbl = ev.target.previousElementSibling?.querySelector('strong');
      if (lbl) lbl.textContent = `${Math.round(v)}%`;
    });
    body.querySelector('#btn-scram-tab')?.addEventListener('click', () => {
      triggerScram(state); renderActiveTab(state, true);
    });
    return;
  }

  if (tab === 'hr') {
    const st = state.staff;
    body.innerHTML = `
      <div class="panel-card ${st.strikeActive ? 'alert-crit' : ''}">
        <div class="card-title"><span>ESPRESSO &amp; UNION</span><span>${st.strikeActive ? 'STRIKE!' : `${Math.round(st.unionTension)}% TENSION`}</span></div>
        <div class="kv-grid">
          <div class="kv-k">Espresso Tank</div><div class="kv-v">${Math.round(st.espressoLevel)}% (${st.coffeeBeans} beans)</div>
          <div class="kv-k">Unionized</div><div class="kv-v">${st.unionized ? 'YES' : 'NO'}</div>
        </div>
        ${barHtml(st.espressoLevel, 'amber')}
        <div class="btn-row">
          <button class="ctrl-btn sm good-active" id="btn-refill-coffee">REFILL ESPRESSO</button>
          ${st.strikeActive ? '<button class="ctrl-btn sm danger-btn" id="btn-neg-all">SETTLE ALL DEMANDS</button>' : ''}
        </div>
        ${st.unionDemands.length ? st.unionDemands.filter((d) => !d.resolved).map((d) => `<button class="ctrl-btn sm" data-neg="${d.id}">${d.label} ($${d.costCredits})</button>`).join('') : ''}
      </div>
      <div class="panel-card">
        <div class="card-title">HIRE STAFF (6 ROLES)</div>
        <div class="build-grid">
          ${STAFF_ROLES.map((r) => {
            const locked = (r.id !== 'janitor' && r.id !== 'mechanic') && !isUnlocked(state, 'fullStaff');
            return `<button class="ctrl-btn build-btn ${locked ? 'locked-ctrl' : ''}" data-hire="${r.id}" ${locked ? 'disabled' : ''}><span>${locked ? '🔒' : ''}${r.label}</span><span class="build-cost">${locked ? 'W9' : `$${Math.round(r.wagePerWave * 1.4)} · $${r.wagePerWave}/w`}</span></button>`;
          }).join('')}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">ROSTER (${st.roster.length})</div>
        ${st.roster.map((e) => `
          <div class="tech-item">
            <div class="card-title"><span>${esc(e.name)} (${e.role})</span><span class="${e.onStrike ? 'crimson' : 'green'}">${e.onStrike ? 'STRIKE' : `$${e.wage}/w`}</span></div>
            <div class="kv-grid">
              <div class="kv-k">Fatigue / Morale</div><div class="kv-v">${Math.round(e.fatigue)}% / ${Math.round(e.morale)}%</div>
              <div class="kv-k">Caffeine / Stress</div><div class="kv-v">${Math.round(e.caffeine)}% / ${Math.round(e.stress)}%</div>
            </div>
            <div class="btn-row">
              ${struct ? `<button class="ctrl-btn xs" data-assign-emp="${e.id}">ASSIGN</button>` : ''}
              <button class="ctrl-btn xs danger-btn" data-fire-emp="${e.id}">FIRE</button>
            </div>
          </div>`).join('')}
      </div>`;

    body.querySelector('#btn-refill-coffee')?.addEventListener('click', () => {
      refillEspresso(state, 60); playSfx('coffeePour'); renderActiveTab(state, true);
    });
    body.querySelector('#btn-neg-all')?.addEventListener('click', () => {
      negotiateUnion(state, 'all'); renderActiveTab(state, true);
    });
    body.querySelectorAll('[data-neg]').forEach((el) => el.addEventListener('click', () => {
      negotiateUnion(state, el.dataset.neg); renderActiveTab(state, true);
    }));
    body.querySelectorAll('[data-hire]').forEach((el) => el.addEventListener('click', () => {
      const res = hireStaff(state, el.dataset.hire);
      if (res.ok) playSfx(isUnlocked(state, 'bureaucracyPermits') ? 'stampThud' : 'uiClick');
      renderActiveTab(state, true);
    }));
    body.querySelectorAll('[data-assign-emp]').forEach((el) => el.addEventListener('click', () => {
      if (struct) assignStaff(state, el.dataset.assignEmp, struct.id);
      renderActiveTab(state, true);
    }));
    body.querySelectorAll('[data-fire-emp]').forEach((el) => el.addEventListener('click', () => {
      fireStaff(state, el.dataset.fireEmp); renderActiveTab(state, true);
    }));
    return;
  }

  if (tab === 'legal') {
    const b = state.bureaucracy;
    body.innerHTML = `
      <div class="panel-card ${b.injunctionActive ? 'alert-crit' : ''}">
        <div class="card-title"><span>COMPLIANCE &amp; EPA</span><span>REP ${b.reputation}/100</span></div>
        <div class="kv-grid">
          <div class="kv-k">Fines Total</div><div class="kv-v crimson">$${b.finesTotal}</div>
          <div class="kv-k">Noise Peak / Cap</div><div class="kv-v">${(state.world.environmentMeta?.peakNoiseDb || 0).toFixed(1)} / ${b.noiseCapDb} dB</div>
          <div class="kv-k">Lawsuits Active</div><div class="kv-v">${b.lawsuitsActive}</div>
          <div class="kv-k">Audits (P/F)</div><div class="kv-v">${b.inspectionsPassed} / ${b.inspectionsFailed}</div>
        </div>
        <div class="btn-row">
          <button class="ctrl-btn sm" id="btn-run-audit">RUN INSPECTION</button>
          ${b.injunctionActive ? '<button class="ctrl-btn sm danger-btn" id="btn-settle-inj">SETTLE INJUNCTION</button>' : ''}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">PERMITS &amp; STAMPING (5)</div>
        ${PERMITS.map((p) => {
          const slot = b.permits[p.id] || { granted: false, pending: false, remainingSec: 0 };
          return `
          <div class="tech-item ${slot.granted ? 'unlocked' : ''}">
            <div class="card-title"><span>${p.label}</span><span class="${slot.granted ? 'green' : slot.pending ? 'amber' : 'dim'}">${slot.granted ? 'STAMPED' : slot.pending ? `${Math.ceil(slot.remainingSec)}s` : `${p.stampsCost}S/$${p.feeCredits}`}</span></div>
            <div class="tech-meta">${p.effect}</div>
            ${!slot.granted && !slot.pending ? `<button class="ctrl-btn xs" data-permit="${p.id}">SUBMIT &amp; STAMP</button>` : ''}
          </div>`;
        }).join('')}
      </div>`;

    body.querySelector('#btn-run-audit')?.addEventListener('click', () => {
      runInspection(state, false); playSfx('stampThud'); renderActiveTab(state, true);
    });
    body.querySelector('#btn-settle-inj')?.addEventListener('click', () => {
      settleInjunction(state); renderActiveTab(state, true);
    });
    body.querySelectorAll('[data-permit]').forEach((el) => el.addEventListener('click', () => {
      submitPermit(state, el.dataset.permit); playSfx('stampThud'); renderActiveTab(state, true);
    }));
    return;
  }

  if (tab === 'market') {
    const m = state.market;
    const cDef = MARKET_COMMODITIES.find((c) => c.id === selectedCommodityId) || MARKET_COMMODITIES[0];
    const price = m.prices[cDef.id] || cDef.basePrice;
    body.innerHTML = `
      <div class="panel-card">
        <div class="card-title"><span>COMMODITIES EXCHANGE</span><span>TARIFF ${Math.round(m.tariffRate * 100)}%</span></div>
        <canvas id="market-spark-canvas" class="spark-canvas" width="290" height="92"></canvas>
        <div class="build-grid">
          ${MARKET_COMMODITIES.map((c) => {
            const p = m.prices[c.id] || c.basePrice;
            const d = (((p - c.basePrice) / c.basePrice) * 100).toFixed(0);
            return `<button class="ctrl-btn sm ${selectedCommodityId === c.id ? 'active' : ''}" data-comm="${c.id}">${c.label.split(' ')[0]} $${p.toFixed(1)} (${d >= 0 ? '+' : ''}${d}%)</button>`;
          }).join('')}
        </div>
        <div class="btn-row">
          <button class="ctrl-btn sm good-active" id="btn-buy-10">BUY 10 ($${Math.round(price * 10 * (1 + m.tariffRate))})</button>
          <button class="ctrl-btn sm" id="btn-sell-10">SELL 10</button>
        </div>
        ${m.pendingShipments.length ? `<div class="help-line">In transit: ${m.pendingShipments.map((sh) => `${sh.qty} ${sh.commodityId} (${Math.ceil(sh.etaSec)}s)`).join(', ')}</div>` : ''}
      </div>
      <div class="panel-card">
        <div class="card-title"><span>BANK LOANS</span><span>${state.bureaucracy.loans.length} ACTIVE</span></div>
        <button class="ctrl-btn sm full" id="btn-take-loan">TAKE $1,000 LOAN (8%/wave)</button>
        ${state.bureaucracy.loans.map((l) => `
          <div class="btn-row" style="align-items:center">
            <span class="mono-val">${l.id}: $${l.balance.toFixed(0)}</span>
            <button class="ctrl-btn xs" data-repay="${l.id}">REPAY</button>
          </div>`).join('')}
      </div>`;

    drawMarketChart(state);
    body.querySelectorAll('[data-comm]').forEach((el) => el.addEventListener('click', () => {
      selectedCommodityId = el.dataset.comm; renderActiveTab(state, true);
    }));
    body.querySelector('#btn-buy-10')?.addEventListener('click', () => {
      placeMarketOrder(state, selectedCommodityId, 'buy', 10); renderActiveTab(state, true);
    });
    body.querySelector('#btn-sell-10')?.addEventListener('click', () => {
      placeMarketOrder(state, selectedCommodityId, 'sell', 10); renderActiveTab(state, true);
    });
    body.querySelector('#btn-take-loan')?.addEventListener('click', () => {
      takeLoan(state, 1000, 0.08); renderActiveTab(state, true);
    });
    body.querySelectorAll('[data-repay]').forEach((el) => el.addEventListener('click', () => {
      repayLoan(state, el.dataset.repay); renderActiveTab(state, true);
    }));
    return;
  }

  if (tab === 'tech') {
    const unlocked = state.tech.unlocked;
    body.innerHTML = `
      <div class="panel-card">
        <div class="card-title"><span>TECH TREE (${unlocked.length}/${TECH_TREE.length})</span><span>PATENT $${state.tech.patentFeesDue}/w</span></div>
        ${state.tech.researching ? `<div class="help-line">Researching: ${esc(state.tech.researching)} (${Math.round(state.tech.progress * 100)}%)</div>${barHtml(state.tech.progress * 100, 'amber')}` : ''}
      </div>
      ${TECH_TREE.map((node) => {
        const done = unlocked.includes(node.id);
        const prereqOk = node.prereqs.every((p) => unlocked.includes(p));
        return `
        <div class="tech-item ${done ? 'unlocked' : ''}">
          <div class="tech-name">${node.branch}: ${node.label}</div>
          <div class="tech-meta">${node.effect}</div>
          <div class="tech-trade">Side effect: ${node.tradeoff}</div>
          ${done ? '<div class="green" style="font-size:8px;font-weight:700">UNLOCKED</div>' : `<div class="btn-row"><button class="ctrl-btn xs" data-res="${node.id}" ${!prereqOk ? 'disabled' : ''}>RESEARCH ($${node.costCredits}/${node.stamps}S)</button><button class="ctrl-btn xs" data-unl="${node.id}" ${!prereqOk ? 'disabled' : ''}>INSTANT</button></div>`}
        </div>`;
      }).join('')}`;

    body.querySelectorAll('[data-res]').forEach((el) => el.addEventListener('click', () => {
      startResearch(state, el.dataset.res); renderActiveTab(state, true);
    }));
    body.querySelectorAll('[data-unl]').forEach((el) => el.addEventListener('click', () => {
      unlockTech(state, el.dataset.unl); playSfx('stampThud'); renderActiveTab(state, true);
    }));
    return;
  }

  if (tab === 'intel') {
    const spiesSuspected = state.staff.roster.filter((e) => e.isSpy).length;
    const gears = state.world.adaptationProfile.activeGears || [];
    const rxTotal = Object.values(state.chemistry.reactionCounts || {}).reduce((a, b) => a + b, 0);
    const tileRows = tile ? [
      ['Coords', `(${tile.x},${tile.y},Z${tile.z}) ${tile.sector}`],
      ['Surface', SURFACES[tile.surface]?.label || tile.surface],
      ['Elev / Flow', `${tile.elevation}m / ${state.world.flowField.dist[tileIndex(tile.x, tile.y)] >= 999999 ? 'BLK' : state.world.flowField.dist[tileIndex(tile.x, tile.y)].toFixed(1)}`],
      ['Temp / Noise', `${tile.tempC.toFixed(1)}°C / ${tile.noiseDb.toFixed(1)} dB`],
      ['H2O / Ice', `${Math.round(tile.moisture * 100)}% / ${Math.round(tile.ice * 100)}%`],
      ['Ping / Volt', `${tile.latencyMs >= 900 ? 'NO' : `${tile.latencyMs}ms`} / ${Math.round(tile.voltage * 100)}%`],
      ['LOS / Load', `${Math.round(tile.losVisibility * 100)}% / ${tile.loadTons}/${tile.maxLoadTons}t`],
      ['Waste', `B:${tile.casings} C:${tile.corpses} P:${Math.round((tile.coolantPuddle || 0) * 100)}%`]
    ] : [];

    body.innerHTML = `
      <div class="panel-card">
        <div class="card-title"><span>TILE INSPECTOR</span><span>${tile ? tile.sector : '—'}</span></div>
        ${tile ? `<div class="kv-grid">${tileRows.map(([k, v]) => `<div class="kv-k">${k}</div><div class="kv-v">${v}</div>`).join('')}</div>` : '<div class="empty-msg">Click any tile on the map.</div>'}
      </div>
      <div class="panel-card">
        <div class="card-title"><span>COUNTER-INTEL &amp; THREATS</span><span>${state.enemies.active.length} ACT</span></div>
        <div class="kv-grid">
          <div class="kv-k">Neutrals On Road</div><div class="kv-v">${state.enemies.neutrals.length}</div>
          <div class="kv-k">Spies Caught</div><div class="kv-v">${state.staff.spiesCaught}</div>
          <div class="kv-k">Anomalies Detected</div><div class="kv-v ${spiesSuspected ? 'amber' : 'green'}">${spiesSuspected ? 'FLAGGED' : 'CLEAR'}</div>
          <div class="kv-k">Chem Reactions</div><div class="kv-v">${rxTotal}</div>
          <div class="kv-k">Adaptation Gears</div><div class="kv-v">${gears.length ? gears.map((g) => ADAPTATION_GEAR.find((x) => x.id === g)?.label.split(' ')[0] || g).join(', ') : 'None'}</div>
        </div>
        <button class="ctrl-btn sm full" id="btn-sec-scan">RUN COUNTER-INTEL SCAN</button>
      </div>`;

    body.querySelector('#btn-sec-scan')?.addEventListener('click', () => {
      runSecurityScan(state); playSfx('uiClick'); renderActiveTab(state, true);
    });
    return;
  }

  // Tab 10: [Overrides] — real-time submarine manual override console
  const ov = state.overrides;
  const r = state.power.reactor;
  const freqs = [...new Set(state.enemies.active.filter((e) => e.shieldFreqHz > 0).map((e) => e.shieldFreqHz))];
  body.innerHTML = `
    <div class="panel-card">
      <div class="card-title">RADAR &amp; SHIELD HARMONICS</div>
      <div class="slider-row">
        <div class="slider-head"><span>Radar Gain</span><strong>${Math.round(ov.radarGain * 100)}%</strong></div>
        <input type="range" id="ov-radar-gain" min="0.2" max="1.5" step="0.05" value="${ov.radarGain}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>Radar PRF</span><strong>${ov.radarPrf} Hz</strong></div>
        <input type="range" id="ov-radar-prf" min="200" max="1200" step="50" value="${ov.radarPrf}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>Shield Harmonic Frequency</span><strong>${ov.shieldFreqHz} Hz</strong></div>
        <input type="range" id="ov-shield-hz" min="1000" max="5000" step="100" value="${ov.shieldFreqHz}" />
      </div>
      ${freqs.length ? `<div class="btn-row">${freqs.map((hz) => `<button class="ctrl-btn xs ${ov.shieldFreqHz === hz ? 'active' : ''}" data-hz="${hz}">TUNE ${hz}Hz</button>`).join('')}</div>` : ''}
      <div class="btn-row">
        ${ALTITUDE_BANDS.map((b) => `<button class="ctrl-btn xs ${ov.aaAltitudeBand === b.id ? 'active' : ''}" data-band="${b.id}">AA: ${b.id.toUpperCase()}</button>`).join('')}
      </div>
    </div>
    <div class="panel-card">
      <div class="card-title">MANUAL ARTILLERY DIRECTOR</div>
      <div class="slider-row">
        <div class="slider-head"><span>Elevation</span><strong>${ov.artilleryElevationDeg}°</strong></div>
        <input type="range" id="ov-art-el" min="10" max="80" step="1" value="${ov.artilleryElevationDeg}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>Azimuth</span><strong>${ov.artilleryAzimuthDeg}°</strong></div>
        <input type="range" id="ov-art-az" min="0" max="359" step="1" value="${ov.artilleryAzimuthDeg}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>Powder Charge</span><strong>${Math.round(ov.artilleryCharge * 100)}%</strong></div>
        <input type="range" id="ov-art-ch" min="0.2" max="1.2" step="0.05" value="${ov.artilleryCharge}" />
      </div>
      <button class="ctrl-btn sm danger-btn full" id="btn-fire-manual">FIRE MANUAL SALVO</button>
    </div>
    <div class="panel-card">
      <div class="card-title"><span>NUCLEAR &amp; BREAKER SWITCHES</span>${!isUnlocked(state, 'nuclearReactor') ? '<span>NUC 🔒W12</span>' : ''}</div>
      <div class="slider-row ${!isUnlocked(state, 'nuclearReactor') ? 'locked-ctrl' : ''}">
        <div class="slider-head"><span>Control Rod %</span><strong>${Math.round(r.controlRodPct)}%</strong></div>
        <input type="range" id="ov-rods" min="0" max="100" value="${Math.round(r.controlRodPct)}" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''} />
      </div>
      <div class="slider-row ${!isUnlocked(state, 'nuclearReactor') ? 'locked-ctrl' : ''}">
        <div class="slider-head"><span>Coolant Valve %</span><strong>${Math.round(r.coolantValvePct)}%</strong></div>
        <input type="range" id="ov-cool" min="0" max="100" value="${Math.round(r.coolantValvePct)}" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''} />
      </div>
      <div class="btn-row">
        ${['A', 'B', 'C'].map((sid) => {
          const tripped = state.power.sectors[sid].breakerTripped;
          return `<button class="ctrl-btn sm ${tripped ? 'danger-btn' : 'good-active'}" data-flip-brk="${sid}">SEC ${sid}: ${tripped ? 'OPEN' : 'CLOSED'}</button>`;
        }).join('')}
      </div>
    </div>`;

  const bindSlider = (sel, setter, fmt) => {
    body.querySelector(sel)?.addEventListener('input', (ev) => {
      const v = Number(ev.target.value);
      setter(v);
      const lbl = ev.target.previousElementSibling?.querySelector('strong');
      if (lbl) lbl.textContent = fmt(v);
    });
  };
  bindSlider('#ov-radar-gain', (v) => { ov.radarGain = v; }, (v) => `${Math.round(v * 100)}%`);
  bindSlider('#ov-radar-prf', (v) => { ov.radarPrf = v; }, (v) => `${v} Hz`);
  bindSlider('#ov-shield-hz', (v) => { ov.shieldFreqHz = v; }, (v) => `${v} Hz`);
  body.querySelectorAll('[data-hz]').forEach((el) => el.addEventListener('click', () => { ov.shieldFreqHz = Number(el.dataset.hz); renderActiveTab(state, true); }));
  body.querySelectorAll('[data-band]').forEach((el) => el.addEventListener('click', () => { ov.aaAltitudeBand = el.dataset.band; renderActiveTab(state, true); }));
  bindSlider('#ov-art-el', (v) => { ov.artilleryElevationDeg = v; }, (v) => `${v}°`);
  bindSlider('#ov-art-az', (v) => { ov.artilleryAzimuthDeg = v; }, (v) => `${v}°`);
  bindSlider('#ov-art-ch', (v) => { ov.artilleryCharge = v; }, (v) => `${Math.round(v * 100)}%`);
  body.querySelector('#btn-fire-manual')?.addEventListener('click', () => { actionsRef.fireManualSalvo(); playSfx('gunfire', { barrel: 'rifled_heavy' }); });
  bindSlider('#ov-rods', (v) => setReactorControls(state, { controlRodPct: v }), (v) => `${Math.round(v)}%`);
  bindSlider('#ov-cool', (v) => setReactorControls(state, { coolantValvePct: v }), (v) => `${Math.round(v)}%`);
  body.querySelectorAll('[data-flip-brk]').forEach((el) => el.addEventListener('click', () => {
    const sid = el.dataset.flipBrk;
    const sc = state.power.sectors[sid];
    if (sc.breakerTripped) resetBreaker(state, sid);
    else { sc.breakerTripped = true; sc.tripReason = 'Manual disconnect'; }
    playSfx('breakerTrip');
    renderActiveTab(state, true);
  }));
}
