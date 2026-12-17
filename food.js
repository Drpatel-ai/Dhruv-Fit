// Phase 4: food logging, custom foods, recipes. Nutrition values are always shown as estimates.
import * as C from './calc.js';
import { t, getLang } from './i18n.js';
import { UNIT_ORDER, gramsFor, nutrientsFor, sumN, foodName, searchFoods, mentionsOnionGarlic } from './foods.js';
import { S, actions, forms, inputs, modals, MEALS, esc, fmt, num, rerender, uid, putRecord, delRecord, logsFor, totalsFor, allFoods, foodById,
  getPlan, dateNav, progressBar, openModal, closeModal, toast } from './state.js';

const mealIcon = { breakfast: '🌅', lunch: '🍛', dinner: '🌙', snacks: '🥜' };
const nm = (x) => (getLang() === 'gu' && x.gu ? x.gu : x.en);
const unitsOf = (portions) => ['g', ...UNIT_ORDER.filter((u) => u !== 'g' && portions && portions[u]), ...Object.keys(portions || {}).filter((u) => !UNIT_ORDER.includes(u))];
const unitLabel = (u) => t('unit_' + u);
const qtyLabel = (l) => `${fmt(l.qty, l.qty % 1 ? 1 : 0)} ${unitLabel(l.unit)}${l.unit !== 'g' ? ` · ${fmt(l.grams)} g` : ''}`;

function defaultUnit(food) {
  const u = unitsOf(food.portions).filter((x) => x !== 'g');
  return u.length ? u[0] : 'g';
}

export function renderFood() {
  const plan = getPlan(), date = S.date, tot = totalsFor(date);
  const ok = plan && plan.ok;
  const macro = (k, v, g) => `<div><span>${esc(t(k))} <b>${fmt(v)}${g ? ' / ' + g : ''} g</b></span>${progressBar(v, g || 0, 'm-' + k)}</div>`;
  const summary = `<section class="card">
    <div class="sum-row"><div><span class="muted">${esc(t('consumed'))}</span><b class="big">${fmt(tot.k)}</b> <small>kcal</small></div>
      <div><span class="muted">${esc(t('daily_target'))}</span><b class="big">${ok ? fmt(plan.calories) : '—'}</b> <small>kcal</small></div>
      <div><span class="muted">${esc(t('calories_remaining'))}</span><b class="big ${ok && plan.calories - tot.k < 0 ? 'neg' : ''}">${ok ? fmt(plan.calories - tot.k) : '—'}</b> <small>kcal</small></div></div>
    ${ok ? progressBar(tot.k, plan.calories, 'm-cal') : ''}
    <div class="macro-mini">${macro('protein', tot.p, ok && plan.protein)}${macro('carbs', tot.c, ok && plan.carbs)}${macro('fat', tot.f, ok && plan.fat)}${macro('fibre', tot.fb, ok && plan.fiber)}</div>
    <p class="muted small">${esc(t('food_estimate_note'))}</p></section>`;

  const meals = MEALS.map((m) => {
    const logs = logsFor(date).filter((l) => l.meal === m).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    const sub = sumN(logs.map((l) => l.n));
    const rows = logs.map((l) => `<button class="entry" data-action="editLog" data-arg="${esc(l.id)}">
      <span class="e-name">${esc(nm(l))}${l.warn ? ' <i class="tag warn">⚠ ' + esc(t('check_label')) + '</i>' : ''}<small>${esc(qtyLabel(l))} · P ${fmt(l.n.p, 1)} g</small></span><b>${fmt(l.n.k)} <small>kcal</small></b></button>`).join('');
    return `<section class="card meal"><div class="card-h"><h3>${mealIcon[m]} ${esc(t('meal_' + m))}</h3><span class="muted">${fmt(sub.k)} kcal</span></div>
      ${rows || `<p class="empty">${esc(t('nothing_logged'))}</p>`}
      <button class="btn small" data-action="addFood" data-arg="${m}">＋ ${esc(t('add_food'))}</button></section>`;
  }).join('');

  return `<div class="view-h"><h1>${esc(t('nav_food'))}</h1></div>${dateNav()}${summary}${meals}
    <div class="row wrap"><button class="btn" data-action="newCustomFood">${esc(t('custom_food'))}</button><button class="btn" data-action="newRecipe">${esc(t('new_recipe'))}</button></div>`;
}

