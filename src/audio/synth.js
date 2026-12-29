// src/audio/synth.js — Procedural Web Audio API synthesizer with voice throttling & event mapping.
// Zero external audio files. Unlocks cleanly on first user interaction.
import { isUnlocked } from '../sim/unlocks.js';

let audioCtx = null;
let masterGain = null;
let compressor = null;
let muted = false;
let activeVoices = 0;
const MAX_VOICES = 14;
const lastPlayedMs = Object.create(null);

let lastTowerShots = new Map();
let geigerAccum = 0;
let conveyorAccum = 0;
let alarmAccum = 0;

const COOLDOWNS_MS = {
  gunfire: 55,
  casing: 85,
  conveyorHum: 900,
  breakerTrip: 220,
  alarmSiren: 1100,
  stampThud: 120,
  coffeePour: 250,
  geigerTick: 45,
  explosion: 120,
  uiClick: 35
};

function nowMs() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
    compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.14;
    masterGain = audioCtx.createGain();
    masterGain.gain.value = muted ? 0 : 0.42;
    compressor.connect(masterGain);
    masterGain.connect(audioCtx.destination);
  }
  return audioCtx;
}

export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return Boolean(ctx);
}

export function setMuted(nextMuted) {
  muted = Boolean(nextMuted);
  if (masterGain && audioCtx) {
    masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
    masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, audioCtx.currentTime, 0.008);
  }
  return muted;
}

export function resetAudioState() {
  lastTowerShots.clear();
  geigerAccum = 0;
  conveyorAccum = 0;
  alarmAccum = 0;
}

export function isMuted() {
  return muted;
}

function acquireVoice(type, durSec) {
  if (muted) return false;
  const ctx = ensureContext();
  if (!ctx || ctx.state !== 'running') return false;
  const t = nowMs();
  const cd = COOLDOWNS_MS[type] || 40;
  if (lastPlayedMs[type] && t - lastPlayedMs[type] < cd) return false;
  if (activeVoices >= MAX_VOICES) return false;
  lastPlayedMs[type] = t;
  activeVoices += 1;
  setTimeout(() => {
    activeVoices = Math.max(0, activeVoices - 1);
  }, Math.ceil(durSec * 1000) + 40);
  return true;
}

function createNoiseBuffer(ctx, durationSec) {
  const sampleRate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sampleRate * durationSec));
  const buf = ctx.createBuffer(1, len, sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function playGunfire(ctx, barrel = 'smoothbore') {
  const t = ctx.currentTime;
  const profiles = {
    smoothbore: { f0: 210, f1: 58, dur: 0.12, noise: 0.18, wave: 'sawtooth', q: 1.2 },
    rifled_heavy: { f0: 145, f1: 38, dur: 0.22, noise: 0.24, wave: 'sawtooth', q: 0.8 },
    twin_linked: { f0: 240, f1: 70, dur: 0.11, noise: 0.16, wave: 'square', q: 1.4 },
    gatling: { f0: 310, f1: 95, dur: 0.075, noise: 0.12, wave: 'square', q: 2.0 },
    coilgun: { f0: 980, f1: 110, dur: 0.24, noise: 0.12, wave: 'triangle', q: 3.5 },
    laser_diode: { f0: 1420, f1: 420, dur: 0.11, noise: 0.03, wave: 'sine', q: 4.0 },
    cryo_nozzle: { f0: 640, f1: 280, dur: 0.14, noise: 0.14, wave: 'sine', q: 2.4 },
    sonic_horn: { f0: 190, f1: 165, dur: 0.28, noise: 0.05, wave: 'sine', q: 5.0 },
    chemical_sprayer: { f0: 420, f1: 180, dur: 0.15, noise: 0.18, wave: 'triangle', q: 1.6 },
    plasma_arc: { f0: 760, f1: 90, dur: 0.26, noise: 0.2, wave: 'sawtooth', q: 2.2 }
  };
  const p = profiles[barrel] || profiles.smoothbore;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = p.wave;
  osc.frequency.setValueAtTime(p.f0, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(24, p.f1), t + p.dur);
  gain.gain.setValueAtTime(0.18, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + p.dur);
  osc.connect(gain);
  gain.connect(compressor);
  osc.start(t);
  osc.stop(t + p.dur + 0.02);

  if (p.noise > 0.02) {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, p.dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(p.f0 * 4, t);
    filter.Q.value = p.q;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(p.noise, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + p.dur);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(compressor);
    src.start(t);
    src.stop(t + p.dur + 0.01);
  }
}

function playCasing(ctx) {
  const t = ctx.currentTime;
  const base = 2900 + Math.random() * 1100;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(base, t);
  osc.frequency.exponentialRampToValueAtTime(base * 0.86, t + 0.07);
  filter.type = 'bandpass';
  filter.frequency.value = base;
  filter.Q.value = 12;
  gain.gain.setValueAtTime(0.05, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(compressor);
  osc.start(t);
  osc.stop(t + 0.08);
}

function playConveyorHum(ctx) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(62, t);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.025, t + 0.12);
  gain.gain.linearRampToValueAtTime(0.001, t + 0.85);
  osc.connect(gain);
  gain.connect(compressor);
  osc.start(t);
  osc.stop(t + 0.88);
}

