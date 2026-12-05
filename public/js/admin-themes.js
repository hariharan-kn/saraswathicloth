// Admin → Themes tab: switch festive/seasonal widgets on or off, schedule them, add a message.
import { THEMES, THEME_TYPES, timing } from './theme-catalogue.js';
import { api, esc, icons, toast, fail } from './common.js';

const SORTS = { upcoming: 'Coming up', on: 'Switched on first', name: 'Name A–Z', type: 'Type' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmtDay = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const fmtIso = (s) => (s ? new Date(`${s}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export function createThemesAdmin({ app, onChange = () => {} }) {
  const saved = new Map(); // id -> server settings
  let today = '';
  let q = '';
  let type = '';
  let sort = 'upcoming';
  let openId = null;
  const pane = () => app.querySelector('[data-pane-tab="themes"]');

  const settings = (id) => saved.get(id) || { id, enabled: false, startsOn: '', endsOn: '', message: '', effects: true, live: false };
  function status(s) {
    if (!s.enabled) return ['off', 'Off'];
    if (s.live) return ['live', 'Showing now'];
    if (s.startsOn && s.startsOn > today) return ['scheduled', `From ${fmtIso(s.startsOn)}`];
    return ['ended', 'Ended'];
  }

  function rows() {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = THEMES.map((t) => ({ t, s: settings(t.id), when: timing(t) }))
      .filter(({ t, s }) => (!type || (type === 'on' ? s.enabled : t.type === type))
        && words.every((w) => `${t.name} ${t.greeting} ${THEME_TYPES[t.type]} ${t.when.label} ${MONTHS[t.when.m - 1]} ${t.keywords}`.toLowerCase().includes(w)));
    const soon = (a, b) => (b.when.now - a.when.now) || (a.when.daysAway - b.when.daysAway);
    const by = {
      upcoming: soon,
      on: (a, b) => (b.s.live - a.s.live) || (b.s.enabled - a.s.enabled) || soon(a, b),
      name: (a, b) => a.t.name.localeCompare(b.t.name),
      type: (a, b) => THEME_TYPES[a.t.type].localeCompare(THEME_TYPES[b.t.type]) || soon(a, b),
    };
    return list.sort(by[sort]);
  }

  function cardHTML({ t, s, when }) {
    const [st, label] = status(s);
    const whenText = when.now ? '<b class="th-now">In season now</b>' : when.start ? `Next: ${fmtDay(when.start)}${when.daysAway <= 45 ? ` · in ${when.daysAway} day${when.daysAway === 1 ? '' : 's'}` : ''}` : '';
    const isOpen = openId === t.id;
    return `<article class="th-card ${s.enabled ? 'on' : ''} ${isOpen ? 'open' : ''}" data-theme="${t.id}">
      <div class="th-main">
        <span class="th-icon">${t.icon}</span>
        <div class="th-info">
          <h3>${esc(t.name)} <span class="status s-offer-${st === 'live' ? 'live' : st === 'scheduled' ? 'scheduled' : 'hidden'}">${label}</span></h3>
          <p class="muted"><span class="th-type">${THEME_TYPES[t.type]}</span> · Usually ${esc(t.when.label)}${t.when.lunar ? ' (lunar calendar)' : ''}</p>
          <p class="th-when muted">${whenText}</p>
        </div>
        <label class="switch-row th-switch" title="${s.enabled ? 'Switch off' : 'Switch on'}"><input type="checkbox" data-toggle ${s.enabled ? 'checked' : ''} aria-label="Show ${esc(t.name)} on the site"><span class="switch"></span></label>
      </div>
      <div class="th-actions">
        <button type="button" class="link-btn" data-options aria-expanded="${isOpen}">${isOpen ? 'Hide options' : 'Options'}</button>
        <a class="link-btn" href="/?theme=${t.id}" target="_blank" rel="noopener">Preview ${icons.arrow}</a>
      </div>
      ${isOpen ? `<form class="th-form" data-form>
        <p class="muted th-greet">Greeting: <b>${esc(t.greeting)}</b></p>
        <label class="field"><span>Message <small>(optional)</small></span><input class="input" name="message" maxlength="120" value="${esc(s.message)}" placeholder="${esc(t.line)}"></label>
        <div class="th-dates">
          <label class="field"><span>Show from <small>(optional)</small></span><input class="input" type="date" name="startsOn" value="${esc(s.startsOn)}"></label>
          <label class="field"><span>Until <small>(optional)</small></span><input class="input" type="date" name="endsOn" value="${esc(s.endsOn)}"></label>
        </div>
        <label class="check-line"><input type="checkbox" name="effects" ${s.effects ? 'checked' : ''}> Light animation in the home page banner</label>
        <p class="fine muted">Leave the dates empty to show it for as long as it's switched on. With dates, it turns itself on and off automatically.</p>
        <div class="th-form-actions"><button class="btn btn-primary btn-sm">Save</button>${s.enabled ? '' : '<button type="button" class="btn btn-sm" data-save-on>Save &amp; switch on</button>'}</div>
      </form>` : ''}
    </article>`;
  }

  function render() {
    const el = pane();
    if (!el) return;
    const list = rows();
    const live = THEMES.filter((t) => settings(t.id).live);
    el.querySelector('#th-summary').classList.toggle('on', live.length > 0);
    el.querySelector('#th-summary').innerHTML = live.length
      ? `<b>Showing on the site now:</b> ${live.map((t) => esc(t.name)).join(', ')}${live.length > 1 ? ' <span class="muted">(shoppers see them in turn)</span>' : ''}`
      : '<b>No theme is showing right now.</b> <span class="muted">Switch one on below. Shoppers see a small greeting in the corner of the page.</span>';
    el.querySelector('#th-count').textContent = `${list.length} of ${THEMES.length}`;
    el.querySelector('#th-list').innerHTML = list.length ? list.map(cardHTML).join('') : '<div class="empty"><h3>No themes match</h3><p>Try a different search or filter.</p></div>';
  }

  async function save(id, patch) {
    const body = { ...settings(id), ...patch };
    const { theme } = await api(`/api/admin/themes/${id}`, { method: 'PUT', body });
    saved.set(id, theme);
    onChange();
    return theme;
  }

  function mount() {
    const el = pane();
    el.innerHTML = `<p class="alert-banner th-summary" id="th-summary"></p>
      <div class="toolbar">
        <label class="search-pill">${icons.search}<span class="sr-only">Search themes</span><input id="th-q" type="search" placeholder="Search: Onam, cricket, monsoon, December…"></label>
        <label class="th-sort"><span class="muted">Sort</span><select class="input" id="th-sort">${Object.entries(SORTS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
      </div>
      <div class="toolbar"><div class="chips" id="th-types">${[['', 'All'], ...Object.entries(THEME_TYPES), ['on', 'Switched on']].map(([k, l]) => `<button type="button" class="chip ${k === type ? 'on' : ''}" data-type="${k}">${l}</button>`).join('')}</div><span class="muted" id="th-count"></span></div>
      <div class="th-grid" id="th-list"></div>
      <p class="fine muted" style="margin-top:14px">Dates for lunar festivals (Ramzan, Bakrid, Diwali, Onam…) move each year, so "Next" dates are approximate. Use the Show from / Until dates for exact timing.</p>`;
    el.querySelector('#th-q').addEventListener('input', (e) => { q = e.target.value.trim(); render(); });
    el.querySelector('#th-sort').addEventListener('change', (e) => { sort = e.target.value; render(); });
    el.querySelector('#th-types').addEventListener('click', (e) => {
      const b = e.target.closest('[data-type]');
      if (!b) return;
      type = b.dataset.type;
      el.querySelectorAll('#th-types .chip').forEach((x) => x.classList.toggle('on', x === b));
      render();
    });
    const list = el.querySelector('#th-list');
    list.addEventListener('change', async (e) => {
      const tg = e.target.closest('[data-toggle]');
      if (!tg) return;
      const id = tg.closest('[data-theme]').dataset.theme;
      const name = THEMES.find((t) => t.id === id).name;
      try {
        const th = await save(id, { enabled: tg.checked });
        toast(th.enabled ? (th.live ? `${name} is now showing on the site` : `${name} switched on — it shows from ${fmtIso(th.startsOn)}`) : `${name} switched off`);
      } catch (err) { tg.checked = !tg.checked; fail(err); }
      render();
    });
    list.addEventListener('click', async (e) => {
      const card = e.target.closest('[data-theme]');
      if (!card) return;
      if (e.target.closest('[data-options]')) { openId = openId === card.dataset.theme ? null : card.dataset.theme; render(); return; }
      if (e.target.closest('[data-save-on]')) { e.preventDefault(); submit(card, true); }
    });
    list.addEventListener('submit', (e) => { e.preventDefault(); submit(e.target.closest('[data-theme]'), false); });
  }

  async function submit(card, switchOn) {
    const f = card.querySelector('[data-form]');
    const id = card.dataset.theme;
    const data = Object.fromEntries(new FormData(f));
    try {
      await save(id, { message: data.message, startsOn: data.startsOn, endsOn: data.endsOn, effects: f.elements.effects.checked, ...(switchOn ? { enabled: true } : {}) });
      toast(switchOn ? 'Saved and switched on' : 'Theme settings saved');
      openId = null;
      render();
    } catch (err) { fail(err); }
  }

  async function load() {
    const data = await api('/api/admin/themes');
    today = data.today;
    saved.clear();
    for (const t of data.themes) saved.set(t.id, t);
    if (!pane().querySelector('#th-list')) mount();
    render();
    onChange();
  }

  return { load, liveCount: () => THEMES.filter((t) => settings(t.id).live).length };
}
