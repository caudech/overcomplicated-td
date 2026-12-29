// src/config/data.js — Complete static registries for OVERCOMPLICATED TD: Bureaucratic Warfare
// Pure ES module with zero side effects or external dependencies.

export const GRID_SIZE = 24;
export const Z_LEVELS = [-1, 0, 1, 2];
export const SIM_HZ = 60;
export const FIXED_DT = 1 / SIM_HZ;
export const SPEED_OPTIONS = [0.1, 0.25, 0.5, 1, 2, 4];
export const MAX_WAVES = 20;
export const SAVE_VERSION = 1;
export const STORAGE_KEY = 'overcomplicated_td_save_v1';

// Isometric projection base dimensions (world pixels at zoom = 1)
export const ISO_TILE_W = 52;
export const ISO_TILE_H = 26;
export const ELEVATION_PX = 13;
export const Z_LAYER_GAP_PX = 64;

export const SECTOR_COUNT = 6; // 6x6 sectors (A1..F6), each 4x4 tiles
export const SECTOR_SIZE = 4;

// 9 interconnected currencies / metrics
export const RESOURCES = {
  credits: { id: 'credits', label: 'Credits', abbr: 'CRD', unit: '$', color: '#4ade80', initialStarter: 4500, initialBlank: 6800 },
  scrapIron: { id: 'scrapIron', label: 'Scrap Iron', abbr: 'FE', unit: 't', color: '#cbd5e1', initialStarter: 240, initialBlank: 320 },
  refinedCopper: { id: 'refinedCopper', label: 'Refined Copper', abbr: 'CU', unit: 't', color: '#f59e0b', initialStarter: 140, initialBlank: 190 },
  enrichedUranium: { id: 'enrichedUranium', label: 'Enriched Uranium', abbr: 'U235', unit: 'kg', color: '#a3e635', initialStarter: 12, initialBlank: 18 },
  coolantL: { id: 'coolantL', label: 'Industrial Coolant', abbr: 'CLT', unit: 'L', color: '#38bdf8', initialStarter: 400, initialBlank: 500 },
  liquidNitrogenL: { id: 'liquidNitrogenL', label: 'Liquid Nitrogen', abbr: 'LN2', unit: 'L', color: '#818cf8', initialStarter: 120, initialBlank: 160 },
  stamps: { id: 'stamps', label: 'Bureaucracy Stamps', abbr: 'STM', unit: 'ea', color: '#fb7185', initialStarter: 18, initialBlank: 28 },
  batteryKwh: { id: 'batteryKwh', label: 'Battery Storage', abbr: 'BAT', unit: 'kWh', color: '#facc15', initialStarter: 85, initialBlank: 120 },
  bandwidthMbps: { id: 'bandwidthMbps', label: 'Network Bandwidth', abbr: 'NET', unit: 'Mbps', color: '#22d3ee', initialStarter: 120, initialBlank: 160 }
};

export const RESOURCE_ORDER = [
  'credits',
  'scrapIron',
  'refinedCopper',
  'enrichedUranium',
  'coolantL',
  'liquidNitrogenL',
  'stamps',
  'batteryKwh',
  'bandwidthMbps'
];

// Surface definitions for all 4 Z-layers
export const SURFACES = {
  // Z = -1 Subterranean
  bedrock: { id: 'bedrock', z: -1, label: 'Bedrock', walkable: false, moveCost: 99, traction: 0.9, moistureRetention: 0.05, topColor: '#292e36', leftColor: '#1b1f25', rightColor: '#14171c' },
  dirt: { id: 'dirt', z: -1, label: 'Subsoil', walkable: true, moveCost: 1.8, traction: 0.85, moistureRetention: 0.45, topColor: '#4c3e32', leftColor: '#352b22', rightColor: '#29211a' },
  conduit_trench: { id: 'conduit_trench', z: -1, label: 'Conduit Trench', walkable: true, moveCost: 1.1, traction: 0.95, moistureRetention: 0.25, topColor: '#364152', leftColor: '#252d3a', rightColor: '#1c232d' },
  geothermal_vent: { id: 'geothermal_vent', z: -1, label: 'Geothermal Vent', walkable: false, moveCost: 99, traction: 0.7, moistureRetention: 0.1, topColor: '#7c2d12', leftColor: '#581c0c', rightColor: '#3f1208' },
  water_main: { id: 'water_main', z: -1, label: 'Water Main Corridor', walkable: true, moveCost: 1.3, traction: 0.8, moistureRetention: 0.85, topColor: '#1e4e6e', leftColor: '#14374f', rightColor: '#0f293b' },

  // Z = 0 Surface Ground (8 required surface types)
  soil: { id: 'soil', z: 0, label: 'Soil', walkable: true, moveCost: 1.25, traction: 0.85, moistureRetention: 0.55, topColor: '#536143', leftColor: '#3c4530', rightColor: '#2e3525' },
  mud: { id: 'mud', z: 0, label: 'Mud Flat', walkable: true, moveCost: 2.35, traction: 0.48, moistureRetention: 0.92, topColor: '#5a4634', leftColor: '#413225', rightColor: '#33271c' },
  gravel: { id: 'gravel', z: 0, label: 'Gravel', walkable: true, moveCost: 1.05, traction: 0.92, moistureRetention: 0.22, topColor: '#6d7378', leftColor: '#505559', rightColor: '#3f4347' },
  concrete: { id: 'concrete', z: 0, label: 'Concrete Pad', walkable: true, moveCost: 0.95, traction: 0.96, moistureRetention: 0.08, topColor: '#808892', leftColor: '#5c636b', rightColor: '#474d54' },
  asphalt: { id: 'asphalt', z: 0, label: 'Asphalt Road', walkable: true, moveCost: 0.78, traction: 0.98, moistureRetention: 0.06, topColor: '#3b424c', leftColor: '#282d35', rightColor: '#1f232a' },
  water: { id: 'water', z: 0, label: 'Water', walkable: false, moveCost: 99, traction: 0.12, moistureRetention: 1.0, topColor: '#1f6485', leftColor: '#174861', rightColor: '#12374b' },
  ice: { id: 'ice', z: 0, label: 'Ice Sheet', walkable: true, moveCost: 1.15, traction: 0.2, moistureRetention: 0.9, topColor: '#8cc6db', leftColor: '#5e96ab', rightColor: '#487688' },
  crater: { id: 'crater', z: 0, label: 'Blast Crater', walkable: true, moveCost: 2.1, traction: 0.65, moistureRetention: 0.78, topColor: '#433b35', leftColor: '#2e2924', rightColor: '#231f1b' },

  // Z = +1 Elevated / Scaffolding
  air: { id: 'air', z: 1, label: 'Open Air', walkable: false, moveCost: 99, traction: 0, moistureRetention: 0, topColor: 'rgba(0,0,0,0)', leftColor: 'rgba(0,0,0,0)', rightColor: 'rgba(0,0,0,0)' },
  scaffolding: { id: 'scaffolding', z: 1, label: 'Steel Scaffolding', walkable: true, moveCost: 1.05, traction: 0.88, moistureRetention: 0.05, topColor: '#5c6b7a', leftColor: '#3e4a56', rightColor: '#2d3741' },
  bridge_span: { id: 'bridge_span', z: 1, label: 'Bridge Span', walkable: true, moveCost: 0.85, traction: 0.95, moistureRetention: 0.04, topColor: '#768291', leftColor: '#4c5662', rightColor: '#38404a' },
  sniper_deck: { id: 'sniper_deck', z: 1, label: 'Sniper Deck', walkable: true, moveCost: 1.0, traction: 0.92, moistureRetention: 0.05, topColor: '#6b7b6e', leftColor: '#47534a', rightColor: '#353e37' },
  conveyor_bridge: { id: 'conveyor_bridge', z: 1, label: 'Conveyor Bridge', walkable: true, moveCost: 0.95, traction: 0.9, moistureRetention: 0.05, topColor: '#6c6248', leftColor: '#4b4331', rightColor: '#383224' },

  // Z = +2 Airspace
  airspace: { id: 'airspace', z: 2, label: 'Airspace Sector', walkable: true, moveCost: 1.0, traction: 1.0, moistureRetention: 0, topColor: 'rgba(56,189,248,0.06)', leftColor: 'rgba(0,0,0,0)', rightColor: 'rgba(0,0,0,0)' }
};

