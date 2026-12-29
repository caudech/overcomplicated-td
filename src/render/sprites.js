// src/render/sprites.js — Pre-baked procedural isometric tile stamps, additive glow sprites, and incremental Z=0 terrain cache.
// Pure HTML5 Canvas 2D, zero external assets, zero ctx.shadowBlur.
import {
  ELEVATION_PX,
  GRID_SIZE,
  ISO_TILE_H,
  ISO_TILE_W
} from '../config/data.js';
import { getTile, tileIndex } from '../sim/world.js';

// Muted industrial slate/olive/concrete palette so belts, casings, coolant, miasma, and faults pop.
export const MUTED_SURFACES = {
  soil: { top: '#4a5343', left: '#343b2f', right: '#272d23' },
  mud: { top: '#463f33', left: '#312b22', right: '#241f18' },
  gravel: { top: '#586069', left: '#3f464e', right: '#31363d' },
  concrete: { top: '#68717a', left: '#4c545c', right: '#3b4249' },
  asphalt: { top: '#313740', left: '#22272e', right: '#181c22' },
  water: { top: '#254c61', left: '#1a3848', right: '#122834' },
  ice: { top: '#7e9fb3', left: '#5c7a8c', right: '#476070' },
  crater: { top: '#36312d', left: '#26221f', right: '#1b1816' },
  // Foundations (rendered over Z=0 tile top when present)
  wood: { top: '#5c4936', left: '#423325', right: '#30251a' },
  wet_concrete: { top: '#4f5a63', left: '#3a424a', right: '#2d343b' },
  cured_concrete: { top: '#6f7882', left: '#505861', right: '#3e454d' },
  reinforced_steel: { top: '#4b5663', left: '#353e48', right: '#282f37' },
  titanium: { top: '#5f6f7e', left: '#43505c', right: '#333e48' },
  shock_mounted: { top: '#4e5964', left: '#363f47', right: '#293037' },
  // Subterranean Z=-1 recessed blueprint tones
  bedrock: { top: '#1d242e', left: '#131820', right: '#0d1117' },
  dirt: { top: '#2b2824', left: '#1e1c19', right: '#151311' },
  conduit_trench: { top: '#22313f', left: '#16212b', right: '#0f171f' },
  geothermal_vent: { top: '#4b2a1e', left: '#331c14', right: '#24130e' },
  water_main: { top: '#18384c', left: '#112736', right: '#0b1b26' },
  // Elevated Z=+1 industrial truss decks
  scaffolding: { top: '#4f5b69', left: '#36404b', right: '#262e36' },
  bridge_span: { top: '#5c6672', left: '#3f4852', right: '#2d343c' },
  sniper_deck: { top: '#4c5e6c', left: '#35434e', right: '#253038' },
  conveyor_bridge: { top: '#525c68', left: '#3a424c', right: '#2a3038' }
};

const STAMP_SCALE = 2;
const STAMP_W = ISO_TILE_W * STAMP_SCALE; // 104
const STAMP_H = ISO_TILE_H * STAMP_SCALE; // 52

const CACHE_W = GRID_SIZE * ISO_TILE_W + 140; // 1388
const CACHE_H = GRID_SIZE * ISO_TILE_H + 220; // 844
const CACHE_ORIGIN_X = CACHE_W * 0.5;
const CACHE_ORIGIN_Y = CACHE_H * 0.5 + 16;

