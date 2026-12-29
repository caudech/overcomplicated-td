// src/render/renderer.js — Phase 7 2.5D isometric Canvas renderer with pre-baked textures,
// incremental terrain cache, half-res lightmap, diegetic FX, pooled particles, and 12 crisp heatmap overlays.
// Strictly zero ctx.shadowBlur anywhere in the render path.
import {
  ADAPTATION_GEAR,
  ELEVATION_PX,
  GRID_SIZE,
  ISO_TILE_H,
  ISO_TILE_W,
  OVERLAYS,
  WEATHER_TYPES,
  Z_LAYER_GAP_PX
} from '../config/data.js';
import { getTile, tileIndex } from '../sim/world.js';
import { OVERLAY_GATES, isUnlocked } from '../sim/unlocks.js';
import { t, td } from '../i18n/index.js';
import {
  MUTED_SURFACES,
  getSprites,
  invalidateTerrainCache,
  syncTerrainCache
} from './sprites.js';

const GFX_STORAGE_KEY = 'overcomplicated_td_gfx_v1';

const QUALITY_PRESETS = {
  low: {
    lightmap: false,
    decals: false,
    maxDecals: 0,
    cloudShadows: false,
    additiveGlows: false,
    mirage: false,
    particleCap: 40,
    weatherParticles: 30
  },
  balanced: {
    lightmap: true,
    decals: true,
    maxDecals: 50,
    cloudShadows: true,
    additiveGlows: true,
    mirage: false,
    particleCap: 140,
    weatherParticles: 65
  },
  high: {
    lightmap: true,
    decals: true,
    maxDecals: 80,
    cloudShadows: true,
    additiveGlows: true,
    mirage: true,
    particleCap: 260,
    weatherParticles: 105
  }
};

const DIR_OFFSETS = [
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: -1 }
];

const PHASE_COLORS = {
  A: '#ef4444',
  B: '#facc15',
  C: '#22d3ee'
};

const ITEM_COLORS = {
  iron_ore: '#cbd5e1',
  copper_ore: '#f59e0b',
  iron_ingot: '#e2e8f0',
  copper_ingot: '#fb923c',
  diesel_fuel: '#84cc16',
  coal: '#475569',
  fmj: '#facc15',
  ap: '#94a3b8',
  hollow_point: '#fbbf24',
  incendiary: '#f97316',
  cryo: '#38bdf8',
  emp: '#60a5fa',
  acid: '#a3e635',
  silver: '#f8fafc',
  sonic: '#c084fc',
  antimatter: '#f43f5e',
  shrapnel: '#d6d3d1',
  flak: '#fb7185'
};

const SHAKE_EVENT_TYPES = new Set([
  'chem_gas_spark',
  'chem_cryo_fire',
  'wrong_ammo_misfire',
  'tower_collapsed',
  'reactor_meltdown'
]);

// Separate visual preferences persisted independently of game saves.
let gfxSettings = loadGfxSettings();

function loadGfxSettings() {
  const defaults = { quality: 'balanced', cameraShake: true, scanlines: false };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(GFX_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      quality: QUALITY_PRESETS[parsed.quality] ? parsed.quality : 'balanced',
      cameraShake: parsed.cameraShake !== false,
      scanlines: Boolean(parsed.scanlines)
    };
  } catch {
    return defaults;
  }
}

export function getGraphicsSettings() {
  return { ...gfxSettings };
}

export function setGraphicsSettings(partial) {
  if (!partial || typeof partial !== 'object') return getGraphicsSettings();
  if (partial.quality && QUALITY_PRESETS[partial.quality]) gfxSettings.quality = partial.quality;
  if (typeof partial.cameraShake === 'boolean') gfxSettings.cameraShake = partial.cameraShake;
  if (typeof partial.scanlines === 'boolean') gfxSettings.scanlines = partial.scanlines;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GFX_STORAGE_KEY, JSON.stringify(gfxSettings));
    }
  } catch {
    // Ignore storage quota errors in restricted sandboxes.
  }
  return getGraphicsSettings();
}

// Rolling frame-draw performance stats for telemetry & QA.
const perfStats = {
  avgDrawMs: 2.0,
  lastDrawMs: 2.0,
  fps: 60,
  lastFrameAt: 0
};

export function getRenderPerfStats() {
  return {
    avgDrawMs: Number(perfStats.avgDrawMs.toFixed(2)),
    lastDrawMs: Number(perfStats.lastDrawMs.toFixed(2)),
    fps: Math.round(perfStats.fps)
  };
}

// Module-scoped visual-only FX trackers (never mutated into simulation state).
const MAX_POOL = 260;
const particlePool = Array.from({ length: MAX_POOL }, () => ({
  active: false,
  kind: 'smoke',
  x: 0,
  y: 0,
  zHeight: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  life: 0,
  maxLife: 1,
  size: 2,
  color: '#cbd5e1'
}));
let particleCursor = 0;

const MAX_DECALS = 80;
const decals = [];
let seenEffectIds = new Set();
let towerFxMap = new Map();
let lastFxEventId = 0;
let shakeIntensity = 0;
let shakeOffsetX = 0;
let shakeOffsetY = 0;
let lastAnimTime = 0;
let lightCanvas = null;
let lightCtx = null;
let lastWorldKey = '';

export function resetVisualFx() {
  for (let i = 0; i < MAX_POOL; i++) particlePool[i].active = false;
  particleCursor = 0;
  decals.length = 0;
  seenEffectIds.clear();
  towerFxMap.clear();
  lastFxEventId = 0;
  shakeIntensity = 0;
  shakeOffsetX = 0;
  shakeOffsetY = 0;
  invalidateTerrainCache();
}

function spawnParticle(kind, x, y, zHeight, vx, vy, vz, maxLife, size, color, cap) {
  const limit = Math.min(MAX_POOL, cap);
  if (limit <= 0) return;
  const p = particlePool[particleCursor % limit];
  particleCursor = (particleCursor + 1) % limit;
  p.active = true;
  p.kind = kind;
  p.x = x;
  p.y = y;
  p.zHeight = zHeight;
  p.vx = vx;
  p.vy = vy;
  p.vz = vz;
  p.life = maxLife;
  p.maxLife = maxLife;
  p.size = size;
  p.color = color;
}

function pushDecal(kind, x, y, radius, angle) {
  const cap = QUALITY_PRESETS[gfxSettings.quality].maxDecals;
  if (cap <= 0) return;
  decals.push({ kind, x, y, radius, angle });
  while (decals.length > cap) decals.shift();
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(hexA, hexB, t) {
  const ct = clamp(t, 0, 1);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return `rgb(${Math.round(lerp(ar, br, ct))},${Math.round(lerp(ag, bg, ct))},${Math.round(lerp(ab, bb, ct))})`;
}

function multiStopColor(stops, t) {
  if (!stops || stops.length === 0) return 'rgba(255,255,255,0.2)';
  if (stops.length === 1) return stops[0];
  const ct = clamp(t, 0, 1);
  const scaled = ct * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(scaled));
  return lerpColor(stops[i], stops[i + 1], scaled - i);
}

// Compute screen center of the top face of tile (x, y, z)
export function worldToScreen(x, y, z, elevation, camera, width, height, xray = false) {
  const halfW = ISO_TILE_W * 0.5;
  const halfH = ISO_TILE_H * 0.5;
  const centerBias = (GRID_SIZE - 1) * 0.5;
  const rx = x - centerBias;
  const ry = y - centerBias;

  const isoX = (rx - ry) * halfW;
  const isoY = (rx + ry) * halfH;
  const layerLift = xray ? z * Z_LAYER_GAP_PX : z * 18;
  const elevLift = (z === 0 ? elevation : 0) * ELEVATION_PX;

  const sx = width * 0.5 + (isoX - camera.x) * camera.zoom;
  const sy = height * 0.5 + (isoY - layerLift - elevLift - camera.y) * camera.zoom;
  return { sx, sy };
}

function pointInDiamond(px, py, cx, cy, hw, hh) {
  return Math.abs(px - cx) / hw + Math.abs(py - cy) / hh <= 1.0;
}

// Accurate elevation-aware tile picking front-to-back
export function screenToWorld(sx, sy, activeZ, world, camera, width, height) {
  const xray = activeZ === 'xray';
  const zToPick = xray ? 0 : activeZ;
  const hw = ISO_TILE_W * 0.5 * camera.zoom;
  const hh = ISO_TILE_H * 0.5 * camera.zoom;

  const layer = world.layers[zToPick + 1];
  if (!layer) return null;

  for (let sum = (GRID_SIZE - 1) * 2; sum >= 0; sum--) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const y = sum - x;
      if (y < 0 || y >= GRID_SIZE) continue;
      const tile = layer[tileIndex(x, y)];
      if (zToPick === 1 && tile.surface === 'air') continue;
      const p = worldToScreen(x, y, zToPick, tile.elevation, camera, width, height, xray);
      if (pointInDiamond(sx, sy, p.sx, p.sy, hw, hh)) {
        return { x, y, z: zToPick };
      }
    }
  }
  return null;
}

function traceDiamond(ctx, cx, cy, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
}

function drawPrism(ctx, cx, cy, hw, hh, depthPx, topColor, leftColor, rightColor, strokeColor = null, rimHighlight = false) {
  traceDiamond(ctx, cx, cy, hw, hh);
  ctx.fillStyle = topColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  if (rimHighlight) {
    ctx.strokeStyle = 'rgba(226,232,240,0.22)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - hw + 0.5, cy);
    ctx.lineTo(cx, cy - hh + 0.5);
    ctx.lineTo(cx + hw - 0.5, cy);
    ctx.stroke();
  }
  if (depthPx > 0.5) {
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh + depthPx);
    ctx.lineTo(cx - hw, cy + depthPx);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh + depthPx);
    ctx.lineTo(cx + hw, cy + depthPx);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
  }
}

function drawMiniBox(ctx, cx, cy, w, d, h, topCol, leftCol, rightCol) {
  drawPrism(ctx, cx, cy - h, w * 0.5, d * 0.5, h, topCol, leftCol, rightCol, 'rgba(10,15,24,0.52)', true);
}