export const SEASONS = [
  { id: 'spring', label: 'Spring', tempOffsetC: 0, solarMult: 0.95, rainChance: 0.35, freezeChance: 0.0, curingMult: 1.0, color: '#4ade80' },
  { id: 'summer', label: 'Summer', tempOffsetC: 11, solarMult: 1.25, rainChance: 0.18, freezeChance: 0.0, curingMult: 1.35, color: '#facc15' },
  { id: 'autumn', label: 'Autumn', tempOffsetC: -2, solarMult: 0.8, rainChance: 0.32, freezeChance: 0.08, curingMult: 0.85, color: '#fb923c' },
  { id: 'winter', label: 'Winter', tempOffsetC: -17, solarMult: 0.55, rainChance: 0.25, freezeChance: 0.85, curingMult: 0.45, color: '#38bdf8' }
];

export const WEATHER_TYPES = {
  clear: { id: 'clear', label: 'Clear', opticalPenalty: 0.0, moistureRate: -0.012, acidRate: 0, solarMult: 1.0, windMult: 1.0, tempDeltaC: 0, wirelessPenalty: 0, color: '#94a3b8' },
  rain: { id: 'rain', label: 'Heavy Rain', opticalPenalty: 0.22, moistureRate: 0.055, acidRate: 0, solarMult: 0.55, windMult: 1.35, tempDeltaC: -3, wirelessPenalty: 0.08, color: '#38bdf8' },
  fog: { id: 'fog', label: 'Dense Fog', opticalPenalty: 0.48, moistureRate: 0.012, acidRate: 0, solarMult: 0.65, windMult: 0.65, tempDeltaC: -1, wirelessPenalty: 0.04, color: '#cbd5e1' },
  acid_rain: { id: 'acid_rain', label: 'Acid Rain', opticalPenalty: 0.32, moistureRate: 0.045, acidRate: 0.035, solarMult: 0.5, windMult: 1.2, tempDeltaC: 1, wirelessPenalty: 0.12, color: '#a3e635' },
  heatwave: { id: 'heatwave', label: 'Heatwave', opticalPenalty: 0.12, moistureRate: -0.038, acidRate: 0, solarMult: 1.15, windMult: 0.8, tempDeltaC: 11, wirelessPenalty: 0.05, color: '#f97316' },
  blizzard: { id: 'blizzard', label: 'Blizzard', opticalPenalty: 0.55, moistureRate: 0.025, acidRate: 0, solarMult: 0.35, windMult: 2.1, tempDeltaC: -12, wirelessPenalty: 0.18, color: '#e0f2fe' },
  solar_flare: { id: 'solar_flare', label: 'Solar Flare', opticalPenalty: 0.15, moistureRate: -0.01, acidRate: 0, solarMult: 1.3, windMult: 1.0, tempDeltaC: 4, wirelessPenalty: 0.72, color: '#f43f5e' }
};

// 12 Distinct Ammo Types
export const AMMO_TYPES = [
  { id: 'fmj', label: 'FMJ Ball', damage: 18, armorPen: 0.25, speed: 12, noiseDb: 74, heatPerShot: 2.2, craftCost: { scrapIron: 2 }, compatibleBarrels: ['smoothbore', 'rifled_heavy', 'twin_linked', 'gatling'], damageType: 'kinetic', legalTier: 'standard', color: '#e2e8f0' },
  { id: 'ap', label: 'Armor-Piercing', damage: 28, armorPen: 0.72, speed: 15, noiseDb: 82, heatPerShot: 3.8, craftCost: { scrapIron: 3, refinedCopper: 1 }, compatibleBarrels: ['rifled_heavy', 'coilgun', 'twin_linked'], damageType: 'kinetic', legalTier: 'licensed', color: '#94a3b8' },
  { id: 'hollow_point', label: 'Hollow Point', damage: 24, armorPen: 0.1, speed: 11, noiseDb: 72, heatPerShot: 2.4, craftCost: { scrapIron: 2, refinedCopper: 1 }, compatibleBarrels: ['smoothbore', 'twin_linked', 'gatling'], damageType: 'kinetic', legalTier: 'standard', color: '#fbbf24' },
  { id: 'incendiary', label: 'Incendiary', damage: 20, armorPen: 0.2, speed: 10, noiseDb: 76, heatPerShot: 6.5, craftCost: { scrapIron: 2, refinedCopper: 2 }, compatibleBarrels: ['smoothbore', 'twin_linked', 'chemical_sprayer'], damageType: 'fire', legalTier: 'licensed', color: '#f97316' },
  { id: 'cryo', label: 'Cryo Shell', damage: 14, armorPen: 0.3, speed: 9, noiseDb: 62, heatPerShot: -4.0, craftCost: { scrapIron: 1, liquidNitrogenL: 4 }, compatibleBarrels: ['cryo_nozzle', 'smoothbore'], damageType: 'cryo', legalTier: 'standard', color: '#38bdf8' },
  { id: 'emp', label: 'EMP Capacitor', damage: 16, armorPen: 0.9, speed: 13, noiseDb: 68, heatPerShot: 4.5, craftCost: { refinedCopper: 4, batteryKwh: 3 }, compatibleBarrels: ['coilgun', 'plasma_arc', 'laser_diode'], damageType: 'emp', legalTier: 'restricted', color: '#60a5fa' },
  { id: 'acid', label: 'Acid Vial', damage: 15, armorPen: 0.65, speed: 8.5, noiseDb: 58, heatPerShot: 1.5, craftCost: { coolantL: 5, scrapIron: 1 }, compatibleBarrels: ['chemical_sprayer', 'smoothbore'], damageType: 'acid', legalTier: 'banned', color: '#a3e635' },
  { id: 'silver', label: 'Silver Slug', damage: 26, armorPen: 0.45, speed: 12.5, noiseDb: 78, heatPerShot: 2.8, craftCost: { credits: 14, refinedCopper: 2 }, compatibleBarrels: ['rifled_heavy', 'twin_linked'], damageType: 'kinetic', legalTier: 'licensed', color: '#f8fafc' },
  { id: 'sonic', label: 'Sonic Cartridge', damage: 19, armorPen: 0.5, speed: 10, noiseDb: 108, heatPerShot: 3.1, craftCost: { refinedCopper: 2, batteryKwh: 2 }, compatibleBarrels: ['sonic_horn'], damageType: 'sonic', legalTier: 'variance', color: '#c084fc' },
  { id: 'antimatter', label: 'Antimatter Capsule', damage: 140, armorPen: 1.0, speed: 14, noiseDb: 118, heatPerShot: 22.0, craftCost: { enrichedUranium: 2, liquidNitrogenL: 10, credits: 120 }, compatibleBarrels: ['plasma_arc', 'coilgun'], damageType: 'energy', legalTier: 'banned', color: '#f43f5e' },
  { id: 'shrapnel', label: 'Shrapnel Canister', damage: 12, armorPen: 0.15, speed: 9.5, noiseDb: 86, heatPerShot: 3.0, craftCost: { scrapIron: 4 }, compatibleBarrels: ['smoothbore', 'gatling'], damageType: 'kinetic', legalTier: 'standard', color: '#d6d3d1' },
  { id: 'flak', label: 'Timed Flak', damage: 22, armorPen: 0.35, speed: 13.5, noiseDb: 92, heatPerShot: 3.5, craftCost: { scrapIron: 3, refinedCopper: 2 }, compatibleBarrels: ['rifled_heavy', 'smoothbore', 'twin_linked'], damageType: 'kinetic', legalTier: 'licensed', color: '#fb7185' }
];

