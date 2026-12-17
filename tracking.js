// Phase 5 (part): water, steps (manual until Health Connect companion exists), weight management.
import * as C from './calc.js';
import { t } from './i18n.js';
import { S, actions, forms, modals, esc, fmt, num, rerender, uid, putRecord, delRecord, savePrefs, waterFor, waterGoal, stepsFor, stepGoal,
  getPlan, dateNav, progressBar, openModal, closeModal, toast, lastDays, dayLetter, weightsSorted, latestWeight, fmtDate, dateLabel } from './state.js';
import { barChart, lineChart, ring } from './charts.js';

const closeBtn = () => `<button class="icon-btn" data-action="closeModal" aria-label="${esc(t('close'))}">✕</button>`;

// ================= WATER =================
export function renderWater() {
  const goal = waterGoal(), now = waterFor(S.date);
  const entries = S.water.filter((w) => w.date === S.date).sort((a, b) => b.ts - a.ts);
  const days7 = lastDays(7);
  const vals = days7.map((d) => waterFor(d));
  const avg = vals.reduce((a, b) => a + b, 0) / 7;
  const quick = [100, 150, 200, 250, 500].map((ml) => `<button class="btn" data-action="addWater" data-arg="${ml}">＋${ml}<small> ml</small></button>`).join('');
  const list = entries.map((w) => `<button class="entry" data-action="editWater" data-arg="${esc(w.id)}"><span class="e-name">${esc(new Date(w.ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }))}</span><b>${fmt(w.ml)} <small>ml</small></b></button>`).join('');
  return `<div class="view-h"><h1>${esc(t('nav_water'))}</h1></div>${dateNav()}
  <section class="card hero-water">${ring({ value: now, max: goal || 0, big: fmt(now), small: goal ? `/ ${fmt(goal)} ml` : 'ml' })}
    <div class="hero-side"><div class="kv"><span>${esc(t('hydration_goal'))}</span><b>${goal ? fmt(goal) : '—'} <small>ml</small></b></div>
      <button class="btn small" data-action="editWaterGoal">${esc(t('change_goal'))}</button></div></section>
  <section class="card"><h3>${esc(t('quick_add'))}</h3><div class="row wrap">${quick}</div>
    <form class="row" data-form="waterCustom"><input name="ml" type="number" inputmode="numeric" min="10" max="3000" step="10" placeholder="ml" aria-label="ml"><button class="btn primary" type="submit">${esc(t('add'))}</button></form></section>
  <section class="card"><h3>${esc(t('entries'))}</h3>${list || `<p class="empty">${esc(t('nothing_logged'))}</p>`}</section>
  <section class="card"><div class="card-h"><h3>${esc(t('weekly_hydration'))}</h3><span class="muted small">${esc(t('avg_per_day', { v: fmt(avg) }))}</span></div>
    ${barChart({ bars: days7.map((d, i) => ({ label: dayLetter(d), value: vals[i] })), target: goal, aria: t('weekly_hydration') })}</section>`;
}
async function addWater(ml) {
  if (!(ml > 0 && ml <= 5000)) { toast(t('enter_qty')); return; }
  await putRecord('water', 'water', { id: uid(), date: S.date, ml: Math.round(ml), ts: Date.now() });
  toast(t('added'));
}
actions.addWater = (el) => addWater(Number(el.dataset.arg));
forms.waterCustom = async (form) => { await addWater(num(form.ml.value)); };
actions.editWater = (el) => openModal({ type: 'editWater', id: el.dataset.arg });
modals.editWater = () => {
  const w = S.water.find((x) => x.id === S.modal.id);
  if (!w) return '';
  return `<div class="modal-h"><h2>${esc(t('edit_entry'))}</h2>${closeBtn()}</div>
    <form data-form="editWaterSubmit"><div class="field"><label><span>ml</span><input name="ml" type="number" inputmode="numeric" min="10" max="3000" step="10" value="${w.ml}"></label></div>
    <div class="row end"><button class="btn danger" type="button" data-action="deleteWater" data-arg="${esc(w.id)}">${esc(t('delete'))}</button><button class="btn primary" type="submit">${esc(t('save'))}</button></div></form>`;
};
forms.editWaterSubmit = async (form) => {
  const w = S.water.find((x) => x.id === S.modal.id), ml = num(form.ml.value);
  if (!(ml > 0)) { toast(t('enter_qty')); return; }
  await putRecord('water', 'water', { ...w, ml: Math.round(ml) }); closeModal(); toast(t('saved'));
};
actions.deleteWater = async (el) => { if (!confirm(t('confirm_delete'))) return; await delRecord('water', 'water', el.dataset.arg); closeModal(); toast(t('deleted')); };
actions.editWaterGoal = () => openModal({ type: 'waterGoal' });
modals.waterGoal = () => `<div class="modal-h"><h2>${esc(t('hydration_goal'))}</h2>${closeBtn()}</div>
  <p class="muted small">${esc(t('water_goal_note'))}</p>
  <form data-form="waterGoalSubmit"><div class="field"><label><span>ml / ${esc(t('day'))}</span><input name="ml" type="number" inputmode="numeric" min="500" max="6000" step="50" value="${waterGoal() || ''}"></label></div>
  <div class="row end"><button class="btn" type="button" data-action="waterGoalReset">${esc(t('use_suggested'))}</button><button class="btn primary" type="submit">${esc(t('save'))}</button></div></form>`;
