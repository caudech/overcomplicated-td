// src/render/entitySprites.js — Pure procedural Canvas 2D isometric sprites for all 21 buildings
// and modular 6-part towers (10 chassis × 10 barrels × 8 optics × 6 cooling).
// Zero external images, zero ctx.shadowBlur, respects Graphics Quality presets.

const DIR_OFFSETS = [
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: -1 }
];

const PHASE_COLORS = {
  A: '#f87171',
  B: '#facc15',
  C: '#60a5fa'
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerpColor(hexA, hexB, t) {
  const k = clamp(t, 0, 1);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * k);
  return `rgb(${r},${g},${bl})`;
}

function traceDiamond(ctx, cx, cy, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
}

function drawIsoBox(ctx, cx, cy, w, d, h, topCol, leftCol, rightCol, outline = 'rgba(15,23,42,0.45)') {
  const hw = w * 0.5;
  const hh = d * 0.5;
  // Top face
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
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  // Left face
  ctx.fillStyle = leftCol;
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy - h);
  ctx.lineTo(cx, cy - h + hh);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
  ctx.fill();
  // Right face
  ctx.fillStyle = rightCol;
  ctx.beginPath();
  ctx.moveTo(cx + hw, cy - h);
  ctx.lineTo(cx, cy - h + hh);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx + hw, cy);
  ctx.closePath();
  ctx.fill();
}