// ---------- add food modal ----------
actions.addFood = (el) => openModal({ type: 'addFood', meal: el.dataset.arg, date: S.date, query: '', selected: null });

function resultRow(f) {
  const u = defaultUnit(f);
  const g = gramsFor(f, u, 1) || 100;
  const kcal = u === 'g' ? f.n.k : nutrientsFor(f, g).k;
  const per = u === 'g' ? '100 g' : `1 ${unitLabel(u)} (${fmt(g)} g)`;
  return `<button class="entry" data-action="pickFood" data-arg="${esc(f.id)}"><span class="e-name">${esc(nm(f))}${f.unknownIng ? ' <i class="tag warn">⚠ ' + esc(t('check_label')) + '</i>' : ''}${f.custom ? ' <i class="tag">' + esc(t('mine')) + '</i>' : ''}<small>${esc(getLang() === 'gu' ? f.en : f.gu || '')}</small></span>
    <b>≈ ${fmt(kcal)} <small>kcal / ${esc(per)}</small></b></button>`;
}
function resultsHtml(q) {
  const list = searchFoods(q, allFoods()).slice(0, 40);
  return list.length ? list.map(resultRow).join('') : `<p class="empty">${esc(t('no_results'))}</p>`;
}
inputs.foodSearch = (el) => {
  if (S.modal.query === el.value) return; // blur fires 'change'; don't rebuild the list under a click
  S.modal.query = el.value;
  const box = document.getElementById('food-results');
  if (box) box.innerHTML = resultsHtml(el.value);
};
actions.pickFood = (el) => {
  const f = foodById(el.dataset.arg);
  if (!f) return;
  const u = defaultUnit(f);
  Object.assign(S.modal, { selected: f.id, unit: u, qty: u === 'g' ? 100 : 1 });
  rerender();
};
actions.backToSearch = () => { S.modal.selected = null; rerender(); };

function previewHtml(food, unit, qty) {
  const g = gramsFor(food, unit, qty);
  if (!(qty > 0) || !Number.isFinite(g)) return `<span class="muted">${esc(t('enter_qty'))}</span>`;
  const n = nutrientsFor(food, g);
  return `<b>${fmt(n.k)} kcal</b> · P ${fmt(n.p, 1)} · C ${fmt(n.c, 1)} · F ${fmt(n.f, 1)} · ${esc(t('fibre'))} ${fmt(n.fb, 1)} g <i class="tag est">${esc(t('estimate'))}</i> <small>(${fmt(g)} g)</small>`;
}
inputs.foodQty = () => {
  const m = S.modal, food = foodById(m.selected);
  const q = num(document.getElementById('qty').value), u = document.getElementById('unit').value;
  m.qty = q; m.unit = u;
  const box = document.getElementById('food-preview');
  if (box && food) box.innerHTML = previewHtml(food, u, q);
};

