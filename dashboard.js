// Phase 2: dashboard. Every number is either user-entered, calculated from user data, or labelled as an estimate.
import * as C from './calc.js';
import { t } from './i18n.js';
import { S, actions, esc, fmt, getPlan, totalsFor, logsFor, waterFor, waterGoal, stepsFor, stepGoal, streak, lastDays, dayLetter,
  latestWeight, weightsSorted, progressBar, rerender } from './state.js';
import { barChart, lineChart, ring } from './charts.js';

const est = () => `<i class="tag est">${esc(t('estimate'))}</i>`;
const meas = () => `<i class="tag">${esc(t('manual'))}</i>`;

function insights(plan, today) {
  const out = [];
  const hr = new Date().getHours();
  const tot = totalsFor(today);
  if (!logsFor(today).length) out.push(t('ins_log_first'));
  else if (plan && plan.ok) {
    if (tot.k > plan.calories * 1.15) out.push(t('ins_over', { over: fmt(tot.k - plan.calories) }));
    if (hr >= 15 && tot.p < plan.protein * 0.4) out.push(t('ins_protein_low', { p: fmt(tot.p), goal: plan.protein }));
  }
  const wg = waterGoal();
  if (wg && hr >= 14 && waterFor(today) < wg * 0.4) out.push(t('ins_water_low', { ml: fmt(waterFor(today)), goal: fmt(wg) }));
  const tr = C.trendPerWeek(S.weights);
  if (tr === null) out.push(t('ins_trend_none'));
  else out.push(t(tr < -0.05 ? 'ins_trend_down' : tr > 0.05 ? 'ins_trend_up' : 'ins_trend_flat', { v: fmt(Math.abs(tr), 2), n: S.weights.length }));
  return out.slice(0, 4);
}

function greeting() {
  const h = new Date().getHours();
  const g = h < 12 ? 'greet_morning' : h < 17 ? 'greet_afternoon' : 'greet_evening';
  const name = S.profile && S.profile.name ? `, ${S.profile.name}` : '';
  return t(g) + name;
}