// 6 Foundation Types
export const FOUNDATIONS = [
  { id: 'wood', label: 'Timber Frame', maxLoadTons: 12, cureTimeSec: 0, recoilTolerance: 0.35, cost: { credits: 40, scrapIron: 5 }, sonicFragility: 0.8, color: '#8b5e3c' },
  { id: 'wet_concrete', label: 'Wet Concrete', maxLoadTons: 16, cureTimeSec: 45, recoilTolerance: 0.25, cost: { credits: 75, scrapIron: 8 }, sonicFragility: 0.9, curesInto: 'cured_concrete', color: '#64748b' },
  { id: 'cured_concrete', label: 'Cured Concrete', maxLoadTons: 42, cureTimeSec: 0, recoilTolerance: 0.72, cost: { credits: 130, scrapIron: 12 }, sonicFragility: 0.35, color: '#94a3b8' },
  { id: 'reinforced_steel', label: 'Reinforced Steel', maxLoadTons: 78, cureTimeSec: 0, recoilTolerance: 0.88, cost: { credits: 260, scrapIron: 35, refinedCopper: 6 }, sonicFragility: 0.18, color: '#475569' },
  { id: 'titanium', label: 'Titanium Slab', maxLoadTons: 135, cureTimeSec: 0, recoilTolerance: 0.96, cost: { credits: 580, scrapIron: 60, refinedCopper: 20 }, sonicFragility: 0.08, color: '#6b7d94' },
  { id: 'shock_mounted', label: 'Shock-Mounted Base', maxLoadTons: 110, cureTimeSec: 0, recoilTolerance: 0.99, cost: { credits: 480, scrapIron: 42, refinedCopper: 14 }, sonicFragility: 0.05, color: '#3b4f5e' }
];

