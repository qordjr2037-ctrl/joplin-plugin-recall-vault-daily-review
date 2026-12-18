'use strict';

const DAY = 86400000;
const SECTION = 'recallVault';
const T_INT = 1;
const T_STRING = 2;
const T_BOOL = 3;

function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

function extractHighlights(text, opts) {
  const out = [];
  const seen = new Set();
  const push = (t) => {
    const clean = t.replace(/\s+/g, ' ').trim();
    if (clean.length < opts.minLength || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, '');
  if (opts.marks) {
    const re = /==([^=\n][^\n]*?)==/g;
    let m;
    while ((m = re.exec(body)) !== null) push(m[1]);
  }
  if (opts.quotes) {
    let buf = [];
    for (const line of body.split('\n')) {
      const q = /^>\s?(.*)$/.exec(line);
      if (q && !/^\[!/.test(q[1])) {
        buf.push(q[1]);
      } else if (buf.length) {
        push(buf.join(' '));
        buf = [];
      }
    }
    if (buf.length) push(buf.join(' '));
  }
  return out;
}

function grade(card, good, now) {
  if (good) {
    card.reps += 1;
    card.interval = card.reps === 1 ? 1 : card.reps === 2 ? 3 : Math.round(card.interval * card.ease);
    card.ease = Math.min(3, card.ease + 0.05);
  } else {
    card.reps = 0;
    card.interval = 1;
    card.ease = Math.max(1.3, card.ease - 0.2);
  }
  card.due = now + card.interval * DAY;
  return card;
}


function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const state = { cards: {}, live: [], count: 0, panel: null, current: null };

async function setting(key) {
  return joplin.settings.value(key);
}

async function loadCards() {
  try {
    state.cards = JSON.parse((await setting('rvCards')) || '{}') || {};
  } catch (e) {
    state.cards = {};
  }
}

async function saveCards() {
  await joplin.settings.setValue('rvCards', JSON.stringify(state.cards));
}

async function paged(path, fields) {
  const out = [];
  let page = 1;
  for (;;) {
    const res = await joplin.data.get(path, { fields, page, limit: 100 });
    for (const it of res.items || []) out.push(it);
    if (!res.has_more) break;
    page++;
  }
  return out;
}

function quoteFolderIds(folders, name) {
  const ids = new Set();
  if (!name) return ids;
  const want = name.trim().toLowerCase();
  for (const f of folders) if ((f.title || '').trim().toLowerCase() === want) ids.add(f.id);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of folders) {
      if (!ids.has(f.id) && ids.has(f.parent_id)) {
        ids.add(f.id);
        grew = true;
      }
    }
  }
  return ids;
}

async function scan() {
  const now = Date.now();
  const marks = !!(await setting('rvMarks'));
  const minLength = Number(await setting('rvMinLength')) || 0;
  const folders = await paged(['folders'], ['id', 'title', 'parent_id']);
  const qids = quoteFolderIds(folders, String((await setting('rvQuoteFolder')) || ''));
  const notes = await paged(['notes'], ['id', 'title', 'body', 'parent_id']);
  const live = [];
  for (const n of notes) {
    const inQuote = qids.has(n.parent_id);
    if (!marks && !inQuote) continue;
    const found = extractHighlights(n.body || '', { marks, quotes: inQuote, minLength });
    for (const t of found) {
      const id = hash(t);
      if (!state.cards[id]) state.cards[id] = { due: now + DAY, interval: 1, ease: 2.5, reps: 0, seen: 0 };
      live.push({ id, text: t, noteId: n.id, title: n.title || 'Untitled' });
    }
  }
  state.live = live;
  state.count = live.length;
  await saveCards();
}

async function dueCards() {
  const now = Date.now();
  const today = new Date().toDateString();
  const limit = Number(await setting('rvDailyLimit')) || 20;
  const doneToday = Object.values(state.cards).filter((c) => c.last && new Date(c.last).toDateString() === today).length;
  const left = Math.max(0, limit - doneToday);
  return state.live
    .filter((c) => state.cards[c.id] && state.cards[c.id].due <= now)
    .sort((a, b) => state.cards[a.id].due - state.cards[b.id].due)
    .slice(0, left);
}

