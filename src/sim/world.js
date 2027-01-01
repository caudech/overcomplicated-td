// src/sim/world.js — 4 Z-layer world generation, pathfinding, weather, seasons, and live environmental fields.
import {
  BUILDINGS,
  FOUNDATIONS,
  GRID_SIZE,
  PRESETS,
  SECTOR_SIZE,
  SEASONS,
  SURFACES,
  WEATHER_TYPES,
  Z_LEVELS
} from '../config/data.js';
import { isUnlocked } from './unlocks.js';

const UNREACHABLE = 999999;

const DIR_VECTORS = [
  { dx: 1, dy: 0 },  // 0: East
  { dx: 0, dy: 1 },  // 1: South
  { dx: -1, dy: 0 }, // 2: West
  { dx: 0, dy: -1 }  // 3: North
];

const NEIGHBORS_8 = [
  { dx: 1, dy: 0, cost: 1 },
  { dx: -1, dy: 0, cost: 1 },
  { dx: 0, dy: 1, cost: 1 },
  { dx: 0, dy: -1, cost: 1 },
  { dx: 1, dy: 1, cost: 1.414 },
  { dx: -1, dy: 1, cost: 1.414 },
  { dx: 1, dy: -1, cost: 1.414 },
  { dx: -1, dy: -1, cost: 1.414 }
];

const NEIGHBORS_4 = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 }
];

const WEATHER_WEIGHTS = [
  { type: 'clear', weight: 40 },
  { type: 'rain', weight: 20 },
  { type: 'fog', weight: 14 },
  { type: 'heatwave', weight: 9 },
  { type: 'acid_rain', weight: 7 },
  { type: 'blizzard', weight: 6 },
  { type: 'solar_flare', weight: 4 }
];

