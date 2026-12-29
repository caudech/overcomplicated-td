// src/config/guides.js — Pure static registry for the "Incident Memo & Field Manual" system.
// Zero side effects, zero DOM access, zero external dependencies.

export const INCIDENT_GUIDES = {
  // === Logistics & Waste (src/sim/logistics.js) ===
  casing_pileup: {
    id: 'casing_pileup',
    code: 'FORM LOG-12A',
    title: 'Brass Casing Pileup',
    severity: 'warn',
    mode: 'toast',
    what: 'Spent shell casings are stacking up on a firing tile and slowing turret traverse speed.',
    why: 'High-rate weapons eject brass every shot. Without janitorial sweeps, piles build friction and attract fines.',
    fix: 'Hire a Janitor/Hazmat in HR, build a Janitor Bot Bay, or sweep the selected tile manually from Logistics.',
    jumpTab: 'logistics',
    jumpOverlay: 'debris',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 0
  },
  coolant_leak: {
    id: 'coolant_leak',
    code: 'FORM LOG-18B',
    title: 'Coolant Puddle Leak',
    severity: 'warn',
    mode: 'toast',
    what: 'Industrial coolant pooled on the floor, creating a slippery conductive hazard.',
    why: 'Damaged pipes, thermal shock, or sabotage leak coolant onto tiles. Standing water/coolant arcs electricity.',
    fix: 'Deploy a Janitor, place a Drainage Sump Pump nearby, or sweep the leaked tile in the Logistics tab.',
    jumpTab: 'logistics',
    jumpOverlay: 'moisture',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 1
  },
  corpse_dropped: {
    id: 'corpse_dropped',
    code: 'FORM HAZ-09',
    title: 'Uncollected Scrap & Remains',
    severity: 'warn',
    mode: 'toast',
    what: 'Defeated ground units left a corpse/scrap pile with an active decay timer.',
    why: 'Unburned remains decompose in heat into toxic miasma clouds that lower crew morale and trigger EPA citations.',
    fix: 'Sweep tiles via Logistics/Janitors or build a Waste Incinerator to clear organic debris before it rots.',
    jumpTab: 'logistics',
    jumpOverlay: 'debris',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 0
  },
  ammo_mismatch_queued: {
    id: 'ammo_mismatch_queued',
    code: 'FORM LOG-24C',
    title: 'Mismatched Ammo Queued',
    severity: 'warn',
    mode: 'toast',
    what: 'A conveyor belt or drone tried to feed the wrong ammo type into a turret hopper.',
    why: 'Each barrel only accepts specific cartridges. Mismatched shells jam the feed or trigger explosive misfires.',
    fix: 'Match your Ammo Press recipe to the barrel in Logistics, or check the Ammo & Barrels table in the Field Manual.',
    jumpTab: 'logistics',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 3
  },
  drone_battery_depleted: {
    id: 'drone_battery_depleted',
    code: 'FORM AIR-07',
    title: 'Drone Battery Depleted',
    severity: 'warn',
    mode: 'toast',
    what: 'A Z+2 delivery drone ran out of battery charge mid-flight and stalled over the map.',
    why: 'Strong headwinds, long routes, and low grid battery reserves drain airborne drones faster than expected.',
    fix: 'Switch to Z+2 to inspect air corridors, add Drone Charge Pads closer to turrets, and boost battery reserve.',
    jumpTab: 'logistics',
    jumpOverlay: 'power',
    jumpZ: 2,
    focusEventTile: false,
    graceTier: 2
  },
  drone_collision: {
    id: 'drone_collision',
    code: 'FORM AIR-14R',
    title: 'Mid-Air Drone Collision',
    severity: 'crit',
    mode: 'modal',
    what: 'Two airborne supply drones collided in Z+2 airspace during high wind or congestion.',
    why: 'Gusts push drones off their nominal flight lines. Dense launches without spacing lead to destructive crashes.',
    fix: 'Stagger manual launches, build closer Drone Charge Pads, and watch wind speed during storms and blizzards.',
    jumpTab: 'logistics',
    jumpOverlay: 'network',
    jumpZ: 2,
    focusEventTile: false,
    graceTier: 2
  },

  // === Power & Nuclear (src/sim/power.js) ===
  breaker_tripped: {
    id: 'breaker_tripped',
    code: 'FORM PWR-301',
    title: 'Sector Breaker Tripped',
    severity: 'crit',
    mode: 'modal',
    what: 'A sector circuit breaker snapped open, cutting power to every building and turret in that sector.',
    why: 'Either total load exceeded sector rating OR 3-phase imbalance (ΦA/ΦB/ΦC) crossed the 20% limit (minimum 15 kW).',
    fix: 'Open Grid/Nuc, rebalance structures across ΦA/ΦB/ΦC so spread stays under 20%, then click RESET BREAKER (or enable AUTO).',
    jumpTab: 'grid',
    jumpOverlay: 'power',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 2
  },
  brownout: {
    id: 'brownout',
    code: 'FORM PWR-109',
    title: 'Grid Voltage Brownout',
    severity: 'warn',
    mode: 'toast',
    what: 'Sector voltage sagged below nominal operating levels because demand outpaced generation.',
    why: 'Heavy weapons, smelters, or solar drop-offs at night/in rain drain battery reserves and pull voltage down.',
    fix: 'Build more Diesel/Solar/Wind capacity, refuel dry generators, or shed load on non-critical sectors.',
    jumpTab: 'grid',
    jumpOverlay: 'power',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 2
  },
  bios_reboot: {
    id: 'bios_reboot',
    code: 'FORM PWR-204',
    title: 'Hard 10s BIOS Reboot',
    severity: 'crit',
    mode: 'modal',
    what: 'A powered structure suffered a deep brownout (< 0.78V) and locked into a 10-second BIOS reboot cycle.',
    why: 'Modern fire-control CPUs (Relay/8-bit/ASIC/AI) crash when line voltage falls below 78% without surge/UPS protection.',
    fix: 'Stabilize voltage above 0.78V in Grid/Nuc, or equip critical turrets with Capacitor Bank / Isolated UPS regulators.',
    jumpTab: 'grid',
    jumpOverlay: 'power',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 2
  },
  generator_no_fuel: {
    id: 'generator_no_fuel',
    code: 'FORM PWR-044',
    title: 'Diesel Generator Dry',
    severity: 'crit',
    mode: 'modal',
    what: 'A Diesel Generator burned through its fuel hopper and dropped to 0 kW output.',
    why: 'Starting at Tier 2, diesel generators continuously consume fuel while running and halt instantly when empty.',
    fix: 'Build Solar Arrays, Wind Turbines, or additional generators immediately to prevent cascading brownouts.',
    jumpTab: 'grid',
    jumpOverlay: 'power',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 2
  },
  blade_shear: {
    id: 'blade_shear',
    code: 'FORM PWR-412',
    title: 'Wind Turbine Blade Shear',
    severity: 'crit',
    mode: 'modal',
    what: 'A high-velocity wind gust (> 7.2 m/s) sheared the blades off a Wind Turbine.',
    why: 'Blizzards and gust fronts spin unprotected rotors past structural limits, knocking output to 0 kW.',
    fix: 'Have a Mechanic repair the sheared turbine, or unlock the "Aero Wind Brakes" tech node in Grid/Nuclear.',
    jumpTab: 'grid',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 2
  },
  reactor_overheat: {
    id: 'reactor_overheat',
    code: 'FORM NUC-950',
    title: 'Reactor Core Overheat',
    severity: 'crit',
    mode: 'modal',
    what: 'Core temperature breached 950°C — the 10-second meltdown countdown is now ticking.',
    why: 'Low control-rod insertion, depleted coolant reserves, or closed coolant valves let fission heat outrun core cooling.',
    fix: 'Hit EMERGENCY SCRAM in the top bar or Grid/Nuc immediately, raise Control Rods to 100%, and open Coolant Valve to 100%.',
    jumpTab: 'grid',
    jumpOverlay: 'thermal',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 5
  },
  reactor_scram: {
    id: 'reactor_scram',
    code: 'FORM NUC-500',
    title: 'Emergency SCRAM Engaged',
    severity: 'crit',
    mode: 'modal',
    what: 'Control rods slammed to 100% insertion and coolant valves opened wide, dropping reactor power to 0 kW.',
    why: 'SCRAM halts fission runaway before meltdown, but triggers Xenon poisoning and leaves the grid without nuclear output.',
    fix: 'Wait for core temperature to cool below safe bounds, verify coolant reserves, then rely on backup power while restarting.',
    jumpTab: 'grid',
    jumpOverlay: 'thermal',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 5
  },
  reactor_meltdown: {
    id: 'reactor_meltdown',
    code: 'FORM NUC-1200',
    title: 'Nuclear Meltdown Event',
    severity: 'crit',
    mode: 'modal',
    what: 'Core breached 1200°C or the 10s countdown expired — Z0 and Z-1 destroyed in a 3-tile blast radius.',
    why: 'Unchecked reactivity without coolant or timely SCRAM triggered catastrophic core failure.',
    fix: 'Inspect thermal damage, isolate broken sectors, and restore backup power from intact generators.',
    jumpTab: 'grid',
    jumpOverlay: 'thermal',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 5
  },

  // === Towers & Ballistics (src/sim/towers.js) ===
  tower_collapsed: {
    id: 'tower_collapsed',
    code: 'FORM ENG-404',
    title: 'Structural Tower Collapse',
    severity: 'crit',
    mode: 'modal',
    what: 'A turret collapsed under its own weight or recoil, turning into scrap debris.',
    why: 'Total modular weight exceeded the tile foundation maxLoadTons, or firing on uncured wet_concrete/timber shattered it.',
    fix: 'Always pour Cured Concrete (42t), Reinforced Steel (78t), or Titanium (135t) before mounting heavy barrels and chassis.',
    jumpTab: 'assembly',
    jumpOverlay: 'load',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 1
  },
  wrong_ammo_misfire: {
    id: 'wrong_ammo_misfire',
    code: 'FORM BAL-88X',
    title: 'Wrong-Ammo Misfire Explosion',
    severity: 'crit',
    mode: 'modal',
    what: 'An incompatible shell detonated inside the breach, jamming the tower and shredding 24% durability.',
    why: 'The shell delivered via belt, drone, or human/AI error is not listed in that barrel\'s compatible ammo spec.',
    fix: 'Check Ammo & Barrels in the Field Manual, switch the Ammo Press recipe, then click REPAIR / UNJAM in Parts.',
    jumpTab: 'assembly',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 3
  },
  barrel_jam: {
    id: 'barrel_jam',
    code: 'FORM BAL-12J',
    title: 'Weapon Barrel Jam',
    severity: 'warn',
    mode: 'toast',
    what: 'A turret jammed mid-engagement and ceased firing until cleared.',
    why: 'Ammo mismatch, fouling, or high-wear cycles can lock the firing mechanism.',
    fix: 'Select the jammed tower and click REPAIR / UNJAM in Parts, or keep a Maintenance Mechanic on staff.',
    jumpTab: 'assembly',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 3
  },
  barrel_melted: {
    id: 'barrel_melted',
    code: 'FORM BAL-240M',
    title: 'Barrel Melted & Seized',
    severity: 'crit',
    mode: 'modal',
    what: 'Barrel temperature reached 240°C and fused shut, taking the turret offline.',
    why: 'Sustained high-heat firing (incendiary, plasma, antimatter) outpaced the installed cooling module.',
    fix: 'Repair/replace the barrel in Parts, upgrade Cooling (Water Jacket / Glycol / LN2), and avoid overloading hot barrels.',
    jumpTab: 'assembly',
    jumpOverlay: 'thermal',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 1
  },
  tower_worn_out: {
    id: 'tower_worn_out',
    code: 'FORM ENG-00D',
    title: 'Tower Wear Failure (0%)',
    severity: 'crit',
    mode: 'modal',
    what: 'A turret reached 0% durability and locked out from firing.',
    why: 'Every shot applies barrel wearPerShot. High-ROF rotary and plasma barrels burn durability quickly without maintenance.',
    fix: 'Click REPAIR / UNJAM in the Parts tab or hire a Maintenance Mechanic for automatic field repairs.',
    jumpTab: 'assembly',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 1
  },

  // === Enemies & Roads (src/sim/enemies.js) ===
  sapper_awakened: {
    id: 'sapper_awakened',
    code: 'FORM INT-Z1S',
    title: 'Subterranean Sapper Awakened',
    severity: 'warn',
    mode: 'modal',
    what: 'Loud surface noise awoke a burrowing Sapper Mole travelling on layer Z-1.',
    why: 'Heavy artillery, gatling fire, and diesel generators propagate high dB vibrations straight into the subsoil.',
    fix: 'Switch to Z-1 and the Acoustic overlay to track underground contacts; place quieter weapons or Ground Sonar optics.',
    jumpTab: 'intel',
    jumpOverlay: 'acoustic',
    jumpZ: -1,
    focusEventTile: false,
    graceTier: 5
  },
  wave_adaptation: {
    id: 'wave_adaptation',
    code: 'FORM INT-ADP',
    title: 'Enemy Counter-Adaptation',
    severity: 'warn',
    mode: 'modal',
    what: 'Enemies analyzed your recent damage types and equipped matching counter-gear for the next wave.',
    why: 'Relying heavily on one damage type (e.g. EMP, laser, acid, sonic, cryo) triggers Faraday cages, chaff, sealant, or earplugs.',
    fix: 'Check Intel / Adaptation overlay and diversify your tower damage types across kinetic, energy, thermal, and chemical lines.',
    jumpTab: 'intel',
    jumpOverlay: 'adaptation',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 3
  },
  neutral_entered: {
    id: 'neutral_entered',
    code: 'FORM LEG-05N',
    title: 'Neutral Traffic on Road',
    severity: 'info',
    mode: 'toast',
    what: 'A civilian, merchant, inspector, or protester group entered the shared defense road.',
    why: 'Public roads run through the compound. Splash fire, gas clouds, and stray shells damage neutrals on shared lanes.',
    fix: 'Hold fire during close passes or avoid carpeting shared road corridors with indiscriminate area hazards.',
    jumpTab: 'legal',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 4
  },
  neutral_hit_incident: {
    id: 'neutral_hit_incident',
    code: 'FORM LEG-911',
    title: 'Friendly Fire Legal Incident',
    severity: 'crit',
    mode: 'modal',
    what: 'Defense weapons struck a neutral entity, triggering heavy fines, reputation loss, and a lawsuit.',
    why: 'Shared roads expose civilian convoys and EPA/OSHA auditors to stray fire, blasts, and corrosive plumes.',
    fix: 'Check Legal to manage lawsuits and reputation. Striking auditors/protesters can dispatch armed Legal Enforcers.',
    jumpTab: 'legal',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 4
  },

  // === Staff, Unions & Spies (src/sim/staff.js) ===
  coffee_spill: {
    id: 'coffee_spill',
    code: 'FORM HR-404C',
    title: 'Espresso Spill on Console',
    severity: 'warn',
    mode: 'modal',
    what: 'An operator spilled a triple-shot latte onto targeting optics (-14% accuracy for 25s).',
    why: 'Exhausted or under-caffeinated staff make console mistakes during high-stress waves.',
    fix: 'Keep the Espresso Tank stocked in HR/Union, manage fatigue levels, and avoid letting caffeine dip below 25%.',
    jumpTab: 'hr',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 4
  },
  wrong_ammo_loaded: {
    id: 'wrong_ammo_loaded',
    code: 'FORM HR-212E',
    title: 'Human Error: Wrong Ammo Loaded',
    severity: 'crit',
    mode: 'modal',
    what: 'A fatigued or caffeine-starved operator jammed an incompatible shell into a turret breech.',
    why: 'When caffeine < 25% or fatigue > 78%, operators gain a high human-error chance for misloads and spills.',
    fix: 'Refill the Espresso Tank in HR immediately and clear the turret jam before its next firing cycle.',
    jumpTab: 'hr',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 4
  },
  payroll_missed: {
    id: 'payroll_missed',
    code: 'FORM HR-00P',
    title: 'Payroll Shortfall!',
    severity: 'crit',
    mode: 'modal',
    what: 'Insufficient credits to cover wave payroll — union tension just surged sharply.',
    why: 'Each employee collects wagePerWave at wave turnover. Missed checks radicalize staff toward strikes.',
    fix: 'Sell surplus commodities in Market, take a short-term bank loan, or trim idle headcount in HR/Union.',
    jumpTab: 'hr',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 4
  },
  union_formed: {
    id: 'union_formed',
    code: 'FORM HR-404U',
    title: 'Local #404 Union Formed',
    severity: 'warn',
    mode: 'modal',
    what: 'Defense staff organized into Local #404 after rising morale stress and workplace grievances.',
    why: 'Sustained low morale (< 42%), missed payroll, or harsh shift loads drive union tension up.',
    fix: 'Keep espresso stocked, pay wages on time, and monitor union tension in HR/Union before a strike halts turrets.',
    jumpTab: 'hr',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 4
  },
  union_strike_started: {
    id: 'union_strike_started',
    code: 'FORM HR-STRK',
    title: 'Active Union Strike!',
    severity: 'crit',
    mode: 'modal',
    what: 'Striking staff walked off the job and shut down assigned turrets until demands are settled.',
    why: 'Unchecked union tension, payroll failures, or low morale pushed Local #404 past the walkout threshold.',
    fix: 'Open HR/Union and click SETTLE ALL DEMANDS (or resolve individual demands) to bring turrets back online.',
    jumpTab: 'hr',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 4
  },
  spy_infiltrated: {
    id: 'spy_infiltrated',
    code: 'FORM SEC-007',
    title: 'Unverified Contractor Detected',
    severity: 'warn',
    mode: 'modal',
    what: 'A suspicious contractor clocked in without full badge verification and may be an enemy spy.',
    why: 'Starting at Tier 5, disguised spies infiltrate the roster and periodically sabotage belts, power, coolant, or coffee.',
    fix: 'Open Intel and click RUN COUNTER-INTEL SCAN (or hire Security/Counter-Intel staff) to expose and eject the spy.',
    jumpTab: 'intel',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 5
  },
  spy_sabotage: {
    id: 'spy_sabotage',
    code: 'FORM SEC-99S',
    title: 'Active Spy Sabotage!',
    severity: 'crit',
    mode: 'modal',
    what: 'An infiltrator sabotaged site equipment (reversed belts, shunted power, drained coolant, or spiked espresso).',
    why: 'An unmasked enemy spy in your HR roster executes timed sabotage actions every ~18 seconds.',
    fix: 'Run a Counter-Intel Scan immediately in Intel and hire Security staff to prevent repeat infiltrations.',
    jumpTab: 'intel',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 5
  },
  ai_hallucination: {
    id: 'ai_hallucination',
    code: 'FORM AI-HAL9',
    title: 'Autonomous AI Hallucination',
    severity: 'crit',
    mode: 'modal',
    what: 'The Autonomous AI core hallucinated a firing solution and fed incompatible ammo into a turret.',
    why: 'Unlocking "Autonomous AI Operators" removes human fatigue/caffeine errors, but introduces periodic AI misfires.',
    fix: 'Check the affected turret in Parts, clear any jam, and maintain a Mechanic to recover quickly from hallucinations.',
    jumpTab: 'assembly',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 6
  },

  // === Bureaucracy & Finance (src/sim/bureaucracy.js) ===
  noise_fine: {
    id: 'noise_fine',
    code: 'FORM EPA-88DB',
    title: 'EPA Noise Cap Citation',
    severity: 'warn',
    mode: 'toast',
    what: 'Peak site noise exceeded the municipal dB ceiling and triggered an automated EPA fine.',
    why: 'Heavy artillery, gatling barrels, sonic horns, and diesel generators push local acoustic readings past 88 dB.',
    fix: 'Inspect Acoustic overlay, submit the Noise Variance Permit (raises cap to 104 dB) in Legal, or unlock Noise Lobbyist.',
    jumpTab: 'legal',
    jumpOverlay: 'acoustic',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 4
  },
  inspection_failed: {
    id: 'inspection_failed',
    code: 'FORM EPA-FAIL',
    title: 'EPA/OSHA Inspection Failed',
    severity: 'crit',
    mode: 'modal',
    what: 'Site failed a compliance audit — fine assessed and a Court Injunction may pause operations.',
    why: 'Violations include excess noise, uncollected waste, acid/coolant leaks, missing permits, or low reputation.',
    fix: 'Open Legal to settle any active injunction, stamp pending permits, and clean up debris/pollution before the next audit.',
    jumpTab: 'legal',
    jumpOverlay: 'pollution',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 4
  },
  legal_enforcer_spawned: {
    id: 'legal_enforcer_spawned',
    code: 'FORM LEG-ENF',
    title: 'Legal Enforcer Dispatched',
    severity: 'crit',
    mode: 'modal',
    what: 'An armored Legal Enforcer unit entered the battlefield to enforce regulatory penalties.',
    why: 'Hitting EPA/OSHA auditors or protesters triggers escalated armored enforcement against your perimeter.',
    fix: 'Prepare armored-piercing defenses (check shield frequency in Overrides) and avoid harming neutral personnel.',
    jumpTab: 'overrides',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 6
  },
  loan_interest: {
    id: 'loan_interest',
    code: 'FORM FIN-APR',
    title: 'Loan Interest Compounded',
    severity: 'warn',
    mode: 'toast',
    what: 'Your active bank loan compounded wave interest onto the remaining balance.',
    why: 'Emergency loans charge compounding percentage interest every wave until fully repaid.',
    fix: 'Open Market to monitor balances and repay principal early before debt snowballs into bankruptcy.',
    jumpTab: 'market',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 5
  },
  automation_tax: {
    id: 'automation_tax',
    code: 'FORM FIN-BOT',
    title: 'Automation Tax Levied',
    severity: 'warn',
    mode: 'toast',
    what: 'A $160 municipal Automation Tax was deducted for running Autonomous AI Operators.',
    why: 'Replacing human crews with AI triggers recurring wave surcharges alongside hallucination risk.',
    fix: 'Factor the recurring $160/wave charge into your Market/economy budget or keep reserves comfortably positive.',
    jumpTab: 'market',
    jumpOverlay: 'standard',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 6
  },

  // === Chemistry (src/sim/chemistry.js) ===
  chem_water_electricity: {
    id: 'chem_water_electricity',
    code: 'FORM CHM-01',
    title: 'Chain Shock Arc',
    severity: 'warn',
    mode: 'toast',
    what: 'Electricity arced across connected wet/coolant tiles, hitting enemies and shorting ungrounded gear.',
    why: 'Water and coolant puddles conduct EMP/electrical impulses across up to 4 adjacent tiles.',
    fix: 'Keep coolant leaks swept and place Drainage Sump Pumps near powered turrets and substations.',
    jumpTab: 'logistics',
    jumpOverlay: 'moisture',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 3
  },
  chem_oil_fire: {
    id: 'chem_oil_fire',
    code: 'FORM CHM-02',
    title: 'Infernal Oil Blaze',
    severity: 'warn',
    mode: 'toast',
    what: 'Oil ignited into an intense fire throwing thick black smoke into Z+2 airspace.',
    why: 'Burning oil blinds optical sensors, scatters laser beams, and drives upward thermal drafts.',
    fix: 'Use Thermal IR / Acoustic / Radar optics that penetrate smoke, and avoid firing incendiaries over fuel spills.',
    jumpTab: 'intel',
    jumpOverlay: 'pollution',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 3
  },
  chem_acid_steel: {
    id: 'chem_acid_steel',
    code: 'FORM CHM-03',
    title: 'Corrosion Gas Plume',
    severity: 'warn',
    mode: 'toast',
    what: 'Acid reacted with steel armor or structures, releasing a corrosive vapor plume.',
    why: 'Great against heavy steel tanks, but neighboring belts, barrels, and structures also corrode inside the cloud.',
    fix: 'Monitor Pollution overlay and keep fragile conveyor hubs away from heavy acid kill-zones.',
    jumpTab: 'intel',
    jumpOverlay: 'pollution',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 3
  },
  chem_cryo_fire: {
    id: 'chem_cryo_fire',
    code: 'FORM CHM-04',
    title: 'Thermal Shock Shatter',
    severity: 'warn',
    mode: 'toast',
    what: 'Cryo met Fire, shattering nearby targets with ceramic shrapnel burst damage.',
    why: 'Rapid freeze-to-burn cycles fracture brittle materials and splash adjacent tiles with kinetic fragments.',
    fix: 'Great combo for stopping armor—just keep delicate neutral lanes clear of the blast radius.',
    jumpTab: 'intel',
    jumpOverlay: 'thermal',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 3
  },
  chem_ice_heavy: {
    id: 'chem_ice_heavy',
    code: 'FORM CHM-05',
    title: 'Traction Loss Skid',
    severity: 'info',
    mode: 'toast',
    what: 'A heavy enemy skidded off-path across ice and risked ramming adjacent structures.',
    why: 'Ice cuts surface traction drastically. Heavy units slide laterally unless countered with Spiked Ice Treads.',
    fix: 'Leave buffer space or barricades beside frozen roads so skidding tanks do not slam into vital belts.',
    jumpTab: 'intel',
    jumpOverlay: 'flow',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 3
  },
  chem_smoke_laser: {
    id: 'chem_smoke_laser',
    code: 'FORM CHM-06',
    title: 'Laser Beam Scattering',
    severity: 'warn',
    mode: 'toast',
    what: 'Smoke or steam scattered a laser beam, reducing DPS while drawing extra wasted power.',
    why: 'Dense particulates attenuate optical wavelengths by up to 65% and spike diode current draw.',
    fix: 'Swap laser turrets out of smoky lanes or pair them with kinetic/sonic/acoustic weapons.',
    jumpTab: 'assembly',
    jumpOverlay: 'pollution',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 3
  },
  chem_gas_spark: {
    id: 'chem_gas_spark',
    code: 'FORM CHM-07',
    title: 'Fuel-Air Detonation!',
    severity: 'crit',
    mode: 'modal',
    what: 'Flammable gas met a spark and exploded — carving a permanent crater and blast rubble.',
    why: 'Combustible vapor ignites violently from fire or electrical sparks, permanently altering tile terrain and pathing.',
    fix: 'Inspect the Flow overlay to confirm rerouted enemies and avoid mixing sparks/incendiaries with gas plumes.',
    jumpTab: 'intel',
    jumpOverlay: 'flow',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 3
  },
  chem_rain_acid: {
    id: 'chem_rain_acid',
    code: 'FORM CHM-08',
    title: 'Acid Runoff Seepage',
    severity: 'warn',
    mode: 'toast',
    what: 'Rain washed surface acid downhill and seeped contamination into Z-1 groundwater.',
    why: 'Wet weather mobilizes soluble pollutants along elevation gradients and down into subterranean layers.',
    fix: 'Inspect Z-1 and Moisture overlay; place Sump Pumps down-slope and keep a Hazmat Waiver active.',
    jumpTab: 'legal',
    jumpOverlay: 'moisture',
    jumpZ: -1,
    focusEventTile: true,
    graceTier: 3
  },
  chem_sonic_cracked: {
    id: 'chem_sonic_cracked',
    code: 'FORM CHM-09',
    title: 'Sonic Structural Collapse',
    severity: 'crit',
    mode: 'modal',
    what: 'Resonant sonic waves shattered a weakened foundation or Z+1 elevated bridge span.',
    why: 'High-amplitude sonic pulses fracture timber, wet concrete, and cracked concrete (high sonicFragility).',
    fix: 'Use Shock-Mounted or Titanium foundations near Sonic Horns and inspect Z+1 Load overlay regularly.',
    jumpTab: 'assembly',
    jumpOverlay: 'load',
    jumpZ: 1,
    focusEventTile: true,
    graceTier: 3
  },
  chem_corpse_heat: {
    id: 'chem_corpse_heat',
    code: 'FORM CHM-10',
    title: 'Miasma Outbreak',
    severity: 'warn',
    mode: 'toast',
    what: 'Decaying corpses erupted into a toxic miasma cloud in high heat, cutting crew morale.',
    why: 'Uncollected remains decompose rapidly during warm conditions and release morale-draining biohazards.',
    fix: 'Sweep tiles via Janitors or burn waste with Incinerators to stop morale penalties and EPA scrutiny.',
    jumpTab: 'logistics',
    jumpOverlay: 'pollution',
    jumpZ: 0,
    focusEventTile: true,
    graceTier: 3
  },

  // === Weather Advisories (detected via state.world.weather.type) ===
  weather_solar_flare: {
    id: 'weather_solar_flare',
    code: 'FORM MET-FLR',
    title: 'Solar Flare Interference',
    severity: 'crit',
    mode: 'modal',
    what: 'Geomagnetic interference hit wireless relays, spiking network latency and packet loss across the site.',
    why: 'Solar Flares severely degrade wireless links (+72% wireless penalty) while temporarily boosting solar output.',
    fix: 'Switch to the Network overlay to spot lagging turrets and lay wired Data Fiber Cables for flare-proof links.',
    jumpTab: 'grid',
    jumpOverlay: 'network',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 6
  },
  weather_acid_rain: {
    id: 'weather_acid_rain',
    code: 'FORM MET-ACD',
    title: 'Acid Rain Storm Front',
    severity: 'warn',
    mode: 'modal',
    what: 'Corrosive rainfall is coating exposed tiles, lowering visibility, and seeping into Z-1 groundwater.',
    why: 'Acid Rain increases surface acid rate across the map and reacts violently with steel structures and runoff.',
    fix: 'Check Moisture & Pollution overlays, verify your Hazmat Waiver in Legal, and watch subterranean Z-1 contamination.',
    jumpTab: 'legal',
    jumpOverlay: 'pollution',
    jumpZ: 0,
    focusEventTile: false,
    graceTier: 6
  },
  weather_blizzard: {
    id: 'weather_blizzard',
    code: 'FORM MET-BLZ',
    title: 'Severe Blizzard Conditions',
    severity: 'warn',
    mode: 'toast',
    what: 'Freezing gale winds (-12°C, 2.1x wind) are dropping solar output, icing roads, and threatening turbine blades.',
    why: 'Blizzards freeze wet tiles into slick ice sheets and push Wind Turbines toward the 7.2 m/s blade-shear threshold.',
    fix: 'Watch Z+2 wind speed, unlock Aero Wind Brakes if using turbines, and brace for reduced optical accuracy.',
    jumpTab: 'grid',
    jumpOverlay: 'thermal',
    jumpZ: 2,
    focusEventTile: false,
    graceTier: 2
  }
};

