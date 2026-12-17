// Settings: language, plan options, my foods, data export/import/delete, honest status notes.
import * as C from './calc.js';
import { db } from './db.js';
import { t, getLang, setLang } from './i18n.js';
import { S, actions, esc, fmt, rerender, loadAll, saveProfile, savePrefs, delRecord, getPlan, toast } from './state.js';

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const toCsv = (header, rows) => [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
const stamp = () => C.localToday();

export function renderSettings() {
  const p = S.profile, plan = getPlan();
  const lang = getLang();
  const pace = (p && p.pace) || 0.5, scheme = (p && p.bmiScheme) || 'asian';
  const paceChips = [0.25, 0.5, 0.75].map((x) => `<button class="chip${pace === x ? ' on' : ''}" data-action="setPace" data-arg="${x}">${esc(t('pace_' + x))}</button>`).join('');
  const schemeChips = ['asian', 'intl'].map((s) => `<button class="chip${scheme === s ? ' on' : ''}" data-action="setScheme" data-arg="${s}">${esc(t('scheme_' + s))}</button>`).join('');
  const planInfo = plan && plan.ok
    ? `<div class="stat-grid"><div class="stat"><span>${esc(t('daily_target'))}</span><b>${fmt(plan.calories)}</b><small>kcal</small></div><div class="stat"><span>${esc(t('protein'))}</span><b>${plan.protein}</b><small>g</small></div><div class="stat"><span>${esc(t('tdee'))}</span><b>${fmt(plan.tdee)}</b><small>kcal</small></div></div>
       ${plan.warnings.map((w) => `<div class="notice warn">${esc(t('w_' + w, { min: fmt(plan.minHealthyWeightKg, 1), cal: plan.calories }))}</div>`).join('')}
       <p class="muted small">${esc(t('plan_auto_note'))}</p>` : '';
  const mine = S.customFoods.map((f) => `<div class="entry static"><span class="e-name">${esc(lang === 'gu' && f.gu ? f.gu : f.en)}${f.recipe ? ' <i class="tag">' + esc(t('recipe')) + '</i>' : ''}<small>${fmt(f.n.k)} kcal / 100 g</small></span><button class="icon-btn" data-action="deleteCustomFood" data-arg="${esc(f.id)}" aria-label="${esc(t('delete'))}">🗑</button></div>`).join('');

  return `<div class="view-h"><h1>${esc(t('settings'))}</h1></div>
  <section class="card"><h3>${esc(t('language'))}</h3><div class="seg"><button class="${lang === 'en' ? 'on' : ''}" data-action="setLang" data-arg="en">English</button><button class="${lang === 'gu' ? 'on' : ''}" data-action="setLang" data-arg="gu">ગુજરાતી</button></div></section>
  <section class="card"><h3>${esc(t('my_plan'))}</h3>${planInfo}
    <h4>${esc(t('ob_pace'))}</h4><div class="chips">${paceChips}</div><h4>${esc(t('ob_scheme'))}</h4><div class="chips">${schemeChips}</div>
    <button class="btn wide" data-action="editProfile">${esc(t('edit_profile'))}</button></section>
  <section class="card"><h3>${esc(t('diet_rules'))}</h3><div class="locked-chips"><span>🔒 ${esc(t('diet_veg'))}</span><span>🔒 ${esc(t('diet_noonion'))}</span><span>🔒 ${esc(t('diet_nogarlic'))}</span></div>
    ${p && p.otherAvoid ? `<p class="muted small">${esc(t('f_otherAvoid'))}: ${esc(p.otherAvoid)}</p>` : ''}</section>
  ${mine ? `<section class="card"><h3>${esc(t('my_foods'))}</h3>${mine}</section>` : ''}
  <section class="card"><h3>${esc(t('your_data'))}</h3><p class="muted small">${esc(t('data_local_note'))}</p>
    <div class="row wrap"><button class="btn" data-action="exportJson">${esc(t('export_json'))}</button>
    <button class="btn" data-action="exportCsv" data-arg="food">CSV · ${esc(t('nav_food'))}</button><button class="btn" data-action="exportCsv" data-arg="weight">CSV · ${esc(t('nav_weight'))}</button>
    <button class="btn" data-action="exportCsv" data-arg="water">CSV · ${esc(t('nav_water'))}</button><button class="btn" data-action="exportCsv" data-arg="steps">CSV · ${esc(t('steps'))}</button></div>
    <label class="btn">${esc(t('import_json'))}<input type="file" accept="application/json,.json" data-action-change="importJson" hidden></label>
    <button class="btn danger wide" data-action="deleteAll">${esc(t('delete_all'))}</button></section>
  <section class="card"><h3>${esc(t('about'))}</h3><p class="muted small">${esc(t('about_status'))}</p><p class="muted small">${esc(t('medical_note'))}</p></section>`;
}

actions.setPace = async (el) => { await saveProfile({ ...S.profile, pace: Number(el.dataset.arg) }); };
actions.setScheme = async (el) => { await saveProfile({ ...S.profile, bmiScheme: el.dataset.arg }); };
actions.deleteCustomFood = async (el) => {
  if (!confirm(t('confirm_delete'))) return;
  await delRecord('customfoods', 'customFoods', el.dataset.arg);
};
actions.exportJson = async () => { download(`myfit-ai-${stamp()}.json`, JSON.stringify(await db.exportAll(), null, 1), 'application/json'); };
actions.exportCsv = (el) => {
  const k = el.dataset.arg;
  let csv = '';
  if (k === 'food') csv = toCsv(['date', 'meal', 'name', 'quantity', 'unit', 'grams', 'kcal_estimate', 'protein_g', 'carbs_g', 'fat_g', 'fibre_g'],
    [...S.foodlogs].sort((a, b) => a.date.localeCompare(b.date)).map((l) => [l.date, l.meal, l.en, l.qty, l.unit, Math.round(l.grams), Math.round(l.n.k), l.n.p.toFixed(1), l.n.c.toFixed(1), l.n.f.toFixed(1), l.n.fb.toFixed(1)]));
  if (k === 'weight') csv = toCsv(['date', 'kg', 'source'], C.sortEntries(S.weights).map((w) => [w.date, w.kg, w.source]));
  if (k === 'water') csv = toCsv(['date', 'ml', 'time'], [...S.water].sort((a, b) => a.ts - b.ts).map((w) => [w.date, w.ml, new Date(w.ts).toISOString()]));
  if (k === 'steps') csv = toCsv(['date', 'steps', 'source'], [...S.activity].sort((a, b) => a.date.localeCompare(b.date)).map((a) => [a.date, a.steps, a.source]));
  download(`myfit-${k}-${stamp()}.csv`, '﻿' + csv, 'text/csv');
};
actions.importJson = async (el) => {
  const file = el.files && el.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'MyFit AI') throw new Error('bad file');
    await db.importAll(data); await loadAll(); toast(t('imported'));
  } catch (e) { toast(t('import_failed')); }
  rerender();
};
actions.deleteAll = async () => {
  if ((prompt(t('type_delete')) || '').trim().toUpperCase() !== 'DELETE') return;
  await db.clearAll();
  try { localStorage.removeItem('myfit-lang'); } catch (e) { /* ignore */ }
  await loadAll();
  S.view = 'onboarding'; S.ob = { step: 0, data: {}, errors: [] };
  toast(t('deleted'));
};