// Deterministic mulberry32 PRNG that returns a stateful function
export function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextStateRng(state) {
  let a = state.meta.rngState >>> 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  state.meta.rngState = a >>> 0;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function inBounds(x, y, z = 0) {
  return x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE && z >= -1 && z <= 2;
}

export function getSectorLabel(x, y) {
  const col = Math.min(5, Math.max(0, Math.floor(x / SECTOR_SIZE)));
  const row = Math.min(5, Math.max(0, Math.floor(y / SECTOR_SIZE)));
  const letter = String.fromCharCode(65 + col);
  return `${letter}${row + 1}`;
}

export function tileIndex(x, y) {
  return y * GRID_SIZE + x;
}

export function getTile(world, x, y, z = 0) {
  if (!inBounds(x, y, z)) return null;
  const layer = world.layers[z + 1];
  return layer ? layer[tileIndex(x, y)] || null : null;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function makeTile(x, y, z, surfaceId, elevation = 0) {
  const def = SURFACES[surfaceId] || SURFACES.soil;
  return {
    x,
    y,
    z,
    surface: surfaceId,
    elevation,
    moisture: surfaceId === 'water' ? 1 : surfaceId === 'mud' ? 0.72 : surfaceId === 'ice' ? 0.65 : surfaceId === 'soil' ? 0.24 : 0.08,
    ice: surfaceId === 'ice' ? 0.85 : 0,
    tempC: 19,
    noiseDb: 30,
    pollution: 0,
    smoke: 0,
    gas: 0,
    acid: 0,
    oil: 0,
    fire: 0,
    casings: 0,
    corpses: 0,
    debris: 0,
    craterDepth: surfaceId === 'crater' ? 0.65 : 0,
    voltage: 0,
    powerPhase: null,
    latencyMs: 999,
    loadTons: 0,
    maxLoadTons: z === 1 ? 40 : 120,
    losVisibility: 1,
    windVx: 1.8,
    windVy: 0.6,
    chaff: 0,
    hasPipe: false,
    hasWaterMain: false,
    hasConduit: false,
    hasFiber: false,
    hasPowerLine: false,
    foundation: null,
    cureProgress: 1,
    structureId: null,
    walkable: def.walkable,
    moveCost: def.moveCost,
    sector: getSectorLabel(x, y)
  };
}

function isOnSegment(x, y, x1, y1, x2, y2) {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  return (x1 === x2 && x === x1 && y >= minY && y <= maxY) ||
         (y1 === y2 && y === y1 && x >= minX && x <= maxX);
}

function buildRoadMask() {
  const set = new Set();
  const addLine = (x1, y1, x2, y2) => {
    const dx = Math.sign(x2 - x1);
    const dy = Math.sign(y2 - y1);
    let x = x1;
    let y = y1;
    set.add(`${x},${y}`);
    while (x !== x2 || y !== y2) {
      x += dx;
      y += dy;
      set.add(`${x},${y}`);
    }
  };
  // West Highway to HQ (20, 18)
  addLine(0, 8, 6, 8);
  addLine(6, 8, 6, 17);
  addLine(6, 17, 19, 17);
  addLine(19, 17, 19, 18);
  addLine(19, 18, 20, 18);
  // North Ridge to HQ (20, 18)
  addLine(9, 0, 9, 6);
  addLine(9, 6, 20, 6);
  addLine(20, 6, 20, 18);
  // Central connector between West and North routes
  addLine(6, 8, 9, 8);
  addLine(9, 6, 9, 8);
  // Secondary gravel service spur around south-east
  addLine(14, 17, 14, 21);
  addLine(14, 21, 20, 21);
  addLine(20, 21, 20, 18);
  return set;
}

function buildRiverMask() {
  const set = new Set();
  const coords = [
    [10, 0], [10, 1], [10, 2], [10, 3], [10, 4], [10, 5],
    [10, 6], [10, 7], [10, 8], [10, 9],
    [9, 9], [9, 10], [9, 11], [9, 12], [9, 13], [9, 14], [9, 15],
    [8, 15], [8, 16], [8, 17], [8, 18], [8, 19], [8, 20], [8, 21], [8, 22], [8, 23],
    // Small eastern drainage pond
    [1, 14], [2, 14], [2, 15], [3, 15]
  ];
  for (const [x, y] of coords) {
    set.add(`${x},${y}`);
  }
  return set;
}

export function createWorld(presetId = 'starter_site', seed = 1337) {
  const preset = PRESETS[presetId] || PRESETS.starter_site;
  const rng = createRng(seed);
  const roadMask = buildRoadMask();
  const riverMask = buildRiverMask();

  const hq = {
    x: 20,
    y: 18,
    integrity: preset.hqIntegrity,
    maxIntegrity: 1000,
    spawns: [
      { id: 'spawn_west', x: 0, y: 8, label: 'West Highway' },
      { id: 'spawn_north', x: 9, y: 0, label: 'North Ridge' }
    ]
  };

  // Create 4 flat layers (index = z + 1)
  const layers = Z_LEVELS.map(() => new Array(GRID_SIZE * GRID_SIZE));

  // Pre-choose 4 geothermal vents on Z=-1
  const ventCoords = [
    [4, 5],
    [14, 3],
    [5, 19],
    [21, 11]
  ];
  const ventSet = new Set(ventCoords.map(([x, y]) => `${x},${y}`));

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const idx = tileIndex(x, y);
      const key = `${x},${y}`;
      const isRoad = roadMask.has(key);
      const isRiver = riverMask.has(key);
      const onPad = x >= 12 && x <= 18 && y >= 10 && y <= 14;
      const onHqPad = x >= 19 && x <= 22 && y >= 17 && y <= 20;

      // Sculpt elevation 0..3 smoothly
      const hillA = Math.exp(-(((x - 3) ** 2 + (y - 3) ** 2) / 14));
      const hillB = Math.exp(-(((x - 16) ** 2 + (y - 3) ** 2) / 12));
      const hillC = Math.exp(-(((x - 3) ** 2 + (y - 20) ** 2) / 16));
      const hillD = Math.exp(-(((x - 21) ** 2 + (y - 9) ** 2) / 10));
      let elev = Math.floor((hillA + hillB + hillC + hillD) * 2.4 + rng() * 0.25);
      elev = clamp(elev, 0, 3);

      // Surface Z = 0
      let z0Surface = 'soil';
      if (isRiver) {
        elev = 0;
        z0Surface = 'water';
      } else if (isRoad) {
        elev = isOnSegment(x, y, 14, 17, 14, 21) || isOnSegment(x, y, 14, 21, 20, 21) ? 0 : 1;
        z0Surface = (x === 14 && y >= 18) || (y === 21 && x >= 14 && x <= 19) ? 'gravel' : 'asphalt';
      } else if (onPad || onHqPad) {
        elev = 1;
        z0Surface = 'concrete';
      } else if (elev === 0 && (Math.abs(x - 9) <= 2 || (x <= 5 && y >= 12 && y <= 17))) {
        z0Surface = rng() < 0.48 ? 'mud' : 'soil';
      } else if (elev >= 2 && rng() < 0.35) {
        z0Surface = 'gravel';
      } else if (x === 2 && y === 4) {
        z0Surface = 'crater';
      } else if (x >= 2 && x <= 4 && y >= 19 && y <= 20) {
        z0Surface = 'ice';
      }

      const t0 = makeTile(x, y, 0, z0Surface, elev);
      if (z0Surface === 'crater') {
        t0.debris = 2;
        t0.moisture = 0.42;
      }
      if (presetId === 'starter_site' && onPad && x === 16 && y === 10) {
        t0.foundation = 'cured_concrete';
        t0.cureProgress = 1;
      }
      layers[1][idx] = t0;

      // Subterranean Z = -1
      let zm1Surface = 'dirt';
      if (ventSet.has(key)) {
        zm1Surface = 'geothermal_vent';
      } else if (isRoad) {
        zm1Surface = 'water_main';
      } else if (onPad || (y === 14 && x >= 12 && x <= 19) || (x === 15 && y >= 10 && y <= 17)) {
        zm1Surface = 'conduit_trench';
      } else if (x === 0 || y === 0 || x === GRID_SIZE - 1 || y === GRID_SIZE - 1 || rng() < 0.14) {
        zm1Surface = 'bedrock';
      }
      const tm1 = makeTile(x, y, -1, zm1Surface, 0);
      tm1.hasWaterMain = isRoad;
      tm1.hasConduit = zm1Surface === 'conduit_trench';
      tm1.hasPipe = onPad && x >= 13 && x <= 17 && y === 13;
      if (ventSet.has(key)) {
        tm1.tempC = 148;
        tm1.gas = 0.22;
      }
      layers[0][idx] = tm1;

      // Elevated Z = +1
      let z1Surface = 'air';
      if (isRoad && isRiver) {
        z1Surface = 'bridge_span';
      } else if ((x === 16 || x === 17) && y === 9) {
        z1Surface = 'sniper_deck';
      } else if ((x >= 12 && x <= 14) && y === 9) {
        z1Surface = 'scaffolding';
      } else if (x === 15 && y >= 7 && y <= 9) {
        z1Surface = 'conveyor_bridge';
      }
      const t1 = makeTile(x, y, 1, z1Surface, 0);
      if (z1Surface === 'bridge_span') t1.maxLoadTons = 45;
      if (z1Surface === 'sniper_deck') t1.maxLoadTons = 28;
      if (z1Surface === 'scaffolding') t1.maxLoadTons = 22;
      if (z1Surface === 'conveyor_bridge') t1.maxLoadTons = 18;
      layers[2][idx] = t1;

      // Airspace Z = +2
      const t2 = makeTile(x, y, 2, 'airspace', 0);
      t2.windVx = 1.8 + Math.sin(y * 0.35) * 0.4;
      t2.windVy = 0.6 + Math.cos(x * 0.3) * 0.35;
      layers[3][idx] = t2;
    }
  }

  // Place starter structures and HQ compound
  const structures = [];
  let nextEntityId = 1;

  const pushStructure = (spec) => {
    const def = BUILDINGS[spec.type];
    if (!def) return null;
    const id = `str_${nextEntityId++}`;
    const s = {
      id,
      type: spec.type,
      label: spec.label || def.label,
      x: spec.x,
      y: spec.y,
      z: spec.z ?? 0,
      rotation: spec.rotation ?? 0,
      hp: def.maxHp,
      maxHp: def.maxHp,
      active: true,
      powerPhase: spec.powerPhase ?? null,
      powerDrawKw: def.powerDrawKw,
      powerOutputKw: def.powerOutputKw,
      voltage: 1.0,
      tempC: spec.type === 'smelter' ? 142 : spec.type === 'diesel_gen' ? 86 : 24,
      noiseDb: def.noiseDb,
      latencyMs: 12,
      loadTons: def.loadTons,
      foundationType: spec.foundationType || null,
      cureProgress: 1,
      operatorId: null,
      hopperAmmo: spec.hopperAmmo || null,
      hopperCount: spec.hopperCount || 0,
      cooldown: 0,
      barrelAngleRad: Math.PI,
      firingAnim: 0,
      sector: spec.sector || getSectorLabel(spec.x, spec.y),
      meta: {}
    };
    structures.push(s);

    const tile = layers[s.z + 1][tileIndex(s.x, s.y)];
    tile.structureId = id;
    if (!def.walkable) {
      tile.walkable = false;
      tile.moveCost = 99;
    }
    if (spec.type === 'power_line' || spec.type === 'diesel_gen' || spec.powerPhase) {
      tile.hasPowerLine = spec.type === 'power_line' || spec.type === 'diesel_gen';
      tile.powerPhase = s.powerPhase;
    }
    if (spec.type === 'wireless_relay') {
      tile.hasFiber = true;
    }
    if (spec.foundationType && FOUNDATIONS.some((f) => f.id === spec.foundationType)) {
      tile.foundation = spec.foundationType;
      tile.cureProgress = 1;
    }
    return s;
  };

  // HQ Bunker always present
  pushStructure({
    type: 'hq_bunker',
    label: 'HQ Command Bunker',
    x: hq.x,
    y: hq.y,
    z: 0,
    rotation: 2,
    powerPhase: 'C',
    sector: getSectorLabel(hq.x, hq.y)
  });

  // Starter preset structures
  const starterStaff = [];
  for (const spec of preset.structures) {
    const s = pushStructure(spec);
    if (s && s.type === 'operator_desk') {
      const empId = `emp_${nextEntityId++}`;
      starterStaff.push({
        id: empId,
        name: 'Op. Chen',
        role: 'operator',
        fatigue: 18,
        hunger: 22,
        morale: 84,
        caffeine: 76,
        certTier: 1,
        wage: 65,
        stress: 14,
        assignedStructureId: s.id,
        isSpy: false
      });
      s.operatorId = empId;
    }
  }

  // Link starter operator to Turret #1 and seed realistic initial brass casings & smoke
  if (presetId === 'starter_site') {
    const turret = structures.find((s) => s.type === 'basic_turret');
    if (turret && starterStaff[0]) {
      turret.operatorId = starterStaff[0].id;
    }
    const casingA = layers[1][tileIndex(15, 10)];
    const casingB = layers[1][tileIndex(15, 9)];
    casingA.casings = 6;
    casingB.casings = 3;
    const smokeTile = layers[3][tileIndex(13, 14)];
    smokeTile.smoke = 0.35;
    smokeTile.pollution = 0.38;
  }

  const world = {
    size: GRID_SIZE,
    zLevels: [...Z_LEVELS],
    layers,
    time: {
      day: 1,
      hour: 9.5,
      seasonIndex: 0,
      lunarPhase: 0.25,
      sunlight: 0.9,
      ambientTempC: 19.5
    },
    weather: {
      type: 'clear',
      intensity: 0.0,
      timer: 50,
      gustTimer: 19,
      targetWindX: 2.1,
      targetWindY: 0.7,
      windSpeed: 2.2,
      windDirDeg: 18,
      solarFlareActive: false
    },
    flowField: {
      dist: new Array(GRID_SIZE * GRID_SIZE).fill(UNREACHABLE),
      dirX: new Array(GRID_SIZE * GRID_SIZE).fill(0),
      dirY: new Array(GRID_SIZE * GRID_SIZE).fill(0),
      dirty: true,
      version: 0
    },
    adaptationProfile: {
      lastWaveAnalyzed: 0,
      damageShares: {
        kinetic: 0.45,
        energy: 0.14,
        acid: 0.06,
        cryo: 0.05,
        sonic: 0.05,
        emp: 0.1,
        fire: 0.15
      },
      activeGears: []
    },
    environmentMeta: {
      peakNoiseDb: 0,
      maxTempC: 20,
      meanLatencyMs: 0,
      smokeCoveragePct: 0,
      debrisCount: 0,
      lastComputeTick: 0
    }
  };

  computeFlowField(world, hq);

  return { world, structures, hq, starterStaff, nextEntityId };
}

