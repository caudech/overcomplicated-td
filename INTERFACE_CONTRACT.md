# INTERFACE_CONTRACT.md — Shared State & Module Contracts

This document defines the exact JSON-serializable shared `state` object schema and exported function signatures across all 13 modules of **OVERCOMPLICATED TD: Bureaucratic Warfare**.

- **All 13 Modules Implemented (Phases 1–5 Complete)**: `index.html`, `styles.css`, `src/config/data.js`, `src/sim/world.js`, `src/sim/logistics.js`, `src/sim/power.js`, `src/sim/chemistry.js`, `src/sim/towers.js`, `src/sim/enemies.js`, `src/sim/staff.js`, `src/sim/bureaucracy.js`, `src/render/renderer.js`, `src/ui/hud.js`, `src/audio/synth.js`, `src/main.js`

---

## 1. Shared `state` Object Schema

All state fields are plain objects, arrays, numbers, booleans, or strings (no `Map`, `Set`, functions, or DOM references) so `JSON.stringify(state)` produces a complete, lossless save file.

```js
state = {
  meta: {
    saveVersion: 1,
    presetId: 'starter_site' | 'blank_lot',
    seed: 1337,
    rngState: 1337,           // mulberry32 internal uint32 state
    tick: 0,                  // fixed 60 Hz simulation ticks elapsed
    simTime: 0,               // elapsed simulation seconds
    paused: false,
    planningMode: false,
    speed: 1,                 // 0.1 | 0.25 | 0.5 | 1 | 2 | 4
    wave: 1,
    waveTimer: 45,            // seconds until next wave
    waveActive: false,
    gameStatus: 'playing' | 'victory' | 'defeat',
    endlessMode: false,
    defeatReason: null,
    activeZ: 0,               // -1 | 0 | 1 | 2 | 'xray'
    activeOverlay: 'standard',// one of 12 overlay ids in data.js
    selectedTile: null,       // { x, y, z } | null
    hoveredTile: null,        // { x, y, z } | null
    buildRotation: 0,         // 0=E, 1=S, 2=W, 3=N
    drawerOpen: true,
    activeDrawerTab: 'inspector',
    muted: false,
    nextEntityId: 1
  },

  hq: {
    x: 20,
    y: 18,
    integrity: 1000,
    maxIntegrity: 1000,
    spawns: [
      { id: 'spawn_west', x: 0, y: 8, label: 'West Highway' },
      { id: 'spawn_north', x: 9, y: 0, label: 'North Ridge' }
    ]
  },

  resources: {
    credits: 4500,
    scrapIron: 240,
    refinedCopper: 140,
    enrichedUranium: 12,
    coolantL: 400,
    liquidNitrogenL: 120,
    stamps: 18,
    batteryKwh: 85,
    bandwidthMbps: 120
  },

  camera: {
    x: 0,                     // world-projected pixel offset X
    y: -10,                   // world-projected pixel offset Y
    zoom: 1.0,                // 0.45 to 2.6
    minZoom: 0.45,
    maxZoom: 2.6
  },

  world: {
    size: 24,
    zLevels: [-1, 0, 1, 2],
    layers: [                 // indexed by zIndex = z + 1 (0 => Z=-1, 1 => Z=0, 2 => Z=+1, 3 => Z=+2)
      Array(576),             // Z = -1 Subterranean tiles
      Array(576),             // Z = 0 Surface Ground tiles
      Array(576),             // Z = +1 Elevated / Scaffolding tiles
      Array(576)              // Z = +2 Airspace tiles
    ],
    time: {
      day: 1,
      hour: 9.5,              // 0..24
      seasonIndex: 0,         // 0=Spring, 1=Summer, 2=Autumn, 3=Winter
      lunarPhase: 0.25,       // 0..1
      sunlight: 0.92,         // 0..1
      ambientTempC: 19.5
    },
    weather: {
      type: 'clear',          // clear | rain | fog | acid_rain | heatwave | blizzard | solar_flare
      intensity: 0.0,         // 0..1
      timer: 42,              // seconds remaining
      gustTimer: 18,          // seconds until next wind shift
      targetWindX: 1.8,       // m/s
      targetWindY: 0.6,       // m/s
      windSpeed: 1.9,         // mean magnitude m/s
      windDirDeg: 18,
      solarFlareActive: false
    },
    flowField: {
      dist: Array(576),       // Dijkstra travel cost from HQ (999999 if unreachable)
      dirX: Array(576),       // unit step X toward HQ (-1, 0, 1)
      dirY: Array(576),       // unit step Y toward HQ (-1, 0, 1)
      dirty: false,
      version: 1
    },
    adaptationProfile: {
      lastWaveAnalyzed: 0,
      damageShares: {         // normalized shares feeding overlay 12
        kinetic: 0.45,
        energy: 0.15,
        acid: 0.05,
        cryo: 0.05,
        sonic: 0.05,
        emp: 0.1,
        fire: 0.15
      },
      activeGears: []         // ids from ADAPTATION_GEAR
    },
    environmentMeta: {
      peakNoiseDb: 0,
      maxTempC: 20,
      meanLatencyMs: 0,
      smokeCoveragePct: 0,
      debrisCount: 0,
      lastComputeTick: 0
    }
  },

  // All built physical structures keyed as array of records
  structures: [
    // {
    //   id, type, label, x, y, z, rotation (0..3),
    //   hp, maxHp, active, powerPhase ('A'|'B'|'C'|null),
    //   powerDrawKw, powerOutputKw, voltage,
    //   tempC, noiseDb, latencyMs, loadTons,
    //   foundationType, cureProgress (0..1),
    //   operatorId, hopperAmmo, hopperCount,
    //   cooldown, barrelAngleRad, firingAnim,
    //   sector, meta: {}
    // }
  ],

  // Modular tower specs (Phase 3 populates full part physics; Phase 1 seeds starter turret)
  towers: [],

  // Phase 2: Logistics graph, moving items, drones, pipes
  logistics: {
    beltItems: [],
    drones: [],
    pipePressures: {},
    throughputPerMin: { iron: 0, copper: 0, ammo: 0 }
  },

  // Phase 2: Power grid sectors, breakers, reactor
  power: {
    sectors: {
      'A': { label: 'Sector A (North)', breakerTripped: false, ratingKw: 120, phaseLoad: { A: 0, B: 0, C: 0 } },
      'B': { label: 'Sector B (Central)', breakerTripped: false, ratingKw: 120, phaseLoad: { A: 0, B: 0, C: 0 } },
      'C': { label: 'Sector C (HQ)', breakerTripped: false, ratingKw: 160, phaseLoad: { A: 0, B: 0, C: 0 } }
    },
    generationKw: 65,
    demandKw: 38,
    imbalancePct: 0,
    brownoutActive: false,
    carbonEmissions: 0,
    reactor: {
      built: false,
      controlRodPct: 75,
      coolantValvePct: 50,
      coreTempC: 310,
      xenonPoison: 0,
      meltdownTimer: 0,
      scrammed: false
    }
  },

  // Phase 2: Active chemical hazards & reactions
  chemistry: {
    hazards: [],
    reactionCounts: {}
  },

  // Phase 4: Enemies, projectiles, neutral vehicles
  enemies: {
    active: [],
    neutrals: [],
    projectiles: [],
    spawnQueue: []
  },

  // Phase 5: Staff, HR, unions, espionage
  staff: {
    roster: [
      // Starter operator included in starter_site
    ],
    unionized: false,
    strikeActive: false,
    espressoLevel: 100
  },

  // Phase 5: Bureaucracy, permits, fines, legal
  bureaucracy: {
    permits: {},
    pendingPermits: [],
    finesTotal: 0,
    carbonTaxRate: 0.05,
    noiseCapDb: 88,
    lawsuitsActive: 0,
    injunctionTimer: 0,
    reputation: 100,
    loans: []
  },

  // Phase 5: Commodities market
  market: {
    prices: {},
    history: {},
    pendingShipments: [],
    tariffRate: 0.08
  },

  // Phase 5: Tech tree
  tech: {
    unlocked: [],
    researching: null,
    progress: 0,
    patentFeesDue: 0
  },

  // Phase 5: Manual override controls
  overrides: {
    radarGain: 0.75,
    radarPrf: 600,
    shieldFreqHz: 2400,
    artilleryElevationDeg: 45,
    artilleryAzimuthDeg: 0,
    artilleryCharge: 0.7,
    aaAltitudeBand: 'medium'
  },

  // Live telemetry log entries (newest last, capped at 120)
  telemetry: [
    // { id, tick, simTime, severity: 'info'|'warn'|'crit'|'good', sector, message }
  ],

  // Orders queued while Planning Mode is active
  planningQueue: []
};
```

