// src/sim/staff.js — 6 human staff roles, fatigue/caffeine/morale, human error, union strikes, and espionage sabotage.
import { AMMO_TYPES, GRID_SIZE, STAFF_ROLES } from '../config/data.js';
import { getSectorLabel, getTile, tileIndex } from './world.js';
import {
  adjustResource,
  cleanTileWaste,
  emitEvent,
  rotateStructure,
  spendResources
} from './logistics.js';
import { cleanSolarArray, triggerPowerSpike } from './power.js';
import { repairTower } from './towers.js';
import { isInGrace, isUnlocked } from './unlocks.js';

const ROLE_BY_ID = Object.fromEntries(STAFF_ROLES.map((r) => [r.id, r]));
const STAFF_NAMES = [
  'Chen', 'Patel', 'Kowalski', 'Vance', 'Sato', 'Okafor',
  'Delgado', 'Bhatt', 'Novak', 'Mercer', 'Reyes', 'Lindholm',
  'Gomez', 'Cho', 'Haddad', 'Kerr', 'Mendez', 'Solis'
];

const INCOMPATIBLE_WRONG_AMMO = ['antimatter', 'sonic', 'emp'];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function nextStaffRng(state) {
  let a = (state.meta.rngState || 1337) >>> 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  state.meta.rngState = a >>> 0;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function ensureEmployeeFields(emp, state) {
  if (typeof emp.fatigue !== 'number') emp.fatigue = 15;
  if (typeof emp.hunger !== 'number') emp.hunger = 15;
  if (typeof emp.morale !== 'number') emp.morale = 82;
  if (typeof emp.caffeine !== 'number') emp.caffeine = 78;
  if (typeof emp.certTier !== 'number') emp.certTier = ROLE_BY_ID[emp.role]?.baseCert || 1;
  if (typeof emp.wage !== 'number') emp.wage = ROLE_BY_ID[emp.role]?.wagePerWave || 65;
  if (typeof emp.stress !== 'number') emp.stress = 12;
  if (typeof emp.onStrike !== 'boolean') emp.onStrike = false;
  if (typeof emp.unionMember !== 'boolean') emp.unionMember = false;
  if (typeof emp.isSpy !== 'boolean') emp.isSpy = false;
  if (!('spyDisguise' in emp)) emp.spyDisguise = null;
  if (typeof emp.x !== 'number') emp.x = state.hq?.x ?? 20;
  if (typeof emp.y !== 'number') emp.y = state.hq?.y ?? 18;
  if (typeof emp.actionTimer !== 'number') emp.actionTimer = 4;
  if (typeof emp.sabotageTimer !== 'number') emp.sabotageTimer = 14;
  if (typeof emp.mistakesMade !== 'number') emp.mistakesMade = 0;
  if (typeof emp.tasksCompleted !== 'number') emp.tasksCompleted = 0;
  if (typeof emp.coffeeSpillTimer !== 'number') emp.coffeeSpillTimer = 0;
  if (typeof emp.mistakeCooldown !== 'number') emp.mistakeCooldown = 8;
}

function getAssignedStructure(state, emp) {
  if (!emp.assignedStructureId) return null;
  return state.structures.find((s) => s.id === emp.assignedStructureId) || null;
}

function getAssignedTower(state, emp) {
  if (!emp.assignedStructureId) return null;
  let tw = state.towers.find((t) => t.structureId === emp.assignedStructureId) || null;
  if (tw) return tw;
  const desk = getAssignedStructure(state, emp);
  if (desk && desk.type === 'operator_desk') {
    tw = state.towers.find((t) => {
      const st = state.structures.find((s) => s.id === t.structureId);
      return st && st.operatorId === emp.id;
    }) || state.towers[0] || null;
  }
  return tw;
}

export function initStaff(state) {
  if (!state.staff || typeof state.staff !== 'object') {
    state.staff = {};
  }
  if (!Array.isArray(state.staff.roster)) state.staff.roster = [];
  if (typeof state.staff.unionized !== 'boolean') state.staff.unionized = false;
  if (typeof state.staff.unionTension !== 'number') state.staff.unionTension = 10;
  if (typeof state.staff.strikeActive !== 'boolean') state.staff.strikeActive = false;
  if (!Array.isArray(state.staff.unionDemands)) state.staff.unionDemands = [];
  if (typeof state.staff.shiftLengthMult !== 'number') state.staff.shiftLengthMult = 1.0;
  if (typeof state.staff.espressoLevel !== 'number') state.staff.espressoLevel = 100;
  if (typeof state.staff.espressoBudget !== 'number') state.staff.espressoBudget = 40;
  if (typeof state.staff.coffeeBeans !== 'number') state.staff.coffeeBeans = 20;
  if (typeof state.staff.spiesCaught !== 'number') state.staff.spiesCaught = 0;
  if (typeof state.staff.spySpawnTimer !== 'number') state.staff.spySpawnTimer = 55;
  if (typeof state.staff.lastWageWave !== 'number') state.staff.lastWageWave = state.meta.wave || 1;
  if (typeof state.staff.aiHallucinationTimer !== 'number') state.staff.aiHallucinationTimer = 24;

  for (const emp of state.staff.roster) {
    ensureEmployeeFields(emp, state);
  }

  // Hook the Pre-Wired Starter Site's Op. Chen directly onto Turret #1 on initial boot
  if (state.meta.presetId === 'starter_site' && state.meta.tick === 0 && state.staff.roster.length > 0) {
    const chen = state.staff.roster[0];
    const turret = state.structures.find((s) => s.type === 'basic_turret');
    if (turret && chen.role === 'operator') {
      chen.assignedStructureId = turret.id;
      chen.x = turret.x;
      chen.y = turret.y;
      turret.operatorId = chen.id;
    }
  }
}

export function hireStaff(state, roleId, opts = {}) {
  initStaff(state);
  if (!opts.free) {
    if ((roleId === 'janitor' || roleId === 'mechanic') && !isUnlocked(state, 'janitorsMechanics')) {
      return { ok: false, reason: 'Janitors/Mechanics unlock at Tier 1 (Wave 2)' };
    }
    if (roleId !== 'janitor' && roleId !== 'mechanic' && !isUnlocked(state, 'fullStaff')) {
      return { ok: false, reason: 'Full staff roster unlocks at Tier 4 (Wave 9)' };
    }
  }
  const roleDef = ROLE_BY_ID[roleId];
  if (!roleDef) return { ok: false, reason: `Unknown staff role: ${roleId}` };
  const hireFee = Math.round(roleDef.wagePerWave * 1.4);
  if (!opts.free && !spendResources(state, { credits: hireFee })) {
    return { ok: false, reason: `Insufficient credits ($${hireFee}) to hire ${roleDef.label}` };
  }

  const name = `${roleDef.label.split(' ')[0].slice(0, 3)}. ${STAFF_NAMES[(state.meta.nextEntityId + state.staff.roster.length) % STAFF_NAMES.length]}`;
  let assignedId = opts.assignedStructureId || null;
  let px = state.hq.x;
  let py = state.hq.y;

  if (!assignedId && roleId === 'operator') {
    const freeTurret = state.structures.find((s) => s.type === 'basic_turret' && !s.operatorId) || state.structures.find((s) => s.type === 'basic_turret');
    if (freeTurret) {
      assignedId = freeTurret.id;
      freeTurret.operatorId = `emp_${state.meta.nextEntityId}`;
      px = freeTurret.x;
      py = freeTurret.y;
    }
  } else if (assignedId) {
    const st = state.structures.find((s) => s.id === assignedId);
    if (st) {
      px = st.x;
      py = st.y;
    }
  }

  const emp = {
    id: `emp_${state.meta.nextEntityId++}`,
    name,
    role: roleId,
    fatigue: 12,
    hunger: 15,
    morale: 85,
    caffeine: 85,
    certTier: roleDef.baseCert,
    wage: roleDef.wagePerWave,
    stress: 10,
    assignedStructureId: assignedId,
    onStrike: false,
    unionMember: state.staff.unionized,
    isSpy: false,
    spyDisguise: null,
    x: px,
    y: py,
    actionTimer: 2.5,
    sabotageTimer: 16,
    mistakesMade: 0,
    tasksCompleted: 0,
    coffeeSpillTimer: 0,
    mistakeCooldown: 8
  };
  state.staff.roster.push(emp);
  emitEvent(state, 'staff_hired', `Hired ${emp.name} (${roleDef.label}) — $${emp.wage}/wave${opts.free ? ' [grant]' : ''}.`, 'good', 'HR', { employeeId: emp.id, role: roleId });
  return { ok: true, employee: emp };
}

export function fireStaff(state, employeeId) {
  initStaff(state);
  const idx = state.staff.roster.findIndex((e) => e.id === employeeId);
  if (idx === -1) return { ok: false, reason: 'Employee not found' };
  const [emp] = state.staff.roster.splice(idx, 1);
  if (emp.assignedStructureId) {
    const st = state.structures.find((s) => s.id === emp.assignedStructureId);
    if (st && st.operatorId === emp.id) st.operatorId = null;
    const tw = state.towers.find((t) => t.structureId === emp.assignedStructureId);
    if (tw) tw.operatorMods.strikeShutdown = false;
  }
  state.staff.unionTension = clamp(state.staff.unionTension + 10, 0, 100);
  emitEvent(state, 'staff_fired', `Terminated ${emp.name} (${emp.role}); union tension now ${Math.round(state.staff.unionTension)}%.`, 'warn', 'HR', { employeeId });
  return { ok: true };
}

export function assignStaff(state, employeeId, structureId) {
  initStaff(state);
  const emp = state.staff.roster.find((e) => e.id === employeeId);
  const st = state.structures.find((s) => s.id === structureId);
  if (!emp || !st) return { ok: false, reason: 'Invalid employee or structure' };
  emp.assignedStructureId = structureId;
  emp.x = st.x;
  emp.y = st.y;
  st.operatorId = emp.id;
  emitEvent(state, 'staff_assigned', `Assigned ${emp.name} -> ${st.label}.`, 'info', st.sector, { employeeId, structureId });
  return { ok: true };
}

export function refillEspresso(state, amount = 60) {
  initStaff(state);
  const cost = { credits: Math.max(15, Math.round(amount * 0.4)) };
  if (state.staff.coffeeBeans >= 2) {
    state.staff.coffeeBeans -= 2;
  } else if (!spendResources(state, cost)) {
    return { ok: false, reason: 'Need coffee beans or credits to refill espresso bar' };
  }
  state.staff.espressoLevel = clamp(state.staff.espressoLevel + amount, 0, 100);
  state.staff.unionTension = Math.max(0, state.staff.unionTension - 6);
  emitEvent(state, 'espresso_refilled', `Espresso bar topped up to ${Math.round(state.staff.espressoLevel)}%. Staff morale ticking up.`, 'good', 'HR');
  return { ok: true, espressoLevel: state.staff.espressoLevel };
}

export function triggerCoffeeSpill(state, employeeId) {
  initStaff(state);
  const emp = employeeId
    ? state.staff.roster.find((e) => e.id === employeeId)
    : state.staff.roster.find((e) => e.role === 'operator');
  if (!emp) return { ok: false, reason: 'Operator not found' };
  emp.mistakesMade += 1;
  emp.coffeeSpillTimer = 25;
  emp.stress = clamp(emp.stress + 12, 0, 100);
  const tw = getAssignedTower(state, emp);
  if (tw) {
    tw.operatorMods.coffeeSpilled = true;
    const sec = getSectorLabel(tw.x, tw.y);
    emitEvent(state, 'coffee_spill', `Sector ${sec}: ${emp.name} spilled triple-shot latte on Optics Mk-II! Accuracy -14% for 25s.`, 'warn', sec, { employeeId: emp.id, towerId: tw.id });
    return { ok: true, towerId: tw.id, sector: sec };
  }
  emitEvent(state, 'coffee_spill', `${emp.name} spilled coffee on control console; stress +12.`, 'warn', 'HR', { employeeId: emp.id });
  return { ok: true };
}

export function triggerUnionStrike(state, reason = 'Overwork and inadequate espresso budget') {
  initStaff(state);
  state.staff.unionized = true;
  state.staff.strikeActive = true;
  state.staff.unionTension = Math.max(92, state.staff.unionTension);

  const hasAutoAi = Boolean(state.tech?.unlocked?.includes('hr_auto_ai'));
  state.staff.unionDemands = [
    { id: 'wage_hike', label: '+20% hazard wage bump', costCredits: 180, resolved: false },
    { id: 'shorter_shifts', label: 'Shorter 6-hour rotation shifts', costCredits: 120, resolved: false },
    { id: 'espresso_budget', label: 'Dual-boiler espresso bar stipend', costCredits: 150, resolved: false }
  ];

  let affectedTowers = 0;
  for (const emp of state.staff.roster) {
    if (emp.isSpy) continue;
    emp.unionMember = true;
    emp.onStrike = true;
    const tw = getAssignedTower(state, emp);
    if (tw && !hasAutoAi) {
      tw.operatorMods.strikeShutdown = true;
      affectedTowers += 1;
    }
  }
  emitEvent(state, 'union_strike_started', `UNION STRIKE! "${reason}" — ${affectedTowers} tower(s) shut down pending negotiation.`, 'crit', 'HR', { reason, affectedTowers, demands: state.staff.unionDemands.length });
  return { ok: true, affectedTowers, demands: state.staff.unionDemands };
}

export function negotiateUnion(state, demandId = 'all') {
  initStaff(state);
  if (!state.staff.strikeActive && state.staff.unionDemands.length === 0) {
    return { ok: false, reason: 'No active strike to negotiate' };
  }
  const pending = state.staff.unionDemands.filter((d) => !d.resolved && (demandId === 'all' || d.id === demandId));
  const totalCost = pending.reduce((sum, d) => sum + d.costCredits, 0);
  if (totalCost > 0 && !spendResources(state, { credits: totalCost })) {
    return { ok: false, reason: `Need $${totalCost} to settle union demand(s)` };
  }

  for (const d of pending) {
    d.resolved = true;
    if (d.id === 'wage_hike') {
      for (const emp of state.staff.roster) emp.wage = Math.round(emp.wage * 1.2);
    } else if (d.id === 'shorter_shifts') {
      state.staff.shiftLengthMult = Math.max(0.65, state.staff.shiftLengthMult * 0.8);
    } else if (d.id === 'espresso_budget') {
      state.staff.espressoBudget += 40;
      state.staff.espressoLevel = 100;
    }
  }

  const allResolved = state.staff.unionDemands.every((d) => d.resolved);
  if (allResolved) {
    state.staff.strikeActive = false;
    state.staff.unionTension = 20;
    for (const emp of state.staff.roster) {
      emp.onStrike = false;
      emp.morale = clamp(emp.morale + 18, 0, 100);
      emp.stress = Math.max(0, emp.stress - 20);
    }
    for (const tw of state.towers) {
      tw.operatorMods.strikeShutdown = false;
    }
    emitEvent(state, 'union_negotiated', `Union contract ratified ($${totalCost})! Strike ended; towers returning online.`, 'good', 'HR', { cost: totalCost });
  } else {
    emitEvent(state, 'union_demand_met', `Settled demand "${demandId}" ($${totalCost}).`, 'info', 'HR', { demandId, cost: totalCost });
  }
  return { ok: true, strikeActive: state.staff.strikeActive, cost: totalCost };
}

export function spawnSpy(state, disguise = 'mechanic') {
  initStaff(state);
  const spy = {
    id: `emp_${state.meta.nextEntityId++}`,
    name: disguise === 'delivery_truck' ? `Driver ${STAFF_NAMES[state.meta.nextEntityId % STAFF_NAMES.length]}` : `Tech ${STAFF_NAMES[state.meta.nextEntityId % STAFF_NAMES.length]}`,
    role: disguise === 'delivery_truck' ? 'logistics_tech' : 'mechanic',
    fatigue: 10,
    hunger: 10,
    morale: 95,
    caffeine: 90,
    certTier: 1,
    wage: 0,
    stress: 5,
    assignedStructureId: null,
    onStrike: false,
    unionMember: false,
    isSpy: true,
    spyDisguise: disguise,
    x: state.hq.spawns[0].x,
    y: state.hq.spawns[0].y,
    actionTimer: 6,
    sabotageTimer: 6,
    mistakesMade: 0,
    tasksCompleted: 0,
    coffeeSpillTimer: 0,
    mistakeCooldown: 99
  };
  state.staff.roster.push(spy);
  emitEvent(state, 'spy_infiltrated', `Suspicious contractor "${spy.name}" (${disguise}) clocked in without badge verification.`, 'warn', 'SEC', { spyId: spy.id, disguise });
  return { ok: true, spy };
}

export function runSecurityScan(state, opts = {}) {
  initStaff(state);
  const spies = state.staff.roster.filter((e) => e.isSpy);
  if (spies.length === 0) return { ok: true, caught: [] };
  const securityCount = state.staff.roster.filter((e) => e.role === 'security' && !e.onStrike && !e.isSpy).length;
  const polyBonus = state.tech?.unlocked?.includes('hr_polygraph') ? 0.45 : 0;
  const detectChance = opts.force ? 1.0 : clamp(0.22 + securityCount * 0.34 + polyBonus, 0.22, 0.98);

  const caught = [];
  for (const spy of spies) {
    if (opts.force || nextStaffRng(state) <= detectChance) {
      state.staff.roster = state.staff.roster.filter((e) => e.id !== spy.id);
      state.staff.spiesCaught += 1;
      caught.push(spy);
      emitEvent(state, 'spy_caught', `COUNTER-INTEL: Ejected enemy spy "${spy.name}" (disguised as ${spy.spyDisguise})!`, 'good', 'SEC', { spyId: spy.id, disguise: spy.spyDisguise });
    }
  }
  return { ok: true, caught, detectChance };
}

// Live modifiers read by bureaucracy.js
export function getLawyerModifiers(state) {
  const lawyers = (state.staff?.roster || []).filter((e) => e.role === 'lawyer' && !e.onStrike && !e.isSpy);
  const count = lawyers.length;
  return {
    count,
    fineMult: clamp(1.0 - count * 0.16, 0.45, 1.0),
    permitSpeedMult: 1.0 + count * 0.28,
    loanInterestMult: clamp(1.0 - count * 0.14, 0.5, 1.0),
    lawsuitMult: clamp(1.0 - count * 0.2, 0.4, 1.0)
  };
}

function performSpySabotage(state, spy) {
  const roll = Math.floor(nextStaffRng(state) * 4);
  if (roll === 0) {
    const belt = state.structures.find((s) => s.type === 'conveyor');
    if (belt) {
      rotateStructure(state, belt.id, (belt.rotation + 2) % 4);
      emitEvent(state, 'spy_sabotage', `SABOTAGE: ${belt.label} mysteriously reversed direction!`, 'crit', belt.sector, { spyId: spy.id, action: 'flip_belt' });
      return;
    }
  }
  if (roll === 1) {
    triggerPowerSpike(state, null, 38, 6);
    const sp = state.power.spikes[state.power.spikes.length - 1];
    sp.sectorId = 'B';
    sp.phase = 'A';
    emitEvent(state, 'spy_sabotage', `SABOTAGE: Unauthorized 38 kW shunt injected on Sector B Phase A!`, 'crit', 'SEC-B', { spyId: spy.id, action: 'trip_breaker' });
    return;
  }
  if (roll === 2) {
    adjustResource(state, 'coolantL', -35);
    emitEvent(state, 'spy_sabotage', `SABOTAGE: 35L industrial coolant vanished from reserve manifold.`, 'warn', 'LOG', { spyId: spy.id, action: 'drain_coolant' });
    return;
  }
  state.staff.espressoLevel = Math.max(0, state.staff.espressoLevel - 35);
  for (const emp of state.staff.roster) {
    if (!emp.isSpy) emp.caffeine = Math.max(5, emp.caffeine - 22);
  }
  emitEvent(state, 'spy_sabotage', `SABOTAGE: Espresso tank spiked with decaf — crew caffeine plummeted!`, 'warn', 'HR', { spyId: spy.id, action: 'spike_coffee' });
}

function findNearestDirtyTile(state, x, y) {
  const z0 = state.world.layers[1];
  let best = null;
  let bestDist = Infinity;
  for (const t of z0) {
    const waste = t.casings + t.corpses * 4 + (t.coolantPuddle > 0.05 ? 3 : 0);
    if (waste <= 0) continue;
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = t;
    }
  }
  return best;
}