function tileTraversalCost(world, x, y) {
  const t0 = getTile(world, x, y, 0);
  if (!t0) return UNREACHABLE;
  // Allow Z=+1 bridge span to carry ground units across water
  if (t0.surface === 'water') {
    const t1 = getTile(world, x, y, 1);
    if (t1 && t1.surface === 'bridge_span' && t1.walkable) {
      return t1.moveCost;
    }
    return UNREACHABLE;
  }
  if (!t0.walkable) return UNREACHABLE;
  return t0.moveCost + t0.moisture * 0.45 + Math.min(1.5, t0.debris * 0.18);
}

// Dijkstra flow field across Z=0 (with Z=+1 bridge support)
export function computeFlowField(world, hq) {
  const total = GRID_SIZE * GRID_SIZE;
  const dist = new Array(total).fill(UNREACHABLE);
  const dirX = new Array(total).fill(0);
  const dirY = new Array(total).fill(0);
  const visited = new Uint8Array(total);

  const goalIdx = tileIndex(hq.x, hq.y);
  dist[goalIdx] = 0;

  // Simple binary-free priority queue (576 tiles is tiny and fast)
  const queue = [{ x: hq.x, y: hq.y, d: 0 }];

  while (queue.length > 0) {
    let bestPos = 0;
    for (let i = 1; i < queue.length; i++) {
      if (queue[i].d < queue[bestPos].d) bestPos = i;
    }
    const cur = queue.splice(bestPos, 1)[0];
    const cIdx = tileIndex(cur.x, cur.y);
    if (visited[cIdx]) continue;
    visited[cIdx] = 1;

    for (const nb of NEIGHBORS_8) {
      const nx = cur.x + nb.dx;
      const ny = cur.y + nb.dy;
      if (!inBounds(nx, ny, 0)) continue;
      const nIdx = tileIndex(nx, ny);
      if (visited[nIdx]) continue;

      // Prevent diagonal corner-cutting through solid/water corners
      if (nb.dx !== 0 && nb.dy !== 0) {
        if (tileTraversalCost(world, cur.x + nb.dx, cur.y) >= UNREACHABLE ||
            tileTraversalCost(world, cur.x, cur.y + nb.dy) >= UNREACHABLE) {
          continue;
        }
      }

      const moveCost = tileTraversalCost(world, nx, ny);
      if (moveCost >= UNREACHABLE) continue;

      const tCur = world.layers[1][cIdx];
      const tNext = world.layers[1][nIdx];
      const elevDiff = Math.abs(tNext.elevation - tCur.elevation) * 0.28;
      const newDist = cur.d + nb.cost * (moveCost + elevDiff);

      if (newDist < dist[nIdx]) {
        dist[nIdx] = newDist;
        queue.push({ x: nx, y: ny, d: newDist });
      }
    }
  }

  // Extract gradient direction toward lowest neighbor
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const idx = tileIndex(x, y);
      if (x === hq.x && y === hq.y) {
        dirX[idx] = 0;
        dirY[idx] = 0;
        continue;
      }
      let bestD = dist[idx];
      let bdx = 0;
      let bdy = 0;
      for (const nb of NEIGHBORS_8) {
        const nx = x + nb.dx;
        const ny = y + nb.dy;
        if (!inBounds(nx, ny, 0)) continue;
        const nd = dist[tileIndex(nx, ny)];
        if (nd < bestD) {
          bestD = nd;
          bdx = nb.dx;
          bdy = nb.dy;
        }
      }
      dirX[idx] = bdx;
      dirY[idx] = bdy;
    }
  }

  world.flowField.dist = dist;
  world.flowField.dirX = dirX;
  world.flowField.dirY = dirY;
  world.flowField.dirty = false;
  world.flowField.version += 1;
}