// 6 Modular Tower Component Categories (10 / 10 / 8 / 6 / 6 / 6)
export const TOWER_PARTS = {
  chassis: [
    { id: 'light_tripod', label: 'Light Tripod', weightTons: 4, heightM: 1.5, maxHp: 120, turnRate: 3.4, cost: { credits: 90, scrapIron: 10 }, allowedZ: [0, 1] },
    { id: 'bunker', label: 'Armored Bunker', weightTons: 26, heightM: 2.2, maxHp: 380, turnRate: 1.4, cost: { credits: 220, scrapIron: 32 }, allowedZ: [0] },
    { id: 'rotary_pedestal', label: 'Rotary Pedestal', weightTons: 14, heightM: 2.4, maxHp: 210, turnRate: 2.8, cost: { credits: 160, scrapIron: 18 }, allowedZ: [0, 1] },
    { id: 'elevated_gantry', label: 'Elevated Gantry', weightTons: 22, heightM: 5.5, maxHp: 240, turnRate: 2.2, cost: { credits: 310, scrapIron: 30, refinedCopper: 6 }, allowedZ: [0] },
    { id: 'mobile_track', label: 'Mobile Track', weightTons: 19, heightM: 2.0, maxHp: 260, turnRate: 2.1, cost: { credits: 280, scrapIron: 24, refinedCopper: 8 }, allowedZ: [0] },
    { id: 'subterranean_mortar', label: 'Subterranean Mortar', weightTons: 30, heightM: 1.2, maxHp: 320, turnRate: 0.9, cost: { credits: 340, scrapIron: 36 }, allowedZ: [-1, 0] },
    { id: 'flak_rig', label: 'Flak Rig', weightTons: 20, heightM: 3.2, maxHp: 200, turnRate: 2.6, cost: { credits: 290, scrapIron: 26, refinedCopper: 8 }, allowedZ: [0, 1] },
    { id: 'aa_battery', label: 'AA Battery', weightTons: 24, heightM: 3.6, maxHp: 230, turnRate: 3.0, cost: { credits: 370, scrapIron: 32, refinedCopper: 14 }, allowedZ: [0, 1] },
    { id: 'tesla_pylon', label: 'Tesla Pylon', weightTons: 28, heightM: 6.2, maxHp: 250, turnRate: 6.0, cost: { credits: 460, refinedCopper: 28, scrapIron: 20 }, allowedZ: [0] },
    { id: 'rail_gantry', label: 'Rail-Gantry', weightTons: 54, heightM: 4.8, maxHp: 340, turnRate: 1.1, cost: { credits: 720, scrapIron: 56, refinedCopper: 34 }, allowedZ: [0] }
  ],
  barrels: [
    { id: 'smoothbore', label: 'Smoothbore', weightTons: 3, fireRate: 1.1, rangeTiles: 5.5, powerKw: 4, recoil: 0.28, noiseDb: 74, wearPerShot: 0.12, cost: { credits: 80, scrapIron: 12 } },
    { id: 'rifled_heavy', label: 'Rifled Heavy', weightTons: 8, fireRate: 0.6, rangeTiles: 8.2, powerKw: 7, recoil: 0.65, noiseDb: 88, wearPerShot: 0.18, cost: { credits: 180, scrapIron: 22 } },
    { id: 'twin_linked', label: 'Twin-Linked', weightTons: 9, fireRate: 2.0, rangeTiles: 6.0, powerKw: 9, recoil: 0.48, noiseDb: 84, wearPerShot: 0.2, cost: { credits: 210, scrapIron: 24, refinedCopper: 6 } },
    { id: 'gatling', label: 'Rotary Gatling', weightTons: 11, fireRate: 5.5, rangeTiles: 5.2, powerKw: 12, recoil: 0.35, noiseDb: 96, wearPerShot: 0.28, cost: { credits: 260, scrapIron: 28, refinedCopper: 10 } },
    { id: 'coilgun', label: 'EM Coilgun', weightTons: 16, fireRate: 0.45, rangeTiles: 9.8, powerKw: 34, recoil: 0.85, noiseDb: 91, wearPerShot: 0.32, cost: { credits: 490, refinedCopper: 26, scrapIron: 22 } },
    { id: 'laser_diode', label: 'Laser Diode', weightTons: 7, fireRate: 3.0, rangeTiles: 7.4, powerKw: 28, recoil: 0.02, noiseDb: 46, wearPerShot: 0.09, cost: { credits: 420, refinedCopper: 22 } },
    { id: 'cryo_nozzle', label: 'Cryo Nozzle', weightTons: 6, fireRate: 2.4, rangeTiles: 4.4, powerKw: 11, recoil: 0.08, noiseDb: 60, wearPerShot: 0.1, cost: { credits: 240, scrapIron: 14, liquidNitrogenL: 10 } },
    { id: 'sonic_horn', label: 'Sonic Horn', weightTons: 8, fireRate: 0.9, rangeTiles: 5.8, powerKw: 18, recoil: 0.4, noiseDb: 112, wearPerShot: 0.16, cost: { credits: 310, refinedCopper: 18 } },
    { id: 'chemical_sprayer', label: 'Chemical Sprayer', weightTons: 5, fireRate: 2.2, rangeTiles: 4.6, powerKw: 8, recoil: 0.05, noiseDb: 58, wearPerShot: 0.22, cost: { credits: 195, scrapIron: 14, coolantL: 15 } },
    { id: 'plasma_arc', label: 'Plasma Arc', weightTons: 15, fireRate: 0.75, rangeTiles: 7.0, powerKw: 42, recoil: 0.3, noiseDb: 98, wearPerShot: 0.35, cost: { credits: 640, refinedCopper: 30, enrichedUranium: 1 } }
  ],
  optics: [
    { id: 'iron_sight', label: 'Iron Sight', weightTons: 0.4, rangeBonus: 0, nightPenalty: 0.55, smokePenalty: 0.8, powerKw: 0, bandwidthMbps: 0, cost: { credits: 30 } },
    { id: 'low_light', label: 'Low-Light Optical', weightTons: 0.9, rangeBonus: 0.4, nightPenalty: 0.18, smokePenalty: 0.65, powerKw: 1.5, bandwidthMbps: 2, cost: { credits: 85, refinedCopper: 2 } },
    { id: 'thermal_ir', label: 'Thermal IR', weightTons: 1.2, rangeBonus: 0.6, nightPenalty: 0.02, smokePenalty: 0.28, powerKw: 3.0, bandwidthMbps: 6, cost: { credits: 165, refinedCopper: 5 } },
    { id: 'ground_sonar', label: 'Ground Sonar', weightTons: 1.8, rangeBonus: 0.2, nightPenalty: 0.0, smokePenalty: 0.05, powerKw: 4.5, bandwidthMbps: 8, cost: { credits: 190, refinedCopper: 6 } },
    { id: 'active_radar', label: 'Active Radar', weightTons: 2.4, rangeBonus: 1.5, nightPenalty: 0.0, smokePenalty: 0.12, powerKw: 9.0, bandwidthMbps: 14, cost: { credits: 260, refinedCopper: 10 } },
    { id: 'passive_acoustic', label: 'Passive Acoustic', weightTons: 1.0, rangeBonus: 0.8, nightPenalty: 0.0, smokePenalty: 0.0, powerKw: 2.0, bandwidthMbps: 4, cost: { credits: 140, refinedCopper: 4 } },
    { id: 'lidar_array', label: 'Lidar Array', weightTons: 1.6, rangeBonus: 1.8, nightPenalty: 0.05, smokePenalty: 0.42, powerKw: 6.5, bandwidthMbps: 18, cost: { credits: 310, refinedCopper: 12 } },
    { id: 'satellite_uplink', label: 'Satellite Uplink', weightTons: 2.1, rangeBonus: 3.0, nightPenalty: 0.0, smokePenalty: 0.08, powerKw: 11.0, bandwidthMbps: 28, cost: { credits: 520, refinedCopper: 18 } }
  ],
  cooling: [
    { id: 'passive_fin', label: 'Passive Fin', weightTons: 1.0, dissipationCPerSec: 3.5, powerKw: 0, coolantLPerMin: 0, cost: { credits: 45, scrapIron: 6 } },
    { id: 'forced_fan', label: 'Forced Fan', weightTons: 1.6, dissipationCPerSec: 7.5, powerKw: 2.5, coolantLPerMin: 0, cost: { credits: 95, scrapIron: 8, refinedCopper: 3 } },
    { id: 'water_jacket', label: 'Water Jacket', weightTons: 2.8, dissipationCPerSec: 13.0, powerKw: 3.5, coolantLPerMin: 2.5, cost: { credits: 160, scrapIron: 12, coolantL: 20 } },
    { id: 'glycol_loop', label: 'Glycol Loop', weightTons: 3.4, dissipationCPerSec: 19.5, powerKw: 5.5, coolantLPerMin: 4.0, cost: { credits: 240, refinedCopper: 8, coolantL: 35 } },
    { id: 'ln2_cryo', label: 'LN2 Cryo Chiller', weightTons: 4.2, dissipationCPerSec: 31.0, powerKw: 9.0, coolantLPerMin: 5.5, cost: { credits: 390, refinedCopper: 14, liquidNitrogenL: 30 } },
    { id: 'phase_change', label: 'Phase-Change Sink', weightTons: 5.0, dissipationCPerSec: 40.0, powerKw: 14.0, coolantLPerMin: 2.0, cost: { credits: 510, refinedCopper: 20, scrapIron: 18 } }
  ],
  computers: [
    { id: 'manual_crank', label: 'Manual Crank', weightTons: 0.5, accuracyBonus: 0, rebootSec: 0, bandwidthMbps: 0, powerKw: 0, empImmune: true, cost: { credits: 25 } },
    { id: 'analog_cam', label: 'Analog Cam', weightTons: 1.0, accuracyBonus: 0.08, rebootSec: 2, bandwidthMbps: 1, powerKw: 0.5, empImmune: true, cost: { credits: 75, scrapIron: 6 } },
    { id: 'relay_logic', label: 'Relay Logic', weightTons: 1.4, accuracyBonus: 0.14, rebootSec: 6, bandwidthMbps: 3, powerKw: 1.8, empImmune: false, cost: { credits: 125, refinedCopper: 5 } },
    { id: 'cpu_8bit', label: '8-bit Fire CPU', weightTons: 0.8, accuracyBonus: 0.22, rebootSec: 10, bandwidthMbps: 8, powerKw: 3.0, empImmune: false, cost: { credits: 210, refinedCopper: 9 } },
    { id: 'vector_asic', label: 'Vector ASIC', weightTons: 1.1, accuracyBonus: 0.34, rebootSec: 10, bandwidthMbps: 16, powerKw: 5.5, empImmune: false, cost: { credits: 370, refinedCopper: 16 } },
    { id: 'ai_core', label: 'Experimental AI Core', weightTons: 1.6, accuracyBonus: 0.48, rebootSec: 14, bandwidthMbps: 26, powerKw: 12.0, empImmune: false, cost: { credits: 640, refinedCopper: 28, creditsFee: 20 } }
  ],
  regulators: [
    { id: 'direct_tap', label: 'Direct Tap', weightTons: 0.4, brownoutResist: 0.0, surgeResist: 0.0, lossPct: 0.12, cost: { credits: 20 } },
    { id: 'capacitor_bank', label: 'Capacitor Bank', weightTons: 1.8, brownoutResist: 0.4, surgeResist: 0.2, lossPct: 0.08, cost: { credits: 95, refinedCopper: 6 } },
    { id: 'surge_arrestor', label: 'Surge Arrestor', weightTons: 1.2, brownoutResist: 0.15, surgeResist: 0.85, lossPct: 0.06, cost: { credits: 120, refinedCopper: 7 } },
    { id: 'step_down', label: 'Step-Down Transformer', weightTons: 2.6, brownoutResist: 0.55, surgeResist: 0.45, lossPct: 0.04, cost: { credits: 185, refinedCopper: 12, scrapIron: 10 } },
    { id: 'phase_balancer', label: 'Phase Balancer', weightTons: 2.9, brownoutResist: 0.68, surgeResist: 0.6, lossPct: 0.03, cost: { credits: 260, refinedCopper: 16 } },
    { id: 'isolated_ups', label: 'Isolated UPS', weightTons: 4.0, brownoutResist: 0.96, surgeResist: 0.92, lossPct: 0.02, cost: { credits: 410, refinedCopper: 22, batteryKwh: 12 } }
  ]
};

