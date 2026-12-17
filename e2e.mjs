import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/npm-tools/')('playwright');
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const URL = process.env.APP_URL || 'http://localhost:8123/';
const OUT = process.env.SHOTS || '/tmp/claude-0/-home-claude/d8cb01e4-c1d1-5f69-8dc9-b2277336d2a1/scratchpad/shots';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'en-IN' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('dialog', (d) => d.accept('DELETE'));
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
const click = (sel) => page.click(sel);
const text = () => page.innerText('body');
async function until(re, msg, neg = false) {
  for (let i = 0; i < 40; i++) { const t = await text(); if (re.test(t) !== neg) return t; await page.waitForTimeout(100); }
  assert.fail(msg || String(re));
}

await page.goto(URL);
await page.waitForSelector('text=Your personal fitness coach');
await shot('01-welcome');

// Validation: can't proceed without essentials
await click('[data-action=obNext]');           // welcome -> basics
await click('[data-action=obNext]');           // empty basics -> errors
assert.match(await text(), /fill the highlighted/i, 'empty required fields must block');

// Fill basics (a hypothetical profile for testing only)
await page.fill('[data-ob=age]', '35');
await page.selectOption('[data-ob=sex]', 'male');
await page.fill('[data-ob=heightCm]', '172');
await page.fill('[data-ob=weightKg]', '82');
await page.fill('[data-ob=targetKg]', '72');
await click('[data-action=obNext]');
await page.selectOption('[data-ob=activity]', 'light');
await click('[data-action=obNext]');           // health -> fitness
await click('[data-action=obNext]');           // fitness -> diet
await shot('02-diet-step');
await click('[data-action=obNext]');           // diet -> review
await page.waitForSelector('text=How these numbers are worked out');
const review = await text();
assert.match(review, /Mifflin-St Jeor/);
await shot('03-review');
await click('[data-action=obFinish]');
await page.waitForSelector('text=Logging streak');
await shot('04-dashboard-empty');

// Food logging
await click('nav [data-arg=food]');
await click('[data-action=addFood][data-arg=breakfast]');
await page.fill('#food-q', 'rotli');
await page.waitForSelector('#food-results .entry');
await click('#food-results .entry >> nth=0');
await page.fill('#qty', '2');
const prev = await page.innerText('#food-preview');
assert.match(prev, /232 kcal/, 'two rotis = 80 g = ~232 kcal');
await shot('05-add-food');
await click('form[data-form=addFoodSubmit] button[type=submit]');
// second item via Gujarati search, in grams
await click('[data-action=addFood][data-arg=lunch]');
await page.fill('#food-q', 'દહીં');
await page.waitForSelector('#food-results .entry');
await click('#food-results .entry >> nth=0');
await page.selectOption('#unit', 'g');
await page.fill('#qty', '200');
await click('form[data-form=addFoodSubmit] button[type=submit]');
await until(/Curd|દહીં/, 'curd logged');
// onion/garlic never appears in search
await click('[data-action=addFood][data-arg=dinner]');
await page.fill('#food-q', 'onion');
assert.match(await page.innerText('#food-results'), /No match/, 'onion must not be searchable');
await page.fill('#food-q', 'garlic');
assert.match(await page.innerText('#food-results'), /No match/);
await click('[data-action=closeModal]');
await shot('06-food-day');

// Edit then delete a log
await click('.entry[data-action=editLog] >> nth=0');
await page.fill('input[name=qty]', '3');
await click('form[data-form=editLogSubmit] button[type=submit]');
await until(/3 piece/, 'edit saved');
await click('.entry[data-action=editLog] >> nth=0');
await click('[data-action=deleteLog]');
await until(/3 piece/, 'delete worked', true);

// Water, steps, weight
await click('nav [data-arg=water]');
await click('[data-action=addWater][data-arg="250"]');
await click('[data-action=addWater][data-arg="500"]');
await until(/750/, 'water total');
await click('nav [data-arg=move]');
await page.fill('input[name=steps]', '6500');
await click('form[data-form=stepsSubmit] button[type=submit]');
await until(/6,500|6500/, 'steps saved');
await click('nav [data-arg=weight]');
// back-fill 4 weeks so the trend can be computed
for (let i = 1; i <= 4; i++) {
  const d = new Date(); d.setDate(d.getDate() - i * 7);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  await page.fill('form[data-form=weightSubmit] input[name=date]', iso);
  await page.fill('form[data-form=weightSubmit] input[name=kg]', String(82 + i * 0.5));
  await click('form[data-form=weightSubmit] button[type=submit]');
  await page.waitForTimeout(500);
}
await shot('07-weight');
await until(/needs 3\+ entries/, 'trend should exist with 5 entries over 4 weeks', true);
await until(/Trend/);
await click('nav [data-arg=home]');
await shot('08-dashboard-filled');

// Persistence across reload
await page.reload();
await page.waitForSelector('text=Logging streak');
await click('nav [data-arg=food]');
assert.match(await text(), /Curd/, 'food must persist after reload');
await click('nav [data-arg=water]');
assert.match(await text(), /750/, 'water must persist');

// Gujarati
await click('.top [data-action=setLang][data-arg=gu]');
await until(/પાણી/, 'Gujarati UI');
await shot('09-gujarati-water');
await click('nav [data-arg=home]');
await shot('10-gujarati-dashboard');
await page.reload();
await page.waitForSelector('text=નોંધણીનો સિલસિલો');   // language persists

// Export
await click('.top [data-action=nav][data-arg=settings]');
const [dl] = await Promise.all([page.waitForEvent('download'), click('[data-action=exportJson]')]);
assert.match(dl.suggestedFilename(), /^myfit-ai-.*\.json$/);

// Desktop layout
await page.setViewportSize({ width: 1280, height: 900 });
await click('nav [data-arg=home]');
await shot('11-desktop');

// Delete all data
await click('.top [data-action=nav][data-arg=settings]');
await click('[data-action=deleteAll]');
await page.waitForTimeout(300);
await page.reload();
await page.waitForSelector('[data-action=obNext]');
assert.ok(!(await text()).includes('Logging streak'), 'all data gone after delete');

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No console errors');
await browser.close();
console.log('E2E PASSED');