let spritesInstance = null;
let terrainCache = {
  canvas: null,
  ctx: null,
  width: CACHE_W,
  height: CACHE_H,
  originX: CACHE_ORIGIN_X,
  originY: CACHE_ORIGIN_Y,
  worldKey: '',
  signatures: new Array(GRID_SIZE * GRID_SIZE).fill(''),
  fullBakeCount: 0,
  dirtyTileUpdates: 0
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function traceDiamond(ctx, cx, cy, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
}

function bakeSurfaceStamp(surfaceId, seed = 101) {
  const def = MUTED_SURFACES[surfaceId] || MUTED_SURFACES.soil;
  const c = makeCanvas(STAMP_W, STAMP_H);
  const ctx = c.getContext('2d');
  const cx = STAMP_W * 0.5;
  const cy = STAMP_H * 0.5;
  const hw = STAMP_W * 0.5;
  const hh = STAMP_H * 0.5;
  const rng = mulberry32(seed);

  ctx.save();
  traceDiamond(ctx, cx, cy, hw, hh);
  ctx.clip();

  // Subtle directional gradient across top face (lit from top-left)
  const baseGrad = ctx.createLinearGradient(0, 0, STAMP_W, STAMP_H);
  baseGrad.addColorStop(0, def.top);
  baseGrad.addColorStop(1, def.left);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, STAMP_W, STAMP_H);

  // Per-material procedural micro-texture
  if (surfaceId === 'soil') {
    for (let i = 0; i < 65; i++) {
      const px = rng() * STAMP_W;
      const py = rng() * STAMP_H;
      const r = 1 + rng() * 2.6;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(30,36,24,0.28)' : 'rgba(116,130,96,0.2)';
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.4, r * 0.7, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (surfaceId === 'mud') {
    for (let i = 0; i < 42; i++) {
      const px = rng() * STAMP_W;
      const py = rng() * STAMP_H;
      ctx.fillStyle = rng() > 0.35 ? 'rgba(26,22,16,0.34)' : 'rgba(120,108,88,0.22)';
      ctx.beginPath();
      ctx.ellipse(px, py, 2 + rng() * 5, 1 + rng() * 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(150,175,185,0.12)';
    ctx.beginPath();
    ctx.ellipse(cx - 10, cy + 2, 16, 6, -0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (surfaceId === 'gravel') {
    for (let i = 0; i < 95; i++) {
      const px = rng() * STAMP_W;
      const py = rng() * STAMP_H;
      const tone = 85 + Math.floor(rng() * 75);
      ctx.fillStyle = `rgba(${tone},${tone + 4},${tone + 8},0.28)`;
      ctx.fillRect(px, py, 2 + rng() * 2.2, 1.4 + rng() * 1.6);
    }
  } else if (surfaceId === 'concrete' || surfaceId === 'cured_concrete') {
    for (let i = 0; i < 85; i++) {
      const px = rng() * STAMP_W;
      const py = rng() * STAMP_H;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.11)';
      ctx.fillRect(px, py, 1.6, 1.6);
    }
    // Expansion joints aligned with isometric axes
    ctx.strokeStyle = 'rgba(20,28,38,0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.5, cy - hh * 0.5);
    ctx.lineTo(cx + hw * 0.5, cy + hh * 0.5);
    ctx.moveTo(cx + hw * 0.5, cy - hh * 0.5);
    ctx.lineTo(cx - hw * 0.5, cy + hh * 0.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(226,232,240,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.5 + 1.5, cy - hh * 0.5);
    ctx.lineTo(cx + hw * 0.5 + 1.5, cy + hh * 0.5);
    ctx.stroke();
  } else if (surfaceId === 'wet_concrete') {
    for (let i = 0; i < 55; i++) {
      const px = rng() * STAMP_W;
      const py = rng() * STAMP_H;
      ctx.fillStyle = 'rgba(15,23,42,0.18)';
      ctx.beginPath();
      ctx.arc(px, py, 2 + rng() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Trowel swirl sheen
    ctx.strokeStyle = 'rgba(186,230,253,0.15)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx - 8, cy, 18, 0.2, 2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 10, cy + 4, 14, 3.3, 5.6);
    ctx.stroke();
  } else if (surfaceId === 'asphalt') {
    for (let i = 0; i < 110; i++) {
      const px = rng() * STAMP_W;
      const py = rng() * STAMP_H;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(200,210,220,0.06)' : 'rgba(0,0,0,0.24)';
      ctx.fillRect(px, py, 1.8, 1.4);
    }
    // Muted hazard-worn road center dash
    ctx.strokeStyle = 'rgba(202,168,54,0.34)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.24, cy - hh * 0.24);
    ctx.lineTo(cx + hw * 0.24, cy + hh * 0.24);
    ctx.stroke();
  } else if (surfaceId === 'reinforced_steel' || surfaceId === 'titanium') {
    // Brushed metallic crosshatch
    ctx.strokeStyle = surfaceId === 'titanium' ? 'rgba(226,232,240,0.13)' : 'rgba(203,213,225,0.09)';
    ctx.lineWidth = 1.2;
    for (let i = -STAMP_W; i < STAMP_W; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + STAMP_H * 2, STAMP_H);
      ctx.stroke();
    }
    // Inner bevel frame + rivets
    ctx.strokeStyle = 'rgba(15,23,42,0.42)';
    ctx.lineWidth = 2;
    traceDiamond(ctx, cx, cy, hw * 0.78, hh * 0.78);
    ctx.stroke();
    ctx.fillStyle = surfaceId === 'titanium' ? 'rgba(226,232,240,0.55)' : 'rgba(148,163,184,0.45)';
    const pts = [
      [cx, cy - hh * 0.66],
      [cx + hw * 0.66, cy],
      [cx, cy + hh * 0.66],
      [cx - hw * 0.66, cy]
    ];
    for (const [rx, ry] of pts) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (surfaceId === 'wood') {
    ctx.strokeStyle = 'rgba(30,20,12,0.42)';
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - hw, cy + i * 7 - hh * 0.45);
      ctx.lineTo(cx + hw, cy + i * 7 + hh * 0.45);
      ctx.stroke();
    }
  } else if (surfaceId === 'shock_mounted') {
    ctx.strokeStyle = 'rgba(20,26,34,0.65)';
    ctx.lineWidth = 3;
    traceDiamond(ctx, cx, cy, hw * 0.82, hh * 0.82);
    ctx.stroke();
    ctx.fillStyle = '#d97706';
    const corners = [
      [cx - hw * 0.42, cy],
      [cx + hw * 0.42, cy],
      [cx, cy - hh * 0.42],
      [cx, cy + hh * 0.42]
    ];
    for (const [bx, by] of corners) {
      ctx.fillRect(bx - 3.5, by - 2.5, 7, 5);
    }
  } else if (surfaceId === 'water') {
    for (let i = 0; i < 12; i++) {
      const py = 8 + i * 3.5;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(12,35,48,0.2)' : 'rgba(125,211,252,0.08)';
      ctx.fillRect(0, py, STAMP_W, 2);
    }
  } else if (surfaceId === 'ice') {
    // Diagonal specular ice streaks
    ctx.strokeStyle = 'rgba(224,242,254,0.45)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy + 12);
    ctx.lineTo(cx + 6, cy - 18);
    ctx.moveTo(cx - 8, cy + 20);
    ctx.lineTo(cx + 28, cy - 10);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 16);
    ctx.lineTo(cx + 14, cy - 12);
    ctx.stroke();
  } else if (surfaceId === 'crater') {
    // Layered earthen blast rim
    ctx.fillStyle = 'rgba(84,72,62,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, hw * 0.72, hh * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    // Deep scorched interior
    const pitGrad = ctx.createRadialGradient(cx, cy + 2, 4, cx, cy, hw * 0.56);
    pitGrad.addColorStop(0, 'rgba(10,9,8,0.92)');
    pitGrad.addColorStop(0.65, 'rgba(28,24,20,0.82)');
    pitGrad.addColorStop(1, 'rgba(72,60,50,0.2)');
    ctx.fillStyle = pitGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, hw * 0.56, hh * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    // Radial blast cracks
    ctx.strokeStyle = 'rgba(15,12,10,0.65)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + rng() * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * hw * 0.35, cy + Math.sin(a) * hh * 0.35);
      ctx.lineTo(cx + Math.cos(a) * hw * 0.78, cy + Math.sin(a) * hh * 0.78);
      ctx.stroke();
    }
  } else if (surfaceId === 'bedrock' || surfaceId === 'dirt' || surfaceId === 'conduit_trench' || surfaceId === 'geothermal_vent' || surfaceId === 'water_main') {
    // Blueprint grid grain on subterranean layer
    ctx.strokeStyle = 'rgba(56,189,248,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.5, cy - hh * 0.5);
    ctx.lineTo(cx + hw * 0.5, cy + hh * 0.5);
    ctx.moveTo(cx + hw * 0.5, cy - hh * 0.5);
    ctx.lineTo(cx - hw * 0.5, cy + hh * 0.5);
    ctx.stroke();
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(rng() * STAMP_W, rng() * STAMP_H, 2, 2);
    }
  } else {
    // Elevated truss / decking lines
    ctx.strokeStyle = 'rgba(226,232,240,0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.65, cy);
    ctx.lineTo(cx + hw * 0.65, cy);
    ctx.moveTo(cx, cy - hh * 0.65);
    ctx.lineTo(cx, cy + hh * 0.65);
    ctx.stroke();
  }

  ctx.restore();
  return c;
}

function bakeGlowSprite(innerRgba, midRgba, size = 96) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.38, midRgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function bakeContactShadow() {
  const c = makeCanvas(64, 32);
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.translate(32, 16);
  ctx.scale(1, 0.5);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
  g.addColorStop(0, 'rgba(2,6,14,0.62)');
  g.addColorStop(0.65, 'rgba(2,6,14,0.28)');
  g.addColorStop(1, 'rgba(2,6,14,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return c;
}

function bakeHazardStrip() {
  const c = makeCanvas(64, 16);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, 64, 16);
  ctx.fillStyle = '#eab308';
  for (let x = -16; x < 80; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 8, 0);
    ctx.lineTo(x + 2, 16);
    ctx.lineTo(x - 6, 16);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

export function initSprites() {
  if (spritesInstance) return spritesInstance;
  if (typeof document === 'undefined') return null;

  const stamps = {};
  const soilVariants = [
    bakeSurfaceStamp('soil', 101),
    bakeSurfaceStamp('soil', 202),
    bakeSurfaceStamp('soil', 303)
  ];
  for (const key of Object.keys(MUTED_SURFACES)) {
    stamps[key] = bakeSurfaceStamp(key, 400 + key.length * 37);
  }

  const glows = {
    amber: bakeGlowSprite('rgba(255,235,150,0.85)', 'rgba(245,158,11,0.34)'),
    orange: bakeGlowSprite('rgba(255,210,140,0.9)', 'rgba(249,115,22,0.36)'),
    cyan: bakeGlowSprite('rgba(210,250,255,0.82)', 'rgba(34,211,238,0.3)'),
    crimson: bakeGlowSprite('rgba(255,190,200,0.85)', 'rgba(244,63,94,0.34)'),
    lime: bakeGlowSprite('rgba(230,255,180,0.8)', 'rgba(132,204,22,0.28)'),
    white: bakeGlowSprite('rgba(255,255,255,0.9)', 'rgba(226,232,240,0.32)')
  };

  const lightPunch = bakeGlowSprite('rgba(255,255,255,1.0)', 'rgba(255,255,255,0.42)', 128);
  const contactShadow = bakeContactShadow();
  const hazardStrip = bakeHazardStrip();

  spritesInstance = { stamps, soilVariants, glows, lightPunch, contactShadow, hazardStrip };
  return spritesInstance;
}

export function getSprites() {
  return spritesInstance || initSprites();
}

function getTileSignature(tile) {
  const cureB = tile.foundation === 'wet_concrete' ? Math.round((tile.cureProgress || 0) * 8) : 0;
  const coolB = Math.round((tile.coolantPuddle || 0) * 8);
  const iceB = Math.round((tile.ice || 0) * 4);
  const oilB = Math.round((tile.oil || 0) * 6);
  const acidB = Math.round((tile.acid || 0) * 6);
  return `${tile.surface}|${tile.elevation}|${tile.foundation || ''}|${cureB}|${tile.craterDepth || 0}|${coolB}|${iceB}|${tile.foundationCracked ? 1 : 0}|${oilB}|${acidB}`;
}

function getTileStamp(sprites, tile) {
  if (tile.foundation && sprites.stamps[tile.foundation]) {
    if (tile.foundation === 'wet_concrete' && (tile.cureProgress || 0) >= 0.99) {
      return sprites.stamps.cured_concrete;
    }
    return sprites.stamps[tile.foundation];
  }
  if (tile.surface === 'soil') {
    return sprites.soilVariants[(tile.x * 7 + tile.y * 13) % sprites.soilVariants.length];
  }
  return sprites.stamps[tile.surface] || sprites.stamps.soil;
}

function getTileTone(tile) {
  if (tile.foundation && MUTED_SURFACES[tile.foundation]) {
    if (tile.foundation === 'wet_concrete' && (tile.cureProgress || 0) >= 0.99) {
      return MUTED_SURFACES.cured_concrete;
    }
    return MUTED_SURFACES[tile.foundation];
  }
  return MUTED_SURFACES[tile.surface] || MUTED_SURFACES.soil;
}

function drawCachedZ0Tile(ctx, sprites, world, tile) {
  const hw = ISO_TILE_W * 0.5;
  const hh = ISO_TILE_H * 0.5;
  const cx = CACHE_ORIGIN_X + (tile.x - tile.y) * hw;
  const cy = CACHE_ORIGIN_Y + (tile.x + tile.y - (GRID_SIZE - 1)) * hh - tile.elevation * ELEVATION_PX;
  const depthPx = (tile.elevation + 1) * ELEVATION_PX;
  const tone = getTileTone(tile);

  // Shaded side skirts (left receives dim sky bounce, right sits in shadow)
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx, cy + hh + depthPx);
  ctx.lineTo(cx - hw, cy + depthPx);
  ctx.closePath();
  ctx.fillStyle = tone.left;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx, cy + hh + depthPx);
  ctx.lineTo(cx + hw, cy + depthPx);
  ctx.closePath();
  ctx.fillStyle = tone.right;
  ctx.fill();

  // Subtle horizontal concrete/earth strata lines on elevated skirts
  if (tile.elevation > 0) {
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 0.8;
    for (let lvl = 1; lvl <= tile.elevation; lvl++) {
      const ly = lvl * ELEVATION_PX;
      ctx.beginPath();
      ctx.moveTo(cx - hw, cy + ly);
      ctx.lineTo(cx, cy + hh + ly);
      ctx.lineTo(cx + hw, cy + ly);
      ctx.stroke();
    }
  }

  // Textured diamond top stamp
  const stamp = getTileStamp(sprites, tile);
  ctx.drawImage(stamp, cx - hw, cy - hh, ISO_TILE_W, ISO_TILE_H);

  // Ice glaze overlay when surface is chilled/frozen
  if (tile.surface !== 'ice' && (tile.ice || 0) > 0.35) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.65, tile.ice * 0.65);
    ctx.drawImage(sprites.stamps.ice, cx - hw, cy - hh, ISO_TILE_W, ISO_TILE_H);
    ctx.restore();
  }

  // Static oil, acid, and coolant leak bases
  if ((tile.oil || 0) > 0.05) {
    ctx.fillStyle = `rgba(18,16,14,${Math.min(0.82, 0.42 + tile.oil * 0.4)})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, hw * 0.56, hh * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if ((tile.acid || 0) > 0.05) {
    ctx.fillStyle = `rgba(132,204,22,${Math.min(0.75, 0.28 + tile.acid * 0.48)})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, hw * 0.5, hh * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,249,157,0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  if ((tile.coolantPuddle || 0) > 0.02) {
    const a = Math.min(0.8, 0.28 + tile.coolantPuddle * 0.5);
    ctx.fillStyle = `rgba(34,211,238,${a})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, hw * (0.34 + tile.coolantPuddle * 0.3), hh * (0.34 + tile.coolantPuddle * 0.3), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(186,230,253,${a})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Foundation bevel rim and cracks
  if (tile.foundation) {
    ctx.strokeStyle = tile.foundation === 'titanium' ? 'rgba(224,242,254,0.65)' : 'rgba(226,232,240,0.4)';
    ctx.lineWidth = 1.1;
    traceDiamond(ctx, cx, cy, hw * 0.84, hh * 0.84);
    ctx.stroke();
  }
  if (tile.foundationCracked) {
    ctx.strokeStyle = 'rgba(15,10,8,0.88)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 3);
    ctx.lineTo(cx - 2, cy + 1);
    ctx.lineTo(cx + 4, cy - 4);
    ctx.lineTo(cx + 12, cy + 3);
    ctx.moveTo(cx - 2, cy + 1);
    ctx.lineTo(cx - 4, cy + 6);
    ctx.stroke();
  }

  // Crisp subtle seam + beveled top-left rim highlight
  traceDiamond(ctx, cx, cy, hw, hh);
  ctx.strokeStyle = 'rgba(10,15,24,0.36)';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(226,232,240,0.18)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx - hw + 0.8, cy - 0.3);
  ctx.lineTo(cx, cy - hh + 0.6);
  ctx.lineTo(cx + hw - 0.8, cy - 0.3);
  ctx.stroke();

  // Faint crease Ambient Occlusion along elevation step-downs
  const backLeft = tile.x > 0 ? getTile(world, tile.x - 1, tile.y, 0) : null;
  const backRight = tile.y > 0 ? getTile(world, tile.x, tile.y - 1, 0) : null;
  if (backLeft && backLeft.elevation > tile.elevation) {
    ctx.strokeStyle = 'rgba(4,8,16,0.44)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy);
    ctx.lineTo(cx, cy - hh);
    ctx.stroke();
  }
  if (backRight && backRight.elevation > tile.elevation) {
    ctx.strokeStyle = 'rgba(4,8,16,0.44)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.stroke();
  }
}

export function invalidateTerrainCache() {
  terrainCache.worldKey = '';
  terrainCache.signatures.fill('');
}

export function syncTerrainCache(world, worldKey) {
  const sprites = getSprites();
  if (!sprites) return null;

  if (!terrainCache.canvas) {
    terrainCache.canvas = makeCanvas(CACHE_W, CACHE_H);
    terrainCache.ctx = terrainCache.canvas.getContext('2d');
  }

  const layer0 = world.layers[1];
  const ctx = terrainCache.ctx;
  const needFull = terrainCache.worldKey !== worldKey;
  const dirtyIndices = [];

  if (!needFull) {
    for (let i = 0; i < layer0.length; i++) {
      const sig = getTileSignature(layer0[i]);
      if (sig !== terrainCache.signatures[i]) {
        dirtyIndices.push(i);
        terrainCache.signatures[i] = sig;
      }
    }
    if (dirtyIndices.length === 0) return terrainCache;
  }

  if (needFull || dirtyIndices.length > 24) {
    ctx.clearRect(0, 0, CACHE_W, CACHE_H);
    for (let sum = 0; sum <= (GRID_SIZE - 1) * 2; sum++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const y = sum - x;
        if (y < 0 || y >= GRID_SIZE) continue;
        const idx = tileIndex(x, y);
        const tile = layer0[idx];
        terrainCache.signatures[idx] = getTileSignature(tile);
        drawCachedZ0Tile(ctx, sprites, world, tile);
      }
    }
    terrainCache.worldKey = worldKey;
    terrainCache.fullBakeCount += 1;
    return terrainCache;
  }

  // Compute union dirty rectangle padded for tile size and elevation extrusion
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const hw = ISO_TILE_W * 0.5;
  const hh = ISO_TILE_H * 0.5;
  for (const idx of dirtyIndices) {
    const t = layer0[idx];
    const cx = CACHE_ORIGIN_X + (t.x - t.y) * hw;
    const cy = CACHE_ORIGIN_Y + (t.x + t.y - (GRID_SIZE - 1)) * hh - t.elevation * ELEVATION_PX;
    minX = Math.min(minX, cx - hw - 10);
    maxX = Math.max(maxX, cx + hw + 10);
    minY = Math.min(minY, cy - hh - ELEVATION_PX * 4 - 8);
    maxY = Math.max(maxY, cy + hh + ELEVATION_PX * 5 + 8);
  }
  minX = Math.max(0, Math.floor(minX));
  minY = Math.max(0, Math.floor(minY));
  maxX = Math.min(CACHE_W, Math.ceil(maxX));
  maxY = Math.min(CACHE_H, Math.ceil(maxY));

  ctx.save();
  ctx.beginPath();
  ctx.rect(minX, minY, maxX - minX, maxY - minY);
  ctx.clip();
  ctx.clearRect(minX, minY, maxX - minX, maxY - minY);

  for (let sum = 0; sum <= (GRID_SIZE - 1) * 2; sum++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const y = sum - x;
      if (y < 0 || y >= GRID_SIZE) continue;
      const t = layer0[tileIndex(x, y)];
      const cx = CACHE_ORIGIN_X + (x - y) * hw;
      const cy = CACHE_ORIGIN_Y + (x + y - (GRID_SIZE - 1)) * hh - t.elevation * ELEVATION_PX;
      if (cx + hw < minX || cx - hw > maxX || cy + hh + ELEVATION_PX * 4 < minY || cy - hh > maxY) {
        continue;
      }
      drawCachedZ0Tile(ctx, sprites, world, t);
    }
  }
  ctx.restore();
  terrainCache.dirtyTileUpdates += dirtyIndices.length;
  return terrainCache;
}

export function getTerrainCacheInfo() {
  return {
    fullBakeCount: terrainCache.fullBakeCount,
    dirtyTileUpdates: terrainCache.dirtyTileUpdates,
    width: terrainCache.width,
    height: terrainCache.height
  };
}