modals.addFood = () => {
  const m = S.modal;
  const head = `<div class="modal-h"><h2>${esc(t('add_to', { meal: t('meal_' + m.meal) }))}</h2><button class="icon-btn" data-action="closeModal" aria-label="${esc(t('close'))}">✕</button></div>`;
  if (!m.selected) {
    return `${head}<input class="search" type="search" id="food-q" placeholder="${esc(t('search_food'))}" data-live="foodSearch" value="${esc(m.query)}" autocomplete="off" autofocus>
      <div id="food-results" class="results">${resultsHtml(m.query)}</div>
      <div class="row wrap"><button class="btn small" data-action="newCustomFood">${esc(t('custom_food'))}</button><button class="btn small" data-action="newRecipe">${esc(t('new_recipe'))}</button></div>`;
  }
  const f = foodById(m.selected);
  const opts = unitsOf(f.portions).map((u) => `<option value="${u}" ${u === m.unit ? 'selected' : ''}>${esc(unitLabel(u))}${u !== 'g' && f.portions[u] ? ` (${fmt(f.portions[u])} g)` : ''}</option>`).join('');
  const mealOpts = MEALS.map((x) => `<option value="${x}" ${x === m.meal ? 'selected' : ''}>${esc(t('meal_' + x))}</option>`).join('');
  return `${head}<button class="link" data-action="backToSearch">‹ ${esc(t('back_to_search'))}</button>
    <h3>${esc(nm(f))}</h3>
    ${f.unknownIng ? `<div class="notice warn">${esc(t('w_hidden_ing'))}</div>` : ''}
    <form data-form="addFoodSubmit"><div class="form two">
      <div class="field"><label><span>${esc(t('quantity'))}</span><input id="qty" name="qty" type="number" inputmode="decimal" step="0.25" min="0.25" value="${esc(m.qty)}" data-live="foodQty"></label></div>
      <div class="field"><label><span>${esc(t('unit'))}</span><select id="unit" name="unit" data-live="foodQty">${opts}</select></label></div></div>
      <div class="field"><label><span>${esc(t('meal'))}</span><select name="meal">${mealOpts}</select></label></div>
      <div id="food-preview" class="preview">${previewHtml(f, m.unit, m.qty)}</div>
      <button class="btn primary wide" type="submit">${esc(t('add'))}</button></form>`;
};

forms.addFoodSubmit = async (form) => {
  const m = S.modal, food = foodById(m.selected);
  const qty = num(form.qty.value), unit = form.unit.value, meal = form.meal.value;
  const grams = gramsFor(food, unit, qty);
  if (!(qty > 0) || !Number.isFinite(grams)) { toast(t('enter_qty')); return; }
  await putRecord('foodlogs', 'foodlogs', {
    id: uid(), date: m.date, meal, foodId: food.id, en: food.en, gu: food.gu || '', per100: food.n, portions: food.portions,
    unit, qty, grams, n: nutrientsFor(food, grams), warn: !!food.unknownIng, ts: Date.now()
  });
  S.date = m.date;
  closeModal();
  toast(t('added'));
};

// ---------- edit / delete a log ----------
actions.editLog = (el) => openModal({ type: 'editLog', id: el.dataset.arg, focus: false });
modals.editLog = () => {
  const l = S.foodlogs.find((x) => x.id === S.modal.id);
  if (!l) return '';
  const opts = unitsOf(l.portions).map((u) => `<option value="${u}" ${u === l.unit ? 'selected' : ''}>${esc(unitLabel(u))}</option>`).join('');
  const mealOpts = MEALS.map((x) => `<option value="${x}" ${x === l.meal ? 'selected' : ''}>${esc(t('meal_' + x))}</option>`).join('');
  return `<div class="modal-h"><h2>${esc(nm(l))}</h2><button class="icon-btn" data-action="closeModal" aria-label="${esc(t('close'))}">✕</button></div>
    <form data-form="editLogSubmit"><div class="form two">
      <div class="field"><label><span>${esc(t('quantity'))}</span><input name="qty" type="number" inputmode="decimal" step="0.25" min="0.25" value="${esc(l.qty)}"></label></div>
      <div class="field"><label><span>${esc(t('unit'))}</span><select name="unit">${opts}</select></label></div></div>
      <div class="field"><label><span>${esc(t('meal'))}</span><select name="meal">${mealOpts}</select></label></div>
      <div class="field"><label><span>${esc(t('date'))}</span><input name="date" type="date" value="${l.date}" max="${C.localToday()}"></label></div>
      <div class="row end"><button class="btn danger" type="button" data-action="deleteLog" data-arg="${esc(l.id)}">${esc(t('delete'))}</button><button class="btn primary" type="submit">${esc(t('save'))}</button></div></form>`;
};
forms.editLogSubmit = async (form) => {
  const l = S.foodlogs.find((x) => x.id === S.modal.id);
  const qty = num(form.qty.value), unit = form.unit.value;
  const grams = unit === 'g' ? qty : (l.portions || {})[unit] * qty;
  if (!(qty > 0) || !Number.isFinite(grams)) { toast(t('enter_qty')); return; }
  const f = { n: l.per100 };
  await putRecord('foodlogs', 'foodlogs', { ...l, qty, unit, grams, meal: form.meal.value, date: form.date.value || l.date, n: nutrientsFor(f, grams) });
  closeModal(); toast(t('saved'));
};
actions.deleteLog = async (el) => {
  if (!confirm(t('confirm_delete'))) return;
  await delRecord('foodlogs', 'foodlogs', el.dataset.arg);
  closeModal(); toast(t('deleted'));
};

