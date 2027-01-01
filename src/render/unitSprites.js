// src/render/unitSprites.js — Pure procedural Canvas 2D isometric sprites for all moving & world entities:
// 6 enemy archetypes (+ 7 adaptation overlays & shield/armor bars), 5 neutral entities,
// Z+2 delivery drones, 18 belt item glyphs, 12 ammo projectile styles, 6 staff roles, and Z=0 waste props.
// Zero external images, zero ctx.shadowBlur, respects Graphics Quality presets.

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

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function drawGlowSafe(ctx, sprites, colorKey, x, y, radius, alpha, preset) {
  if (!preset?.additiveGlows || !sprites?.glows?.[colorKey] || alpha <= 0.01 || radius <= 1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(sprites.glows[colorKey], x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawShadowSafe(ctx, sprites, x, y, rx, ry, alpha = 0.65) {
  if (sprites?.contactShadow) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprites.contactShadow, x - rx, y - ry, rx * 2, ry * 2);
    ctx.restore();
    return;
  }
  ctx.fillStyle = `rgba(0,0,0,${alpha * 0.45})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawIsoBox(ctx, cx, cy, w, d, h, topCol, leftCol, rightCol, outline = 'rgba(15,23,42,0.5)') {
  const hw = w * 0.5;
  const hh = d * 0.5;
  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.moveTo(cx, cy - h - hh);
  ctx.lineTo(cx + hw, cy - h);
  ctx.lineTo(cx, cy - h + hh);
  ctx.lineTo(cx - hw, cy - h);
  ctx.closePath();
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }
  ctx.fillStyle = leftCol;
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy - h);
  ctx.lineTo(cx, cy - h + hh);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rightCol;
  ctx.beginPath();
  ctx.moveTo(cx + hw, cy - h);
  ctx.lineTo(cx, cy - h + hh);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx + hw, cy);
  ctx.closePath();
  ctx.fill();
}

function screenHeading(dx = 1, dy = 0) {
  const sx = dx - dy;
  const sy = (dx + dy) * 0.5;
  const len = Math.hypot(sx, sy);
  if (len < 0.001) return { ux: 1, uy: 0, ang: 0 };
  return { ux: sx / len, uy: sy / len, ang: Math.atan2(sy, sx) };
}

// === BELT ITEM GLYPHS (18 types) ===
export function drawBeltItemGlyph(ctx, itemType, x, y, z, animTime = 0, scale = 1) {
  const col = ITEM_COLORS[itemType] || '#e2e8f0';
  const s = Math.max(0.65, z * scale);

  switch (itemType) {
    case 'iron_ore':
    case 'copper_ore':
    case 'coal': {
      // Angular jagged mineral nugget
      ctx.fillStyle = col;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(0.6, 0.8 * s);
      ctx.beginPath();
      ctx.moveTo(x - 4.2 * s, y + 1.2 * s);
      ctx.lineTo(x - 2.6 * s, y - 3.6 * s);
      ctx.lineTo(x + 1.8 * s, y - 4.0 * s);
      ctx.lineTo(x + 4.4 * s, y - 0.2 * s);
      ctx.lineTo(x + 2.1 * s, y + 3.0 * s);
      ctx.lineTo(x - 2.2 * s, y + 3.2 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.beginPath();
      ctx.moveTo(x - 2.2 * s, y - 2.8 * s);
      ctx.lineTo(x + 1.1 * s, y - 3.1 * s);
      ctx.lineTo(x + 0.4 * s, y - 0.6 * s);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'iron_ingot':
    case 'copper_ingot': {
      // Beveled trapezoidal metal bar
      const top = itemType === 'copper_ingot' ? '#fdba74' : '#f8fafc';
      const side = itemType === 'copper_ingot' ? '#c2410c' : '#64748b';
      drawIsoBox(ctx, x, y + 2 * s, 9 * s, 4.5 * s, 3.6 * s, top, col, side, '#0f172a');
      break;
    }
    case 'diesel_fuel': {
      // Green jerrycan
      drawIsoBox(ctx, x, y + 2.5 * s, 6.5 * s, 4.2 * s, 6.2 * s, '#a3e635', '#65a30d', '#3f6212', '#0f172a');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 1.5 * s, y - 4.5 * s, 3 * s, 1.3 * s);
      break;
    }
    case 'acid': {
      // Bubbling lime glass vial
      ctx.fillStyle = '#a3e635';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(0.6, 0.8 * s);
      ctx.beginPath();
      ctx.ellipse(x, y - 0.5 * s, 2.8 * s, 3.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ecfccb';
      ctx.fillRect(x - 1.2 * s, y - 5.2 * s, 2.4 * s, 1.6 * s);
      break;
    }
    case 'cryo': {
      // Frosted cyan cryo capsule
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = Math.max(0.6, 0.8 * s);
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x - 3 * s, y - 4 * s, 6 * s, 7 * s, 2 * s) : ctx.rect(x - 3 * s, y - 4 * s, 6 * s, 7 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(x - 2 * s, y - 1 * s, 4 * s, 1.5 * s);
      break;
    }
    case 'emp': {
      // Blue capacitor cell with lightning stripe
      drawIsoBox(ctx, x, y + 2 * s, 6.8 * s, 4 * s, 5.2 * s, '#93c5fd', '#2563eb', '#1e3a8a', '#0f172a');
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x - 0.8 * s, y - 2.6 * s, 1.6 * s, 3.4 * s);
      break;
    }
    case 'antimatter': {
      // Pulsing crimson containment sphere in cage
      const p = 0.7 + Math.sin(animTime * 9) * 0.3;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(x, y - 1 * s, 4.4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(244,63,94,${p})`;
      ctx.beginPath();
      ctx.arc(x, y - 1 * s, 3.0 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe4e6';
      ctx.beginPath();
      ctx.arc(x - 0.8 * s, y - 1.8 * s, 1.1 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      // Crisp ammo crate / cartridge shell with color-coded band
      drawIsoBox(ctx, x, y + 2 * s, 7.6 * s, 4.4 * s, 4.8 * s, col, '#475569', '#1e293b', '#0f172a');
      ctx.fillStyle = col;
      ctx.fillRect(x - 2.4 * s, y - 1.6 * s, 4.8 * s, 1.5 * s);
      break;
    }
  }
}

export function drawBeltItemSprite(ctx, sprites, item, p, z, animTime) {
  const r = Math.max(2.5, 4.2 * z);
  drawShadowSafe(ctx, sprites, p.sx, p.sy - 3.5 * z, r * 1.4, r * 0.68, 0.55);
  drawBeltItemGlyph(ctx, item.itemType, p.sx, p.sy - 6.5 * z, z, animTime, 1);
}

// === Z+2 DELIVERY DRONES ===
export function drawDroneSprite(ctx, sprites, d, pa, pg, z, animTime, preset) {
  // Offset altitude drop shadow on Z=0
  drawShadowSafe(ctx, sprites, pg.sx + 6 * z, pg.sy + 3 * z, 11.5 * z, 5.8 * z, 0.52);

  // Thin dashed plumb line connecting Z=+2 to Z=0 footprint
  ctx.strokeStyle = d.state === 'disabled' ? 'rgba(244,63,94,0.34)' : 'rgba(56,189,248,0.34)';
  ctx.lineWidth = 0.9;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(pg.sx, pg.sy);
  ctx.lineTo(pa.sx, pa.sy);
  ctx.stroke();
  ctx.setLineDash([]);

  if (d.state !== 'disabled') {
    drawGlowSafe(ctx, sprites, 'cyan', pa.sx, pa.sy, 13 * z, 0.28, preset);
  } else {
    drawGlowSafe(ctx, sprites, 'crimson', pa.sx, pa.sy, 11 * z, 0.35, preset);
  }

  // Underslung cargo payload
  if (d.payload) {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(0.7, 1 * z);
    ctx.beginPath();
    ctx.moveTo(pa.sx, pa.sy + 1 * z);
    ctx.lineTo(pa.sx, pa.sy + 5.5 * z);
    ctx.stroke();
    drawBeltItemGlyph(ctx, d.payload.itemType, pa.sx, pa.sy + 7 * z, z, animTime, 0.72);
  }

  // Quadcopter X-frame arms
  const armOffsets = [
    [-8, -4], [8, -4], [-8, 4], [8, 4]
  ];
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(1.2, 1.8 * z);
  for (const [ax, ay] of armOffsets) {
    ctx.beginPath();
    ctx.moveTo(pa.sx, pa.sy);
    ctx.lineTo(pa.sx + ax * z, pa.sy + ay * z);
    ctx.stroke();

    // Corner motor pod & spinning rotor disc
    const rx = pa.sx + ax * z;
    const ry = pa.sy + ay * z;
    ctx.strokeStyle = d.state === 'disabled' ? 'rgba(244,63,94,0.45)' : 'rgba(224,242,254,0.72)';
    ctx.lineWidth = Math.max(0.8, 1.1 * z);
    ctx.beginPath();
    ctx.ellipse(rx, ry - 0.8 * z, 4.2 * z, 2.0 * z, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (d.state !== 'disabled') {
      const rp = (d.rotorPhase || animTime * 22) + ax;
      const bx = Math.cos(rp) * 3.8 * z;
      const by = Math.sin(rp) * 1.7 * z;
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = Math.max(0.8, 1.1 * z);
      ctx.beginPath();
      ctx.moveTo(rx - bx, ry - 0.8 * z - by);
      ctx.lineTo(rx + bx, ry - 0.8 * z + by);
      ctx.stroke();
    }
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(1.2, 1.8 * z);
  }

  // Central fuselage hub
  drawIsoBox(ctx, pa.sx, pa.sy + 1.8 * z, 10 * z, 5.2 * z, 4.0 * z, d.state === 'disabled' ? '#f43f5e' : '#38bdf8', '#0284c7', '#0f172a');
  // Front status LED
  ctx.fillStyle = d.state === 'disabled' ? '#fda4af' : '#facc15';
  ctx.beginPath();
  ctx.arc(pa.sx + 2.2 * z, pa.sy - 0.5 * z, 1.2 * z, 0, Math.PI * 2);
  ctx.fill();

  // Battery gauge bar
  const bw = 18 * z;
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(pa.sx - bw * 0.5, pa.sy - 12 * z, bw, 3 * z);
  ctx.fillStyle = d.battery > 40 ? '#4ade80' : d.battery > 15 ? '#facc15' : '#f43f5e';
  ctx.fillRect(pa.sx - bw * 0.5, pa.sy - 12 * z, bw * clamp(d.battery / 100, 0, 1), 3 * z);
}

// === ENEMY ARCHETYPES (6) + ADAPTATION GEAR (7) ===
function drawAdaptationOverlays(ctx, e, cx, cy, r, z, animTime) {
  const gears = e.adaptationGears;
  if (!gears || gears.length === 0) return;

  for (const g of gears) {
    if (g === 'faraday_cage') {
      ctx.strokeStyle = 'rgba(96,165,250,0.62)';
      ctx.lineWidth = Math.max(0.7, 0.9 * z);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.9, cy - 2 * z);
      ctx.lineTo(cx + r * 0.9, cy - 10 * z);
      ctx.moveTo(cx + r * 0.9, cy - 2 * z);
      ctx.lineTo(cx - r * 0.9, cy - 10 * z);
      ctx.stroke();
    } else if (g === 'ir_chaff') {
      const f = (animTime * 3 + e.x) % 1;
      ctx.fillStyle = `rgba(251,146,60,${1 - f})`;
      ctx.beginPath();
      ctx.arc(cx - r * (0.9 + f * 0.8), cy - (6 + f * 6) * z, 1.4 * z, 0, Math.PI * 2);
      ctx.fill();
    } else if (g === 'acid_sealant') {
      ctx.strokeStyle = 'rgba(163,230,53,0.75)';
      ctx.lineWidth = Math.max(0.9, 1.2 * z);
      ctx.beginPath();
      ctx.ellipse(cx, cy - 4 * z, r * 1.12, r * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (g === 'spiked_treads') {
      ctx.fillStyle = '#e0f2fe';
      for (const ox of [-0.6, 0, 0.6]) {
        ctx.fillRect(cx + ox * r - 0.8 * z, cy + 1.2 * z, 1.6 * z, 2.2 * z);
      }
    } else if (g === 'thermal_blanket') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(0.9, 1.5 * z);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.55, cy - 9 * z);
      ctx.lineTo(cx + r * 0.55, cy - 9 * z);
      ctx.stroke();
    } else if (g === 'earplugs') {
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(cx - r * 0.55, cy - 11 * z, 1.5 * z, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.55, cy - 11 * z, 1.5 * z, 0, Math.PI * 2);
      ctx.fill();
    } else if (g === 'respirators') {
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(cx + r * 0.45, cy - 5 * z, 1.6 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawEnemySprite(ctx, sprites, e, p, pg, z, animTime, preset) {
  const { ux, uy } = screenHeading(e.dirX ?? 1, e.dirY ?? 0);
  const panic = e.panicTimer > 0;
  const baseTop = panic ? '#facc15' : e.color;

  if (e.z === 2 && pg) {
    drawShadowSafe(ctx, sprites, pg.sx + 5 * z, pg.sy + 3 * z, 9.5 * z, 4.8 * z, 0.5);
    ctx.strokeStyle = 'rgba(244,63,94,0.32)';
    ctx.lineWidth = 0.9;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(pg.sx, pg.sy);
    ctx.lineTo(p.sx, p.sy);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const shR = e.type === 'heavy_tank' ? 15 : e.type === 'armored_truck' ? 12 : 9.5;
    drawShadowSafe(ctx, sprites, p.sx + 2 * z, p.sy - 0.5 * z, shR * z, shR * 0.5 * z, 0.65);
  }

  let r = 7 * z;
  const cx = p.sx;
  const cy = p.sy;

  switch (e.type) {
    case 'scout_buggy': {
      r = 7.5 * z;
      // 4 knobby wheels
      ctx.fillStyle = '#0f172a';
      for (const [wx, wy] of [[-5, 0], [5, 0], [-3, -3.5], [3, -3.5]]) {
        ctx.beginPath();
        ctx.arc(cx + wx * z, cy - 1.5 * z + wy * 0.5 * z, 2.3 * z, 0, Math.PI * 2);
        ctx.fill();
      }
      // Open-frame chassis + roll cage
      drawIsoBox(ctx, cx, cy - 2 * z, 13 * z, 7 * z, 4.5 * z, baseTop, '#b91c1c', '#7f1d1d');
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(0.8, 1.2 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 2 * z, cy - 6.5 * z);
      ctx.lineTo(cx, cy - 10 * z);
      ctx.lineTo(cx + 3 * z, cy - 6.5 * z);
      ctx.stroke();
      // Tiny nose gun
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(1, 1.6 * z);
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8 * z);
      ctx.lineTo(cx + ux * 8 * z, cy - 8 * z + uy * 8 * z);
      ctx.stroke();
      break;
    }
    case 'armored_truck': {
      r = 9.5 * z;
      const isEnforcer = (e.maxLayers?.coreHp || 0) >= 115 && (e.shieldFreqHz || 0) >= 3000;
      const bodyTop = isEnforcer ? '#94a3b8' : baseTop;
      const bodySide = isEnforcer ? '#334155' : '#991b1b';
      // Wheels
      ctx.fillStyle = '#0f172a';
      for (const wx of [-6.5, 0, 6.5]) {
        ctx.beginPath();
        ctx.arc(cx + wx * z, cy - 0.5 * z, 2.4 * z, 0, Math.PI * 2);
        ctx.fill();
      }
      // Boxy armored MRAP hull + cab windshield
      drawIsoBox(ctx, cx, cy - 1.5 * z, 18 * z, 9.5 * z, 9 * z, bodyTop, bodySide, '#450a0a');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx + ux * 3 * z - 3 * z, cy - 9 * z + uy * 2 * z, 5 * z, 2.6 * z);
      if (isEnforcer) {
        // Flashing red/blue legal enforcer roof siren
        const flash = Math.sin(animTime * 14) > 0;
        ctx.fillStyle = flash ? '#f43f5e' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx, cy - 12 * z, 2.5 * z, 0, Math.PI * 2);
        ctx.fill();
        drawGlowSafe(ctx, sprites, flash ? 'crimson' : 'cyan', cx, cy - 12 * z, 9 * z, 0.45, preset);
      }
      break;
    }
    case 'heavy_tank': {
      r = 12 * z;
      // Wide left & right tank treads
      drawIsoBox(ctx, cx - 3 * z, cy + 2.5 * z, 22 * z, 6 * z, 4.5 * z, '#334155', '#1e293b', '#0f172a');
      drawIsoBox(ctx, cx + 3 * z, cy - 2.5 * z, 22 * z, 6 * z, 4.5 * z, '#334155', '#1e293b', '#0f172a');
      // Sloped hull
      drawIsoBox(ctx, cx, cy - 2 * z, 20 * z, 11 * z, 6.5 * z, baseTop, '#991b1b', '#450a0a');
      // Turret dome
      drawIsoBox(ctx, cx, cy - 8.5 * z, 12 * z, 7 * z, 5.5 * z, '#ef4444', '#7f1d1d', '#450a0a');
      // Heavy main cannon pointing along heading
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(2, 4.2 * z);
      ctx.beginPath();
      ctx.moveTo(cx, cy - 11.5 * z);
      ctx.lineTo(cx + ux * 16 * z, cy - 11.5 * z + uy * 16 * z);
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(1, 2.2 * z);
      ctx.stroke();
      break;
    }
    case 'sapper_mole': {
      r = 8.5 * z;
      // Dirt furrow ring underneath
      ctx.strokeStyle = 'rgba(180,83,9,0.55)';
      ctx.lineWidth = Math.max(1.2, 2.2 * z);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 10 * z, 5 * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Cylindrical riveted pressure hull
      drawIsoBox(ctx, cx, cy - 1 * z, 15 * z, 8 * z, 7 * z, '#d97706', '#92400e', '#451a03');
      // Spinning conical boring drill nose
      const tx = cx + ux * 12 * z;
      const ty = cy - 4 * z + uy * 10 * z;
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(cx - uy * 4.5 * z, cy - 4 * z + ux * 3 * z);
      ctx.lineTo(cx + uy * 4.5 * z, cy - 4 * z - ux * 3 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Orange mining floodlight
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx, cy - 9 * z, 1.8 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'recon_drone': {
      r = 7.5 * z;
      // Enemy quad-rotor X-frame
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = Math.max(1.1, 1.6 * z);
      for (const [ax, ay] of [[-7, -3.5], [7, -3.5], [-7, 3.5], [7, 3.5]]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5 * z);
        ctx.lineTo(cx + ax * z, cy - 5 * z + ay * z);
        ctx.stroke();
        ctx.fillStyle = 'rgba(254,205,211,0.55)';
        ctx.beginPath();
        ctx.ellipse(cx + ax * z, cy - 5 * z + ay * z, 3.2 * z, 1.5 * z, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = baseTop;
      ctx.strokeStyle = '#4c0519';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy - 5 * z, 4.8 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Red scanner eye
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx + ux * 2.4 * z, cy - 5 * z + uy * 2.4 * z, 1.6 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bomber_glider': {
      r = 11 * z;
      // Swept stealth wing silhouette aligned with heading
      const px = -uy;
      const py = ux * 0.55;
      ctx.fillStyle = '#be123c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + ux * 12 * z, cy - 6 * z + uy * 10 * z);
      ctx.lineTo(cx - ux * 6 * z + px * 16 * z, cy - 6 * z - uy * 6 * z + py * 14 * z);
      ctx.lineTo(cx - ux * 2 * z, cy - 6 * z - uy * 2 * z);
      ctx.lineTo(cx - ux * 6 * z - px * 16 * z, cy - 6 * z - uy * 6 * z - py * 14 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Twin thruster glow dots
      drawGlowSafe(ctx, sprites, 'orange', cx - ux * 6 * z, cy - 6 * z - uy * 5 * z, 8 * z, 0.35, preset);
      // Canopy glint
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(cx + ux * 3 * z, cy - 7 * z + uy * 2.5 * z, 2.8 * z, 1.5 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = baseTop;
      ctx.beginPath();
      ctx.arc(cx, cy - 6 * z, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  // Frequency-locked energy shield bubble
  if (e.layers.shield > 0) {
    const pulse = 0.5 + Math.sin(animTime * 6 + e.shieldFreqHz * 0.01) * 0.35;
    drawGlowSafe(ctx, sprites, 'cyan', cx, cy - 6 * z, r * 1.9, 0.22 * pulse, preset);
    ctx.strokeStyle = `rgba(56,189,248,${pulse})`;
    ctx.lineWidth = Math.max(1.2, 1.9 * z);
    ctx.beginPath();
    ctx.ellipse(cx, cy - 6 * z, r * 1.42, r * 1.0, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Adaptation counter-gear visual overlays
  drawAdaptationOverlays(ctx, e, cx, cy, r, z, animTime);

  // Altitude band tag (Z+2)
  if (e.z === 2 && e.altitudeBand) {
    ctx.fillStyle = '#e0f2fe';
    ctx.font = `bold ${Math.max(8, Math.round(9 * z))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(e.altitudeBand[0].toUpperCase(), cx, cy - r - 15 * z);
  }

  // Panic indicator
  if (panic) {
    ctx.fillStyle = '#facc15';
    ctx.font = `bold ${Math.max(9, Math.round(10 * z))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('!', cx + r + 3 * z, cy - r - 8 * z);
  }

  // Stacked micro-bars: Shield (cyan) / Steel+Armor (silver) / Core HP (green→amber→red)
  const bw = Math.max(18, e.type === 'heavy_tank' ? 28 : 20) * z;
  const topY = cy - r - 12 * z;
  const maxS = e.maxLayers?.shield || 0;
  if (maxS > 0 && e.layers.shield > 0) {
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(cx - bw * 0.5, topY - 4 * z, bw, 2.2 * z);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx - bw * 0.5, topY - 4 * z, bw * clamp(e.layers.shield / maxS, 0, 1), 2.2 * z);
  }
  const maxArmor = (e.maxLayers?.steel || 0) + (e.maxLayers?.reactive || 0) + (e.maxLayers?.ceramic || 0);
  const curArmor = (e.layers?.steel || 0) + (e.layers?.reactive || 0) + (e.layers?.ceramic || 0);
  if (maxArmor > 0 && curArmor > 0 && curArmor < maxArmor) {
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(cx - bw * 0.5, topY - 2.1 * z, bw, 1.8 * z);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(cx - bw * 0.5, topY - 2.1 * z, bw * clamp(curArmor / maxArmor, 0, 1), 1.8 * z);
  }
  const hpRatio = clamp(e.layers.coreHp / Math.max(1, e.maxLayers.coreHp), 0, 1);
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(cx - bw * 0.5, topY, bw, 3 * z);
  ctx.fillStyle = hpRatio > 0.5 ? '#4ade80' : hpRatio > 0.25 ? '#facc15' : '#f43f5e';
  ctx.fillRect(cx - bw * 0.5, topY, bw * hpRatio, 3 * z);
}

// === NEUTRAL / SHARED-ROAD ENTITIES (5) ===
function drawVehicleWheels(ctx, cx, cy, xs, z, radius = 2.2) {
  ctx.fillStyle = '#0f172a';
  for (const wx of xs) {
    ctx.beginPath();
    ctx.arc(cx + wx * z, cy + 0.5 * z, radius * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(cx + wx * z, cy + 0.5 * z, radius * 0.45 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
  }
}

export function drawNeutralSprite(ctx, sprites, n, p, z, animTime) {
  const cx = p.sx;
  const cy = p.sy;
  drawShadowSafe(ctx, sprites, cx + 2 * z, cy + 1 * z, 12.5 * z, 6.2 * z, 0.62);

  switch (n.type) {
    case 'refugee_van': {
      // Civilian minivan: wheels, chassis, tinted cabin windows, headlights, roof luggage rack
      drawVehicleWheels(ctx, cx, cy, [-5.5, 5.5], z, 2.3);
      drawIsoBox(ctx, cx, cy - 1 * z, 20 * z, 10 * z, 6.5 * z, '#fef08a', '#ca8a04', '#854d0e');
      drawIsoBox(ctx, cx - 1 * z, cy - 7.5 * z, 15 * z, 8 * z, 4.5 * z, '#fef9c3', '#a16207', '#713f12');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 7 * z, cy - 10.5 * z, 10 * z, 2.6 * z);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 6.2 * z, cy - 10 * z, 3.6 * z, 1.6 * z);
      ctx.fillRect(cx - 1.6 * z, cy - 10 * z, 3.6 * z, 1.6 * z);
      // Roof rack + suitcase
      drawIsoBox(ctx, cx - 2 * z, cy - 12 * z, 7 * z, 4 * z, 2.2 * z, '#d6d3d1', '#78716c', '#57534e');
      // Warm headlights
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(cx + 8.5 * z, cy - 3.2 * z, 1.4 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'merchant_convoy': {
      // Trade flatbed truck: wheels, strapped cargo crates, tarp ribs, forward cab
      drawVehicleWheels(ctx, cx, cy, [-7.5, -1.5, 7], z, 2.3);
      drawIsoBox(ctx, cx - 3.5 * z, cy - 1 * z, 15 * z, 8.5 * z, 4.2 * z, '#9a3412', '#7c2d12', '#431407');
      // Twin stacked wooden freight crates + straps
      drawIsoBox(ctx, cx - 5.5 * z, cy - 5.2 * z, 7.5 * z, 5.5 * z, 5 * z, '#fdba74', '#b45309', '#78350f');
      drawIsoBox(ctx, cx - 0.5 * z, cy - 5.2 * z, 6.2 * z, 5 * z, 4 * z, '#fcd34d', '#d97706', '#92400e');
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(0.7, 1 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 7.5 * z, cy - 5.2 * z);
      ctx.lineTo(cx - 7.5 * z, cy - 10 * z);
      ctx.moveTo(cx - 3.5 * z, cy - 5.2 * z);
      ctx.lineTo(cx - 3.5 * z, cy - 10 * z);
      ctx.stroke();
      // Forward cab + windshield
      drawIsoBox(ctx, cx + 7.2 * z, cy - 1 * z, 8.5 * z, 7.8 * z, 8.5 * z, '#fef3c7', '#d97706', '#92400e');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx + 5 * z, cy - 8 * z, 5 * z, 2.6 * z);
      break;
    }
    case 'epa_inspector': {
      // Government EPA SUV: wheels, white/green body, dark windows, badge stripe, flashing lightbar
      drawVehicleWheels(ctx, cx, cy, [-5.5, 5.5], z, 2.3);
      drawIsoBox(ctx, cx, cy - 1 * z, 19 * z, 9.5 * z, 6 * z, '#f8fafc', '#16a34a', '#14532d');
      drawIsoBox(ctx, cx - 0.5 * z, cy - 7 * z, 13 * z, 7.5 * z, 4.2 * z, '#86efac', '#15803d', '#14532d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 5.5 * z, cy - 9.8 * z, 10 * z, 2.4 * z);
      // Green stripe decal
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(cx - 8 * z, cy - 3.8 * z, 16 * z, 1.4 * z);
      // Lightbar
      const blink = Math.sin(animTime * 9) > 0;
      ctx.fillStyle = blink ? '#4ade80' : '#f8fafc';
      ctx.fillRect(cx - 3.5 * z, cy - 12.2 * z, 3.2 * z, 2 * z);
      ctx.fillStyle = blink ? '#f8fafc' : '#22d3ee';
      ctx.fillRect(cx + 0.3 * z, cy - 12.2 * z, 3.2 * z, 2 * z);
      break;
    }
    case 'safety_auditor': {
      // OSHA blue/white inspection van: wheels, bumper hazard stripe, side panel, spinning amber beacon
      drawVehicleWheels(ctx, cx, cy, [-5.8, 5.8], z, 2.3);
      drawIsoBox(ctx, cx, cy - 1 * z, 19.5 * z, 9.5 * z, 6.8 * z, '#dbeafe', '#2563eb', '#1e3a8a');
      drawIsoBox(ctx, cx - 1 * z, cy - 7.8 * z, 14 * z, 7.8 * z, 4 * z, '#93c5fd', '#1d4ed8', '#172554');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 5.5 * z, cy - 10.2 * z, 9.5 * z, 2.4 * z);
      // Caution-yellow safety stripe
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 8.5 * z, cy - 3.5 * z, 17 * z, 1.5 * z);
      const blink = Math.sin(animTime * 10 + 1) > 0;
      ctx.fillStyle = blink ? '#facc15' : '#fef9c3';
      ctx.beginPath();
      ctx.arc(cx, cy - 13 * z, 2.4 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'protester_group': {
      // Cluster of 3 tiny figures waving pink/white placards
      const offsets = [[-6, 1], [0, -2], [6, 1.5]];
      for (let i = 0; i < offsets.length; i++) {
        const [ox, oy] = offsets[i];
        const bob = Math.sin(animTime * 6 + i * 1.9) * 1.5 * z;
        const px = cx + ox * z;
        const py = cy + oy * z;
        // Body + head
        ctx.fillStyle = '#f9a8d4';
        ctx.fillRect(px - 1.8 * z, py - 6 * z, 3.6 * z, 5 * z);
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(px, py - 7.8 * z, 1.9 * z, 0, Math.PI * 2);
        ctx.fill();
        // Protest placard sign
        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = Math.max(0.7, 0.9 * z);
        ctx.beginPath();
        ctx.moveTo(px + 2 * z, py - 4 * z);
        ctx.lineTo(px + 2 * z, py - 12 * z + bob);
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(px - 1 * z, py - 15 * z + bob, 6 * z, 4 * z);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(px, py - 13.8 * z + bob, 4 * z, 1.3 * z);
      }
      break;
    }
    default: {
      drawIsoBox(ctx, cx, cy, 18 * z, 9 * z, 8 * z, n.color, '#475569', '#334155');
      break;
    }
  }

  if (n.damaged) {
    const flash = Math.sin(animTime * 14) > 0;
    ctx.fillStyle = flash ? '#f43f5e' : '#fef08a';
    ctx.font = `bold ${Math.max(9, Math.round(10 * z))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('!', cx, cy - 15 * z);
  }
}

// === PROJECTILES (12 ammo types) ===
export function drawProjectileSprite(ctx, sprites, pr, ps, p0, z, animTime, preset) {
  if (pr.isLaser && p0) {
    ctx.strokeStyle = pr.color;
    ctx.lineWidth = Math.max(1.8, 3.0 * z);
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(ps.sx, ps.sy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = Math.max(0.8, 1.1 * z);
    ctx.stroke();
    drawGlowSafe(ctx, sprites, 'cyan', ps.sx, ps.sy, 12 * z, 0.48, preset);
    return;
  }

  const py = ps.sy - 6 * z;
  const vx = pr.vx || 1;
  const vy = (pr.vy || 0) * 0.55;
  const vLen = Math.hypot(vx, vy) || 1;
  const ux = vx / vLen;
  const uy = vy / vLen;
  const type = pr.ammoId || pr.damageType || 'fmj';

  switch (type) {
    case 'sonic': {
      // Curved expanding purple acoustic wave arc
      const ang = Math.atan2(uy, ux);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = Math.max(1.6, 2.4 * z);
      ctx.beginPath();
      ctx.arc(ps.sx, py, 6.5 * z, ang - 0.85, ang + 0.85);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(233,213,255,0.7)';
      ctx.lineWidth = Math.max(0.9, 1.2 * z);
      ctx.beginPath();
      ctx.arc(ps.sx, py, 3.8 * z, ang - 0.75, ang + 0.75);
      ctx.stroke();
      return;
    }
    case 'antimatter': {
      const p = 0.75 + Math.sin(animTime * 20) * 0.25;
      drawGlowSafe(ctx, sprites, 'crimson', ps.sx, py, 13 * z, 0.55 * p, preset);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ps.sx, py, 4.8 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(ps.sx, py, 3.4 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff1f2';
      ctx.beginPath();
      ctx.arc(ps.sx, py, 1.6 * z, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    case 'emp': {
      drawGlowSafe(ctx, sprites, 'cyan', ps.sx, py, 10 * z, 0.45, preset);
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = Math.max(1.3, 2.0 * z);
      ctx.beginPath();
      ctx.moveTo(ps.sx - ux * 8 * z, py - uy * 8 * z);
      ctx.lineTo(ps.sx - ux * 3 * z + uy * 3 * z, py - uy * 3 * z - ux * 3 * z);
      ctx.lineTo(ps.sx + ux * 4 * z, py + uy * 4 * z);
      ctx.stroke();
      return;
    }
    case 'acid': {
      drawGlowSafe(ctx, sprites, 'lime', ps.sx, py, 8 * z, 0.35, preset);
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.arc(ps.sx, py, Math.max(2.4, 3.6 * z), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ecfccb';
      ctx.beginPath();
      ctx.arc(ps.sx - ux * 4 * z, py - uy * 4 * z, 1.4 * z, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    case 'cryo': {
      drawGlowSafe(ctx, sprites, 'cyan', ps.sx, py, 8.5 * z, 0.38, preset);
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ps.sx + ux * 5 * z, py + uy * 5 * z);
      ctx.lineTo(ps.sx - uy * 2.5 * z, py + ux * 2.5 * z);
      ctx.lineTo(ps.sx - ux * 5 * z, py - uy * 5 * z);
      ctx.lineTo(ps.sx + uy * 2.5 * z, py - ux * 2.5 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }
    default: {
      // Velocity-aligned tracer ribbon & glowing tip
      const tailLen = (type === 'ap' ? 14 : type === 'incendiary' ? 13 : 9.5) * z;
      ctx.strokeStyle = pr.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = Math.max(1.2, (type === 'incendiary' ? 3.0 : 2.1) * z);
      ctx.beginPath();
      ctx.moveTo(ps.sx, py);
      ctx.lineTo(ps.sx - ux * tailLen, py - uy * tailLen);
      ctx.stroke();
      ctx.globalAlpha = 1;
      drawGlowSafe(ctx, sprites, type === 'incendiary' ? 'orange' : 'amber', ps.sx, py, 8 * z, 0.4, preset);
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(ps.sx, py, Math.max(2.0, 3.1 * z), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.arc(ps.sx, py, Math.max(0.9, 1.3 * z), 0, Math.PI * 2);
      ctx.fill();
      return;
    }
  }
}

// === MOBILE STAFF (6 roles) ===
export function drawStaffSprite(ctx, sprites, emp, p, z, animTime) {
  const cx = p.sx;
  const cy = p.sy;
  const bob = Math.abs(Math.sin(animTime * 6 + emp.x * 2 + emp.y)) * 1.4 * z;
  drawShadowSafe(ctx, sprites, cx, cy - 0.5 * z, 6.5 * z, 3.2 * z, 0.55);

  const suit = emp.role === 'janitor'
    ? '#9333ea'
    : emp.role === 'mechanic'
      ? '#ea580c'
      : emp.role === 'security'
        ? '#334155'
        : emp.role === 'lawyer'
          ? '#1e293b'
          : emp.role === 'operator'
            ? '#0f766e'
            : '#64748b';
  const hat = emp.role === 'mechanic'
    ? '#facc15'
    : emp.role === 'janitor'
      ? '#e9d5ff'
      : emp.role === 'security'
        ? '#38bdf8'
        : '#fde68a';

  // Torso
  ctx.fillStyle = suit;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(0.6, 0.8 * z);
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(cx - 2.8 * z, cy - 8.5 * z - bob, 5.6 * z, 6.5 * z, 1.5 * z) : ctx.rect(cx - 2.8 * z, cy - 8.5 * z - bob, 5.6 * z, 6.5 * z);
  ctx.fill();
  ctx.stroke();

  // Head / Hard hat
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(cx, cy - 10.8 * z - bob, 2.5 * z, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath();
  ctx.arc(cx, cy - 11.4 * z - bob, 2.6 * z, Math.PI, 0);
  ctx.fill();

  // Role tool icon
  if (emp.role === 'janitor') {
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = Math.max(0.8, 1.1 * z);
    ctx.beginPath();
    ctx.moveTo(cx + 3 * z, cy - 6 * z - bob);
    ctx.lineTo(cx + 6 * z, cy - 1 * z);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx + 4.5 * z, cy - 1.5 * z, 3.2 * z, 1.6 * z);
  } else if (emp.role === 'mechanic') {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(0.9, 1.3 * z);
    ctx.beginPath();
    ctx.moveTo(cx + 3 * z, cy - 6 * z - bob);
    ctx.lineTo(cx + 5.5 * z, cy - 9.5 * z - bob);
    ctx.stroke();
  }
}

// === Z=0 LIVE WASTE & PROP DETAILS ===
export function drawTileWasteProps(ctx, sprites, tile, cx, cy, hw, hh, zoom, animTime, preset) {
  // Brass shell casings (angled tiny brass cylinders + glint)
  if (tile.casings > 0) {
    const count = Math.min(8, tile.casings);
    for (let i = 0; i < count; i++) {
      const ang = i * 1.9 + tile.x;
      const rx = cx + Math.cos(ang) * hw * 0.38;
      const ry = cy + Math.sin(ang) * hh * 0.38;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang);
      ctx.fillStyle = (i + Math.floor(animTime * 4)) % 5 === 0 ? '#fef08a' : '#eab308';
      ctx.fillRect(-1.8 * zoom, -0.75 * zoom, 3.6 * zoom, 1.5 * zoom);
      ctx.fillStyle = '#854d0e';
      ctx.fillRect(-1.8 * zoom, -0.75 * zoom, 0.9 * zoom, 1.5 * zoom);
      ctx.restore();
    }
  }

  // Beveled debris rocks / rubble chunks
  if (tile.debris > 0) {
    for (let i = 0; i < Math.min(5, tile.debris); i++) {
      const rx = cx + (i % 2 === 0 ? 1 : -1) * (i + 1) * 3.1 * zoom;
      const ry = cy + (i - 2) * 1.8 * zoom;
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.3 * zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.arc(rx - 0.6 * zoom, ry - 0.6 * zoom, 1.0 * zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Surface oil / coolant / acid puddles
  if (tile.coolantPuddle > 0.02) {
    ctx.fillStyle = `rgba(56,189,248,${clamp(0.3 + tile.coolantPuddle * 0.5, 0.25, 0.72)})`;
    ctx.beginPath();
    ctx.ellipse(cx - 2 * zoom, cy + 2 * zoom, hw * 0.36, hh * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(224,242,254,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx - 4 * zoom, cy + 1 * zoom, hw * 0.14, hh * 0.12, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Destroyed enemy scrap / corpse piles with oil smear & miasma wisps
  if (tile.corpses > 0) {
    drawShadowSafe(ctx, sprites, cx + 3 * zoom, cy + 3 * zoom, 9.5 * zoom, 4.8 * zoom, 0.65);
    ctx.fillStyle = '#3f362c';
    ctx.beginPath();
    ctx.ellipse(cx + 3 * zoom, cy + 2.2 * zoom, 7.2 * zoom, 4.0 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    // Scrap metal rib highlight
    ctx.fillStyle = '#78716c';
    ctx.fillRect(cx + 0.5 * zoom, cy + 0.2 * zoom, 4.5 * zoom, 2.2 * zoom);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(cx + 4 * zoom, cy + 1.4 * zoom, 2.4 * zoom, 1.4 * zoom);
    if (preset?.additiveGlows) {
      drawGlowSafe(ctx, sprites, 'lime', cx + 3 * zoom, cy - 1 * zoom, 12 * zoom, 0.24, preset);
    } else {
      ctx.fillStyle = 'rgba(132,204,22,0.28)';
      ctx.beginPath();
      ctx.ellipse(cx + 3 * zoom, cy - 1 * zoom, 10 * zoom, 5.5 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