// A* pathfinder on Z=0 returning [{x, y}] or null
export function findPath(world, startX, startY, goalX, goalY) {
  if (!inBounds(startX, startY, 0) || !inBounds(goalX, goalY, 0)) return null;
  const total = GRID_SIZE * GRID_SIZE;
  const gScore = new Float64Array(total).fill(UNREACHABLE);
  const fScore = new Float64Array(total).fill(UNREACHABLE);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);

  const startIdx = tileIndex(startX, startY);
  const goalIdx = tileIndex(goalX, goalY);
  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(goalX - startX, goalY - startY);

  const open = [startIdx];

  while (open.length > 0) {
    let bestPos = 0;
    for (let i = 1; i < open.length; i++) {
      if (fScore[open[i]] < fScore[open[bestPos]]) bestPos = i;
    }
    const curIdx = open.splice(bestPos, 1)[0];
    if (curIdx === goalIdx) {
      const path = [];
      let p = curIdx;
      while (p !== -1) {
        path.push({ x: p % GRID_SIZE, y: Math.floor(p / GRID_SIZE) });
        p = cameFrom[p];
      }
      return path.reverse();
    }
    closed[curIdx] = 1;
    const cx = curIdx % GRID_SIZE;
    const cy = Math.floor(curIdx / GRID_SIZE);

    for (const nb of NEIGHBORS_8) {
      const nx = cx + nb.dx;
      const ny = cy + nb.dy;
      if (!inBounds(nx, ny, 0)) continue;
      const nIdx = tileIndex(nx, ny);
      if (closed[nIdx]) continue;
      const stepCost = (nIdx === goalIdx) ? 1 : tileTraversalCost(world, nx, ny);
      if (stepCost >= UNREACHABLE) continue;
      if (nb.dx !== 0 && nb.dy !== 0) {
        if (tileTraversalCost(world, cx + nb.dx, cy) >= UNREACHABLE ||
            tileTraversalCost(world, cx, cy + nb.dy) >= UNREACHABLE) {
          continue;
        }
      }
      const tentative = gScore[curIdx] + nb.cost * stepCost;
      if (tentative < gScore[nIdx]) {
        cameFrom[nIdx] = curIdx;
        gScore[nIdx] = tentative;
        fScore[nIdx] = tentative + Math.hypot(goalX - nx, goalY - ny);
        if (!open.includes(nIdx)) open.push(nIdx);
      }
    }
  }
  return null;
}