function drawIsoCylinder(ctx, cx, cy, rx, ry, h, topCol, sideCol, rimCol) {
  ctx.fillStyle = sideCol;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx, cy - h);
  ctx.ellipse(cx, cy - h, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  // Subtle lit highlight on left flank
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.35, cy - h * 0.5, rx * 0.25, h * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.ellipse(cx, cy - h, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  if (rimCol) {
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
}

function drawHazardEdge(ctx, x1, y1, x2, y2, z, width = 2.4) {
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = width * z;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = Math.max(0.8, (width - 0.5) * z);
  ctx.setLineDash([2.8 * z, 2.8 * z]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawGlowSafe(ctx, sprites, colorKey, x, y, radius, alpha, preset) {
  if (!preset?.additiveGlows || !sprites?.glows?.[colorKey]) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(sprites.glows[colorKey], x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawCoolingModule(ctx, coolingId, cx, baseY, z, animTime, active) {
  switch (coolingId) {
    case 'forced_fan': {
      drawIsoBox(ctx, cx - 10 * z, baseY + 2 * z, 7 * z, 3.5 * z, 7 * z, '#64748b', '#475569', '#334155');
      const ang = active ? animTime * 9 : 0;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(0.8, 1.1 * z);
      for (let i = 0; i < 3; i++) {
        const a = ang + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(cx - 10 * z, baseY - 2 * z);
        ctx.lineTo(cx - 10 * z + Math.cos(a) * 2.5 * z, baseY - 2 * z + Math.sin(a) * 2.5 * z);
        ctx.stroke();
      }
      break;
    }
    case 'water_jacket': {
      drawIsoCylinder(ctx, cx - 11 * z, baseY + 2 * z, 3.4 * z, 1.9 * z, 8 * z, '#38bdf8', '#0284c7', '#075985');
      break;
    }
    case 'glycol_loop': {
      drawIsoCylinder(ctx, cx - 11 * z, baseY + 2 * z, 3.2 * z, 1.8 * z, 8 * z, '#2dd4bf', '#0f766e', '#115e59');
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = Math.max(0.9, 1.2 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 11 * z, baseY - 5 * z);
      ctx.lineTo(cx - 4 * z, baseY - 8 * z);
      ctx.stroke();
      break;
    }
    case 'ln2_cryo': {
      drawIsoCylinder(ctx, cx - 11 * z, baseY + 3 * z, 3.8 * z, 2.1 * z, 10 * z, '#e0f2fe', '#bae6fd', '#38bdf8');
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(0.8, 1 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 14.5 * z, baseY - 2 * z);
      ctx.lineTo(cx - 7.5 * z, baseY - 2 * z);
      ctx.stroke();
      break;
    }
    case 'phase_change': {
      drawIsoBox(ctx, cx - 11 * z, baseY + 2 * z, 8 * z, 4 * z, 9 * z, '#fb923c', '#0e7490', '#164e63');
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = Math.max(0.8, 1 * z);
      for (let i = -2; i <= 2; i += 2) {
        ctx.beginPath();
        ctx.moveTo(cx - (11 + i) * z, baseY - 6 * z);
        ctx.lineTo(cx - (11 + i) * z, baseY + 1 * z);
        ctx.stroke();
      }
      break;
    }
    case 'passive_fin':
    default: {
      // Subtle angled heat sink fins on turret flank
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = Math.max(0.8, 1.2 * z);
      for (let i = 0; i < 3; i++) {
        const fy = baseY - (2 + i * 2.2) * z;
        ctx.beginPath();
        ctx.moveTo(cx - 11 * z, fy);
        ctx.lineTo(cx - 6.5 * z, fy + 1.5 * z);
        ctx.stroke();
      }
      break;
    }
  }
}

function drawOpticsModule(ctx, opticsId, cx, topY, z, animTime, sprites, preset) {
  switch (opticsId) {
    case 'low_light': {
      drawIsoBox(ctx, cx + 4 * z, topY, 5 * z, 3 * z, 4 * z, '#475569', '#334155', '#1e293b');
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(cx + 6 * z, topY - 2 * z, 1.4 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'thermal_ir': {
      drawIsoBox(ctx, cx + 4 * z, topY, 5.5 * z, 3.2 * z, 4.5 * z, '#334155', '#1e293b', '#0f172a');
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(cx + 6 * z, topY - 2.3 * z, 1.6 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ground_sonar': {
      drawIsoCylinder(ctx, cx + 4 * z, topY + 1 * z, 4.2 * z, 2.2 * z, 3.5 * z, '#94a3b8', '#64748b', '#334155');
      const p = (animTime * 1.4) % 1;
      ctx.strokeStyle = `rgba(34,211,238,${(1 - p) * 0.5})`;
      ctx.lineWidth = 1 * z;
      ctx.beginPath();
      ctx.ellipse(cx + 4 * z, topY - 2 * z, (2 + p * 6) * z, (1 + p * 3) * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'active_radar': {
      const spin = animTime * 2.4;
      const sx = Math.cos(spin) * 5 * z;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.4 * z;
      ctx.beginPath();
      ctx.moveTo(cx + 2 * z, topY);
      ctx.lineTo(cx + 2 * z, topY - 8 * z);
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1.2, 2.2 * z);
      ctx.beginPath();
      ctx.moveTo(cx + 2 * z - sx, topY - 8 * z - 2 * z);
      ctx.quadraticCurveTo(cx + 2 * z, topY - 12 * z, cx + 2 * z + sx, topY - 8 * z + 2 * z);
      ctx.stroke();
      break;
    }
    case 'passive_acoustic': {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(0.9, 1.3 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 2 * z, topY);
      ctx.lineTo(cx - 5 * z, topY - 7 * z);
      ctx.moveTo(cx + 2 * z, topY);
      ctx.lineTo(cx + 5 * z, topY - 7 * z);
      ctx.stroke();
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(cx - 5 * z, topY - 7 * z, 1.6 * z, 0, Math.PI * 2);
      ctx.arc(cx + 5 * z, topY - 7 * z, 1.6 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lidar_array': {
      drawIsoCylinder(ctx, cx + 2 * z, topY, 3.6 * z, 1.9 * z, 5 * z, '#22d3ee', '#0e7490', '#164e63');
      drawGlowSafe(ctx, sprites, 'cyan', cx + 2 * z, topY - 4 * z, 7 * z, 0.35, preset);
      break;
    }
    case 'satellite_uplink': {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.moveTo(cx + 3 * z, topY);
      ctx.lineTo(cx + 3 * z, topY - 11 * z);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(cx + 3 * z, topY - 12 * z, 5.5 * z, 3.1 * z, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx + 3 * z, topY - 12.6 * z, 1.3 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'iron_sight':
    default: {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(0.8, 1.1 * z);
      ctx.beginPath();
      ctx.moveTo(cx + 2 * z, topY);
      ctx.lineTo(cx + 2 * z, topY - 4 * z);
      ctx.stroke();
      break;
    }
  }
}

function drawChassisModule(ctx, chassisId, cx, cy, z, animTime) {
  // Returns turret pivot height above cy (positive = higher)
  switch (chassisId) {
    case 'light_tripod': {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = Math.max(1.5, 2.4 * z);
      for (const lx of [-11, 0, 11]) {
        const ly = lx === 0 ? 7 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + lx * z, cy + ly * z);
        ctx.lineTo(cx, cy - 11 * z);
        ctx.stroke();
      }
      drawIsoCylinder(ctx, cx, cy - 9 * z, 8 * z, 4.2 * z, 5 * z, '#94a3b8', '#475569', '#1e293b');
      return 14;
    }
    case 'bunker': {
      drawIsoBox(ctx, cx, cy, 36 * z, 18 * z, 11 * z, '#768291', '#525e6c', '#353e49');
      // Armored casemate cap + vision slit
      drawIsoBox(ctx, cx, cy - 11 * z, 28 * z, 14 * z, 7 * z, '#94a3b8', '#64748b', '#3f4956');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 8 * z, cy - 13 * z, 16 * z, 2.4 * z);
      drawHazardEdge(ctx, cx - 16 * z, cy + 1 * z, cx - 1 * z, cy + 8.5 * z, z, 2.1);
      return 18;
    }
    case 'elevated_gantry': {
      // 4 tall steel lattice legs lifting turret high
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = Math.max(1.3, 2.1 * z);
      const pts = [[-13, 0], [13, 0], [0, -7], [0, 7]];
      for (const [px, py] of pts) {
        ctx.beginPath();
        ctx.moveTo(cx + px * z, cy + py * z);
        ctx.lineTo(cx + px * 0.72 * z, cy - 26 * z + py * 0.72 * z);
        ctx.stroke();
      }
      // Cross braces
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(0.8, 1.1 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 12 * z, cy - 8 * z);
      ctx.lineTo(cx + 12 * z, cy - 16 * z);
      ctx.moveTo(cx + 12 * z, cy - 8 * z);
      ctx.lineTo(cx - 12 * z, cy - 16 * z);
      ctx.stroke();
      // Upper deck + turret housing
      drawIsoBox(ctx, cx, cy - 24 * z, 24 * z, 12 * z, 4.5 * z, '#94a3b8', '#475569', '#334155');
      drawIsoBox(ctx, cx, cy - 28 * z, 16 * z, 8 * z, 7 * z, '#cbd5e1', '#64748b', '#334155');
      return 33;
    }
    case 'mobile_track': {
      // Left & right armored treads
      drawIsoBox(ctx, cx - 7 * z, cy + 3 * z, 12 * z, 14 * z, 7 * z, '#334155', '#1e293b', '#0f172a');
      drawIsoBox(ctx, cx + 7 * z, cy - 3 * z, 12 * z, 14 * z, 7 * z, '#334155', '#1e293b', '#0f172a');
      // Hull + turret
      drawIsoBox(ctx, cx, cy - 5 * z, 26 * z, 13 * z, 6 * z, '#64748b', '#475569', '#334155');
      drawIsoCylinder(ctx, cx, cy - 11 * z, 9 * z, 4.8 * z, 6 * z, '#cbd5e1', '#64748b', '#1e293b');
      return 16;
    }
    case 'subterranean_mortar': {
      // Recessed silo blast collar
      drawIsoCylinder(ctx, cx, cy + 1 * z, 15 * z, 8 * z, 5 * z, '#475569', '#334155', '#1e293b');
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 4 * z, 10 * z, 5.2 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      drawHazardEdge(ctx, cx - 12 * z, cy + 2 * z, cx + 12 * z, cy + 2 * z, z, 2);
      return 10;
    }
    case 'flak_rig': {
      drawIsoBox(ctx, cx, cy, 30 * z, 15 * z, 8 * z, '#64748b', '#475569', '#334155');
      drawIsoBox(ctx, cx, cy - 8 * z, 16 * z, 8 * z, 10 * z, '#94a3b8', '#64748b', '#334155');
      // Side elevation cradle struts
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(1.1, 1.8 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 6 * z, cy - 14 * z);
      ctx.lineTo(cx - 4 * z, cy - 22 * z);
      ctx.moveTo(cx + 6 * z, cy - 14 * z);
      ctx.lineTo(cx + 4 * z, cy - 22 * z);
      ctx.stroke();
      return 21;
    }
    case 'aa_battery': {
      drawIsoBox(ctx, cx, cy, 32 * z, 16 * z, 9 * z, '#526072', '#3a4654', '#27313d');
      drawIsoCylinder(ctx, cx, cy - 9 * z, 11 * z, 5.8 * z, 9 * z, '#94a3b8', '#64748b', '#334155');
      // Side radar ear
      drawIsoBox(ctx, cx + 11 * z, cy - 11 * z, 6 * z, 4 * z, 7 * z, '#e2e8f0', '#94a3b8', '#475569');
      return 19;
    }
    case 'tesla_pylon': {
      drawIsoBox(ctx, cx, cy, 28 * z, 14 * z, 8 * z, '#475569', '#334155', '#1e293b');
      // Stacked copper coil rings
      for (let i = 0; i < 4; i++) {
        const yOff = 10 + i * 5.2;
        const r = 10 - i * 1.1;
        drawIsoCylinder(ctx, cx, cy - yOff * z, r * z, r * 0.52 * z, 3.2 * z, '#d97706', '#92400e', '#451a03');
      }
      const pulse = 0.5 + Math.sin(animTime * 11) * 0.5;
      ctx.fillStyle = `rgba(125,211,252,${0.75 + pulse * 0.25})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 33 * z, 4.5 * z, 0, Math.PI * 2);
      ctx.fill();
      return 31;
    }
    case 'rail_gantry': {
      // Wide heavy double-buttressed armored gantry
      drawIsoBox(ctx, cx, cy, 42 * z, 21 * z, 10 * z, '#64748b', '#475569', '#293441');
      drawHazardEdge(ctx, cx - 19 * z, cy + 1 * z, cx - 2 * z, cy + 9.5 * z, z, 2.4);
      drawHazardEdge(ctx, cx + 2 * z, cy + 9.5 * z, cx + 19 * z, cy + 1 * z, z, 2.4);
      drawIsoBox(ctx, cx, cy - 10 * z, 30 * z, 15 * z, 9 * z, '#94a3b8', '#526072', '#334155');
      // Twin side power capacitor pods
      drawIsoBox(ctx, cx - 11 * z, cy - 16 * z, 8 * z, 4 * z, 6 * z, '#38bdf8', '#0369a1', '#0c4a6e');
      drawIsoBox(ctx, cx + 11 * z, cy - 16 * z, 8 * z, 4 * z, 6 * z, '#38bdf8', '#0369a1', '#0c4a6e');
      return 21;
    }
    case 'rotary_pedestal':
    default: {
      drawIsoBox(ctx, cx, cy, 30 * z, 15 * z, 10 * z, '#8391a3', '#5a6676', '#394350');
      drawIsoBox(ctx, cx, cy - 9 * z, 18 * z, 9 * z, 11 * z, '#bcc8d6', '#64748b', '#334155');
      return 15;
    }
  }
}

function drawBarrelModule(ctx, barrelId, baseX, baseY, dirX, dirY, z, barrelColor, animTime, active, sprites, preset) {
  const perpX = -dirY * 0.7;
  const perpY = dirX * 0.35;

  const drawTube = (ox, oy, len, width, col) => {
    const sx = baseX + ox * z;
    const sy = baseY + oy * z;
    const ex = sx + dirX * len * z;
    const ey = sy + dirY * len * z;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = (width + 1.8) * z;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = width * z;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    return { ex, ey };
  };

  switch (barrelId) {
    case 'rifled_heavy': {
      const tip = drawTube(0, 0, 29, 3.6, barrelColor);
      // Bore evacuator collar + muzzle brake
      const mx = baseX + dirX * 14 * z;
      const my = baseY + dirY * 14 * z;
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(mx, my, 3.3 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(tip.ex, tip.ey, 2.8 * z, 0, Math.PI * 2);
      ctx.fill();
      return tip;
    }
    case 'twin_linked': {
      const t1 = drawTube(perpX * 3.8, perpY * 3.8, 22, 2.5, barrelColor);
      const t2 = drawTube(-perpX * 3.8, -perpY * 3.8, 22, 2.5, barrelColor);
      return { ex: (t1.ex + t2.ex) * 0.5, ey: (t1.ey + t2.ey) * 0.5 };
    }
    case 'gatling': {
      const spin = active ? Math.sin(animTime * 28) * 1.4 : 0;
      drawTube(perpX * (2.8 + spin * 0.4), perpY * (2.8 + spin * 0.4), 23, 1.8, '#cbd5e1');
      drawTube(-perpX * (2.8 - spin * 0.4), -perpY * (2.8 - spin * 0.4), 23, 1.8, '#94a3b8');
      const tip = drawTube(0, -1.6, 24, 2.0, barrelColor);
      // Barrel clamp ring
      const rx = baseX + dirX * 17 * z;
      const ry = baseY + dirY * 17 * z;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.6 * z;
      ctx.beginPath();
      ctx.moveTo(rx - perpX * 4 * z, ry - perpY * 4 * z);
      ctx.lineTo(rx + perpX * 4 * z, ry + perpY * 4 * z);
      ctx.stroke();
      return tip;
    }
    case 'coilgun': {
      // Split parallel electromagnetic rails + glowing cyan coils
      const r1 = drawTube(perpX * 2.8, perpY * 2.8, 30, 2.0, '#94a3b8');
      const r2 = drawTube(-perpX * 2.8, -perpY * 2.8, 30, 2.0, '#94a3b8');
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = Math.max(0.9, 1.6 * z);
      for (const d of [8, 15, 22]) {
        const cxm = baseX + dirX * d * z;
        const cym = baseY + dirY * d * z;
        ctx.beginPath();
        ctx.moveTo(cxm - perpX * 3.5 * z, cym - perpY * 3.5 * z);
        ctx.lineTo(cxm + perpX * 3.5 * z, cym + perpY * 3.5 * z);
        ctx.stroke();
      }
      drawGlowSafe(ctx, sprites, 'cyan', (r1.ex + r2.ex) * 0.5, (r1.ey + r2.ey) * 0.5, 9 * z, 0.35, preset);
      return { ex: (r1.ex + r2.ex) * 0.5, ey: (r1.ey + r2.ey) * 0.5 };
    }
    case 'laser_diode': {
      const tip = drawTube(0, 0, 23, 4.0, '#e2e8f0');
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(tip.ex, tip.ey, 2.6 * z, 0, Math.PI * 2);
      ctx.fill();
      drawGlowSafe(ctx, sprites, 'cyan', tip.ex, tip.ey, 9 * z, 0.4, preset);
      return tip;
    }
    case 'cryo_nozzle': {
      const tip = drawTube(0, 0, 18, 3.6, '#bae6fd');
      // Flared frost bell
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(baseX + dirX * 14 * z, baseY + dirY * 14 * z);
      ctx.lineTo(tip.ex + perpX * 5 * z, tip.ey + perpY * 5 * z);
      ctx.lineTo(tip.ex - perpX * 5 * z, tip.ey - perpY * 5 * z);
      ctx.closePath();
      ctx.fill();
      return tip;
    }
    case 'sonic_horn': {
      const tip = drawTube(0, 0, 19, 3.8, '#94a3b8');
      ctx.fillStyle = '#c084fc';
      ctx.strokeStyle = '#581c87';
      ctx.lineWidth = Math.max(0.9, 1.2 * z);
      ctx.beginPath();
      ctx.moveTo(baseX + dirX * 12 * z, baseY + dirY * 12 * z);
      ctx.lineTo(tip.ex + perpX * 7.5 * z, tip.ey + perpY * 7.5 * z);
      ctx.lineTo(tip.ex - perpX * 7.5 * z, tip.ey - perpY * 7.5 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return tip;
    }
    case 'chemical_sprayer': {
      const tip = drawTube(0, 0, 17, 3.0, '#a3e635');
      // Attached green canister on top/rear
      drawIsoCylinder(ctx, baseX - dirX * 3 * z, baseY - dirY * 3 * z, 3.2 * z, 1.7 * z, 6 * z, '#bef264', '#4d7c0f', '#365314');
      return tip;
    }
    case 'plasma_arc': {
      const r1 = drawTube(perpX * 3.4, perpY * 3.4, 24, 2.5, '#cbd5e1');
      const r2 = drawTube(-perpX * 3.4, -perpY * 3.4, 24, 2.5, '#cbd5e1');
      const pulse = 0.65 + Math.sin(animTime * 14) * 0.35;
      const mx = (r1.ex + r2.ex) * 0.5;
      const my = (r1.ey + r2.ey) * 0.5;
      ctx.fillStyle = `rgba(244,63,94,${pulse})`;
      ctx.beginPath();
      ctx.arc(mx, my, 3.6 * z, 0, Math.PI * 2);
      ctx.fill();
      drawGlowSafe(ctx, sprites, 'crimson', mx, my, 12 * z, 0.45 * pulse, preset);
      return { ex: mx, ey: my };
    }
    case 'smoothbore':
    default: {
      return drawTube(0, 0, 22, 3.2, barrelColor);
    }
  }
}

export function drawModularTowerSprite(ctx, sprites, state, s, tower, cx, cy, z, animTime, preset, fx, isUnlocked) {
  const recoil = fx ? fx.recoil * z : 0;
  const flash = fx ? fx.flash : 0;
  const ang = tower?.angleRad ?? s.barrelAngleRad ?? 0;
  const loadout = tower?.loadout || {};
  const chassisId = loadout.chassis || 'rotary_pedestal';
  const barrelId = loadout.barrel || 'smoothbore';
  const opticsId = loadout.optics || 'iron_sight';
  const coolingId = loadout.cooling || 'passive_fin';

  const pivotH = drawChassisModule(ctx, chassisId, cx, cy, z, animTime);
  drawCoolingModule(ctx, coolingId, cx, cy - (pivotH - 7) * z, z, animTime, s.active);

  const wearOn = isUnlocked(state, 'towerHeatWear');
  const heatRatio = wearOn && tower ? clamp((tower.tempC - 80) / Math.max(100, (tower.meltTempC || 450) - 80), 0, 1) : 0;
  const barrelColor = heatRatio > 0.35 ? lerpColor('#e2e8f0', '#f97316', heatRatio) : '#e2e8f0';

  const dirX = Math.cos(ang);
  const dirY = Math.sin(ang) * 0.48;
  const baseX = cx - dirX * recoil;
  const baseY = cy - pivotH * z - dirY * recoil;

  const tip = drawBarrelModule(ctx, barrelId, baseX, baseY, dirX, dirY, z, barrelColor, animTime, s.active, sprites, preset);
  drawOpticsModule(ctx, opticsId, cx, cy - (pivotH + 3) * z, z, animTime, sprites, preset);

  if (heatRatio > 0.55) {
    drawGlowSafe(ctx, sprites, 'orange', tip.ex, tip.ey, 10 * z, 0.35 * heatRatio, preset);
  }

  // Mirage shimmer above superheated barrel
  if (heatRatio > 0.6 && preset?.mirage) {
    ctx.strokeStyle = `rgba(254,215,170,${0.25 + heatRatio * 0.28})`;
    ctx.lineWidth = 0.9 * z;
    for (let i = 0; i < 3; i++) {
      const shift = Math.sin(animTime * 14 + i * 2.1) * 2.5 * z;
      const mx = (baseX + tip.ex) * 0.5 + (i - 1) * 4 * z;
      const my = (baseY + tip.ey) * 0.5 - 8 * z - ((animTime * 16 + i * 4) % 9) * z;
      ctx.beginPath();
      ctx.moveTo(mx + shift, my);
      ctx.lineTo(mx - shift, my - 4 * z);
      ctx.stroke();
    }
  }

  // Muzzle flash wedge + additive glow
  if (flash > 0.01 || s.firingAnim > 0.12) {
    const fInt = flash > 0.01 ? clamp(flash / 0.095, 0, 1) : s.firingAnim;
    drawGlowSafe(ctx, sprites, 'amber', tip.ex, tip.ey, (14 + fInt * 10) * z, 0.65 * fInt, preset);
    ctx.fillStyle = `rgba(254,240,138,${0.85 * fInt})`;
    ctx.beginPath();
    ctx.moveTo(tip.ex, tip.ey);
    ctx.lineTo(tip.ex + dirX * 11 * z - dirY * 5 * z, tip.ey + dirY * 11 * z + dirX * 3 * z);
    ctx.lineTo(tip.ex + dirX * 15 * z, tip.ey + dirY * 15 * z);
    ctx.lineTo(tip.ex + dirX * 11 * z + dirY * 5 * z, tip.ey + dirY * 11 * z - dirX * 3 * z);
    ctx.closePath();
    ctx.fill();
  }

  // Status LED on turret roof
  const rebootOn = isUnlocked(state, 'brownouts') && ((s.meta?.biosRebootTimer || 0) > 0 || (tower?.biosRebootTimer || 0) > 0);
  const lowVolt = isUnlocked(state, 'brownouts') && s.voltage < 0.65;
  ctx.fillStyle = rebootOn ? '#f43f5e' : lowVolt ? '#facc15' : '#4ade80';
  ctx.beginPath();
  ctx.arc(cx - 5 * z, cy - (pivotH + 5) * z, 2.1 * z, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBuildingSprite(ctx, sprites, state, s, cx, cy, z, animTime, preset, isUnlocked) {
  switch (s.type) {
    case 'hq_bunker': {
      // Heavy stepped concrete base with hazard skirt
      drawIsoBox(ctx, cx, cy, 46 * z, 23 * z, 8 * z, '#475569', '#334155', '#1e293b');
      drawHazardEdge(ctx, cx - 21 * z, cy + 1 * z, cx - 2 * z, cy + 10.5 * z, z, 2.6);
      drawHazardEdge(ctx, cx + 2 * z, cy + 10.5 * z, cx + 21 * z, cy + 1 * z, z, 2.6);
      // Main armored command block
      drawIsoBox(ctx, cx, cy - 8 * z, 38 * z, 19 * z, 18 * z, '#64748b', '#475569', '#2b3544');
      // Blast door on left face
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 11 * z, cy - 11 * z, 6.5 * z, 8.5 * z);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(0.7, 0.9 * z);
      ctx.strokeRect(cx - 11 * z, cy - 11 * z, 6.5 * z, 8.5 * z);
      // Recessed glowing command bridge deck
      drawIsoBox(ctx, cx, cy - 26 * z, 24 * z, 12 * z, 9 * z, '#38bdf8', '#0284c7', '#035782');
      // Dark window band across command bridge
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(cx - 9 * z, cy - 31 * z, 18 * z, 3 * z);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(cx - 8 * z, cy - 30.5 * z, 6 * z, 1.8 * z);
      ctx.fillRect(cx + 1 * z, cy - 30.5 * z, 6 * z, 1.8 * z);
      // Roof antenna + spinning radar bar
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 35 * z);
      ctx.lineTo(cx, cy - 50 * z);
      ctx.stroke();
      const pulse = 0.45 + Math.sin(animTime * 4) * 0.4;
      ctx.fillStyle = `rgba(74,222,128,${pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 50 * z, 3 * z, 0, Math.PI * 2);
      ctx.fill();
      drawGlowSafe(ctx, sprites, 'cyan', cx, cy - 50 * z, 11 * z, 0.38 * pulse, preset);
      return true;
    }
    case 'extractor': {
      // Heavy industrial pad + yellow mining frame
      drawIsoBox(ctx, cx, cy, 34 * z, 17 * z, 8 * z, '#525e6c', '#3b4550', '#272f38');
      drawHazardEdge(ctx, cx - 15 * z, cy + 1 * z, cx - 1 * z, cy + 8 * z, z, 2.0);
      drawIsoBox(ctx, cx - 2 * z, cy - 8 * z, 24 * z, 12 * z, 9 * z, '#d97706', '#b45309', '#78350f');
      // Animated vertical drill rig / hydraulic head
      const bob = s.active ? Math.abs(Math.sin(animTime * 5.2)) * 5 * z : 0;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.0 * z;
      ctx.beginPath();
      ctx.moveTo(cx - 7 * z, cy - 12 * z);
      ctx.lineTo(cx - 7 * z, cy - 30 * z);
      ctx.moveTo(cx + 7 * z, cy - 12 * z);
      ctx.lineTo(cx + 7 * z, cy - 30 * z);
      ctx.stroke();
      drawIsoBox(ctx, cx, cy - 14 * z - bob, 14 * z, 7 * z, 10 * z, '#e2e8f0', '#94a3b8', '#475569');
      // Spinning auger tip
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(cx - 3 * z, cy - 14 * z - bob);
      ctx.lineTo(cx + 3 * z, cy - 14 * z - bob);
      ctx.lineTo(cx, cy - 6 * z - bob);
      ctx.closePath();
      ctx.fill();
      return true;
    }
    case 'smelter': {
      drawIsoBox(ctx, cx, cy, 36 * z, 18 * z, 12 * z, '#7c2d12', '#5c200b', '#3a1306');
      drawIsoBox(ctx, cx - 2 * z, cy - 12 * z, 28 * z, 14 * z, 9 * z, '#9a3412', '#70260d', '#3e1406');
      // Glowing furnace hearth window
      const glow = 0.65 + Math.sin(animTime * 6) * 0.25;
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(cx - 9 * z, cy - 11 * z, 13 * z, 8 * z);
      ctx.fillStyle = `rgba(251,146,60,${glow})`;
      ctx.fillRect(cx - 7.5 * z, cy - 9.5 * z, 10 * z, 5.5 * z);
      if (s.active) {
        drawGlowSafe(ctx, sprites, 'orange', cx - 2.5 * z, cy - 7 * z, 15 * z, 0.42 * glow, preset);
      }
      // Twin steel smokestacks
      drawIsoCylinder(ctx, cx + 8 * z, cy - 18 * z, 4.2 * z, 2.2 * z, 18 * z, '#475569', '#334155', '#1e293b');
      drawIsoCylinder(ctx, cx + 1 * z, cy - 20 * z, 3.2 * z, 1.7 * z, 12 * z, '#64748b', '#475569', '#1e293b');
      if (s.active) {
        const puff = (animTime * 0.75) % 1;
        ctx.fillStyle = `rgba(148,163,184,${(1 - puff) * 0.4})`;
        ctx.beginPath();
        ctx.arc(cx + 8 * z + puff * 9 * z, cy - 37 * z - puff * 15 * z, (3.5 + puff * 6) * z, 0, Math.PI * 2);
        ctx.fill();
      }
      return true;
    }
    case 'ammo_press': {
      drawIsoBox(ctx, cx, cy, 34 * z, 17 * z, 10 * z, '#4d7c0f', '#365314', '#1a2e05');
      // Overhead steel stamping arch
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.4 * z;
      ctx.beginPath();
      ctx.moveTo(cx - 9 * z, cy - 9 * z);
      ctx.lineTo(cx - 9 * z, cy - 23 * z);
      ctx.lineTo(cx + 9 * z, cy - 23 * z);
      ctx.lineTo(cx + 9 * z, cy - 9 * z);
      ctx.stroke();
      // Animated hydraulic stamp die
      const piston = s.active ? Math.sin(animTime * 6.5) * 3.2 * z : 0;
      drawIsoBox(ctx, cx, cy - 11 * z + piston, 14 * z, 7 * z, 7 * z, '#e2e8f0', '#94a3b8', '#475569');
      // Small brass hopper accent
      drawIsoBox(ctx, cx + 10 * z, cy - 8 * z, 7 * z, 4 * z, 5 * z, '#facc15', '#ca8a04', '#854d0e');
      return true;
    }
    case 'conveyor': {
      drawIsoBox(ctx, cx, cy, 34 * z, 17 * z, 4.8 * z, '#2c3645', '#1c2430', '#11161f');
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
      const phase = (animTime * (powered ? 2.4 : 0)) % 1;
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
      return true;
    }
    case 'pipe': {
      const leaking = isUnlocked(state, 'coolantPipes') && s.meta?.leaking;
      drawIsoBox(ctx, cx, cy, 28 * z, 14 * z, 5 * z, '#1e3a5f', '#172554', '#0f172a');
      ctx.strokeStyle = leaking ? '#f43f5e' : '#38bdf8';
      ctx.lineWidth = Math.max(2, 4.2 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 12 * z, cy - 5.2 * z);
      ctx.lineTo(cx + 12 * z, cy - 5.2 * z);
      ctx.stroke();
      // Pipe flange rings
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(1, 1.8 * z);
      for (const fx of [-7, 0, 7]) {
        ctx.beginPath();
        ctx.moveTo(cx + fx * z, cy - 8 * z);
        ctx.lineTo(cx + fx * z, cy - 2.5 * z);
        ctx.stroke();
      }
      if (leaking) {
        drawGlowSafe(ctx, sprites, 'crimson', cx, cy - 5 * z, 10 * z, 0.45, preset);
      }
      return true;
    }
    case 'fiber_cable': {
      drawIsoBox(ctx, cx, cy, 22 * z, 11 * z, 2.5 * z, '#0f172a', '#083344', '#042f2e');
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = Math.max(1, 1.6 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 9 * z, cy - 2.5 * z);
      ctx.lineTo(cx + 9 * z, cy - 2.5 * z);
      ctx.stroke();
      const pulse = 0.5 + Math.sin(animTime * 8 + s.x) * 0.45;
      ctx.fillStyle = `rgba(103,232,249,${pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 3 * z, 2.1 * z, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
    case 'diesel_gen': {
      // Heavy yellow genset container + dark louvered vents
      drawIsoBox(ctx, cx, cy, 38 * z, 19 * z, 15 * z, '#ca9a08', '#9c7306', '#694b05');
      ctx.fillStyle = '#1e293b';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(cx - 12 * z, cy - (4 + i * 3.4) * z, 9 * z, 1.8 * z);
      }
      // Fuel level LED bar on right face
      const fuelRatio = clamp((s.meta?.fuelCount ?? 20) / 30, 0, 1);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx + 5 * z, cy - 11 * z, 4 * z, 9 * z);
      ctx.fillStyle = fuelRatio > 0.35 ? '#4ade80' : '#f43f5e';
      const fh = Math.max(1, fuelRatio * 7.5) * z;
      ctx.fillRect(cx + 5.6 * z, cy - 2.8 * z - fh, 2.8 * z, fh);
      // Exhaust stack + animated smoke puffs
      drawIsoCylinder(ctx, cx - 8 * z, cy - 15 * z, 3.6 * z, 1.9 * z, 16 * z, '#475569', '#334155', '#1e293b');
      if (s.active && (s.meta?.fuelCount ?? 1) > 0) {
        const puffT = (animTime * 0.9) % 1;
        ctx.fillStyle = `rgba(148,163,184,${(1 - puffT) * 0.48})`;
        ctx.beginPath();
        ctx.arc(cx - 8 * z + puffT * 10 * z, cy - 32 * z - puffT * 18 * z, (4 + puffT * 8) * z, 0, Math.PI * 2);
        ctx.fill();
      }
      return true;
    }
    case 'solar_array': {
      // Pedestal mount + angled photovoltaic panel grid
      drawIsoCylinder(ctx, cx, cy, 4 * z, 2.2 * z, 6 * z, '#94a3b8', '#475569', '#1e293b');
      drawIsoBox(ctx, cx, cy - 5 * z, 34 * z, 17 * z, 3.2 * z, '#1d4ed8', '#1e40af', '#1e3a8a', '#93c5fd');
      // Solar cell grid lines
      ctx.strokeStyle = 'rgba(147,197,253,0.55)';
      ctx.lineWidth = Math.max(0.6, 0.9 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 8.5 * z, cy - 8.2 * z - 4.25 * z);
      ctx.lineTo(cx + 8.5 * z, cy - 8.2 * z + 4.25 * z);
      ctx.moveTo(cx + 8.5 * z, cy - 8.2 * z - 4.25 * z);
      ctx.lineTo(cx - 8.5 * z, cy - 8.2 * z + 4.25 * z);
      ctx.stroke();
      const dust = s.meta?.dust || 0;
      if (dust > 0.05) {
        ctx.fillStyle = `rgba(217,119,6,${dust * 0.55})`;
        traceDiamond(ctx, cx, cy - 8.2 * z, 16 * z, 8 * z);
        ctx.fill();
      }
      return true;
    }
    case 'wind_turbine': {
      drawIsoBox(ctx, cx, cy, 18 * z, 9 * z, 4 * z, '#64748b', '#475569', '#334155');
      drawIsoCylinder(ctx, cx, cy - 4 * z, 4.5 * z, 2.4 * z, 33 * z, '#e2e8f0', '#94a3b8', '#475569');
      // Nacelle pod
      drawIsoBox(ctx, cx, cy - 36 * z, 10 * z, 5 * z, 4.5 * z, '#f8fafc', '#cbd5e1', '#64748b');
      if (!s.meta?.bladesSheared) {
        const ang = s.meta?.braked ? 0.3 : animTime * 3.8;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.6 * z;
        for (let i = 0; i < 3; i++) {
          const a = ang + (i * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 38 * z);
          ctx.lineTo(cx + Math.cos(a) * 17 * z, cy - 38 * z + Math.sin(a) * 17 * z);
          ctx.stroke();
        }
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(cx, cy - 38 * z, 2.2 * z, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(cx, cy - 38 * z, 3.8 * z, 0, Math.PI * 2);
        ctx.fill();
      }
      return true;
    }
    case 'nuclear_reactor': {
      // Heavy containment concrete slab with hazard skirt
      drawIsoBox(ctx, cx, cy, 46 * z, 23 * z, 11 * z, '#5a6b5e', '#3f4f44', '#26332b');
      drawHazardEdge(ctx, cx - 21 * z, cy + 1 * z, cx - 2 * z, cy + 10.5 * z, z, 2.6);
      drawHazardEdge(ctx, cx + 2 * z, cy + 10.5 * z, cx + 21 * z, cy + 1 * z, z, 2.6);
      // Hyperbolic cooling tower body
      ctx.fillStyle = '#7c8794';
      ctx.beginPath();
      ctx.moveTo(cx - 17 * z, cy - 10 * z);
      ctx.quadraticCurveTo(cx - 11 * z, cy - 26 * z, cx - 13 * z, cy - 40 * z);
      ctx.lineTo(cx + 13 * z, cy - 40 * z);
      ctx.quadraticCurveTo(cx + 11 * z, cy - 26 * z, cx + 17 * z, cy - 10 * z);
      ctx.closePath();
      ctx.fill();
      // Right-side shadow band
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10 * z);
      ctx.lineTo(cx + 17 * z, cy - 10 * z);
      ctx.quadraticCurveTo(cx + 11 * z, cy - 26 * z, cx + 13 * z, cy - 40 * z);
      ctx.lineTo(cx, cy - 40 * z);
      ctx.closePath();
      ctx.fill();
      // Hazard band around waist
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 12.2 * z, cy - 23 * z, 24.4 * z, 2.4 * z);
      // Glowing open reactor crown
      const hot = isUnlocked(state, 'nuclearReactor') && s.tempC > 750;
      const glow = hot ? 0.65 + Math.sin(animTime * 10) * 0.35 : 0.5;
      ctx.fillStyle = hot ? `rgba(244,63,94,${glow})` : `rgba(163,230,53,${glow})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 40 * z, 12.5 * z, 6.2 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      drawGlowSafe(ctx, sprites, hot ? 'crimson' : 'lime', cx, cy - 40 * z, 25 * z, hot ? 0.62 * glow : 0.34, preset);
      return true;
    }
    case 'power_line': {
      const col = PHASE_COLORS[s.powerPhase] || '#facc15';
      // Steel lattice pylon legs
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(1.1, 1.6 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 5 * z, cy);
      ctx.lineTo(cx - 1.5 * z, cy - 22 * z);
      ctx.moveTo(cx + 5 * z, cy);
      ctx.lineTo(cx + 1.5 * z, cy - 22 * z);
      ctx.stroke();
      // Cross arm + insulators
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.1 * z;
      ctx.beginPath();
      ctx.moveTo(cx - 11 * z, cy - 19 * z);
      ctx.lineTo(cx + 11 * z, cy - 19 * z);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx - 9 * z, cy - 20.5 * z, 2.3 * z, 0, Math.PI * 2);
      ctx.arc(cx, cy - 22.5 * z, 2.0 * z, 0, Math.PI * 2);
      ctx.arc(cx + 9 * z, cy - 20.5 * z, 2.3 * z, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
    case 'wireless_relay': {
      drawIsoBox(ctx, cx, cy, 20 * z, 10 * z, 8 * z, '#0891b2', '#0e7490', '#155e75');
      // Lattice mast
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.moveTo(cx - 4 * z, cy - 8 * z);
      ctx.lineTo(cx, cy - 42 * z);
      ctx.lineTo(cx + 4 * z, cy - 8 * z);
      ctx.stroke();
      // Parabolic side dish
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(cx + 4 * z, cy - 28 * z, 4.5 * z, 2.6 * z, -0.5, 0, Math.PI * 2);
      ctx.fill();
      const rPhase = (animTime * 0.85) % 1;
      ctx.strokeStyle = `rgba(34,211,238,${(1 - rPhase) * 0.6})`;
      ctx.lineWidth = 1.4 * z;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 40 * z, (6 + rPhase * 24) * z, (3 + rPhase * 12) * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      drawGlowSafe(ctx, sprites, 'cyan', cx, cy - 41 * z, 11 * z, 0.42, preset);
      return true;
    }
    case 'drone_pad': {
      drawIsoBox(ctx, cx, cy, 36 * z, 18 * z, 5 * z, '#334155', '#1e293b', '#0f172a');
      drawHazardEdge(ctx, cx - 16 * z, cy + 1 * z, cx - 1 * z, cy + 8.5 * z, z, 1.9);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 5 * z, 10 * z, 5 * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.font = `bold ${Math.max(8, Math.round(9.5 * z))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('H', cx, cy - 2.3 * z);
      // Corner beacon lights
      const on = Math.sin(animTime * 6) > 0;
      ctx.fillStyle = on ? '#22d3ee' : '#0369a1';
      ctx.beginPath();
      ctx.arc(cx - 12 * z, cy - 5 * z, 1.5 * z, 0, Math.PI * 2);
      ctx.arc(cx + 12 * z, cy - 5 * z, 1.5 * z, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
    case 'sump_pump': {
      drawIsoBox(ctx, cx, cy, 30 * z, 15 * z, 6 * z, '#0369a1', '#075985', '#0c4a6e');
      // Blue drainage intake grate
      ctx.fillStyle = '#0f172a';
      traceDiamond(ctx, cx - 4 * z, cy - 6.2 * z, 8 * z, 4 * z);
      ctx.fill();
      // Spinning impeller disc
      const pAng = s.active ? animTime * 6 : 0;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(1, 1.6 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 4 * z + Math.cos(pAng) * 4 * z, cy - 6.2 * z + Math.sin(pAng) * 2 * z);
      ctx.lineTo(cx - 4 * z - Math.cos(pAng) * 4 * z, cy - 6.2 * z - Math.sin(pAng) * 2 * z);
      ctx.stroke();
      // Upright pump motor + elbow pipe
      drawIsoCylinder(ctx, cx + 7 * z, cy - 5 * z, 5 * z, 2.7 * z, 11 * z, '#38bdf8', '#0284c7', '#075985');
      return true;
    }
    case 'janitor_bay': {
      // Compact purple service bay with roll-up shutter
      drawIsoBox(ctx, cx, cy, 32 * z, 16 * z, 15 * z, '#7c3aed', '#5b21b6', '#3b0764');
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 9 * z, cy - 9 * z, 9 * z, 9 * z);
      // Tiny parked sweeper bot silhouette
      drawIsoCylinder(ctx, cx - 5 * z, cy + 1 * z, 4 * z, 2.1 * z, 3 * z, '#facc15', '#ca8a04', '#713f12');
      // Roof beacon
      const blink = 0.4 + Math.sin(animTime * 5) * 0.4;
      ctx.fillStyle = `rgba(250,204,21,${blink})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 16.5 * z, 2.3 * z, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
    case 'incinerator': {
      drawIsoBox(ctx, cx, cy, 34 * z, 17 * z, 13 * z, '#b91c1c', '#7f1d1d', '#450a0a');
      // Glowing firebox grate
      const fire = 0.65 + Math.sin(animTime * 9) * 0.25;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 8 * z, cy - 8 * z, 10 * z, 6.5 * z);
      ctx.fillStyle = `rgba(249,115,22,${fire})`;
      ctx.fillRect(cx - 6.8 * z, cy - 6.8 * z, 7.6 * z, 4.5 * z);
      if (s.active) {
        drawGlowSafe(ctx, sprites, 'orange', cx - 3 * z, cy - 5 * z, 12 * z, 0.35 * fire, preset);
      }
      // Tall incinerator stack
      drawIsoCylinder(ctx, cx + 6 * z, cy - 13 * z, 4.5 * z, 2.4 * z, 19 * z, '#334155', '#1e293b', '#0f172a');
      return true;
    }
    case 'barricade': {
      // Concrete Jersey barrier with high-vis caution stripes
      drawIsoBox(ctx, cx, cy, 32 * z, 12 * z, 5 * z, '#94a3b8', '#64748b', '#475569');
      drawIsoBox(ctx, cx, cy - 5 * z, 28 * z, 8 * z, 8 * z, '#cbd5e1', '#768291', '#475569');
      drawHazardEdge(ctx, cx - 12 * z, cy - 8 * z, cx + 12 * z, cy - 8 * z, z, 2.5);
      return true;
    }
    case 'bridge_span': {
      // Elevated steel truss deck with side rails
      drawIsoBox(ctx, cx, cy, 42 * z, 21 * z, 6 * z, '#64748b', '#475569', '#2b3544');
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(1, 1.5 * z);
      ctx.beginPath();
      ctx.moveTo(cx - 20 * z, cy - 9 * z);
      ctx.lineTo(cx, cy - 19 * z);
      ctx.lineTo(cx + 20 * z, cy - 9 * z);
      ctx.stroke();
      return true;
    }
    case 'operator_desk': {
      drawIsoBox(ctx, cx, cy, 26 * z, 13 * z, 9 * z, '#14b8a6', '#0f766e', '#115e59');
      // Dual glowing monitors
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 7 * z, cy - 15 * z, 6 * z, 4.5 * z);
      ctx.fillRect(cx + 1 * z, cy - 15 * z, 6 * z, 4.5 * z);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(cx - 6.2 * z, cy - 14.2 * z, 4.4 * z, 2.8 * z);
      ctx.fillRect(cx + 1.8 * z, cy - 14.2 * z, 4.4 * z, 2.8 * z);
      // Operator helmet dot
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx, cy - 12 * z, 3.3 * z, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
    default:
      return false;
  }
}