### Tile Schema (`world.layers[z + 1][y * 24 + x]`)

```js
tile = {
  x, y, z,
  surface: string,        // surface registry id from data.js
  elevation: number,      // Z=0: integer 0..3; other layers: 0
  moisture: number,       // 0..1 water saturation / flood depth
  ice: number,            // 0..1 surface ice film
  tempC: number,          // local temperature °C
  noiseDb: number,        // local acoustic level dB
  pollution: number,      // 0..1 smoke/gas/acid concentration
  smoke: number,          // 0..1 optical smoke plume
  gas: number,            // 0..1 toxic/miasma/flammable gas
  acid: number,           // 0..1 acid contamination
  oil: number,            // 0..1 oil spill coating
  fire: number,           // 0..1 active fire intensity
  casings: number,        // count of brass shell casings
  corpses: number,        // count of unburned corpses
  debris: number,         // count of rubble/scrap debris
  craterDepth: number,    // 0..1 explosion scar depth
  voltage: number,        // 0..1 normalized line voltage (1.0 = nominal)
  powerPhase: string|null,// 'A' | 'B' | 'C' | null
  latencyMs: number,      // network ping to nearest Relay (999 if unreachable)
  loadTons: number,       // structural weight currently resting on tile
  maxLoadTons: number,    // foundation / span capacity
  losVisibility: number,  // 0..1 clear sightline score
  windVx: number,         // Z=+2 wind X velocity (m/s)
  windVy: number,         // Z=+2 wind Y velocity (m/s)
  chaff: number,          // Z=+2 radar jamming chaff (0..1)
  hasPipe: boolean,       // coolant/water pipe presence
  hasWaterMain: boolean,  // Z=-1 municipal water main
  hasConduit: boolean,    // Z=-1 underground conduit trench
  hasFiber: boolean,      // data fiber cable presence
  hasPowerLine: boolean,  // electrical line presence
  foundation: string|null,// foundation id on Z=0
  cureProgress: number,   // 0..1 concrete curing completion
  structureId: string|null,
  walkable: boolean,
  moveCost: number,
  sector: string          // e.g. "B4"
}
```