// Infrastructure & building definitions
export const BUILDINGS = {
  hq_bunker: { id: 'hq_bunker', label: 'HQ Command Bunker', category: 'core', powerDrawKw: 8, powerOutputKw: 0, noiseDb: 58, loadTons: 40, maxHp: 1000, walkable: false, heightPx: 34, color: '#334155', cost: {} },
  extractor: { id: 'extractor', label: 'Ore Extractor', category: 'logistics', powerDrawKw: 12, powerOutputKw: 0, noiseDb: 82, loadTons: 18, maxHp: 220, walkable: false, heightPx: 26, color: '#b45309', cost: { credits: 180, scrapIron: 20 } },
  smelter: { id: 'smelter', label: 'Blast Smelter', category: 'logistics', powerDrawKw: 16, powerOutputKw: 0, noiseDb: 86, loadTons: 24, maxHp: 260, walkable: false, heightPx: 28, color: '#9a3412', cost: { credits: 240, scrapIron: 30 } },
  ammo_press: { id: 'ammo_press', label: 'Ammo Press', category: 'logistics', powerDrawKw: 10, powerOutputKw: 0, noiseDb: 84, loadTons: 16, maxHp: 200, walkable: false, heightPx: 22, color: '#4d7c0f', cost: { credits: 210, scrapIron: 22, refinedCopper: 8 } },
  conveyor: { id: 'conveyor', label: 'Conveyor Belt', category: 'logistics', powerDrawKw: 0.8, powerOutputKw: 0, noiseDb: 52, loadTons: 2, maxHp: 90, walkable: true, heightPx: 5, color: '#475569', cost: { credits: 22, scrapIron: 3 } },
  pipe: { id: 'pipe', label: 'Coolant Pipe', category: 'logistics', powerDrawKw: 0.4, powerOutputKw: 0, noiseDb: 44, loadTons: 1.5, maxHp: 110, walkable: true, heightPx: 6, color: '#0284c7', cost: { credits: 25, refinedCopper: 2 } },
  fiber_cable: { id: 'fiber_cable', label: 'Data Fiber Cable', category: 'network', powerDrawKw: 0.2, powerOutputKw: 0, noiseDb: 0, loadTons: 0.5, maxHp: 80, walkable: true, heightPx: 3, color: '#06b6d4', cost: { credits: 20, refinedCopper: 2 } },
  power_line: { id: 'power_line', label: '3-Phase Power Line', category: 'power', powerDrawKw: 0, powerOutputKw: 0, noiseDb: 38, loadTons: 1, maxHp: 100, walkable: true, heightPx: 14, color: '#eab308', cost: { credits: 18, refinedCopper: 3 } },
  drone_pad: { id: 'drone_pad', label: 'Drone Charge Pad', category: 'logistics', powerDrawKw: 9, powerOutputKw: 0, noiseDb: 64, loadTons: 8, maxHp: 160, walkable: true, heightPx: 8, color: '#0ea5e9', cost: { credits: 260, refinedCopper: 12, scrapIron: 16 } },
  diesel_gen: { id: 'diesel_gen', label: 'Diesel Generator', category: 'power', powerDrawKw: 0, powerOutputKw: 75, noiseDb: 92, loadTons: 22, maxHp: 240, walkable: false, heightPx: 25, color: '#ca8a04', cost: { credits: 280, scrapIron: 28, refinedCopper: 10 } },
  solar_array: { id: 'solar_array', label: 'Solar Array', category: 'power', powerDrawKw: 0, powerOutputKw: 38, noiseDb: 32, loadTons: 6, maxHp: 120, walkable: false, heightPx: 10, color: '#1d4ed8', cost: { credits: 220, refinedCopper: 16 } },
  wind_turbine: { id: 'wind_turbine', label: 'Wind Turbine', category: 'power', powerDrawKw: 0, powerOutputKw: 52, noiseDb: 66, loadTons: 14, maxHp: 160, walkable: false, heightPx: 42, color: '#e2e8f0', cost: { credits: 310, scrapIron: 22, refinedCopper: 12 } },
  nuclear_reactor: { id: 'nuclear_reactor', label: 'Nuclear Fission Plant', category: 'power', powerDrawKw: 0, powerOutputKw: 420, noiseDb: 74, loadTons: 95, maxHp: 600, walkable: false, heightPx: 38, color: '#65a30d', cost: { credits: 2400, scrapIron: 140, refinedCopper: 80, enrichedUranium: 6 } },
  wireless_relay: { id: 'wireless_relay', label: 'Wireless Relay', category: 'network', powerDrawKw: 6, powerOutputKw: 0, noiseDb: 42, loadTons: 7, maxHp: 150, walkable: false, heightPx: 40, color: '#0891b2', cost: { credits: 160, refinedCopper: 12 } },
  sump_pump: { id: 'sump_pump', label: 'Drainage Sump Pump', category: 'utility', powerDrawKw: 8, powerOutputKw: 0, noiseDb: 72, loadTons: 10, maxHp: 180, walkable: false, heightPx: 14, color: '#0369a1', cost: { credits: 170, scrapIron: 16, refinedCopper: 6 } },
  janitor_bay: { id: 'janitor_bay', label: 'Janitor Bot Bay', category: 'utility', powerDrawKw: 5, powerOutputKw: 0, noiseDb: 54, loadTons: 8, maxHp: 160, walkable: false, heightPx: 16, color: '#6d28d9', cost: { credits: 150, scrapIron: 14 } },
  incinerator: { id: 'incinerator', label: 'Waste Incinerator', category: 'utility', powerDrawKw: 6, powerOutputKw: 0, noiseDb: 79, loadTons: 18, maxHp: 220, walkable: false, heightPx: 26, color: '#dc2626', cost: { credits: 230, scrapIron: 24 } },
  barricade: { id: 'barricade', label: 'Jersey Barricade', category: 'defense', powerDrawKw: 0, powerOutputKw: 0, noiseDb: 0, loadTons: 9, maxHp: 300, walkable: false, heightPx: 12, color: '#64748b', cost: { credits: 35, scrapIron: 8 } },
  bridge_span: { id: 'bridge_span', label: 'Elevated Bridge Span', category: 'utility', powerDrawKw: 0, powerOutputKw: 0, noiseDb: 0, loadTons: 0, maxHp: 250, walkable: true, heightPx: 8, color: '#768291', cost: { credits: 120, scrapIron: 18 } },
  basic_turret: { id: 'basic_turret', label: 'Basic Turret (Mk-I)', category: 'defense', powerDrawKw: 8.5, powerOutputKw: 0, noiseDb: 74, loadTons: 17, maxHp: 240, walkable: false, heightPx: 24, color: '#475569', cost: { credits: 240, scrapIron: 24, refinedCopper: 8 } },
  operator_desk: { id: 'operator_desk', label: 'Operator Control Post', category: 'staff', powerDrawKw: 3.5, powerOutputKw: 0, noiseDb: 48, loadTons: 5, maxHp: 140, walkable: false, heightPx: 14, color: '#0f766e', cost: { credits: 110, scrapIron: 8, refinedCopper: 4 } }
};

// 10 Live Chemical & Environmental Reactions
export const REACTIONS = [
  { id: 'water_electricity', label: 'Chain Shock Arc', inputs: ['water', 'electricity'], effect: 'Arcs across wet tiles, damages enemies, shorts ungrounded towers', color: '#38bdf8' },
  { id: 'oil_fire', label: 'Infernal Blaze', inputs: ['oil', 'fire'], effect: 'Intense fire + black smoke blinding optics + upward thermal wind', color: '#f97316' },
  { id: 'acid_steel', label: 'Corrosion Gas Plume', inputs: ['acid', 'steel'], effect: 'Emits corrosive vapor melting enemy armor and nearby belts/barrels', color: '#a3e635' },
  { id: 'cryo_fire', label: 'Thermal Shock Shatter', inputs: ['cryo', 'fire'], effect: 'Burst damage + ceramic shrapnel damaging adjacent tiles', color: '#67e8f9' },
  { id: 'ice_heavy', label: 'Traction Loss Skid', inputs: ['ice', 'heavy_unit'], effect: 'Heavy units slide off-path and ram nearby structures', color: '#bae6fd' },
  { id: 'smoke_laser', label: 'Beam Scattering', inputs: ['smoke', 'laser'], effect: 'Attenuates laser DPS and wastes power draw', color: '#94a3b8' },
  { id: 'gas_spark', label: 'Fuel-Air Detonation', inputs: ['flammable_gas', 'spark'], effect: 'Massive blast leaving permanent Crater + rubble debris', color: '#fb7185' },
  { id: 'rain_acid', label: 'Diluted Acid Runoff', inputs: ['rain', 'acid'], effect: 'Flows downhill along elevation and seeps into Z=-1 groundwater', color: '#bef264' },
  { id: 'sonic_cracked', label: 'Structural Collapse', inputs: ['sonic', 'cracked_concrete'], effect: 'Shatters weakened foundations and Z=+1 bridge spans', color: '#c084fc' },
  { id: 'corpse_heat', label: 'Miasma Outbreak', inputs: ['corpse', 'heat'], effect: 'Rots into toxic miasma cloud lowering morale & risking reanimation', color: '#84cc16' }
];