forms.waterGoalSubmit = async (form) => {
  const ml = num(form.ml.value);
  if (!(ml >= 500 && ml <= 6000)) { toast(t('enter_qty')); return; }
  await savePrefs({ waterMl: Math.round(ml) }); closeModal(); toast(t('saved'));
};
actions.waterGoalReset = async () => { await savePrefs({ waterMl: null }); closeModal(); toast(t('saved')); };

// ================= MOVE (steps) =================
export function renderMove() {
  const p = S.profile, steps = stepsFor(S.date), goal = stepGoal();
  const dist = steps !== null && p ? C.distanceKm(steps, p.heightCm, p.sex) : null;
  const days7 = lastDays(7);
  const vals = days7.map((d) => stepsFor(d));
  const logged = vals.filter((v) => v !== null);
  const avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : null;
  return `<div class="view-h"><h1>${esc(t('nav_move'))}</h1></div>${dateNav()}
  <section class="card"><h3>${esc(t('steps'))} <i class="tag">${esc(t('manual'))}</i></h3>
    <form class="row" data-form="stepsSubmit"><input name="steps" type="number" inputmode="numeric" min="0" max="100000" step="1" placeholder="${esc(t('steps_today'))}" value="${steps ?? ''}"><button class="btn primary" type="submit">${esc(t('save'))}</button>
    ${steps !== null ? `<button class="btn danger" type="button" data-action="clearSteps">${esc(t('clear'))}</button>` : ''}</form>
    ${goal && steps !== null ? `<div class="kv"><span>${fmt(steps)} / ${fmt(goal)}</span></div>${progressBar(steps, goal, 'm-steps')}` : ''}
    <div class="stat-grid two"><div class="stat"><span>${esc(t('walking_distance'))} <i class="tag est">${esc(t('estimate'))}</i></span><b>${dist !== null ? fmt(dist, 1) : '—'}</b><small>km</small></div>
      <div class="stat"><span>${esc(t('avg_steps'))}</span><b>${avg !== null ? fmt(avg) : '—'}</b><small>${esc(t('logged_days', { n: logged.length }))}</small></div></div>
    <p class="muted small">${esc(t('dist_note'))}</p></section>
  <section class="card"><h3>${esc(t('step_goal'))}</h3><form class="row" data-form="stepGoalSubmit"><input name="goal" type="number" inputmode="numeric" min="500" max="40000" step="100" value="${goal || ''}" placeholder="${esc(t('step_goal_ph'))}"><button class="btn" type="submit">${esc(t('save'))}</button></form>
    <p class="muted small">${esc(t('step_goal_note'))}</p></section>
  <section class="card"><div class="card-h"><h3>${esc(t('steps_graph'))}</h3><span class="muted small">${esc(t('last7'))}</span></div>${barChart({ bars: days7.map((d, i) => ({ label: dayLetter(d), value: vals[i] || 0 })), target: goal, aria: t('steps_graph') })}</section>
  <section class="card"><div class="notice">${esc(t('hc_note'))}</div><div class="notice">${esc(t('workouts_soon'))}</div></section>`;
}
forms.stepsSubmit = async (form) => {
  const v = num(form.steps.value);
  if (!(v >= 0 && v <= 100000)) { toast(t('enter_qty')); return; }
  await putRecord('activity', 'activity', { id: 'a-' + S.date, date: S.date, steps: Math.round(v), source: 'manual' });
  toast(t('saved'));
};
actions.clearSteps = async () => { await delRecord('activity', 'activity', 'a-' + S.date); toast(t('deleted')); };
forms.stepGoalSubmit = async (form) => {
  const v = num(form.goal.value);
  await savePrefs({ stepGoal: v >= 500 && v <= 40000 ? Math.round(v) : null }); toast(t('saved')); rerender();
};

