// src/sim/bureaucracy.js — Permits, inspections, EPA/carbon/noise compliance, lawsuits, commodities market, bank loans, 24-node tech tree, and victory/defeat evaluation.
import {
  MARKET_COMMODITIES,
  MAX_WAVES,
  PERMITS,
  TECH_TREE
} from '../config/data.js';
import { getTile } from './world.js';
import { adjustResource, emitEvent, spendResources } from './logistics.js';
import { spawnEnemy } from './enemies.js';
import { getLawyerModifiers } from './staff.js';
import { isInGrace, isUnlocked } from './unlocks.js';

const PERMIT_BY_ID = Object.fromEntries(PERMITS.map((p) => [p.id, p]));
const COMMODITY_BY_ID = Object.fromEntries(MARKET_COMMODITIES.map((c) => [c.id, c]));
const TECH_BY_ID = Object.fromEntries(TECH_TREE.map((t) => [t.id, t]));
const BANNED_AMMO = new Set(['acid', 'antimatter']);
const LICENSED_AMMO = new Set(['ap', 'incendiary', 'silver', 'flak']);
const MARKET_HISTORY_CAP = 60;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function nextBurRng(state) {
  let a = (state.meta.rngState || 1337) >>> 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  state.meta.rngState = a >>> 0;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function initBureaucracy(state) {
  if (!state.bureaucracy || typeof state.bureaucracy !== 'object') state.bureaucracy = {};
  const b = state.bureaucracy;
  if (!b.permits || typeof b.permits !== 'object') b.permits = {};
  for (const p of PERMITS) {
    if (!b.permits[p.id]) {
      b.permits[p.id] = { granted: false, pending: false, remainingSec: 0 };
    }
  }
  if (!Array.isArray(b.pendingPermits)) b.pendingPermits = [];
  if (typeof b.finesTotal !== 'number') b.finesTotal = 0;
  if (typeof b.carbonTaxRate !== 'number') b.carbonTaxRate = 0.05;
  if (typeof b.noiseCapDb !== 'number') b.noiseCapDb = 88;
  if (typeof b.lawsuitsActive !== 'number') b.lawsuitsActive = 0;
  if (typeof b.injunctionActive !== 'boolean') b.injunctionActive = false;
  if (typeof b.injunctionTimer !== 'number') b.injunctionTimer = 0;
  if (typeof b.bankruptcyGraceTimer !== 'number') b.bankruptcyGraceTimer = 0;
  if (typeof b.reputation !== 'number') b.reputation = 100;
  if (!Array.isArray(b.loans)) b.loans = [];
  if (typeof b.inspectionTimer !== 'number') b.inspectionTimer = 65;
  if (typeof b.inspectionsPassed !== 'number') b.inspectionsPassed = 0;
  if (typeof b.inspectionsFailed !== 'number') b.inspectionsFailed = 0;
  if (typeof b.lastBillingWave !== 'number') b.lastBillingWave = state.meta.wave || 1;
  if (typeof b.noiseFineCooldown !== 'number') b.noiseFineCooldown = 18;
  if (typeof b.flaggedSectors !== 'object' || !Array.isArray(b.flaggedSectors)) b.flaggedSectors = [];

  // Commodities market
  if (!state.market || typeof state.market !== 'object') state.market = {};
  const m = state.market;
  if (!m.prices || typeof m.prices !== 'object') m.prices = {};
  if (!m.history || typeof m.history !== 'object') m.history = {};
  if (!Array.isArray(m.pendingShipments)) m.pendingShipments = [];
  if (typeof m.tariffRate !== 'number') m.tariffRate = 0.08;
  if (typeof m.tickTimer !== 'number') m.tickTimer = 6;
  if (typeof m.steelPlate !== 'number') m.steelPlate = 0;

  for (const c of MARKET_COMMODITIES) {
    if (typeof m.prices[c.id] !== 'number' || !Number.isFinite(m.prices[c.id]) || m.prices[c.id] <= 0) m.prices[c.id] = c.basePrice;
    if (!Array.isArray(m.history[c.id]) || m.history[c.id].length === 0) {
      const series = [];
      let p = c.basePrice;
      for (let i = 0; i < 12; i++) {
        p = Number(Math.max(c.basePrice * 0.45, p * (1 + Math.sin(i * 0.8 + c.basePrice) * 0.04)).toFixed(2));
        series.push(p);
      }
      m.history[c.id] = series;
      m.prices[c.id] = series[series.length - 1];
    }
  }

  // Tech tree
  if (!state.tech || typeof state.tech !== 'object') state.tech = {};
  if (!Array.isArray(state.tech.unlocked)) state.tech.unlocked = [];
  if (!('researching' in state.tech)) state.tech.researching = null;
  if (typeof state.tech.progress !== 'number') state.tech.progress = 0;
  if (typeof state.tech.patentFeesDue !== 'number') state.tech.patentFeesDue = 0;
}

export function submitPermit(state, permitId, opts = {}) {
  initBureaucracy(state);
  const pDef = PERMIT_BY_ID[permitId];
  if (!pDef) return { ok: false, reason: `Unknown permit: ${permitId}` };
  const slot = state.bureaucracy.permits[permitId];
  if (slot.granted) return { ok: false, reason: `${pDef.label} already granted` };
  if (slot.pending) return { ok: false, reason: `${pDef.label} already processing` };

  if (!opts.free) {
    if (!spendResources(state, { stamps: pDef.stampsCost, credits: pDef.feeCredits })) {
      return { ok: false, reason: `Need ${pDef.stampsCost} stamps & $${pDef.feeCredits}` };
    }
  }

  const lawyer = getLawyerModifiers(state);
  const fastTrack = state.tech.unlocked.includes('leg_fasttrack') ? 0.75 : 1.0;
  const dur = Math.max(4, pDef.processingSec * fastTrack / lawyer.permitSpeedMult);
  slot.pending = true;
  slot.remainingSec = opts.instant ? 0.01 : dur;
  state.bureaucracy.pendingPermits.push({ id: permitId, remainingSec: slot.remainingSec });
  emitEvent(state, 'permit_submitted', `Submitted ${pDef.label} (${pDef.stampsCost} stamps, ETA ${Math.round(slot.remainingSec)}s).`, 'info', 'LEG', { permitId });
  return { ok: true, etaSec: slot.remainingSec };
}

function finalizePermit(state, permitId) {
  const slot = state.bureaucracy.permits[permitId];
  const pDef = PERMIT_BY_ID[permitId];
  if (!slot || !pDef) return;
  slot.pending = false;
  slot.granted = true;
  slot.remainingSec = 0;
  state.bureaucracy.pendingPermits = state.bureaucracy.pendingPermits.filter((x) => x.id !== permitId);
  if (permitId === 'noise_variance') {
    state.bureaucracy.noiseCapDb = Math.max(state.bureaucracy.noiseCapDb, 104);
  }
  emitEvent(state, 'permit_stamped', `STAMPED & APPROVED: ${pDef.label}! (${pDef.effect})`, 'good', 'LEG', { permitId });
}

export function runInspection(state, forceFail = false) {
  initBureaucracy(state);
  const b = state.bureaucracy;
  const lawyer = getLawyerModifiers(state);
  const violations = [];

  const peakDb = state.world.environmentMeta?.peakNoiseDb || 0;
  if (peakDb > b.noiseCapDb) {
    violations.push(`Noise ${peakDb.toFixed(1)} dB exceeds ${b.noiseCapDb} dB cap`);
  }

  for (const s of state.structures) {
    if (s.hopperAmmo && BANNED_AMMO.has(s.hopperAmmo) && !b.permits.hazmat_waiver.granted) {
      violations.push(`Banned ${s.hopperAmmo.toUpperCase()} ammo in ${s.label} without Hazmat Waiver`);
    } else if (s.hopperAmmo && LICENSED_AMMO.has(s.hopperAmmo) && !b.permits.heavy_weapon.granted) {
      violations.push(`Unlicensed ${s.hopperAmmo.toUpperCase()} ammo in ${s.label} without Heavy Weapon License`);
    }
  }

  let acidWaste = 0;
  for (const t of state.world.layers[1]) {
    if (t.acid > 0.25 || t.corpses > 0) acidWaste += 1;
  }
  if (acidWaste >= 2 && !b.permits.hazmat_waiver.granted) {
    violations.push(`${acidWaste} unpermitted hazmat/corpse tiles`);
  }

  if (forceFail && violations.length === 0) {
    violations.push('Surprise clipboard audit: improper breakroom extinguisher signage');
  }

  if (violations.length === 0) {
    b.inspectionsPassed += 1;
    b.reputation = Math.min(100, b.reputation + 4);
    emitEvent(state, 'inspection_passed', `EPA/OSHA Inspection PASSED — compliance ledger clean (+4 rep).`, 'good', 'EPA');
    return { passed: true, violations: [], fine: 0 };
  }

  b.inspectionsFailed += 1;
  const rawFine = 260 * violations.length;
  const inGrace4 = !forceFail && isInGrace(state, 4);
  const fine = inGrace4 ? 0 : Math.round(rawFine * lawyer.fineMult * (b.permits.hazmat_waiver.granted ? 0.65 : 1.0));
  b.finesTotal += fine;
  b.reputation = Math.max(0, b.reputation - (inGrace4 ? 0 : 10 * violations.length));
  if (fine > 0) adjustResource(state, 'credits', -fine);

  if (!inGrace4 && (b.inspectionsFailed >= 2 || forceFail)) {
    b.injunctionActive = true;
    b.flaggedSectors = ['B'];
    for (const tw of state.towers) {
      if (tw.y >= 8 && tw.y < 16) tw.permitBlocked = true;
    }
  }

  emitEvent(state, 'inspection_failed', `INSPECTION FAILED! Fine $${fine} — ${violations.join('; ')}${b.injunctionActive ? ' [COURT INJUNCTION ACTIVE]' : ''}`, 'crit', 'EPA', { fine, violations, injunctionActive: b.injunctionActive });
  return { passed: false, violations, fine, injunctionActive: b.injunctionActive };
}

export function settleInjunction(state) {
  initBureaucracy(state);
  const b = state.bureaucracy;
  if (!b.injunctionActive) return { ok: false, reason: 'No active injunction' };
  const lawyer = getLawyerModifiers(state);
  const arbMult = state.tech.unlocked.includes('leg_arbitration') ? 0.6 : 1.0;
  const fee = Math.round(450 * lawyer.lawsuitMult * arbMult);
  if (!spendResources(state, { credits: fee })) {
    return { ok: false, reason: `Need $${fee} to settle injunction` };
  }
  b.injunctionActive = false;
  b.injunctionTimer = 0;
  b.flaggedSectors = [];
  for (const tw of state.towers) tw.permitBlocked = false;
  emitEvent(state, 'injunction_settled', `Court injunction lifted after $${fee} settlement!`, 'good', 'LEG', { fee });
  return { ok: true, fee };
}

export function placeMarketOrder(state, commodityId, side = 'buy', qty = 10) {
  initBureaucracy(state);
  const cDef = COMMODITY_BY_ID[commodityId];
  if (!cDef || qty <= 0) return { ok: false, reason: 'Invalid commodity or quantity' };
  const unitPrice = state.market.prices[commodityId] || cDef.basePrice;
  const tariff = side === 'buy' ? state.market.tariffRate : 0;
  const total = Math.round(unitPrice * qty * (1 + tariff));

  if (side === 'buy') {
    if (!spendResources(state, { credits: total })) {
      return { ok: false, reason: `Need $${total} (incl. ${Math.round(tariff * 100)}% tariff)` };
    }
    state.market.pendingShipments.push({
      id: `shp_${state.meta.nextEntityId++}`,
      commodityId,
      qty,
      etaSec: cDef.etaSec
    });
    emitEvent(state, 'market_order_placed', `BUY ${qty} ${cDef.label} for $${total} (ETA ${cDef.etaSec}s).`, 'info', 'MKT', { commodityId, side, qty, total });
    return { ok: true, total, etaSec: cDef.etaSec };
  }

  // Spot sell
  const hasStock = commodityId === 'coffeeBeans'
    ? (state.staff.coffeeBeans || 0) >= qty
    : commodityId === 'steelPlate'
      ? (state.market.steelPlate || 0) >= qty
      : (state.resources[commodityId] || 0) >= qty;
  if (!hasStock) return { ok: false, reason: `Insufficient ${cDef.label} to sell` };

  if (commodityId === 'coffeeBeans') state.staff.coffeeBeans -= qty;
  else if (commodityId === 'steelPlate') state.market.steelPlate -= qty;
  else adjustResource(state, commodityId, -qty);
  adjustResource(state, 'credits', total);
  emitEvent(state, 'market_order_sold', `SOLD ${qty} ${cDef.label} for $${total}.`, 'good', 'MKT', { commodityId, side, qty, total });
  return { ok: true, total };
}

export function takeLoan(state, amount = 1000, interestRate = 0.08) {
  initBureaucracy(state);
  const loan = {
    id: `ln_${state.meta.nextEntityId++}`,
    principal: amount,
    balance: amount,
    interestRate
  };
  state.bureaucracy.loans.push(loan);
  adjustResource(state, 'credits', amount);
  emitEvent(state, 'loan_taken', `Bank loan #${loan.id} issued: +$${amount} @ ${Math.round(interestRate * 100)}%/wave compounding.`, 'warn', 'FIN', { loanId: loan.id, amount });
  return { ok: true, loan };
}

export function repayLoan(state, loanId, amount) {
  initBureaucracy(state);
  const loan = state.bureaucracy.loans.find((l) => l.id === loanId);
  if (!loan) return { ok: false, reason: 'Loan not found' };
  const pay = Math.min(loan.balance, amount ?? loan.balance);
  if (!spendResources(state, { credits: pay })) return { ok: false, reason: `Need $${pay}` };
  loan.balance = Number((loan.balance - pay).toFixed(2));
  if (loan.balance <= 0.01) {
    state.bureaucracy.loans = state.bureaucracy.loans.filter((l) => l.id !== loanId);
  }
  emitEvent(state, 'loan_repaid', `Repaid $${pay} on loan ${loanId} (rem: $${loan.balance}).`, 'good', 'FIN', { loanId, pay });
  return { ok: true, remaining: loan.balance };
}

function applyTechEffects(state, techDef) {
  if (techDef.id === 'leg_lobby') {
    state.bureaucracy.noiseCapDb += 10;
  } else if (techDef.id === 'leg_shell_co') {
    state.market.tariffRate = Math.max(0.01, state.market.tariffRate - 0.04);
  } else if (techDef.id === 'leg_arbitration') {
    state.bureaucracy.reputation = Math.min(90, state.bureaucracy.reputation);
  } else if (techDef.id === 'hr_auto_ai') {
    state.staff.unionTension = clamp(state.staff.unionTension + 25, 0, 100);
  }
}

export function unlockTech(state, techId, opts = {}) {
  initBureaucracy(state);
  const def = TECH_BY_ID[techId];
  if (!def) return { ok: false, reason: `Unknown tech node: ${techId}` };
  if (state.tech.unlocked.includes(techId)) return { ok: false, reason: 'Tech already unlocked' };
  for (const pre of def.prereqs) {
    if (!state.tech.unlocked.includes(pre) && !opts.ignorePrereqs) {
      return { ok: false, reason: `Missing prerequisite: ${pre}` };
    }
  }
  if (!opts.free && !spendResources(state, { credits: def.costCredits, stamps: def.stamps })) {
    return { ok: false, reason: `Need $${def.costCredits} & ${def.stamps} stamps` };
  }
  state.tech.unlocked.push(techId);
  state.tech.patentFeesDue += def.patentRenewal;
  if (state.tech.researching === techId) {
    state.tech.researching = null;
    state.tech.progress = 0;
  }
  applyTechEffects(state, def);
  emitEvent(state, 'tech_unlocked', `TECH UNLOCKED: ${def.label} — ${def.effect} (Trade-off: ${def.tradeoff})`, 'good', 'R&D', { techId, patentRenewal: def.patentRenewal });
  return { ok: true, tech: def };
}

export function startResearch(state, techId) {
  initBureaucracy(state);
  const def = TECH_BY_ID[techId];
  if (!def) return { ok: false, reason: `Unknown tech: ${techId}` };
  if (state.tech.unlocked.includes(techId)) return { ok: false, reason: 'Already unlocked' };
  for (const pre of def.prereqs) {
    if (!state.tech.unlocked.includes(pre)) return { ok: false, reason: `Missing prerequisite: ${pre}` };
  }
  if (!spendResources(state, { credits: def.costCredits, stamps: def.stamps })) {
    return { ok: false, reason: `Need $${def.costCredits} & ${def.stamps} stamps` };
  }
  state.tech.researching = techId;
  state.tech.progress = 0;
  emitEvent(state, 'research_started', `Researching ${def.label}...`, 'info', 'R&D', { techId });
  return { ok: true, tech: def };
}

export function continueEndlessMode(state) {
  state.meta.endlessMode = true;
  state.meta.gameStatus = 'playing';
  state.meta.wave = Math.max(MAX_WAVES + 1, state.meta.wave);
  state.meta.waveTimer = 30;
  emitEvent(state, 'endless_mode', 'Endless Mode authorized! Prepare for Wave ' + state.meta.wave + '.', 'warn', 'HQ');
  return { ok: true, wave: state.meta.wave };
}

export function evaluateVictoryDefeat(state) {
  if (state.meta.gameStatus === 'defeat') return state.meta.gameStatus;
  if (state.hq.integrity <= 0) {
    state.meta.gameStatus = 'defeat';
    state.meta.defeatReason = 'HQ Integrity reached 0';
    return 'defeat';
  }
  if (state.bureaucracy.bankruptcyGraceTimer >= 90) {
    state.meta.gameStatus = 'defeat';
    state.meta.defeatReason = 'Bankruptcy remained unresolved past 90s grace period';
    emitEvent(state, 'defeat_bankruptcy', 'DEFEAT: Corporate Bankruptcy liquidated defense site!', 'crit', 'FIN');
    return 'defeat';
  }
  if (state.bureaucracy.injunctionTimer >= 90) {
    state.meta.gameStatus = 'defeat';
    state.meta.defeatReason = 'Court Injunction remained unresolved past 90s grace period';
    emitEvent(state, 'defeat_injunction', 'DEFEAT: Court Injunction permanently shuttered site operations!', 'crit', 'LEG');
    return 'defeat';
  }

  const wavesCleared = state.meta.wavesCleared || 0;
  const reactorIntact = !state.power?.reactor || state.power.reactor.meltdownTimer < 10;
  const solvent = state.resources.credits >= 0;
  if (!state.meta.endlessMode && wavesCleared >= MAX_WAVES && state.hq.integrity > 0 && solvent && !state.bureaucracy.injunctionActive && reactorIntact) {
    if (state.meta.gameStatus !== 'victory') {
      state.meta.gameStatus = 'victory';
      emitEvent(state, 'victory', `VICTORY! Survived Wave ${MAX_WAVES} solvent, compliant, and reactor intact.`, 'good', 'HQ');
    }
    return 'victory';
  }
  return state.meta.gameStatus;
}

export function stepBureaucracy(state, dt) {
  initBureaucracy(state);
  const b = state.bureaucracy;
  const m = state.market;
  const lawyer = getLawyerModifiers(state);

  // 1. Permit processing & stamping
  for (let i = b.pendingPermits.length - 1; i >= 0; i--) {
    const p = b.pendingPermits[i];
    p.remainingSec -= dt;
    if (b.permits[p.id]) b.permits[p.id].remainingSec = Math.max(0, p.remainingSec);
    if (p.remainingSec <= 0) finalizePermit(state, p.id);
  }

  // 2. Consume legalEnforcerQueue from neutral friendly-fire incidents (Tier 6)
  if (isUnlocked(state, 'legalEnforcers') && Array.isArray(state.enemies?.legalEnforcerQueue) && state.enemies.legalEnforcerQueue.length > 0) {
    const req = state.enemies.legalEnforcerQueue.shift();
    spawnEnemy(state, 'armored_truck', { hpScale: 1.35, shieldFreqHz: 3200 });
    emitEvent(state, 'legal_enforcer_spawned', `LEGAL ENFORCER dispatched following incident on ${req.type}!`, 'crit', 'LEG', req);
  }

  // 3. Noise compliance fines & random audits (Tier 4)
  if (isUnlocked(state, 'noiseCarbonCompliance')) {
    b.noiseFineCooldown -= dt;
    const peakDb = state.world.environmentMeta?.peakNoiseDb || 0;
    if (b.noiseFineCooldown <= 0 && peakDb > b.noiseCapDb + 6) {
      b.noiseFineCooldown = 25;
      const fine = isInGrace(state, 4) ? 0 : Math.round(90 * lawyer.fineMult);
      b.finesTotal += fine;
      if (fine > 0) adjustResource(state, 'credits', -fine);
      emitEvent(state, 'noise_fine', fine === 0 ? `[GRACE T4] EPA $0 Warning Citation: ${peakDb.toFixed(1)} dB > ${b.noiseCapDb} dB cap.` : `EPA Noise Citation: ${peakDb.toFixed(1)} dB > ${b.noiseCapDb} dB cap. Fine $${fine}.`, 'warn', 'EPA', { peakDb, fine });
    }
  }

  // 4. Random Inspector visits (Tier 4)
  if (isUnlocked(state, 'bureaucracyPermits')) {
    b.inspectionTimer -= dt;
    if (b.inspectionTimer <= 0) {
      b.inspectionTimer = state.tech.unlocked.includes('leg_fasttrack') ? 68 : 85;
      runInspection(state, false);
    }
  }

  // 5. Live Commodities Market ticks & time-series history (Tier 5)
  if (isUnlocked(state, 'marketLoans')) {
    m.tickTimer -= dt;
    if (m.tickTimer <= 0) {
      m.tickTimer = 8;
      for (const c of MARKET_COMMODITIES) {
        const prev = m.prices[c.id] || c.basePrice;
        const delta = (nextBurRng(state) - 0.49) * 2 * c.volatility * 0.4;
        const pull = ((c.basePrice - prev) / c.basePrice) * 0.08;
        const nextP = Number(clamp(prev * (1 + delta + pull), c.basePrice * 0.45, c.basePrice * 2.2).toFixed(2));
        m.prices[c.id] = nextP;
        m.history[c.id].push(nextP);
        if (m.history[c.id].length > MARKET_HISTORY_CAP) {
          m.history[c.id].shift();
        }
      }
    }
  }

  // Deliver arrived shipments
  for (let i = m.pendingShipments.length - 1; i >= 0; i--) {
    const sh = m.pendingShipments[i];
    sh.etaSec -= dt;
    if (sh.etaSec <= 0) {
      if (sh.commodityId === 'coffeeBeans') state.staff.coffeeBeans = (state.staff.coffeeBeans || 0) + sh.qty;
      else if (sh.commodityId === 'steelPlate') m.steelPlate = (m.steelPlate || 0) + sh.qty;
      else adjustResource(state, sh.commodityId, sh.qty);
      emitEvent(state, 'market_shipment_landed', `Shipment landed: +${sh.qty} ${COMMODITY_BY_ID[sh.commodityId]?.label || sh.commodityId}.`, 'good', 'MKT', sh);
      m.pendingShipments.splice(i, 1);
    }
  }

  // 6. Research timer
  if (state.tech.researching) {
    state.tech.progress += dt / 18;
    if (state.tech.progress >= 1) {
      unlockTech(state, state.tech.researching, { free: true, ignorePrereqs: true });
    }
  }

  // 7. Per-wave financial billing (loan compounding interest, patent fees, carbon tax, automation tax)
  if (state.meta.wave > b.lastBillingWave) {
    b.lastBillingWave = state.meta.wave;
    if (isUnlocked(state, 'marketLoans')) {
      for (const loan of b.loans) {
        const rate = loan.interestRate * lawyer.loanInterestMult;
        const interest = Number((loan.balance * rate).toFixed(2));
        loan.balance = Number((loan.balance + interest).toFixed(2));
        emitEvent(state, 'loan_interest', `Loan ${loan.id} compounded +$${interest} interest (balance $${loan.balance}).`, 'warn', 'FIN', { loanId: loan.id, interest });
      }
    }
    if (isUnlocked(state, 'fullTechTree') && state.tech.patentFeesDue > 0) {
      adjustResource(state, 'credits', -state.tech.patentFeesDue);
      emitEvent(state, 'patent_renewal', `Patent renewal fees charged: -$${state.tech.patentFeesDue}.`, 'info', 'R&D');
    }
    if (isUnlocked(state, 'noiseCarbonCompliance')) {
      const carbonTax = Math.round((state.power?.carbonEmissions || 0) * b.carbonTaxRate);
      if (carbonTax > 0) {
        const charged = isInGrace(state, 4) ? 0 : carbonTax;
        if (charged > 0) adjustResource(state, 'credits', -charged);
        emitEvent(state, 'carbon_tax', charged === 0 ? `[GRACE T4] Carbon Tax waived during intro wave ($${carbonTax}).` : `EPA Carbon Tax surcharge: -$${charged} (${(state.power?.carbonEmissions || 0).toFixed(0)} kg CO2).`, 'warn', 'EPA', { carbonTax: charged });
      }
    }
    if (isUnlocked(state, 'fullTechTree') && state.tech.unlocked.includes('hr_auto_ai')) {
      adjustResource(state, 'credits', -160);
      emitEvent(state, 'automation_tax', 'Automation Tax levied for Autonomous AI Operators: -$160.', 'warn', 'FIN');
    }
  }

  // 8. Bankruptcy & Injunction grace timers
  if (state.resources.credits < 0) b.bankruptcyGraceTimer += dt;
  else b.bankruptcyGraceTimer = Math.max(0, b.bankruptcyGraceTimer - dt * 0.5);

  if (b.injunctionActive) b.injunctionTimer += dt;
  else b.injunctionTimer = 0;

  evaluateVictoryDefeat(state);
}