// ---------- custom (manual) food ----------
actions.newCustomFood = () => openModal({ type: 'customFood', meal: (S.modal && S.modal.meal) || 'snacks', date: S.modal && S.modal.date ? S.modal.date : S.date, error: '' });
modals.customFood = () => {
  const m = S.modal;
  const nf = (k, label, req) => `<div class="field"><label><span>${esc(label)}</span><input name="${k}" type="number" inputmode="decimal" step="0.1" min="0" ${req ? 'required' : ''}></label></div>`;
  return `<div class="modal-h"><h2>${esc(t('custom_food'))}</h2><button class="icon-btn" data-action="closeModal" aria-label="${esc(t('close'))}">✕</button></div>
    <p class="muted small">${esc(t('custom_note'))}</p>${m.error ? `<div class="notice warn">${esc(m.error)}</div>` : ''}
    <form data-form="customFoodSubmit">
      <div class="field"><label><span>${esc(t('food_name_en'))} *</span><input name="en" type="text" required autocomplete="off"></label></div>
      <div class="field"><label><span>${esc(t('food_name_gu'))}</span><input name="gu" type="text" autocomplete="off"></label></div>
      <div class="form two">${nf('serving', t('serving_g'), true)}${nf('k', t('kcal_per_serving'), true)}${nf('p', t('protein_g'))}${nf('c', t('carbs_g'))}${nf('f', t('fat_g'))}${nf('fb', t('fibre_g'))}</div>
      <label class="check"><input type="checkbox" name="unknown"> ${esc(t('unknown_ingredients'))}</label>
      <button class="btn primary wide" type="submit">${esc(t('save_and_add'))}</button></form>`;
};
forms.customFoodSubmit = async (form) => {
  const en = form.en.value.trim(), gu = form.gu.value.trim();
  const serving = num(form.serving.value), k = num(form.k.value);
  if (!en || !(serving > 0) || !(k >= 0)) { toast(t('enter_qty')); return; }
  if (mentionsOnionGarlic(en + ' ' + gu) && !confirm(t('confirm_onion'))) return;
  const g = (name) => { const v = num(form[name].value); return Number.isFinite(v) ? v : 0; };
  const s = 100 / serving;
  const food = { id: 'cf-' + uid(), en, gu, aliases: [], cat: 'custom', custom: true, unknownIng: form.unknown.checked,
    n: { k: k * s, p: g('p') * s, c: g('c') * s, f: g('f') * s, fb: g('fb') * s }, portions: { serving } };
  await putRecord('customfoods', 'customFoods', food);
  openModal({ type: 'addFood', meal: S.modal.meal || 'snacks', date: S.modal.date || S.date, query: '', selected: food.id, unit: 'serving', qty: 1 });
};

