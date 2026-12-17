// Shared app state, derived values and small helpers.
import { db, uid } from './db.js';
import * as C from './calc.js';
import { FOODS, sumN } from './foods.js';
import { t, getLang } from './i18n.js';

export const S = {
  view: 'home',
  date: C.localToday(),
  profile: null,
  prefs: { id: 'prefs' },
  weights: [], foodlogs: [], customFoods: [], water: [], activity: [],
  ob: { step: 0, data: {}, errors: [] },
  weightRange: 30,
  modal: null,
  render: () => {}
};
export const actions = {};   // click handlers by data-action name
export const forms = {};     // submit handlers by data-form name
export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (n, d = 0) => (Number.isFinite(n) ? n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
export const num = (v) => { const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : NaN; };
export const $ = (sel, root = document) => root.querySelector(sel);
export const rerender = () => S.render();

export function fmtDate(dateStr, opts = { day: 'numeric', month: 'short' }) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat(getLang() === 'gu' ? 'gu-IN' : 'en-IN', { ...opts, timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}
export function dateLabel(dateStr) {
  const today = C.localToday();
  if (dateStr === today) return t('today');
  if (dateStr === C.addDays(today, -1)) return t('yesterday');
  return fmtDate(dateStr, { weekday: 'short', day: 'numeric', month: 'short' });
}
export const dayLetter = (dateStr) => fmtDate(dateStr, { weekday: 'narrow' });

// ----- loading -----
export async function loadAll() {
  const [profile, prefs, weights, foodlogs, customFoods, water, activity] = await Promise.all([
    db.get('profile', 'me'), db.get('settings', 'prefs'), db.all('weights'), db.all('foodlogs'),
    db.all('customfoods'), db.all('water'), db.all('activity')
  ]);
  S.profile = profile || null;
  S.prefs = prefs || { id: 'prefs' };
  Object.assign(S, { weights, foodlogs, customFoods, water, activity });
}
export async function savePrefs(patch) {
  S.prefs = { ...S.prefs, ...patch, id: 'prefs' };
  await db.put('settings', S.prefs);
  try { localStorage.setItem('myfit-lang', S.prefs.lang || ''); } catch (e) { /* ignore */ }
}
export async function saveProfile(p) { S.profile = { ...p, id: 'me' }; await db.put('profile', S.profile); }

export async function putRecord(store, listKey, rec) {
  await db.put(store, rec);
  const i = S[listKey].findIndex((x) => x.id === rec.id);
  if (i >= 0) S[listKey][i] = rec; else S[listKey].push(rec);
  return rec;
}
export async function delRecord(store, listKey, id) {
  await db.del(store, id);
  S[listKey] = S[listKey].filter((x) => x.id !== id);
}
export { uid };

// ----- derived values -----
export const weightsSorted = () => C.sortEntries(S.weights);
export function latestWeight() { const w = weightsSorted(); return w.length ? w[w.length - 1] : null; }

// Plan uses the 7-day average weight so a single high or low reading doesn't move your targets.
export function planWeight() {
  const w = weightsSorted();
  if (!w.length) return S.profile && S.profile.weightKg ? S.profile.weightKg : null;
  const ma = C.movingAverage(w);
  return ma[ma.length - 1].kg;
}
export function getPlan(overrides = {}) {
  const p = S.profile;
  if (!p) return null;
  return C.computePlan({ ...p, weightKg: planWeight() ?? p.weightKg, ...overrides });
}

export const allFoods = () => [...S.customFoods, ...FOODS];
export const foodById = (id) => allFoods().find((x) => x.id === id);
export const logsFor = (date) => S.foodlogs.filter((l) => l.date === date);
export const totalsFor = (date) => sumN(logsFor(date).map((l) => l.n));
export const waterFor = (date) => S.water.filter((w) => w.date === date).reduce((a, w) => a + w.ml, 0);
export function stepsFor(date) { const a = S.activity.find((x) => x.date === date); return a ? a.steps : null; }
export function waterGoal() { const pl = getPlan(); return S.prefs.waterMl || (pl && pl.ok ? pl.waterMl : null); }
export const stepGoal = () => S.prefs.stepGoal || null;

export function streak() {
  const days = new Set(S.foodlogs.map((l) => l.date));
  let d = C.localToday();
  if (!days.has(d)) d = C.addDays(d, -1);
  let n = 0;
  while (days.has(d)) { n++; d = C.addDays(d, -1); }
  return n;
}

export function lastDays(n, end = C.localToday()) {
  return Array.from({ length: n }, (_, i) => C.addDays(end, i - (n - 1)));
}

// Date navigator used by Food / Water / Move views.
export function dateNav() {
  const today = C.localToday();
  return `<div class="datenav">
    <button class="icon-btn" data-action="shiftDate" data-arg="-1" aria-label="${esc(t('prev_day'))}">‹</button>
    <label class="datepick"><span>${esc(dateLabel(S.date))}</span>
      <input type="date" value="${S.date}" max="${today}" data-action-change="pickDate" aria-label="${esc(t('pick_date'))}"></label>
    <button class="icon-btn" data-action="shiftDate" data-arg="1" ${S.date >= today ? 'disabled' : ''} aria-label="${esc(t('next_day'))}">›</button>
  </div>`;
}
actions.shiftDate = (el) => {
  const nd = C.addDays(S.date, Number(el.dataset.arg));
  if (nd <= C.localToday()) { S.date = nd; rerender(); }
};
actions.pickDate = (el) => { if (el.value && el.value <= C.localToday()) { S.date = el.value; rerender(); } };

export function progressBar(value, target, cls = '') {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  const over = target > 0 && value > target * 1.0001;
  return `<div class="bar ${cls}${over ? ' over' : ''}" role="progressbar" aria-valuenow="${Math.round(value)}" aria-valuemax="${Math.round(target || 0)}"><i style="width:${pct.toFixed(1)}%"></i></div>`;
}

export function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2400);
}

// ----- modal + live-input registries (filled by view modules) -----
export const inputs = {};   // data-live handlers: (el) => void, no full re-render
export const modals = {};   // modal renderers by S.modal.type: () => html
export function openModal(m) { S.modal = m; rerender(); setTimeout(() => { const f = document.querySelector('.modal [autofocus], .modal input:not([type=hidden])'); if (f && m.focus !== false) f.focus(); }, 30); }
export function closeModal() { S.modal = null; rerender(); }
actions.closeModal = () => closeModal();