// Compute live environmental fields used by all 12 heatmap overlays and future Phase 2-4 modules
export function computeEnvironmentalFields(state) {
  const { world, structures } = state;
  const z0 = world.layers[1];
  const zm1 = world.layers[0];
  const z1 = world.layers[2];
  const z2 = world.layers[3];
  const weather = WEATHER_TYPES[world.weather.type] || WEATHER_TYPES.clear;
  const ambient = world.time.ambientTempC;

  const emitters = {
    relays: [],
    noise: [],
    heat: [],
    powerSources: [],
    tallStructures: []
  };

  for (const s of structures) {
    if (s.type === 'wireless_relay' || s.type === 'hq_bunker') {
      emitters.relays.push(s);
    }
    if (s.active && s.noiseDb > 35) {
      emitters.noise.push(s);
    }
    if (s.active && (s.tempC > ambient + 8 || s.type === 'diesel_gen' || s.type === 'smelter')) {
      emitters.heat.push(s);
    }
    if (s.powerOutputKw > 0 && s.active) {
      emitters.powerSources.push(s);
    }
    const def = BUILDINGS[s.type];
    if (def && def.heightPx >= 24) {
      emitters.tallStructures.push({ x: s.x, y: s.y, height: def.heightPx });
    }
  }

  let peakNoiseDb = 30;
  let maxTempC = ambient;
  let latencySum = 0;
  let smokeTiles = 0;
  let debrisCount = 0;

  for (let i = 0; i < z0.length; i++) {
    const t0 = z0[i];
    const tm1 = zm1[i];
    const t2 = z2[i];

    // Acoustic noise falloff (inverse-square dB)
    let energy = 10 ** (30 / 10);
    for (const s of emitters.noise) {
      const dist = Math.hypot(t0.x - s.x, t0.y - s.y);
      if (dist <= 9.5) {
        const drop = 11.5 * Math.log2(1 + dist);
        const effDb = Math.max(25, s.noiseDb - drop);
        energy += 10 ** (effDb / 10);
      }
    }
    t0.noiseDb = Math.min(125, Math.round(10 * Math.log10(energy) * 10) / 10);
    if (t0.noiseDb > peakNoiseDb) peakNoiseDb = t0.noiseDb;

    // Temperature field (ambient + geothermal vent bleed + hot machinery + smoke insulation)
    let temp = ambient + (t0.surface === 'asphalt' ? 2.1 : t0.surface === 'concrete' ? 1.4 : t0.surface === 'water' ? -2.2 : t0.surface === 'ice' ? -5.0 : 0);
    if (tm1.surface === 'geothermal_vent') {
      temp += 26;
    }
    for (const s of emitters.heat) {
      const d = Math.hypot(t0.x - s.x, t0.y - s.y);
      if (d <= 5) {
        const surplus = Math.max(0, s.tempC - ambient);
        temp += surplus / (1 + d * d * 0.72);
      }
    }
    t0.tempC = Math.round(temp * 10) / 10;
    if (t0.tempC > maxTempC) maxTempC = t0.tempC;

    // Network latency from nearest Relay / HQ
    let bestLatency = 999;
    const flareMult = world.weather.solarFlareActive ? 3.2 : 1.0 + weather.wirelessPenalty * 1.6;
    for (const r of emitters.relays) {
      const range = r.type === 'wireless_relay' ? 9.5 : 7.0;
      const d = Math.hypot(t0.x - r.x, t0.y - r.y);
      if (d <= range) {
        const ping = Math.round((4 + d * 4.5 + t2.chaff * 45) * flareMult);
        if (ping < bestLatency) bestLatency = ping;
      }
    }
    t0.latencyMs = bestLatency;
    latencySum += Math.min(bestLatency, 250);

    // Structural load stress
    const struct = t0.structureId ? structures.find((s) => s.id === t0.structureId) : null;
    const foundDef = t0.foundation ? FOUNDATIONS.find((f) => f.id === t0.foundation) : null;
    t0.maxLoadTons = foundDef ? foundDef.maxLoadTons : t0.surface === 'concrete' ? 48 : t0.surface === 'mud' ? 14 : t0.surface === 'water' ? 4 : 28;
    t0.loadTons = struct ? struct.loadTons : 0;

    // Power voltage / phase propagation from power sources & bus lines
    let bestVolt = 0;
    let bestPhase = t0.powerPhase;
    for (const src of emitters.powerSources) {
      const d = Math.hypot(t0.x - src.x, t0.y - src.y);
      const reach = 7.5;
      if (d <= reach) {
        const v = clamp(1.0 - d * 0.035, 0, 1);
        if (v > bestVolt) {
          bestVolt = v;
          if (!bestPhase) bestPhase = src.powerPhase || 'A';
        }
      }
    }
    t0.voltage = Math.round(bestVolt * 100) / 100;
    if (struct) {
      struct.voltage = t0.voltage;
      struct.latencyMs = t0.latencyMs;
      if (!bestPhase && struct.powerPhase) bestPhase = struct.powerPhase;
    }
    if (t0.hasPowerLine && !bestPhase) {
      bestPhase = 'A';
    }
    t0.powerPhase = bestVolt > 0.05 || t0.hasPowerLine ? bestPhase : null;

    // Line-of-Sight visibility (elevation + weather + night + smoke + tall-tower shadows)
    let vis = 1.0 - weather.opticalPenalty * 0.65 - (1 - world.time.sunlight) * 0.28 - t2.smoke * 0.55;
    for (const tall of emitters.tallStructures) {
      const dx = t0.x - tall.x;
      const dy = t0.y - tall.y;
      if (dx > 0 && dy > 0 && dx <= 2 && dy <= 2 && t0.elevation <= 1) {
        vis -= 0.26;
      }
    }
    t0.losVisibility = clamp(Math.round(vis * 100) / 100, 0.08, 1.0);

    // Pollution rollup
    t0.pollution = clamp(t2.smoke * 0.72 + t0.acid * 0.8 + t0.gas * 0.85, 0, 1);
    if (t2.smoke > 0.08 || t0.pollution > 0.12) smokeTiles += 1;
    debrisCount += t0.casings + t0.corpses + t0.debris;

    // Copy relevant context to Z=+1 structures
    const t1 = z1[i];
    t1.latencyMs = t0.latencyMs;
    t1.losVisibility = clamp(t0.losVisibility + 0.12, 0.1, 1.0);
    t1.noiseDb = Math.max(25, Math.round((t0.noiseDb - 4) * 10) / 10);
    t1.tempC = Math.round((ambient - 1.5) * 10) / 10;
  }

  world.environmentMeta.peakNoiseDb = peakNoiseDb;
  world.environmentMeta.maxTempC = maxTempC;
  world.environmentMeta.meanLatencyMs = Math.round(latencySum / z0.length);
  world.environmentMeta.smokeCoveragePct = Math.round((smokeTiles / z0.length) * 100);
  world.environmentMeta.debrisCount = debrisCount;
  world.environmentMeta.lastComputeTick = state.meta.tick;
}

