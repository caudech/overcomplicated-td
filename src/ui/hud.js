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
  REACTIONS,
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
import {
  INCIDENT_GUIDES,
  TAB_MANUAL_INTRO,
  TIER_BRIEFING_BULLETS
} from '../config/guides.js';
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
  isInGrace,
  isUnlocked,
  unlockTier
} from '../sim/unlocks.js';
import {
  applyDomTranslations,
  getLang,
  onLangChange,
  setLang,
  t,
  tBranch,
  tDmgType,
  tGuide,
  tLegalTier,
  tManualIntro,
  tMessage,
  tTierBrief,
  td,
  toggleLang
} from '../i18n/index.js';
import {
  computeMinimumViableDefense,
  getActiveStepIndex,
  getOnboardingPersisted,
  getOnboardingRuntime,
  setBootSelection,
  setShowOnStart,
  toggleChecklistCollapsed
} from '../sim/onboarding.js';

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
let manualOpen = false;
let manualAutoPaused = false;
let activeManualTab = 'ammo';
let incidentLogFilter = 'all';
let lastGuideModalKey = '';
let lastGuideToastKey = '';
let lastManualKey = '';
let lastUnlockBannerKey = '';
let lastBootModalKey = '';
let lastChecklistKey = '';
let lastHoverTooltipKey = '';
let cachedTooltipW = 220;
let cachedTooltipH = 120;
let lastTooltipPosX = -1;
let lastTooltipPosY = -1;
let tooltipVisible = false;

const MANUAL_TABS = [
  { id: 'ammo', label: 'Ammo & Barrels' },
  { id: 'foundations', label: 'Foundations & Load' },
  { id: 'power', label: 'Power & Nuclear' },
  { id: 'reactions', label: 'Reactions & Enemies' },
  { id: 'hr_legal', label: 'HR, Legal & Spies' },
  { id: 'log', label: 'All Incidents' }
];

const DRAWER_TO_MANUAL_TAB = {
  build: 'foundations',
  assembly: 'ammo',
  logistics: 'ammo',
  grid: 'power',
  hr: 'hr_legal',
  legal: 'hr_legal',
  market: 'hr_legal',
  tech: 'hr_legal',
  intel: 'reactions',
  overrides: 'reactions'
};

export function openFieldManual(tabOrDrawerId) {
  const s = getStateRef?.();
  if (!manualOpen) {
    manualOpen = true;
    if (s && s.guides?.autoPause !== false && !s.meta.paused && s.meta.gameStatus === 'playing' && !s.guides?.activeModal) {
      s.meta.paused = true;
      manualAutoPaused = true;
    }
  }
  if (tabOrDrawerId) {
    if (MANUAL_TABS.some((t) => t.id === tabOrDrawerId)) {
      activeManualTab = tabOrDrawerId;
    } else if (DRAWER_TO_MANUAL_TAB[tabOrDrawerId]) {
      activeManualTab = DRAWER_TO_MANUAL_TAB[tabOrDrawerId];
    }
  }
  if (s) {
    renderFieldManual(s, true);
    syncHud(s);
  }
}

export function closeFieldManual() {
  if (!manualOpen) return;
  manualOpen = false;
  els.manualModal?.classList.add('hidden');
  const s = getStateRef?.();
  if (manualAutoPaused) {
    manualAutoPaused = false;
    if (s && s.meta.paused && s.meta.gameStatus === 'playing' && !s.guides?.activeModal) {
      s.meta.paused = false;
    }
  }
  if (s) syncHud(s);
}

export function toggleFieldManual(tabOrDrawerId) {
  if (manualOpen) closeFieldManual();
  else openFieldManual(tabOrDrawerId);
}

export function isFieldManualOpen() {
  return manualOpen;
}

function fmtCost(cost) {
  if (!cost) return t('common.free', 'Free');
  const parts = [];
  if (cost.credits) parts.push(`$${cost.credits}`);
  if (cost.scrapIron) parts.push(`${cost.scrapIron}Fe`);
  if (cost.refinedCopper) parts.push(`${cost.refinedCopper}Cu`);
  if (cost.enrichedUranium) parts.push(`${cost.enrichedUranium}U`);
  if (cost.coolantL) parts.push(`${cost.coolantL}L`);
  if (cost.liquidNitrogenL) parts.push(`${cost.liquidNitrogenL}LN2`);
  return parts.join(' ') || t('common.free', 'Free');
}

function getTabLabel(id) {
  const def = DRAWER_TABS.find((x) => x.id === id);
  return t(`tab.${id}`, def ? def.label : id);
}

function getManualTabLabel(id) {
  const def = MANUAL_TABS.find((x) => x.id === id);
  return t(`mtab.${id}`, def ? def.label : id);
}

function getDirName(rot) {
  const idx = ((rot % 4) + 4) % 4;
  const keys = ['east', 'south', 'west', 'north'];
  return t(`common.${keys[idx]}`, DIR_NAMES[idx]);
}

function buildManualTabs() {
  if (!els.manualTabs) return;
  els.manualTabs.innerHTML = '';
  for (const tab of MANUAL_TABS) {
    const btn = document.createElement('button');
    btn.className = 'tab-btn';
    btn.dataset.manualTab = tab.id;
    btn.textContent = getManualTabLabel(tab.id);
    btn.addEventListener('click', () => {
      playSfx('uiClick');
      activeManualTab = tab.id;
      renderFieldManual(getStateRef(), true);
    });
    els.manualTabs.appendChild(btn);
  }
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
    chip.title = `${td('resources', id, 'label', def.label)} (${def.unit})`;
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
    { value: 2, label: t('z.2', 'Z+2 AIR'), key: '4' },
    { value: 1, label: t('z.1', 'Z+1 ELEV'), key: '3' },
    { value: 0, label: t('z.0', 'Z0 GND'), key: '2' },
    { value: -1, label: t('z.-1', 'Z-1 SUB'), key: '1' },
    { value: 'xray', label: t('z.xray', 'X-RAY ALL Z-LAYERS'), key: '0', cls: 'z-btn-xray' }
  ];
  els.zLayerButtons.innerHTML = '';
  for (const item of zItems) {
    const btn = document.createElement('button');
    btn.className = `ctrl-btn sm ${item.cls || ''}`;
    btn.dataset.z = String(item.value);
    btn.title = `${item.label} ${t('z.keyHint', '(Key {key})', { key: item.key })}`;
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
    btn.title = td('overlays', ov.id, 'desc', ov.desc);
    btn.innerHTML = `<span>${esc(td('overlays', ov.id, 'label', ov.label))}</span><span class="overlay-tag">${ov.short}</span>`;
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
    btn.textContent = getTabLabel(tab.id);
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
  els.btnToggleDrawer.textContent = state.meta.drawerOpen ? t('vp.drawerOpen', 'DRAWER ▸') : t('vp.drawerClosed', '◂ DRAWER');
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
    btnLang: document.getElementById('btn-lang'),
    btnManualTop: document.getElementById('btn-manual-top'),
    btnDrawerHelp: document.getElementById('btn-drawer-help'),
    guideToast: document.getElementById('guide-toast'),
    guideModal: document.getElementById('guide-modal'),
    guideModalCard: document.getElementById('guide-modal-card'),
    guideModalCode: document.getElementById('guide-modal-code'),
    guideModalTitle: document.getElementById('guide-modal-title'),
    guideModalGrace: document.getElementById('guide-modal-grace'),
    guideModalQueue: document.getElementById('guide-modal-queue'),
    guideModalWhat: document.getElementById('guide-modal-what'),
    guideModalWhy: document.getElementById('guide-modal-why'),
    guideModalFix: document.getElementById('guide-modal-fix'),
    guideModalMeta: document.getElementById('guide-modal-meta'),
    chkGuideAutoPause: document.getElementById('chk-guide-autopause'),
    chkGuideEnabled: document.getElementById('chk-guide-enabled'),
    btnGuideJump: document.getElementById('btn-guide-jump'),
    btnGuideManual: document.getElementById('btn-guide-manual'),
    btnGuideDismiss: document.getElementById('btn-guide-dismiss'),
    manualModal: document.getElementById('manual-modal'),
    manualTabs: document.getElementById('manual-tabs'),
    manualBody: document.getElementById('manual-body'),
    chkManualEnabled: document.getElementById('chk-manual-enabled'),
    chkManualAutoPause: document.getElementById('chk-manual-autopause'),
    btnManualClose: document.getElementById('btn-manual-close'),
    btnManualReplay: document.getElementById('btn-manual-replay'),
    bootModal: document.getElementById('boot-briefing-modal'),
    btnBootLangEn: document.getElementById('btn-boot-lang-en'),
    btnBootLangVi: document.getElementById('btn-boot-lang-vi'),
    bootTier0Bullets: document.getElementById('boot-tier0-bullets'),
    chkBootDontShow: document.getElementById('chk-boot-dont-show'),
    btnBootSkip: document.getElementById('btn-boot-skip'),
    btnBootStart: document.getElementById('btn-boot-start'),
    onboardingChecklist: document.getElementById('onboarding-checklist'),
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
    viewport: document.getElementById('viewport'),
    hoverTooltip: document.getElementById('hover-tooltip'),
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
    hudKills: document.getElementById('hud-kills'),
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

  applyDomTranslations();
  buildStaticBars();
  buildManualTabs();

  els.btnLang?.addEventListener('click', () => {
    playSfx('uiClick');
    toggleLang();
  });

  onLangChange(() => {
    const st = getStateRef();
    lastStructuralKey = '';
    lastGuideModalKey = '';
    lastGuideToastKey = '';
    lastManualKey = '';
    lastUnlockBannerKey = '';
    lastBootModalKey = '';
    lastChecklistKey = '';
    lastHoverTooltipKey = '';
    buildStaticBars();
    buildManualTabs();
    els.btnToggleDrawer.textContent = st.meta.drawerOpen ? t('vp.drawerOpen', 'DRAWER ▸') : t('vp.drawerClosed', '◂ DRAWER');
    syncHud(st);
    updateHud(st);
    renderActiveTab(st, true);
    if (manualOpen) renderFieldManual(st, true);
  });

  // Top bar listeners
  els.presetSelect.addEventListener('change', () => actionsRef.loadPreset(els.presetSelect.value, els.modeSelect?.value));
  els.modeSelect?.addEventListener('change', () => actionsRef.loadPreset(els.presetSelect.value, els.modeSelect.value));
  els.btnResetSite.addEventListener('click', () => actionsRef.loadPreset(getStateRef().meta.presetId, getStateRef().gameMode));
  els.btnStartWave.addEventListener('click', () => { playSfx('uiClick'); actionsRef.startNextWave(); });
  els.btnPause.addEventListener('click', () => { playSfx('uiClick'); actionsRef.togglePause(); });
  els.btnPlan.addEventListener('click', () => { playSfx('uiClick'); actionsRef.togglePlanningMode(); });
  els.btnMute.addEventListener('click', () => actionsRef.toggleMute());
  els.btnManualTop?.addEventListener('click', () => {
    playSfx('uiClick');
    openFieldManual();
  });
  els.btnDrawerHelp?.addEventListener('click', () => {
    playSfx('uiClick');
    openFieldManual(getStateRef().meta.activeDrawerTab);
  });
  els.btnManualClose?.addEventListener('click', () => {
    playSfx('uiClick');
    closeFieldManual();
  });
  els.btnManualReplay?.addEventListener('click', () => {
    playSfx('uiClick');
    closeFieldManual();
    actionsRef.replayWalkthrough?.();
  });
  els.btnBootLangEn?.addEventListener('click', () => {
    playSfx('uiClick');
    setLang('en');
  });
  els.btnBootLangVi?.addEventListener('click', () => {
    playSfx('uiClick');
    setLang('vi');
  });
  els.bootModal?.querySelectorAll('[data-boot-mode]').forEach((card) => {
    card.addEventListener('click', () => {
      playSfx('uiClick');
      setBootSelection({ gameMode: card.dataset.bootMode });
      lastBootModalKey = '';
      renderBootBriefing(getStateRef());
    });
  });
  els.bootModal?.querySelectorAll('[data-boot-site]').forEach((card) => {
    card.addEventListener('click', () => {
      playSfx('uiClick');
      setBootSelection({ presetId: card.dataset.bootSite });
      lastBootModalKey = '';
      renderBootBriefing(getStateRef());
    });
  });
  els.chkBootDontShow?.addEventListener('change', (ev) => {
    setShowOnStart(!ev.target.checked);
  });
  els.btnBootStart?.addEventListener('click', () => {
    playSfx('stampThud');
    if (els.chkBootDontShow) setShowOnStart(!els.chkBootDontShow.checked);
    actionsRef.startGuidedShift?.();
  });
  els.btnBootSkip?.addEventListener('click', () => {
    playSfx('uiClick');
    if (els.chkBootDontShow) setShowOnStart(!els.chkBootDontShow.checked);
    actionsRef.skipToLiveCommand?.();
  });
  els.manualModal?.addEventListener('click', (ev) => {
    if (ev.target === els.manualModal) closeFieldManual();
  });
  els.chkManualEnabled?.addEventListener('change', () => {
    actionsRef.toggleGuidesEnabled();
  });
  els.chkManualAutoPause?.addEventListener('change', () => {
    actionsRef.toggleGuidesAutoPause();
  });
  els.chkGuideEnabled?.addEventListener('change', () => {
    actionsRef.toggleGuidesEnabled();
  });
  els.chkGuideAutoPause?.addEventListener('change', () => {
    actionsRef.toggleGuidesAutoPause();
  });
  els.btnGuideDismiss?.addEventListener('click', () => {
    playSfx('uiClick');
    actionsRef.dismissGuideModal(true);
  });
  els.btnGuideManual?.addEventListener('click', () => {
    playSfx('uiClick');
    const cur = getStateRef().guides?.activeModal;
    const def = cur ? INCIDENT_GUIDES[cur.guideId] : null;
    openFieldManual(def?.jumpTab || 'ammo');
  });
  els.btnGuideJump?.addEventListener('click', () => {
    playSfx('uiClick');
    const cur = getStateRef().guides?.activeModal;
    const def = cur ? INCIDENT_GUIDES[cur.guideId] : null;
    if (def) actionsRef.jumpFromGuide(def, cur.eventData, false);
  });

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
  els.btnPause.textContent = state.meta.paused ? t('top.resume', 'RESUME') : t('top.pause', 'PAUSE');
  els.btnPlan.classList.toggle('active', state.meta.planningMode);
  els.btnMute.classList.toggle('warn-active', isMuted());
  els.btnMute.textContent = isMuted() ? t('top.mute', 'MUTE') : t('top.sfx', 'SFX');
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
    const baseLabel = getTabLabel(btn.dataset.tab);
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
  els.modeText.textContent = `${modeTag}${state.meta.planningMode ? t('vp.plan', 'PLAN') : state.meta.paused ? t('vp.paused', 'PAUSED') : `${t('vp.live', 'LIVE')} ${state.meta.speed}x`} · ${zLabel}${toolTag}`;

  // Non-blocking Unlock Briefing Banner
  renderUnlockBanner(state);

  // Onboarding: Boot Briefing Modal, First Shift Checklist & UI Spotlight Rings
  renderBootBriefing(state);
  renderOnboardingChecklist(state);
  syncOnboardingSpotlights(state);

  // Incident Memo Modal, Toast & Field Manual sync
  renderGuideModal(state);
  renderGuideToast(state);
  if (manualOpen) renderFieldManual(state, false);

  // Endgame modal visibility
  if (state.meta.gameStatus === 'victory' || state.meta.gameStatus === 'defeat') {
    els.endgameModal.classList.remove('hidden');
    const isWin = state.meta.gameStatus === 'victory';
    els.endgameTitle.textContent = isWin ? t('end.victory', 'VICTORY — COMPLIANCE ACHIEVED') : t('end.defeat', 'DEFEAT — SYSTEMIC COLLAPSE');
    els.endgameTitle.className = `modal-title ${isWin ? 'green' : 'crimson'}`;
    els.endgameReason.textContent = isWin
      ? t('end.victoryBody', 'Survived Wave {wave} solvent, reactor intact, and EPA compliance satisfied.', { wave: MAX_WAVES })
      : tMessage(state.meta.defeatReason || t('end.defeatFallback', 'Critical operational failure.'));
    els.endgameStats.innerHTML = [
      [t('end.waveReached', 'Wave Reached'), String(state.meta.wave)],
      [t('end.hqIntegrity', 'HQ Integrity'), `${Math.round(state.hq.integrity)}/${state.hq.maxIntegrity}`],
      [t('end.credits', 'Credits'), `$${Math.round(state.resources.credits)}`],
      [t('end.kills', 'Kills'), String(state.enemies.totalKills || 0)],
      [t('end.finesPaid', 'Fines Paid'), `$${state.bureaucracy.finesTotal}`],
      [t('end.techUnlocked', 'Tech Unlocked'), `${state.tech.unlocked.length}/${TECH_TREE.length}`]
    ].map(([k, v]) => `<div class="kv-k">${k}</div><div class="kv-v">${v}</div>`).join('');
    els.btnEndgameEndless.classList.toggle('hidden', !isWin);
  } else {
    els.endgameModal.classList.add('hidden');
  }
}