// Enemy 7-layer anatomy archetypes
export const ENEMY_ARCHETYPES = [
  { id: 'scout_buggy', label: 'Scout Buggy', layer: 'ground', baseSpeed: 1.55, weightTons: 6, layers: { shield: 15, ceramic: 10, reactive: 0, steel: 25, hydraulics: 20, morale: 40, coreHp: 45 }, shieldFreqHz: 2400, bounty: 28, color: '#f87171' },
  { id: 'armored_truck', label: 'Armored Truck', layer: 'ground', baseSpeed: 1.05, weightTons: 18, layers: { shield: 30, ceramic: 35, reactive: 25, steel: 65, hydraulics: 40, morale: 60, coreHp: 90 }, shieldFreqHz: 1800, bounty: 52, color: '#ef4444' },
  { id: 'heavy_tank', label: 'Siege Tank', layer: 'ground', baseSpeed: 0.68, weightTons: 42, layers: { shield: 75, ceramic: 80, reactive: 70, steel: 150, hydraulics: 70, morale: 90, coreHp: 210 }, shieldFreqHz: 3200, bounty: 115, color: '#b91c1c' },
  { id: 'sapper_mole', label: 'Subterranean Sapper', layer: 'subterranean', baseSpeed: 0.88, weightTons: 11, layers: { shield: 0, ceramic: 20, reactive: 10, steel: 50, hydraulics: 30, morale: 75, coreHp: 80 }, shieldFreqHz: 0, bounty: 70, color: '#d97706' },
  { id: 'recon_drone', label: 'Recon Drone', layer: 'air', altitudeBand: 'low', baseSpeed: 1.85, weightTons: 1.5, layers: { shield: 25, ceramic: 5, reactive: 0, steel: 15, hydraulics: 15, morale: 100, coreHp: 35 }, shieldFreqHz: 2900, bounty: 40, color: '#fb7185' },
  { id: 'bomber_glider', label: 'Chaff Bomber', layer: 'air', altitudeBand: 'high', baseSpeed: 1.15, weightTons: 9, layers: { shield: 60, ceramic: 30, reactive: 15, steel: 55, hydraulics: 35, morale: 80, coreHp: 115 }, shieldFreqHz: 4100, bounty: 95, color: '#e11d48' }
];

export const ALTITUDE_BANDS = [
  { id: 'low', label: 'Low (30m)', zOffset: 10, flakDial: 0.25 },
  { id: 'medium', label: 'Medium (120m)', zOffset: 24, flakDial: 0.55 },
  { id: 'high', label: 'High (320m)', zOffset: 38, flakDial: 0.85 }
];

// 7 Cross-Wave Enemy Adaptation Counter-Gears
export const ADAPTATION_GEAR = [
  { id: 'faraday_cage', label: 'Faraday Cages', counters: 'emp', resistPct: 0.55, color: '#60a5fa' },
  { id: 'ir_chaff', label: 'IR Chaff Dispensers', counters: 'laser', resistPct: 0.5, color: '#f97316' },
  { id: 'acid_sealant', label: 'Hydrophobic Sealant', counters: 'acid', resistPct: 0.55, color: '#a3e635' },
  { id: 'earplugs', label: 'Acoustic Earplugs', counters: 'sonic', resistPct: 0.6, color: '#c084fc' },
  { id: 'spiked_treads', label: 'Spiked Ice Treads', counters: 'ice', resistPct: 0.7, color: '#bae6fd' },
  { id: 'thermal_blanket', label: 'Thermal Blankets', counters: 'cryo', resistPct: 0.5, color: '#38bdf8' },
  { id: 'respirators', label: 'CBRN Respirators', counters: 'gas', resistPct: 0.65, color: '#84cc16' }
];

// 5 Neutral / Shared-Road Entities
export const NEUTRAL_ENTITIES = [
  { id: 'refugee_van', label: 'Civilian Refugee Van', fineOnHit: 600, reputationHit: 15, spawnsEnforcer: false, speed: 1.25, color: '#fef08a' },
  { id: 'merchant_convoy', label: 'Merchant Trade Convoy', fineOnHit: 450, reputationHit: 12, spawnsEnforcer: false, speed: 1.1, color: '#fdba74' },
  { id: 'epa_inspector', label: 'EPA Environmental Inspector', fineOnHit: 1200, reputationHit: 25, spawnsEnforcer: true, speed: 0.95, color: '#86efac' },
  { id: 'safety_auditor', label: 'OSHA Safety Auditor', fineOnHit: 950, reputationHit: 22, spawnsEnforcer: true, speed: 0.95, color: '#93c5fd' },
  { id: 'protester_group', label: 'Environmental Protesters', fineOnHit: 800, reputationHit: 30, spawnsEnforcer: true, speed: 0.7, color: '#f9a8d4' }
];

// 6 Staff Roles
export const STAFF_ROLES = [
  { id: 'operator', label: 'Turret Operator', wagePerWave: 65, baseCert: 1, duties: 'Manning weapons, ammo loading, radar targeting', mistakeRisk: 'Loads wrong ammo or misses when uncaffeinated' },
  { id: 'mechanic', label: 'Maintenance Mechanic', wagePerWave: 80, baseCert: 1, duties: 'Barrel wear repair, foundation patching, pipe seals', mistakeRisk: 'Forgets torque wrench, temporarily boosts wear' },
  { id: 'logistics_tech', label: 'Logistics Tech', wagePerWave: 70, baseCert: 1, duties: 'Conveyor balancing, drone dispatch, hopper checks', mistakeRisk: 'Routes wrong shell batch onto main belt' },
  { id: 'janitor', label: 'Janitor / Hazmat', wagePerWave: 50, baseCert: 1, duties: 'Sweeps brass casings, mops coolant, hauls corpses', mistakeRisk: 'Leaves wet floor sign without mopping' },
  { id: 'security', label: 'Security / Counter-Intel', wagePerWave: 95, baseCert: 2, duties: 'Scans for disguised enemy spies and sabotaged belts', mistakeRisk: 'False-positives an innocent intern' },
  { id: 'lawyer', label: 'Corporate Lawyer', wagePerWave: 140, baseCert: 2, duties: 'Delays lawsuits, reduces EPA fines, stamps permits faster', mistakeRisk: 'Bills overtime during peaceful pauses' }
];

