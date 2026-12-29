// src/i18n/index.js — Lightweight live EN <-> VI localization layer.
// Zero impact on simulation state or save schemas: English remains canonical in state & data.

import {
  VI_ADAPTATION_GEAR,
  VI_ALTITUDE_BANDS,
  VI_AMMO,
  VI_BRANCHES,
  VI_BUILDINGS,
  VI_COMMODITIES,
  VI_DAMAGE_TYPES,
  VI_ENEMIES,
  VI_FOUNDATIONS,
  VI_LEGAL_TIERS,
  VI_NEUTRALS,
  VI_OVERLAYS,
  VI_PARTS,
  VI_PERMITS,
  VI_PRESETS,
  VI_REACTIONS,
  VI_RESOURCES,
  VI_SEASONS,
  VI_STAFF_ROLES,
  VI_SURFACES,
  VI_TECH,
  VI_UNLOCK_TIERS,
  VI_WEATHER
} from './vi_data.js';
import {
  VI_INCIDENT_GUIDES,
  VI_TAB_MANUAL_INTRO,
  VI_TIER_BRIEFING_BULLETS
} from './vi_guides.js';
import { VI_UI } from './vi_ui.js';
import { translateMessageVi } from './vi_messages.js';

const LANG_KEY = 'overcomplicated_td_lang';

const DATA_TABLES = {
  resources: VI_RESOURCES,
  surfaces: VI_SURFACES,
  seasons: VI_SEASONS,
  weather: VI_WEATHER,
  ammo: VI_AMMO,
  foundations: VI_FOUNDATIONS,
  parts: VI_PARTS,
  buildings: VI_BUILDINGS,
  reactions: VI_REACTIONS,
  enemies: VI_ENEMIES,
  altitudeBands: VI_ALTITUDE_BANDS,
  adaptationGear: VI_ADAPTATION_GEAR,
  neutrals: VI_NEUTRALS,
  staffRoles: VI_STAFF_ROLES,
  permits: VI_PERMITS,
  commodities: VI_COMMODITIES,
  tech: VI_TECH,
  overlays: VI_OVERLAYS,
  presets: VI_PRESETS,
  unlockTiers: VI_UNLOCK_TIERS
};

let currentLang = 'en';
try {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === 'vi' || saved === 'en') currentLang = saved;
} catch {
  // ignore storage errors
}

const listeners = new Set();

export function getLang() {
  return currentLang;
}

export function isVi() {
  return currentLang === 'vi';
}

export function setLang(next) {
  if (next !== 'en' && next !== 'vi') return;
  if (next === currentLang) return;
  currentLang = next;
  try {
    localStorage.setItem(LANG_KEY, currentLang);
  } catch {
    // ignore storage errors
  }
  document.documentElement.lang = currentLang;
  applyDomTranslations();
  for (const fn of listeners) fn(currentLang);
}

export function toggleLang() {
  setLang(currentLang === 'en' ? 'vi' : 'en');
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function interpolate(str, vars) {
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

// Lookup UI string by key, falling back to provided EN default.
export function t(key, fallback = '', vars = null) {
  const base = currentLang === 'vi' ? (VI_UI[key] ?? fallback ?? key) : (fallback || key);
  return interpolate(base, vars);
}

// Lookup data registry field by category & id.
export function td(category, id, field, fallback = '') {
  if (currentLang !== 'vi') return fallback;
  return DATA_TABLES[category]?.[id]?.[field] ?? fallback;
}

export function tBranch(branch) {
  if (currentLang !== 'vi') return branch;
  return VI_BRANCHES[branch] ?? branch;
}

export function tLegalTier(tier) {
  if (currentLang !== 'vi') return tier;
  return VI_LEGAL_TIERS[tier] ?? tier;
}

export function tDmgType(dmgType) {
  if (currentLang !== 'vi') return dmgType;
  return VI_DAMAGE_TYPES[dmgType] ?? dmgType;
}

export function tGuide(id, field, fallback = '') {
  if (currentLang !== 'vi') return fallback;
  return VI_INCIDENT_GUIDES[id]?.[field] ?? fallback;
}

export function tTierBrief(tier, fallback) {
  if (currentLang !== 'vi' || !fallback) return fallback;
  const vi = VI_TIER_BRIEFING_BULLETS[tier];
  if (!vi) return fallback;
  return {
    bullets: vi.bullets || fallback.bullets,
    jumps: (fallback.jumps || []).map((j, i) => ({
      ...j,
      label: vi.jumps?.[i]?.label ?? j.label
    }))
  };
}

export function tManualIntro(tabId, fallback = '') {
  if (currentLang !== 'vi') return fallback;
  return VI_TAB_MANUAL_INTRO[tabId] ?? fallback;
}

export function tMessage(msg) {
  if (currentLang !== 'vi') return msg;
  return translateMessageVi(msg);
}

// Apply static DOM translations using data-i18n / data-i18n-title attributes.
// Caches original English strings on first run so toggling back to EN is lossless.
export function applyDomTranslations() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = currentLang;
  document.title = t('doc.title', 'OVERCOMPLICATED TD: Bureaucratic Warfare');

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (el.dataset.i18nEn === undefined) el.dataset.i18nEn = el.textContent;
    el.textContent = t(key, el.dataset.i18nEn);
  });

  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.dataset.i18nTitle;
    if (el.dataset.i18nTitleEn === undefined) el.dataset.i18nTitleEn = el.getAttribute('title') || '';
    el.setAttribute('title', t(key, el.dataset.i18nTitleEn));
  });

  const btn = document.getElementById('btn-lang');
  if (btn) {
    btn.textContent = currentLang === 'vi' ? 'VI' : 'EN';
    btn.classList.toggle('active', currentLang === 'vi');
  }
}
