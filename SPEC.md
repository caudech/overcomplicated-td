# OVERCOMPLICATED TD: Bureaucratic Warfare — Full Design Specification

Build a hyper-complex, deeply systemic 2.5D isometric/oblique Tower Defense game called **"OVERCOMPLICATED TD: Bureaucratic Warfare"**.

## Core Design Philosophy: Complexity, Not Unfairness
The game must be almost impossible to juggle purely because of interlocking systems, physical logistics, environmental physics, human error, and bureaucracy — NOT because enemies have absurd HP or unfair speed.
- Early waves must have modest enemy HP, slow spawn intervals, 1,000 HQ Integrity, and generous starting resources so the game is genuinely winnable on paper.
- Include full Tactical Pause (`Space`), a Planning Mode (queue construction/orders while paused), and speed controls (`0.1x`, `0.25x`, `0.5x`, `1x`, `2x`, `4x`).
- Provide two start presets:
  - **Pre-Wired Starter Site**: starts with 1 working Extractor, Smelter, Ammo Press, Conveyor Belt, Diesel Generator, Relay, Cured Foundation, 1 Operator, and 1 Basic Turret already firing so the player sees live mechanics immediately.
  - **Blank Lot**: empty site with raw funds and permits.
- Players lose through cascading systemic failures: tripped 3-phase breakers, melted barrels from coolant leaks, BIOS reboots after brownouts, jammed turrets buried in shell casings, wrong ammo loaded by uncaffeinated staff, nuclear meltdowns, toxic runoff poisoning the grid, enemy wave counter-adaptation, lawsuits from shooting civilian auditors, or bankruptcy from EPA fines.

## Tech Stack & Strict Anti-Stubbing Rules
- **Stack**: Pure HTML5, CSS3, modular ES6 JavaScript (no external frameworks, CDNs, images, or WebGL shaders).
- **Rendering**: HTML5 Canvas 2D with a true 2.5D isometric/oblique projection featuring tile elevation extrusion, vertical Z-layer stacking, directional shadows, depth sorting, particle plumes, projectile arcs, and smooth pan/zoom camera.
- **Audio**: Procedural Web Audio API synthesizer (gunfire pitch-shifted by caliber/barrel, brass shell clinks, conveyor hum, breaker trips, alarm sirens, stamp thuds, coffee pour, Geiger ticks). Include a mute toggle.
- **Save/Load**: Serialize full simulation state to `localStorage` and export/import JSON save files.
- **Architecture (multi-file ES modules)**:
  - `index.html`
  - `styles.css`
  - `src/main.js` (loop, input, camera, speed/pause, save/load)
  - `src/config/data.js` (all registries: tiles, resources, parts, ammo, reactions, enemies, staff, permits, tech, market)
  - `src/sim/world.js` (4 Z-layers, elevation, terrain moisture/ice/craters, pathfinding, weather, seasons, lighting)
  - `src/sim/logistics.js` (extractors, smelters, ammo presses, conveyors, pipes, drones, hoppers, waste/casings/corpses)
  - `src/sim/power.js` (3-phase AC/DC grid, resistance/voltage drop, breakers, generators, nuclear reactor physics)
  - `src/sim/towers.js` (foundations, curing, load ratings, modular parts, heat/warp/wear, LOS shadows, ballistics, recoil)
  - `src/sim/enemies.js` (7-layer anatomy, frequency shields, evolution/adaptation, status reactions, neutral traffic, spies)
  - `src/sim/chemistry.js` (reaction matrix, fire/smoke/gas drift, acid corrosion, thermal shock, runoff to Z=-1)
  - `src/sim/staff.js` (roles, fatigue/hunger/morale/caffeine, operator mistakes, wages, unionization & strikes, sabotage)
  - `src/sim/bureaucracy.js` (permits, inspections, noise/carbon/EPA fines, lawsuits, commodities market, loans/interest, tech tree)
  - `src/render/renderer.js` (2.5D projection, Z-layer visibility, 12 live heatmap overlays, animations, VFX)
  - `src/ui/hud.js` (industrial cockpit HUD, dockable multi-tab panels, manual override dials, telemetry event log)
  - `src/audio/synth.js` (procedural Web Audio effects)
