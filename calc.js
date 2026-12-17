// MyFit AI: calculation engine. Pure functions, no DOM, usable in browser and Node.
// All outputs are ESTIMATES derived from population formulas. They are not measurements.

export const ACTIVITY_FACTORS = {
  sedentary: 1.2,     // little or no exercise, desk job
  light: 1.375,       // light exercise 1-3 days/week
  moderate: 1.55,     // moderate exercise 3-5 days/week
  active: 1.725,      // hard exercise 6-7 days/week
  very_active: 1.9    // very hard exercise / physical job
};

export const KCAL_PER_KG_FAT = 7700; // common approximation; real-world loss is usually slower
export const MIN_CALORIES = { male: 1500, female: 1200, other: 1350 };

const round = (x, step = 1) => Math.round(x / step) * step;

export function bmi(kg, cm) {
  const m = cm / 100;
  return kg / (m * m);
}

// scheme "asian": WHO expert consultation action points (23 / 27.5). "intl": 25 / 30.
export function bmiCategory(value, scheme = 'asian') {
  if (value < 18.5) return 'underweight';
  const [ow, ob] = scheme === 'intl' ? [25, 30] : [23, 27.5];
  if (value < ow) return 'normal';
  if (value < ob) return 'overweight';
  return 'obese';
}

export function weightAtBmi(target, cm) {
  const m = cm / 100;
  return target * m * m;
}

// Mifflin-St Jeor. For sex "other" the midpoint of the two constants is used (estimate).
export function bmr({ sex, kg, cm, age }) {
  const offset = sex === 'male' ? 5 : sex === 'female' ? -161 : -78;
  return 10 * kg + 6.25 * cm - 5 * age + offset;
}

export function tdee(bmrValue, activity) {
  return bmrValue * (ACTIVITY_FACTORS[activity] || NaN);
}

export function distanceKm(steps, heightCm, sex) {
  const stride = heightCm * (sex === 'female' ? 0.413 : 0.415) / 100; // metres, rough estimate
  return (steps * stride) / 1000;
}

export function dailyWaterGoalMl(kg) {
  const ml = round(kg * 33, 250);
  return Math.min(3500, Math.max(1500, ml));
}

/**
 * computePlan: builds the full plan from the profile.
 * profile: { age, sex, heightCm, weightKg, targetKg?, activity, pace?, pregnant?, bmiScheme? }
 * Returns { ok:false, missing:[...] } or { ok:true, mode, ...numbers, warnings:[codes] }.
 */
export function computePlan(p) {
  const missing = [];
  for (const k of ['age', 'sex', 'heightCm', 'weightKg', 'activity']) {
    if (p[k] === undefined || p[k] === null || p[k] === '' || Number.isNaN(p[k])) missing.push(k);
  }
  if (missing.length) return { ok: false, missing };

  const invalid = [];
  if (!(p.age >= 10 && p.age <= 100)) invalid.push('age');
  if (!(p.heightCm >= 100 && p.heightCm <= 250)) invalid.push('heightCm');
  if (!(p.weightKg >= 25 && p.weightKg <= 300)) invalid.push('weightKg');
  if (!ACTIVITY_FACTORS[p.activity]) invalid.push('activity');
  if (p.targetKg && !(p.targetKg >= 25 && p.targetKg <= 300)) invalid.push('targetKg');
  if (invalid.length) return { ok: false, invalid };

  const warnings = [];
  const scheme = p.bmiScheme || 'asian';
  const sex = p.sex === 'male' || p.sex === 'female' ? p.sex : 'other';
  const bmiNow = bmi(p.weightKg, p.heightCm);
  const category = bmiCategory(bmiNow, scheme);
  const bmrV = bmr({ sex, kg: p.weightKg, cm: p.heightCm, age: p.age });
  const tdeeV = tdee(bmrV, p.activity);

  // Decide mode (lose vs maintain). Safety first.
  let mode = 'lose';
  if (p.age < 18) { mode = 'maintain'; warnings.push('minor'); }
  if (p.pregnant === 'yes') { mode = 'maintain'; warnings.push('pregnant'); }
  if (category === 'underweight') { mode = 'maintain'; warnings.push('underweight'); }
  if (!p.targetKg || p.targetKg >= p.weightKg) {
    if (mode === 'lose') { mode = 'maintain'; warnings.push('no_loss_target'); }
  }
  let targetBmi = null;
  if (p.targetKg) {
    targetBmi = bmi(p.targetKg, p.heightCm);
    if (targetBmi < 18.5) warnings.push('target_underweight');
  }

  let deficit = 0;
  let paceUsed = 0;
  let calories = round(tdeeV, 10);
  if (mode === 'lose') {
    const requested = [0.25, 0.5, 0.75].includes(p.pace) ? p.pace : 0.5;
    paceUsed = Math.min(requested, 0.01 * p.weightKg); // never more than 1% body weight per week
    if (paceUsed < requested) warnings.push('pace_capped');
    deficit = (paceUsed * KCAL_PER_KG_FAT) / 7;
    deficit = Math.min(deficit, 0.25 * tdeeV, 750);
    calories = Math.max(round(tdeeV - deficit, 10), MIN_CALORIES[sex]);
    if (calories >= round(tdeeV, 10)) {
      calories = round(tdeeV, 10);
      warnings.push('near_minimum');
      mode = 'maintain';
    }
  }
  const deficitEff = Math.max(0, round(tdeeV, 10) - calories);
  const expectedLossPerWeek = (deficitEff * 7) / KCAL_PER_KG_FAT;

  // Macros
  const refKg = Math.min(p.weightKg, weightAtBmi(25, p.heightCm));
  let protein = (mode === 'lose' ? 1.2 : 1.0) * refKg;
  protein = Math.max(protein, 0.8 * p.weightKg);
  protein = Math.min(protein, (0.3 * calories) / 4);
  protein = round(protein, 5);
  const fat = round((0.25 * calories) / 9, 5);
  const carbs = round(Math.max(0, calories - 4 * protein - 9 * fat) / 4, 5);
  const fiber = Math.max(25, round((14 * calories) / 1000));

  return {
    ok: true,
    mode,
    warnings,
    sexUsed: sex,
    bmi: bmiNow,
    bmiCategory: category,
    bmiScheme: scheme,
    targetBmi,
    bmr: round(bmrV),
    tdee: round(tdeeV),
    activityFactor: ACTIVITY_FACTORS[p.activity],
    calories,
    deficit: deficitEff,
    paceUsed,
    expectedLossPerWeek,
    protein, carbs, fat, fiber,
    waterMl: dailyWaterGoalMl(p.weightKg),
    minCalories: MIN_CALORIES[sex],
    minHealthyWeightKg: round(weightAtBmi(18.5, p.heightCm), 0.1)
  };
}

