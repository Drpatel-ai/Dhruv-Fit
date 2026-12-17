// App shell: router, rendering, event delegation, start-up.
import { requestPersistence } from './db.js';
import * as C from './calc.js';
import { t, setLang, getLang } from './i18n.js';
import { S, actions, forms, inputs, modals, esc, num, loadAll, savePrefs, closeModal } from './state.js';
import { renderOnboarding } from './onboarding.js';
import { renderDashboard } from './dashboard.js';
import { renderFood } from './food.js';
import { renderWater, renderMove, renderWeight } from './tracking.js';
import { renderSettings } from './settings.js';

const ICON = {
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  food: '<path d="M6 3v7a2 2 0 0 0 2 2v9M10 3v7M8 3v5M17 3c-2 2-3 5-3 8h3v10"/>',
  water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  move: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  weight: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 10a4 4 0 0 1 8 0M12 10l2-2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'
};
const svg = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const NAV = [['home', 'nav_home'], ['food', 'nav_food'], ['water', 'nav_water'], ['move', 'nav_move'], ['weight', 'nav_weight']];

let lastKey = '';
let todayAtRender = C.localToday();

function view() {
  switch (S.view) {
    case 'onboarding': return renderOnboarding();
    case 'food': return renderFood();
    case 'water': return renderWater();
    case 'move': return renderMove();
    case 'weight': return renderWeight();
    case 'settings': return renderSettings();
    default: return renderDashboard();
  }
}

function render() {
  const key = `${S.view}:${S.ob.step}`;
  const y = key === lastKey ? window.scrollY : 0;
  lastKey = key;
  document.documentElement.lang = getLang();
  const onb = S.view === 'onboarding';
  const lang = getLang();
  const header = `<header class="top"><div class="brand"><span class="logo" aria-hidden="true">◐</span>${esc(t('app'))}</div>
    <div class="top-actions"><div class="seg sm"><button class="${lang === 'en' ? 'on' : ''}" data-action="setLang" data-arg="en">EN</button><button class="${lang === 'gu' ? 'on' : ''}" data-action="setLang" data-arg="gu">ગુ</button></div>
    ${onb ? '' : `<button class="icon-btn${S.view === 'settings' ? ' on' : ''}" data-action="nav" data-arg="settings" aria-label="${esc(t('settings'))}">${svg('settings')}</button>`}</div></header>`;
  const nav = onb ? '' : `<nav class="nav" aria-label="Main">${NAV.map(([k, label]) => `<button class="${S.view === k ? 'on' : ''}" data-action="nav" data-arg="${k}" ${S.view === k ? 'aria-current="page"' : ''}>${svg(k)}<span>${esc(t(label))}</span></button>`).join('')}</nav>`;
  let modal = '';
  if (S.modal && modals[S.modal.type]) modal = `<div class="modal-back" data-backdrop><div class="modal" role="dialog" aria-modal="true">${modals[S.modal.type]()}</div></div>`;
  document.getElementById('app').innerHTML = `${header}<main class="content">${view()}</main>${nav}${modal}`;
  document.body.classList.toggle('modal-open', !!modal);
  window.scrollTo(0, y);
  todayAtRender = C.localToday();
}
S.render = render;

// ---------- event delegation ----------
document.addEventListener('click', async (e) => {
  if (e.target.matches && e.target.matches('[data-backdrop]')) { closeModal(); return; }
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (!fn) return;
  try { await fn(el, e); } catch (err) { console.error(err); }
  render();
});
document.addEventListener('submit', async (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const fn = forms[form.dataset.form];
  if (!fn) return;
  try { await fn(form, e); } catch (err) { console.error(err); }
  render();
});
function obSet(el) {
  const k = el.dataset.ob;
  let v = el.value;
  if (el.dataset.type === 'number') { v = num(v); if (Number.isNaN(v)) v = undefined; }
  S.ob.data[k] = v;
  S.ob.errors = S.ob.errors.filter((x) => x !== k);
}
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset && el.dataset.ob && el.tagName !== 'SELECT') { obSet(el); return; }
  if (el.dataset && el.dataset.live && inputs[el.dataset.live]) inputs[el.dataset.live](el);
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (!el.dataset) return;
  if (el.dataset.ob) { obSet(el); if (el.dataset.rerender) render(); return; }
  if (el.dataset.live && inputs[el.dataset.live]) { inputs[el.dataset.live](el); return; }
  if (el.dataset.actionChange && actions[el.dataset.actionChange]) {
    try { await actions[el.dataset.actionChange](el, e); } catch (err) { console.error(err); }
    render();
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.modal) closeModal(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && C.localToday() !== todayAtRender) { if (S.date === todayAtRender) S.date = C.localToday(); render(); }
});

// ---------- start ----------
async function init() {
  const root = document.getElementById('app');
  try {
    await requestPersistence();
    await loadAll();
  } catch (err) {
    root.innerHTML = `<main class="content"><div class="notice warn"><b>Storage is unavailable in this browser mode.</b><br>MyFit AI needs browser storage to keep your data. Try a normal (non-private) window. (${esc(err && err.message)})</div></main>`;
    return;
  }
  let l = S.prefs.lang;
  if (!l) { try { l = localStorage.getItem('myfit-lang'); } catch (e) { /* ignore */ } }
  if (!l) l = (navigator.language || '').toLowerCase().startsWith('gu') ? 'gu' : 'en';
  setLang(l);
  const done = S.profile && S.profile.onboardingDone;
  S.view = done ? 'home' : 'onboarding';
  if (!done && S.profile) S.ob = { step: Math.min(S.profile.obStep || 0, 5), data: { ...S.profile }, errors: [] };
  render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
init();