- **STRICT RULE**: Do NOT write placeholder comments (no `// TODO`, no `implement later`), dead buttons, fake telemetry numbers, or decorative sliders. Every single control, button, toggle, overlay, valve, breaker, and permit MUST mutate real simulation state and visibly affect gameplay.

## 1. Multi-Layer 2.5D World (4 Z-Levels)
Build a 24x24 grid across 4 interactive vertical layers:
- **Z = -1 (Subterranean)**: Underground power conduits, pressurized coolant pipes, municipal water mains, drainage sump pumps, geothermal vents, and burrowing sapper enemies. Flooding or acid leaks seep down here.
- **Z = 0 (Surface Ground)**: Elevation heights (`0` to `3`) affecting water runoff, line-of-sight, and projectile gravity drop. Surface types: Soil, Mud (slows heavy vehicles), Gravel, Concrete, Asphalt, Water, Ice (causes skidding), and Crater (permanent explosion scars until filled by Engineers). Corpses, shell casings, and debris physically accumulate on tiles.
- **Z = +1 (Elevated / Scaffolding)**: Sniper decks, raised radar masts, elevated conveyor bridges, and suspension spans with max weight limits (overloading collapses the span onto Z=0).
- **Z = +2 (Airspace)**: Dynamic 2D wind velocity grid (gusts shift every 15-30 seconds), drifting smoke/toxic gas/steam clouds, radar-jamming chaff, and flying enemies separated into 3 Altitude Bands (Low, Medium, High) that flak/AA must be dialed to hit.
- Multi-route A* / Flow Field pathfinding recalculated dynamically whenever terrain craters, bridges collapse, floods rise, debris blocks roads, or barricades are built.

## 2. Resources, Economy & Physical Supply Chain
No single "gold" currency. Track 9 interconnected currencies/metrics:
1. Credits (`$`)
2. Scrap Iron
3. Refined Copper
4. Enriched Uranium
5. Industrial Coolant (`L`)
6. Liquid Nitrogen (`L`)
7. Bureaucracy Stamps
8. Battery Storage (`kWh`)
9. Network Bandwidth (`Mbps`)