// 5 Permit Types
export const PERMITS = [
  { id: 'zone_permit', label: 'Industrial Zone Permit', stampsCost: 3, processingSec: 22, feeCredits: 180, effect: 'Authorizes expanding construction into new map sectors' },
  { id: 'heavy_weapon', label: 'Heavy Weapon License', stampsCost: 5, processingSec: 34, feeCredits: 360, effect: 'Permits AP, Incendiary, Rail-Gantry, and Plasma installations' },
  { id: 'hazmat_waiver', label: 'Hazardous Waste Waiver', stampsCost: 4, processingSec: 30, feeCredits: 290, effect: 'Reduces EPA fines for acid, coolant spills, and smoke plumes' },
  { id: 'noise_variance', label: 'Noise Variance Permit', stampsCost: 3, processingSec: 26, feeCredits: 220, effect: 'Raises site noise cap from 88 dB to 104 dB' },
  { id: 'overtime_exempt', label: 'Overtime Exemption', stampsCost: 4, processingSec: 28, feeCredits: 260, effect: 'Allows extended staff shifts with reduced union agitation' }
];

// 7 Market Commodities
export const MARKET_COMMODITIES = [
  { id: 'scrapIron', label: 'Scrap Iron', basePrice: 8, volatility: 0.14, etaSec: 18 },
  { id: 'refinedCopper', label: 'Refined Copper', basePrice: 19, volatility: 0.18, etaSec: 22 },
  { id: 'enrichedUranium', label: 'Enriched Uranium', basePrice: 240, volatility: 0.25, etaSec: 45 },
  { id: 'coolantL', label: 'Industrial Coolant', basePrice: 4, volatility: 0.12, etaSec: 15 },
  { id: 'liquidNitrogenL', label: 'Liquid Nitrogen', basePrice: 11, volatility: 0.2, etaSec: 24 },
  { id: 'coffeeBeans', label: 'Espresso Beans', basePrice: 15, volatility: 0.22, etaSec: 14 },
  { id: 'steelPlate', label: 'Structural Steel', basePrice: 26, volatility: 0.15, etaSec: 26 }
];

// 24 Interconnected Tech Tree Nodes across 5 branches
export const TECH_TREE = [
  // Military (5)
  { id: 'mil_rifling', branch: 'Military', label: 'Precision Rifling', costCredits: 220, stamps: 2, patentRenewal: 25, prereqs: [], effect: '+12% kinetic range & accuracy', tradeoff: '+4 dB firing noise' },
  { id: 'mil_autoload', branch: 'Military', label: 'Spring Autoloaders', costCredits: 320, stamps: 3, patentRenewal: 35, prereqs: ['mil_rifling'], effect: '+20% fire rate', tradeoff: '+15% casing ejection pileup' },
  { id: 'mil_ballistics', branch: 'Military', label: 'Wind-Compensated FCS', costCredits: 420, stamps: 3, patentRenewal: 45, prereqs: ['mil_rifling'], effect: '-50% wind drift error', tradeoff: '+4 Mbps bandwidth per turret' },
  { id: 'mil_harmonics', branch: 'Military', label: 'Harmonic Shield Tuners', costCredits: 520, stamps: 4, patentRenewal: 55, prereqs: ['mil_ballistics'], effect: '+35% shield bleedthrough', tradeoff: '+6 kW draw per weapon' },
  { id: 'mil_rail_gov', branch: 'Military', label: 'Overclocked Rail Capacitor', costCredits: 780, stamps: 5, patentRenewal: 80, prereqs: ['mil_autoload', 'mil_harmonics'], effect: '+30% Coilgun/Plasma DPS', tradeoff: '+25% barrel heat & recoil stress' },

  // Logistics (5)
  { id: 'log_belts', branch: 'Logistics', label: 'High-Torque Belt Motors', costCredits: 190, stamps: 2, patentRenewal: 20, prereqs: [], effect: '+35% conveyor speed', tradeoff: '+12% power draw on belts' },
  { id: 'log_hoppers', branch: 'Logistics', label: 'Expanded Hoppers', costCredits: 260, stamps: 2, patentRenewal: 28, prereqs: ['log_belts'], effect: '+50% turret ammo storage', tradeoff: '+2t foundation load' },
  { id: 'log_drones', branch: 'Logistics', label: 'Carbon-Fiber Drone Props', costCredits: 380, stamps: 3, patentRenewal: 40, prereqs: ['log_belts'], effect: '+25% drone wind resistance', tradeoff: 'Higher mid-air collision damage' },
  { id: 'log_roomba', branch: 'Logistics', label: 'Magnetic Casing Sweepers', costCredits: 340, stamps: 3, patentRenewal: 35, prereqs: ['log_hoppers'], effect: '2x janitor brass sweep speed', tradeoff: 'Attracts small metal debris fines' },
  { id: 'log_maglev', branch: 'Logistics', label: 'Elevated Mag-Conveyors', costCredits: 640, stamps: 4, patentRenewal: 65, prereqs: ['log_drones', 'log_roomba'], effect: 'Zero belt friction + silent run', tradeoff: 'Vulnerable to sector brownouts' },

  // Grid / Nuclear (5)
  { id: 'grd_autorelay', branch: 'Grid/Nuclear', label: 'Auto-Reset Sector Relays', costCredits: 280, stamps: 2, patentRenewal: 30, prereqs: [], effect: 'Auto-resets breakers after 6s', tradeoff: '10% risk of arcing short' },
  { id: 'grd_copper', branch: 'Grid/Nuclear', label: 'Super-Grade Busbars', costCredits: 360, stamps: 3, patentRenewal: 38, prereqs: ['grd_autorelay'], effect: '-40% I^2R cable drop', tradeoff: '+15% copper build cost' },
  { id: 'grd_windbrake', branch: 'Grid/Nuclear', label: 'Aero Wind Brakes', costCredits: 330, stamps: 2, patentRenewal: 32, prereqs: ['grd_autorelay'], effect: 'Prevents blade shear in gusts', tradeoff: '-12% peak turbine output' },
  { id: 'grd_xenon', branch: 'Grid/Nuclear', label: 'Xenon Scrubbing Loops', costCredits: 580, stamps: 4, patentRenewal: 65, prereqs: ['grd_copper'], effect: '-50% reactor Xenon buildup', tradeoff: '+18% coolant consumption' },
  { id: 'grd_passive_scram', branch: 'Grid/Nuclear', label: 'Passive Gravity SCRAM', costCredits: 820, stamps: 5, patentRenewal: 90, prereqs: ['grd_xenon', 'grd_windbrake'], effect: 'Auto-drops rods at 880°C', tradeoff: 'Longer restart lockouts' },

  // HR / AI (5)
  { id: 'hr_espresso', branch: 'HR/AI', label: 'Dual-Boiler Espresso Bar', costCredits: 180, stamps: 1, patentRenewal: 20, prereqs: [], effect: '+35% staff caffeine recovery', tradeoff: '+5% jitter mistake chance' },
  { id: 'hr_ergo', branch: 'HR/AI', label: 'Ergonomic Control Chairs', costCredits: 250, stamps: 2, patentRenewal: 25, prereqs: ['hr_espresso'], effect: '-30% fatigue accumulation', tradeoff: '+4% wage expectations' },
  { id: 'hr_training', branch: 'HR/AI', label: 'Cross-Cert Seminars', costCredits: 340, stamps: 3, patentRenewal: 36, prereqs: ['hr_ergo'], effect: 'Operators repair light jams', tradeoff: 'Short downtime during training' },
  { id: 'hr_polygraph', branch: 'HR/AI', label: 'Gatehouse Badge Scanners', costCredits: 430, stamps: 3, patentRenewal: 42, prereqs: ['hr_training'], effect: '+45% enemy spy detection', tradeoff: '-8 morale from surveillance' },
  { id: 'hr_auto_ai', branch: 'HR/AI', label: 'Autonomous AI Operators', costCredits: 900, stamps: 6, patentRenewal: 110, prereqs: ['hr_training', 'hr_polygraph'], effect: 'Eliminates fatigue/caffeine errors', tradeoff: 'AI hallucination misfires + Automation Tax + Union strike risk' },

  // Legal (4)
  { id: 'leg_fasttrack', branch: 'Legal', label: 'Carbon-Copy Stamp Desk', costCredits: 210, stamps: 2, patentRenewal: 22, prereqs: [], effect: '-25% permit processing time', tradeoff: '+12% audit frequency' },
  { id: 'leg_lobby', branch: 'Legal', label: 'Municipal Noise Lobbyist', costCredits: 350, stamps: 3, patentRenewal: 40, prereqs: ['leg_fasttrack'], effect: '+10 dB legal noise ceiling', tradeoff: 'Reputation penalty on incidents' },
  { id: 'leg_shell_co', branch: 'Legal', label: 'Offshore Tariff Broker', costCredits: 460, stamps: 4, patentRenewal: 52, prereqs: ['leg_fasttrack'], effect: '-4% market import tariff', tradeoff: 'Raises SEC/EPA scrutiny' },
  { id: 'leg_arbitration', branch: 'Legal', label: 'Binding Arbitration Clause', costCredits: 620, stamps: 5, patentRenewal: 70, prereqs: ['leg_lobby', 'leg_shell_co'], effect: '-40% civilian lawsuit payouts', tradeoff: '-10 reputation cap' }
];

