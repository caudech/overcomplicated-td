// src/sim/onboarding.js — Lightweight onboarding persistence & 5-step First Shift tracker.
// Stored separately from run saves in localStorage so preset resets never re-force returning players.
// Zero DOM access, zero circular imports.

export const ONBOARDING_STORAGE_KEY = 'overcomplicated_td_onboarding_v1';
export const ONBOARDING_STEP_COUNT = 5;

const DEFAULT_PERSISTED = {
  showOnStart: true,
  completed: false,
  skipped: false,
  step: 0
};

// Runtime session state (not serialized into run saves)
let persisted = loadOnboarding();
let runtime = {
  bootModalOpen: false,
  bootPresetId: 'starter_site',
  bootGameMode: 'progressive',
  checklistActive: false,
  checklistCollapsed: false,
  checklistCompleteBannerSec: 0,
  stepDone: [false, false, false, false, false],
  step4ModeToggled: false,
  step4ItemPlaced: false,
  replayAwaitWaveEvent: false,
  wave1FadeAlpha: 1,
  wave1Cleared: false
};

export function loadOnboarding() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_PERSISTED };
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PERSISTED };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PERSISTED };
    const step = Number.isFinite(parsed.step)
      ? Math.max(0, Math.min(ONBOARDING_STEP_COUNT, Math.floor(parsed.step)))
      : 0;
    return {
      showOnStart: parsed.showOnStart !== false,
      completed: Boolean(parsed.completed),
      skipped: Boolean(parsed.skipped),
      step
    };
  } catch {
    return { ...DEFAULT_PERSISTED };
  }
}

export function saveOnboarding() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
        showOnStart: Boolean(persisted.showOnStart),
        completed: Boolean(persisted.completed),
        skipped: Boolean(persisted.skipped),
        step: Math.max(0, Math.min(ONBOARDING_STEP_COUNT, Math.floor(persisted.step || 0)))
      }));
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function getOnboardingPersisted() {
  return { ...persisted };
}

export function getOnboardingRuntime() {
  return runtime;
}

export function shouldShowBootOnLaunch() {
  return Boolean(persisted.showOnStart && !persisted.completed && !persisted.skipped);
}

export function initBootOnboarding(presetId = 'starter_site', gameMode = 'progressive') {
  persisted = loadOnboarding();
  runtime.bootPresetId = presetId;
  runtime.bootGameMode = gameMode === 'full_chaos' ? 'full_chaos' : 'progressive';
  runtime.wave1FadeAlpha = 1;
  runtime.wave1Cleared = false;
  runtime.checklistCompleteBannerSec = 0;

  if (shouldShowBootOnLaunch()) {
    runtime.bootModalOpen = true;
    runtime.checklistActive = false;
    return true; // Caller should auto-pause
  }

  runtime.bootModalOpen = false;
  // Returning players who haven't completed or skipped don't get the modal re-forced,
  // and completed/skipped players start straight in live command.
  runtime.checklistActive = false;
  return false;
}

export function setBootSelection({ presetId, gameMode } = {}) {
  if (presetId === 'starter_site' || presetId === 'blank_lot') {
    runtime.bootPresetId = presetId;
  }
  if (gameMode === 'progressive' || gameMode === 'full_chaos') {
    runtime.bootGameMode = gameMode;
  }
}

export function setShowOnStart(val) {
  persisted.showOnStart = Boolean(val);
  saveOnboarding();
}

function recomputeActiveStep() {
  const idx = runtime.stepDone.findIndex((done) => !done);
  persisted.step = idx === -1 ? ONBOARDING_STEP_COUNT : idx;
  return persisted.step;
}

export function getActiveStepIndex() {
  if (!runtime.checklistActive || persisted.completed || persisted.skipped) return -1;
  const idx = runtime.stepDone.findIndex((done) => !done);
  return idx;
}

export function startGuidedShift() {
  runtime.bootModalOpen = false;
  runtime.checklistActive = true;
  runtime.checklistCollapsed = false;
  runtime.checklistCompleteBannerSec = 0;
  runtime.stepDone = [false, false, false, false, false];
  runtime.step4ModeToggled = false;
  runtime.step4ItemPlaced = false;
  persisted.completed = false;
  persisted.skipped = false;
  persisted.step = 0;
  saveOnboarding();
}

export function skipToLiveCommand() {
  runtime.bootModalOpen = false;
  runtime.checklistActive = false;
  runtime.checklistCompleteBannerSec = 0;
  persisted.skipped = true;
  saveOnboarding();
}

export function dismissChecklist() {
  runtime.checklistActive = false;
  runtime.checklistCompleteBannerSec = 0;
  if (!persisted.completed) {
    persisted.skipped = true;
    saveOnboarding();
  }
}

export function toggleChecklistCollapsed() {
  runtime.checklistCollapsed = !runtime.checklistCollapsed;
  return runtime.checklistCollapsed;
}