export const TIER_BRIEFING_BULLETS = {
  0: {
    bullets: [
      'Conveyor belts move ore -> smelter -> ammo press -> Turret #1 automatically.',
      'Spent brass casings accumulate on firing tiles and gradually slow turret traverse.',
      'Use Flow and Debris overlays to watch enemy routing and brass density.'
    ],
    jumps: [
      { label: 'BUILD', tab: 'build', overlay: 'standard', z: 0 },
      { label: 'DEBRIS', tab: 'logistics', overlay: 'debris', z: 0 }
    ]
  },
  1: {
    bullets: [
      'Wet concrete takes 45s to cure — heavy turrets mounted early can collapse it.',
      'Barrels overheat (240°C melt) and wear down with every shot fired.',
      'Z-1 Subterranean mains and coolant pipes are now live; assign a free Janitor/Mechanic.'
    ],
    jumps: [
      { label: 'HR / THERMAL', tab: 'hr', overlay: 'thermal', z: 0 },
      { label: 'Z-1 LOAD', tab: 'intel', overlay: 'load', z: -1 }
    ]
  },
  2: {
    bullets: [
      '3-phase imbalance > 20% (over 15 kW) trips sector breakers; balance ΦA/ΦB/ΦC!',
      'Voltage sagging below 0.78V triggers hard 10s BIOS reboots on modern CPUs.',
      'Wind gusts > 7.2 m/s shear unprotected turbine blades; weather & Z+2 drones are active.'
    ],
    jumps: [
      { label: 'GRID/NUC', tab: 'grid', overlay: 'power', z: 0 },
      { label: 'Z+2 AIR', tab: 'logistics', overlay: 'network', z: 2 }
    ]
  },
  3: {
    bullets: [
      'Mismatched ammo in a barrel jams or explodes — match press recipes to barrels.',
      'Tune Shield Harmonic Hz within ±300 Hz of shielded enemies (or hit them with EMP).',
      'All 10 chemical reactions, Z+1 bridges, X-Ray view, and wave adaptation are now live.'
    ],
    jumps: [
      { label: 'PARTS', tab: 'assembly', overlay: 'los', z: 0 },
      { label: 'SHIELD HZ', tab: 'overrides', overlay: 'adaptation', z: 0 }
    ]
  },
  4: {
    bullets: [
      'Exhausted staff (caffeine < 25% or fatigue > 78%) spill coffee and load wrong ammo.',
      'Unpaid payroll or low morale drives Local #404 union strikes shutting down turrets.',
      'Site noise > 88 dB and hitting neutral road traffic trigger EPA fines & lawsuits.'
    ],
    jumps: [
      { label: 'LEGAL/EPA', tab: 'legal', overlay: 'acoustic', z: 0 },
      { label: 'HR/UNION', tab: 'hr', overlay: 'standard', z: 0 }
    ]
  },
  5: {
    bullets: [
      'Nuclear reactor overheats at 950°C (10s countdown) and melts down at 1200°C.',
      'Disguised spies sabotage belts, breakers, coolant, and espresso — scan in Intel!',
      'Loud noise awakens Z-1 Sappers; Markets & compounding bank loans are now open.'
    ],
    jumps: [
      { label: 'REACTOR', tab: 'grid', overlay: 'thermal', z: 0 },
      { label: 'MARKET', tab: 'market', overlay: 'standard', z: 0 }
    ]
  },
  6: {
    bullets: [
      'Solar Flares disrupt wireless relays (+72% penalty) — lay Data Fiber for immunity.',
      'Acid Rain contaminates Z0 and seeps into Z-1 groundwater.',
      'Full 24-node Tech Tree adds recurring patent renewal fees and real trade-offs.'
    ],
    jumps: [
      { label: 'TECH TREE', tab: 'tech', overlay: 'network', z: 0 },
      { label: 'POLLUTION', tab: 'intel', overlay: 'pollution', z: 0 }
    ]
  }
};

