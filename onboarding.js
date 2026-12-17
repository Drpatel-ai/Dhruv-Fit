// Phase 3: progressive onboarding. Nothing is pre-filled or invented; optional fields can stay empty.
import * as C from './calc.js';
import { t, hasKey, setLang, getLang } from './i18n.js';
import { S, actions, esc, fmt, num, rerender, saveProfile, savePrefs, putRecord, latestWeight, toast } from './state.js';

const OPT = {
  sex: ['male', 'female', 'other'],
  activity: ['sedentary', 'light', 'moderate', 'active', 'very_active'],
  pregnant: ['no', 'yes', 'na'],
  walkHabit: ['rarely', 'some', 'most', 'daily'],
  experience: ['none', 'beginner', 'intermediate', 'advanced'],
  workoutTime: ['morning', 'afternoon', 'evening', 'flexible'],
  equipment: ['none', 'mat', 'dumbbells', 'bands', 'rope', 'treadmill', 'stairs']
};

const N = (k, min, max, step, req) => ({ k, type: 'number', min, max, step, req });
const STEPS = [
  { id: 'welcome' },
  { id: 'basics', fields: [
    { k: 'name', type: 'text' }, N('age', 10, 100, 1, true), { k: 'sex', type: 'select', req: true, rerender: true },
    N('heightCm', 100, 250, 0.5, true), N('weightKg', 25, 300, 0.1, true), N('targetKg', 25, 300, 0.1),
    N('waistCm', 40, 200, 0.5), { k: 'location', type: 'text' }, { k: 'routine', type: 'textarea' }] },
  { id: 'health', fields: [
    { k: 'conditions', type: 'textarea' }, { k: 'meds', type: 'textarea' }, { k: 'injuries', type: 'textarea' },
    { k: 'allergies', type: 'textarea' }, N('sleepHours', 2, 14, 0.5), { k: 'pregnant', type: 'select', when: (d) => d.sex && d.sex !== 'male' },
    { k: 'activity', type: 'select', req: true }] },
  { id: 'fitness', fields: [
    N('stepsPerDay', 0, 60000, 100), { k: 'walkHabit', type: 'select' }, { k: 'experience', type: 'select' },
    { k: 'equipment', type: 'chips' }, N('workoutMin', 5, 180, 5), { k: 'workoutTime', type: 'select' }] },
  { id: 'diet', fields: [
    { k: 'otherAvoid', type: 'textarea' }, { k: 'mealBreakfast', type: 'time' }, { k: 'mealLunch', type: 'time' }, { k: 'mealDinner', type: 'time' },
    { k: 'typBreakfast', type: 'text' }, { k: 'typLunch', type: 'text' }, { k: 'typDinner', type: 'text' }, { k: 'typSnacks', type: 'text' },
    N('teaCups', 0, 20, 1), N('waterL', 0, 10, 0.1)] },
  { id: 'review' }
];

function fieldHtml(f, d) {
  const v = d[f.k];
  const label = t('f_' + f.k) + (f.req ? ' *' : '');
  const hint = hasKey('h_' + f.k) ? `<small>${esc(t('h_' + f.k))}</small>` : '';
  const err = S.ob.errors.includes(f.k) ? ' invalid' : '';
  const val = v === undefined || v === null || Number.isNaN(v) ? '' : esc(v);
  let control = '';
  if (f.type === 'number') {
    control = `<div class="inp"><input type="number" inputmode="decimal" data-ob="${f.k}" data-type="number" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${val}">${hasKey('u_' + f.k) ? `<em>${esc(t('u_' + f.k))}</em>` : ''}</div>`;
  } else if (f.type === 'select') {
    const opts = OPT[f.k].map((o) => `<option value="${o}" ${v === o ? 'selected' : ''}>${esc(t(`o_${f.k}_${o}`))}</option>`).join('');
    control = `<select data-ob="${f.k}" ${f.rerender ? 'data-rerender="1"' : ''}><option value="" ${v ? '' : 'selected'}>${esc(t('choose'))}</option>${opts}</select>`;
  } else if (f.type === 'textarea') {
    control = `<textarea rows="2" data-ob="${f.k}">${esc(v || '')}</textarea>`;
  } else if (f.type === 'time') {
    control = `<input type="time" data-ob="${f.k}" value="${esc(v || '')}">`;
  } else if (f.type === 'chips') {
    const cur = Array.isArray(v) ? v : [];
    control = `<div class="chips">${OPT[f.k].map((o) => `<button type="button" class="chip${cur.includes(o) ? ' on' : ''}" data-action="obChip" data-key="${f.k}" data-arg="${o}">${esc(t(`o_${f.k}_${o}`))}</button>`).join('')}</div>`;
  } else {
    control = `<input type="text" data-ob="${f.k}" value="${val}" autocomplete="off">`;
  }
  return `<div class="field${err}"><label><span>${esc(label)}</span>${f.type === 'chips' ? '' : control}</label>${f.type === 'chips' ? control : ''}${hint}</div>`;
}