async function render() {
  if (!state.panel) return;
  const due = await dueCards();
  state.current = due[0] || null;
  let html = '<div class="rv"><div class="rv-head"><span>' + due.length + ' due today</span><span class="rv-muted">' + state.count + ' highlights</span></div>';
  if (!state.current) {
    html += '<p class="rv-muted">Nothing due. New highlights come up the day after they are found, then after 1, 3, 8 days and so on.</p>';
    html += '<button data-act="rescan">Rescan notes</button>';
  } else {
    html += '<div class="rv-card"><blockquote>' + esc(state.current.text) + '</blockquote>';
    html += '<a href="#" class="rv-source" data-act="open">' + esc(state.current.title) + '</a></div>';
    html += '<div class="rv-buttons"><button class="rv-cta" data-act="good">Got it</button><button data-act="again">Again</button><button data-act="skip">Skip today</button></div>';
  }
  html += '</div>';
  await joplin.views.panels.setHtml(state.panel, html);
}

async function answer(kind) {
  const c = state.current;
  if (!c) return;
  const card = state.cards[c.id];
  if (!card) return;
  const now = Date.now();
  if (kind === 'skip') {
    card.due = now + DAY;
  } else {
    grade(card, kind === 'good', now);
    card.last = now;
  }
  await saveCards();
}

async function onMessage(msg) {
  const act = msg && msg.act;
  if (act === 'good' || act === 'again' || act === 'skip') {
    await answer(act);
  } else if (act === 'open') {
    if (state.current) await joplin.commands.execute('openNote', state.current.noteId);
    return;
  } else if (act === 'rescan') {
    await scan();
  }
  await render();
}

async function toggle() {
  const shown = await joplin.views.panels.visible(state.panel);
  if (shown) {
    await joplin.views.panels.show(state.panel, false);
    return;
  }
  await scan();
  await render();
  await joplin.views.panels.show(state.panel, true);
}

const plugin = {
  onStart: async function () {
    await joplin.settings.registerSection(SECTION, {
      label: 'Recall Vault',
      iconName: 'fas fa-layer-group',
      description: 'Daily review cards from the highlights in your notes.'
    });
    await joplin.settings.registerSettings({
      rvDailyLimit: { value: 20, type: T_INT, section: SECTION, public: true, minimum: 1, maximum: 999, step: 1, label: 'Cards per day' },
      rvMarks: { value: true, type: T_BOOL, section: SECTION, public: true, label: 'Use ==highlighted== text', description: 'Every ==marked== passage in any note becomes a card.' },
      rvQuoteFolder: { value: 'Highlights', type: T_STRING, section: SECTION, public: true, label: 'Quote notebook', description: 'Block quotes in notes inside this notebook (and its sub-notebooks) also become cards. Leave empty to skip.' },
      rvMinLength: { value: 12, type: T_INT, section: SECTION, public: true, minimum: 0, maximum: 499, step: 1, label: 'Shortest highlight', description: 'Highlights shorter than this many characters are ignored.' },
      rvCards: { value: '{}', type: T_STRING, section: SECTION, public: false, label: 'Review state' }
    });
    await loadCards();
    state.panel = await joplin.views.panels.create('rvReviewPanel');
    await joplin.views.panels.addScript(state.panel, './webview.css');
    await joplin.views.panels.addScript(state.panel, './webview.js');
    await joplin.views.panels.onMessage(state.panel, onMessage);
    await joplin.views.panels.setHtml(state.panel, '<div class="rv"></div>');
    await joplin.views.panels.show(state.panel, false);
    await joplin.commands.register({ name: 'rvToggleReview', label: 'Daily review (Recall Vault)', iconName: 'fas fa-layer-group', execute: toggle });
    await joplin.commands.register({
      name: 'rvRescan',
      label: 'Rescan notes for highlights',
      execute: async () => {
        await scan();
        await render();
      }
    });
    await joplin.views.menuItems.create('rvMenuToggle', 'rvToggleReview', 'tools');
    await joplin.views.menuItems.create('rvMenuRescan', 'rvRescan', 'tools');
    await joplin.views.toolbarButtons.create('rvToolbarToggle', 'rvToggleReview', 'noteToolbar');
  }
};

if (typeof joplin !== 'undefined') joplin.plugins.register(plugin);
if (typeof module !== 'undefined') module.exports = { plugin, state, extractHighlights, grade, quoteFolderIds, scan, dueCards, onMessage };
