'use strict';
const path = require('path');
const calls = [];
let html = '';
let handler = null;
const settings = {};
const notes = [
  { id: 'n1', title: 'Book A', parent_id: 'f1', body: '---\ntags: x\n---\nIntro ==Attention is the scarcest resource we have.== end\n==short==\n' },
  { id: 'n2', title: 'Clip', parent_id: 'f2', body: '> The best way to remember is to retrieve, not to reread.\n> [!note] skip me please now\n' },
  { id: 'n3', title: 'Other', parent_id: 'f3', body: '> This quote is outside the folder and ignored.' }
];
const folders = [{ id: 'f1', title: 'Books', parent_id: '' }, { id: 'h', title: 'Highlights', parent_id: '' }, { id: 'f2', title: 'Sub', parent_id: 'h' }, { id: 'f3', title: 'Misc', parent_id: '' }];
global.joplin = {
  plugins: { register: (p) => { global.__plugin = p; } },
  settings: {
    registerSection: async () => {},
    registerSettings: async (s) => { for (const k of Object.keys(s)) settings[k] = s[k].value; },
    value: async (k) => settings[k],
    setValue: async (k, v) => { settings[k] = v; }
  },
  data: { get: async (p, q) => { const all = p[0] === 'notes' ? notes : folders; const s = (q.page - 1) * 2; return { items: all.slice(s, s + 2), has_more: s + 2 < all.length }; } },
  views: {
    panels: { create: async () => 'P', addScript: async () => {}, onMessage: async (_, h) => { handler = h; }, setHtml: async (_, h) => { html = h; }, show: async () => {}, visible: async () => false },
    menuItems: { create: async () => {} },
    toolbarButtons: { create: async () => {} }
  },
  commands: { register: async (c) => calls.push(c.name), execute: async (...a) => calls.push(a) }
};
const m = require(path.join(__dirname, 'src', 'index.js'));
(async () => {
  await global.__plugin.onStart();
  await m.scan();
  const texts = m.state.live.map((c) => c.text);
  if (texts.length !== 2) throw new Error('count ' + JSON.stringify(texts));
  if (!texts.includes('Attention is the scarcest resource we have.')) throw new Error('mark');
  if (!texts.includes('The best way to remember is to retrieve, not to reread.')) throw new Error('quote');
  if ((await m.dueCards()).length !== 0) throw new Error('due early');
  for (const id of Object.keys(m.state.cards)) m.state.cards[id].due = Date.now() - 1;
  await handler({ act: 'rescan' });
  if (!/2 due today/.test(html)) throw new Error('html ' + html);
  await handler({ act: 'open' });
  if (!calls.some((c) => Array.isArray(c) && c[0] === 'openNote')) throw new Error('open');
  await handler({ act: 'good' });
  if (!/1 due today/.test(html)) throw new Error('after good ' + html);
  await handler({ act: 'again' });
  if (!/0 due today/.test(html)) throw new Error('after again ' + html);
  const saved = JSON.parse(settings.rvCards);
  const iv = Object.values(saved).map((c) => c.interval).sort();
  if (iv.join() !== '1,1') throw new Error('iv ' + iv);
  console.log('ok', texts.length, calls.filter((c) => typeof c === 'string').join(','));
})().catch((e) => { console.error(e); process.exit(1); });