function drawGlow(ctx, sprites, colorKey, x, y, radius, alpha) {
  if (!sprites || !sprites.glows[colorKey] || alpha <= 0.01 || radius <= 1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(sprites.glows[colorKey], x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawShadowEllipse(ctx, sprites, x, y, rx, ry, alpha = 0.72) {
  if (sprites?.contactShadow) {
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.drawImage(sprites.contactShadow, x - rx, y - ry, rx * 2, ry * 2);
    ctx.restore();
    return;
  }
  ctx.fillStyle = `rgba(2,6,14,${alpha * 0.6})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
}

function updateFxAndParticles(state, dt, animTime, preset) {
  // Micro camera shake triggers from real heavy explosion events
  if (Array.isArray(state.events)) {
    for (let i = state.events.length - 1; i >= 0; i--) {
      const ev = state.events[i];
      if (!ev || ev.id <= lastFxEventId) break;
      if (SHAKE_EVENT_TYPES.has(ev.type) && gfxSettings.cameraShake) {
        shakeIntensity = Math.min(5.5, shakeIntensity + (ev.type === 'reactor_meltdown' ? 5.5 : 3.2));
      }
    }
    if (state.events.length > 0) {
      lastFxEventId = Math.max(lastFxEventId, state.events[state.events.length - 1].id || 0);
    }
  }
  if (shakeIntensity > 0.05 && gfxSettings.cameraShake) {
    shakeIntensity *= Math.exp(-dt * 8.5);
    shakeOffsetX = Math.sin(animTime * 68) * shakeIntensity;
    shakeOffsetY = Math.cos(animTime * 59) * shakeIntensity * 0.75;
  } else {
    shakeIntensity = 0;
    shakeOffsetX = 0;
    shakeOffsetY = 0;
  }

  // Track tower shot deltas for smooth barrel recoil, muzzle flash, casings & overheat sparks
  const wearUnlocked = isUnlocked(state, 'towerHeatWear');
  if (Array.isArray(state.towers)) {
    if (towerFxMap.size > state.towers.length + 12) {
      const alive = new Set(state.towers.map((t) => t.structureId));
      for (const key of towerFxMap.keys()) {
        if (!alive.has(key)) towerFxMap.delete(key);
      }
    }
    for (const tw of state.towers) {
      let fx = towerFxMap.get(tw.structureId);
      if (!fx) {
        fx = { lastShots: tw.shotsFired || 0, recoil: 0, flash: 0, sparkTimer: 0 };
        towerFxMap.set(tw.structureId, fx);
      }
      if ((tw.shotsFired || 0) > fx.lastShots) {
        fx.lastShots = tw.shotsFired;
        fx.recoil = 6.0;
        fx.flash = 0.095;
        const ang = tw.angleRad || 0;
        const mx = tw.x + Math.cos(ang) * 0.45;
        const my = tw.y + Math.sin(ang) * 0.45;
        // Eject brass shell casing arc particle
        const ejAng = ang + Math.PI * 0.52;
        spawnParticle(
          'casing',
          tw.x,
          tw.y,
          1.15,
          Math.cos(ejAng) * 2.1,
          Math.sin(ejAng) * 2.1,
          2.6,
          0.55,
          2.2,
          '#facc15',
          preset.particleCap
        );
        // Muzzle smoke puff
        spawnParticle(
          'smoke',
          mx,
          my,
          1.2,
          Math.cos(ang) * 0.9,
          Math.sin(ang) * 0.9,
          0.7,
          0.5,
          5.2,
          '#cbd5e1',
          preset.particleCap
        );
      }
      fx.recoil = Math.max(0, fx.recoil - dt * 28);
      fx.flash = Math.max(0, fx.flash - dt);

      // Low-durability steam/sparks (Phase 6 gated)
      if (wearUnlocked && tw.durability < 45 && preset.particleCap > 0) {
        fx.sparkTimer -= dt;
        if (fx.sparkTimer <= 0) {
          fx.sparkTimer = 0.16 + ((tw.x * 7 + tw.y * 3) % 5) * 0.04;
          const isSpark = ((Math.floor(animTime * 20) + tw.x) % 3) === 0;
          spawnParticle(
            isSpark ? 'spark' : 'steam',
            tw.x + (Math.sin(animTime * 19 + tw.x) * 0.18),
            tw.y + (Math.cos(animTime * 17 + tw.y) * 0.18),
            1.1,
            Math.sin(animTime * 31) * (isSpark ? 1.4 : 0.35),
            Math.cos(animTime * 27) * (isSpark ? 1.4 : 0.35),
            isSpark ? 1.8 : 1.1,
            isSpark ? 0.28 : 0.72,
            isSpark ? 1.8 : 4.6,
            isSpark ? '#fb923c' : '#cbd5e1',
            preset.particleCap
          );
        }
      }
    }
  }

  // Record persistent scorch decals from new chemistry blast effects
  if (preset.decals && Array.isArray(state.chemistry?.activeEffects)) {
    for (const ef of state.chemistry.activeEffects) {
      if (seenEffectIds.has(ef.id)) continue;
      seenEffectIds.add(ef.id);
      if (ef.type === 'fuel_air_blast' || ef.type === 'fuel_air' || ef.type === 'thermal_shock' || ef.type === 'blaze' || ef.type === 'misfire') {
        pushDecal('scorch', ef.x, ef.y, Math.max(0.45, (ef.radius || 0.9) * 0.72), (ef.x * 1.7 + ef.y) % Math.PI);
      }
    }
    if (seenEffectIds.size > 240) {
      const keep = new Set(state.chemistry.activeEffects.map((e) => e.id));
      seenEffectIds = keep;
    }
  }

  // Stamp faint tread skid decals when heavy ground units traverse ice
  if (preset.decals && Array.isArray(state.enemies?.active)) {
    for (const en of state.enemies.active) {
      if (en.dead || en.z !== 0 || en.type !== 'heavy_tank') continue;
      const gx = clamp(Math.round(en.x), 0, GRID_SIZE - 1);
      const gy = clamp(Math.round(en.y), 0, GRID_SIZE - 1);
      const t = getTile(state.world, gx, gy, 0);
      if (t && (t.surface === 'ice' || t.ice > 0.35) && Math.floor(animTime * 4) !== Math.floor((animTime - dt) * 4)) {
        pushDecal('skid', en.x, en.y, 0.32, (en.x + en.y) * 0.5);
      }
    }
  }

  // Advance pooled particles (zero GC allocations)
  for (let i = 0; i < MAX_POOL; i++) {
    const p = particlePool[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.zHeight += p.vz * dt;
    if (p.kind === 'casing' || p.kind === 'spark') {
      p.vz -= 9.5 * dt;
      if (p.zHeight < 0) {
        p.zHeight = 0;
        p.vz *= -0.35;
        p.vx *= 0.55;
        p.vy *= 0.55;
      }
    } else {
      p.size += dt * 3.8;
    }
  }
}

function getOverlayColor(overlayId, tile, state) {
  const { world, power } = state;
  switch (overlayId) {
    case 'power': {
      const sid = tile.y < 8 ? 'A' : tile.y < 16 ? 'B' : 'C';
      const sec = power?.sectors?.[sid];
      if (isUnlocked(state, 'breakers') && sec?.breakerTripped && tile.z === 0) {
        return { fill: '#b91c1c', alpha: 0.5 };
      }
      if (tile.powerPhase && tile.voltage > 0.05) {
        return { fill: PHASE_COLORS[tile.powerPhase] || '#facc15', alpha: 0.32 + tile.voltage * 0.5 };
      }
      if (tile.hasPowerLine) return { fill: '#facc15', alpha: 0.5 };
      return null;
    }
    case 'thermal': {
      const t = tile.tempC / 85;
      return { fill: multiStopColor(['#1d4ed8', '#22d3ee', '#facc15', '#ef4444'], t), alpha: 0.58 };
    }
    case 'acoustic': {
      const t = (tile.noiseDb - 30) / 70;
      if (t <= 0.05) return { fill: '#1e3a5f', alpha: 0.24 };
      return { fill: multiStopColor(['#1e3a5f', '#22c55e', '#facc15', '#ef4444'], t), alpha: 0.3 + clamp(t, 0, 1) * 0.45 };
    }
    case 'moisture': {
      const t = clamp(tile.moisture, 0, 1);
      return { fill: multiStopColor(['#78350f', '#0d9488', '#38bdf8', '#1d4ed8'], t), alpha: 0.28 + t * 0.5 };
    }
    case 'network': {
      if (tile.latencyMs >= 900) return { fill: '#991b1b', alpha: 0.54 };
      const t = clamp(tile.latencyMs / 95, 0, 1);
      return { fill: multiStopColor(['#22c55e', '#facc15', '#f97316', '#991b1b'], t), alpha: 0.5 };
    }
    case 'pollution': {
      const p = clamp(tile.pollution, 0, 1);
      if (p < 0.03) return null;
      return { fill: multiStopColor(['#334155', '#a3e635', '#eab308', '#dc2626'], p), alpha: 0.32 + p * 0.52 };
    }
    case 'load': {
      const ratio = tile.maxLoadTons > 0 ? clamp(tile.loadTons / tile.maxLoadTons, 0, 1.3) : 0;
      if (ratio <= 0.01) return null;
      return { fill: multiStopColor(['#22c55e', '#facc15', '#f97316', '#ef4444'], Math.min(1, ratio)), alpha: 0.62 };
    }
    case 'los': {
      const v = clamp(tile.losVisibility, 0, 1);
      return { fill: multiStopColor(['#020617', '#334155', '#94a3b8', '#e2e8f0'], v), alpha: 0.58 };
    }
    case 'debris': {
      const count = tile.casings + tile.corpses * 4 + tile.debris * 2 + Math.round((tile.coolantPuddle || 0) * 6);
      if (count <= 0) return null;
      const t = clamp(count / 8, 0, 1);
      return { fill: multiStopColor(['#f59e0b', '#dc2626'], t), alpha: 0.42 + t * 0.46 };
    }
    case 'flow': {
      const d = world.flowField.dist[tileIndex(tile.x, tile.y)];
      if (d >= 999999) return { fill: '#450a0a', alpha: 0.44 };
      const t = clamp(d / 48, 0, 1);
      return { fill: multiStopColor(['#22d3ee', '#3b82f6', '#7c3aed', '#1e1b4b'], t), alpha: 0.52 };
    }
    case 'adaptation': {
      const shares = world.adaptationProfile?.damageShares || {};
      const maxShare = Math.max(0, ...Object.values(shares));
      const hash = ((tile.x * 7 + tile.y * 13) % 10) / 10;
      const v = clamp(maxShare * 1.4 + (hash - 0.5) * 0.15, 0, 1);
      return { fill: multiStopColor(['#10b981', '#facc15', '#f43f5e'], v), alpha: 0.38 };
    }
    default:
      return null;
  }
}

function drawLiveTileDetail(ctx, sprites, tile, cx, cy, hw, hh, zoom, animTime, preset) {
  if (tile.z === 0) {
    if (tile.surface === 'water') {
      const wave = Math.sin(animTime * 2.2 + tile.x * 0.9 + tile.y * 0.7) * 2.6 * zoom;
      ctx.strokeStyle = 'rgba(186,230,253,0.44)';
      ctx.lineWidth = Math.max(0.8, 1.15 * zoom);
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.38 + wave, cy - hh * 0.1);
      ctx.lineTo(cx + hw * 0.28 + wave, cy - hh * 0.1);
      ctx.stroke();
    }

    // Physical brass shell casings with subtle specular glint
    if (tile.casings > 0) {
      const count = Math.min(8, tile.casings);
      for (let i = 0; i < count; i++) {
        const ang = i * 1.9 + tile.x;
        const rx = cx + Math.cos(ang) * hw * 0.38;
        const ry = cy + Math.sin(ang) * hh * 0.38;
        ctx.fillStyle = (i + Math.floor(animTime * 4)) % 5 === 0 ? '#fef08a' : '#eab308';
        ctx.fillRect(rx - 1.5 * zoom, ry - 0.8 * zoom, 3.2 * zoom, 1.6 * zoom);
      }
    }

    // Debris rocks
    if (tile.debris > 0) {
      ctx.fillStyle = '#78716c';
      for (let i = 0; i < Math.min(5, tile.debris); i++) {
        const rx = cx + (i % 2 === 0 ? 1 : -1) * (i + 1) * 3.1 * zoom;
        const ry = cy + (i - 2) * 1.8 * zoom;
        ctx.beginPath();
        ctx.arc(rx, ry, 2.1 * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Corpse / scrap piles with contact shadow and lime miasma plume
    if (tile.corpses > 0) {
      drawShadowEllipse(ctx, sprites, cx + 3 * zoom, cy + 3 * zoom, 9 * zoom, 4.5 * zoom, 0.65);
      ctx.fillStyle = '#5c4d3c';
      ctx.beginPath();
      ctx.ellipse(cx + 3 * zoom, cy + 2 * zoom, 6.5 * zoom, 3.6 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, 'lime', cx + 3 * zoom, cy - 1 * zoom, 12 * zoom, 0.24);
      } else {
        ctx.fillStyle = 'rgba(132,204,22,0.28)';
        ctx.beginPath();
        ctx.ellipse(cx + 3 * zoom, cy - 1 * zoom, 10 * zoom, 5.5 * zoom, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dynamic gases & fires
    if (tile.gas > 0.06 || tile.flammableGas > 0.06) {
      ctx.fillStyle = tile.flammableGas > tile.gas ? 'rgba(251,146,60,0.34)' : 'rgba(132,204,22,0.32)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6 * zoom, hw * 0.65, hh * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (tile.fire > 0.06) {
      const flicker = 0.72 + Math.sin(animTime * 16 + tile.x * 2 + tile.y) * 0.28;
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, 'orange', cx, cy - 5 * zoom, (16 + tile.fire * 10) * zoom, 0.45 * flicker);
      }
      ctx.fillStyle = `rgba(249,115,22,${clamp(tile.fire * flicker, 0.4, 0.96)})`;
      ctx.beginPath();
      ctx.moveTo(cx - 6 * zoom, cy + 2 * zoom);
      ctx.lineTo(cx, cy - (12 + tile.fire * 10 * flicker) * zoom);
      ctx.lineTo(cx + 6 * zoom, cy + 2 * zoom);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(254,240,138,0.85)';
      ctx.beginPath();
      ctx.moveTo(cx - 3 * zoom, cy + 1 * zoom);
      ctx.lineTo(cx, cy - (6 + tile.fire * 6 * flicker) * zoom);
      ctx.lineTo(cx + 3 * zoom, cy + 1 * zoom);
      ctx.closePath();
      ctx.fill();
    }
  } else if (tile.z === -1) {
    if (tile.surface === 'water_main') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(1.5, 3 * zoom);
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.45, cy - hh * 0.45);
      ctx.lineTo(cx + hw * 0.45, cy + hh * 0.45);
      ctx.stroke();
    } else if (tile.surface === 'conduit_trench') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = Math.max(1, 1.8 * zoom);
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.35, cy);
      ctx.lineTo(cx + hw * 0.35, cy);
      ctx.stroke();
    } else if (tile.surface === 'geothermal_vent') {
      const pulse = 0.5 + Math.sin(animTime * 4 + tile.x) * 0.35;
      ctx.fillStyle = `rgba(249,115,22,${pulse})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, hw * 0.42, hh * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, 'orange', cx, cy, hw * 0.9, 0.25 * pulse);
      }
    }
    if (tile.coolantPuddle > 0.02) {
      ctx.fillStyle = `rgba(56,189,248,${clamp(0.3 + tile.coolantPuddle * 0.5, 0.25, 0.85)})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, hw * 0.48, hh * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tile.z === 1 && tile.surface !== 'air') {
    ctx.strokeStyle = 'rgba(226,232,240,0.45)';
    ctx.lineWidth = Math.max(0.75, 1.1 * zoom);
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.5, cy);
    ctx.lineTo(cx + hw * 0.5, cy);
    ctx.moveTo(cx, cy - hh * 0.5);
    ctx.lineTo(cx, cy + hh * 0.5);
    ctx.stroke();
  }
}

function drawStatusBeacon(ctx, sprites, cx, cy, zoom, animTime, colorKey, hex, preset) {
  const pulse = 0.45 + Math.sin(animTime * 7) * 0.55;
  ctx.fillStyle = hex;
  ctx.beginPath();
  ctx.arc(cx, cy, 3 * zoom, 0, Math.PI * 2);
  ctx.fill();
  if (preset.additiveGlows) {
    drawGlow(ctx, sprites, colorKey, cx, cy, 10 * zoom, 0.55 * pulse);
  }
}

function drawStructure(ctx, sprites, state, s, tower, cx, cy, zoom, animTime, activeOverlay, preset) {
  const z = zoom;
  drawShadowEllipse(ctx, sprites, cx + 4 * z, cy + 2 * z, 21 * z, 10.5 * z, 0.72);

  switch (s.type) {
    case 'hq_bunker': {
      drawMiniBox(ctx, cx, cy, 42 * z, 21 * z, 24 * z, '#64748b', '#475569', '#2b3544');
      drawMiniBox(ctx, cx, cy - 22 * z, 22 * z, 11 * z, 10 * z, '#38bdf8', '#0284c7', '#035782');
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 32 * z);
      ctx.lineTo(cx, cy - 46 * z);
      ctx.stroke();
      const pulse = 0.45 + Math.sin(animTime * 4) * 0.4;
      ctx.fillStyle = `rgba(74,222,128,${pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 46 * z, 3 * z, 0, Math.PI * 2);
      ctx.fill();
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, 'cyan', cx, cy - 46 * z, 10 * z, 0.35 * pulse);
      }
      break;
    }
    case 'extractor': {
      drawMiniBox(ctx, cx, cy, 32 * z, 16 * z, 14 * z, '#d97706', '#a14a08', '#6b3107');
      const bob = s.active ? Math.abs(Math.sin(animTime * 5)) * 5 * z : 0;
      drawMiniBox(ctx, cx, cy - 12 * z - bob, 14 * z, 7 * z, 14 * z, '#cbd5e1', '#8b9ab0', '#475569');
      break;
    }
    case 'smelter': {
      drawMiniBox(ctx, cx, cy, 34 * z, 17 * z, 18 * z, '#9a3412', '#70260d', '#3e1406');
      const glow = 0.65 + Math.sin(animTime * 6) * 0.25;
      ctx.fillStyle = `rgba(251,146,60,${glow})`;
      ctx.fillRect(cx - 6 * z, cy - 10 * z, 12 * z, 7 * z);
      if (preset.additiveGlows && s.active) {
        drawGlow(ctx, sprites, 'orange', cx, cy - 7 * z, 14 * z, 0.38 * glow);
      }
      drawMiniBox(ctx, cx + 6 * z, cy - 18 * z, 9 * z, 4.5 * z, 14 * z, '#475569', '#334155', '#1e293b');
      break;
    }
    case 'ammo_press': {
      drawMiniBox(ctx, cx, cy, 32 * z, 16 * z, 13 * z, '#65a30d', '#47720c', '#2e4a0c');
      const piston = s.active ? Math.sin(animTime * 6.5) * 3 * z : 0;
      drawMiniBox(ctx, cx, cy - 12 * z + piston, 16 * z, 8 * z, 8 * z, '#e2e8f0', '#94a3b8', '#526072');
      break;
    }
    case 'conveyor': {
      drawMiniBox(ctx, cx, cy, 34 * z, 17 * z, 4.8 * z, '#2c3645', '#1c2430', '#11161f');
      // Hazard-stripe side accent strips
      if (sprites?.hazardStrip) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.drawImage(sprites.hazardStrip, cx - 14 * z, cy - 4 * z, 28 * z, 3.2 * z);
        ctx.restore();
      }
      const powered = s.active && (s.voltage ?? 1) >= 0.4;
      const dir = DIR_OFFSETS[s.rotation % 4];
      const ux = (dir.dx - dir.dy) * 0.85;
      const uy = (dir.dx + dir.dy) * 0.42;
      const speedMul = powered ? 2.4 : 0;
      const phase = (animTime * speedMul) % 1;
      ctx.strokeStyle = powered ? '#facc15' : '#64748b';
      ctx.lineWidth = Math.max(1.2, 2 * z);
      for (let i = -1; i <= 1; i++) {
        const shift = (i + phase - 0.5) * 7 * z;
        const bx = cx + ux * shift;
        const by = cy - 4.8 * z + uy * shift;
        ctx.beginPath();
        ctx.moveTo(bx - uy * 4 * z, by + ux * 2 * z);
        ctx.lineTo(bx + ux * 3.5 * z, by + uy * 3.5 * z);
        ctx.lineTo(bx + uy * 4 * z, by - ux * 2 * z);
        ctx.stroke();
      }
      break;
    }
    case 'diesel_gen': {
      drawMiniBox(ctx, cx, cy, 36 * z, 18 * z, 16 * z, '#ca9a08', '#9c7306', '#694b05');
      drawMiniBox(ctx, cx - 7 * z, cy - 16 * z, 7 * z, 3.5 * z, 16 * z, '#475569', '#334155', '#1e293b');
      if (s.active) {
        const puffT = (animTime * 0.9) % 1;
        ctx.fillStyle = `rgba(148,163,184,${(1 - puffT) * 0.48})`;
        ctx.beginPath();
        ctx.arc(cx - 7 * z + puffT * 10 * z, cy - 33 * z - puffT * 18 * z, (4 + puffT * 8) * z, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'power_line': {
      const col = PHASE_COLORS[s.powerPhase] || '#facc15';
      drawMiniBox(ctx, cx, cy, 6 * z, 3 * z, 22 * z, '#94a3b8', '#64748b', '#475569');
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.moveTo(cx - 10 * z, cy - 19 * z);
      ctx.lineTo(cx + 10 * z, cy - 19 * z);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx - 8 * z, cy - 20 * z, 2.3 * z, 0, Math.PI * 2);
      ctx.arc(cx + 8 * z, cy - 20 * z, 2.3 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'wireless_relay': {
      drawMiniBox(ctx, cx, cy, 18 * z, 9 * z, 8 * z, '#0891b2', '#0e7490', '#155e75');
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2 * z;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8 * z);
      ctx.lineTo(cx, cy - 42 * z);
      ctx.stroke();
      const rPhase = (animTime * 0.85) % 1;
      ctx.strokeStyle = `rgba(34,211,238,${(1 - rPhase) * 0.6})`;
      ctx.lineWidth = 1.4 * z;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 40 * z, (6 + rPhase * 24) * z, (3 + rPhase * 12) * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, 'cyan', cx, cy - 41 * z, 11 * z, 0.42);
      }
      break;
    }
    case 'operator_desk': {
      drawMiniBox(ctx, cx, cy, 24 * z, 12 * z, 10 * z, '#14b8a6', '#0f766e', '#115e59');
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx, cy - 14 * z, 4 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'basic_turret': {
      const fx = tower ? towerFxMap.get(tower.structureId) : null;
      const recoil = fx ? fx.recoil * z : 0;
      const flash = fx ? fx.flash : 0;
      const ang = tower?.angleRad ?? s.barrelAngleRad ?? 0;

      // Pedestal & housing
      drawMiniBox(ctx, cx, cy, 30 * z, 15 * z, 10 * z, '#8391a3', '#5a6676', '#394350');
      drawMiniBox(ctx, cx, cy - 9 * z, 18 * z, 9 * z, 11 * z, '#bcc8d6', '#64748b', '#334155');

      // Overheating orange barrel tint (Phase 6 gated)
      const wearOn = isUnlocked(state, 'towerHeatWear');
      const heatRatio = wearOn && tower ? clamp((tower.tempC - 80) / Math.max(100, (tower.meltTempC || 450) - 80), 0, 1) : 0;
      const barrelColor = heatRatio > 0.35 ? lerpColor('#e2e8f0', '#f97316', heatRatio) : '#e2e8f0';

      const dirX = Math.cos(ang);
      const dirY = Math.sin(ang) * 0.48;
      const baseX = cx - dirX * recoil;
      const baseY = cy - 15 * z - dirY * recoil;
      const bx = baseX + dirX * 22 * z;
      const by = baseY + dirY * 22 * z;

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 5.2 * z;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = barrelColor;
      ctx.lineWidth = 3.2 * z;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      if (heatRatio > 0.55 && preset.additiveGlows) {
        drawGlow(ctx, sprites, 'orange', bx, by, 10 * z, 0.35 * heatRatio);
      }

      // High-tier mirage heat-tick ripples above hot barrel
      if (heatRatio > 0.6 && preset.mirage) {
        ctx.strokeStyle = `rgba(254,215,170,${0.25 + heatRatio * 0.28})`;
        ctx.lineWidth = 0.9 * z;
        for (let i = 0; i < 3; i++) {
          const shift = Math.sin(animTime * 14 + i * 2.1) * 2.5 * z;
          const mx = (baseX + bx) * 0.5 + (i - 1) * 4 * z;
          const my = (baseY + by) * 0.5 - 8 * z - ((animTime * 16 + i * 4) % 9) * z;
          ctx.beginPath();
          ctx.moveTo(mx + shift, my);
          ctx.lineTo(mx - shift, my - 4 * z);
          ctx.stroke();
        }
      }

      // Stylized 1-2 frame muzzle flash wedge + additive glow
      if (flash > 0.01 || s.firingAnim > 0.12) {
        const fInt = flash > 0.01 ? clamp(flash / 0.095, 0, 1) : s.firingAnim;
        if (preset.additiveGlows) {
          drawGlow(ctx, sprites, 'amber', bx, by, (14 + fInt * 10) * z, 0.65 * fInt);
        }
        ctx.fillStyle = `rgba(254,240,138,${0.85 * fInt})`;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + dirX * 11 * z - dirY * 5 * z, by + dirY * 11 * z + dirX * 3 * z);
        ctx.lineTo(bx + dirX * 15 * z, by + dirY * 15 * z);
        ctx.lineTo(bx + dirX * 11 * z + dirY * 5 * z, by + dirY * 11 * z - dirX * 3 * z);
        ctx.closePath();
        ctx.fill();
      }

      // Active / Reboot / Low-power LED (Phase 6 gated)
      const rebootOn = isUnlocked(state, 'brownouts') && ((s.meta?.biosRebootTimer || 0) > 0 || (tower?.biosRebootTimer || 0) > 0);
      const lowVolt = isUnlocked(state, 'brownouts') && s.voltage < 0.65;
      const ledColor = rebootOn ? '#f43f5e' : lowVolt ? '#facc15' : '#4ade80';
      ctx.fillStyle = ledColor;
      ctx.beginPath();
      ctx.arc(cx + 4 * z, cy - 20 * z, 2.2 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pipe': {
      drawMiniBox(ctx, cx, cy, 28 * z, 14 * z, 5 * z, '#0284c7', '#0369a1', '#075985');
      ctx.strokeStyle = isUnlocked(state, 'coolantPipes') && s.meta?.leaking ? '#f43f5e' : '#7dd3fc';
      ctx.lineWidth = Math.max(1.2, 2.2 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 10 * z, cy - 5 * z);
      ctx.lineTo(cx + 10 * z, cy - 5 * z);
      ctx.stroke();
      break;
    }
    case 'fiber_cable': {
      drawMiniBox(ctx, cx, cy, 20 * z, 10 * z, 2.5 * z, '#06b6d4', '#0891b2', '#0e7490');
      const pulse = 0.5 + Math.sin(animTime * 8 + s.x) * 0.45;
      ctx.fillStyle = `rgba(103,232,249,${pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 3 * z, 2 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'drone_pad': {
      drawMiniBox(ctx, cx, cy, 34 * z, 17 * z, 6 * z, '#0ea5e9', '#0284c7', '#0369a1');
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.4 * z;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6 * z, 9 * z, 4.5 * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = `bold ${Math.max(8, Math.round(9 * z))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('H', cx, cy - 3.5 * z);
      break;
    }
    case 'solar_array': {
      drawMiniBox(ctx, cx, cy, 32 * z, 16 * z, 7 * z, '#1d4ed8', '#1e40af', '#1e3a8a');
      const dust = s.meta?.dust || 0;
      if (dust > 0.05) {
        ctx.fillStyle = `rgba(217,119,6,${dust * 0.55})`;
        traceDiamond(ctx, cx, cy - 7 * z, 16 * z, 8 * z);
        ctx.fill();
      }
      break;
    }
    case 'wind_turbine': {
      drawMiniBox(ctx, cx, cy, 14 * z, 7 * z, 36 * z, '#cbd5e1', '#94a3b8', '#475569');
      if (!s.meta?.bladesSheared) {
        const ang = s.meta?.braked ? 0.3 : animTime * 3.8;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.4 * z;
        for (let i = 0; i < 3; i++) {
          const a = ang + (i * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 35 * z);
          ctx.lineTo(cx + Math.cos(a) * 16 * z, cy - 35 * z + Math.sin(a) * 16 * z);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(cx, cy - 35 * z, 3.5 * z, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'nuclear_reactor': {
      drawMiniBox(ctx, cx, cy, 42 * z, 21 * z, 26 * z, '#5a8f0c', '#41690a', '#2d4908');
      drawMiniBox(ctx, cx, cy - 26 * z, 26 * z, 13 * z, 14 * z, '#94a3b8', '#64748b', '#334155');
      const hot = isUnlocked(state, 'nuclearReactor') && s.tempC > 750;
      const glow = hot ? 0.65 + Math.sin(animTime * 10) * 0.35 : 0.45;
      ctx.fillStyle = hot ? `rgba(244,63,94,${glow})` : `rgba(163,230,53,${glow})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 40 * z, 10 * z, 5 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, hot ? 'crimson' : 'lime', cx, cy - 40 * z, 24 * z, hot ? 0.6 * glow : 0.32);
      }
      break;
    }
    default: {
      drawMiniBox(ctx, cx, cy, 26 * z, 13 * z, 14 * z, '#64748b', '#475569', '#334155');
      break;
    }
  }

  // Strictly Phase 6 gated corner status beacons & fault badges
  const brkTripped = isUnlocked(state, 'breakers') && Boolean(state.power?.sectors?.[s.powerSectorId]?.breakerTripped);
  const biosActive = isUnlocked(state, 'brownouts') && ((s.meta?.biosRebootTimer || 0) > 0 || (tower?.biosRebootTimer || 0) > 0);
  const jamOrMelt = (isUnlocked(state, 'wrongAmmoJam') && tower?.jammed) || (isUnlocked(state, 'towerHeatWear') && tower?.melted);
  const strikeHit = isUnlocked(state, 'unionsStrikes') && Boolean(tower?.operatorMods?.strikeShutdown);
  const nucHot = isUnlocked(state, 'nuclearReactor') && s.type === 'nuclear_reactor' && s.tempC >= 800;

  if (brkTripped || biosActive || jamOrMelt || strikeHit || nucHot) {
    const crit = brkTripped || biosActive || jamOrMelt || (nucHot && s.tempC >= 950);
    drawStatusBeacon(
      ctx,
      sprites,
      cx + 12 * z,
      cy - 22 * z,
      z,
      animTime,
      crit ? 'crimson' : 'amber',
      crit ? '#f43f5e' : '#facc15',
      preset
    );
  }

  let badge = null;
  let badgeColor = '#facc15';
  if (biosActive) {
    badge = `BIOS ${Math.ceil(s.meta?.biosRebootTimer || tower?.biosRebootTimer || 1)}s`;
    badgeColor = '#f43f5e';
  } else if (jamOrMelt) {
    badge = tower?.melted ? t('rnd.melted', 'MELTED') : t('rnd.jammed', 'JAMMED');
    badgeColor = '#f43f5e';
  } else if (strikeHit) {
    badge = t('rnd.strike', 'STRIKE');
    badgeColor = '#facc15';
  } else if (s.type === 'diesel_gen' && (s.meta?.fuelCount || 0) <= 0) {
    badge = t('rnd.noFuel', 'NO FUEL');
    badgeColor = '#f43f5e';
  } else if (s.type === 'wind_turbine' && s.meta?.bladesSheared) {
    badge = t('rnd.sheared', 'SHEARED');
    badgeColor = '#f43f5e';
  } else if (nucHot) {
    badge = `${Math.round(s.tempC)}°C`;
    badgeColor = s.tempC >= 950 ? '#f43f5e' : '#f97316';
  } else if (isUnlocked(state, 'coolantPipes') && s.type === 'pipe' && s.meta?.leaking) {
    badge = t('rnd.leak', 'LEAK');
    badgeColor = '#38bdf8';
  }

  if (badge) {
    ctx.fillStyle = 'rgba(11,15,20,0.88)';
    ctx.font = `bold ${Math.max(8, Math.round(9 * z))}px monospace`;
    const tw = ctx.measureText(badge).width + 6;
    ctx.fillRect(cx - tw * 0.5, cy - 38 * z, tw, 12);
    ctx.fillStyle = badgeColor;
    ctx.textAlign = 'center';
    ctx.fillText(badge, cx, cy - 29 * z);
  }

  if (activeOverlay === 'power' && s.powerPhase) {
    ctx.fillStyle = PHASE_COLORS[s.powerPhase] || '#facc15';
    ctx.font = `bold ${Math.max(9, Math.round(10 * z))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(`Φ${s.powerPhase}`, cx, cy - 28 * z);
  }
}

function drawSpawnPortal(ctx, sprites, spawn, world, camera, width, height, animTime, xray, preset) {
  const tile = getTile(world, spawn.x, spawn.y, 0);
  if (!tile) return;
  const p = worldToScreen(spawn.x, spawn.y, 0, tile.elevation, camera, width, height, xray);
  const pulse = 0.55 + Math.sin(animTime * 3.5) * 0.35;
  const hw = ISO_TILE_W * 0.42 * camera.zoom;
  const hh = ISO_TILE_H * 0.42 * camera.zoom;
  if (preset.additiveGlows) {
    drawGlow(ctx, sprites, 'crimson', p.sx, p.sy, 22 * camera.zoom, 0.25 * pulse);
  }
  ctx.strokeStyle = `rgba(244,63,94,${pulse})`;
  ctx.lineWidth = Math.max(1.5, 2.4 * camera.zoom);
  traceDiamond(ctx, p.sx, p.sy, hw, hh);
  ctx.stroke();
  ctx.fillStyle = '#fda4af';
  ctx.font = `bold ${Math.max(9, Math.round(10 * camera.zoom))}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(t('rnd.spawn', 'SPAWN'), p.sx, p.sy - 12 * camera.zoom);
}

function drawFlowArrow(ctx, cx, cy, dx, dy, zoom) {
  if (dx === 0 && dy === 0) return;
  const vx = dx - dy;
  const vy = (dx + dy) * 0.5;
  const len = Math.hypot(vx, vy) || 1;
  const nx = vx / len;
  const ny = vy / len;
  const r = 9 * zoom;
  ctx.strokeStyle = 'rgba(224,242,254,0.88)';
  ctx.lineWidth = Math.max(1, 1.5 * zoom);
  ctx.beginPath();
  ctx.moveTo(cx - nx * r * 0.65, cy - ny * r * 0.65);
  ctx.lineTo(cx + nx * r * 0.75, cy + ny * r * 0.75);
  ctx.stroke();
  const ax = cx + nx * r * 0.75;
  const ay = cy + ny * r * 0.75;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - nx * 4 * zoom - ny * 3 * zoom, ay - ny * 4 * zoom + nx * 3 * zoom);
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - nx * 4 * zoom + ny * 3 * zoom, ay - ny * 4 * zoom - nx * 3 * zoom);
  ctx.stroke();
}

function drawOverlayLegend(ctx, state, width, height) {
  const rawOverlay = state.meta.activeOverlay;
  const gate = OVERLAY_GATES[rawOverlay];
  const overlayId = (gate && !isUnlocked(state, gate.flag)) ? 'standard' : rawOverlay;
  if (overlayId === 'standard') return;
  const def = OVERLAYS.find((o) => o.id === overlayId);
  if (!def) return;

  const boxW = overlayId === 'adaptation' ? 280 : 230;
  const boxH = overlayId === 'adaptation' ? 118 : 54;
  const x = width - boxW - 10;
  const y = height - boxH - 36;

  ctx.save();
  ctx.fillStyle = 'rgba(11,15,20,0.9)';
  ctx.strokeStyle = 'rgba(56,189,248,0.5)';
  ctx.lineWidth = 1;
  ctx.fillRect(x, y, boxW, boxH);
  ctx.strokeRect(x, y, boxW, boxH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(t('rnd.overlay', 'OVERLAY: {label}', { label: td('overlays', def.id, 'label', def.label) }), x + 10, y + 17);

  if (overlayId === 'adaptation') {
    const shares = state.world.adaptationProfile.damageShares;
    const entries = Object.entries(shares).slice(0, 5);
    let rowY = y + 34;
    for (const [key, val] of entries) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(key.toUpperCase(), x + 10, rowY);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 76, rowY - 8, 140, 8);
      ctx.fillStyle = val > 0.25 ? '#f43f5e' : '#38bdf8';
      ctx.fillRect(x + 76, rowY - 8, Math.round(140 * clamp(val, 0, 1)), 8);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`${Math.round(val * 100)}%`, x + 224, rowY);
      rowY += 15;
    }
    const gears = state.world.adaptationProfile.activeGears || [];
    const nextGear = gears.length > 0
      ? gears.map((gid) => {
          const gDef = ADAPTATION_GEAR.find((g) => g.id === gid);
          return gDef ? td('adaptationGear', gid, 'label', gDef.label) : gid;
        }).join(', ')
      : t('rnd.noneWave1', 'None (wave 1)');
    ctx.fillStyle = '#facc15';
    ctx.font = '10px monospace';
    ctx.fillText(t('rnd.active', 'Active: {list}', { list: nextGear.slice(0, 32) }), x + 10, y + boxH - 8);
  } else {
    const grad = ctx.createLinearGradient(x + 10, 0, x + boxW - 10, 0);
    def.stops.forEach((c, idx) => grad.addColorStop(idx / Math.max(1, def.stops.length - 1), c));
    ctx.fillStyle = grad;
    ctx.fillRect(x + 10, y + 26, boxW - 20, 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.strokeRect(x + 10, y + 26, boxW - 20, 10);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText(t('rnd.low', 'LOW'), x + 10, y + 48);
    ctx.textAlign = 'right';
    ctx.fillText(def.unit ? `${t('rnd.high', 'HIGH')} (${def.unit})` : t('rnd.high', 'HIGH'), x + boxW - 10, y + 48);
  }
  ctx.restore();
}

function drawDecals(ctx, state, width, height, xray) {
  if (decals.length === 0) return;
  const { world, camera } = state;
  const z = camera.zoom;
  ctx.save();
  for (const dc of decals) {
    const gx = clamp(Math.round(dc.x), 0, GRID_SIZE - 1);
    const gy = clamp(Math.round(dc.y), 0, GRID_SIZE - 1);
    const tile = getTile(world, gx, gy, 0);
    const p = worldToScreen(dc.x, dc.y, 0, tile ? tile.elevation : 0, camera, width, height, xray);
    if (p.sx < -48 || p.sx > width + 48 || p.sy < -48 || p.sy > height + 48) continue;
    const rx = dc.radius * 26 * z;
    const ry = rx * 0.5;
    if (dc.kind === 'scorch') {
      ctx.fillStyle = 'rgba(12,10,9,0.5)';
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(30,41,59,0.45)';
      ctx.lineWidth = Math.max(1, 2.2 * z);
      ctx.beginPath();
      ctx.moveTo(p.sx - rx * 0.6, p.sy - ry * 0.4);
      ctx.lineTo(p.sx + rx * 0.6, p.sy + ry * 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCloudShadows(ctx, state, width, height, animTime) {
  const weather = state.world.weather.type;
  const count = weather === 'rain' || weather === 'acid_rain' || weather === 'blizzard' || weather === 'fog' ? 6 : 3;
  const alpha = weather === 'clear' || weather === 'heatwave' ? 0.05 : 0.11;
  ctx.save();
  ctx.fillStyle = `rgba(4,9,18,${alpha})`;
  for (let i = 0; i < count; i++) {
    const px = ((i * 290 + animTime * (16 + state.world.weather.windSpeed * 4)) % (width + 360)) - 180;
    const py = ((i * 190 + animTime * 6) % (height + 240)) - 120;
    ctx.beginPath();
    ctx.ellipse(px, py, 120 + (i % 3) * 35, 55 + (i % 2) * 18, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWeatherParticles(ctx, state, width, height, animTime, preset) {
  const weather = state.world.weather.type;
  if (weather !== 'rain' && weather !== 'acid_rain' && weather !== 'blizzard') return;
  const count = weather === 'blizzard' ? preset.weatherParticles : Math.round(preset.weatherParticles * 0.8);
  ctx.save();
  if (weather === 'blizzard') {
    ctx.fillStyle = 'rgba(224,242,254,0.68)';
    for (let i = 0; i < count; i++) {
      const px = ((i * 197 + animTime * (140 + (i % 5) * 20)) % (width + 40)) - 20;
      const py = ((i * 131 + animTime * (110 + (i % 4) * 18)) % (height + 40)) - 20;
      ctx.beginPath();
      ctx.arc(px, py, 1.5 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = weather === 'acid_rain' ? 'rgba(163,230,53,0.42)' : 'rgba(125,211,252,0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const px = ((i * 173 + animTime * 110) % (width + 80)) - 40;
      const py = ((i * 97 + animTime * 540) % (height + 80)) - 40;
      ctx.moveTo(px, py);
      ctx.lineTo(px + 4, py + 15);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, state, width, height, xray) {
  const { world, camera } = state;
  const z = camera.zoom;
  ctx.save();
  for (let i = 0; i < MAX_POOL; i++) {
    const p = particlePool[i];
    if (!p.active) continue;
    const gx = clamp(Math.round(p.x), 0, GRID_SIZE - 1);
    const gy = clamp(Math.round(p.y), 0, GRID_SIZE - 1);
    const tile = getTile(world, gx, gy, 0);
    const ps = worldToScreen(p.x, p.y, 0, (tile ? tile.elevation : 0) + p.zHeight * 0.75, camera, width, height, xray);
    if (ps.sx < -20 || ps.sx > width + 20 || ps.sy < -20 || ps.sy > height + 20) continue;
    const t = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = p.kind === 'smoke' || p.kind === 'steam' ? t * 0.42 : t;
    ctx.fillStyle = p.color;
    if (p.kind === 'casing') {
      ctx.fillRect(ps.sx - 1.5 * z, ps.sy - 0.8 * z, 3.2 * z, 1.6 * z);
    } else {
      ctx.beginPath();
      ctx.arc(ps.sx, ps.sy, p.size * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBeltItems(ctx, state, sprites, width, height, xray) {
  const items = state.logistics?.beltItems;
  if (!items || items.length === 0) return;
  const { world, camera } = state;
  const z = camera.zoom;
  ctx.save();
  for (const item of items) {
    const dir = DIR_OFFSETS[item.dir % 4];
    const offset = item.progress - 0.5;
    const fx = item.x + dir.dx * offset;
    const fy = item.y + dir.dy * offset;
    const tile = getTile(world, item.x, item.y, item.z);
    const p = worldToScreen(fx, fy, item.z, tile ? tile.elevation : 0, camera, width, height, xray);
    if (p.sx < -20 || p.sx > width + 20 || p.sy < -20 || p.sy > height + 20) continue;
    const col = ITEM_COLORS[item.itemType] || '#e2e8f0';
    const r = Math.max(2.5, 4.2 * z);
    drawShadowEllipse(ctx, sprites, p.sx, p.sy - 4 * z, r * 1.4, r * 0.7, 0.55);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy - 7 * z, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.85)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

function drawDrones(ctx, state, sprites, width, height, xray, preset) {
  const drones = state.logistics?.drones;
  if (!drones || drones.length === 0) return;
  const { world, camera } = state;
  const z = camera.zoom;
  ctx.save();
  for (const d of drones) {
    const gx = clamp(Math.round(d.x), 0, GRID_SIZE - 1);
    const gy = clamp(Math.round(d.y), 0, GRID_SIZE - 1);
    const groundTile = getTile(world, gx, gy, 0);
    const pg = worldToScreen(d.x, d.y, 0, groundTile ? groundTile.elevation : 0, camera, width, height, xray);
    const pa = worldToScreen(d.x, d.y, 2, 0, camera, width, height, xray);
    if (pa.sx < -40 || pa.sx > width + 40 || pa.sy < -40 || pa.sy > height + 40) continue;

    // Offset altitude drop shadow on Z=0
    drawShadowEllipse(ctx, sprites, pg.sx + 6 * z, pg.sy + 3 * z, 11 * z, 5.5 * z, 0.55);

    // Thin vertical dashed plumb line connecting Z=+2 entity to Z=0 footprint
    ctx.strokeStyle = 'rgba(56,189,248,0.34)';
    ctx.lineWidth = 0.9;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(pg.sx, pg.sy);
    ctx.lineTo(pa.sx, pa.sy);
    ctx.stroke();
    ctx.setLineDash([]);

    if (preset.additiveGlows && d.state !== 'disabled') {
      drawGlow(ctx, sprites, 'cyan', pa.sx, pa.sy, 12 * z, 0.3);
    }

    ctx.fillStyle = d.state === 'disabled' ? '#f43f5e' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(pa.sx, pa.sy, 5.2 * z, 0, Math.PI * 2);
    ctx.fill();

    const rx = Math.cos(d.rotorPhase || 0) * 9 * z;
    const ry = Math.sin(d.rotorPhase || 0) * 4.5 * z;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.4 * z;
    ctx.beginPath();
    ctx.moveTo(pa.sx - rx, pa.sy - ry);
    ctx.lineTo(pa.sx + rx, pa.sy + ry);
    ctx.stroke();

    if (d.payload) {
      ctx.fillStyle = ITEM_COLORS[d.payload.itemType] || '#facc15';
      ctx.beginPath();
      ctx.arc(pa.sx, pa.sy + 5 * z, 2.6 * z, 0, Math.PI * 2);
      ctx.fill();
    }

    const bw = 16 * z;
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(pa.sx - bw * 0.5, pa.sy - 11 * z, bw, 3 * z);
    ctx.fillStyle = d.battery > 40 ? '#4ade80' : d.battery > 15 ? '#facc15' : '#f43f5e';
    ctx.fillRect(pa.sx - bw * 0.5, pa.sy - 11 * z, bw * clamp(d.battery / 100, 0, 1), 3 * z);
  }
  ctx.restore();
}

function drawPowerLinks(ctx, state, width, height, xray) {
  const { structures, world, camera, power } = state;
  const powered = structures.filter((s) => s.powerPhase && s.z === 0);
  if (powered.length < 2) return;
  const brkOn = isUnlocked(state, 'breakers');
  const brownOn = isUnlocked(state, 'brownouts');
  ctx.save();
  ctx.lineWidth = Math.max(1.2, 2.1 * camera.zoom);
  for (let i = 0; i < powered.length; i++) {
    for (let j = i + 1; j < powered.length; j++) {
      const a = powered[i];
      const b = powered[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d <= 2.6 && (a.type === 'power_line' || b.type === 'power_line' || a.type === 'diesel_gen' || b.type === 'diesel_gen' || a.type === 'nuclear_reactor' || b.type === 'nuclear_reactor')) {
        const ta = getTile(world, a.x, a.y, 0);
        const tb = getTile(world, b.x, b.y, 0);
        const pa = worldToScreen(a.x, a.y, 0, ta.elevation, camera, width, height, xray);
        const pb = worldToScreen(b.x, b.y, 0, tb.elevation, camera, width, height, xray);
        const tripped = brkOn && Boolean(power?.sectors?.[a.powerSectorId]?.breakerTripped);
        const brownout = brownOn && a.voltage < 0.78 && !tripped;
        const col = tripped ? '#64748b' : brownout ? '#f97316' : (PHASE_COLORS[a.powerPhase] || '#facc15');
        ctx.strokeStyle = state.meta.activeOverlay === 'power' || tripped || brownout ? col : 'rgba(250,204,21,0.52)';
        ctx.beginPath();
        ctx.moveTo(pa.sx, pa.sy - 19 * camera.zoom);
        ctx.quadraticCurveTo(
          (pa.sx + pb.sx) * 0.5,
          (pa.sy + pb.sy) * 0.5 - 10 * camera.zoom,
          pb.sx,
          pb.sy - 19 * camera.zoom
        );
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawEnemies(ctx, state, sprites, zLayer, width, height, xray, animTime, preset) {
  const enemies = state.enemies?.active;
  if (!enemies || enemies.length === 0) return;
  const { world, camera } = state;
  const z = camera.zoom;
  ctx.save();
  for (const e of enemies) {
    if (e.dead || e.z !== zLayer) continue;
    const gx = clamp(Math.round(e.x), 0, GRID_SIZE - 1);
    const gy = clamp(Math.round(e.y), 0, GRID_SIZE - 1);
    const tile = getTile(world, gx, gy, 0);
    const p = worldToScreen(e.x, e.y, e.z, tile ? tile.elevation : 0, camera, width, height, xray);
    if (p.sx < -40 || p.sx > width + 40 || p.sy < -40 || p.sy > height + 40) continue;

    if (e.z === 2) {
      const pg = worldToScreen(e.x, e.y, 0, tile ? tile.elevation : 0, camera, width, height, xray);
      drawShadowEllipse(ctx, sprites, pg.sx + 5 * z, pg.sy + 3 * z, 9 * z, 4.5 * z, 0.5);
      ctx.strokeStyle = 'rgba(244,63,94,0.32)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(pg.sx, pg.sy);
      ctx.lineTo(p.sx, p.sy);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      drawShadowEllipse(ctx, sprites, p.sx + 2 * z, p.sy - 1 * z, 11 * z, 5.5 * z, 0.65);
    }

    const r = (e.type === 'heavy_tank' ? 10 : e.type === 'armored_truck' ? 8 : 6.5) * z;
    if (e.layers.shield > 0) {
      const pulse = 0.55 + Math.sin(animTime * 6 + e.shieldFreqHz * 0.01) * 0.35;
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, 'cyan', p.sx, p.sy - 6 * z, r * 2.1, 0.24 * pulse);
      }
      ctx.strokeStyle = `rgba(56,189,248,${pulse})`;
      ctx.lineWidth = Math.max(1.2, 2 * z);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy - 6 * z, r * 1.45, r * 1.05, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = e.panicTimer > 0 ? '#facc15' : e.color;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy - 6 * z, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (e.z === 2 && e.altitudeBand) {
      ctx.fillStyle = '#e0f2fe';
      ctx.font = `bold ${Math.max(8, Math.round(9 * z))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(e.altitudeBand[0].toUpperCase(), p.sx, p.sy - 17 * z);
    }

    const bw = 20 * z;
    const hpRatio = clamp(e.layers.coreHp / Math.max(1, e.maxLayers.coreHp), 0, 1);
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(p.sx - bw * 0.5, p.sy - r - 11 * z, bw, 3 * z);
    ctx.fillStyle = hpRatio > 0.5 ? '#4ade80' : hpRatio > 0.25 ? '#facc15' : '#f43f5e';
    ctx.fillRect(p.sx - bw * 0.5, p.sy - r - 11 * z, bw * hpRatio, 3 * z);
  }
  ctx.restore();
}

function drawNeutrals(ctx, state, sprites, width, height, xray, animTime) {
  const neutrals = state.enemies?.neutrals;
  if (!neutrals || neutrals.length === 0) return;
  const { world, camera } = state;
  const z = camera.zoom;
  ctx.save();
  for (const n of neutrals) {
    const gx = clamp(Math.round(n.x), 0, GRID_SIZE - 1);
    const gy = clamp(Math.round(n.y), 0, GRID_SIZE - 1);
    const tile = getTile(world, gx, gy, 0);
    const p = worldToScreen(n.x, n.y, 0, tile ? tile.elevation : 0, camera, width, height, xray);
    if (p.sx < -40 || p.sx > width + 40 || p.sy < -40 || p.sy > height + 40) continue;
    drawShadowEllipse(ctx, sprites, p.sx + 2 * z, p.sy + 1 * z, 12 * z, 6 * z, 0.65);
    drawMiniBox(ctx, p.sx, p.sy, 18 * z, 9 * z, 8 * z, n.color, '#475569', '#334155');
    const blink = Math.sin(animTime * 8 + n.x) > 0;
    ctx.fillStyle = n.damaged ? '#f43f5e' : (blink ? '#f8fafc' : n.color);
    ctx.beginPath();
    ctx.arc(p.sx, p.sy - 11 * z, 2.5 * z, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawProjectiles(ctx, state, sprites, width, height, xray, preset) {
  const projs = state.enemies?.projectiles;
  if (!projs || projs.length === 0) return;
  const { world, camera } = state;
  const z = camera.zoom;
  ctx.save();
  for (const pr of projs) {
    const ps = worldToScreen(pr.x, pr.y, 0, pr.zHeight * 0.5, camera, width, height, xray);
    const pad = Math.max(60, 48 * z);
    if (pr.isLaser) {
      const p0 = worldToScreen(pr.startX, pr.startY, 0, 1.5, camera, width, height, xray);
      const psOut = ps.sx < -pad || ps.sx > width + pad || ps.sy < -pad || ps.sy > height + pad;
      const p0Out = p0.sx < -pad || p0.sx > width + pad || p0.sy < -pad || p0.sy > height + pad;
      if (psOut && p0Out) continue;
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = Math.max(1.5, 2.4 * z);
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(ps.sx, ps.sy);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = Math.max(0.8, 1.0 * z);
      ctx.stroke();
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, 'cyan', ps.sx, ps.sy, 11 * z, 0.45);
      }
    } else {
      if (ps.sx < -pad || ps.sx > width + pad || ps.sy < -pad || ps.sy > height + pad) continue;
      // Velocity-aligned tracer ribbon
      const tailX = ps.sx - pr.vx * 1.15 * z;
      const tailY = ps.sy - 6 * z - pr.vy * 0.55 * z;
      ctx.strokeStyle = pr.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = Math.max(1.2, 2.2 * z);
      ctx.beginPath();
      ctx.moveTo(ps.sx, ps.sy - 6 * z);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, 'amber', ps.sx, ps.sy - 6 * z, 7.5 * z, 0.4);
      }
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(ps.sx, ps.sy - 6 * z, Math.max(2.2, 3.2 * z), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.arc(ps.sx, ps.sy - 6 * z, Math.max(1.0, 1.4 * z), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPlanningQueue(ctx, state, width, height, xray) {
  const queue = state.planningQueue;
  if (!queue || queue.length === 0) return;
  const { world, camera } = state;
  const hw = ISO_TILE_W * 0.46 * camera.zoom;
  const hh = ISO_TILE_H * 0.46 * camera.zoom;
  ctx.save();
  for (const order of queue) {
    const tile = getTile(world, order.x, order.y, 0);
    const p = worldToScreen(order.x, order.y, order.z ?? 0, tile ? tile.elevation : 0, camera, width, height, xray);
    ctx.strokeStyle = 'rgba(56,189,248,0.85)';
    ctx.fillStyle = 'rgba(56,189,248,0.2)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    traceDiamond(ctx, p.sx, p.sy, hw, hh);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#bae6fd';
    ctx.font = `bold ${Math.max(8, Math.round(9 * camera.zoom))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText((order.kind || t('rnd.plan', 'PLAN')).toUpperCase().slice(0, 5), p.sx, p.sy + 3 * camera.zoom);
  }
  ctx.restore();
}

function drawBuildPreview(ctx, state, width, height, xray) {
  const tool = state.meta.activeTool;
  const h = state.meta.hoveredTile;
  if (!tool || tool === 'inspect' || !h) return;
  const tile = getTile(state.world, h.x, h.y, h.z);
  if (!tile) return;
  const cam = state.camera || { x: 0, y: 0, zoom: 1 };
  const p = worldToScreen(h.x, h.y, h.z, tile.elevation, cam, width, height, xray);
  const hw = ISO_TILE_W * 0.48 * cam.zoom;
  const hh = ISO_TILE_H * 0.48 * cam.zoom;
  const occupied = Boolean(tile.structureId);
  const valid = tool === 'demolish' ? occupied : (tool === 'foundation' ? tile.surface !== 'water' : !occupied);
  ctx.save();
  ctx.strokeStyle = tool === 'demolish' ? '#f43f5e' : (valid ? '#4ade80' : '#f43f5e');
  ctx.fillStyle = tool === 'demolish' ? 'rgba(244,63,94,0.22)' : (valid ? 'rgba(74,222,128,0.18)' : 'rgba(244,63,94,0.22)');
  ctx.lineWidth = 2;
  traceDiamond(ctx, p.sx, p.sy, hw, hh);
  ctx.fill();
  ctx.stroke();
  if (tool === 'build' && state.meta.selectedBuildType === 'conveyor') {
    const dir = DIR_OFFSETS[(state.meta.buildRotation || 0) % 4];
    drawFlowArrow(ctx, p.sx, p.sy, dir.dx, dir.dy, cam.zoom);
  }
  ctx.restore();
}

function drawMobileStaff(ctx, state, sprites, width, height, xray) {
  const roster = state.staff?.roster;
  if (!roster || roster.length === 0) return;
  const { world, camera } = state;
  const z = camera.zoom;
  ctx.save();
  for (const emp of roster) {
    if (emp.onStrike) continue;
    if (emp.role !== 'janitor' && emp.role !== 'mechanic' && !emp.isSpy) continue;
    const gx = clamp(Math.round(emp.x), 0, GRID_SIZE - 1);
    const gy = clamp(Math.round(emp.y), 0, GRID_SIZE - 1);
    const tile = getTile(world, gx, gy, 0);
    const p = worldToScreen(emp.x, emp.y, 0, tile ? tile.elevation : 0, camera, width, height, xray);
    drawShadowEllipse(ctx, sprites, p.sx, p.sy - 1 * z, 7 * z, 3.5 * z, 0.55);
    ctx.fillStyle = emp.role === 'janitor' ? '#c084fc' : emp.role === 'mechanic' ? '#fb923c' : '#94a3b8';
    ctx.beginPath();
    ctx.arc(p.sx, p.sy - 8 * z, 4 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawChemistryEffects(ctx, state, sprites, width, height, xray, preset) {
  const effects = state.chemistry?.activeEffects;
  if (!effects || effects.length === 0) return;
  const { world, camera } = state;
  const z = camera.zoom;
  ctx.save();
  for (const ef of effects) {
    const t = clamp(ef.life / Math.max(0.01, ef.maxLife), 0, 1);
    const tile = getTile(world, clamp(Math.round(ef.x), 0, GRID_SIZE - 1), clamp(Math.round(ef.y), 0, GRID_SIZE - 1), 0);
    const p = worldToScreen(ef.x, ef.y, ef.z, tile ? tile.elevation : 0, camera, width, height, xray);
    ctx.globalAlpha = t;
    if (ef.type === 'chain_shock' && ef.toX !== undefined) {
      const p0 = worldToScreen(ef.toX, ef.toY, 0, tile ? tile.elevation : 0, camera, width, height, xray);
      ctx.strokeStyle = ef.color;
      ctx.lineWidth = 2.4 * z;
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy - 6 * z);
      ctx.lineTo((p0.sx + p.sx) * 0.5 + 4 * z, (p0.sy + p.sy) * 0.5 - 12 * z);
      ctx.lineTo(p.sx, p.sy - 6 * z);
      ctx.stroke();
    } else {
      const rad = ef.radius * (1.2 - t * 0.4) * 20 * z;
      if (preset.additiveGlows) {
        drawGlow(ctx, sprites, (ef.type === 'thermal_shock' || ef.type === 'cryo_shatter') ? 'cyan' : 'orange', p.sx, p.sy - 4 * z, rad * 1.15, 0.35 * t);
      }
      ctx.strokeStyle = ef.color;
      ctx.lineWidth = Math.max(1.5, 3 * t * z);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy - 4 * z, rad, rad * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function renderLightmapPass(ctx, sprites, state, width, height, xray, animTime, overlayId) {
  const sun = state.world.time.sunlight;
  const wType = state.world.weather.type;
  const brkOn = isUnlocked(state, 'breakers');
  const brownOn = isUnlocked(state, 'brownouts');
  const anyTripped = brkOn && Object.values(state.power?.sectors || {}).some((sc) => sc.breakerTripped);
  const brownoutNow = brownOn && Boolean(state.power?.brownoutActive);
  let darkness = clamp((0.86 - sun) * 0.52, 0, 0.48);
  if (wType === 'rain' || wType === 'blizzard') darkness += 0.08;
  if (wType === 'fog') darkness += 0.06;
  if (wType === 'acid_rain') darkness += 0.1;
  if (brownoutNow) darkness = Math.max(darkness + 0.12, 0.22);
  if (anyTripped) darkness = Math.max(darkness + 0.1, 0.2);
  // Dampen lightmap automatically while inspecting heatmap overlays so colors stay crisp.
  if (overlayId !== 'standard') darkness *= 0.25;
  if (darkness < 0.04) return;

  const lw = Math.max(64, Math.floor(width * 0.5));
  const lh = Math.max(64, Math.floor(height * 0.5));
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCtx = lightCanvas.getContext('2d');
  }
  if (lightCanvas.width !== lw || lightCanvas.height !== lh) {
    lightCanvas.width = lw;
    lightCanvas.height = lh;
  }

  const lctx = lightCtx;
  lctx.save();
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, lw, lh);
  const tint = wType === 'acid_rain'
    ? `rgba(18,28,12,${clamp(darkness, 0, 0.58)})`
    : wType === 'solar_flare'
      ? `rgba(38,10,16,${clamp(darkness, 0, 0.52)})`
      : `rgba(7,12,24,${clamp(darkness, 0, 0.58)})`;
  lctx.fillStyle = tint;
  lctx.fillRect(0, 0, lw, lh);

  // Carve warm/cool pools around powered structures, fires, and drones.
  lctx.globalCompositeOperation = 'destination-out';
  const z = state.camera.zoom;

  for (const s of state.structures) {
    if (s.z !== 0 && s.z !== 1) continue;
    const tripped = brkOn && Boolean(state.power?.sectors?.[s.powerSectorId]?.breakerTripped);
    if (tripped) continue;
    const tile = getTile(state.world, s.x, s.y, 0);
    const p = worldToScreen(s.x, s.y, s.z, tile ? tile.elevation : 0, state.camera, width, height, xray);
    const px = p.sx * 0.5;
    const py = (p.sy - 12 * z) * 0.5;
    if (px < -100 || px > lw + 100 || py < -100 || py > lh + 100) continue;

    let baseR = (s.type === 'hq_bunker' || s.type === 'nuclear_reactor') ? 76 : s.type === 'basic_turret' || s.type === 'wireless_relay' ? 54 : s.type === 'diesel_gen' ? 50 : 30;
    if (brownOn && (state.power?.brownoutActive || (s.voltage ?? 1) < 0.78)) {
      const flicker = 0.62 + Math.abs(Math.sin(animTime * 21 + s.x * 3.1)) * 0.34;
      baseR *= flicker;
    }
    const r = baseR * z;
    lctx.drawImage(sprites.lightPunch, px - r, py - r, r * 2, r * 2);
  }

  for (const d of (state.logistics?.drones || [])) {
    const p = worldToScreen(d.x, d.y, 2, 0, state.camera, width, height, xray);
    const r = 34 * z;
    lctx.drawImage(sprites.lightPunch, p.sx * 0.5 - r, p.sy * 0.5 - r, r * 2, r * 2);
  }

  lctx.restore();
  ctx.drawImage(lightCanvas, 0, 0, lw, lh, 0, 0, width, height);
}

export function renderWorld(ctx, state, width, height, animTime) {
  const tStart = performance.now();
  const sprites = getSprites();
  const preset = QUALITY_PRESETS[gfxSettings.quality] || QUALITY_PRESETS.balanced;
  const worldKey = `${state.meta.presetId}:${state.meta.seed}`;
  if (worldKey !== lastWorldKey) {
    lastWorldKey = worldKey;
    resetVisualFx();
  }

  const dt = Math.min(0.05, Math.max(0.001, animTime - lastAnimTime || 0.016));
  lastAnimTime = animTime;
  updateFxAndParticles(state, dt, animTime, preset);

  const { world, camera, meta, structures, hq } = state;
  const activeZ = meta.activeZ;
  const xray = activeZ === 'xray';
  const rawOverlay = meta.activeOverlay;
  const ovGate = OVERLAY_GATES[rawOverlay];
  const overlayId = (ovGate && !isUnlocked(state, ovGate.flag)) ? 'standard' : rawOverlay;
  const hw = ISO_TILE_W * 0.5 * camera.zoom;
  const hh = ISO_TILE_H * 0.5 * camera.zoom;

  // Dynamic industrial backdrop responding to sunlight & recessed Z=-1 blueprint mode
  const sun = world.time.sunlight;
  const bgTop = activeZ === -1 ? '#040a14' : lerpColor('#05080f', '#0d1724', sun);
  const bgBot = activeZ === -1 ? '#091525' : lerpColor('#0b1018', '#15202d', sun);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, bgTop);
  bgGrad.addColorStop(1, bgBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle blueprint drafting grid
  ctx.strokeStyle = meta.planningMode || activeZ === -1 ? 'rgba(56,189,248,0.095)' : 'rgba(148,163,184,0.032)';
  ctx.lineWidth = 1;
  const gridStep = 40;
  ctx.beginPath();
  for (let gx = 0; gx < width; gx += gridStep) { ctx.moveTo(gx, 0); ctx.lineTo(gx, height); }
  for (let gy = 0; gy < height; gy += gridStep) { ctx.moveTo(0, gy); ctx.lineTo(width, gy); }
  ctx.stroke();

  // Apply subtle micro camera shake offset in render transform only
  ctx.save();
  if (shakeOffsetX !== 0 || shakeOffsetY !== 0) {
    ctx.translate(shakeOffsetX, shakeOffsetY);
  }

  // Index structures & towers for fast O(1) painter's-order lookup
  const structByKey = new Map();
  for (const s of structures) structByKey.set(`${s.z}:${s.x},${s.y}`, s);
  const towerByStructId = new Map();
  if (Array.isArray(state.towers)) {
    for (const tw of state.towers) towerByStructId.set(tw.structureId, tw);
  }

  // Sync incremental static Z=0 terrain cache (only re-bakes changed tiles)
  const cache = syncTerrainCache(world, worldKey);
  const layerOrder = [-1, 0, 1, 2];

  for (const z of layerOrder) {
    let alpha = 1.0;
    if (!xray) {
      if (activeZ === -1) {
        if (z === -1) alpha = 1.0;
        else if (z === 0) alpha = 0.18;
        else continue;
      } else if (activeZ === 0) {
        if (z === 0) alpha = 1.0;
        else if (z === 1) alpha = 0.78;
        else if (z === 2) alpha = 0.58;
        else continue;
      } else if (activeZ === 1) {
        if (z === 0) alpha = 0.34;
        else if (z === 1) alpha = 1.0;
        else if (z === 2) alpha = 0.38;
        else continue;
      } else if (activeZ === 2) {
        if (z === 0) alpha = 0.32;
        else if (z === 1) alpha = 0.44;
        else if (z === 2) alpha = 1.0;
        else continue;
      }
    } else {
      alpha = z === 0 ? 0.92 : z === 2 ? 0.52 : 0.68;
    }

    const layer = world.layers[z + 1];
    ctx.save();
    ctx.globalAlpha = alpha;

    // Blit pre-baked Z=0 textured terrain cache in one fast drawImage call!
    if (z === 0 && cache?.canvas) {
      const destX = width * 0.5 + (-camera.x - cache.originX) * camera.zoom;
      const destY = height * 0.5 + (-camera.y - cache.originY) * camera.zoom;
      ctx.drawImage(cache.canvas, destX, destY, cache.width * camera.zoom, cache.height * camera.zoom);

      // Cool dim inactive Z=0 cleanly when browsing Z=-1, Z=+1, Z=+2, or heatmap overlays
      if (overlayId !== 'standard') {
        ctx.fillStyle = 'rgba(5,8,15,0.3)';
        ctx.fillRect(0, 0, width, height);
      } else if (activeZ === -1 || activeZ === 1 || activeZ === 2) {
        ctx.fillStyle = 'rgba(8,22,38,0.28)';
        ctx.fillRect(0, 0, width, height);
      }

      if (preset.decals) drawDecals(ctx, state, width, height, xray);
      if (preset.cloudShadows && overlayId === 'standard') drawCloudShadows(ctx, state, width, height, animTime);
    }

    for (let sum = 0; sum <= (GRID_SIZE - 1) * 2; sum++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const y = sum - x;
        if (y < 0 || y >= GRID_SIZE) continue;
        const tile = layer[tileIndex(x, y)];
        if (z === 1 && tile.surface === 'air') continue;

        const p = worldToScreen(x, y, z, tile.elevation, camera, width, height, xray);
        const padY = Math.max(160, 100 * camera.zoom);
        if (p.sx < -hw * 2.4 || p.sx > width + hw * 2.4 || p.sy < -padY || p.sy > height + padY) continue;

        if (z === 2) {
          if (tile.smoke > 0.03) {
            ctx.fillStyle = `rgba(148,163,184,${clamp(tile.smoke * 0.62, 0, 0.68)})`;
            ctx.beginPath();
            ctx.ellipse(p.sx, p.sy, hw * (0.65 + tile.smoke * 0.5), hh * (0.65 + tile.smoke * 0.5), 0, 0, Math.PI * 2);
            ctx.fill();
          }
          if (activeZ === 2 || xray || ((x + y) % 3 === 0 && x % 2 === 0)) {
            if (activeZ === 2) {
              traceDiamond(ctx, p.sx, p.sy, hw, hh);
              ctx.strokeStyle = 'rgba(56,189,248,0.16)';
              ctx.lineWidth = 0.75;
              ctx.stroke();
            }
            const wLen = clamp(Math.hypot(tile.windVx, tile.windVy) * 3.8 * camera.zoom, 4, 24 * camera.zoom);
            const ang = Math.atan2(tile.windVy * 0.5 + tile.windVx * 0.25, tile.windVx - tile.windVy);
            const drift = Math.sin(animTime * 2 + x * 0.4 + y * 0.3) * 3 * camera.zoom;
            const wx = p.sx + Math.cos(ang) * drift;
            const wy = p.sy + Math.sin(ang) * drift;
            ctx.strokeStyle = activeZ === 2 ? 'rgba(56,189,248,0.72)' : 'rgba(56,189,248,0.22)';
            ctx.lineWidth = Math.max(0.8, 1.2 * camera.zoom);
            ctx.beginPath();
            ctx.moveTo(wx - Math.cos(ang) * wLen * 0.5, wy - Math.sin(ang) * wLen * 0.5);
            ctx.lineTo(wx + Math.cos(ang) * wLen * 0.5, wy + Math.sin(ang) * wLen * 0.5);
            ctx.stroke();
          }
          continue;
        }

        // Draw non-cached Z=-1 and Z=+1 prisms with muted tones & beveled rims
        if (z !== 0) {
          const sTone = MUTED_SURFACES[tile.surface] || MUTED_SURFACES.soil;
          const depthPx = z === -1 ? 8 * camera.zoom : 4 * camera.zoom;
          if (z === 1 && tile.surface !== 'air') {
            // Dashed plumb line + offset shadow onto Z=0 footprint
            const gTile = getTile(world, x, y, 0);
            const pg = worldToScreen(x, y, 0, gTile ? gTile.elevation : 0, camera, width, height, xray);
            drawShadowEllipse(ctx, sprites, pg.sx + 4 * camera.zoom, pg.sy + 2 * camera.zoom, hw * 0.72, hh * 0.72, 0.38);
            ctx.strokeStyle = 'rgba(148,163,184,0.45)';
            ctx.lineWidth = Math.max(0.8, 1.1 * camera.zoom);
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(p.sx, p.sy);
            ctx.lineTo(pg.sx, pg.sy);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          drawPrism(ctx, p.sx, p.sy, hw, hh, depthPx, sTone.top, sTone.left, sTone.right, z === -1 ? 'rgba(56,189,248,0.2)' : 'rgba(15,23,42,0.42)', true);
        }

        drawLiveTileDetail(ctx, sprites, tile, p.sx, p.sy, hw, hh, camera.zoom, animTime, preset);

        // Live Heatmap Overlay tint (kept crisp above textured terrain)
        if (overlayId !== 'standard' && (z === 0 || z === activeZ)) {
          const ov = getOverlayColor(overlayId, tile, state);
          if (ov) {
            ctx.save();
            ctx.globalAlpha = alpha * ov.alpha;
            traceDiamond(ctx, p.sx, p.sy, hw, hh);
            ctx.fillStyle = ov.fill;
            ctx.fill();
            ctx.globalAlpha = alpha * 0.35;
            ctx.strokeStyle = 'rgba(15,23,42,0.75)';
            ctx.lineWidth = 0.65;
            ctx.stroke();
            ctx.restore();
          }
          if (overlayId === 'flow' && z === 0) {
            const idx = tileIndex(x, y);
            drawFlowArrow(ctx, p.sx, p.sy, world.flowField.dirX[idx], world.flowField.dirY[idx], camera.zoom);
          }
        }

        const isHovered = meta.hoveredTile && meta.hoveredTile.x === x && meta.hoveredTile.y === y && meta.hoveredTile.z === z;
        const isSelected = meta.selectedTile && meta.selectedTile.x === x && meta.selectedTile.y === y && meta.selectedTile.z === z;
        if (isHovered || isSelected) {
          ctx.strokeStyle = isSelected ? '#facc15' : '#38bdf8';
          ctx.lineWidth = (isSelected ? 2.4 : 1.7) * Math.max(0.8, camera.zoom);
          traceDiamond(ctx, p.sx, p.sy, hw * 0.96, hh * 0.96);
          ctx.stroke();
        }

        const struct = structByKey.get(`${z}:${x},${y}`);
        if (struct) {
          drawStructure(ctx, sprites, state, struct, towerByStructId.get(struct.id), p.sx, p.sy, camera.zoom, animTime, overlayId, preset);
        }
      }
    }

    if (z === -1) {
      drawEnemies(ctx, state, sprites, -1, width, height, xray, animTime, preset);
    }
    if (z === 0) {
      drawBeltItems(ctx, state, sprites, width, height, xray);
      drawPowerLinks(ctx, state, width, height, xray);
      drawNeutrals(ctx, state, sprites, width, height, xray, animTime);
      drawEnemies(ctx, state, sprites, 0, width, height, xray, animTime, preset);
      drawProjectiles(ctx, state, sprites, width, height, xray, preset);
      drawChemistryEffects(ctx, state, sprites, width, height, xray, preset);
      drawParticles(ctx, state, width, height, xray);
      drawMobileStaff(ctx, state, sprites, width, height, xray);
      drawPlanningQueue(ctx, state, width, height, xray);
      drawBuildPreview(ctx, state, width, height, xray);
      for (const sp of hq.spawns) {
        drawSpawnPortal(ctx, sprites, sp, world, camera, width, height, animTime, xray, preset);
      }
    }
    if (z === 2) {
      drawDrones(ctx, state, sprites, width, height, xray, preset);
      drawEnemies(ctx, state, sprites, 2, width, height, xray, animTime, preset);
    }

    ctx.restore();
  }

  ctx.restore(); // End micro camera shake offset

  // Half-resolution offscreen lightmap & atmospheric washes
  if (preset.lightmap && sprites) {
    renderLightmapPass(ctx, sprites, state, width, height, xray, animTime, overlayId);
  } else {
    const nightDarkness = clamp((0.68 - sun) * 0.42, 0, 0.34);
    if (nightDarkness > 0.01 && overlayId === 'standard') {
      ctx.fillStyle = `rgba(7,12,26,${nightDarkness})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  const wDef = WEATHER_TYPES[world.weather.type];
  if (world.weather.type === 'fog') {
    ctx.fillStyle = 'rgba(203,213,225,0.14)';
    ctx.fillRect(0, 0, width, height);
  } else if (world.weather.type === 'acid_rain') {
    ctx.fillStyle = 'rgba(132,204,22,0.08)';
    ctx.fillRect(0, 0, width, height);
  } else if (world.weather.type === 'solar_flare') {
    const pulse = 0.06 + Math.sin(animTime * 7) * 0.03;
    ctx.fillStyle = `rgba(244,63,94,${pulse})`;
    ctx.fillRect(0, 0, width, height);
  }

  drawWeatherParticles(ctx, state, width, height, animTime, preset);

  if (meta.planningMode) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56,189,248,0.65)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(4, 4, width - 8, height - 8);
    ctx.restore();
  }

  if (wDef && wDef.id !== 'clear') {
    ctx.save();
    ctx.fillStyle = 'rgba(11,15,20,0.84)';
    ctx.strokeStyle = wDef.color;
    ctx.lineWidth = 1;
    ctx.fillRect(8, 38, 168, 22);
    ctx.strokeRect(8, 38, 168, 22);
    ctx.fillStyle = wDef.color;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(t('rnd.wx', 'WX: {label}', { label: td('weather', wDef.id, 'label', wDef.label).toUpperCase() }), 16, 53);
    ctx.restore();
  }

  drawOverlayLegend(ctx, state, width, height);

  // Record frame draw timing & rolling FPS
  const now = performance.now();
  const drawMs = now - tStart;
  perfStats.lastDrawMs = drawMs;
  perfStats.avgDrawMs = perfStats.avgDrawMs * 0.9 + drawMs * 0.1;
  if (perfStats.lastFrameAt > 0) {
    const frameDt = Math.max(0.001, (now - perfStats.lastFrameAt) / 1000);
    const instFps = Math.min(120, 1 / frameDt);
    perfStats.fps = perfStats.fps * 0.9 + instFps * 0.1;
  }
  perfStats.lastFrameAt = now;
}
