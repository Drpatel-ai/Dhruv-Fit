import test from 'node:test';
import assert from 'node:assert/strict';
import { _dicts, setLang, t } from '../js/i18n.js';
import { FOODS, mentionsOnionGarlic, searchFoods, gramsFor, nutrientsFor } from '../js/foods.js';

test('Gujarati has every English key and vice versa', () => {
  const en = Object.keys(_dicts.en), gu = Object.keys(_dicts.gu);
  assert.deepEqual(en.filter((k) => !gu.includes(k)), []);
  assert.deepEqual(gu.filter((k) => !en.includes(k)), []);
});
test('placeholders match between languages', () => {
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k of Object.keys(_dicts.en)) assert.equal(ph(_dicts.gu[k]), ph(_dicts.en[k]), k);
});
test('t() interpolates and falls back', () => {
  setLang('en'); assert.equal(t('to_go', { kg: '3.2' }), '3.2 kg to go');
  setLang('gu'); assert.ok(t('to_go', { kg: '3.2' }).includes('3.2'));
  assert.equal(t('no_such_key'), 'no_such_key');
});
test('seed foods never mention onion or garlic', () => {
  for (const f of FOODS) assert.equal(mentionsOnionGarlic([f.en, f.gu, ...f.aliases].join(' ')), false, f.id);
});
test('onion/garlic detector catches English, Hinglish and Gujarati', () => {
  for (const s of ['Onion pakoda', 'garlic chutney', 'lehsun chutney', 'ડુંગળીનું શાક', 'લસણની ચટણી', 'pyaz kachori', 'spring onion']) assert.equal(mentionsOnionGarlic(s), true, s);
  for (const s of ['Dal', 'Paneer', 'Khichdi', 'Dhokla']) assert.equal(mentionsOnionGarlic(s), false, s);
});
test('food data is sane and portions resolve', () => {
  const ids = new Set();
  for (const f of FOODS) {
    assert.ok(!ids.has(f.id), 'dup ' + f.id); ids.add(f.id);
    assert.ok(f.gu, 'missing Gujarati name ' + f.id);
    // Atwater check: kcal should be within ~35% of 4p+4c+9f (fibre and rounding)
    const calc = 4 * f.n.p + 4 * f.n.c + 9 * f.n.f;
    assert.ok(Math.abs(calc - f.n.k) <= Math.max(40, 0.35 * f.n.k), `${f.id}: ${f.n.k} vs ${calc.toFixed(0)}`);
  }
  const roti = FOODS.find((x) => x.id === 'roti');
  assert.equal(gramsFor(roti, 'piece', 2), 80);
  assert.equal(gramsFor(roti, 'cup', 1) !== gramsFor(roti, 'cup', 1), true); // NaN: no cup for roti
  assert.ok(Math.abs(nutrientsFor(roti, 80).k - 232) < 0.01);
});
test('search finds English, alias, Gujarati', () => {
  assert.equal(searchFoods('rotli', FOODS)[0].id, 'roti');
  assert.equal(searchFoods('દહીં', FOODS)[0].id, 'curd');
  assert.equal(searchFoods('chaas', FOODS)[0].id, 'buttermilk');
  assert.equal(searchFoods('zzzz', FOODS).length, 0);
});