---

## 2. Exported Module Functions

### Phase 1 (Implemented)

#### `src/config/data.js`
Pure constants and static registries (no side effects, no imports):
- `GRID_SIZE`, `Z_LEVELS`, `SIM_HZ`, `SPEED_OPTIONS`, `MAX_WAVES`, `SAVE_VERSION`
- `RESOURCES` (9), `SURFACES` (Z=-1, Z=0, Z=+1, Z=+2), `SEASONS` (4), `WEATHER_TYPES` (7)
- `AMMO_TYPES` (12), `FOUNDATIONS` (6), `TOWER_PARTS` (`chassis`:10, `barrels`:10, `optics`:8, `cooling`:6, `computers`:6, `regulators`:6)
- `BUILDINGS`, `REACTIONS` (10), `ENEMY_ARCHETYPES`, `ALTITUDE_BANDS` (3), `ADAPTATION_GEAR` (7), `NEUTRAL_ENTITIES` (5)
- `STAFF_ROLES` (6), `PERMITS` (5), `MARKET_COMMODITIES` (7), `TECH_TREE` (24 nodes)
- `OVERLAYS` (12), `PRESETS` (`starter_site`, `blank_lot`)

#### `src/sim/world.js`
- `createRng(seed)` -> `() => number` (deterministic seeded PRNG)
- `inBounds(x, y, z)` -> `boolean`
- `getSectorLabel(x, y)` -> `string` (e.g. `'A1'`..`'F6'` 6×6 sectors of 4×4 tiles)
- `getTile(world, x, y, z)` -> `tile | null`
- `createWorld(presetId, seed)` -> `{ world, structures, hq, starterStaff, nextEntityId }`
- `computeFlowField(world, hq)` -> `void` (mutates `world.flowField`)
- `findPath(world, startX, startY, goalX, goalY)` -> `Array<{x, y}> | null`
- `computeEnvironmentalFields(state)` -> `void` (updates `losVisibility`, `latencyMs`, `voltage`, `powerPhase`, `noiseDb`, `loadTons`, `environmentMeta`)
- `stepWorld(state, dt)` -> `void` (advances time/seasons/weather/wind/runoff/seepage/freezing/plumes/flowField)
- `addTelemetry(state, message, severity, sector)` -> `void`

#### `src/render/renderer.js`
- `worldToScreen(x, y, z, elevation, camera, width, height)` -> `{ sx, sy }`
- `screenToWorld(sx, sy, activeZ, world, camera, width, height)` -> `{ x, y, z } | null`
- `renderWorld(ctx, state, width, height, animTime)` -> `void`

#### `src/main.js`
- Bootstraps state, binds DOM controls, runs 60 Hz fixed-timestep loop, handles camera/input/shortcuts, `localStorage` save/load, and JSON export/import.
- Exposes `window.__QUOTABURNER_STATE__` read-only reference for debugging/inspection.

---