export function updateHud(state) {
  els.hudWave.textContent = `${state.meta.wave}/${MAX_WAVES}`;
  els.hudWaveTimer.textContent = state.meta.waveActive ? t('vp.live', 'LIVE') : `${Math.ceil(state.meta.waveTimer)}s`;
  els.hudHq.textContent = String(Math.round(state.hq.integrity));
  els.hudHq.className = `val ${state.hq.integrity > 500 ? 'green' : state.hq.integrity > 250 ? 'amber' : 'crimson'}`;
  if (els.hudKills) els.hudKills.textContent = String(state.enemies.totalKills || 0);

  for (const id of RESOURCE_ORDER) {
    const el = document.getElementById(`res-${id}`);
    if (el) el.textContent = String(Math.round(state.resources[id] ?? 0));
  }

  const time = state.world.time;
  const w = state.world.weather;
  const season = SEASONS[time.seasonIndex] || SEASONS[0];
  const wDef = WEATHER_TYPES[w.type] || WEATHER_TYPES.clear;
  els.hudClock.textContent = `D${time.day} ${formatHour(time.hour)}`;
  els.hudSeason.textContent = td('seasons', season.id, 'short', season.label.slice(0, 3).toUpperCase());
  els.hudSeason.style.color = season.color;
  els.hudWeather.textContent = td('weather', wDef.id, 'label', wDef.label).toUpperCase();
  els.hudWeather.style.color = wDef.color;
  els.hudTemp.textContent = `${time.ambientTempC.toFixed(1)}°C`;
  els.hudWind.textContent = `${w.windSpeed.toFixed(1)}m/s`;

  const cursor = state.meta.hoveredTile || state.meta.selectedTile;
  const perf = getRenderPerfStats();
  if (els.vpCursorBadge && cursor) {
    const tile = getTile(state.world, cursor.x, cursor.y, cursor.z);
    els.vpCursorBadge.textContent = `${t('vp.tileLabel', 'TILE')}: (${cursor.x},${cursor.y},Z${cursor.z}) | ${t('vp.secLabel', 'SEC')}: ${tile ? tile.sector : '—'} | ${t('vp.elevLabel', 'ELEV')}: ${tile ? tile.elevation : 0} | ${t('vp.zoomLabel', 'ZOOM')}: ${Math.round(state.camera.zoom * 100)}% | ${perf.fps}fps (${perf.avgDrawMs.toFixed(1)}ms)`;
  }

  // Telemetry Ticker fed from state.events (fallback state.telemetry)
  const feed = (state.events && state.events.length > 0 ? state.events : state.telemetry).slice(-10).reverse();
  els.telemetryLog.innerHTML = feed.map((ev) => {
    const cls = ev.severity === 'crit' ? 'tel-crit' : ev.severity === 'warn' ? 'tel-warn' : ev.severity === 'good' ? 'tel-good' : 'tel-info';
    return `<span class="tel-item ${cls}"><span class="tel-sec">[${esc(ev.sector)}]</span>${esc(tMessage(ev.message))}</span>`;
  }).join('');

  if (!state.meta.drawerOpen) return;

  // Avoid wiping DOM while user interacts with slider/select inside drawer
  const active = document.activeElement;
  const interacting = active && els.drawerBody.contains(active) && (active.tagName === 'INPUT' || active.tagName === 'SELECT');
  if (interacting) {
    if (state.meta.activeDrawerTab === 'market') drawMarketChart(state);
    return;
  }

  const key = `${state.meta.activeDrawerTab}|${state.meta.selectedTile?.x},${state.meta.selectedTile?.y},${state.meta.selectedTile?.z}|${state.meta.activeTool}|${state.meta.selectedBuildType}|${state.meta.selectedFoundation}|${state.meta.buildRotation}|${state.planningQueue.length}|${state.structures.length}|${state.towers.length}|${state.meta.wavesCleared || 0}|${state.staff.roster.length}|${state.staff.strikeActive}|${state.bureaucracy.injunctionActive}|${state.bureaucracy.loans.length}|${state.tech.unlocked.length}|${state.power.sectors.A.breakerTripped}${state.power.sectors.B.breakerTripped}${state.power.sectors.C.breakerTripped}|${Math.floor(state.meta.simTime * 2)}`;
  if (key !== lastStructuralKey) {
    lastStructuralKey = key;
    renderActiveTab(state, false);
  } else if (state.meta.activeDrawerTab === 'market') {
    drawMarketChart(state);
  }
}

const ITEM_EN_LABELS = {
  iron_ore: 'Iron Ore',
  copper_ore: 'Copper Ore',
  iron_ingot: 'Iron Ingot',
  copper_ingot: 'Copper Ingot'
};

function formatItemName(itemId) {
  if (!itemId) return '—';
  const ammo = AMMO_TYPES.find((a) => a.id === itemId);
  if (ammo) return td('ammo', ammo.id, 'label', ammo.label);
  return t(`ht.item.${itemId}`, ITEM_EN_LABELS[itemId] || itemId);
}

function resolveStructureStatus(state, struct, tower, assignedEmp) {
  const sec = state.power?.sectors?.[struct.powerSectorId];
  const biosSec = Math.max(struct.meta?.biosRebootTimer || 0, tower?.biosRebootTimer || 0);
  if (tower?.melted) return { label: t('ht.status.melted', 'MELTED'), cls: 'st-crit' };
  if (sec?.breakerTripped) return { label: t('ht.status.breakerOpen', 'BREAKER OPEN'), cls: 'st-crit' };
  if (biosSec > 0) return { label: `${t('ht.status.biosReboot', 'BIOS REBOOT')} ${Math.ceil(biosSec)}s`, cls: 'st-warn' };
  if (struct.type === 'diesel_gen' && (struct.meta?.fuelCount ?? 0) <= 0) return { label: t('ht.status.noFuel', 'NO FUEL'), cls: 'st-warn' };
  if (tower?.jammed) return { label: t('ht.status.jammed', 'JAMMED'), cls: 'st-warn' };
  if (tower?.operatorMods?.strikeShutdown || (state.staff?.strikeActive && assignedEmp?.onStrike)) {
    return { label: t('ht.status.strike', 'STRIKE'), cls: 'st-warn' };
  }
  if (!struct.active || (struct.type === 'wind_turbine' && struct.meta?.bladesSheared) || (struct.type === 'nuclear_reactor' && state.power?.reactor?.scrammed)) {
    return { label: t('ht.status.offline', 'OFFLINE'), cls: 'st-offline' };
  }
  return { label: t('ht.status.online', 'ONLINE'), cls: 'st-online' };
}

export function hideHoverTooltip() {
  if (!tooltipVisible || !els.hoverTooltip) return;
  tooltipVisible = false;
  lastHoverTooltipKey = '';
  els.hoverTooltip.classList.add('hidden');
}