function playBreakerTrip(ctx) {
  const t = ctx.currentTime;
  // Mechanical clack
  const snap = ctx.createBufferSource();
  snap.buffer = createNoiseBuffer(ctx, 0.05);
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = 1600;
  hp.Q.value = 2;
  const sg = ctx.createGain();
  sg.gain.setValueAtTime(0.28, t);
  sg.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  snap.connect(hp);
  hp.connect(sg);
  sg.connect(compressor);
  snap.start(t);
  snap.stop(t + 0.055);

  // Power-down 60Hz hum drop
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(120, t);
  osc.frequency.exponentialRampToValueAtTime(28, t + 0.42);
  gain.gain.setValueAtTime(0.14, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
  osc.connect(gain);
  gain.connect(compressor);
  osc.start(t);
  osc.stop(t + 0.46);
}

function playAlarmSiren(ctx, mode = 'wave') {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = mode === 'meltdown' ? 'sawtooth' : 'square';
  const fLow = mode === 'meltdown' ? 420 : mode === 'strike' ? 320 : 280;
  const fHigh = mode === 'meltdown' ? 880 : mode === 'strike' ? 510 : 540;
  osc.frequency.setValueAtTime(fLow, t);
  osc.frequency.linearRampToValueAtTime(fHigh, t + 0.25);
  osc.frequency.linearRampToValueAtTime(fLow, t + 0.5);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = mode === 'meltdown' ? 2200 : 1200;
  gain.gain.setValueAtTime(0.1, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(compressor);
  osc.start(t);
  osc.stop(t + 0.58);
}

function playStampThud(ctx) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(130, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
  gain.gain.setValueAtTime(0.28, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  osc.connect(gain);
  gain.connect(compressor);
  osc.start(t);
  osc.stop(t + 0.11);

  const paper = ctx.createBufferSource();
  paper.buffer = createNoiseBuffer(ctx, 0.045);
  const bp = ctx.createBiquadFilter();
  bp.type = 'highpass';
  bp.frequency.value = 1800;
  const pg = ctx.createGain();
  pg.gain.setValueAtTime(0.09, t);
  pg.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
  paper.connect(bp);
  bp.connect(pg);
  pg.connect(compressor);
  paper.start(t);
  paper.stop(t + 0.05);
}

function playCoffeePour(ctx) {
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, 0.34);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(520, t);
  bp.frequency.exponentialRampToValueAtTime(1250, t + 0.32);
  bp.Q.value = 3.2;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.01, t);
  gain.gain.linearRampToValueAtTime(0.11, t + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
  src.connect(bp);
  bp.connect(gain);
  gain.connect(compressor);
  src.start(t);
  src.stop(t + 0.36);
}

function playGeigerTick(ctx) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(1900 + Math.random() * 900, t);
  gain.gain.setValueAtTime(0.09, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.014);
  osc.connect(gain);
  gain.connect(compressor);
  osc.start(t);
  osc.stop(t + 0.018);
}

function playExplosion(ctx) {
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, 0.45);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(580, t);
  lp.frequency.exponentialRampToValueAtTime(75, t + 0.42);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.32, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  src.connect(lp);
  lp.connect(g);
  g.connect(compressor);
  src.start(t);
  src.stop(t + 0.46);
}

function playUiClick(ctx) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(640, t);
  gain.gain.setValueAtTime(0.045, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
  osc.connect(gain);
  gain.connect(compressor);
  osc.start(t);
  osc.stop(t + 0.035);
}