function intro() {
  return `<section class="card hero-intro">
    <h1>${esc(t('ob_welcome_title'))}</h1>
    <p>${esc(t('ob_welcome_body'))}</p>
    <div class="locked-chips"><span>🔒 ${esc(t('diet_veg'))}</span><span>🔒 ${esc(t('diet_noonion'))}</span><span>🔒 ${esc(t('diet_nogarlic'))}</span></div>
    <p class="muted">${esc(t('ob_privacy'))}</p>
    <div class="row"><span>${esc(t('language'))}</span>
      <div class="seg"><button class="${getLang() === 'en' ? 'on' : ''}" data-action="setLang" data-arg="en">English</button><button class="${getLang() === 'gu' ? 'on' : ''}" data-action="setLang" data-arg="gu">ગુજરાતી</button></div></div>
    <button class="btn primary big" data-action="obNext">${esc(t('ob_start'))}</button>
  </section>`;
}

function profileFromDraft() {
  const d = { ...S.ob.data };
  return d;
}

function review() {
  const d = profileFromDraft();
  const plan = C.computePlan({ ...d, pace: d.pace || 0.5, bmiScheme: d.bmiScheme || 'asian' });
  const pace = d.pace || 0.5, scheme = d.bmiScheme || 'asian';
  let body = '';
  if (!plan.ok) {
    const keys = plan.missing || plan.invalid || [];
    body = `<div class="notice warn"><b>${esc(t('ob_missing'))}</b><br>${keys.map((k) => esc(t('f_' + k))).join(', ')}</div>
      <button class="btn" data-action="obBack">${esc(t('back'))}</button>`;
  } else {
    const warnList = plan.warnings.map((w) => `<div class="notice warn">${esc(t('w_' + w, { min: fmt(plan.minHealthyWeightKg, 1), cal: plan.calories }))}</div>`).join('');
    const cond = (d.conditions || '').trim() ? `<div class="notice warn">${esc(t('w_conditions'))}</div>` : '';
    const catName = t('bmi_' + plan.bmiCategory);
    const explain = [
      t('exp_bmi', { bmi: fmt(plan.bmi, 1), cat: catName, scheme: t('scheme_' + scheme) }),
      t('exp_bmr', { bmr: fmt(plan.bmr) }) + (plan.sexUsed === 'other' ? ' ' + t('exp_bmr_other') : ''),
      t('exp_tdee', { tdee: fmt(plan.tdee), f: plan.activityFactor }),
      plan.mode === 'lose'
        ? t('exp_target_lose', { cal: fmt(plan.calories), def: fmt(plan.deficit), loss: fmt(plan.expectedLossPerWeek, 2), min: fmt(plan.minCalories) })
        : t('exp_target_maintain', { cal: fmt(plan.calories) }),
      t('exp_macros', { p: plan.protein, f: plan.fat, c: plan.carbs, fb: plan.fiber }),
      t('exp_water', { ml: fmt(plan.waterMl) })
    ];
    const paceChips = [0.25, 0.5, 0.75].map((p) => `<button class="chip${pace === p ? ' on' : ''}" data-action="obPace" data-arg="${p}">${esc(t('pace_' + p))}</button>`).join('');
    const schemeChips = ['asian', 'intl'].map((s) => `<button class="chip${scheme === s ? ' on' : ''}" data-action="obScheme" data-arg="${s}">${esc(t('scheme_' + s))}</button>`).join('');
    body = `${warnList}${cond}
      <div class="stat-grid">
        <div class="stat"><span>${esc(t('bmi'))}</span><b>${fmt(plan.bmi, 1)}</b><small>${esc(catName)}</small></div>
        <div class="stat"><span>${esc(t('bmr'))}</span><b>${fmt(plan.bmr)}</b><small>kcal</small></div>
        <div class="stat"><span>${esc(t('tdee'))}</span><b>${fmt(plan.tdee)}</b><small>kcal</small></div>
        <div class="stat accent"><span>${esc(t('daily_target'))}</span><b>${fmt(plan.calories)}</b><small>kcal · ${esc(plan.mode === 'lose' ? t('mode_lose') : t('mode_maintain'))}</small></div>
        <div class="stat"><span>${esc(t('protein'))}</span><b>${plan.protein}</b><small>g</small></div>
        <div class="stat"><span>${esc(t('carbs'))}</span><b>${plan.carbs}</b><small>g</small></div>
        <div class="stat"><span>${esc(t('fat'))}</span><b>${plan.fat}</b><small>g</small></div>
        <div class="stat"><span>${esc(t('fibre'))}</span><b>${plan.fiber}</b><small>g</small></div>
      </div>
      <p class="muted">${esc(t('estimates_note'))}</p>
      <h3>${esc(t('ob_pace'))}</h3><div class="chips">${paceChips}</div>
      <h3>${esc(t('ob_scheme'))}</h3><div class="chips">${schemeChips}</div>
      <h3>${esc(t('ob_how'))}</h3><ul class="explain">${explain.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="notice">${esc(t('medical_note'))}</div>
      <div class="row end"><button class="btn" data-action="obBack">${esc(t('back'))}</button><button class="btn primary" data-action="obFinish">${esc(t('ob_confirm'))}</button></div>`;
  }
  return `<section class="card"><h2>${esc(t('ob_step_review'))}</h2>${body}</section>`;
}