export function updateHoverTooltip(state, screenX, screenY, viewW, viewH, hideNow = false) {
  const el = els.hoverTooltip;
  if (!el) return;
  const ref = state.meta.hoveredTile;
  if (hideNow || !ref) {
    hideHoverTooltip();
    return;
  }
  const tile = getTile(state.world, ref.x, ref.y, ref.z);
  if (!tile || !tile.structureId) {
    hideHoverTooltip();
    return;
  }
  const s = state.structures.find((item) => item.id === tile.structureId);
  if (!s) {
    hideHoverTooltip();
    return;
  }

  const tower = state.towers.find((tw) => tw.structureId === s.id) || null;
  const assignedEmp = state.staff?.roster?.find((e) => e.assignedStructureId === s.id) || null;
  const st = resolveStructureStatus(state, s, tower, assignedEmp);

  const outKw = s.type === 'nuclear_reactor' && state.power?.reactor?.built
    ? Number(state.power.reactor.outputKw || 0)
    : Number(s.powerOutputKw || 0);
  const drawKw = tower ? Number(tower.powerDrawKw || s.powerDrawKw || 0) : Number(s.powerDrawKw || 0);
  const pwrText = outKw > 0 ? `+${outKw.toFixed(1)} kW` : drawKw > 0 ? `-${drawKw.toFixed(1)} kW` : '0 kW';
  const voltPct = Math.round((s.voltage ?? 0) * 100);
  const noiseDb = Math.round(s.noiseDb ?? 0);
  const loadT = Number(s.loadTons ?? 0).toFixed(1);
  const hpCur = Math.round(s.hp ?? 0);
  const hpMax = Math.round(s.maxHp ?? 0);
  const displayName = s.label || td('buildings', s.type, 'label', BUILDINGS[s.type]?.label || s.type);

  const ctxRows = [];
  if (tower) {
    const barrelId = tower.parts?.barrel || 'smoothbore';
    const barrelDef = TOWER_PARTS.barrels.find((b) => b.id === barrelId);
    const barrelName = barrelDef ? td('parts', barrelId, 'label', barrelDef.label) : barrelId;
    const ammoName = formatItemName(s.hopperAmmo);
    ctxRows.push([t('ht.barrel', 'Barrel'), barrelName]);
    ctxRows.push([t('ht.ammo', 'Ammo'), ammoName]);
    ctxRows.push([t('ht.hopper', 'Hopper'), `${s.hopperCount || 0}/${s.hopperMax || 0}`]);
    ctxRows.push([t('ht.temp', 'Temp'), `${Math.round(tower.tempC ?? s.tempC ?? 0)}°C`]);
    ctxRows.push([t('ht.durability', 'Durability'), `${Math.round(tower.durability ?? 100)}%`]);
    ctxRows.push([t('ht.operator', 'Operator'), assignedEmp ? assignedEmp.name : t('ht.unassigned', 'Unassigned')]);
  } else if (s.type === 'extractor' || s.type === 'smelter' || s.type === 'ammo_press') {
    const recipeId = s.type === 'ammo_press'
      ? (s.meta?.recipe || 'fmj')
      : s.type === 'extractor'
        ? (s.meta?.outputItem || 'iron_ore')
        : (s.meta?.inputItem === 'copper_ore' ? 'copper_ingot' : 'iron_ingot');
    ctxRows.push([t('ht.recipe', 'Recipe'), formatItemName(recipeId)]);
    ctxRows.push([t('ht.buffers', 'In / Out'), `${s.meta?.inputBuffer || 0} / ${s.meta?.outputBuffer || 0}`]);
  } else if (s.type === 'diesel_gen') {
    ctxRows.push([t('ht.fuel', 'Fuel'), `${Math.round(s.meta?.fuelCount ?? 0)}`]);
  } else if (s.type === 'solar_array') {
    ctxRows.push([t('ht.dust', 'Dust'), `${Math.round((s.meta?.dust ?? 0) * 100)}%`]);
  } else if (s.type === 'wind_turbine') {
    ctxRows.push([
      t('ht.blades', 'Blades'),
      s.meta?.bladesSheared ? t('ht.bladesSheared', 'SHEARED') : t('ht.bladesOk', 'OK')
    ]);
  } else if (s.type === 'nuclear_reactor') {
    const r = state.power?.reactor;
    ctxRows.push([t('ht.coreTemp', 'Core Temp'), `${Math.round(r?.coreTempC ?? s.tempC ?? 0)}°C`]);
    ctxRows.push([t('ht.xenon', 'Xenon'), `${Math.round(r?.xenonPoison ?? 0)}%`]);
    ctxRows.push([
      t('ht.scram', 'SCRAM'),
      r?.scrammed ? t('ht.scramActive', 'SCRAMMED') : t('ht.scramNormal', 'NORMAL')
    ]);
  }

  const contentKey = `${getLang()}|${s.id}|${st.label}|${st.cls}|${hpCur}/${hpMax}|${pwrText}|${voltPct}|${noiseDb}|${loadT}|${ctxRows.map((r) => r[1]).join('|')}`;
  if (contentKey !== lastHoverTooltipKey) {
    lastHoverTooltipKey = contentKey;
    el.className = `hover-tooltip ${st.cls}`;
    const coreRows = [
      [t('ht.hp', 'HP'), `${hpCur}/${hpMax}`],
      [t('ht.power', 'Power'), pwrText],
      [t('ht.voltage', 'Voltage'), `${voltPct}%`],
      [t('ht.noise', 'Noise'), `${noiseDb} dB`],
      [t('ht.load', 'Load'), `${loadT} t`]
    ];
    el.innerHTML = `
      <div class="ht-head">
        <div style="min-width:0">
          <div class="ht-title">${esc(displayName)}</div>
          <div class="ht-sub">${esc(t('ht.sectorPhase', 'Sec {sector} · Φ{phase}', { sector: s.sector || '—', phase: s.powerPhase || 'A' }))}</div>
        </div>
        <span class="ht-badge ${st.cls}">${esc(st.label)}</span>
      </div>
      <div class="ht-grid">
        ${coreRows.map(([k, v]) => `<span class="ht-k">${esc(k)}</span><span class="ht-v">${esc(v)}</span>`).join('')}
      </div>
      ${ctxRows.length ? `<div class="ht-grid ht-ctx">${ctxRows.map(([k, v]) => `<span class="ht-k">${esc(k)}</span><span class="ht-v">${esc(v)}</span>`).join('')}</div>` : ''}`;
    cachedTooltipW = el.offsetWidth || 220;
    cachedTooltipH = el.offsetHeight || 120;
  }

  if (!tooltipVisible) {
    tooltipVisible = true;
    el.classList.remove('hidden');
  }

  const maxW = viewW > 0 ? viewW : (els.viewport?.clientWidth || 800);
  const maxH = viewH > 0 ? viewH : (els.viewport?.clientHeight || 600);
  const pad = 6;
  const offset = 16;
  let tx = screenX + offset;
  let ty = screenY + offset;
  if (tx + cachedTooltipW + pad > maxW) tx = screenX - cachedTooltipW - offset;
  if (ty + cachedTooltipH + pad > maxH) ty = screenY - cachedTooltipH - offset;
  tx = Math.round(Math.max(pad, Math.min(maxW - cachedTooltipW - pad, tx)));
  ty = Math.round(Math.max(pad, Math.min(maxH - cachedTooltipH - pad, ty)));

  if (tx !== lastTooltipPosX || ty !== lastTooltipPosY) {
    lastTooltipPosX = tx;
    lastTooltipPosY = ty;
    el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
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
  const commDef = MARKET_COMMODITIES.find((c) => c.id === selectedCommodityId);
  const commLabel = commDef ? td('commodities', commDef.id, 'label', commDef.label) : selectedCommodityId;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 10px monospace';
  ctx.fillText(`${commLabel.toUpperCase()}: $${last.toFixed(2)}`, 8, 13);
  ctx.fillStyle = '#64748b';
  ctx.fillText(`${t('mkt.hi', 'HI')} $${maxP.toFixed(1)}`, w - 72, 13);
  ctx.fillText(`${t('mkt.lo', 'LO')} $${minP.toFixed(1)}`, w - 72, h - 4);
}

function renderGuideModal(state) {
  if (!els.guideModal) return;
  const g = state.guides;
  const cur = g?.activeModal;
  if (!cur) {
    if (lastGuideModalKey !== '') {
      lastGuideModalKey = '';
      els.guideModal.classList.add('hidden');
    }
    return;
  }
  const def = INCIDENT_GUIDES[cur.guideId];
  if (!def) {
    els.guideModal.classList.add('hidden');
    return;
  }
  const totalQ = 1 + (g.queue?.length || 0);
  const inGrace = typeof def.graceTier === 'number' && def.graceTier > 0 && isInGrace(state, def.graceTier);
  const key = `${cur.guideId}|${cur.tick}|${totalQ}|${inGrace}|${g.enabled}|${g.autoPause}`;
  if (key === lastGuideModalKey) return;
  lastGuideModalKey = key;

  els.guideModal.classList.remove('hidden');
  els.guideModalCard.className = `modal-card guide-modal-card sev-${def.severity || 'warn'}`;
  els.guideModalCode.textContent = def.code;
  els.guideModalTitle.textContent = tGuide(def.id, 'title', def.title);
  els.guideModalQueue.textContent = `1/${totalQ}`;
  els.guideModalGrace.classList.toggle('hidden', !inGrace);
  els.guideModalGrace.className = `badge badge-grace${inGrace ? '' : ' hidden'}`;
  els.guideModalGrace.textContent = inGrace ? t('guide.grace', 'GRACE T{tier}', { tier: def.graceTier }) : '';
  els.guideModalWhat.textContent = tGuide(def.id, 'what', def.what);
  els.guideModalWhy.textContent = tGuide(def.id, 'why', def.why);
  els.guideModalFix.textContent = tGuide(def.id, 'fix', def.fix);
  const metaParts = [];
  if (cur.sector) metaParts.push(t('guide.metaSector', 'Sector {sector}', { sector: cur.sector }));
  if (cur.eventData && typeof cur.eventData.x === 'number' && typeof cur.eventData.y === 'number') {
    metaParts.push(t('guide.metaTile', 'Tile ({x},{y})', { x: Math.round(cur.eventData.x), y: Math.round(cur.eventData.y) }));
  }
  if (cur.wasAutoPaused) metaParts.push(t('guide.metaAutoPaused', 'Sim auto-paused'));
  els.guideModalMeta.textContent = metaParts.join(' · ') || t('guide.metaFallback', 'Advisory memo — appears once per incident type.');
  if (els.chkGuideAutoPause) els.chkGuideAutoPause.checked = Boolean(g.autoPause);
  if (els.chkGuideEnabled) els.chkGuideEnabled.checked = Boolean(g.enabled);

  const hasJump = Boolean(def.jumpTab || def.jumpOverlay || (def.jumpZ !== undefined && def.jumpZ !== null));
  els.btnGuideJump.classList.toggle('hidden', !hasJump);
  if (hasJump) {
    const jParts = [];
    if (def.jumpTab) jParts.push(getTabLabel(def.jumpTab));
    if (def.jumpOverlay && def.jumpOverlay !== 'standard') jParts.push(def.jumpOverlay.toUpperCase());
    if (def.jumpZ !== undefined && def.jumpZ !== null && def.jumpZ !== 0) jParts.push(`Z${def.jumpZ === 'xray' ? 'X' : def.jumpZ > 0 ? `+${def.jumpZ}` : def.jumpZ}`);
    els.btnGuideJump.textContent = `${t('guide.jump', 'JUMP')}: ${jParts.join(' / ')}`;
  }
}

function renderGuideToast(state) {
  if (!els.guideToast) return;
  const toast = state.guides?.activeToast;
  if (!toast) {
    if (lastGuideToastKey !== '') {
      lastGuideToastKey = '';
      els.guideToast.classList.add('hidden');
    }
    return;
  }
  const def = INCIDENT_GUIDES[toast.guideId];
  if (!def) {
    els.guideToast.classList.add('hidden');
    return;
  }
  const key = `${toast.guideId}|${toast.tick}|${toast.sector}`;
  if (key === lastGuideToastKey) return;
  lastGuideToastKey = key;

  els.guideToast.className = `guide-toast sev-${def.severity || 'warn'}`;
  els.guideToast.innerHTML = `
    <div class="guide-toast-head">
      <span>${esc(tGuide(def.id, 'title', def.title))}</span>
      <span class="guide-toast-code">${esc(def.code)}</span>
    </div>
    <div class="guide-toast-body">${esc(tGuide(def.id, 'what', def.what))} ${esc(tGuide(def.id, 'fix', def.fix))}</div>
    <div class="guide-toast-actions">
      ${def.jumpTab ? `<button class="ctrl-btn xs active" id="btn-toast-jump">${esc(t('guide.jump', 'JUMP'))}</button>` : ''}
      <button class="ctrl-btn xs" id="btn-toast-manual">${esc(t('guide.toastManual', 'MANUAL'))}</button>
      <button class="ctrl-btn xs" id="btn-toast-dismiss">${esc(t('common.ok', 'OK'))}</button>
    </div>`;
  els.guideToast.querySelector('#btn-toast-jump')?.addEventListener('click', () => {
    playSfx('uiClick');
    actionsRef.jumpFromGuide(def, toast.eventData, true);
  });
  els.guideToast.querySelector('#btn-toast-manual')?.addEventListener('click', () => {
    playSfx('uiClick');
    actionsRef.dismissGuideToast();
    openFieldManual(def.jumpTab || 'ammo');
  });
  els.guideToast.querySelector('#btn-toast-dismiss')?.addEventListener('click', () => {
    playSfx('uiClick');
    actionsRef.dismissGuideToast();
  });
}

function renderFieldManual(state, force = false) {
  if (!els.manualModal || !manualOpen) return;
  els.manualModal.classList.remove('hidden');
  if (els.chkManualEnabled) els.chkManualEnabled.checked = Boolean(state.guides?.enabled ?? true);
  if (els.chkManualAutoPause) els.chkManualAutoPause.checked = Boolean(state.guides?.autoPause ?? true);

  for (const btn of els.manualTabs.querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.manualTab === activeManualTab);
  }

  const seenOrder = state.guides?.seenOrder || [];
  const key = `${activeManualTab}|${incidentLogFilter}|${seenOrder.length}|${state.guides?.enabled}|${state.guides?.autoPause}`;
  if (!force && key === lastManualKey) return;
  lastManualKey = key;

  const body = els.manualBody;
  if (activeManualTab === 'ammo') {
    const barrelLabel = Object.fromEntries(TOWER_PARTS.barrels.map((b) => [b.id, td('parts', b.id, 'label', b.label)]));
    body.innerHTML = `
      <div class="help-line">${t('man.ammoIntro', 'All <strong>{count} ammo cartridges</strong> from <code>data.js</code>. Feeding an incompatible cartridge into a turret barrel triggers a jam or explosive misfire.', { count: AMMO_TYPES.length })}</div>
      <table class="manual-table">
        <thead>
          <tr><th>${t('man.colAmmo', 'Ammo')}</th><th>${t('man.colDmgType', 'Dmg Type')}</th><th>${t('man.colLegal', 'Legal Tier')}</th><th>${t('man.colDmgPen', 'DMG / Pen')}</th><th>${t('man.colHeatDb', 'Heat / dB')}</th><th>${t('man.colBarrels', 'Compatible Barrels')}</th></tr>
        </thead>
        <tbody>
          ${AMMO_TYPES.map((a) => `
            <tr>
              <td><strong style="color:${a.color}">${esc(td('ammo', a.id, 'label', a.label))}</strong></td>
              <td>${esc(tDmgType(a.damageType))}</td>
              <td>${esc(tLegalTier(a.legalTier))}</td>
              <td>${a.damage} / ${Math.round(a.armorPen * 100)}%</td>
              <td>${a.heatPerShot >= 0 ? '+' : ''}${a.heatPerShot}°C / ${a.noiseDb} dB</td>
              <td>${a.compatibleBarrels.map((bid) => esc(barrelLabel[bid] || bid)).join(', ')}</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
    return;
  }

  if (activeManualTab === 'foundations') {
    body.innerHTML = `
      <div class="help-line">${t('man.foundIntro', 'All <strong>{count} foundation types</strong>. Total 6-part modular turret weight must stay at or below <code>maxLoadTons</code>, and Wet Concrete takes 45s to cure before supporting heavy recoil.', { count: FOUNDATIONS.length })}</div>
      <table class="manual-table">
        <thead>
          <tr><th>${t('man.colFound', 'Foundation')}</th><th>${t('man.colMaxLoad', 'Max Load')}</th><th>${t('man.colCure', 'Cure Time')}</th><th>${t('man.colRecoil', 'Recoil Tol.')}</th><th>${t('man.colSonic', 'Sonic Fragility')}</th><th>${t('man.colCost', 'Cost')}</th></tr>
        </thead>
        <tbody>
          ${FOUNDATIONS.map((f) => `
            <tr>
              <td><strong style="color:${f.color}">${esc(td('foundations', f.id, 'label', f.label))}</strong></td>
              <td>${f.maxLoadTons} t</td>
              <td>${f.cureTimeSec > 0 ? t('man.cureInto', '{sec}s -> Cured', { sec: f.cureTimeSec }) : t('man.instant', 'Instant')}</td>
              <td>${Math.round(f.recoilTolerance * 100)}%</td>
              <td>${Math.round(f.sonicFragility * 100)}%</td>
              <td>${esc(fmtCost(f.cost))}</td>
            </tr>`).join('')}
        </tbody>
      </table>
      <div class="manual-rule-grid">
        <div class="manual-rule-card">
          <div class="card-title">${t('man.overloadTitle', 'OVERLOAD &amp; RECOIL COLLAPSE')}</div>
          <p>${t('man.overloadBody', "Mounting a loadout heavier than the tile's foundation collapses the tower into scrap debris. High-recoil barrels (Coilgun, Rifled Heavy) can also crack adjacent wet concrete pads.")}</p>
        </div>
        <div class="manual-rule-card">
          <div class="card-title">${t('man.sonicTitle', 'SONIC FRAGILITY')}</div>
          <p>${t('man.sonicBody', 'Sonic Horns and resonant waves shatter weak foundations (Wood 80%, Wet Concrete 90%) and Z+1 bridge spans. Use Titanium or Shock-Mounted pads beside heavy sonic rigs.')}</p>
        </div>
      </div>`;
    return;
  }

  if (activeManualTab === 'power') {
    body.innerHTML = `
      <div class="manual-rule-grid">
        <div class="manual-rule-card">
          <div class="card-title">${t('man.p3Title', '3-PHASE IMBALANCE (&gt;20%)')}</div>
          <p>${t('man.p3Body', 'Each sector splits load across <strong>ΦA / ΦB / ΦC</strong>. When total sector load is ≥ 15 kW and phase imbalance exceeds <strong>20%</strong>, the sector breaker trips open. Rebalance phases inside Grid/Nuc.')}</p>
        </div>
        <div class="manual-rule-card">
          <div class="card-title">${t('man.brownTitle', 'BROWNOUT &amp; BIOS REBOOT (&lt;0.78V)')}</div>
          <p>${t('man.brownBody', 'If demand outpaces generation and line voltage drops below <strong>0.78V</strong> (78%), modern CPUs crash into a hard <strong>10s BIOS reboot</strong>. Use Capacitor Bank or Isolated UPS regulators on critical towers.')}</p>
        </div>
        <div class="manual-rule-card">
          <div class="card-title">${t('man.windTitle', 'WIND SHEAR (7.2 m/s)')}</div>
          <p>${t('man.windBody', 'Local Z+2 wind gusts above <strong>7.2 m/s</strong> shear unprotected Wind Turbine blades, dropping output to 0 kW until repaired by a Mechanic or protected by the <em>Aero Wind Brakes</em> tech node.')}</p>
        </div>
        <div class="manual-rule-card">
          <div class="card-title">${t('man.nucTitle', 'REACTOR (950°C / 1200°C)')}</div>
          <p>${t('man.nucBody', 'Core ≥ <strong>950°C</strong> starts a <strong>10-second meltdown countdown</strong>. Core ≥ <strong>1200°C</strong> melts down immediately, wiping Z0 and Z-1 in a 3-tile radius. Hit <strong>SCRAM</strong> to drop rods to 100% and flood coolant.')}</p>
        </div>
      </div>
      <table class="manual-table">
        <thead>
          <tr><th>${t('man.colReg', 'Power Regulator')}</th><th>${t('man.colWeight', 'Weight')}</th><th>${t('man.colBrResist', 'Brownout Resist')}</th><th>${t('man.colSgResist', 'Surge Resist')}</th><th>${t('man.colLoss', 'Line Loss')}</th></tr>
        </thead>
        <tbody>
          ${TOWER_PARTS.regulators.map((r) => `
            <tr>
              <td><strong>${esc(td('parts', r.id, 'label', r.label))}</strong></td>
              <td>${r.weightTons} t</td>
              <td>${Math.round(r.brownoutResist * 100)}%</td>
              <td>${Math.round(r.surgeResist * 100)}%</td>
              <td>${Math.round(r.lossPct * 100)}%</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
    return;
  }

  if (activeManualTab === 'reactions') {
    const bandList = ALTITUDE_BANDS.map((b) => `<strong>${esc(td('altitudeBands', b.id, 'label', b.label))}</strong> (${t('man.aaDial', 'flak dial')} ${Math.round(b.flakDial * 100)}%)`).join(' · ');
    body.innerHTML = `
      <div class="manual-rule-grid">
        <div class="manual-rule-card">
          <div class="card-title">${t('man.dmgTitle', '7-LAYER DAMAGE ORDER')}</div>
          <p>${t('man.dmgBody', '<strong>1.</strong> Shield (must tune within <strong>±300 Hz</strong> or use EMP — mismatches bounce &amp; recharge!) → <strong>2.</strong> Ablative Ceramic → <strong>3.</strong> Reactive Armor → <strong>4.</strong> Structural Steel → <strong>5.</strong> Hydraulics (slows speed) → <strong>6.</strong> Crew Morale → <strong>7.</strong> Core HP.')}</p>
        </div>
        <div class="manual-rule-card">
          <div class="card-title">${t('man.aaTitle', 'AA ALTITUDE BANDS')}</div>
          <p>${t('man.aaBody', '{bands}. Set band inside the <strong>Override</strong> tab to intercept low/medium/high air threats.', { bands: bandList })}</p>
        </div>
      </div>
      <div class="card-title">${t('man.rxTitle', '10 LIVE CHEMICAL &amp; ENVIRONMENTAL REACTIONS')}</div>
      <table class="manual-table">
        <thead><tr><th>${t('man.colRx', 'Reaction')}</th><th>${t('man.colIn', 'Inputs')}</th><th>${t('man.colEff', 'Effect')}</th></tr></thead>
        <tbody>
          ${REACTIONS.map((rx) => `
            <tr>
              <td><strong style="color:${rx.color}">${esc(td('reactions', rx.id, 'label', rx.label))}</strong></td>
              <td>${rx.inputs.map(esc).join(' + ')}</td>
              <td>${esc(td('reactions', rx.id, 'effect', rx.effect))}</td>
            </tr>`).join('')}
        </tbody>
      </table>
      <div class="card-title">${t('man.adpTitle', '7 WAVE ADAPTATION COUNTER-GEARS')}</div>
      <table class="manual-table">
        <thead><tr><th>${t('man.colGear', 'Gear')}</th><th>${t('man.colCounters', 'Counters')}</th><th>${t('man.colResist', 'Resistance')}</th></tr></thead>
        <tbody>
          ${ADAPTATION_GEAR.map((ag) => `
            <tr>
              <td><strong style="color:${ag.color}">${esc(td('adaptationGear', ag.id, 'label', ag.label))}</strong></td>
              <td>${esc(tDmgType(ag.counters).toUpperCase())}</td>
              <td>-${Math.round(ag.resistPct * 100)}% dmg</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
    return;
  }

  if (activeManualTab === 'hr_legal') {
    body.innerHTML = `
      <div class="manual-rule-grid">
        <div class="manual-rule-card">
          <div class="card-title">${t('man.cafTitle', 'ESPRESSO &amp; FATIGUE THRESHOLDS')}</div>
          <p>${t('man.cafBody', 'Operators with <strong>caffeine &lt; 25%</strong> or <strong>fatigue &gt; 78%</strong> risk spilling coffee (-14% accuracy for 25s) or loading incompatible ammo. Low morale (&lt;42%) and missed payroll raise Union Tension toward Local #404 strikes.')}</p>
        </div>
        <div class="manual-rule-card">
          <div class="card-title">${t('man.epaTitle', 'EPA FINES, INJUNCTIONS &amp; SPIES')}</div>
          <p>${t('man.epaBody', 'Site noise above <strong>88 dB</strong> (104 dB with Noise Variance) triggers EPA citations. Hitting neutrals causes lawsuits &amp; armed Legal Enforcers. Disguised spies infiltrate at Tier 5 and sabotage every ~18s — run Counter-Intel scans in <strong>Intel</strong>.')}</p>
        </div>
      </div>
      <div class="card-title">${t('man.rolesTitle', '6 STAFF ROLES')}</div>
      <table class="manual-table">
        <thead><tr><th>${t('man.colRole', 'Role')}</th><th>${t('man.colWage', 'Wage / Wave')}</th><th>${t('man.colDuties', 'Duties')}</th><th>${t('man.colRisk', 'Mistake Risk')}</th></tr></thead>
        <tbody>
          ${STAFF_ROLES.map((r) => `
            <tr>
              <td><strong>${esc(td('staffRoles', r.id, 'label', r.label))}</strong></td>
              <td>$${r.wagePerWave}</td>
              <td>${esc(td('staffRoles', r.id, 'duties', r.duties))}</td>
              <td>${esc(td('staffRoles', r.id, 'mistakeRisk', r.mistakeRisk))}</td>
            </tr>`).join('')}
        </tbody>
      </table>
      <div class="card-title">${t('man.permitsTitle', '5 PERMITS &amp; COMPLIANCE STAMPS')}</div>
      <table class="manual-table">
        <thead><tr><th>${t('man.colPermit', 'Permit')}</th><th>${t('man.colCost', 'Cost')}</th><th>${t('man.colEta', 'ETA')}</th><th>${t('man.colEff', 'Effect')}</th></tr></thead>
        <tbody>
          ${PERMITS.map((p) => `
            <tr>
              <td><strong>${esc(td('permits', p.id, 'label', p.label))}</strong></td>
              <td>${p.stampsCost}S / $${p.feeCredits}</td>
              <td>${p.processingSec}s</td>
              <td>${esc(td('permits', p.id, 'effect', p.effect))}</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
    return;
  }

  // All Incidents / Incident Log tab — shows all 49 memos unlocked for browsing
  const allIds = Object.keys(INCIDENT_GUIDES);
  const seenSet = new Set(seenOrder);
  const listIds = incidentLogFilter === 'seen' ? seenOrder : allIds;
  body.innerHTML = `
    <div class="btn-row" style="align-items:center; justify-content:space-between; flex-wrap:wrap;">
      <div style="display:flex; align-items:center; gap:4px;">
        <button class="ctrl-btn xs ${incidentLogFilter === 'all' ? 'active' : ''}" id="btn-log-all">${t('man.logAll', 'ALL ({n})', { n: allIds.length })}</button>
        <button class="ctrl-btn xs ${incidentLogFilter === 'seen' ? 'active' : ''}" id="btn-log-seen">${t('man.logSeen', 'SEEN ({n})', { n: seenOrder.length })}</button>
        <span class="help-line" style="margin-left:4px;">${t('man.logHint', 'Previewing here does not dismiss first-time in-game alerts.')}</span>
      </div>
      <button class="ctrl-btn sm danger-btn" id="btn-reset-seen-guides" style="flex:0 0 auto;">${t('man.logReset', 'Reset Seen Popups')}</button>
    </div>
    ${listIds.length === 0
      ? `<div class="empty-msg">${t('man.logEmpty', 'No Incident Memos triggered yet. Switch to ALL to browse every memo.')}</div>`
      : listIds.map((id) => {
          const g = INCIDENT_GUIDES[id];
          if (!g) return '';
          const seen = seenSet.has(id);
          return `
            <div class="manual-log-row sev-${g.severity || 'warn'}">
              <div>
                <div class="guide-form-code">${esc(g.code)} · ${g.mode.toUpperCase()} · ${seen ? `<span class="green">${t('man.seen', 'SEEN')}</span>` : `<span class="dim">${t('man.unseen', 'UNSEEN')}</span>`}</div>
                <strong>${esc(tGuide(id, 'title', g.title))}</strong>
                <div class="help-line"><strong>${t('man.lblWhat', 'WHAT:')}</strong> ${esc(tGuide(id, 'what', g.what))}</div>
                <div class="help-line"><strong>${t('man.lblWhy', 'WHY:')}</strong> ${esc(tGuide(id, 'why', g.why))}</div>
                <div class="help-line"><strong>${t('man.lblFix', 'FIX:')}</strong> ${esc(tGuide(id, 'fix', g.fix))}</div>
              </div>
              <button class="ctrl-btn xs" data-reopen-guide="${esc(id)}" style="flex-shrink:0;">${t('man.open', 'OPEN')}</button>
            </div>`;
        }).join('')}`;

  body.querySelector('#btn-log-all')?.addEventListener('click', () => {
    playSfx('uiClick');
    incidentLogFilter = 'all';
    renderFieldManual(getStateRef(), true);
  });
  body.querySelector('#btn-log-seen')?.addEventListener('click', () => {
    playSfx('uiClick');
    incidentLogFilter = 'seen';
    renderFieldManual(getStateRef(), true);
  });
  body.querySelector('#btn-reset-seen-guides')?.addEventListener('click', () => {
    playSfx('uiClick');
    actionsRef.resetSeenGuides();
    renderFieldManual(getStateRef(), true);
  });
  body.querySelectorAll('[data-reopen-guide]').forEach((el) => el.addEventListener('click', () => {
    playSfx('uiClick');
    actionsRef.reopenGuideFromLog(el.dataset.reopenGuide);
  }));
}