### Physical Transport (zero magical teleporting ammo)
- Build Extractors/Importers -> Smelters -> Ammo Presses -> Directional Conveyor Belts, Coolant Pipes, Data Fiber Cables, and Power Lines.
- Include Autonomous Delivery Drones (limited battery, require charging pads, slowed by strong wind/rain, risk mid-air collision).
- **12 Distinct Ammo Types** (all physically crafted, belted, and stored inside each tower's Hopper):
  FMJ, Armor-Piercing (AP), Hollow Point, Incendiary, Cryo, EMP, Acid, Silver, Sonic, Antimatter, Shrapnel, Flak.
- Loading mismatched ammo into an incompatible barrel causes an immediate Barrel Jam or Misfire explosion.
- **Physical Waste & Janitorial Needs**: Fired rounds eject brass shell casings onto neighboring tiles (reducing turret rotation speed, causing ricochets, requiring Janitor Bots/Crew to sweep). Destroyed enemies leave Corpse/Scrap piles that rot into toxic miasma or reanimate unless incinerated/hauled away. Coolant leaks leave slippery puddles.

## 3. Modular Tower Engineering & Physics
No single-click instant towers. Placement requires:
1. **Site Prep / Foundation (6 types)**: Wood, Wet Concrete, Cured Concrete, Reinforced Steel, Titanium, Shock-Mounted Base. Concrete requires a live curing timer (delayed by rain/cold, accelerated by heat, cracked by nearby heavy recoil).
2. **Load-Bearing Check**: placing a heavy Railgun on Wood/Wet Concrete fractures the foundation and collapses the tower.
3. **Assemble 6 Separate Modular Components per tower**:
   - **Chassis (10)**: Light Tripod, Bunker, Rotary Pedestal, Elevated Gantry, Mobile Track, Subterranean Mortar, Flak Rig, AA Battery, Tesla Pylon, Rail-Gantry.
   - **Barrel (10)**: Smoothbore, Rifled Heavy, Twin-Linked, Gatling, Coilgun, Laser Diode, Cryo Nozzle, Sonic Horn, Chemical Sprayer, Plasma Arc.
   - **Optics/Sensor (8)**: Iron Sight, Low-Light Optical, Thermal IR, Ground Sonar, Active Radar, Passive Acoustic, Lidar Array, Satellite Uplink.
   - **Cooling System (6)**: Passive Fin, Forced Fan, Water Jacket, Glycol Loop, Liquid Nitrogen Cryo, Phase-Change Heat Sink.
   - **Fire-Control Computer (6)**: Manual Crank, Analog Cam, Relay Logic, 8-bit CPU, Vector ASIC, Experimental AI Core.
   - **Power Regulator (6)**: Direct Tap, Capacitor Bank, Surge Arrestor, Step-Down Transformer, Phase Balancer, Isolated UPS.

### Real-Time Per-Tower Physics
- Barrel Temperature (overheating warps accuracy, then melts/locks the barrel; hot turrets emit IR signatures attracting homing drones and causing mirage distortion for adjacent optics).
- Maintenance Durability & Wear (degrades per shot; unmaintained parts jam or fail catastrophically).
- Recoil Stress (transferred downward into the foundation tile).
- Acoustic Signature in dB (loud towers awaken burrowing sappers and trigger HOA/City Noise Fines).
- Network Latency / Ping in ms (requires wireless/fiber reach to a Relay tower; bandwidth saturation causes targeting delay and packet loss).
- BIOS Reboot Timer (voltage brownouts or EMPs force a 10-second computer reboot before firing resumes).
- **True 2.5D Ballistics, LOS & Friendly Fire**: Taller towers physically block line-of-sight of shorter ones behind them. Smoke, steam, rain, fog, and night degrade optical sensors. Projectiles obey elevation, wind drift, and armor ricochets — misses and explosions damage nearby towers, belts, pipes, power cables, and passing civilian vehicles.

## 4. Enemy Anatomy, Adaptation & Chemical Reactions
Every enemy unit has 7 distinct layers/sub-stats:
1. Frequency-Locked Energy Shield (player must tune weapon/emitter Hz band to match, or shots bounce/recharge it)
2. Ablative Ceramic Coating
3. Reactive Armor
4. Structural Steel
5. Internal Hydraulics (damage reduces speed/steering)
6. Crew Morale (suppressed units slow, panic, or retreat temporarily)
7. Core HP

### Cross-Wave Evolution / Adaptation
After every wave, analyze what caused the highest share of damage and mutate the next wave's counter-gear:
- Faraday cages vs EMP
- IR chaff vs Lasers
- Umbrellas/sealant vs Acid
- Earplugs vs Sonic
- Spiked treads vs Ice
- Thermal blankets vs Cryo
- Respirators vs Toxic Gas

### Live Chemical & Environmental Reaction Matrix (all 10 active)
1. Water + Electricity = Chain Shock arc (also shorts ungrounded player towers).
2. Oil + Fire = Infernal Blaze + dense Black Smoke (blinds optics, creates upward thermal wind).
3. Acid + Steel Armor = Corrosion Gas plume (melts enemy armor AND adjacent player belts/barrels).
4. Cryo + Fire = Thermal Shock Shatter (burst damage + ceramic shrapnel damaging nearby tiles).
5. Ice + Heavy Unit = Traction Loss (units slide off-path and ram structures).
6. Smoke + Laser = Beam Scattering (reduces DPS and wastes power).
7. Flammable Gas + Spark/Explosion = Fuel-Air Detonation (leaves permanent Crater + debris).
8. Rain + Acid = Diluted Acid Runoff (flows downhill and seeps into Z=-1 groundwater!).
9. Sonic Wave + Cracked Concrete = Structural Collapse (breaks foundations & bridges).
10. Unburned Corpses + Heat/Decay Timer = Miasma Cloud (lowers crew morale, triggers disease & necro-hazards).

### Neutral & Shared-Road Entities
Civilian Refugee Vans, Merchant Trade Convoys, EPA Environmental Inspectors, Safety Auditors, and Environmental Protesters actively traverse the map roads. Hitting them causes immediate lawsuits, reputation penalties, fines, or spawning Legal Enforcer units.

## 5. Power Grid, Nuclear Reactor & Weather Simulation
- **3-Phase AC/DC Electrical Network**: Assign structures to Phase A, B, or C. If load imbalance exceeds 20% or exceeds breaker rating, the sector Breaker trips (requiring manual reset or upgraded auto-relay).
- **Cable Resistance ($I^2 \cdot R$)**: Long wire runs incur voltage drops. Firing multiple high-draw weapons simultaneously causes sector brownouts, dimming lights and triggering BIOS reboots on poorly regulated turrets.
- **Generators**:
  - Diesel/Coal (needs physical fuel belt + exhaust stack raising carbon emissions)
  - Solar (varies by time of day, cloud cover, season, and dust buildup requiring cleaning)
  - Wind (scales with Z=+2 wind speed; extreme gusts shear blades if unbraked)
  - Nuclear Fission (interactive Reactor panel: manual Control Rod %, Coolant Flow Valve, Core Temp, Xenon buildup, SCRAM emergency drop, and real meltdown radius destroying nearby Z=0/Z=-1 tiles if mismanaged)
- **Weather, Time & Seasons**:
  - Day/Night cycle + Lunar phase + 4 Seasons (Winter freezes water pipes and slows curing; Summer triggers heatwaves overheating chillers).
  - Rain fills craters & trenches, causing flood runoff toward lowest elevation and sump pumps.
  - Dynamic Wind Field, Fog, Acid Rain, and periodic Solar Flares (disrupts wireless Relays & drones).

## 6. Human Resources, Bureaucracy, Market & Espionage
- **Human Staff (6 roles)**: Turret Operator, Maintenance Mechanic, Logistics Tech, Janitor, Security/Counter-Intel Agent, Corporate Lawyer/Accountant.
  - Each employee tracks: Fatigue, Hunger, Morale, Coffee/Caffeine Level, Certification Tier, Wage, Stress, and Assignment.
  - Human Error: Low-caffeine/high-fatigue operators misread radar, miss shots, load wrong ammo, or spill coffee on control boards.
  - Unions & Strikes: Underpaid or overworked staff unionize, issue demands (wages, shorter shifts, espresso machine budget), and stage work stoppages shutting down assigned towers until negotiated or replaced.
- **Bureaucracy & Legal Desk**:
  - Building, changing zoning, dumping waste, exceeding noise caps, or firing banned ammo requires submitting and stamping Permits (Zone Permit, Heavy Weapon License, Hazardous Waste Waiver, Noise Variance, Overtime Exemption) using Bureaucracy Stamps + processing timers + random Inspection visits.
  - Carbon & Noise Compliance: Crossing thresholds triggers automatic EPA Fines, Carbon Tax surcharges, or injunctions freezing sector construction.
- **Live Commodities Market & Finance**:
  - Real-time fluctuating price graph for Scrap, Copper, Uranium, Coolant, Nitrogen, Coffee Beans, and Steel, with spot buys/sells, shipping ETA delays, import tariffs, and Bank Loans with compounding interest per wave.
- **Espionage & Sabotage**:
  - Enemy Spies occasionally spawn disguised as maintenance staff or delivery trucks, subtly flipping conveyor directions, tripping breakers, draining coolant, or spiking crew coffee. Detect and eject them with Security/Counter-Intel scans.

## 7. Tech Tree & Manual Override Controls
- **Interconnected Tech Tree**: at least 24 nodes across Military, Logistics, Grid/Nuclear, HR/AI, and Legal with patent renewal costs and trade-off side effects (e.g., Autonomous AI removes operator fatigue but introduces rare AI hallucination misfires and triggers an Automation Tax + Union protest).
- **Interactive Manual Override Panel**:
  - Radar Gain / PRF slider
  - Shield Harmonic Frequency (Hz) dial
  - Manual Artillery Elevation / Azimuth / Powder Charge sliders (accounting for wind & elevation)
  - Nuclear Control Rod % & Coolant Valve slider
  - Sector Electrical Breaker Flip Switches (Phase A/B/C)

## 8. UI / HUD: "Nuclear Submarine Command Cockpit"
Dark industrial slate palette, monospace telemetry readouts, LED indicator lights (green/amber/crimson), and collapsible docked drawers so the 2.5D map remains front-and-center.
- **Top Bar**: Wave/Timer, HQ Integrity, all 9 resource counters, Weather/Season/Time-of-Day clock, Speed/Pause controls, Emergency SCRAM button.
- **Left Rail**: Z-Layer switcher (`-1`, `0`, `+1`, `+2`, `X-Ray All`) + **12 Live Heatmap Overlays**:
  1. Standard View
  2. Power Grid & Phase Load (A/B/C)
  3. Thermal / Infrared (°C)
  4. Acoustic Noise (dB)
  5. Soil Moisture / Flood Runoff
  6. Network Latency (ms) & Bandwidth
  7. Pollution / Smoke / Gas Plume
  8. Foundation Structural Load Stress
  9. Line-of-Sight & Tall-Tower Shadows
  10. Shell Casing / Corpse Density
  11. Dynamic Pathfinding Flow Field
  12. Next-Wave Enemy Adaptation Profile
- **Right Collapsible Multi-Tab Command Drawer**:
  `[Build] [Parts/Assembly] [Logistics] [Grid/Nuclear] [HR/Union] [Permits/Legal] [Market] [Tech] [Intel] [Overrides]`
- **Bottom Scrolling Telemetry Ticker**: Real-time absurdly specific procedural log messages.
- **Keyboard shortcuts**: `Space` (Pause), `1-4` (Z-layers), `0` (X-Ray), `Tab` (cycle drawer), `R` (rotate belt/building), `Q/E` (zoom/pan fallback), `B` (breaker panel).

## 9. Victory, Defeat & Simulation Integrity
- **Victory**: Survive Wave 20 (plus optional Endless Mode) with HQ Integrity > 0, solvency maintained, and reactor intact.
- **Defeat**: HQ Integrity reaches 0, Nuclear Meltdown breaches containment, or Bankruptcy/Court Injunction freezes operations past grace period.
- **Fixed-timestep simulation loop**: 60 Hz logic step, clamped `dt`, zero frame-dependent physics.

## 10. Progressive Feature Unlock System (Phase 6)
Implemented via `src/sim/unlocks.js` with two selectable Game Modes (`progressive` default for new games, `full_chaos` for everything active on Wave 1):
- **Tier 0 (W1)**: `z0`, `basicBuild`, `belts`, `fmjOnly`, `casings`, `basicEnemies`
- **Tier 1 (W2)**: `curing`, `loadChecks`, `towerHeatWear`, `zMinus1`, `coolantPipes`, `janitorsMechanics` — Demo: 1 free Janitor (or Mechanic)
- **Tier 2 (W4)**: `powerGrid3Phase`, `breakers`, `brownouts`, `solarWind`, `weather`, `dronesZPlus2`, `batteryBandwidth` — Demo: 1 free Solar Array + 25 kWh Battery (or Drone fallback)
- **Tier 3 (W6)**: `modularAssembly`, `allAmmoTypes`, `wrongAmmoJam`, `zPlus1`, `flyingEnemies`, `freqShields`, `waveAdaptation`, `chemistryReactions` — Demo: +12 sample AP ammo & Shield Hz dial unlocked
- **Tier 4 (W9)**: `fullStaff`, `humanError`, `unionsStrikes`, `bureaucracyPermits`, `noiseCarbonCompliance`, `neutralsLawsuits` — Demo: intro EPA waiver pass + 4 Stamps
- **Tier 5 (W12)**: `nuclearReactor`, `marketLoans`, `burrowingSappers`, `spiesSecurity` — Demo: free Titanium Reactor pad at `(14,10)`
- **Tier 6 (W15)**: `fullTechTree`, `solarFlares`, `acidRain`, `legalEnforcers` — Demo: +6 Bureaucracy Stamps bonus

Includes a 1-wave soft grace period per newly unlocked tier, automatic 1-wave delay if HQ Integrity drops below 40%, **Form 88-B Extension** (max 3/run: 2 Stamps or \$500), non-blocking Unlock Briefing Banner with `Auto-Pause on Unlock` toggle, locked control padlocks (`🔒 W[N]`) with early-unlock option, and automatic `full_chaos` migration for legacy Phase 5 saves without `state.unlocks`.