export function stepStaff(state, dt) {
  initStaff(state);
  const staff = state.staff;
  const hasAutoAi = Boolean(state.tech?.unlocked?.includes('hr_auto_ai'));
  const hasErgo = Boolean(state.tech?.unlocked?.includes('hr_ergo'));
  const hasEspressoTech = Boolean(state.tech?.unlocked?.includes('hr_espresso'));
  const hasPolygraph = Boolean(state.tech?.unlocked?.includes('hr_polygraph'));
  const hasOvertimePermit = Boolean(state.bureaucracy?.permits?.overtime_exempt?.granted);
  const miasmaPenalty = state.chemistry?.miasmaMoralePenalty || 0;

  // Per-wave payroll check
  if (state.meta.wave > staff.lastWageWave) {
    staff.lastWageWave = state.meta.wave;
    const payroll = staff.roster.filter((e) => !e.isSpy).reduce((sum, e) => sum + e.wage, 0);
    if (payroll > 0) {
      if (state.resources.credits >= payroll) {
        adjustResource(state, 'credits', -payroll);
        staff.unionTension = Math.max(0, staff.unionTension - 3);
        emitEvent(state, 'payroll_paid', `Wave ${state.meta.wave} payroll disbursed: $${payroll} (${staff.roster.length} staff).`, 'info', 'HR', { payroll });
      } else {
        adjustResource(state, 'credits', -payroll);
        staff.unionTension = clamp(staff.unionTension + 28, 0, 100);
        emitEvent(state, 'payroll_missed', `PAYROLL SHORTFALL ($${payroll})! Union tension spiked to ${Math.round(staff.unionTension)}%.`, 'crit', 'HR', { payroll });
      }
    }
  }

  // Periodic spy infiltration (Tier 5)
  if (isUnlocked(state, 'spiesSecurity')) {
    staff.spySpawnTimer -= dt;
    if (staff.spySpawnTimer <= 0 && !staff.roster.some((e) => e.isSpy)) {
      staff.spySpawnTimer = 95 + nextStaffRng(state) * 65;
      if (state.meta.wave >= 2) {
        spawnSpy(state, nextStaffRng(state) < 0.5 ? 'mechanic' : 'delivery_truck');
      }
    }
  }

  // Autonomous AI trade-off: eliminates fatigue/strike shutdowns but adds rare hallucination misfires
  if (hasAutoAi) {
    for (const tw of state.towers) {
      tw.operatorMods.fatigue = 0;
      tw.operatorMods.caffeine = 100;
      tw.operatorMods.wrongAmmoChance = 0;
      tw.operatorMods.coffeeSpilled = false;
      tw.operatorMods.strikeShutdown = false;
    }
    staff.unionTension = clamp(staff.unionTension + dt * 0.25, 0, 100);
    staff.aiHallucinationTimer -= dt;
    if (staff.aiHallucinationTimer <= 0 && state.towers.length > 0) {
      staff.aiHallucinationTimer = 30;
      const tw = state.towers[0];
      const st = state.structures.find((s) => s.id === tw.structureId);
      if (st && st.hopperCount > 0) {
        st.meta.mismatchedAmmo = INCOMPATIBLE_WRONG_AMMO[state.meta.tick % INCOMPATIBLE_WRONG_AMMO.length];
        st.meta.mismatchedCount = 1;
        emitEvent(state, 'ai_hallucination', `AI HALLUCINATION: Autonomous Core fed ${st.meta.mismatchedAmmo.toUpperCase()} shell into ${st.label}!`, 'crit', st.sector, { towerId: tw.id });
      }
    }
  }

  const fatigueRate = (hasErgo ? 0.28 : 0.42) * staff.shiftLengthMult * (hasOvertimePermit ? 0.82 : 1.0);
  const humanErrEnabled = isUnlocked(state, 'humanError');
  const caffeineDrain = humanErrEnabled ? (isInGrace(state, 4) ? 0.27 : 0.55) : 0;

  for (const emp of [...staff.roster]) {
    ensureEmployeeFields(emp, state);
    if (emp.isSpy) {
      emp.sabotageTimer -= dt;
      if (emp.sabotageTimer <= 0) {
        emp.sabotageTimer = 18;
        performSpySabotage(state, emp);
      }
      continue;
    }

    // Coffee spill decay
    if (emp.coffeeSpillTimer > 0) {
      emp.coffeeSpillTimer = Math.max(0, emp.coffeeSpillTimer - dt);
      if (emp.coffeeSpillTimer === 0) {
        const tw = getAssignedTower(state, emp);
        if (tw) tw.operatorMods.coffeeSpilled = false;
      }
    }

    // Biological stats
    emp.fatigue = clamp(emp.fatigue + (emp.onStrike ? -0.9 : fatigueRate) * dt, 0, 100);
    emp.hunger = clamp(emp.hunger + 0.35 * dt, 0, 100);
    emp.caffeine = clamp(emp.caffeine - caffeineDrain * dt, 0, 100);
    if (emp.caffeine < 28 && staff.espressoLevel > 2 && !emp.onStrike) {
      const sip = hasEspressoTech ? 40 : 28;
      emp.caffeine = clamp(emp.caffeine + sip, 0, 100);
      staff.espressoLevel = Math.max(0, staff.espressoLevel - 6);
    }
    emp.stress = clamp(emp.stress + (emp.fatigue > 70 ? 0.4 : -0.15) * dt + (emp.caffeine < 20 ? 0.3 : 0) * dt, 0, 100);
    const targetMorale = clamp(92 - emp.fatigue * 0.4 - emp.hunger * 0.25 - miasmaPenalty - (hasPolygraph ? 8 : 0) + (staff.espressoLevel > 30 ? 8 : -8), 5, 100);
    emp.morale += (targetMorale - emp.morale) * Math.min(1, dt * 0.25);

    if (emp.morale < 42 && !emp.onStrike) {
      staff.unionTension = clamp(staff.unionTension + dt * 0.65, 0, 100);
    }

    if (emp.onStrike) continue;

    // Role execution & human error hooks
    if (emp.role === 'operator' && !hasAutoAi) {
      const tw = getAssignedTower(state, emp);
      if (tw) {
        const lowCaf = emp.caffeine < 25;
        const highFat = emp.fatigue > 78;
        const jitterErr = hasEspressoTech && emp.caffeine > 92 ? 0.05 : 0;
        const wrongChance = clamp((lowCaf ? 0.22 : 0) + (highFat ? 0.18 : 0) + jitterErr, 0, 0.55);
        tw.operatorMods.fatigue = emp.fatigue;
        tw.operatorMods.caffeine = emp.caffeine;
        tw.operatorMods.wrongAmmoChance = wrongChance;
        tw.operatorMods.coffeeSpilled = emp.coffeeSpillTimer > 0;
        tw.operatorMods.strikeShutdown = false;

        emp.mistakeCooldown -= dt;
        if (emp.mistakeCooldown <= 0 && humanErrEnabled && !isInGrace(state, 4) && (lowCaf || highFat)) {
          emp.mistakeCooldown = 12;
          const st = state.structures.find((s) => s.id === tw.structureId);
          if (st && nextStaffRng(state) < 0.5) {
            const bad = INCOMPATIBLE_WRONG_AMMO[state.meta.tick % INCOMPATIBLE_WRONG_AMMO.length];
            st.meta.mismatchedAmmo = bad;
            st.meta.mismatchedCount = 1;
            emp.mistakesMade += 1;
            emitEvent(state, 'wrong_ammo_loaded', `HUMAN ERROR: ${emp.name} (caf ${Math.round(emp.caffeine)}%) loaded ${bad.toUpperCase()} into ${st.label}!`, 'crit', st.sector, { employeeId: emp.id, towerId: tw.id, ammoId: bad });
          } else {
            triggerCoffeeSpill(state, emp.id);
          }
        }
      }
    } else if (emp.role === 'mechanic') {
      emp.actionTimer -= dt;
      if (emp.actionTimer <= 0) {
        emp.actionTimer = 3.2;
        const wornTower = state.towers.find((t) => t.jammed || t.melted || t.durability < 92);
        if (wornTower) {
          wornTower.durability = Math.min(wornTower.maxDurability, wornTower.durability + 18);
          if (wornTower.jammed && !wornTower.melted) {
            wornTower.jammed = false;
            wornTower.jamReason = null;
            emitEvent(state, 'mechanic_unjammed', `${emp.name} cleared jam on tower ${wornTower.id}.`, 'good', getSectorLabel(wornTower.x, wornTower.y));
          } else if (wornTower.melted && state.resources.credits >= 140) {
            repairTower(state, wornTower.id);
          }
          emp.x = wornTower.x;
          emp.y = wornTower.y;
          emp.tasksCompleted += 1;
        } else {
          const dustySolar = state.structures.find((s) => s.type === 'solar_array' && (s.meta?.dust || 0) > 0.15);
          if (dustySolar) {
            cleanSolarArray(state, dustySolar.id);
            emp.tasksCompleted += 1;
          } else {
            const shearedWind = state.structures.find((s) => s.type === 'wind_turbine' && s.meta?.bladesSheared);
            if (shearedWind) {
              shearedWind.meta.bladesSheared = false;
              emitEvent(state, 'mechanic_repaired_turbine', `${emp.name} replaced sheared blades on ${shearedWind.label}.`, 'good', shearedWind.sector);
              emp.tasksCompleted += 1;
            }
          }
        }
      }
    } else if (emp.role === 'logistics_tech') {
      for (const s of state.structures) {
        if ((s.type === 'ammo_press' || s.type === 'smelter') && s.active && s.voltage >= 0.65) {
          s.meta.workProgress = (s.meta.workProgress || 0) + dt * 0.12;
        }
      }
      for (const d of state.logistics.drones) {
        if (d.state === 'charging') d.battery = Math.min(100, d.battery + dt * 8);
      }
    } else if (emp.role === 'janitor') {
      const target = findNearestDirtyTile(state, emp.x, emp.y);
      if (target) {
        const dx = target.x - emp.x;
        const dy = target.y - emp.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.4) {
          emp.x += (dx / dist) * 2.2 * dt;
          emp.y += (dy / dist) * 2.2 * dt;
        } else {
          const cap = state.tech?.unlocked?.includes('log_roomba') ? 10 : 5;
          const cleaned = cleanTileWaste(state, target.x, target.y, 0, cap);
          if (cleaned > 0) {
            emp.tasksCompleted += 1;
          }
        }
      }
    } else if (emp.role === 'security') {
      emp.actionTimer -= dt;
      if (emp.actionTimer <= 0) {
        emp.actionTimer = 9.0;
        runSecurityScan(state);
      }
    }
  }

  // Unionization & automatic strike escalation (Tier 4)
  if (isUnlocked(state, 'unionsStrikes')) {
    if (staff.unionTension >= 65 && !staff.unionized) {
      staff.unionized = true;
      emitEvent(state, 'union_formed', 'Staff formed Local #404 Defense Technicians Union! Watch morale and wages.', 'warn', 'HR');
    }
    if (staff.unionTension >= 90 && !staff.strikeActive) {
      triggerUnionStrike(state, 'Collective grievance over morale & overtime');
    }
  }
}