function renderBootBriefing(state) {
  if (!els.bootModal) return;
  const rt = getOnboardingRuntime();
  const p = getOnboardingPersisted();
  if (!rt.bootModalOpen) {
    if (lastBootModalKey !== '') {
      lastBootModalKey = '';
      els.bootModal.classList.add('hidden');
    }
    return;
  }
  const lang = getLang();
  const key = `${lang}|${rt.bootGameMode}|${rt.bootPresetId}|${p.showOnStart}`;
  if (key === lastBootModalKey) return;
  lastBootModalKey = key;

  els.bootModal.classList.remove('hidden');
  els.btnBootLangEn?.classList.toggle('active', lang === 'en');
  els.btnBootLangVi?.classList.toggle('active', lang === 'vi');
  els.bootModal.querySelectorAll('[data-boot-mode]').forEach((card) => {
    card.classList.toggle('selected', card.dataset.bootMode === rt.bootGameMode);
  });
  els.bootModal.querySelectorAll('[data-boot-site]').forEach((card) => {
    card.classList.toggle('selected', card.dataset.bootSite === rt.bootPresetId);
  });
  if (els.chkBootDontShow) {
    els.chkBootDontShow.checked = !p.showOnStart;
  }
  if (els.bootTier0Bullets) {
    const t0 = tTierBrief(0, TIER_BRIEFING_BULLETS[0]);
    const bullets = t0?.bullets || [];
    els.bootTier0Bullets.innerHTML = bullets.map((b) => `<li>${esc(b)}</li>`).join('');
  }
}