export function renderOnboarding() {
  const i = S.ob.step, step = STEPS[i];
  const bar = `<div class="stepper"><span>${esc(t('ob_progress', { n: i + 1, total: STEPS.length }))}</span><div class="bar"><i style="width:${((i + 1) / STEPS.length) * 100}%"></i></div></div>`;
  if (step.id === 'welcome') return bar + intro();
  if (step.id === 'review') return bar + review();
  const d = S.ob.data;
  const fields = step.fields.filter((f) => !f.when || f.when(d)).map((f) => fieldHtml(f, d)).join('');
  const lock = step.id === 'diet'
    ? `<div class="locked-chips"><span>🔒 ${esc(t('diet_veg'))}</span><span>🔒 ${esc(t('diet_noonion'))}</span><span>🔒 ${esc(t('diet_nogarlic'))}</span></div>` : '';
  const err = S.ob.errors.length ? `<div class="notice warn">${esc(t('err_fix'))}</div>` : '';
  return `${bar}<section class="card"><h2>${esc(t('ob_step_' + step.id))}</h2><p class="muted">${esc(t('ob_hint_' + step.id))}</p>${lock}${err}
    <div class="form">${fields}</div>
    <div class="row end"><button class="btn" data-action="obBack">${esc(t('back'))}</button><button class="btn primary" data-action="obNext">${esc(t('next'))}</button></div></section>`;
}

function validate(step) {
  const bad = [];
  const d = S.ob.data;
  for (const f of step.fields || []) {
    if (f.when && !f.when(d)) continue;
    const v = d[f.k];
    const empty = v === undefined || v === null || v === '' || Number.isNaN(v);
    if (f.req && empty) bad.push(f.k);
    else if (f.type === 'number' && !empty && (v < f.min || v > f.max)) bad.push(f.k);
  }
  return bad;
}

async function saveDraft() {
  const d = { ...S.ob.data };
  if (d.waterL !== undefined && !Number.isNaN(d.waterL)) d.waterMlNow = Math.round(d.waterL * 1000);
  await saveProfile({ ...d, onboardingDone: !!(S.profile && S.profile.onboardingDone), obStep: S.ob.step });
}

actions.obStart = () => { S.ob.step = 1; rerender(); };
actions.obNext = async () => {
  const step = STEPS[S.ob.step];
  S.ob.errors = validate(step);
  if (S.ob.errors.length) { rerender(); return; }
  if (S.ob.step < STEPS.length - 1) {
    S.ob.step += 1;
    await saveDraft();
  }
  rerender(); window.scrollTo(0, 0);
};
actions.obBack = () => {
  S.ob.errors = [];
  const editing = !!(S.profile && S.profile.onboardingDone);
  if (S.ob.step > (editing ? 1 : 0)) S.ob.step -= 1;
  else if (editing) { S.view = 'settings'; S.ob = { step: 0, data: {}, errors: [] }; }
  rerender(); window.scrollTo(0, 0);
};
actions.obChip = (el) => {
  const k = el.dataset.key, v = el.dataset.arg;
  const cur = Array.isArray(S.ob.data[k]) ? [...S.ob.data[k]] : [];
  const i = cur.indexOf(v);
  if (i >= 0) cur.splice(i, 1); else cur.push(v);
  S.ob.data[k] = cur;
  rerender();
};
actions.obPace = (el) => { S.ob.data.pace = Number(el.dataset.arg); rerender(); };
actions.obScheme = (el) => { S.ob.data.bmiScheme = el.dataset.arg; rerender(); };
actions.setLang = async (el) => {
  setLang(el.dataset.arg);
  await savePrefs({ lang: el.dataset.arg });
  rerender();
};
actions.obFinish = async () => {
  const d = { ...S.ob.data, pace: S.ob.data.pace || 0.5, bmiScheme: S.ob.data.bmiScheme || 'asian' };
  const plan = C.computePlan(d);
  if (!plan.ok) { rerender(); return; }
  const today = C.localToday();
  const lw = latestWeight();
  if (!lw || Math.abs(lw.kg - d.weightKg) > 0.049) {
    await putRecord('weights', 'weights', { id: 'w-' + today, date: today, kg: d.weightKg, source: 'manual' });
  }
  await saveProfile({ ...d, onboardingDone: true, obStep: undefined, createdAt: (S.profile && S.profile.createdAt) || new Date().toISOString() });
  S.view = 'home';
  S.ob = { step: 0, data: {}, errors: [] };
  toast(t('plan_saved'));
  rerender(); window.scrollTo(0, 0);
};

// Entry point from Settings: edit profile with saved values pre-filled.
export function startEditProfile() {
  const lw = latestWeight();
  S.ob = { step: 1, data: { ...S.profile, weightKg: lw ? lw.kg : S.profile.weightKg }, errors: [] };
  S.view = 'onboarding';
}
actions.editProfile = () => { startEditProfile(); rerender(); window.scrollTo(0, 0); };