export const TAB_MANUAL_INTRO = {
  build: 'Lay foundations, infrastructure, belts, pipes, cables, and planning-mode blueprints across Z-layers.',
  assembly: 'Configure 6-part modular towers (Chassis, Barrel, Optics, Cooling, CPU, Regulator) and clear jams/melts.',
  logistics: 'Manage Ammo Press recipes (12 cartridges), Z+2 delivery drones, and waste/coolant/corpse cleanup.',
  grid: 'Balance 3-phase power (ΦA/ΦB/ΦC), reset tripped breakers, monitor batteries/bandwidth, and control the reactor.',
  hr: 'Staff 6 operational roles, keep espresso stocked, manage fatigue/caffeine errors, and negotiate union strikes.',
  legal: 'Stamp 5 permits, stay under the 88 dB noise cap, pass EPA/OSHA audits, and settle court injunctions.',
  market: 'Trade 7 fluctuating commodities with transit ETAs and take/repay compounding bank loans.',
  tech: 'Unlock 24 interconnected nodes across 5 branches — every upgrade carries a real drawback and patent fee.',
  intel: 'Inspect tile telemetry, enemy adaptation counter-gears, chemical reactions, and run Counter-Intel spy scans.',
  overrides: 'Manual submarine bridge: tune Shield Harmonic Hz (±300 Hz), AA altitude band, radar, artillery, and SCRAM.'
};