export function replayWalkthrough(state = null) {
  runtime.bootModalOpen = false;
  runtime.checklistActive = true;
  runtime.checklistCollapsed = false;
  runtime.checklistCompleteBannerSec = 0;
  runtime.stepDone = [false, false, false, false, false];
  runtime.step4ModeToggled = false;
  runtime.step4ItemPlaced = false;
  runtime.replayAwaitWaveEvent = Boolean(state && (state.meta?.waveActive || (state.meta?.wavesCleared || 0) >= 1));
  persisted.completed = false;
  persisted.skipped = false;
  persisted.step = 0;
  saveOnboarding();
}

function markStepDone(stepIndex) {
  if (!runtime.checklistActive || persisted.completed) return false;
  if (stepIndex < 0 || stepIndex >= ONBOARDING_STEP_COUNT) return false;
  if (runtime.stepDone[stepIndex]) return false;

  runtime.stepDone[stepIndex] = true;
  const nextStep = recomputeActiveStep();
  if (nextStep >= ONBOARDING_STEP_COUNT) {
    persisted.completed = true;
    runtime.checklistCompleteBannerSec = 6.5;
  }
  saveOnboarding();
  return true;
}

// Step 0: Click/inspect the starter turret or smelter (or any placed structure on Blank Lot)
export function recordOnboardingInspectStructure(struct, presetId) {
  if (!struct || !runtime.checklistActive || persisted.completed) return false;
  if (struct.type === 'basic_turret' || struct.type === 'smelter') {
    return markStepDone(0);
  }
  if (presetId === 'blank_lot') {
    return markStepDone(0);
  }
  return false;
}

// Step 1: FLOW overlay | Step 2: DEBRIS overlay
export function recordOnboardingOverlay(overlayId) {
  if (!runtime.checklistActive || persisted.completed) return false;
  if (overlayId === 'flow') return markStepDone(1);
  if (overlayId === 'debris') return markStepDone(2);
  return false;
}

// Step 3: Toggle PLAN [P] or PAUSE [Space] AND queue/place 1 item
export function recordOnboardingModeToggle() {
  if (!runtime.checklistActive || persisted.completed) return false;
  runtime.step4ModeToggled = true;
  if (runtime.step4ModeToggled && runtime.step4ItemPlaced) {
    return markStepDone(3);
  }
  return false;
}

export function recordOnboardingItemPlaced() {
  if (!runtime.checklistActive || persisted.completed) return false;
  runtime.step4ItemPlaced = true;
  if (runtime.step4ModeToggled && runtime.step4ItemPlaced) {
    return markStepDone(3);
  }
  return false;
}

// Step 4: Dispatch Wave 1 via SEND (or let Wave 1 start)
export function recordOnboardingWaveStarted(wave) {
  if (!runtime.checklistActive || persisted.completed) return false;
  runtime.replayAwaitWaveEvent = false;
  if (wave >= 1) {
    return markStepDone(4);
  }
  return false;
}

// Advance lightweight timers (complete card auto-hide & post-Wave-1 canvas callout fade)
export function stepOnboardingTimers(state, realDt) {
  if (runtime.checklistActive && persisted.completed && runtime.checklistCompleteBannerSec > 0) {
    runtime.checklistCompleteBannerSec -= realDt;
    if (runtime.checklistCompleteBannerSec <= 0) {
      runtime.checklistCompleteBannerSec = 0;
      runtime.checklistActive = false;
    }
  }

  // Catch Wave 1 auto-start by timer (skip immediate completion when replayed mid-wave)
  if (runtime.checklistActive && !persisted.completed && !runtime.replayAwaitWaveEvent && (state.meta?.waveActive || (state.meta?.wavesCleared || 0) >= 1)) {
    markStepDone(4);
  }

  const wave1Done = (state.meta?.wavesCleared || 0) >= 1 || (state.meta?.wave || 1) > 1;
  runtime.wave1Cleared = wave1Done;
  if (wave1Done) {
    runtime.wave1FadeAlpha = Math.max(0, runtime.wave1FadeAlpha - realDt * 0.45);
  } else {
    runtime.wave1FadeAlpha = 1;
  }
}

export function resetWaveCalloutFade() {
  runtime.wave1Cleared = false;
  runtime.wave1FadeAlpha = 1;
}

// Compute live status of Blank Lot "Minimum Viable Defense" checklist
export function computeMinimumViableDefense(state) {
  const structures = state?.structures || [];
  const towers = state?.towers || [];
  const z0Layer = state?.world?.layers?.[1] || [];

  const powerOk = structures.some(
    (s) => s.type === 'diesel_gen' || s.type === 'solar_array' || s.type === 'wind_turbine' || s.type === 'nuclear_reactor'
  );
  const foundationOk = z0Layer.some((t) => Boolean(t && t.foundation));
  const hasTurret = towers.length > 0 || structures.some((s) => s.type === 'basic_turret');
  const hasAmmoPress = structures.some((s) => s.type === 'ammo_press');
  const defenseOk = hasTurret || hasAmmoPress;
  const connectedOk =
    structures.some((s) => s.type === 'power_line' || s.type === 'conveyor') ||
    towers.some((tw) => (tw.voltage ?? 0) > 0.4);

  return {
    powerOk,
    foundationOk,
    defenseOk,
    hasTurret,
    hasAmmoPress,
    connectedOk,
    allDone: powerOk && foundationOk && defenseOk && connectedOk
  };
}