// ---------- date helpers (YYYY-MM-DD strings, timezone-safe) ----------
export const toDayNum = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
export const fromDayNum = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
export const addDays = (s, n) => fromDayNum(toDayNum(s) + n);
export function localToday() {
  const d = new Date();
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export const mondayOf = (s) => { const n = toDayNum(s); const dow = (n + 3) % 7; return fromDayNum(n - dow); }; // 1970-01-01 was Thursday

// ---------- weight trend ----------
export function sortEntries(entries) { return [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)); }

// 7-day trailing average at each entry (uses entries within the 7 days ending that date)
export function movingAverage(entries, windowDays = 7) {
  const e = sortEntries(entries);
  return e.map((cur) => {
    const hi = toDayNum(cur.date);
    const win = e.filter((x) => { const n = toDayNum(x.date); return n <= hi && n > hi - windowDays; });
    const avg = win.reduce((s, x) => s + x.kg, 0) / win.length;
    return { date: cur.date, kg: avg, n: win.length };
  });
}

export function weeklyAverages(entries) {
  const groups = {};
  for (const x of sortEntries(entries)) (groups[mondayOf(x.date)] ||= []).push(x.kg);
  return Object.entries(groups).map(([week, arr]) => ({ week, kg: arr.reduce((a, b) => a + b, 0) / arr.length, n: arr.length }));
}

// Least-squares slope over the last `days` days, in kg per week. Needs >=3 entries spanning >=7 days.
export function trendPerWeek(entries, days = 28) {
  const e = sortEntries(entries);
  if (e.length < 3) return null;
  const last = toDayNum(e[e.length - 1].date);
  const win = e.filter((x) => toDayNum(x.date) >= last - days);
  if (win.length < 3) return null;
  const xs = win.map((x) => toDayNum(x.date)), ys = win.map((x) => x.kg);
  if (Math.max(...xs) - Math.min(...xs) < 7) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
  return den === 0 ? null : (num / den) * 7;
}

// Estimated date RANGE to reach target. Uses measured trend if available, else the plan's expected rate.
export function etaRange({ currentKg, targetKg, ratePerWeek, today }) {
  if (!targetKg || currentKg <= targetKg) return { reached: currentKg <= targetKg };
  if (!ratePerWeek || ratePerWeek >= -0.05) return { unknown: true };
  const weeks = (currentKg - targetKg) / -ratePerWeek;
  const lo = Math.round(weeks * 0.85 * 7), hi = Math.round(weeks * 1.25 * 7);
  return { weeks, from: addDays(today, lo), to: addDays(today, hi) };
}