// ================= WEIGHT =================
export function renderWeight() {
  const p = S.profile, today = C.localToday();
  const all = weightsSorted();
  const target = p && p.targetKg ? p.targetKg : null;
  const lw = latestWeight();
  const ma = all.length ? C.movingAverage(all) : [];
  const avg = ma.length ? ma[ma.length - 1].kg : null;
  const bmiOf = (kg) => (p && p.heightCm ? C.bmi(kg, p.heightCm) : null);
  const scheme = (p && p.bmiScheme) || 'asian';

  const weeks = C.weeklyAverages(all);
  const wChange = weeks.length >= 2 ? weeks[weeks.length - 1].kg - weeks[weeks.length - 2].kg : null;
  const ref = all.filter((x) => x.date <= C.addDays(today, -30));
  const mChange = ref.length && avg !== null ? avg - C.movingAverage(all).filter((x) => x.date <= ref[ref.length - 1].date).slice(-1)[0].kg : null;
  const tr = C.trendPerWeek(all);
  const plan = getPlan();
  const rate = tr !== null ? tr : plan && plan.ok && plan.mode === 'lose' ? -plan.expectedLossPerWeek : null;
  const eta = avg !== null && target ? C.etaRange({ currentKg: avg, targetKg: target, ratePerWeek: rate, today }) : null;
  let etaText = '—';
  if (eta) etaText = eta.reached ? t('target_reached') : eta.unknown ? t('eta_unknown') : `${fmtDate(eta.from, { day: 'numeric', month: 'short', year: 'numeric' })} – ${fmtDate(eta.to, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const from = S.weightRange === 'all' ? '0000-01-01' : C.addDays(today, -S.weightRange);
  const pts = all.filter((x) => x.date >= from), maPts = ma.filter((x) => x.date >= from);
  const chart = pts.length
    ? lineChart({ aria: t('chart_weight'), hLine: target ? { y: target } : null, series: [{ cls: 'w', pts: pts.map((x) => ({ x: C.toDayNum(x.date), y: x.kg })), dots: true }, { cls: 'wa', pts: maPts.map((x) => ({ x: C.toDayNum(x.date), y: x.kg })), line: true }] })
    : `<p class="empty">${esc(t('no_weight_yet'))}</p>`;
  const range = [30, 90, 'all'].map((r) => `<button class="chip${S.weightRange === r ? ' on' : ''}" data-action="weightRange" data-arg="${r}">${esc(t('range_' + r))}</button>`).join('');
  const signed = (v, d = 1) => (v === null ? '—' : `${v > 0 ? '+' : ''}${fmt(v, d)}`);
  const rows = [...all].reverse().slice(0, 60).map((x) => {
    const b = bmiOf(x.kg);
    return `<button class="entry" data-action="editWeight" data-arg="${esc(x.id)}"><span class="e-name">${esc(fmtDate(x.date, { day: 'numeric', month: 'short', year: 'numeric' }))}<small>${b ? 'BMI ' + fmt(b, 1) + ' · ' + esc(t('bmi_' + C.bmiCategory(b, scheme))) : ''}</small></span><b>${fmt(x.kg, 1)} <small>kg</small></b></button>`;
  }).join('');
  const weekRows = weeks.slice(-4).reverse().map((w) => `<div class="kv inline"><span>${esc(fmtDate(w.week))} ${esc(t('week_of'))}</span><b>${fmt(w.kg, 1)} kg <small>(${esc(t('n_entries', { n: w.n }))})</small></b></div>`).join('');

  return `<div class="view-h"><h1>${esc(t('nav_weight'))}</h1></div>
  <section class="card"><form data-form="weightSubmit"><div class="form two">
    <div class="field"><label><span>${esc(t('date'))}</span><input name="date" type="date" value="${today}" max="${today}"></label></div>
    <div class="field"><label><span>${esc(t('weight_kg'))}</span><input name="kg" type="number" inputmode="decimal" step="0.1" min="25" max="300" value="${lw && lw.date === today ? lw.kg : ''}"></label></div></div>
    <button class="btn primary wide" type="submit">${esc(t('save_weight'))}</button></form>
    <p class="muted small">${esc(t('weight_note'))}</p></section>
  <section class="card"><div class="stat-grid">
    <div class="stat"><span>${esc(t('latest'))}</span><b>${lw ? fmt(lw.kg, 1) : '—'}</b><small>kg</small></div>
    <div class="stat"><span>${esc(t('avg7'))}</span><b>${avg !== null ? fmt(avg, 1) : '—'}</b><small>kg</small></div>
    <div class="stat"><span>${esc(t('target_weight'))}</span><b>${target ? fmt(target, 1) : '—'}</b><small>kg</small></div>
    <div class="stat"><span>BMI</span><b>${avg !== null && bmiOf(avg) ? fmt(bmiOf(avg), 1) : '—'}</b><small>${avg !== null && bmiOf(avg) ? esc(t('bmi_' + C.bmiCategory(bmiOf(avg), scheme))) : ''}</small></div>
    <div class="stat"><span>${esc(t('weekly_change'))}</span><b>${signed(wChange)}</b><small>kg</small></div>
    <div class="stat"><span>${esc(t('monthly_change'))}</span><b>${signed(mChange)}</b><small>kg</small></div></div>
    <div class="kv inline"><span>${esc(t('trend_rate'))} <i class="tag est">${esc(t('estimate'))}</i></span><b>${tr !== null ? signed(tr, 2) + ' kg/' + esc(t('wk')) : esc(t('trend_need_more'))}</b></div>
    <div class="kv inline"><span>${esc(t('eta'))} <i class="tag est">${esc(t('estimate'))}</i></span><b>${esc(etaText)}</b></div>
    ${eta && !eta.reached && !eta.unknown ? `<p class="muted small">${esc(tr !== null ? t('eta_from_trend') : t('eta_from_plan'))}</p>` : ''}</section>
  <section class="card"><div class="card-h"><h3>${esc(t('weight_graph'))}</h3></div><div class="chips">${range}</div>${chart}
    <div class="legend"><span class="lg w"></span>${esc(t('legend_daily'))} <span class="lg wa"></span>${esc(t('legend_avg'))}</div></section>
  ${weekRows ? `<section class="card"><h3>${esc(t('weekly_averages'))}</h3>${weekRows}</section>` : ''}
  <section class="card"><h3>${esc(t('history'))}</h3>${rows || `<p class="empty">${esc(t('no_weight_yet'))}</p>`}</section>`;
}
actions.weightRange = (el) => { S.weightRange = el.dataset.arg === 'all' ? 'all' : Number(el.dataset.arg); rerender(); };
forms.weightSubmit = async (form) => {
  const kg = num(form.kg.value), date = form.date.value;
  if (!(kg >= 25 && kg <= 300) || !date || date > C.localToday()) { toast(t('enter_qty')); return; }
  await putRecord('weights', 'weights', { id: 'w-' + date, date, kg: Math.round(kg * 10) / 10, source: 'manual' });
  toast(t('saved'));
};
actions.editWeight = (el) => openModal({ type: 'editWeight', id: el.dataset.arg });
modals.editWeight = () => {
  const w = S.weights.find((x) => x.id === S.modal.id);
  if (!w) return '';
  return `<div class="modal-h"><h2>${esc(dateLabel(w.date))}</h2>${closeBtn()}</div>
    <form data-form="editWeightSubmit"><div class="field"><label><span>${esc(t('weight_kg'))}</span><input name="kg" type="number" inputmode="decimal" step="0.1" min="25" max="300" value="${w.kg}"></label></div>
    <div class="row end"><button class="btn danger" type="button" data-action="deleteWeight" data-arg="${esc(w.id)}">${esc(t('delete'))}</button><button class="btn primary" type="submit">${esc(t('save'))}</button></div></form>`;
};
forms.editWeightSubmit = async (form) => {
  const w = S.weights.find((x) => x.id === S.modal.id), kg = num(form.kg.value);
  if (!(kg >= 25 && kg <= 300)) { toast(t('enter_qty')); return; }
  await putRecord('weights', 'weights', { ...w, kg: Math.round(kg * 10) / 10 }); closeModal(); toast(t('saved'));
};
actions.deleteWeight = async (el) => { if (!confirm(t('confirm_delete'))) return; await delRecord('weights', 'weights', el.dataset.arg); closeModal(); toast(t('deleted')); };