export function renderDashboard() {
  const today = C.localToday();
  const plan = getPlan();
  const tot = totalsFor(today);
  const p = S.profile;
  const lw = latestWeight();
  const ma = weightsSorted().length ? C.movingAverage(weightsSorted()) : [];
  const avg = ma.length ? ma[ma.length - 1].kg : null;
  const target = p && p.targetKg ? p.targetKg : null;
  const steps = stepsFor(today);
  const wGoal = waterGoal();
  const wNow = waterFor(today);
  const sGoal = stepGoal();
  const hasPlan = plan && plan.ok;
  const remaining = hasPlan ? plan.calories - tot.k : null;

  // Hero: calories
  const hero = `<section class="card hero">
    <div class="hero-ring">${ring({ value: tot.k, max: hasPlan ? plan.calories : 0, big: hasPlan ? fmt(Math.abs(remaining)) : fmt(tot.k), small: hasPlan ? t(remaining >= 0 ? 'kcal_left' : 'kcal_over') : t('kcal_eaten'), over: hasPlan && remaining < 0 })}</div>
    <div class="hero-side">
      <div class="kv"><span>${esc(t('todays_calories'))} ${est()}</span><b>${fmt(tot.k)} <small>kcal</small></b></div>
      <div class="kv"><span>${esc(t('daily_target'))}</span><b>${hasPlan ? fmt(plan.calories) : '—'} <small>kcal</small></b></div>
      <div class="kv"><span>${esc(t('calories_remaining'))}</span><b>${hasPlan ? fmt(remaining) : '—'} <small>kcal</small></b></div>
    </div>
    <div class="macro-mini">
      ${[['protein', tot.p, hasPlan && plan.protein], ['carbs', tot.c, hasPlan && plan.carbs], ['fat', tot.f, hasPlan && plan.fat], ['fibre', tot.fb, hasPlan && plan.fiber]].map(([k, v, g]) =>
        `<div><span>${esc(t(k))} <b>${fmt(v)}${g ? ' / ' + g : ''} g</b></span>${progressBar(v, g || 0, 'm-' + k)}</div>`).join('')}
    </div>
    <button class="btn primary wide" data-action="nav" data-arg="food">${esc(t('log_food'))}</button>
  </section>`;

  const card = (cls, title, value, sub, extra = '', nav = '') =>
    `<button class="card tile ${cls}" ${nav ? `data-action="nav" data-arg="${nav}"` : 'tabindex="-1"'}><span class="tile-t">${esc(title)}</span><b class="tile-v">${value}</b><span class="tile-s">${sub}</span>${extra}</button>`;

  const toGo = lw && target ? Math.max(0, (avg ?? lw.kg) - target) : null;
  const dist = steps !== null && p && p.heightCm ? C.distanceKm(steps, p.heightCm, p.sex) : null;
  const tiles = [
    card('t-weight', t('current_weight'), lw ? `${fmt(lw.kg, 1)} <small>kg</small>` : '—', lw ? `${esc(t('avg7'))}: ${fmt(avg, 1)} kg` : esc(t('log_weight_hint')), '', 'weight'),
    card('t-target', t('target_weight'), target ? `${fmt(target, 1)} <small>kg</small>` : '—', toGo !== null ? `${esc(t('to_go', { kg: fmt(toGo, 1) }))}` : esc(t('set_target_hint')), '', 'weight'),
    card('t-burn', t('calories_burned'), hasPlan ? `~${fmt(plan.tdee)} <small>kcal</small>` : '—', `${esc(t('burn_note'))} ${est()}`, '', 'move'),
    card('t-steps', t('steps'), steps !== null ? fmt(steps) : '—', steps !== null ? (sGoal ? `${esc(t('goal'))}: ${fmt(sGoal)} ${meas()}` : meas()) : esc(t('steps_hint')),
      sGoal && steps !== null ? progressBar(steps, sGoal, 'm-steps') : '', 'move'),
    card('t-dist', t('walking_distance'), dist !== null ? `${fmt(dist, 1)} <small>km</small>` : '—', dist !== null ? est() : esc(t('dist_hint')), '', 'move'),
    card('t-water', t('water'), `${fmt(wNow)} <small>/ ${wGoal ? fmt(wGoal) : '—'} ml</small>`, wGoal ? `${Math.round(Math.min(100, (wNow / wGoal) * 100))}%` : '', wGoal ? progressBar(wNow, wGoal, 'm-water') : '', 'water'),
    card('t-protein', t('protein'), `${fmt(tot.p)} <small>/ ${hasPlan ? plan.protein : '—'} g</small>`, est(), hasPlan ? progressBar(tot.p, plan.protein, 'm-protein') : '', 'food'),
    card('t-workout', t('todays_workout'), '—', esc(t('workout_soon')), '', '')
  ].join('');

  // Charts
  const days7 = lastDays(7);
  const calBars = days7.map((d) => ({ label: dayLetter(d), value: logsFor(d).length ? Math.round(totalsFor(d).k) : 0 }));
  const stepBars = days7.map((d) => ({ label: dayLetter(d), value: stepsFor(d) || 0 }));
  const wAll = weightsSorted().filter((x) => x.date >= C.addDays(today, -30));
  const maAll = C.movingAverage(weightsSorted()).filter((x) => x.date >= C.addDays(today, -30));
  const weightChart = wAll.length
    ? lineChart({ aria: t('chart_weight'), hLine: target ? { y: target } : null, series: [
      { cls: 'w', pts: wAll.map((x) => ({ x: C.toDayNum(x.date), y: x.kg })), dots: true },
      { cls: 'wa', pts: maAll.map((x) => ({ x: C.toDayNum(x.date), y: x.kg })), line: true }] })
    : `<p class="empty">${esc(t('no_weight_yet'))}</p>`;

  const ins = insights(plan, today).map((x) => `<li>${esc(x)}</li>`).join('');

  return `<div class="greet"><h1>${esc(greeting())}</h1><p class="muted">${esc(C.localToday() && new Intl.DateTimeFormat(document.documentElement.lang === 'gu' ? 'gu-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()))}</p></div>
  ${hero}
  <div class="grid2">${tiles}</div>
  <section class="card"><div class="card-h"><h3>${esc(t('ai_insights'))}</h3><i class="tag">${esc(t('rule_based'))}</i></div><ul class="insights">${ins}</ul>
    <p class="muted small">${esc(t('ai_coach_soon'))}</p></section>
  <section class="card"><div class="card-h"><h3>${esc(t('streak'))}</h3></div><div class="streak"><b>${streak()}</b><span>${esc(t('days'))}</span></div><p class="muted small">${esc(t('streak_note'))}</p></section>
  <section class="card"><div class="card-h"><h3>${esc(t('calorie_graph'))}</h3><span class="muted small">${esc(t('last7'))}</span></div>${barChart({ bars: calBars, target: hasPlan ? plan.calories : null, aria: t('calorie_graph') })}</section>
  <section class="card"><div class="card-h"><h3>${esc(t('steps_graph'))}</h3><span class="muted small">${esc(t('last7'))}</span></div>${barChart({ bars: stepBars, target: sGoal, aria: t('steps_graph') })}</section>
  <section class="card"><div class="card-h"><h3>${esc(t('weight_graph'))}</h3><span class="muted small">${esc(t('last30'))}</span></div>${weightChart}
    <div class="legend"><span class="lg w"></span>${esc(t('legend_daily'))} <span class="lg wa"></span>${esc(t('legend_avg'))}</div></section>`;
}

actions.nav = (el) => { S.view = el.dataset.arg; rerender(); window.scrollTo(0, 0); };