export function addTelemetry(state, message, severity = 'info', sector = 'SYS') {
  const entry = {
    id: state.meta.nextEntityId++,
    tick: state.meta.tick,
    simTime: state.meta.simTime,
    severity,
    sector,
    message
  };
  state.telemetry.push(entry);
  if (state.telemetry.length > 120) {
    state.telemetry.splice(0, state.telemetry.length - 120);
  }
  return entry;
}

function pickNextWeather(state) {
  if (!isUnlocked(state, 'weather')) return 'clear';
  const season = SEASONS[state.world.time.seasonIndex] || SEASONS[0];
  let total = 0;
  const weighted = WEATHER_WEIGHTS
    .filter((w) => {
      if (w.type === 'acid_rain' && !isUnlocked(state, 'acidRain')) return false;
      if (w.type === 'solar_flare' && !isUnlocked(state, 'solarFlares')) return false;
      return true;
    })
    .map((w) => {
    let mult = 1;
    if (w.type === 'rain') mult = 0.5 + season.rainChance * 2.5;
    if (w.type === 'blizzard') mult = season.freezeChance > 0.4 ? 2.8 : 0.05;
    if (w.type === 'heatwave') mult = season.id === 'summer' ? 2.6 : 0.25;
    const val = w.weight * mult;
    total += val;
    return { type: w.type, val };
  });
  let r = nextStateRng(state) * total;
  for (const item of weighted) {
    r -= item.val;
    if (r <= 0) return item.type;
  }
  return 'clear';
}