// 12 Live Heatmap Overlays
export const OVERLAYS = [
  { id: 'standard', key: '1', label: 'Standard View', short: 'STD', unit: '', desc: 'True 2.5D terrain, structures, shadows, and weather', stops: [] },
  { id: 'power', key: '2', label: 'Power Grid & Phase (A/B/C)', short: 'PWR', unit: 'V', desc: 'Phase A (red), B (amber), C (cyan) lines & voltage drop', stops: ['#ef4444', '#facc15', '#22d3ee'] },
  { id: 'thermal', key: '3', label: 'Thermal / Infrared', short: 'TMP', unit: '°C', desc: 'Surface heat, geothermal vents, and generator IR glow', stops: ['#1d4ed8', '#22d3ee', '#facc15', '#ef4444'] },
  { id: 'acoustic', key: '4', label: 'Acoustic Noise', short: 'dB', unit: 'dB', desc: 'Noise propagation vs 88 dB municipal compliance cap', stops: ['#1e3a5f', '#22c55e', '#facc15', '#ef4444'] },
  { id: 'moisture', key: '5', label: 'Moisture / Flood Runoff', short: 'H2O', unit: '%', desc: 'Soil saturation, rain runoff, ice sheets, and sump reach', stops: ['#78350f', '#0d9488', '#38bdf8', '#1d4ed8'] },
  { id: 'network', key: '6', label: 'Network Latency / Ping', short: 'NET', unit: 'ms', desc: 'Relay coverage, ping latency, and solar flare dropout', stops: ['#22c55e', '#facc15', '#f97316', '#991b1b'] },
  { id: 'pollution', key: '7', label: 'Pollution / Smoke / Gas', short: 'AQI', unit: '%', desc: 'Diesel exhaust plumes, toxic gas, acid mist, and smoke', stops: ['#334155', '#a3e635', '#eab308', '#dc2626'] },
  { id: 'load', key: '8', label: 'Foundation Load Stress', short: 'LOD', unit: '%', desc: 'Structural load ratio against tile/foundation rating', stops: ['#22c55e', '#facc15', '#f97316', '#ef4444'] },
  { id: 'los', key: '9', label: 'Line-of-Sight Shadows', short: 'LOS', unit: '%', desc: 'Visibility score factoring elevation, towers, and fog', stops: ['#0f172a', '#475569', '#94a3b8', '#f8fafc'] },
  { id: 'debris', key: '0', label: 'Shell Casing / Corpse Density', short: 'WST', unit: 'ct', desc: 'Accumulated brass casings, corpses, and blast rubble', stops: ['#1e293b', '#f59e0b', '#dc2626'] },
  { id: 'flow', key: '-', label: 'Pathfinding Flow Field', short: 'FLW', unit: 'cost', desc: 'Live Dijkstra distance gradient and movement arrows to HQ', stops: ['#22d3ee', '#3b82f6', '#7c3aed', '#450a0a'] },
  { id: 'adaptation', key: '=', label: 'Enemy Adaptation Profile', short: 'ADP', unit: '%', desc: 'Projected next-wave counter-gear & resistance share', stops: ['#10b981', '#facc15', '#f43f5e'] }
];

// Two Start Presets
export const PRESETS = {
  starter_site: {
    id: 'starter_site',
    label: 'Pre-Wired Starter Site',
    description: '1 working Extractor, Smelter, Ammo Press, Conveyor chain, Diesel Generator, Relay, Cured Foundation, 1 Operator, and 1 Basic Turret already online.',
    hqIntegrity: 1000,
    waveTimer: 45,
    resources: Object.fromEntries(RESOURCE_ORDER.map((id) => [id, RESOURCES[id].initialStarter])),
    // Starter industrial compound on dry, elevated central-east concrete pad
    structures: [
      { type: 'extractor', label: 'Extractor #1', x: 12, y: 12, z: 0, rotation: 0, powerPhase: 'A', sector: 'B4' },
      { type: 'conveyor', label: 'Belt #1 (Ore)', x: 13, y: 12, z: 0, rotation: 0, powerPhase: 'A', sector: 'B4' },
      { type: 'smelter', label: 'Smelter #1', x: 14, y: 12, z: 0, rotation: 0, powerPhase: 'B', sector: 'B4' },
      { type: 'conveyor', label: 'Belt #2 (Ingot)', x: 15, y: 12, z: 0, rotation: 0, powerPhase: 'B', sector: 'B4' },
      { type: 'ammo_press', label: 'Ammo Press #1', x: 16, y: 12, z: 0, rotation: 3, powerPhase: 'C', sector: 'C4' },
      { type: 'conveyor', label: 'Belt #3 (FMJ)', x: 16, y: 11, z: 0, rotation: 3, powerPhase: 'A', sector: 'C3' },
      { type: 'basic_turret', label: 'Turret #1 (FMJ)', x: 16, y: 10, z: 0, rotation: 2, powerPhase: 'C', sector: 'C3', foundationType: 'cured_concrete', hopperAmmo: 'fmj', hopperCount: 48 },
      { type: 'operator_desk', label: 'Operator Post #1', x: 17, y: 10, z: 0, rotation: 2, powerPhase: 'B', sector: 'C3' },
      { type: 'diesel_gen', label: 'Diesel Gen #1', x: 13, y: 14, z: 0, rotation: 0, powerPhase: 'A', sector: 'B4' },
      { type: 'power_line', label: 'Bus Line A', x: 14, y: 14, z: 0, rotation: 0, powerPhase: 'A', sector: 'B4' },
      { type: 'power_line', label: 'Bus Line B', x: 15, y: 14, z: 0, rotation: 0, powerPhase: 'B', sector: 'B4' },
      { type: 'power_line', label: 'Bus Line C', x: 15, y: 13, z: 0, rotation: 3, powerPhase: 'C', sector: 'B4' },
      { type: 'wireless_relay', label: 'Relay Mast #1', x: 18, y: 13, z: 0, rotation: 0, powerPhase: 'A', sector: 'C4' }
    ]
  },
  blank_lot: {
    id: 'blank_lot',
    label: 'Blank Lot',
    description: 'Cleared industrial lot with extra funds, materials, and Bureaucracy Stamps. Build from scratch.',
    hqIntegrity: 1000,
    waveTimer: 75,
    resources: Object.fromEntries(RESOURCE_ORDER.map((id) => [id, RESOURCES[id].initialBlank])),
    structures: []
  }
};
