import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/calc.js';

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

test('BMI', () => {
  near(c.bmi(80, 175), 26.12, 0.01);
  assert.equal(c.bmiCategory(26.1, 'asian'), 'overweight');
  assert.equal(c.bmiCategory(26.1, 'intl'), 'overweight');
  assert.equal(c.bmiCategory(24, 'asian'), 'overweight');
  assert.equal(c.bmiCategory(24, 'intl'), 'normal');
  assert.equal(c.bmiCategory(28, 'asian'), 'obese');
  assert.equal(c.bmiCategory(18.4), 'underweight');
});

test('Mifflin-St Jeor known values', () => {
  near(c.bmr({ sex: 'male', kg: 80, cm: 175, age: 30 }), 1748.75);
  near(c.bmr({ sex: 'female', kg: 60, cm: 160, age: 30 }), 1289);
  near(c.bmr({ sex: 'other', kg: 60, cm: 160, age: 30 }), 1372);
});

test('plan: moderate deficit, male', () => {
  const p = c.computePlan({ age: 30, sex: 'male', heightCm: 175, weightKg: 80, targetKg: 72, activity: 'moderate', pace: 0.5 });
  assert.equal(p.ok, true);
  assert.equal(p.mode, 'lose');
  assert.equal(p.bmr, 1749);
  assert.equal(p.tdee, 2711);
  assert.equal(p.calories, 2160);
  assert.equal(p.deficit, 550);
  near(p.expectedLossPerWeek, 0.5, 0.01);
  // macros add up to roughly the calorie target
  const kcal = p.protein * 4 + p.carbs * 4 + p.fat * 9;
  assert.ok(Math.abs(kcal - p.calories) <= 60, `macro kcal ${kcal}`);
  assert.ok(p.protein >= 0.8 * 80);
  assert.ok(p.fiber >= 25);
});

test('plan: floor protects against too-low calories', () => {
  const p = c.computePlan({ age: 45, sex: 'female', heightCm: 150, weightKg: 52, targetKg: 48, activity: 'sedentary', pace: 0.75 });
  assert.ok(p.calories >= 1200 || p.mode === 'maintain');
  assert.ok(p.deficit <= 0.25 * p.tdee + 10);
});

test('plan: pace capped at 1% body weight', () => {
  const p = c.computePlan({ age: 30, sex: 'male', heightCm: 175, weightKg: 70, targetKg: 65, activity: 'active', pace: 0.75 });
  assert.equal(p.mode, 'lose');
  near(p.paceUsed, 0.7, 1e-9);
  assert.ok(p.warnings.includes('pace_capped'));
});

test('plan: maintain when pregnant, minor, underweight, or no loss target', () => {
  const base = { age: 30, sex: 'female', heightCm: 160, weightKg: 70, targetKg: 60, activity: 'light' };
  assert.equal(c.computePlan({ ...base, pregnant: 'yes' }).mode, 'maintain');
  assert.equal(c.computePlan({ ...base, age: 16 }).mode, 'maintain');
  assert.equal(c.computePlan({ ...base, weightKg: 45 }).mode, 'maintain');
  assert.equal(c.computePlan({ ...base, targetKg: undefined }).mode, 'maintain');
  assert.equal(c.computePlan({ ...base, targetKg: 75 }).mode, 'maintain');
  const lose = c.computePlan(base);
  assert.equal(lose.mode, 'lose');
});

test('plan: warns on underweight target', () => {
  const p = c.computePlan({ age: 30, sex: 'male', heightCm: 175, weightKg: 70, targetKg: 52, activity: 'light' });
  assert.ok(p.warnings.includes('target_underweight'));
});

test('plan: never invents missing inputs', () => {
  const p = c.computePlan({ age: 30, sex: 'male', heightCm: 175 });
  assert.equal(p.ok, false);
  assert.deepEqual(p.missing.sort(), ['activity', 'weightKg']);
  assert.equal(c.computePlan({ age: 30, sex: 'male', heightCm: 17, weightKg: 70, activity: 'light' }).ok, false);
});

test('water goal bounded and rounded', () => {
  assert.equal(c.dailyWaterGoalMl(60), 2000);
  assert.equal(c.dailyWaterGoalMl(30), 1500);
  assert.equal(c.dailyWaterGoalMl(200), 3500);
});

test('dates', () => {
  assert.equal(c.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(c.mondayOf('2026-12-12'), '2026-12-07'); // Saturday -> Monday
  assert.equal(c.mondayOf('2026-12-07'), '2026-12-07');
  assert.equal(c.mondayOf('2026-12-13'), '2026-12-07'); // Sunday
});

test('weight trend ignores single-day noise', () => {
  const e = [];
  for (let i = 0; i < 28; i++) e.push({ date: c.addDays('2026-11-01', i), kg: 80 - i * (0.5 / 7) + (i % 2 ? 0.6 : -0.6) });
  const r = c.trendPerWeek(e);
  near(r, -0.5, 0.1);
  const ma = c.movingAverage(e);
  assert.equal(ma.length, 28);
  assert.ok(c.weeklyAverages(e).length >= 4);
  assert.equal(c.trendPerWeek(e.slice(0, 2)), null);
  assert.equal(c.trendPerWeek([{ date: '2026-12-01', kg: 70 }, { date: '2026-12-02', kg: 70 }, { date: '2026-12-03', kg: 70 }]), null);
});

test('eta range', () => {
  const r = c.etaRange({ currentKg: 80, targetKg: 70, ratePerWeek: -0.5, today: '2026-12-12' });
  near(r.weeks, 20, 0.001);
  assert.ok(r.from < r.to);
  assert.deepEqual(c.etaRange({ currentKg: 70, targetKg: 70, ratePerWeek: -0.5, today: '2026-12-12' }), { reached: true });
  assert.deepEqual(c.etaRange({ currentKg: 80, targetKg: 70, ratePerWeek: 0.1, today: '2026-12-12' }), { unknown: true });
});

test('distance is an estimate from steps and height', () => {
  near(c.distanceKm(10000, 170, 'male'), 7.055, 0.01);
});