function renderOnboardingChecklist(state) {
  const el = els.onboardingChecklist;
  if (!el) return;
  const rt = getOnboardingRuntime();
  const p = getOnboardingPersisted();
  if (!rt.checklistActive || rt.bootModalOpen) {
    if (lastChecklistKey !== '') {
      lastChecklistKey = '';
      el.classList.add('hidden');
    }
    return;
  }

  const doneCount = rt.stepDone.filter(Boolean).length;
  const allDone = p.completed || doneCount >= 5;
  const activeIdx = allDone ? -1 : getActiveStepIndex();
  const lang = getLang();
  const key = `${lang}|${state.meta.presetId}|${rt.checklistCollapsed}|${rt.stepDone.join('')}|${rt.step4ModeToggled}|${rt.step4ItemPlaced}|${allDone}|${activeIdx}`;
  if (key === lastChecklistKey) return;
  lastChecklistKey = key;

  el.classList.remove('hidden');
  el.classList.toggle('onb-done', allDone);
  el.classList.toggle('onb-collapsed', Boolean(rt.checklistCollapsed));

  const step1Label = state.meta.presetId === 'blank_lot'
    ? t('onb.step1Blank', 'Click/inspect any placed structure')
    : t('onb.step1', 'Click/inspect starter Turret #1 or Smelter');
  const steps = [
    step1Label,
    t('onb.step2', 'Click the FLOW overlay [FLW]'),
    t('onb.step3', 'Click the DEBRIS overlay [WST]'),
    t('onb.step4', 'Toggle PLAN [P] or PAUSE [Space] and queue/place 1 item'),
    t('onb.step5', 'Dispatch Wave 1 via SEND (or let Wave 1 start)')
  ];

  const titleText = allDone
    ? t('onb.doneTitle', 'HANDOVER COMPLETE (5/5)')
    : t('onb.title', 'FIRST SHIFT ({done}/5)', { done: doneCount });
  const collapseIcon = rt.checklistCollapsed ? '▸' : '▾';
  const collapseTitle = rt.checklistCollapsed ? t('onb.expand', 'Expand checklist') : t('onb.collapse', 'Collapse checklist');

  el.innerHTML = `
    <div class="onb-head">
      <div class="onb-title-wrap">
        <span class="onb-code">${esc(t('onb.code', 'WALKTHROUGH · FIRST SHIFT'))}</span>
        <span class="onb-title">${esc(titleText)}</span>
      </div>
      <div class="onb-head-btns">
        <button type="button" class="ctrl-btn xs" id="btn-onb-collapse" title="${esc(collapseTitle)}">${collapseIcon}</button>
        <button type="button" class="ctrl-btn xs" id="btn-onb-dismiss" title="${esc(allDone ? t('onb.close', 'CLOSE') : t('onb.skip', 'SKIP'))}">×</button>
      </div>
    </div>
    ${rt.checklistCollapsed ? '' : allDone
      ? `<div class="onb-done-msg">${esc(t('onb.doneMsg', 'All systems checked. Replay anytime from Field Manual [H].'))}</div>`
      : `
        <ul class="onb-list">
          ${steps.map((label, idx) => {
            const isDone = Boolean(rt.stepDone[idx]);
            const isActive = idx === activeIdx;
            const mark = isDone ? '✓' : isActive ? '▸' : '○';
            return `<li class="onb-step ${isDone ? 'done' : isActive ? 'active' : ''}">
              <span class="onb-check">${mark}</span>
              <span class="onb-step-txt">${esc(label)}</span>
            </li>`;
          }).join('')}
        </ul>
        <div class="onb-foot">
          <span class="onb-progress">${doneCount}/5</span>
          <button type="button" class="ctrl-btn xs" id="btn-onb-skip">${esc(t('onb.skip', 'SKIP'))}</button>
        </div>`}`;

  el.querySelector('#btn-onb-collapse')?.addEventListener('click', () => {
    playSfx('uiClick');
    toggleChecklistCollapsed();
    lastChecklistKey = '';
    renderOnboardingChecklist(getStateRef());
  });
  el.querySelector('#btn-onb-dismiss')?.addEventListener('click', () => {
    playSfx('uiClick');
    actionsRef.dismissChecklist?.();
  });
  el.querySelector('#btn-onb-skip')?.addEventListener('click', () => {
    playSfx('uiClick');
    actionsRef.dismissChecklist?.();
  });
}

function syncOnboardingSpotlights(state) {
  document.querySelectorAll('.onb-spotlight').forEach((node) => node.classList.remove('onb-spotlight'));
  const rt = getOnboardingRuntime();
  if (!rt.checklistActive || rt.bootModalOpen) return;
  const activeIdx = getActiveStepIndex();
  if (activeIdx < 0) return;

  if (activeIdx === 1) {
    els.overlayButtons?.querySelector('[data-overlay="flow"]')?.classList.add('onb-spotlight');
  } else if (activeIdx === 2) {
    els.overlayButtons?.querySelector('[data-overlay="debris"]')?.classList.add('onb-spotlight');
  } else if (activeIdx === 3) {
    if (!rt.step4ModeToggled) {
      els.btnPlan?.classList.add('onb-spotlight');
      els.btnPause?.classList.add('onb-spotlight');
    } else if (!rt.step4ItemPlaced) {
      els.drawerTabs?.querySelector('[data-tab="build"]')?.classList.add('onb-spotlight');
      if (state.meta.activeDrawerTab === 'build') {
        els.drawerBody?.querySelector('[data-build="conveyor"]')?.classList.add('onb-spotlight');
      }
    }
  } else if (activeIdx === 4) {
    els.btnStartWave?.classList.add('onb-spotlight');
  }
}