// ---------- recipes ----------
function rowHtml(r, i) {
  return `<div class="rrow ${r.bad ? 'invalid' : ''}"><input data-rname list="food-names" placeholder="${esc(t('ingredient'))}" value="${esc(r.name)}" autocomplete="off">
    <input data-rgrams type="number" inputmode="decimal" min="1" step="1" placeholder="g" value="${esc(r.grams ?? '')}"><button type="button" class="icon-btn" data-action="recipeDelRow" data-arg="${i}" aria-label="${esc(t('delete'))}">✕</button></div>`;
}
function collectRows() {
  const rows = [...document.querySelectorAll('.rrow')].map((el, i) => ({ name: el.querySelector('[data-rname]').value, grams: num(el.querySelector('[data-rgrams]').value), bad: false }));
  if (S.modal && S.modal.type === 'recipe') S.modal.rows = rows;
  return rows;
}
actions.newRecipe = () => openModal({ type: 'recipe', meal: (S.modal && S.modal.meal) || 'lunch', date: S.modal && S.modal.date ? S.modal.date : S.date, rows: [{ name: '', grams: '' }, { name: '', grams: '' }], error: '' });
actions.recipeAddRow = () => { collectRows(); S.modal.rows.push({ name: '', grams: '' }); rerender(); };
actions.recipeDelRow = (el) => { collectRows(); S.modal.rows.splice(Number(el.dataset.arg), 1); if (!S.modal.rows.length) S.modal.rows.push({ name: '', grams: '' }); rerender(); };
modals.recipe = () => {
  const m = S.modal;
  const names = allFoods().flatMap((f) => [f.en, f.gu].filter(Boolean)).map((n) => `<option value="${esc(n)}">`).join('');
  return `<div class="modal-h"><h2>${esc(t('new_recipe'))}</h2><button class="icon-btn" data-action="closeModal" aria-label="${esc(t('close'))}">✕</button></div>
    <p class="muted small">${esc(t('recipe_note'))}</p>${m.error ? `<div class="notice warn">${esc(m.error)}</div>` : ''}
    <datalist id="food-names">${names}</datalist>
    <form data-form="recipeSubmit">
      <div class="field"><label><span>${esc(t('recipe_name'))} *</span><input name="en" type="text" required autocomplete="off" value="${esc(m.name || '')}"></label></div>
      <div class="field"><label><span>${esc(t('food_name_gu'))}</span><input name="gu" type="text" autocomplete="off"></label></div>
      <div class="field"><label><span>${esc(t('servings'))} *</span><input name="servings" type="number" min="1" step="1" value="${esc(m.servings || 2)}" required></label></div>
      <div id="rrows">${m.rows.map(rowHtml).join('')}</div>
      <button type="button" class="btn small" data-action="recipeAddRow">＋ ${esc(t('add_ingredient'))}</button>
      <button class="btn primary wide" type="submit">${esc(t('save_and_add'))}</button></form>`;
};
forms.recipeSubmit = async (form) => {
  const rows = collectRows();
  const en = form.en.value.trim(), gu = form.gu.value.trim(), servings = Math.max(1, Math.round(num(form.servings.value)));
  S.modal.name = en; S.modal.servings = servings;
  const items = [];
  let bad = false;
  for (const r of rows) {
    if (!r.name.trim() && !(r.grams > 0)) continue;
    const hit = searchFoods(r.name, allFoods())[0];
    if (!hit || !(r.grams > 0)) { r.bad = true; bad = true; continue; }
    items.push({ foodId: hit.id, grams: r.grams, n: nutrientsFor(hit, r.grams) });
  }
  if (bad || !items.length) { S.modal.error = t('recipe_bad'); rerender(); return; }
  if (mentionsOnionGarlic(en + ' ' + gu) && !confirm(t('confirm_onion'))) return;
  const total = sumN(items.map((i) => i.n)), grams = items.reduce((a, i) => a + i.grams, 0);
  const food = { id: 'cf-' + uid(), en, gu, aliases: [], cat: 'recipe', custom: true, recipe: true, items: items.map(({ foodId, grams: g }) => ({ foodId, grams: g })),
    unknownIng: items.some((i) => foodById(i.foodId) && foodById(i.foodId).unknownIng),
    n: { k: total.k * 100 / grams, p: total.p * 100 / grams, c: total.c * 100 / grams, f: total.f * 100 / grams, fb: total.fb * 100 / grams },
    portions: { serving: grams / servings } };
  await putRecord('customfoods', 'customFoods', food);
  openModal({ type: 'addFood', meal: S.modal.meal || 'lunch', date: S.modal.date || S.date, query: '', selected: food.id, unit: 'serving', qty: 1 });
};