// Fixed-step world tick (runs at 60 Hz logic rate)
export function stepWorld(state, dt) {
  const { world, structures, hq } = state;
  const time = world.time;
  const wState = world.weather;

  // Day/night clock (1 full in-game day every 240 sim seconds)
  time.hour += dt * (24 / 240);
  if (time.hour >= 24) {
    time.hour -= 24;
    time.day += 1;
    time.lunarPhase = (time.lunarPhase + 0.08) % 1;
    if (time.day % 4 === 1) {
      time.seasonIndex = (time.seasonIndex + 1) % SEASONS.length;
      const s = SEASONS[time.seasonIndex];
      addTelemetry(state, `Season shifted to ${s.label} — ambient baseline adjusted.`, 'info', 'ENV');
    }
  }

  const season = SEASONS[time.seasonIndex] || SEASONS[0];
  const weather = WEATHER_TYPES[wState.type] || WEATHER_TYPES.clear;

  // Sunlight curve (peaks at 12:00, low at night)
  const daySine = Math.sin(((time.hour - 6) / 24) * Math.PI * 2);
  time.sunlight = clamp(0.18 + Math.max(0, daySine) * 0.82 * weather.solarMult * season.solarMult, 0.14, 1.0);
  time.ambientTempC = Math.round((16 + season.tempOffsetC + daySine * 5.5 + weather.tempDeltaC) * 10) / 10;

  // Weather transitions (gated by Tier 2 'weather')
  if (!isUnlocked(state, 'weather')) {
    wState.type = 'clear';
    wState.intensity = 0;
    wState.solarFlareActive = false;
  } else {
    wState.timer -= dt;
    if (wState.timer <= 0) {
      const nextType = pickNextWeather(state);
      wState.type = nextType;
      wState.timer = 35 + nextStateRng(state) * 45;
      wState.intensity = nextType === 'clear' ? 0 : 0.45 + nextStateRng(state) * 0.5;
      wState.solarFlareActive = nextType === 'solar_flare';
      const nextDef = WEATHER_TYPES[nextType];
      const sev = nextType === 'acid_rain' || nextType === 'solar_flare' || nextType === 'blizzard' ? 'warn' : 'info';
      addTelemetry(state, `Weather advisory: ${nextDef.label} moving over sector grid.`, sev, 'MET');
    }
  }

  // Dynamic wind gust shifts every 15-30 seconds
  wState.gustTimer -= dt;
  if (wState.gustTimer <= 0) {
    wState.gustTimer = 15 + nextStateRng(state) * 15;
    const angle = nextStateRng(state) * Math.PI * 2;
    const speed = (1.1 + nextStateRng(state) * 5.2) * weather.windMult;
    wState.targetWindX = Math.cos(angle) * speed;
    wState.targetWindY = Math.sin(angle) * speed;
    wState.windDirDeg = Math.round(((angle * 180) / Math.PI + 360) % 360);
    if (speed > 6.5 && isUnlocked(state, 'weather')) {
      addTelemetry(state, `High wind shear alert: ${speed.toFixed(1)} m/s @ ${wState.windDirDeg}° on Z+2.`, 'warn', 'AIR');
    }
  }

  // Smoothly interpolate Z=+2 wind field
  const z2 = world.layers[3];
  const z0 = world.layers[1];
  const zm1 = world.layers[0];
  let sumWind = 0;
  for (let i = 0; i < z2.length; i++) {
    const t2 = z2[i];
    const swirlX = Math.sin(state.meta.simTime * 0.25 + t2.y * 0.32) * 0.55;
    const swirlY = Math.cos(state.meta.simTime * 0.22 + t2.x * 0.28) * 0.55;
    t2.windVx += (wState.targetWindX + swirlX - t2.windVx) * Math.min(1, dt * 0.8);
    t2.windVy += (wState.targetWindY + swirlY - t2.windVy) * Math.min(1, dt * 0.8);
    sumWind += Math.hypot(t2.windVx, t2.windVy);
  }
  wState.windSpeed = Math.round((sumWind / z2.length) * 10) / 10;

  // Starter site subtle live machinery animation & exhaust emission
  for (const s of structures) {
    if (!s.active) continue;
    if (s.type === 'diesel_gen') {
      const idx = tileIndex(s.x, s.y);
      z2[idx].smoke = clamp(z2[idx].smoke + dt * 0.085, 0, 1);
      s.tempC = clamp(82 + Math.sin(state.meta.simTime * 0.7) * 6, 70, 105);
    } else if (s.type === 'smelter') {
      const idx = tileIndex(s.x, s.y);
      z2[idx].smoke = clamp(z2[idx].smoke + dt * 0.032, 0, 1);
      s.tempC = clamp(138 + Math.sin(state.meta.simTime * 0.5) * 9, 120, 165);
    } else if (s.type === 'basic_turret') {
      // Gentle radar scan sweep so live motion is visible before combat Phase 4
      s.barrelAngleRad = Math.PI + Math.sin(state.meta.simTime * 0.75) * 0.48;
      s.firingAnim = Math.max(0, s.firingAnim - dt * 4);
    }
  }

  // Throttle heavy tile-grid advection & moisture runoff to 4 Hz for rock-solid 60 FPS
  if (state.meta.tick % 15 === 0) {
    const stepDt = dt * 15;
    const nextSmoke = new Float32Array(z2.length);

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const idx = tileIndex(x, y);
        const t0 = z0[idx];
        const tm1 = zm1[idx];
        const t2 = z2[idx];

        // Rain/evaporation moisture updates
        if (t0.surface !== 'water') {
          t0.moisture = clamp(t0.moisture + weather.moistureRate * stepDt, 0.02, 1.0);
        }
        if (weather.acidRate > 0) {
          t0.acid = clamp(t0.acid + weather.acidRate * stepDt, 0, 1.0);
        } else if (t0.acid > 0) {
          t0.acid = Math.max(0, t0.acid - 0.004 * stepDt);
        }

        // Freeze water/wet tiles in winter/blizzard
        if (time.ambientTempC <= -2 && t0.moisture > 0.55) {
          t0.ice = clamp(t0.ice + 0.04 * stepDt, 0, 1);
        } else if (time.ambientTempC >= 3 && t0.surface !== 'ice') {
          t0.ice = Math.max(0, t0.ice - 0.05 * stepDt);
        }

        // Downhill moisture runoff & seepage into Z=-1
        if (t0.moisture > 0.35 && t0.surface !== 'water') {
          for (const nb of NEIGHBORS_4) {
            const nx = x + nb.dx;
            const ny = y + nb.dy;
            if (!inBounds(nx, ny, 0)) continue;
            const nIdx = tileIndex(nx, ny);
            const tn = z0[nIdx];
            if (tn.elevation < t0.elevation && tn.surface !== 'water') {
              const flow = (t0.moisture - tn.moisture) * 0.08 * stepDt;
              if (flow > 0) {
                t0.moisture = clamp(t0.moisture - flow, 0, 1);
                tn.moisture = clamp(tn.moisture + flow, 0, 1);
              }
            }
          }
          if (t0.moisture > 0.65 || t0.acid > 0.15) {
            tm1.moisture = clamp(tm1.moisture + 0.015 * stepDt, 0, 1);
            if (t0.acid > 0.1) {
              tm1.acid = clamp(tm1.acid + t0.acid * 0.03 * stepDt, 0, 1);
            }
          }
        }

        // Wind advection of smoke plume across Z=+2
        const sm = t2.smoke;
        if (sm > 0.004) {
          const retained = sm * 0.9;
          const advX = clamp(x + Math.round(Math.sign(t2.windVx)), 0, GRID_SIZE - 1);
          const advY = clamp(y + Math.round(Math.sign(t2.windVy)), 0, GRID_SIZE - 1);
          const windMag = clamp(Math.hypot(t2.windVx, t2.windVy) * 0.09 * stepDt, 0.05, 0.42);
          nextSmoke[idx] += retained * (1 - windMag);
          nextSmoke[tileIndex(advX, advY)] += retained * windMag;
        }
      }
    }

    for (let i = 0; i < z2.length; i++) {
      z2[i].smoke = clamp(nextSmoke[i], 0, 1);
    }

    computeEnvironmentalFields(state);
  }

  // Wave countdown ticker (no enemies spawned yet in Phase 1)
  if (state.meta.waveTimer > 0) {
    state.meta.waveTimer = Math.max(0, state.meta.waveTimer - dt);
  }

  if (world.flowField.dirty) {
    computeFlowField(world, hq);
  }
}