function renderUnlockBanner(state) {
  if (!els.unlockBanner) return;
  const brief = state.unlocks?.activeBriefing;
  // Never stack Tier 0's unlock banner on launch (folded into Boot Briefing onboarding)
  if (!brief || brief.tier === 0) {
    if (lastUnlockBannerKey !== '') {
      lastUnlockBannerKey = '';
      els.unlockBanner.classList.add('hidden');
    }
    return;
  }
  const next = getNextTierInfo(state);
  const extLeft = Math.max(0, 3 - (state.unlocks?.extensionsUsed || 0));
  const extCost = isUnlocked(state, 'bureaucracyPermits') ? t('unlock.stampsCost', '2 Stamps') : '$500';
  const key = `${brief.tier}|${brief.graceActive}|${extLeft}|${state.unlocks.autoPauseOnUnlock}|${next?.effectiveWave || 0}`;
  if (key === lastUnlockBannerKey) return;
  lastUnlockBannerKey = key;

  const extra = tTierBrief(brief.tier, TIER_BRIEFING_BULLETS[brief.tier]);
  els.unlockBanner.classList.remove('hidden');
  els.unlockBanner.innerHTML = `
    <div class="unlock-banner-head">
      <span>${esc(t('unlock.title', 'TIER {tier} UNLOCKED — {title}', { tier: brief.tier, title: td('unlockTiers', brief.tier, 'title', brief.title) }))}</span>
      <button class="ctrl-btn xs" id="btn-banner-dismiss">${t('unlock.dismiss', 'DISMISS')}</button>
    </div>
    <div class="unlock-banner-meta">${esc(td('unlockTiers', brief.tier, 'summary', brief.summary))}${brief.graceActive ? ` <strong class="amber">${t('unlock.grace', '[1-Wave Soft Grace Active]')}</strong>` : ''}</div>
    ${extra?.bullets?.length ? `<ul class="unlock-banner-bullets">${extra.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
    ${extra?.jumps?.length ? `<div class="unlock-jump-row">${extra.jumps.map((j, idx) => `<button class="ctrl-btn xs active" data-brief-jump="${idx}">${esc(t('unlock.open', 'OPEN {label}', { label: j.label }))}</button>`).join('')}</div>` : ''}
    <div class="unlock-banner-demo">${esc(t('unlock.grant', 'FREE DEMO GRANT: {asset}', { asset: td('unlockTiers', brief.tier, 'demoAssetDesc', brief.demoAsset) }))}</div>
    <div class="unlock-banner-actions">
      <label class="unlock-toggle">
        <input type="checkbox" id="chk-auto-pause" ${state.unlocks.autoPauseOnUnlock ? 'checked' : ''} />
        ${t('unlock.autoPause', 'Auto-Pause on Unlock')}
      </label>
      ${next ? `<button class="ctrl-btn xs" id="btn-ext-88b" ${extLeft <= 0 ? 'disabled' : ''}>${esc(t('unlock.ext88b', 'Form 88-B Delay W{wave} ({cost}, {left} left)', { wave: next.effectiveWave, cost: extCost, left: extLeft }))}</button>` : ''}
    </div>`;

  els.unlockBanner.querySelector('#btn-banner-dismiss')?.addEventListener('click', () => {
    state.unlocks.activeBriefing = null;
    lastUnlockBannerKey = '';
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
  els.unlockBanner.querySelectorAll('[data-brief-jump]').forEach((el) => el.addEventListener('click', () => {
    const j = extra?.jumps?.[Number(el.dataset.briefJump)];
    if (!j) return;
    playSfx('uiClick');
    actionsRef.jumpFromGuide({ id: `brief_t${brief.tier}`, jumpTab: j.tab, jumpOverlay: j.overlay, jumpZ: j.z }, null, false);
  }));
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
        <div class="card-title"><span>${esc(t('unlock.lockedTitle', '🔒 LOCKED — TIER {tier}', { tier: tDef.tier }))}</span><span>${esc(t('unlock.wave', 'WAVE {wave}', { wave: effWave }))}</span></div>
        <div class="help-line"><strong>${esc(td('unlockTiers', tDef.tier, 'title', tDef.title))}</strong></div>
        <div class="help-line">${esc(td('unlockTiers', tDef.tier, 'summary', tDef.summary))}</div>
        <div class="unlock-banner-demo">${esc(t('unlock.demoGrant', 'Demo grant on unlock: {asset}', { asset: td('unlockTiers', tDef.tier, 'demoAssetDesc', tDef.demoAssetDesc) }))}</div>
        <div class="btn-row">
          <button class="ctrl-btn sm active" id="btn-early-unlock">${esc(t('unlock.early', 'UNLOCK TIER {tier} EARLY', { tier: tDef.tier }))}</button>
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
    const showMvd = state.meta.presetId === 'blank_lot' && (state.meta.wavesCleared || 0) < 1 && (state.meta.wave || 1) <= 1;
    let mvdHtml = '';
    if (showMvd) {
      const mvd = computeMinimumViableDefense(state);
      const rows = [
        { done: mvd.powerOk, label: t('mvd.power', 'Power source'), sub: t('mvd.powerSub', 'Diesel/Solar/Wind'), act: 'power' },
        { done: mvd.foundationOk, label: t('mvd.foundation', 'Foundation'), sub: t('mvd.foundationSub', 'Pour Z0 pad'), act: 'found' },
        { done: mvd.defenseOk, label: t('mvd.defense', 'Turret / ammo source'), sub: t('mvd.defenseSub', 'Turret or Press'), act: 'defense' },
        { done: mvd.connectedOk, label: t('mvd.link', 'Connected power / belt'), sub: t('mvd.linkSub', 'Line or Conveyor'), act: 'link' }
      ];
      mvdHtml = `
      <div class="panel-card mvd-card ${mvd.allDone ? 'mvd-complete' : ''}">
        <div class="card-title">
          <span>${esc(t('mvd.title', 'MINIMUM VIABLE DEFENSE'))}</span>
          <span class="${mvd.allDone ? 'green' : 'amber'}">${mvd.allDone ? esc(t('mvd.ready', 'WAVE 1 READY')) : `${rows.filter((r) => r.done).length}/4`}</span>
        </div>
        <div class="mvd-list">
          ${rows.map((r) => `
            <div class="mvd-row ${r.done ? 'done' : ''}">
              <span class="mvd-row-lbl"><span>${r.done ? '✓' : '○'}</span><span>${esc(r.label)}</span></span>
              ${r.done
                ? `<span class="mvd-row-sub">${esc(t('common.ok', 'OK'))}</span>`
                : `<button type="button" class="ctrl-btn xs" data-mvd-go="${r.act}">${esc(t('mvd.go', 'ARM'))}</button>`}
            </div>`).join('')}
        </div>
      </div>`;
    }
    body.innerHTML = `
      <div class="tab-manual-intro">${esc(tManualIntro('build', TAB_MANUAL_INTRO.build))}</div>
      ${mvdHtml}
      <div class="panel-card">
        <div class="card-title"><span>${t('build.toolMode', 'TOOL MODE')}</span><span class="dim">${esc(t('build.rot', 'ROT: {dir} [R]', { dir: getDirName(state.meta.buildRotation) }))}</span></div>
        <div class="btn-row">
          <button class="ctrl-btn sm ${state.meta.activeTool === 'inspect' ? 'active' : ''}" data-tool="inspect">${t('build.inspect', 'INSPECT')}</button>
          <button class="ctrl-btn sm ${state.meta.activeTool === 'foundation' ? 'active' : ''}" data-tool="foundation">${t('build.found', 'FOUND.')}</button>
          <button class="ctrl-btn sm ${state.meta.activeTool === 'build' ? 'active' : ''}" data-tool="build">${t('build.build', 'BUILD')}</button>
          <button class="ctrl-btn sm ${state.meta.activeTool === 'demolish' ? 'danger-btn' : ''}" data-tool="demolish">${t('build.razor', 'RAZOR')}</button>
        </div>
        <div class="btn-row">
          <button class="ctrl-btn sm" id="btn-rot-build">${t('build.rotate', 'ROTATE [R]')}</button>
          ${['A', 'B', 'C'].map((ph) => `<button class="ctrl-btn sm ${state.meta.selectedPhase === ph ? 'active' : ''}" data-bphase="${ph}">Φ${ph}</button>`).join('')}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">${t('build.foundations', 'FOUNDATIONS (6)')}</div>
        <div class="build-grid">
          ${FOUNDATIONS.map((f) => `<button class="ctrl-btn build-btn ${state.meta.activeTool === 'foundation' && state.meta.selectedFoundation === f.id ? 'active' : ''}" data-found="${f.id}"><span>${esc(td('foundations', f.id, 'label', f.label))}</span><span class="build-cost">${f.maxLoadTons}t · ${fmtCost(f.cost)}</span></button>`).join('')}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">${t('build.infra', 'INFRASTRUCTURE ({count})', { count: BUILDABLE_LIST.length })}</div>
        <div class="build-grid">
          ${BUILDABLE_LIST.map((b) => {
            const g = BUILDING_UI_GATES[b.id];
            const locked = g && !isUnlocked(state, g.flag);
            return `<button class="ctrl-btn build-btn ${locked ? 'locked-ctrl' : ''} ${!locked && state.meta.activeTool === 'build' && state.meta.selectedBuildType === b.id ? 'active' : ''}" data-build="${b.id}" ${locked ? 'disabled' : ''}><span>${locked ? '🔒' : ''}${esc(td('buildings', b.id, 'label', b.label))}</span><span class="build-cost">${locked ? `W${UNLOCK_TIERS[g.tier].unlockWave}` : fmtCost(b.cost)}</span></button>`;
          }).join('')}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title"><span>${t('build.queue', 'PLANNING QUEUE ({count})', { count: queue.length })}</span><span class="dim">${state.meta.planningMode ? t('build.queuing', 'QUEUING') : t('vp.live', 'LIVE')}</span></div>
        <div class="btn-row">
          <button class="ctrl-btn sm good-active" id="btn-exec-plan" ${queue.length === 0 ? 'disabled' : ''}>${t('build.exec', 'EXECUTE QUEUE')}</button>
          <button class="ctrl-btn sm" id="btn-clear-plan" ${queue.length === 0 ? 'disabled' : ''}>${t('common.clear', 'CLEAR')}</button>
        </div>
        ${queue.length ? `<div class="help-line">${queue.slice(0, 6).map((q) => `• ${q.kind}: ${q.id} @ (${q.x},${q.y},Z${q.z})`).join('<br/>')}</div>` : `<div class="help-line">${t('build.queueHint', 'Enable PLAN [P] to queue orders while paused.')}</div>`}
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
    body.querySelectorAll('[data-mvd-go]').forEach((el) => el.addEventListener('click', () => {
      playSfx('uiClick');
      const act = el.dataset.mvdGo;
      if (act === 'power') {
        state.meta.activeTool = 'build';
        state.meta.selectedBuildType = 'diesel_gen';
      } else if (act === 'found') {
        state.meta.activeTool = 'foundation';
        state.meta.selectedFoundation = 'cured_concrete';
      } else if (act === 'defense') {
        state.meta.activeTool = 'build';
        state.meta.selectedBuildType = 'ammo_press';
      } else if (act === 'link') {
        state.meta.activeTool = 'build';
        state.meta.selectedBuildType = 'power_line';
      }
      syncHud(state);
      renderActiveTab(state, true);
    }));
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
    const isWetConcrete = tile?.foundation === 'wet_concrete';
    const assemblyWarn = overload
      ? `<div class="inline-warn">${t('asm.loadWarn', '<strong>LOAD WARNING:</strong> {w}t loadout exceeds tile rating ({max}t). Pour Cured Concrete / Steel / Titanium first to avoid collapse.', { w: weight.toFixed(1), max: foundMax })}</div>`
      : isWetConcrete
        ? `<div class="inline-warn">${t('asm.wetWarn', '<strong>WET CONCRETE:</strong> Pad at ({x},{y}) is still curing ({pct}%). Firing heavy recoil before cure completes can collapse it.', { x: tile.x, y: tile.y, pct: Math.round((tile.cureProgress || 0) * 100) })}</div>`
        : '';

    const makeSel = (key, label, list) => `
      <div class="field-row">
        <span class="field-label">${label} (${list.length})</span>
        <select class="ctrl-select full" data-part="${key}">
          ${list.map((p) => `<option value="${p.id}" ${lo[key] === p.id ? 'selected' : ''}>${esc(td('parts', p.id, 'label', p.label))} (${p.weightTons}t)</option>`).join('')}
        </select>
      </div>`;

    const tileFoundLabel = tile?.foundation ? td('foundations', tile.foundation, 'label', tile.foundation) : t('asm.native', 'native');
    body.innerHTML = `
      <div class="tab-manual-intro">${esc(tManualIntro('assembly', TAB_MANUAL_INTRO.assembly))}</div>
      ${assemblyWarn}
      <div class="panel-card ${overload ? 'alert-crit' : isWetConcrete ? 'alert-warn' : ''}">
        <div class="card-title"><span>${t('asm.title', '6-PART MODULAR ASSEMBLY')}</span><span>${weight.toFixed(1)}/${foundMax}t</span></div>
        ${makeSel('chassis', t('asm.chassis', 'CHASSIS'), TOWER_PARTS.chassis)}
        ${makeSel('barrel', t('asm.barrel', 'BARREL'), TOWER_PARTS.barrels)}
        ${makeSel('optics', t('asm.optics', 'OPTICS / SENSOR'), TOWER_PARTS.optics)}
        ${makeSel('cooling', t('asm.cooling', 'COOLING SYSTEM'), TOWER_PARTS.cooling)}
        ${makeSel('computer', t('asm.computer', 'FIRE-CONTROL CPU'), TOWER_PARTS.computers)}
        ${makeSel('regulator', t('asm.regulator', 'POWER REGULATOR'), TOWER_PARTS.regulators)}
        <div class="kv-grid">
          <div class="kv-k">${t('asm.estPower', 'Est. Power')}</div><div class="kv-v">${drawKw.toFixed(1)} kW (Φ${state.meta.selectedPhase})</div>
          <div class="kv-k">${t('asm.bandwidth', 'Bandwidth')}</div><div class="kv-v">${op.bandwidthMbps + cm.bandwidthMbps} Mbps</div>
          <div class="kv-k">${t('asm.targetTile', 'Target Tile')}</div><div class="kv-v">${tile ? `(${tile.x},${tile.y},Z${tile.z}) ${esc(tileFoundLabel)}` : t('common.none', 'None')}</div>
          <div class="kv-k">${t('asm.loadCheck', 'Load Check')}</div><div class="kv-v ${overload ? 'crimson' : 'green'}">${overload ? t('asm.overloadRisk', 'OVERLOAD RISK!') : t('asm.safe', 'SAFE')}</div>
        </div>
        <div class="btn-row">
          <button class="ctrl-btn sm good-active" id="btn-assemble-now">${t('asm.now', 'ASSEMBLE ON TILE')}</button>
          <button class="ctrl-btn sm ${state.meta.activeTool === 'assemble' ? 'active' : ''}" id="btn-assemble-tool">${t('asm.arm', 'ARM TOOL')}</button>
        </div>
      </div>
      ${tower ? `
      <div class="panel-card">
        <div class="card-title"><span>${t('asm.selected', 'SELECTED TOWER')}</span><span>${tower.melted ? t('asm.melted', 'MELTED') : tower.jammed ? t('asm.jammed', 'JAMMED') : t('common.ok', 'OK')}</span></div>
        <div class="kv-grid">
          <div class="kv-k">${t('asm.tempDur', 'Temp / Dur.')}</div><div class="kv-v">${tower.tempC.toFixed(0)}°C / ${Math.round(tower.durability)}%</div>
          <div class="kv-k">${t('asm.shotsHits', 'Shots / Hits')}</div><div class="kv-v">${tower.shotsFired} / ${tower.hits}</div>
          <div class="kv-k">${t('asm.pingLoss', 'Ping / Loss')}</div><div class="kv-v">${tower.latencyMs}ms / ${tower.packetLossPct}%</div>
        </div>
        <button class="ctrl-btn sm full" id="btn-repair-tw">${t('asm.repair', 'REPAIR / UNJAM TOWER')}</button>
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
    let pressWarn = '';
    if (press && state.towers.length > 0) {
      const recipeId = press.meta?.recipe || 'fmj';
      const ammoDef = AMMO_TYPES.find((a) => a.id === recipeId);
      if (ammoDef) {
        const matchesAny = state.towers.some((tw) => {
          const barrelId = tw.parts?.barrel || 'smoothbore';
          return ammoDef.compatibleBarrels.includes(barrelId);
        });
        if (!matchesAny) {
          pressWarn = `<div class="inline-warn">${t('log.mismatch', '<strong>AMMO MISMATCH:</strong> {ammo} is incompatible with all built tower barrels ({barrels} required).', { ammo: esc(td('ammo', ammoDef.id, 'label', ammoDef.label)), barrels: esc(ammoDef.compatibleBarrels.join(', ')) })}</div>`;
        }
      }
    }
    body.innerHTML = `
      <div class="tab-manual-intro">${esc(tManualIntro('logistics', TAB_MANUAL_INTRO.logistics))}</div>
      ${pressWarn}
      <div class="panel-card">
        <div class="card-title">${t('log.title', 'SUPPLY CHAIN TELEMETRY')}</div>
        <div class="kv-grid">
          <div class="kv-k">${t('log.beltItems', 'Belt Items')}</div><div class="kv-v">${state.logistics.beltItems.length}</div>
          <div class="kv-k">${t('log.drones', 'Active Drones')}</div><div class="kv-v">${state.logistics.drones.length}</div>
          <div class="kv-k">${t('log.rate', 'Ore / Ingot / Ammo')}</div><div class="kv-v">${tp.iron} / ${tp.copper} / ${tp.ammo} /m</div>
          <div class="kv-k">${t('log.crafted', 'Total Crafted')}</div><div class="kv-v">${state.logistics.stats?.ammoCrafted || 0}</div>
          <div class="kv-k">${t('log.leaked', 'Coolant Leaked')}</div><div class="kv-v">${(state.logistics.stats?.coolantLeakedL || 0).toFixed(1)} L</div>
          <div class="kv-k">${t('log.collisions', 'Drone Collisions')}</div><div class="kv-v">${state.logistics.stats?.droneCollisions || 0}</div>
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">${t('log.recipeTitle', 'AMMO PRESS RECIPE (12 TYPES)')}</div>
        ${press ? `
        <select class="ctrl-select full" id="sel-press-recipe">
          ${AMMO_TYPES.map((a) => {
            const locked = a.id !== 'fmj' && !isUnlocked(state, 'allAmmoTypes');
            return `<option value="${a.id}" ${press.meta?.recipe === a.id ? 'selected' : ''} ${locked ? 'disabled' : ''}>${locked ? '🔒W6 ' : ''}${esc(td('ammo', a.id, 'label', a.label))} (${esc(tLegalTier(a.legalTier))})</option>`;
          }).join('')}
        </select>
        <div class="help-line">${esc(t('log.buf', '{label}: In {inB} / Out {outB}', { label: press.label, inB: press.meta?.inputBuffer || 0, outB: press.meta?.outputBuffer || 0 }))}</div>` : `<div class="empty-msg">${t('log.noPress', 'No Ammo Press placed yet.')}</div>`}
      </div>
      <div class="panel-card ${!isUnlocked(state, 'dronesZPlus2') ? 'locked-ctrl' : ''}">
        <div class="card-title"><span>${t('log.droneTitle', 'DRONE DISPATCH (Z+2)')}</span>${!isUnlocked(state, 'dronesZPlus2') ? '<span>🔒W4</span>' : ''}</div>
        <select class="ctrl-select full" id="sel-drone-item" ${!isUnlocked(state, 'dronesZPlus2') ? 'disabled' : ''}>
          ${AMMO_TYPES.map((a) => `<option value="${a.id}" ${selectedDroneItem === a.id ? 'selected' : ''}>${esc(td('ammo', a.id, 'label', a.label))}</option>`).join('')}
        </select>
        <button class="ctrl-btn sm full" id="btn-launch-drone" ${!isUnlocked(state, 'dronesZPlus2') ? 'disabled' : ''}>${esc(t('log.launchDrone', 'LAUNCH DRONE (12x -> {target})', { target: struct ? struct.label : t('log.turret', 'Turret') }))}</button>
      </div>
      <div class="panel-card">
        <div class="card-title">${t('log.wasteTitle', 'WASTE &amp; JANITORIAL')}</div>
        <div class="kv-grid">
          <div class="kv-k">${t('log.casings', 'Tile Casings')}</div><div class="kv-v">${tile?.casings || 0}</div>
          <div class="kv-k">${t('log.corpses', 'Tile Corpses')}</div><div class="kv-v">${tile?.corpses || 0}</div>
          <div class="kv-k">${t('log.puddle', 'Coolant Puddle')}</div><div class="kv-v">${Math.round((tile?.coolantPuddle || 0) * 100)}%</div>
        </div>
        <button class="ctrl-btn sm full" id="btn-sweep-tile" ${!tile ? 'disabled' : ''}>${t('log.sweep', 'SWEEP SELECTED TILE')}</button>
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
    const nearImbalanceSectors = ['A', 'B', 'C'].filter((sid) => {
      const sc = pwr.sectors[sid];
      return sc && !sc.breakerTripped && sc.totalLoadKw >= 15 && sc.imbalancePct >= 15 && sc.imbalancePct <= 20;
    });
    const lowFuelGens = state.structures.filter((s) => s.type === 'diesel_gen' && s.active && (s.meta?.fuelCount ?? 100) < 15);
    const gridWarns = [];
    if (nearImbalanceSectors.length) {
      gridWarns.push(`<div class="inline-warn">${t('grid.imbWarn', '<strong>PHASE IMBALANCE NEAR TRIP:</strong> Sector {list} is at 15–20%. Breaker trips above 20%.', { list: nearImbalanceSectors.map((sid) => `${sid} (${pwr.sectors[sid].imbalancePct}%)`).join(', ') })}</div>`);
    }
    if (lowFuelGens.length) {
      gridWarns.push(`<div class="inline-warn">${t('grid.fuelWarn', '<strong>LOW DIESEL FUEL:</strong> {list} below 15 fuel units.', { list: lowFuelGens.map((g) => `${esc(g.label)} (${Math.round(g.meta?.fuelCount || 0)})`).join(', ') })}</div>`);
    }
    body.innerHTML = `
      <div class="tab-manual-intro">${esc(tManualIntro('grid', TAB_MANUAL_INTRO.grid))}</div>
      ${gridWarns.join('')}
      <div class="panel-card">
        <div class="card-title"><span>${t('grid.title', '3-PHASE GRID STATUS')}</span><span class="${pwr.brownoutActive ? 'crimson' : 'green'}">${pwr.brownoutActive ? t('grid.brownout', 'BROWNOUT') : t('grid.nominal', 'NOMINAL')}</span></div>
        <div class="kv-grid">
          <div class="kv-k">${t('grid.genDem', 'Gen / Demand')}</div><div class="kv-v">${pwr.generationKw} / ${pwr.demandKw} kW</div>
          <div class="kv-k">${t('grid.carbon', 'Carbon Output')}</div><div class="kv-v">${pwr.carbonEmissions.toFixed(1)} kg</div>
          <div class="kv-k">${t('grid.bandwidth', 'Bandwidth')}</div><div class="kv-v">${net.usedMbps}/${net.capacityMbps} Mbps (${net.packetLossPct}% ${t('grid.loss', 'loss')})</div>
          <div class="kv-k">${t('grid.battery', 'Battery')}</div><div class="kv-v">${state.resources.batteryKwh.toFixed(1)}/${pwr.batteryMaxKwh} kWh</div>
        </div>
        ${barHtml(batPct, batPct > 40 ? 'green' : batPct > 15 ? 'amber' : 'crimson')}
      </div>
      ${['A', 'B', 'C'].map((sid) => {
        const sc = pwr.sectors[sid];
        const maxL = Math.max(25, sc.ratingKw / 3);
        return `
        <div class="panel-card ${sc.breakerTripped ? 'alert-crit' : ''}">
          <div class="card-title"><span>${sc.label}</span><span class="${sc.breakerTripped ? 'crimson' : 'green'}">${sc.breakerTripped ? t('grid.tripped', 'TRIPPED') : t('grid.imb', '{pct}% IMB', { pct: sc.imbalancePct })}</span></div>
          <div class="phase-bars">
            <span class="crimson">ΦA</span>${barHtml((sc.phaseLoad.A / maxL) * 100, 'crimson')}<span>${sc.phaseLoad.A.toFixed(1)}kW</span>
            <span class="amber">ΦB</span>${barHtml((sc.phaseLoad.B / maxL) * 100, 'amber')}<span>${sc.phaseLoad.B.toFixed(1)}kW</span>
            <span class="cyan">ΦC</span>${barHtml((sc.phaseLoad.C / maxL) * 100, '')}<span>${sc.phaseLoad.C.toFixed(1)}kW</span>
          </div>
          <div class="btn-row">
            <button class="ctrl-btn sm ${sc.breakerTripped ? 'danger-btn' : ''}" data-reset-brk="${sid}">${t('grid.resetBrk', 'RESET BREAKER')}</button>
            <button class="ctrl-btn sm ${sc.autoRelay ? 'good-active' : ''}" data-auto-brk="${sid}">${t('grid.auto', 'AUTO: {st}', { st: sc.autoRelay ? t('common.on', 'ON') : t('common.off', 'OFF') })}</button>
          </div>
        </div>`;
      }).join('')}
      ${struct ? `
      <div class="panel-card">
        <div class="card-title">${esc(t('grid.selected', 'SELECTED: {label}', { label: struct.label }))}</div>
        <div class="btn-row">
          ${['A', 'B', 'C'].map((ph) => `<button class="ctrl-btn sm ${struct.powerPhase === ph ? 'active' : ''}" data-assign-ph="${ph}">Φ${ph}</button>`).join('')}
          ${struct.type === 'solar_array' ? `<button class="ctrl-btn sm" id="btn-clean-solar">${t('grid.cleanSolar', 'CLEAN DUST')}</button>` : ''}
        </div>
      </div>` : ''}
      <div class="panel-card ${!isUnlocked(state, 'nuclearReactor') ? 'locked-ctrl' : r.coreTempC >= 850 ? 'alert-crit' : ''}">
        <div class="card-title"><span>${t('grid.reactorTitle', 'NUCLEAR REACTOR')}</span><span>${!isUnlocked(state, 'nuclearReactor') ? '🔒W12' : r.built ? `${Math.round(r.coreTempC)}°C` : t('grid.unbuilt', 'UNBUILT')}</span></div>
        <div class="kv-grid">
          <div class="kv-k">${t('grid.outXenon', 'Output / Xenon')}</div><div class="kv-v">${r.outputKw} kW / ${Math.round(r.xenonPoison)}%</div>
          <div class="kv-k">${t('grid.scramState', 'SCRAM State')}</div><div class="kv-v ${r.scrammed ? 'crimson' : 'green'}">${r.scrammed ? t('grid.scrammed', 'SCRAMMED') : t('grid.active', 'ACTIVE')}</div>
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>${t('grid.rods', 'Control Rod Insertion')}</span><strong>${Math.round(r.controlRodPct)}%</strong></div>
          <input type="range" id="sl-rods" min="0" max="100" value="${Math.round(r.controlRodPct)}" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''} />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>${t('grid.coolantValve', 'Coolant Flow Valve')}</span><strong>${Math.round(r.coolantValvePct)}%</strong></div>
          <input type="range" id="sl-coolant" min="0" max="100" value="${Math.round(r.coolantValvePct)}" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''} />
        </div>
        <button class="ctrl-btn sm danger-btn full" id="btn-scram-tab" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''}>${t('grid.scramBtn', 'EMERGENCY SCRAM')}</button>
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
      <div class="tab-manual-intro">${esc(tManualIntro('hr', TAB_MANUAL_INTRO.hr))}</div>
      <div class="panel-card ${st.strikeActive ? 'alert-crit' : ''}">
        <div class="card-title"><span>${t('hr.title', 'ESPRESSO &amp; UNION')}</span><span>${st.strikeActive ? t('hr.strike', 'STRIKE!') : t('hr.tension', '{pct}% TENSION', { pct: Math.round(st.unionTension) })}</span></div>
        <div class="kv-grid">
          <div class="kv-k">${t('hr.tank', 'Espresso Tank')}</div><div class="kv-v">${Math.round(st.espressoLevel)}% (${st.coffeeBeans} ${t('hr.beans', 'beans')})</div>
          <div class="kv-k">${t('hr.unionized', 'Unionized')}</div><div class="kv-v">${st.unionized ? t('common.yes', 'YES') : t('common.no', 'NO')}</div>
        </div>
        ${barHtml(st.espressoLevel, 'amber')}
        <div class="btn-row">
          <button class="ctrl-btn sm good-active" id="btn-refill-coffee">${t('hr.refill', 'REFILL ESPRESSO')}</button>
          ${st.strikeActive ? `<button class="ctrl-btn sm danger-btn" id="btn-neg-all">${t('hr.settleAll', 'SETTLE ALL DEMANDS')}</button>` : ''}
        </div>
        ${st.unionDemands.length ? st.unionDemands.filter((d) => !d.resolved).map((d) => `<button class="ctrl-btn sm" data-neg="${d.id}">${d.label} ($${d.costCredits})</button>`).join('') : ''}
      </div>
      <div class="panel-card">
        <div class="card-title">${t('hr.hireTitle', 'HIRE STAFF (6 ROLES)')}</div>
        <div class="build-grid">
          ${STAFF_ROLES.map((r) => {
            const locked = (r.id !== 'janitor' && r.id !== 'mechanic') && !isUnlocked(state, 'fullStaff');
            return `<button class="ctrl-btn build-btn ${locked ? 'locked-ctrl' : ''}" data-hire="${r.id}" ${locked ? 'disabled' : ''}><span>${locked ? '🔒' : ''}${esc(td('staffRoles', r.id, 'label', r.label))}</span><span class="build-cost">${locked ? 'W9' : `$${Math.round(r.wagePerWave * 1.4)} · $${r.wagePerWave}/w`}</span></button>`;
          }).join('')}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">${t('hr.roster', 'ROSTER ({count})', { count: st.roster.length })}</div>
        ${st.roster.map((e) => `
          <div class="tech-item">
            <div class="card-title"><span>${esc(e.name)} (${esc(td('staffRoles', e.role, 'label', e.role))})</span><span class="${e.onStrike ? 'crimson' : 'green'}">${e.onStrike ? t('hr.strikeTag', 'STRIKE') : `$${e.wage}/w`}</span></div>
            <div class="kv-grid">
              <div class="kv-k">${t('hr.fatigueMorale', 'Fatigue / Morale')}</div><div class="kv-v">${Math.round(e.fatigue)}% / ${Math.round(e.morale)}%</div>
              <div class="kv-k">${t('hr.cafStress', 'Caffeine / Stress')}</div><div class="kv-v">${Math.round(e.caffeine)}% / ${Math.round(e.stress)}%</div>
            </div>
            <div class="btn-row">
              ${struct ? `<button class="ctrl-btn xs" data-assign-emp="${e.id}">${t('hr.assign', 'ASSIGN')}</button>` : ''}
              <button class="ctrl-btn xs danger-btn" data-fire-emp="${e.id}">${t('hr.fire', 'FIRE')}</button>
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
      <div class="tab-manual-intro">${esc(tManualIntro('legal', TAB_MANUAL_INTRO.legal))}</div>
      <div class="panel-card ${b.injunctionActive ? 'alert-crit' : ''}">
        <div class="card-title"><span>${t('leg.title', 'COMPLIANCE &amp; EPA')}</span><span>${t('leg.rep', 'REP {rep}/100', { rep: b.reputation })}</span></div>
        <div class="kv-grid">
          <div class="kv-k">${t('leg.fines', 'Fines Total')}</div><div class="kv-v crimson">$${b.finesTotal}</div>
          <div class="kv-k">${t('leg.noise', 'Noise Peak / Cap')}</div><div class="kv-v">${(state.world.environmentMeta?.peakNoiseDb || 0).toFixed(1)} / ${b.noiseCapDb} dB</div>
          <div class="kv-k">${t('leg.lawsuits', 'Lawsuits Active')}</div><div class="kv-v">${b.lawsuitsActive}</div>
          <div class="kv-k">${t('leg.audits', 'Audits (P/F)')}</div><div class="kv-v">${b.inspectionsPassed} / ${b.inspectionsFailed}</div>
        </div>
        <div class="btn-row">
          <button class="ctrl-btn sm" id="btn-run-audit">${t('leg.runAudit', 'RUN INSPECTION')}</button>
          ${b.injunctionActive ? `<button class="ctrl-btn sm danger-btn" id="btn-settle-inj">${t('leg.settleInj', 'SETTLE INJUNCTION')}</button>` : ''}
        </div>
      </div>
      <div class="panel-card">
        <div class="card-title">${t('leg.permitsTitle', 'PERMITS &amp; STAMPING (5)')}</div>
        ${PERMITS.map((p) => {
          const slot = b.permits[p.id] || { granted: false, pending: false, remainingSec: 0 };
          return `
          <div class="tech-item ${slot.granted ? 'unlocked' : ''}">
            <div class="card-title"><span>${esc(td('permits', p.id, 'label', p.label))}</span><span class="${slot.granted ? 'green' : slot.pending ? 'amber' : 'dim'}">${slot.granted ? t('leg.stamped', 'STAMPED') : slot.pending ? `${Math.ceil(slot.remainingSec)}s` : `${p.stampsCost}S/$${p.feeCredits}`}</span></div>
            <div class="tech-meta">${esc(td('permits', p.id, 'effect', p.effect))}</div>
            ${!slot.granted && !slot.pending ? `<button class="ctrl-btn xs" data-permit="${p.id}">${t('leg.submit', 'SUBMIT &amp; STAMP')}</button>` : ''}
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
      <div class="tab-manual-intro">${esc(tManualIntro('market', TAB_MANUAL_INTRO.market))}</div>
      <div class="panel-card">
        <div class="card-title"><span>${t('mkt.title', 'COMMODITIES EXCHANGE')}</span><span>${t('mkt.tariff', 'TARIFF {pct}%', { pct: Math.round(m.tariffRate * 100) })}</span></div>
        <canvas id="market-spark-canvas" class="spark-canvas" width="290" height="92"></canvas>
        <div class="build-grid">
          ${MARKET_COMMODITIES.map((c) => {
            const p = m.prices[c.id] || c.basePrice;
            const d = (((p - c.basePrice) / c.basePrice) * 100).toFixed(0);
            const cName = td('commodities', c.id, 'label', c.label);
            return `<button class="ctrl-btn sm ${selectedCommodityId === c.id ? 'active' : ''}" data-comm="${c.id}">${esc(cName)} $${p.toFixed(1)} (${d >= 0 ? '+' : ''}${d}%)</button>`;
          }).join('')}
        </div>
        <div class="btn-row">
          <button class="ctrl-btn sm good-active" id="btn-buy-10">${esc(t('mkt.buy10', 'BUY 10 (${cost})', { cost: Math.round(price * 10 * (1 + m.tariffRate)) }))}</button>
          <button class="ctrl-btn sm" id="btn-sell-10">${t('mkt.sell10', 'SELL 10')}</button>
        </div>
        ${m.pendingShipments.length ? `<div class="help-line">${esc(t('mkt.transit', 'In transit: {list}', { list: m.pendingShipments.map((sh) => `${sh.qty} ${td('commodities', sh.commodityId, 'label', sh.commodityId)} (${Math.ceil(sh.etaSec)}s)`).join(', ') }))}</div>` : ''}
      </div>
      <div class="panel-card">
        <div class="card-title"><span>${t('mkt.loansTitle', 'BANK LOANS')}</span><span>${esc(t('mkt.loansActive', '{count} ACTIVE', { count: state.bureaucracy.loans.length }))}</span></div>
        <button class="ctrl-btn sm full" id="btn-take-loan">${t('mkt.takeLoan', 'TAKE $1,000 LOAN (8%/wave)')}</button>
        ${state.bureaucracy.loans.map((l) => `
          <div class="btn-row" style="align-items:center">
            <span class="mono-val">${l.id}: $${l.balance.toFixed(0)}</span>
            <button class="ctrl-btn xs" data-repay="${l.id}">${t('mkt.repay', 'REPAY')}</button>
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
    const resDef = state.tech.researching ? TECH_TREE.find((n) => n.id === state.tech.researching) : null;
    body.innerHTML = `
      <div class="tab-manual-intro">${esc(tManualIntro('tech', TAB_MANUAL_INTRO.tech))}</div>
      <div class="panel-card">
        <div class="card-title"><span>${esc(t('tech.title', 'TECH TREE ({done}/{total})', { done: unlocked.length, total: TECH_TREE.length }))}</span><span>${esc(t('tech.patent', 'PATENT ${fee}/w', { fee: state.tech.patentFeesDue }))}</span></div>
        ${state.tech.researching ? `<div class="help-line">${esc(t('tech.researching', 'Researching: {name} ({pct}%)', { name: resDef ? td('tech', resDef.id, 'label', resDef.label) : state.tech.researching, pct: Math.round(state.tech.progress * 100) }))}</div>${barHtml(state.tech.progress * 100, 'amber')}` : ''}
      </div>
      ${TECH_TREE.map((node) => {
        const done = unlocked.includes(node.id);
        const prereqOk = node.prereqs.every((p) => unlocked.includes(p));
        return `
        <div class="tech-item ${done ? 'unlocked' : ''}">
          <div class="tech-name">${esc(tBranch(node.branch))}: ${esc(td('tech', node.id, 'label', node.label))}</div>
          <div class="tech-meta">${esc(td('tech', node.id, 'effect', node.effect))}</div>
          <div class="tech-trade">${esc(t('tech.tradeoff', 'Side effect: {txt}', { txt: td('tech', node.id, 'tradeoff', node.tradeoff) }))}</div>
          ${done ? `<div class="green" style="font-size:8px;font-weight:700">${t('tech.unlocked', 'UNLOCKED')}</div>` : `<div class="btn-row"><button class="ctrl-btn xs" data-res="${node.id}" ${!prereqOk ? 'disabled' : ''}>${esc(t('tech.research', 'RESEARCH (${cost}/{stamps}S)', { cost: node.costCredits, stamps: node.stamps }))}</button><button class="ctrl-btn xs" data-unl="${node.id}" ${!prereqOk ? 'disabled' : ''}>${t('tech.instant', 'INSTANT')}</button></div>`}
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
      [t('int.coords', 'Coords'), `(${tile.x},${tile.y},Z${tile.z}) ${tile.sector}`],
      [t('int.surface', 'Surface'), td('surfaces', tile.surface, 'label', SURFACES[tile.surface]?.label || tile.surface)],
      [t('int.elevFlow', 'Elev / Flow'), `${tile.elevation}m / ${state.world.flowField.dist[tileIndex(tile.x, tile.y)] >= 999999 ? 'BLK' : state.world.flowField.dist[tileIndex(tile.x, tile.y)].toFixed(1)}`],
      [t('int.tempNoise', 'Temp / Noise'), `${tile.tempC.toFixed(1)}°C / ${tile.noiseDb.toFixed(1)} dB`],
      [t('int.h2oIce', 'H2O / Ice'), `${Math.round(tile.moisture * 100)}% / ${Math.round(tile.ice * 100)}%`],
      [t('int.pingVolt', 'Ping / Volt'), `${tile.latencyMs >= 900 ? 'NO' : `${tile.latencyMs}ms`} / ${Math.round(tile.voltage * 100)}%`],
      [t('int.losLoad', 'LOS / Load'), `${Math.round(tile.losVisibility * 100)}% / ${tile.loadTons}/${tile.maxLoadTons}t`],
      [t('int.waste', 'Waste'), `B:${tile.casings} C:${tile.corpses} P:${Math.round((tile.coolantPuddle || 0) * 100)}%`]
    ] : [];

    body.innerHTML = `
      <div class="tab-manual-intro">${esc(tManualIntro('intel', TAB_MANUAL_INTRO.intel))}</div>
      <div class="panel-card">
        <div class="card-title"><span>${t('int.tileTitle', 'TILE INSPECTOR')}</span><span>${tile ? tile.sector : '—'}</span></div>
        ${tile ? `<div class="kv-grid">${tileRows.map(([k, v]) => `<div class="kv-k">${k}</div><div class="kv-v">${v}</div>`).join('')}</div>` : `<div class="empty-msg">${t('int.noTile', 'Click any tile on the map.')}</div>`}
      </div>
      <div class="panel-card">
        <div class="card-title"><span>${t('int.counterTitle', 'COUNTER-INTEL &amp; THREATS')}</span><span>${esc(t('int.activeCount', '{count} ACT', { count: state.enemies.active.length }))}</span></div>
        <div class="kv-grid">
          <div class="kv-k">${t('int.neutrals', 'Neutrals On Road')}</div><div class="kv-v">${state.enemies.neutrals.length}</div>
          <div class="kv-k">${t('int.spiesCaught', 'Spies Caught')}</div><div class="kv-v">${state.staff.spiesCaught}</div>
          <div class="kv-k">${t('int.anomalies', 'Anomalies Detected')}</div><div class="kv-v ${spiesSuspected ? 'amber' : 'green'}">${spiesSuspected ? t('int.flagged', 'FLAGGED') : t('int.clear', 'CLEAR')}</div>
          <div class="kv-k">${t('int.chemRx', 'Chem Reactions')}</div><div class="kv-v">${rxTotal}</div>
          <div class="kv-k">${t('int.gears', 'Adaptation Gears')}</div><div class="kv-v">${gears.length ? gears.map((g) => { const gd = ADAPTATION_GEAR.find((x) => x.id === g); return gd ? td('adaptationGear', g, 'label', gd.label) : g; }).join(', ') : t('common.none', 'None')}</div>
        </div>
        <button class="ctrl-btn sm full" id="btn-sec-scan">${t('int.scan', 'RUN COUNTER-INTEL SCAN')}</button>
      </div>`;

    body.querySelector('#btn-sec-scan')?.addEventListener('click', () => {
      runSecurityScan(state); playSfx('uiClick'); renderActiveTab(state, true);
    });
    return;
  }

  // Tab 10: [Overrides] — real-time submarine manual override console
  const ov = state.overrides;
  const r = state.power.reactor;
  const freqs = [...new Set(state.enemies.active.filter((e) => e.shieldFreqHz > 0 && (e.layers?.shield || 0) > 0).map((e) => e.shieldFreqHz))];
  const mismatchedFreqs = freqs.filter((hz) => Math.abs(hz - ov.shieldFreqHz) > 300);
  const shieldWarn = mismatchedFreqs.length
    ? `<div class="inline-warn">${t('ov.shieldWarn', '<strong>SHIELD MISMATCH (&gt;300 Hz):</strong> Active shielded enemy at {active} vs tuned {tuned} Hz — non-EMP shots will bounce &amp; recharge shields!', { active: mismatchedFreqs.map((hz) => `${hz} Hz`).join(', '), tuned: ov.shieldFreqHz })}</div>`
    : '';
  body.innerHTML = `
    <div class="tab-manual-intro">${esc(tManualIntro('overrides', TAB_MANUAL_INTRO.overrides))}</div>
    ${shieldWarn}
    <div class="panel-card">
      <div class="card-title">${t('ov.radarTitle', 'RADAR &amp; SHIELD HARMONICS')}</div>
      <div class="slider-row">
        <div class="slider-head"><span>${t('ov.radarGain', 'Radar Gain')}</span><strong>${Math.round(ov.radarGain * 100)}%</strong></div>
        <input type="range" id="ov-radar-gain" min="0.2" max="1.5" step="0.05" value="${ov.radarGain}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>${t('ov.radarPrf', 'Radar PRF')}</span><strong>${ov.radarPrf} Hz</strong></div>
        <input type="range" id="ov-radar-prf" min="200" max="1200" step="50" value="${ov.radarPrf}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>${t('ov.shieldHz', 'Shield Harmonic Frequency')}</span><strong>${ov.shieldFreqHz} Hz</strong></div>
        <input type="range" id="ov-shield-hz" min="1000" max="5000" step="100" value="${ov.shieldFreqHz}" />
      </div>
      ${freqs.length ? `<div class="btn-row">${freqs.map((hz) => `<button class="ctrl-btn xs ${ov.shieldFreqHz === hz ? 'active' : ''}" data-hz="${hz}">${esc(t('ov.tune', 'TUNE {hz}Hz', { hz }))}</button>`).join('')}</div>` : ''}
      <div class="btn-row">
        ${ALTITUDE_BANDS.map((b) => `<button class="ctrl-btn xs ${ov.aaAltitudeBand === b.id ? 'active' : ''}" data-band="${b.id}">${esc(t('ov.aaBand', 'AA: {band}', { band: td('altitudeBands', b.id, 'label', b.id.toUpperCase()).split(' ')[0].toUpperCase() }))}</button>`).join('')}
      </div>
    </div>
    <div class="panel-card">
      <div class="card-title">${t('ov.artTitle', 'MANUAL ARTILLERY DIRECTOR')}</div>
      <div class="slider-row">
        <div class="slider-head"><span>${t('ov.elev', 'Elevation')}</span><strong>${ov.artilleryElevationDeg}°</strong></div>
        <input type="range" id="ov-art-el" min="10" max="80" step="1" value="${ov.artilleryElevationDeg}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>${t('ov.az', 'Azimuth')}</span><strong>${ov.artilleryAzimuthDeg}°</strong></div>
        <input type="range" id="ov-art-az" min="0" max="359" step="1" value="${ov.artilleryAzimuthDeg}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>${t('ov.charge', 'Powder Charge')}</span><strong>${Math.round(ov.artilleryCharge * 100)}%</strong></div>
        <input type="range" id="ov-art-ch" min="0.2" max="1.2" step="0.05" value="${ov.artilleryCharge}" />
      </div>
      <button class="ctrl-btn sm danger-btn full" id="btn-fire-manual">${t('ov.fire', 'FIRE MANUAL SALVO')}</button>
    </div>
    <div class="panel-card">
      <div class="card-title"><span>${t('ov.nucTitle', 'NUCLEAR &amp; BREAKER SWITCHES')}</span>${!isUnlocked(state, 'nuclearReactor') ? '<span>NUC 🔒W12</span>' : ''}</div>
      <div class="slider-row ${!isUnlocked(state, 'nuclearReactor') ? 'locked-ctrl' : ''}">
        <div class="slider-head"><span>${t('ov.rods', 'Control Rod %')}</span><strong>${Math.round(r.controlRodPct)}%</strong></div>
        <input type="range" id="ov-rods" min="0" max="100" value="${Math.round(r.controlRodPct)}" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''} />
      </div>
      <div class="slider-row ${!isUnlocked(state, 'nuclearReactor') ? 'locked-ctrl' : ''}">
        <div class="slider-head"><span>${t('ov.cool', 'Coolant Valve %')}</span><strong>${Math.round(r.coolantValvePct)}%</strong></div>
        <input type="range" id="ov-cool" min="0" max="100" value="${Math.round(r.coolantValvePct)}" ${!isUnlocked(state, 'nuclearReactor') ? 'disabled' : ''} />
      </div>
      <div class="btn-row">
        ${['A', 'B', 'C'].map((sid) => {
          const tripped = state.power.sectors[sid].breakerTripped;
          return `<button class="ctrl-btn sm ${tripped ? 'danger-btn' : 'good-active'}" data-flip-brk="${sid}">${esc(tripped ? t('ov.secOpen', 'SEC {sid}: OPEN', { sid }) : t('ov.secClosed', 'SEC {sid}: CLOSED', { sid }))}</button>`;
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