### Phase 2 (Implemented: `logistics.js`, `power.js`; Scheduled: `chemistry.js`)
- **`src/sim/logistics.js`** (Implemented):
  - `emitEvent(state, type, message, severity, sector, data)` -> ring buffer `state.events` (max 200) + mirrors to `state.telemetry`
  - `adjustResource(state, resourceId, delta)`, `hasResources(state, costMap)`, `spendResources(state, costMap)`
  - `initLogistics(state)` -> initializes logistics buffers, waste fields, and starter pipeline items
  - `placeStructure(state, type, x, y, z, opts)`, `rotateStructure(state, structureId, rotation)`, `removeStructure(state, structureId)`
  - `setAmmoPressRecipe(state, structureId, ammoId)` -> validates all 12 `AMMO_TYPES`
  - `enqueueItem(state, structureId, itemType, amount)`, `pullHopperAmmo(state, structureId, count)`
  - `pushShellCasings(state, x, y, count)`, `getCasingRotationPenalty(state, x, y)`, `pushCorpsePile(state, x, y, count)`, `pushCoolantLeak(state, x, y, z, amount)`, `cleanTileWaste(state, x, y, z, capacity)`
  - `spawnDeliveryDrone(state, padId, targetId, payload)` -> Z=+2 battery-powered drone
  - `stepLogistics(state, dt)` -> advances extractors, smelters, ammo presses, conveyors, pipes, drones, hoppers, waste/casings/seepage/decay
- **`src/sim/power.js`** (Implemented):
  - `getPowerSectorId(x, y)`, `initPowerGrid(state)`
  - `registerPowerConsumer(state, spec)`, `unregisterPowerConsumer(state, id)`, `triggerPowerSpike(state, structureId, extraKw, durationSec)`
  - `assignPhase(state, structureId, phase)`, `resetBreaker(state, sectorId)`, `cleanSolarArray(state, structureId)`
  - `setReactorControls(state, { controlRodPct, coolantValvePct })`, `triggerScram(state)`
  - `stepPowerGrid(state, dt)` -> solves 3-phase load balance, I²R voltage drop, breaker trips, brownouts & BIOS reboot hook, 4 generator types (Diesel/Solar/Wind/Nuclear + meltdown), battery buffering, and Relay/Fiber bandwidth/packet loss
- **`src/sim/chemistry.js`** (Implemented):
  - `initChemistry(state)`, `triggerReaction(state, reactionId, x, y, z, context)`, `applyChemicalImpulse(state, x, y, z, chemical, amount, context)`, `stepChemistry(state, dt)` (all 10 live reactions, wind drift, fire/smoke/gas, runoff, corrosion, miasma).

### Phase 3 (Implemented: `towers.js`, `enemies.js`)
- **`src/sim/towers.js`** (Implemented):
  - `initTowers(state)`, `placeFoundation(state, x, y, z, foundationId, opts)`, `assembleTower(state, x, y, z, loadout, opts)`, `repairTower(state, towerId)`, `checkLineOfSight(state, fromX, fromY, fromHeightM, toX, toY, toHeightM, opticsId)`, `stepTowers(state, dt)`.
- **`src/sim/enemies.js`** (Implemented):
  - `initEnemies(state)`, `spawnEnemy(state, archetypeId, opts)`, `spawnNeutral(state, neutralId, opts)`, `spawnWave(state, waveNumber)`, `analyzeWaveAdaptation(state)`, `applyDamage(state, entityId, damageSpec)`, `stepEnemies(state, dt)`.

### Phase 4 (Implemented: `staff.js`, `bureaucracy.js`)
- **`src/sim/staff.js`** (Implemented):
  - `initStaff(state)`, `hireStaff(state, roleId, opts)`, `fireStaff(state, employeeId)`, `assignStaff(state, employeeId, structureId)`, `refillEspresso(state, amount)`, `triggerCoffeeSpill(state, employeeId)`, `triggerUnionStrike(state, reason)`, `negotiateUnion(state, demandId)`, `spawnSpy(state, disguise)`, `runSecurityScan(state, opts)`, `getLawyerModifiers(state)`, `stepStaff(state, dt)`.
- **`src/sim/bureaucracy.js`** (Implemented):
  - `initBureaucracy(state)`, `submitPermit(state, permitId, opts)`, `runInspection(state, forceFail)`, `settleInjunction(state)`, `placeMarketOrder(state, commodityId, side, qty)`, `takeLoan(state, amount, interestRate)`, `repayLoan(state, loanId, amount)`, `unlockTech(state, techId, opts)`, `startResearch(state, techId)`, `continueEndlessMode(state)`, `evaluateVictoryDefeat(state)`, `stepBureaucracy(state, dt)`.

### Phase 5 (Implemented: `hud.js`, `synth.js`)
- **`src/ui/hud.js`** (Implemented):
  - `DRAWER_TABS`, `initHud(getState, actions)`, `syncHud(state)`, `updateHud(state)`, `setDrawerTab(tabId)`, `cycleDrawerTab()`, `toggleDrawer()`.
- **`src/audio/synth.js`** (Implemented):
  - `unlockAudio()`, `setMuted(muted)`, `isMuted()`, `playSfx(type, params)`, `processAudioEvents(state, lastEventId)`, `stepAudio(state, realDt)`.