export function playSfx(type, params = {}) {
  const durMap = {
    gunfire: 0.24,
    casing: 0.08,
    conveyorHum: 0.88,
    breakerTrip: 0.46,
    alarmSiren: 0.58,
    stampThud: 0.12,
    coffeePour: 0.36,
    geigerTick: 0.02,
    explosion: 0.46,
    uiClick: 0.04
  };
  if (!acquireVoice(type, durMap[type] || 0.2)) return false;
  const ctx = audioCtx;
  switch (type) {
    case 'gunfire': playGunfire(ctx, params.barrel); break;
    case 'casing': playCasing(ctx); break;
    case 'conveyorHum': playConveyorHum(ctx); break;
    case 'breakerTrip': playBreakerTrip(ctx); break;
    case 'alarmSiren': playAlarmSiren(ctx, params.mode); break;
    case 'stampThud': playStampThud(ctx); break;
    case 'coffeePour': playCoffeePour(ctx); break;
    case 'geigerTick': playGeigerTick(ctx); break;
    case 'explosion': playExplosion(ctx); break;
    case 'uiClick': playUiClick(ctx); break;
    default: return false;
  }
  return true;
}

export function processAudioEvents(state, lastEventId) {
  if (!Array.isArray(state.events) || state.events.length === 0) return lastEventId;
  let maxId = lastEventId;
  for (const ev of state.events) {
    if (ev.id <= lastEventId) continue;
    if (ev.id > maxId) maxId = ev.id;
    switch (ev.type) {
      case 'breaker_tripped':
      case 'bios_reboot':
        if (isUnlocked(state, 'breakers')) playSfx('breakerTrip');
        break;
      case 'permit_stamped':
      case 'permit_submitted':
      case 'tech_unlocked':
        if (isUnlocked(state, 'bureaucracyPermits')) playSfx('stampThud');
        break;
      case 'espresso_refilled':
      case 'coffee_spill':
        if (isUnlocked(state, 'humanError')) playSfx('coffeePour');
        break;
      case 'union_strike_started':
        if (isUnlocked(state, 'unionsStrikes')) playSfx('alarmSiren', { mode: 'strike' });
        break;
      case 'wave_started':
        playSfx('alarmSiren', { mode: 'wave' });
        break;
      case 'reactor_overheat':
      case 'reactor_meltdown':
      case 'reactor_scram':
        if (isUnlocked(state, 'nuclearReactor')) playSfx('alarmSiren', { mode: 'meltdown' });
        break;
      case 'wrong_ammo_misfire':
        if (isUnlocked(state, 'wrongAmmoJam')) playSfx('explosion');
        break;
      case 'tower_collapsed':
        if (isUnlocked(state, 'loadChecks')) playSfx('explosion');
        break;
      case 'chem_gas_spark':
        if (isUnlocked(state, 'chemistryReactions')) playSfx('explosion');
        break;
      default:
        break;
    }
  }
  return maxId;
}

export function stepAudio(state, realDt) {
  if (muted || state.meta.paused) return;

  // Detect real tower shots fired for caliber-shifted gunfire & brass clinks
  for (const tw of state.towers || []) {
    const prev = lastTowerShots.get(tw.id);
    if (prev !== undefined && tw.shotsFired > prev) {
      playSfx('gunfire', { barrel: tw.loadout?.barrel || 'smoothbore' });
      playSfx('casing');
    }
    lastTowerShots.set(tw.id, tw.shotsFired);
  }
  if (lastTowerShots.size > (state.towers?.length || 0) + 20) {
    const alive = new Set((state.towers || []).map((t) => t.id));
    for (const key of lastTowerShots.keys()) {
      if (!alive.has(key)) lastTowerShots.delete(key);
    }
  }

  // Subtle conveyor hum while belts are active
  conveyorAccum += realDt;
  if (conveyorAccum >= 1.4) {
    conveyorAccum = 0;
    const hasBelts = (state.logistics?.beltItems?.length || 0) > 0;
    if (hasBelts) playSfx('conveyorHum');
  }

  // Geiger counter ticks scaled by reactor core temp (Tier 5 nuclearReactor only)
  const reactor = state.power?.reactor;
  if (isUnlocked(state, 'nuclearReactor') && reactor?.built && reactor.coreTempC > 350) {
    const severity = Math.min(1, (reactor.coreTempC - 350) / 700);
    const interval = 0.65 - severity * 0.56;
    geigerAccum += realDt;
    if (geigerAccum >= Math.max(0.06, interval)) {
      geigerAccum = 0;
      playSfx('geigerTick');
    }
    if (reactor.coreTempC >= 950) {
      alarmAccum += realDt;
      if (alarmAccum >= 1.2) {
        alarmAccum = 0;
        playSfx('alarmSiren', { mode: 'meltdown' });
      }
    }
  }
}
