/* UI for the draft coach. State lives in `st`; every view is a render function; clicks go through data-a actions. */
{
const D = window.ROV, E = Engine.create(D), H = E.H, LANES = E.LANES;
const $ = (s, r = document) => r.querySelector(s);
const raw = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* browsers split these loan words in the wrong place at the end of a line; a zero-width joiner keeps each one whole */
const GLUE = /ดาเมจ|แดช|สตัน|ซีรีส์|สโลว์|ฟลิก|คอมโบ|สแตก|สกิล/g, glue = s => s.replace(GLUE, w => w.split(/(?<=[\u0e01-\u0e2e][\u0e31-\u0e4e]*)(?=[\u0e40-\u0e44]?[\u0e01-\u0e2e])(?<![\u0e40-\u0e44])/).join('\u2060'));
const esc = s => glue(raw(s));
const LN = { ds: 'ออฟเลน', jg: 'ป่า', mid: 'กลาง', ad: 'แครี่', sp: 'โรม' }, LNL = { ds: 'ออฟเลน', jg: 'ป่า', mid: 'เลนกลาง', ad: 'แครี่', sp: 'โรม' };
const CN = { fighter: 'ไฟเตอร์', assassin: 'แอสแซสซิน', mage: 'เมจ', carry: 'แครี่', tank: 'แทงค์', support: 'ซัพพอร์ต' };
const SHORT = { 'Flowborn (Carry)': 'Flowborn แครี่', 'Flowborn (Mage)': 'Flowborn เมจ' };
const nm = n => SHORT[n] || n, lng = n => /\S{8,}/.test(nm(n)) ? 'long' : '';
/* two heroes share the word Flowborn: narrow places hide its second half, so the part that tells them apart always shows */
const nh = n => SHORT[n] ? esc(nm(n)).replace('Flowborn', 'Flow<i class="w">born</i>') : esc(nm(n));
const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I = {
  draft: ic('<rect x="3" y="4" width="18" height="14" rx="1"/><path d="M7 21l2-3M17 21l-2-3M7 9h4M13 13h4"/>'), plan: ic('<path d="M4 18c3-9 6 1 9-5s3-7 7-8M17 4h3.500v3.500"/><circle cx="4.500" cy="19.500" r="1.500"/>'),
  hero: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'), combo: ic('<circle cx="7" cy="12" r="4"/><circle cx="17" cy="12" r="4"/><path d="M11 12h2"/>'), meta: ic('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
  undo: ic('<path d="M8.500 5L4 9.500 8.500 14M4 9.500h10a5 5 0 0 1 0 10H9"/>'), star: ic('<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>'), x: ic('<path d="M5 5l14 14M19 5L5 19"/>'), reset: ic('<path d="M4.500 12a7.500 7.500 0 1 0 2.300-5.400M4 4v4.500h4.500"/>'), flag: ic('<path d="M6 21V4M6 5h11l-2.500 3.500L17 12H6"/>'), info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.01"/>'), save: ic('<path d="M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7"/>'), ask: ic('<path d="M4 5h16v11H10l-5 4v-4H4z"/>'), find: ic('<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/>'), dots: ic('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>')
};
/* hero pictures are shown straight from Garena's server; a page that may not load them, or a picture that fails, falls back to the class sign */
const PICS = window.claude ? null : D.pics, broken = new Set();
const glyph = n => `<svg aria-hidden="true"><use href="#c-${H[n].cls[0]}"/></svg>`;
const pic = (n, lazy) => PICS && PICS.h[n] && !broken.has(n) ? `<img class="pic" src="${raw(PICS.base + PICS.h[n])}" data-n="${raw(n)}" alt="" width="48" height="48"${lazy ? ' loading="lazy" decoding="async"' : ''}>` : '';
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('pic')) { broken.add(t.dataset.n); if (t.matches('.face')) t.outerHTML = `<em>${nh(t.dataset.n)}</em>`; else if (t.closest('.ban')) t.remove(); else t.outerHTML = glyph(t.dataset.n); } }, true);
const face = n => PICS && PICS.h[n] && !broken.has(n) ? `<img class="pic face" src="${raw(PICS.base + PICS.h[n])}" data-n="${raw(n)}" alt="${raw(nm(n))}" title="${raw(nm(n))}" width="24" height="24">` : `<em>${nh(n)}</em>`;
/* anything longer than a label waits behind a tap; what the person opened stays open when the page redraws */
const opened = new Set();
const fold = (k, title, body, c = '') => `<details class="fold ${c}" data-k="${raw(k)}" ${opened.has(k) ? 'open' : ''}><summary>${title}</summary><div class="fb">${body}</div></details>`;
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.k; if (k) opened[e.target.open ? 'add' : 'delete'](k); }, true);
/* lane signs, and the tier every portrait carries: the same letters as the tier page, a hero's best lane when no lane is named */
const li = l => `<svg class="li" aria-hidden="true"><use href="#l-${l}"/></svg>`, ci = c => `<svg class="li" aria-hidden="true"><use href="#c-${c}"/></svg>`;
const TIERS = Tier.TIERS.map(t => t[0]), tier = (n, m = st.mode, l) => Tier.build(E, m).tier(n, l), row = n => (TIERS.indexOf(tier(n)) + 9) % 9, byTier = (a, b) => row(a) - row(b) || E.meta(b, st.mode) - E.meta(a, st.mode);
const tb = t => t && `<i class="tb t${TIERS.indexOf(t)}">${t}</i>`;
const badge = (n, m) => tb(tier(n, m));
const photo = (n, extra = '') => `<span class="ph">${pic(n, 1) || glyph(n)}${extra}</span>`;
/* the portrait tile used everywhere: square face, tier in the corner, name below */
const tile = (n, c = '', attr = '', m, note = '') => `<button type="button" class="mag tile ${c}" ${attr} ${SHORT[n] && !attr.includes('aria-label') ? `aria-label="${esc(nm(n))} ${note}"` : ''}>${photo(n, note ? `<em class="gone">${note}</em>` : badge(n, m))}<b>${nh(n)}</b></button>`;
const mag = (n, c = '', tag = 'span', attr = '') => `<${tag} class="mag ${c}" ${attr}>${pic(n, tag === 'button') || glyph(n)}<b>${nh(n)}</b></${tag}>`;
const htile = (n, c = '', m) => tile(n, c, `data-a="hero" data-h="${esc(n)}" aria-label="ดูข้อมูล ${esc(nm(n))}"`, m);
const hbtn = (n, c = '') => mag(n, c, 'button', `type="button" data-a="hero" data-h="${esc(n)}" aria-label="ดูข้อมูล ${esc(nm(n))}"`);

/* ---------- state ---------- */
/* tournament first: it is what a new visitor gets; a saved choice stays */
const fresh = () => ({ mode: 'pro', first: 'us', us: [], them: [], banUs: [], banThem: [], used: { us: [], them: [] }, game: 1, go: 0, target: null, laneSel: null, back: null });
let st = fresh(), hist = [], view = 'draft';
let ui = { q: '', lane: '', cls: '', poolOnly: false, heroPool: false, allLanes: false, comboTab: 'combo', metaMode: 'pro', tlane: '', tf: {}, ask: '', askq: '', ans: '', asking: false };
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem('rovcoach.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('rovcoach.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const arr = v => Array.isArray(v) ? v : [], num = t => Number.isFinite(t) ? t : 0, known = n => typeof n === 'string' && Object.hasOwn(H, n), okMode = m => typeof m === 'string' && Object.hasOwn(D.rules.format, m);
/* the start question waits on an empty board until it is answered or the first hero goes in */
const placed = s => s.us.length + s.them.length + s.banUs.length + s.banThem.length > 0, starting = () => !st.go && !placed(st);
/* anything read from storage, the account or a hot reload goes through here, so a damaged value can never stop the page */
const clean = s => {
  const o = fresh(), seen = new Set(); if (!s || typeof s !== 'object') return o;
  if (okMode(s.mode)) o.mode = s.mode; if (okMode(s.back)) o.back = s.back; if (s.first === 'them') o.first = 'them';
  for (const k of ['us', 'them']) {
    o[k] = arr(s[k]).filter(p => p && known(p.hero) && !seen.has(p.hero) && seen.add(p.hero)).slice(0, 5).map(p => LANES.includes(p.lane) ? { hero: p.hero, lane: p.lane } : { hero: p.hero });
    o.used[k] = [...new Set(arr(s.used && s.used[k]).filter(known))];
  }
  for (const k of ['banUs', 'banThem']) o[k] = arr(s[k]).filter(n => known(n) || n === '-').slice(0, 5);
  o.go = s.go || placed(o) ? 1 : 0;
  o.game = Number.isInteger(s.game) && s.game > 0 && s.game < 20 ? s.game : 1 + Math.round(Math.max(o.used.us.length, o.used.them.length) / 5);
  /* a pen that was left on comes back after undo or a reload */
  const t = s.target; if (t && !t.once && ['us', 'them'].includes(t.side) && ['ban', 'pick'].includes(t.kind)) o.target = { side: t.side, kind: t.kind };
  return o;
};

/* what belongs to the player: heroes they play, their lane, saved drafts. Every item has its own time, so two devices merge in any order */
let my = { pool: {}, lane: ['', 0], saves: [], gone: {} }, pool = [], myLane = '', saves = [];
const unpack = d => {
  const o = { pool: {}, lane: ['', 0], saves: [], gone: {} }; if (!d || typeof d !== 'object') return o; const old = num(d.poolT) || 1;
  for (const x of arr(d.pool)) if (known(x)) o.pool[x] = [1, old]; else if (x && known(x.h)) o.pool[x.h] = [x.on ? 1 : 0, num(x.t)];
  if (LANES.includes(d.lane)) o.lane = [d.lane, old]; else if (d.lane && typeof d.lane === 'object' && (d.lane.v === '' || LANES.includes(d.lane.v))) o.lane = [d.lane.v, num(d.lane.t)];
  for (const x of arr(d.gone)) if (typeof x === 'string') o.gone[x] = 1; else if (x && typeof x.id === 'string') o.gone[x.id] = num(x.t);
  for (const s of arr(d.saves)) if (s && typeof s.id === 'string' && s.d && typeof s.d === 'object') o.saves.push({ id: s.id, t: num(s.t), d: clean(s.d) });
  return o;
};
const pack = o => JSON.parse(JSON.stringify({ v: 2, pool: Object.entries(o.pool).map(([h, [on, t]]) => ({ h, on, t })), lane: { v: o.lane[0], t: o.lane[1] }, saves: o.saves, gone: Object.entries(o.gone).map(([id, t]) => ({ id, t })) }));
const merge = (a, b) => {
  const o = { pool: { ...a.pool }, lane: b.lane[1] > a.lane[1] ? b.lane : a.lane, saves: [], gone: Object.fromEntries(Object.entries({ ...a.gone, ...b.gone }).sort((x, y) => y[1] - x[1]).slice(0, 200)) }, m = new Map();
  for (const [h, v] of Object.entries(b.pool)) if (!o.pool[h] || v[1] > o.pool[h][1]) o.pool[h] = v;
  for (const s of [...b.saves, ...a.saves]) if (!(s.id in o.gone)) m.set(s.id, s);
  o.saves = [...m.values()].sort((x, y) => y.t - x.t).slice(0, 40); return o;
};
const mark = o => JSON.stringify([Object.entries(o.pool).sort(), o.lane, o.saves.map(s => s.id).sort(), Object.keys(o.gone).sort()]);
const adopt = o => { my = o; pool = Object.entries(o.pool).filter(x => x[1][0]).sort((a, b) => a[1][1] - b[1][1]).map(x => x[0]); myLane = o.lane[0]; saves = o.saves; };
const keepMy = () => { adopt(my); const ok = LS.set('me', pack(my)); push(); return ok || !!cloud; };

const persist = () => { if (placed(st)) st.go = 1; LS.set('draft', st); LS.set('hist', hist.slice(-20)); if ((ui.ans || ui.asking) && boardKey() !== askFor) stopAsk(true); };
const snap = () => { hush(); hist.push(JSON.stringify(st)); if (hist.length > 60) hist.shift(); };
const FMT = () => D.rules.format[st.mode], BK = { us: 'banUs', them: 'banThem' };
/* ranked has 5 bans and pro has 4: the fifth stays in memory while the pro board hides it */
const bansOf = side => st[BK[side]].slice(0, FMT().bans);
const eng = () => ({ ...st, used: st.mode === 'pro' ? st.used : { us: [], them: [] }, banUs: bansOf('us').filter(n => n !== '-'), banThem: bansOf('them').filter(n => n !== '-'), pool });
const boardKey = () => JSON.stringify([st.us, st.them, myLane]);

/* ---------- draft order ---------- */
function stepAt() {
  if (st.us.length >= 5 && st.them.length >= 5) return -1;
  const f = FMT(), c = { us: { ban: 0, pick: 0 }, them: { ban: 0, pick: 0 } }, have = { us: { ban: st.banUs.length, pick: st.us.length }, them: { ban: st.banThem.length, pick: st.them.length } };
  /* every ban comes before the 7th pick, so on a nearly full board missing bans are no longer asked for */
  for (let i = 0; i < f.order.length; i++) { const { side, kind } = stepOf(i); if (kind === 'ban' && st.us.length + st.them.length > 6) continue; if (++c[side][kind] > have[side][kind]) return i; }
  return -1;
}
const stepOf = i => { const [who, kind] = FMT().order[i]; return { side: (who === 'A') === (st.first === 'us') ? 'us' : 'them', kind }; };
/* suggestions are always for our team: on the enemy's turn this is our next step after theirs */
function ourStep(c) {
  if (!c || c.side === 'us') return c; const n = { ban: 0, pick: 0 }, have = { ban: st.banUs.length, pick: st.us.length }, late = st.us.length + st.them.length > 6;
  for (let i = 0; i < FMT().order.length; i++) { const { side, kind } = stepOf(i); if (side !== 'us' || (kind === 'ban' && late)) continue; if (++n[kind] > have[kind]) return { side, kind }; }
  return null;
}
const nextStep = () => { const i = stepAt(); return i < 0 ? null : stepOf(i); };
/* a side that picks twice in a row by the official order: which of the two this one is, as [2, 2] */
function runOf(c) {
  const i = stepAt(), O = FMT().order, same = k => O[k] && O[k][0] === O[i][0] && O[k][1] === 'pick'; if (i < 0 || c.kind !== 'pick' || stepOf(i).kind !== 'pick' || stepOf(i).side !== c.side) return null;
  let a = i, z = i; while (same(a - 1)) a--; while (same(z + 1)) z++; return z > a ? [i - a + 1, z - a + 1] : null;
}
/* a tournament bans and picks in two rounds: the one the next hero of this row belongs to */
function roundOf(c) {
  const O = FMT().order, part = k => O.reduce((n, x, i) => n + (i <= k && x[1] === c.kind && (!i || O[i - 1][1] !== c.kind)), 0); if (part(O.length) < 2) return '';
  let n = c.kind === 'ban' ? bansOf(c.side).length : st[c.side].length; const k = O.findIndex((x, i) => { const s = stepOf(i); return s.side === c.side && s.kind === c.kind && n-- === 0; }); return k < 0 ? '' : `${c.kind === 'ban' ? 'แบน' : 'เลือก'}รอบ ${part(k)}`;
}
/* a hero is being changed: it has left its place, and comes back unless another one is entered */
const swapping = () => !!st.target && !!st.target.swap;
/* the next hero goes to the end of its row, or into the place that was opened */
const put = (L, x) => { const at = st.target ? st.target.at : null; L.splice(at ?? L.length, 0, x); };
const full = (side, kind) => kind === 'ban' ? bansOf(side).length >= FMT().bans : st[side].length >= 5;
const cur = () => st.target && !full(st.target.side, st.target.kind) ? st.target : nextStep();
/* a pen the user tapped stays on until its row is full; tapping one empty slot counts once */
const locked = () => !!st.target && !st.target.once && !full(st.target.side, st.target.kind);
const count = c => c.kind === 'ban' ? `${bansOf(c.side).length}/${FMT().bans}` : `${st[c.side].length}/5`;
/* whose turn it is, in words: we choose, but the enemy's heroes are only written down */
const turnText = c => swapping() ? `เปลี่ยน ${esc(nm(st.target.swap))}` : c.side === 'us' ? `เรา${c.kind === 'ban' ? 'แบน' : 'เลือก'}` : `ใส่ตัวที่ศัตรู${c.kind === 'ban' ? 'แบน' : 'เลือก'}`;
/* the count, then the round and which of two; the little boxes are the two places that share this turn */
function countText(c) {
  if (swapping()) return '<small class="rd">เลือกตัวใหม่</small>'; const r = runOf(c), L = [roundOf(c), r && `<em class="run">ตัวที่ ${r[0]} จาก ${r[1]}<i class="pips" aria-hidden="true">${Array.from({ length: r[1] }, (_, i) => `<i class="${i < r[0] - 1 ? 'f' : ''}"></i>`).join('')}</i></em>`].filter(Boolean);
  return `<small>${count(c)}</small>${L.length ? ` <small class="rd">${L.join(' <i class="dot"></i>')}</small>` : ''}`;
}
const act = c => `${c.side === 'us' ? 'เรา' : 'ศัตรู'}${c.kind === 'ban' ? 'แบน' : 'เลือก'}`;
/* suggestions stick to the lane the user tapped, or to their own lane while it is empty */
const myOpenLane = () => myLane && !ui.allLanes && !E.context(eng()).usL[myLane] ? myLane : null;
const laneOn = c => !c || c.kind !== 'pick' ? null : st.laneSel || (c.side === 'us' ? myOpenLane() : null);
/* why hero n cannot be used for step c; empty when it can */
const GONE = { used: 'ใช้แล้ว', pick: 'เลือกแล้ว', ban: 'แบนแล้ว' };
function goneBy(n, c, cx) {
  if (c.kind === 'pick' && cx.used[c.side].has(n)) return 'used';
  if (!cx.blocked.has(n)) return '';
  const picked = cx.us.includes(n) || cx.them.includes(n);
  /* ranked bans happen at the same time, so both teams can ban the same hero */
  if (c.kind === 'ban' && FMT().sim && !picked && !bansOf(c.side).includes(n)) return '';
  return picked ? 'pick' : 'ban';
}
function stop(n, c, cx = E.context(eng())) {
  if (!c) return 'ดราฟต์เต็มแล้ว แตะชื่อบนกระดานเพื่อแก้';
  const g = goneBy(n, c, cx); return !g ? '' : g === 'used' ? `${nm(n)} ใช้ไปแล้วในซีรีส์นี้` : `${nm(n)} ถูก${g === 'pick' ? 'เลือก' : 'แบน'}ไปแล้ว`;
}
let last = null, lastAt = 0;
const toTop = () => { const a = $('.recs'), g = $('.draft>.pick .grid'); if (a) a.scrollLeft = 0; if (g) g.scrollTop = 0; };
function place(n, lane) {
  const c = cur(), cx = E.context(eng()), no = stop(n, c, cx); if (no) { toast(no); return false; }
  if (Date.now() - lastAt < 300) return false; lastAt = Date.now(); const typed = !!ui.q; /* a double tap must not fill the next slot too */
  if (swapping()) hush(); else snap(); /* changing a hero is one step, already remembered when the old one left */
  if (c.kind === 'ban') put(st[BK[c.side]], n);
  else { const taken = c.side === 'us' ? cx.usL : cx.themL, l = st.laneSel || lane || (ui.lane && !taken[ui.lane] && E.mainLanes(n, st.mode).includes(ui.lane) ? ui.lane : ''); put(st[c.side], l ? { hero: n, lane: l } : { hero: n }); }
  const keep = locked(); if (!keep) st.target = null; st.laneSel = null; ui.q = ''; ui.lane = ''; ui.cls = ''; last = n; persist(); const stay = keep && $('#sheet').dataset.k === 'picker';
  if (stay) { render(); freshPicker(); $('.sheet').scrollTop = 0; if (typed) $('.sheet #q').focus({ preventScroll: true }); } else { closeSheet(); render(); }
  toTop();
  /* the board shows the result and undo is in the top row; a message is only needed while something hides them */
  if (stay || view !== 'draft') toast(`${act(c)} ${nm(n)}`, A.undo); else $('#say').textContent = `${act(c)} ${nm(n)} ${cur() ? turnText(cur()) : 'ดราฟต์ครบแล้ว'}`; return true;
}

/* ---------- pieces ---------- */
const tight = matchMedia('(max-width:759px),(max-height:519px)'), wide = matchMedia('(min-width:760px)'), inline = () => wide.matches && !tight.matches;
const POS = { us: { ds: [12, 40], jg: [14, 63], mid: [37, 56], ad: [61, 88.5], sp: [35, 79.5] }, them: { ds: [40, 11.5], jg: [80, 27], mid: [56, 37], ad: [88, 50], sp: [83, 73] } };
const MAP = `<svg class="bg" viewBox="0 0 100 80" aria-hidden="true" preserveAspectRatio="none"><path d="M12 10C30 20 38 34 50 40S72 60 88 71" fill="none" stroke="var(--river)" stroke-width="8" stroke-linecap="round"/><g fill="none" stroke="var(--lane)" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"><path d="M9 68V14Q9 8 16 8H86"/><path d="M14 72H84Q91 72 91 65V12"/><path d="M13 67L87 13"/></g><path d="M2.500 78V67.500a3 3 0 0 1 3-3h1a8 8 0 0 1 8 8V75a3 3 0 0 1-3 3z" fill="var(--us-m)" opacity=".9"/><path d="M97.500 2v10.500a3 3 0 0 1-3 3h-1a8 8 0 0 1-8-8V5a3 3 0 0 1 3-3z" fill="var(--them-m)" opacity=".9"/><g fill="var(--card)" stroke="var(--us-m)" stroke-width="1"><circle cx="9" cy="54" r="1.700"/><circle cx="9" cy="28" r="1.700"/><circle cx="30" cy="72" r="1.700"/><circle cx="52" cy="72" r="1.700"/><circle cx="26" cy="57.5" r="1.700"/></g><g fill="var(--card)" stroke="var(--them-m)" stroke-width="1"><circle cx="91" cy="28" r="1.700"/><circle cx="91" cy="54" r="1.700"/><circle cx="70" cy="8" r="1.700"/><circle cx="26" cy="8" r="1.700"/><circle cx="75" cy="21.7" r="1.700"/></g><g fill="var(--card)" stroke="var(--line2)" stroke-width=".8"><circle cx="31" cy="22" r="3"/><circle cx="68" cy="53" r="3"/></g></svg>`;
/* drawn after the strokes and clear of every ring in DRAW */
const PITS = `<svg class="bg" viewBox="0 0 100 80" preserveAspectRatio="none" aria-hidden="true"><text class="lbl" x="31" y="30.500">${esc(D.rules.names.slayer)}</text><text class="lbl" x="70" y="45.500">${esc(D.rules.names.dragon)}</text></svg>`;
const isCur = (c, side, lane) => c && c.side === side && c.kind === 'pick' && laneOn(c) === lane;
const slotAttr = (side, lane, hero) => `data-a="slot" data-side="${side}" data-lane="${lane}" ${hero ? `data-h="${esc(hero)}"` : ''} aria-label="${side === 'us' ? 'ทีมเรา' : 'ศัตรู'} ${LNL[lane]}${side === 'us' && lane === myLane ? 'ของคุณ' : ''} ${hero ? esc(nm(hero)) : 'ว่าง'}"`;
const slot = (side, lane, hero, c) => `<button type="button" class="slot ${side} ${hero ? 'on' : ''} ${isCur(c, side, lane) ? 'cur' : ''} ${side === 'us' && lane === myLane ? 'me' : ''} ${hero && hero === last ? 'drop' : ''}" ${slotAttr(side, lane, hero)}>${hero ? `<span class="mag">${photo(hero, li(lane))}<b>${nh(hero)}</b></span>` : `<span class="hole">${li(lane)}</span><b>${LN[lane]}</b>`}${side === 'us' && lane === myLane ? '<i class="you">คุณ</i>' : ''}</button>`;
/* the two labels of a team are its pens: tap one to keep filling that row */
const pen = (side, kind, c, body) => `<button type="button" class="pen ${side}" data-a="pen" data-side="${side}" data-kind="${kind}" aria-pressed="${!!c && c.side === side && c.kind === kind}" aria-label="${act({ side, kind })} ${count({ side, kind })}">${body}<small>${count({ side, kind })}</small></button>`;
function bansRow(side, c) {
  const L = bansOf(side), k = FMT().bans, on = c && c.side === side && c.kind === 'ban', at = on && st.target && st.target.at != null ? st.target.at : -1; if (at >= 0) L.splice(at, 0, '');
  const now = at >= 0 ? at : L.length, real = i => at < 0 || i < at || swapping() ? i : i === at ? 9 : i - 1;
  return `<div class="bans ${side}">${pen(side, 'ban', c, 'แบน')}<ul style="--k:${k}">${Array.from({ length: k }, (_, i) => `<li><button type="button" class="ban ${L[i] ? 'on ' + lng(L[i]) : ''} ${on && i === now ? 'cur' : ''} ${L[i] === '-' ? 'skip' : ''}" data-a="ban" data-side="${side}" data-i="${real(i)}" aria-label="${L[i] === '-' ? 'เปิดช่องแบนที่ข้าม' : (side === 'us' ? 'เรา' : 'ศัตรู') + 'แบนช่อง ' + (i + 1) + (L[i] ? ' ' + esc(nm(L[i])) : '')}" ${known(L[i]) ? `title="${esc(nm(L[i]))}"` : ''}>${L[i] ? `${L[i] === '-' ? '' : pic(L[i])}<span>${L[i] === '-' ? 'ข้าม' : nh(L[i])}</span>` : ''}</button></li>`).join('')}</ul></div>`;
}
const DRAW = { wombo: ['M22 58Q36 50 46 42T62 49', 'M58.500 45l4.500 4.500-6 .5', 'M62 53a9 6 0 1 0 18 0a9 6 0 1 0-18 0'], dive: ['M20 50Q40 26 74 28', 'M70 24.500l5 3.500-5 3', 'M44 62Q66 62 76 38', 'M71.500 41l5-4 1 6'], protect: ['M51 70a14 8 0 1 0 28 0a14 8 0 1 0-28 0', 'M40 62Q46 62 51 65', 'M46.500 60.500l5 4.500-6 1.500'], poke: ['M42 44L58 34', 'M53.500 34l5-.5-2 5', 'M62 66L76 50', 'M71 51.500l5.500-2-1 6'], pick: ['M20 52Q30 34 50 25', 'M45 24l6 1-3 5', 'M52 22a10 6 0 1 0 20 0a10 6 0 1 0-20 0'], split: ['M12 34Q12 12 34 12L58 12', 'M53 8.500l6 3.500-6 3.500', 'M42 46Q56 48 64 58', 'M59 56.500l6 2.500-1-6.500'] };
const SAY = { wombo: 'รวมกันมารอไฟต์ที่มังกร แล้วลงอัลติพร้อมกัน', dive: 'อ้อมเข้าสองทาง ไปให้ถึงแนวหลังเขา', protect: 'ยืนล้อมแครี่ รอให้เขาเป็นฝ่ายเข้ามา', poke: 'ยืนห่างแล้วตอดจากสองมุมก่อนเข้า', pick: 'ซุ่มทางเข้าป่าเขา จับคนที่เดินมาเดี่ยว', split: 'คนหนึ่งดันเลนข้าง ที่เหลือยืนยื้อฝั่งมังกร' };
/* the first thing on an empty board: tournament or ranked, who picks first and, only if they like, the player's lane. Nothing below waits for an answer. Later games of a series only ask who picks first */
const orderDots = first => { const O = FMT().order, u = i => (O[i][0] === 'A') === (first === 'us'); return `<span class="ord" aria-hidden="true">${O.map((x, i) => x[1] !== 'pick' ? '' : `<i class="${u(i) ? 'u' : 't'}${i && (O[i - 1][1] !== 'pick' || u(i - 1) !== u(i)) ? ' g' : ''}"></i>`).join('')}</span>`; };
const undoBtn = () => `<button type="button" class="btn sm" data-a="undo" ${hist.length ? '' : 'disabled'} aria-label="ย้อน">${I.undo}<span>ย้อน</span></button>`;
const laterGame = () => st.mode === 'pro' && st.used.us.length + st.used.them.length > 0;
const startCard = () => {
  const later = laterGame();
  return `<section class="start card ${later ? 'later' : ''}" aria-labelledby="stq"><div class="sh"><h2 id="stq">ใครเลือกก่อน</h2>${later ? '' : modeSeg()}${inline() ? '' : undoBtn()}</div><div class="two">${[['us', 'เรา', 'ฟ้า'], ['them', 'ศัตรู', 'แดง']].map(([k, t, col]) => `<button type="button" class="${k}" data-a="first" data-v="${k}"><b>${t}เลือกก่อน</b>${st.mode === 'pro' ? `<small>เราอยู่ฝั่ง${col}</small>` : ''}${orderDots(k)}</button>`).join('')}</div>${later ? '' : `<div class="who" role="group" aria-label="คุณเล่นตำแหน่งไหน"><span>คุณเล่น<br>ตำแหน่งไหน</span>${LANES.map(l => `<button type="button" data-a="mylane" data-v="${l}" aria-pressed="${myLane === l}" aria-label="${LNL[l]}">${li(l)}<b>${LN[l]}</b></button>`).join('')}</div>`}</section>`;
};
/* whose turn it is, and the few switches that belong to this step */
function turnRow(c) {
  const n = nextStep(), lane = laneOn(c), us = c && c.side === 'us', pick = c && c.kind === 'pick', off = c && st.target && !swapping() && n && (n.side !== c.side || n.kind !== c.kind), u = st.used, used = u.us.length + u.them.length;
  const who = !c ? '<b>ครบ 10 ตัว</b>' : `<b class="${c.side}">${turnText(c)}</b> ${countText(c)}`;
  const one = c && !pick && !swapping() ? '<button type="button" class="chip" data-a="skipban" aria-label="ข้ามช่องแบนนี้">ข้าม</button>' : '', every = c && !pick && !swapping() && n && n.kind === 'ban' ? '<button type="button" class="chip" data-a="skipbans"><span>ข้าม<i class="lw">แบน</i>ทั้งหมด</span></button>' : '', order = off ? '<button type="button" class="chip" data-a="auto">ตามลำดับ</button>' : '';
  const chips = [lane ? `<button type="button" class="chip on" data-a="alllanes" aria-pressed="true" aria-label="แสดงเฉพาะ${LNL[lane]} แตะเพื่อดูทุกเลน">${li(lane)}${LNL[lane]}${I.x}</button>` : us && pick && myLane && !E.context(eng()).usL[myLane] ? `<button type="button" class="chip" data-a="mylanes" aria-pressed="false">${li(myLane)}เฉพาะ${LNL[myLane]}</button>` : '',
    us && pick && pool.length ? `<button type="button" class="chip" data-a="poolonly" aria-pressed="${ui.poolOnly}" aria-label="เฉพาะตัวที่ฉันเล่น ${pool.length} ตัว">${I.star}ที่ฉันเล่น</button>` : '',
    swapping() ? '<button type="button" class="chip" data-a="undo">ยกเลิก</button>' : '', off ? every + order + one : one + every,
    st.mode === 'pro' && used ? `<button type="button" class="chip used" data-a="usedopen" aria-label="เกมที่ ${st.game} ใช้ฮีโร่ไปแล้ว เรา ${u.us.length} ศัตรู ${u.them.length}">เกมที่ ${st.game}</button>` : ''].join('');
  return `<div class="bh"><p class="turn">${who}</p><div class="ah chips row">${chips}</div></div>`;
}
function board(c) {
  const cx = E.context(eng());
  return `<section class="board card" aria-label="กระดานดราฟต์">${inline() ? '' : turnRow(c)}<div class="teams">${['us', 'them'].map(s => `<div class="team ${s} ${c && c.side === s ? 'on-' + c.kind : ''}">${pen(s, 'pick', c, `<b>${s === 'us' ? 'เรา' : 'ศัตรู'}</b>`)}<div class="line ${s}">${LANES.map(l => slot(s, l, (s === 'us' ? cx.usL : cx.themL)[l], c)).join('')}</div>${bansRow(s, c)}</div>`).join('')}</div></section>`;
}
/* the finished draft on a small map: ten faces and the way our team wants to move */
function teamMap() {
  const cx = E.context(eng()), sty = E.style(cx.us)[0][0];
  return `<figure class="mapbox"><div class="map">${MAP}<svg class="bg" viewBox="0 0 100 80" preserveAspectRatio="none" aria-hidden="true">${DRAW[sty].map(d => `<path class="stroke" pathLength="1" d="${d}"/>`).join('')}</svg>${PITS}${['them', 'us'].map(s => LANES.map(l => { const n = (s === 'us' ? cx.usL : cx.themL)[l], [x, y] = POS[s][l]; return n ? `<span class="pin ${s}" style="left:${x}%;top:${y}%">${face(n)}</span>` : ''; }).join('')).join('')}</div><figcaption class="cap">${SAY[sty]}</figcaption></figure>`;
}
const usedSheet = () => openSheet(`<header><h2>เกมที่ ${st.game} ใช้ไปแล้ว</h2>${xBtn}</header>${['us', 'them'].map(s => `<div class="opt"><b class="${s}">${s === 'us' ? 'เรา' : 'ศัตรู'} ${st.used[s].length}</b><div class="mags tiles">${st.used[s].map(n => tile(n, '', `data-a="unuse" data-side="${s}" data-h="${esc(n)}" aria-label="เอา ${esc(nm(n))} ออกจากตัวที่ใช้แล้ว"`)).join('')}</div></div>`).join('')}<p class="small soft">แตะตัวที่ใส่ผิดเพื่อเอาออก</p><div class="menu"><button type="button" class="btn" data-a="newseries">เริ่มซีรีส์ใหม่</button></div>`, '', 'used');
const whyLi = r => `<li class="why ${r.tone}"><span>${esc(r.text.replace('Flowborn (Mage)', 'Flowborn เมจ').replace('Flowborn (Carry)', 'Flowborn แครี่'))}</span></li>`;
const NEEDS = E.NEED.map(n => [n.text, { front: 'แนวหน้า', engage: 'ตัวเปิด', cc: 'สกิลหยุด', dps: 'ดาเมจต่อเนื่อง', clear: 'เคลียร์เวฟ' }[n.id]]), needTag = t => (NEEDS.find(x => x[0] === t) || [0, /เวทน้อย/.test(t) ? 'ดาเมจเวท' : /กายภาพน้อย/.test(t) ? 'ดาเมจกายภาพ' : ''])[1];
/* the heroes entered last come first in the reasons */
const since = n => Math.max(st.us.findIndex(p => p.hero === n), st.them.findIndex(p => p.hero === n));
function tags(r, k) {
  const who = (L, f) => [...new Set(L.filter(f).map(x => x.hero))].filter(n => H[n]).sort((a, b) => since(b) - since(a)).slice(0, 3), tg = (c, t, L = []) => `<span class="tg ${c}">${t}${L.map(face).join('')}${L.length ? `<i class="nms ${L.length > 1 ? 'more' : ''}">${L.map(nh).join(', ')}</i>` : ''}</span>`, out = [];
  const beat = who(r.good, x => x.tone === 'counter'), pair = who(r.good, x => x.tone === 'syn'), lose = who(r.bad, x => x.text.startsWith('แพ้ทาง')), need = r.good.filter(x => x.tone === 'need').map(x => needTag(x.text)).filter(Boolean).slice(0, 2);
  if (beat.length) out.push(tg('good', 'ชนะทาง', beat));
  if (pair.length) out.push(tg('syn', k === 'ban' ? 'ตัดคู่' : 'เข้าคู่', pair));
  if (r.good.some(x => x.hero === 'trio')) out.push(tg('syn', 'ครบคอมโบ'));
  if (!out.length && need.length) out.push(tg('', 'เติม' + need.join(' ')));
  if (out.length < 2 && k === 'ban' && H[r.hero].bomb) out.push(tg('', 'ระเบิดทีม'));
  if (out.length < (k === 'ban' ? 2 : 1)) { const h = H[r.hero], b = k === 'ban' && st.mode !== 'pro'; out.push(tg('', b ? `แรงก์แบน ${Math.round(h.rank[2])}%` : `โปรหยิบหรือแบน ${Math.round(100 * h.presence)}%`)); }
  if (lose.length) out.push(tg('bad', 'แพ้ทาง', lose));
  return out.join('');
}
/* while an enemy hero is being entered, a tap here only opens the hero, so our plan never lands on their side */
const recCard = (r, k, i, wait) => `<li class="rec ${i ? '' : 'best'}"><button type="button" data-a="${wait ? 'hero' : 'place'}" data-h="${esc(r.hero)}" data-lane="${r.lane}" aria-label="${wait ? 'ดูข้อมูล' : k === 'ban' ? 'แบน' : 'เลือก'} ${esc(nm(r.hero))} ${r.score} คะแนน">${photo(r.hero, badge(r.hero) + (k === 'ban' ? '' : li(r.lane)) + `<span class="sc">${r.score}</span>`)}<b>${nh(r.hero)}</b><span class="ln sr">${LNL[r.lane]}</span></button></li>`;
const recTitle = (c, o = ourStep(c)) => `${c.side === 'us' ? '' : 'ตาหน้าเรา'}ควร${o.kind === 'ban' ? 'แบน' : 'เลือก'}`;
/* one line of reasons: the best suggestion, or the one under the mouse */
const detail = (r, k) => `<p class="dn"><b>${esc(nm(r.hero))}</b><span>${LNL[r.lane]}</span></p><div class="tags row">${tags(r, k)}</div><button type="button" class="icon" data-a="hero" data-h="${esc(r.hero)}" aria-label="ดูเหตุผลทั้งหมดและข้อมูล ${esc(nm(r.hero))}">${I.info}</button>`;
let recCache = [];
function getRecs(c) {
  const o = ourStep(c); if (!o) return []; const e = eng();
  return o.kind === 'ban' ? E.suggestBans('us', e) : E.suggestPicks('us', e, { lane: c.side === 'us' ? laneOn(c) : myOpenLane(), poolOnly: ui.poolOnly });
}
/* wide screens have room for the first lines of the plan next to the map */
const keyRows = () => `<ul class="key">${Plan.brief(E, eng(), D).map(([k, , who, side]) => [k, [...new Set((who || []).filter(Boolean))], side]).filter(x => x[1].length).slice(0, 4).map(([k, L, side]) => `<li><b>${k}</b>${L.map(n => hbtn(n, side + ' sm')).join('')}</li>`).join('')}</ul>`;
function advice(c) {
  if (!c) return `<section class="advice card fin" tabindex="-1"><div class="say1"><h2>ดราฟต์ครบแล้ว</h2><p class="lead">${esc(Plan.headline(E, eng(), D))}</p><div class="chips"><button type="button" class="btn go" data-a="tab" data-v="plan">${I.plan}เปิดแผนเล่น</button>${st.mode === 'pro' ? '<button type="button" class="btn" data-a="nextgame">เกมถัดไป</button>' : ''}<button type="button" class="btn" data-a="save" aria-label="บันทึก">${I.save}<span>บันทึก</span></button></div>${inline() ? keyRows() : ''}</div>${teamMap()}</section>`;
  const o = ourStep(c), wait = c.side !== 'us', L = recCache.slice(0, 10);
  if (!o) return `<section class="advice card ours wait" tabindex="-1" aria-label="คำแนะนำ"><h2>ทีมเราครบแล้ว</h2><p class="none soft">ใส่ตัวที่เหลือของศัตรู</p></section>`;
  return `<section class="advice card ours ${wait ? 'wait' : ''}" tabindex="-1" aria-label="คำแนะนำ"><h2>${recTitle(c)}</h2>${L.length ? `<ol class="recs row">${L.map((r, i) => recCard(r, o.kind, i, wait)).join('')}</ol><div class="detail" data-h="${esc(L[0].hero)}">${detail(L[0], o.kind)}</div>` : `<p class="none soft">${ui.poolOnly && o.kind === 'pick' ? 'ตัวที่คุณเล่นไม่เหลือแล้ว' : 'ไม่มีตัวที่เหมาะกับเลนนี้แล้ว'}</p>`}</section>`;
}
const norm = s => s.toLowerCase().replace(/ร์|ล์/g, '').replace(/[\s'’().\-\u0e47-\u0e4e]/g, ''), keys = {};
const keysOf = n => keys[n] || (keys[n] = [...new Set([n, nm(n), ...H[n].th].map(norm))]);
const matches = (n, q) => { if (!q) return true; const k = norm(q); return keysOf(n).some(t => t.includes(k)); };
/* how well a name fits what was typed: whole name, start of the name, somewhere inside */
const fit = (n, q) => { const k = norm(q), t = keysOf(n); return t.includes(k) ? 3 : t.some(x => x.startsWith(k)) ? 2 : t.some(x => x.includes(k)) ? 1 : 0; };
/* near misses when nothing matches: closest names by typing distance against the start of each name */
const dist = (a, b) => { let r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const t = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } } return Math.min(...r.slice(Math.max(0, a.length - 1))); };
const near = q => { const k = norm(q); if (k.length < 3) return []; return E.names.map(n => [n, Math.min(...keysOf(n).map(t => dist(k, t)))]).filter(x => x[1] <= Math.ceil(k.length / 4)).sort((a, b) => a[1] - b[1]).slice(0, 6).map(x => x[0]); };
const GUESS = '<p class="soft" style="grid-column:1/-1">หมายถึงตัวนี้หรือเปล่า</p>', NONE = q => `<p class="soft" style="grid-column:1/-1">ไม่พบ "${esc(q)}" ลองพิมพ์ชื่ออังกฤษหรือชื่อไทยสั้น ๆ</p>`;
function grid(c) {
  const cx = E.context(eng()), lane = ui.q ? '' : ui.lane, cls = ui.q ? '' : ui.cls, mine = !ui.q && ui.poolOnly && c && c.side === 'us' && c.kind === 'pick';
  let L = E.names.filter(n => matches(n, ui.q) && (!lane || E.mainLanes(n, st.mode).includes(lane)) && (!cls || H[n].cls.includes(cls)) && (!mine || pool.includes(n))), guess = false;
  /* strongest first; heroes that are already taken wait at the end */
  const gone = new Set(L.filter(n => stop(n, c, cx)));
  L.sort((a, b) => (ui.q ? fit(b, ui.q) - fit(a, ui.q) : gone.has(a) - gone.has(b)) || byTier(a, b) || a.localeCompare(b)); if (!L.length && ui.q) { L = near(ui.q); guess = L.length > 0; }
  return L.length ? (guess ? GUESS : '') + L.map(n => { const no = stop(n, c, cx); return tile(n, `${no ? 'off' : ''} ${pool.includes(n) ? 'star' : ''}`, `data-a="place" data-h="${esc(n)}" ${no ? `aria-disabled="true" title="${esc(no)}"` : ''}`, undefined, no && c ? GONE[goneBy(n, c, cx)] : ''); }).join('') : ui.q ? NONE(ui.q) : '<p class="soft" style="grid-column:1/-1">ไม่มีฮีโร่ที่ตรงตัวกรอง</p>';
}
/* Enter only places a hero when there is no doubt which one is meant */
function enter(q, box) {
  if (!q.trim()) return; const c = cur(), hit = E.names.filter(n => fit(n, q) === 3), some = hit.length === 1 ? hit : E.names.filter(n => matches(n, q));
  if (some.length === 1) return void place(some[0]);
  toast(some.length ? 'ตรงหลายตัว พิมพ์ชื่อให้ครบหรือแตะเลือก' : near(q).length ? 'ไม่มีชื่อนี้ แตะตัวที่ใกล้เคียงได้เลย' : 'ไม่พบชื่อนี้'); if (!wide.matches) box.blur();
}
const chip = (a, v, on, sign, t) => `<button type="button" class="chip" data-a="${a}" data-v="${v}" aria-pressed="${on}" ${sign ? `title="${t}" aria-label="${t}"` : ''}>${sign}<span>${t}</span></button>`;
const laneChips = (v, every = 1) => `<div class="chips row" role="group" aria-label="เลน">${every ? chip('plane', '', v === '', '', 'ทุกเลน') : ''}${LANES.map(l => chip('plane', l, v === l, li(l), LNL[l])).join('')}</div>`;
const clsChips = v => `<div class="chips row" role="group" aria-label="สาย">${chip('pcls', '', v === '', '', 'ทุกสาย')}${Object.entries(CN).map(([k, t]) => chip('pcls', k, v === k, ci(k), t)).join('')}</div>`;
const searchBox = (id, hint, label = hint) => `<label class="sbox">${I.find}<input class="search" id="${id}" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="${hint}" aria-label="${label}" value="${raw(ui.q)}"></label>`;
/* one row of filters: signs only, the chosen one shows its name */
const filters = box => `<div class="filters">${box ? searchBox('q', 'ค้นหาฮีโร่') : `<button type="button" class="icon find" data-a="picker" aria-label="ค้นหาฮีโร่">${I.find}</button>`}<div class="chips row signs" role="group" aria-label="ตัวกรอง">${chip('plane', '', !ui.lane && !ui.cls, '', 'ทั้งหมด')}${LANES.map(l => chip('plane', l, ui.lane === l, li(l), LNL[l])).join('')}<i class="bar1"></i>${Object.entries(CN).map(([k, t]) => chip('pcls', k, ui.cls === k, ci(k), t)).join('')}</div></div>`;
const picker = (c, box = 1) => `${filters(box)}<div class="grid">${grid(c)}</div>`;
const pickTitle = c => !c ? 'ดราฟต์ครบแล้ว' : `<span class="${c.side}">${turnText(c)}</span> ${countText(c)}`;
function openPicker() {
  ui.lane = st.laneSel || ''; ui.cls = '';
  openSheet(`<header><h2 id="pkt">${pickTitle(cur())}</h2><button type="button" class="icon" data-a="close" aria-label="ปิด">${I.x}</button></header><div class="pick">${picker(cur())}</div>`, 'full', 'picker');
  $('.sheet #q').focus({ preventScroll: true });
}
/* a chosen chip grows to show its name, so its row moves until the whole chip shows */
const reveal = e => { const r = e && e.closest('.row'); if (!r) return; const a = e.offsetLeft - 12, z = e.offsetLeft + e.offsetWidth + 12 - r.clientWidth; if (r.scrollLeft > a) r.scrollLeft = a; else if (r.scrollLeft < z) r.scrollLeft = z; };
const press = r => { all(r + ' [data-a=plane]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v ? b.dataset.v === ui.lane : !ui.lane && !ui.cls)); all(r + ' [data-a=pcls]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === ui.cls)); };
const freshPicker = () => { const s = $('.sheet .pick'), c = cur(); $('#pkt').innerHTML = pickTitle(c); $('.search', s).value = ui.q; $('.grid', s).innerHTML = grid(c); press('.sheet'); };
const freshGrid = () => { const g = $('.draft>.pick .grid'); if (g) { g.innerHTML = grid(cur()); g.scrollTop = 0; press('.draft>.pick'); } };

/* ---------- views ---------- */
const heroList = () => {
  let L = E.names.filter(n => matches(n, ui.q) && (ui.q || !ui.lane || E.mainLanes(n, st.mode).includes(ui.lane)) && (ui.q || !ui.cls || H[n].cls.includes(ui.cls)) && (!ui.heroPool || pool.includes(n))), guess = false;
  L.sort((a, b) => (ui.q ? fit(b, ui.q) - fit(a, ui.q) : 0) || byTier(a, b)); if (!L.length && ui.q) { L = near(ui.q); guess = L.length > 0; }
  return L.length ? (guess ? GUESS : '') + L.map(n => tile(n, pool.includes(n) ? 'star' : '', `data-a="hero" data-h="${esc(n)}"`)).join('') : ui.q ? NONE(ui.q) : `<p class="soft" style="grid-column:1/-1">${ui.heroPool && !pool.length ? 'ยังไม่ได้เลือกตัวที่คุณเล่น เปิดหน้าฮีโร่แล้วกดดาว' : 'ไม่มีฮีโร่ที่ตรงตัวกรอง'}</p>`;
};
const comboList = () => { const L0 = D.combos.filter(c => (!ui.ckind || c.kind === ui.ckind) && (!ui.q || c.heroes.some(h => matches(h, ui.q)))).sort((a, b) => b.p - a.p), L = ui.cmore || ui.q ? L0 : L0.slice(0, 16), more = L0.length - L.length; return L.length ? L.map(c => comboCard(c)).join('') + (more > 0 ? `<button type="button" class="btn" data-a="cmore">ดูอีก ${more} คอมโบ</button>` : '') : '<p class="soft">ยังไม่มีคอมโบของตัวนี้ ดูคู่ที่เข้ากันได้ในหน้าฮีโร่</p>'; };
const bombCard = n => `<article class="combo bomb"><div class="mags">${htile(n)}${ansFor(n)}</div>${fold('b:' + n, 'วิธีรับมือ', `<p>${esc(H[n].bomb.what)}</p><p class="why need"><span>${esc(H[n].bomb.stop)}</span></p>`)}</article>`;
const bombList = () => {
  const L = E.names.filter(n => H[n].bomb && matches(n, ui.q)).sort((a, b) => E.meta(b, st.mode) - E.meta(a, st.mode)), foe = L.filter(n => st.them.some(p => p.hero === n)), rest = L.filter(n => !foe.includes(n));
  if (!L.length) return `<p class="soft">${E.names.some(n => matches(n, ui.q)) ? 'ตัวนี้ไม่มีอัลติที่พลิกไฟต์ทั้งทีม ดูวิธีรับมือได้ในหน้าฮีโร่' : 'ไม่พบชื่อนี้'}</p>`;
  return `${foe.length ? `<h3 class="wide">อยู่ในทีมศัตรูตอนนี้</h3>${foe.map(bombCard).join('')}<h3 class="wide">ตัวอื่นที่เจอบ่อย</h3>` : ''}${rest.map(bombCard).join('')}`;
};
const seg = (a, L, v, label) => `<div class="seg" role="group" aria-label="${label}">${L.map(([k, t]) => `<button type="button" data-a="${a}" data-v="${k}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>`;
const modeSeg = () => seg('mode', [['pro', 'แข่ง'], ['rank', 'แรงก์']], st.mode, 'รูปแบบดราฟต์'), firstSeg = () => seg('first', [['us', 'เรา'], ['them', 'ศัตรู']], st.first, 'ใครเลือกก่อน');
/* what the shared tier chart needs from this page; the "my heroes" filter ends when there are none left */
const TU = { esc, nm: n => ui.tlane ? nm(n) : nm(n).replace('Flowborn', 'Flow'), pic, glyph, LN, laneSign: li };
const tf = () => { if (!pool.length) ui.tf.mine = ''; return ui.tf; };
const V = {
  draft() {
    const c = cur(); recCache = getRecs(c);
    const begin = starting();
    return `<div class="draft ${c ? '' : 'done'} ${begin ? 'begin' + (c && c.kind === 'ban' ? ' brief' : '') : ''}">${begin && !inline() ? '' : `<div class="bar">${begin ? (laterGame() ? modeSeg() : '') : `${modeSeg()}<div class="fp"><span>${I.flag}<em>เลือกก่อน</em></span>${firstSeg()}</div>`}${inline() ? turnRow(c) : '<span class="sp"></span>'}${undoBtn()}<button type="button" class="btn sm" data-a="reset" aria-label="เริ่มใหม่">${I.reset}<span>เริ่มใหม่</span></button></div>`}${begin ? `<div class="sb">${startCard()}${board(c)}</div>` : board(c)}${advice(c)}${c ? `<section class="pick card" aria-label="ฮีโร่ทั้งหมด">${picker(c, inline())}</section>` : ''}</div>`;
  },
  plan() { return `<div class="plan">${Plan.full(E, eng(), D, { hbtn, esc, mag, LNL, LANES, myLane, nm, whyLi, clipLi, fold, face })}${askBox()}</div>`; },
  heroes() {
    return `<div class="page"><header class="ph1"><h2>ฮีโร่ <small>${E.names.length}</small></h2><button type="button" class="chip" data-a="heropool" aria-pressed="${ui.heroPool}">${I.star}ที่ฉันเล่น (${pool.length})</button></header><div class="card fcard">${searchBox('hq', 'ค้นหาฮีโร่')}${laneChips(ui.lane)}${clsChips(ui.cls)}</div><div class="grid" id="hgrid">${heroList()}</div></div>`;
  },
  combos() {
    const tabs = [['combo', 'คอมโบ'], ['comp', 'คอมป์ 5 ตัว'], ['bomb', 'แก้ระเบิดทีม'], ['pro', 'บทเรียนจากโปร']], T = ui.comboTab;
    let body = '';
    if (T === 'combo') { const K = { '': 'ทั้งหมด', fight: 'ไฟต์รวม', pick: 'จับเดี่ยว', dive: 'ล้วงหลัง', protect: 'คุ้มกัน', lane: 'คู่เลน' }; body = `${searchBox('cq', 'หาคอมโบของฮีโร่')}<div class="chips row">${Object.entries(K).map(([v, t]) => `<button type="button" class="chip" data-a="ckind" data-v="${v}" aria-pressed="${(ui.ckind || '') === v}">${t}</button>`).join('')}</div><div class="two-col" id="clist">${comboList()}</div>`; }
    if (T === 'comp') body = `<div class="two-col">${D.comps.map((c, i) => `<article class="combo"><h3>${esc(c.name)}</h3><div class="mags">${LANES.map(l => htile(c.lanes[l])).join('')}</div><div class="foot">${fold('p:' + c.name, 'วิธีเล่น', `<p>${esc(c.plan)}</p>${c.when ? `<p class="soft">${esc(c.when)}</p>` : ''}<p class="why bad"><span>${esc(c.weak)}</span></p>${c.src ? `<p class="small soft">${esc(c.src)}</p>` : ''}`)}<button type="button" class="btn sm" data-a="usecomp" data-i="${i}">วางบนกระดาน</button></div></article>`).join('')}</div>`;
    if (T === 'bomb') body = `${searchBox('bq', 'หาอัลติของฮีโร่')}<div class="two-col" id="blist">${bombList()}</div>`;
    if (T === 'pro') { const K = { game: 'ถอดเกมเต็ม', draft: 'ดราฟต์', counter: 'แก้ทาง', synergy: 'เข้าคู่', teambomb: 'ไฟต์รวม', macro: 'เดินเกม', playstyle: 'วิธีเล่น' }, k = ui.lesson || 'game', L = D.clips.filter(c => c.m && c.t === k); body = `<div class="chips row">${Object.entries(K).map(([v, t]) => `<button type="button" class="chip" data-a="lesson" data-v="${v}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>${k === 'game' ? `<div class="two-col">${D.studied.map(caseCard).join('')}</div>` : ''}<ul class="two-col lessons">${L.map(c => `<li class="combo">${c.h.length ? `<div class="chips" style="margin-bottom:5px">${c.h.map(h => hbtn(h, 'sm')).join('')}${c.v.length ? `<span class="soft small" style="align-self:center">เจอ</span>${c.v.map(h => hbtn(h, 't sm')).join('')}` : ''}</div>` : ''}${fold('l:' + c.src + c.th.slice(0, 20), `<span>${esc(c.th)}</span>`, `<a class="small" href="${esc(c.src)}" target="_blank" rel="noopener">ดูคลิป ${esc(c.who)} ${esc(c.at)}</a>`, 'clamp')}</li>`).join('')}</ul>`; }
    return `<div class="page"><header class="ph1"><h2>คอมโบ</h2></header><div class="chips row tabs2" role="group" aria-label="หมวดคอมโบ">${tabs.map(([k, t]) => `<button type="button" class="chip big" data-a="ctab" data-v="${k}" aria-pressed="${T === k}">${t}</button>`).join('')}</div>${body}</div>`;
  },
  meta() {
    const m = ui.metaMode, f = tf();
    const pw = n => Math.round(100 * H[n].presence), hidden = E.names.filter(n => H[n].presence >= .25 && H[n].rank[1] + H[n].rank[2] < 16 && H[n].proWR > .5).sort((a, b) => H[b].presence - H[a].presence).slice(0, 7), trap = E.names.filter(n => H[n].rank[1] >= 11 && H[n].proG >= 25 && H[n].proW / H[n].proG < .47).sort((a, b) => H[a].proW / H[a].proG - H[b].proW / H[b].proG).slice(0, 7), P = { buff: 'บัฟ', nerf: 'เนิร์ฟ', rework: 'รีเวิร์ก' };
    return `<div class="page"><header class="ph1"><h2>เทียร์ <small>แพตช์ ${esc(D.meta.patch)}</small></h2><div class="seg" role="group" aria-label="รูปแบบการแข่ง"><button type="button" data-a="mmode" data-v="pro" aria-pressed="${m === 'pro'}">แข่ง</button><button type="button" data-a="mmode" data-v="rank" aria-pressed="${m === 'rank'}">แรงก์</button></div></header><div class="tbar"><div class="chips signs tlanes" role="group" aria-label="เลน">${chip('tlane', '', !ui.tlane, '', 'ทุกเลน')}${LANES.map(l => chip('tlane', l, ui.tlane === l, li(l), LNL[l])).join('')}</div><div class="row">${Tier.filters(f, pool.length)}</div>${Tier.key()}</div>${Tier.chart(E, TU, m, { ...f, lane: ui.tlane }, pool)}${m === 'pro' ? '<p class="tnote small soft">ฮีโร่ที่มีเกมโปรน้อยเกินไปไม่ได้จัดเทียร์</p>' : ''}
    <div class="cols"><section class="sec"><h2>โปรชอบ แรงก์มองข้าม</h2><ul class="list pair">${hidden.map(n => `<li class="kv">${hbtn(n)}<span>โปร ${pw(n)}% <span class="soft">แรงก์ ${H[n].rank[1].toFixed(1)}%</span></span></li>`).join('')}</ul></section><section class="sec"><h2>ฮิตในแรงก์ โปรแพ้บ่อย</h2><ul class="list pair">${trap.map(n => `<li class="kv">${hbtn(n)}<span class="them">โปรชนะแค่ ${Math.round(100 * H[n].proW / H[n].proG)}%</span></li>`).join('')}</ul></section></div>
    <section class="sec"><h2>แพตช์ล่าสุดเปลี่ยนอะไร</h2><div class="folds">${D.patches.map((p, i) => fold('n:' + i, `${mag(p.hero, 'sm')}<b class="${p.type === 'nerf' ? 'them' : 'good'}">${P[p.type]}</b><small>${esc(p.date)}</small>`, `<p>${esc(p.th)}</p>`)).join('')}</div></section>
    <section class="sec">${fold('src', 'ข้อมูลและภาพมาจากไหน', `<ul class="list">${D.sources.map(s => `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : `<b>${esc(s.name)}</b>`}<br><span class="soft">${esc(s.th)}</span></li>`).join('')}</ul>`)}</section></div>`;
  }
};
const ansFor = n => { const L = E.countersOf(n, st.mode).slice(0, 4); return L.length ? `<span class="vs">ตัวแก้</span>${L.map(x => htile(x.hero, 'u')).join('')}` : ''; };
const comboCard = (c, m) => `<article class="combo"><h3>${esc(c.name)}${c.stat ? `<small>${esc(c.stat)}</small>` : ''}</h3><div class="mags">${c.heroes.map(h => htile(h, '', m)).join('')}</div>${fold('c:' + c.name, 'วิธีเล่น', `<p>${esc(c.why)}</p><ol class="do">${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p class="why bad"><span>${esc(c.counter)}</span></p>`)}</article>`;

/* ---------- hero sheet ---------- */
const BAR = [['tank', 'ความหนา'], ['engage', 'เปิดไฟต์'], ['cc', 'หยุดศัตรู'], ['burst', 'ดาเมจก้อน'], ['dps', 'ดาเมจต่อเนื่อง'], ['poke', 'ตอดไกล'], ['mobility', 'ความคล่อง'], ['peel', 'ป้องกันเพื่อน'], ['sustain', 'ฟื้นเลือด'], ['push', 'ดันป้อม']];
const dots = v => `<span class="dots" role="img" aria-label="${v} จาก 3">${[1, 2, 3].map(i => `<i class="${i <= v ? 'f' : ''}"></i>`).join('')}</span>`;
function heroSheet(n) {
  const h = H[n], tm = view === 'meta' ? ui.metaMode : st.mode, tl = LANES.filter(l => Tier.build(E, tm).lanes[l].includes(n)).sort((a, b) => TIERS.indexOf(tier(n, tm, a)) - TIERS.indexOf(tier(n, tm, b))), lanes = E.mainLanes(n, st.mode), ct = E.countersOf(n, st.mode).slice(0, 6), bt = E.beatenBy(n, st.mode).slice(0, 6), pt = E.partners(n).slice(0, 6), cb = D.combos.filter(c => c.heroes.includes(n)).slice(0, 3), P = { buff: 'บัฟ', nerf: 'เนิร์ฟ', rework: 'รีเวิร์ก' };
  const rel = (t, cls, L, c, e) => `<section class="sec"><h2 class="${cls}">${t}</h2>${L.length ? `<div class="mags six">${L.map(x => htile(x.hero, c, tm)).join('')}</div>${fold('', 'ดูเหตุผล', `<ul class="list">${L.map(x => `<li><b>${esc(nm(x.hero))}</b> ${esc((x.why[0] || {}).text || '')}${x.why[1] && x.why[1].kind === 'stat' ? ` <span class="soft small">${esc(x.why[1].text)}</span>` : ''}</li>`).join('')}</ul>`)}` : `<p class="soft">${e}</p>`}</section>`;
  const c = cur(), can = c && !stop(n, c), rec = view === 'draft' && recCache.find(r => r.hero === n);
  openSheet(`<header class="hh">${mag(n)}<h2>${tl.length ? tl.map(l => `<span class="tl">${tb(tier(n, tm, l))}${LNL[l]}</span>`).join('') : `<span class="tl">${badge(n, tm)}${LNL[lanes[0]] || ''}</span>`}<span class="soft">${h.cls.map(x => CN[x]).join(' ')}</span></h2><button type="button" class="icon" data-a="star" data-h="${esc(n)}" aria-pressed="${pool.includes(n)}" aria-label="ฉันเล่นตัวนี้">${I.star}</button><button type="button" class="icon" data-a="close" aria-label="ปิด">${I.x}</button></header>
  <p class="job">${esc(h.job)}</p>
  ${Tier.facts(h)}
  ${can ? `<div><button type="button" class="btn go" data-a="place" data-h="${esc(n)}" ${rec && c.side === 'us' ? `data-lane="${rec.lane}"` : ''}>${c.kind === 'ban' ? (c.side === 'us' ? 'แบนให้ทีมเรา' : 'ศัตรูแบนตัวนี้') : (c.side === 'us' ? 'เลือกให้ทีมเรา' : 'ศัตรูเลือกตัวนี้')}</button></div>` : ''}
  ${rec && can ? `<section class="sec"><h2>กับดราฟต์นี้ ${rec.score} เต็ม 100</h2><ul>${rec.good.map(whyLi).join('')}${rec.bad.map(whyLi).join('')}</ul><p class="small soft">คะแนนความเหมาะกับดราฟต์นี้ ไม่ใช่โอกาสชนะ</p></section>` : ''}
  <div class="stats"><div><b>${h.rank[0].toFixed(1)}%</b><span>ชนะในแรงก์</span></div><div><b>${h.proG ? Math.round(100 * h.proW / h.proG) + '%' : 'ไม่มี'}</b><span>โปรชนะ</span></div><div><b>${Math.round(100 * h.presence)}%</b><span>โปรหยิบหรือแบน</span></div></div>
  <div class="rels">${rel('แพ้ทาง', 'them', ct, 't', 'ยังไม่มีตัวที่ชนะทางชัดเจน')}${rel('ชนะทาง', 'us', bt, 'u', 'ยังไม่มีตัวที่กดได้ชัดเจน')}${rel('เข้าคู่', '', pt, '', 'เล่นกับใครก็ได้')}</div>
  <div class="folds">${fold('', 'เล่นตัวนี้ยังไง', `<p>${esc(h.how)}</p><ol class="steps" aria-label="ลำดับคอมโบ">${h.combo.map(x => `<li>${esc(x)}</li>`).join('')}</ol><p class="soft">${esc(h.spike)}</p>`)}
  ${fold('', 'เจอตัวนี้ต้องทำไง', `<p>${esc(h.vs)}</p>`)}
  ${h.bomb ? fold('', 'ระเบิดทีม', `<p><b>${esc(h.bomb.skill)}</b> ${esc(h.bomb.what)}</p><p class="why need"><span>${esc(h.bomb.stop)}</span></p>`) : ''}
  ${cb.length ? fold('', `คอมโบ <small>${cb.length}</small>`, cb.map(c => comboCard(c, tm)).join('')) : ''}
  ${(L => L.length ? fold('', 'โปรและแรงก์สูงว่าไง', `<ul class="dots-list">${L.slice(0, 6).map(clipLi).join('')}</ul>`) : '')(clipsOf(n))}
  ${fold('', 'จุดเด่นจุดด้อย', `<div class="bars">${BAR.map(([k, t]) => `<div><span>${t}</span>${dots(h.st[k])}</div>`).join('')}<div><span>ต้นเกม</span>${dots(h.curve[0])}</div><div><span>กลางเกม</span>${dots(h.curve[1])}</div><div><span>ท้ายเกม</span>${dots(h.curve[2])}</div><div><span>ความยาก</span>${dots(h.diff)}</div></div><p class="small soft">ในแรงก์ถูกเลือก ${h.rank[1].toFixed(1)}% ถูกแบน ${h.rank[2].toFixed(1)}% เกมโปร ${h.proG} เกม</p>`)}
  ${h.patch ? fold('', `<b class="${h.patch.type === 'nerf' ? 'them' : 'good'}">${P[h.patch.type]}</b><small>${esc(h.patch.date)}</small>`, `<p>${esc(h.patch.th)}</p>`) : ''}</div>`);
}
/* what pros and high-rank creators said, linked to the moment in the clip */
const caseCard = (g, i) => `<article class="combo"><h3>${esc(g.win)} ชนะ ${esc(g.lose)}</h3><div class="mags">${LANES.map(l => htile(g.us[l], 'u')).join('')}</div><div class="mags">${LANES.map(l => htile(g.them[l], 't')).join('')}</div><div class="foot">${fold('g:' + g.src, 'บทเรียน', `<p class="small soft">${esc(g.ev)} ${esc(g.date)}</p><p>${esc(g.plan)}</p><p><b>จุดตัดสิน</b> ${esc(g.turn)}</p><p class="why good"><span>${esc(g.lesson)}</span></p><p><a href="${esc(g.src)}" target="_blank" rel="noopener">ดูจังหวะตัดสิน</a></p>`)}<button type="button" class="btn sm" data-a="usecase" data-i="${i}">วางบนกระดาน</button></div></article>`;
const clipLi = c => `<li>${esc(c.th)} <a class="small" href="${esc(c.src)}" target="_blank" rel="noopener">${c.m ? 'ดูจังหวะนี้: ' : ''}${esc(c.who)}${c.pro && !c.m && !c.who.includes('โปร') ? ' (โปร)' : ''}${c.at ? ' ' + esc(c.at) : ''}</a></li>`;
const clipsOf = n => D.clips.filter(c => c.h.includes(n) || c.v.includes(n));
/* ---------- sheets ---------- */
const all = q => [...document.querySelectorAll(q)];
const pathOf = a => a && a.dataset && a.dataset.a ? Object.entries(a.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${CSS.escape(v)}"]`).join('') : '';
let opener = '', openEl = null, sheetEntry = false;
/* an open sheet is one step in the browser history, so the phone's Back closes it instead of leaving the page */
function openSheet(html, cls = '', kind = '') {
  const s = $('#sheet'); if (s.hidden) { hush(); openEl = document.activeElement; opener = pathOf(openEl); try { history.pushState({ sheet: 1 }, ''); sheetEntry = true; } catch { } }
  s.dataset.k = kind; s.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`; s.hidden = false; document.body.style.overflow = 'hidden';
  $('.sheet').setAttribute('aria-label', [...s.querySelectorAll('header .mag,header h2')].map(e => e.textContent.trim()).join(' ')); $('.sheet').focus({ preventScroll: true });
}
function hideSheet() { const s = $('#sheet'); if (s.hidden) return; const pk = s.dataset.k === 'picker'; if (pk) { ui.q = ''; ui.lane = st.laneSel || ''; ui.cls = ''; } s.hidden = true; s.innerHTML = ''; s.dataset.k = ''; document.body.style.overflow = ''; const o = openEl && openEl.isConnected && openEl !== document.body ? openEl : opener && document.querySelector(opener); openEl = null; if (pk && view === 'draft') freshGrid(); if (o) o.focus({ preventScroll: true }); if (swapping() && !inline()) A.undo(); }
function closeSheet() { if ($('#sheet').hidden) return; hideSheet(); if (sheetEntry) { sheetEntry = false; try { history.back(); } catch { } } }
const xBtn = `<button type="button" class="icon" data-a="close" aria-label="ปิด">${I.x}</button>`;
function slotMenu(side, lane, n) {
  openSheet(`<header class="hh">${mag(n)}<h2><span class="${side}">${side === 'us' ? 'ทีมเรา' : 'ศัตรู'}</span> <span class="soft">${LNL[lane]}</span></h2>${xBtn}</header><p>${esc(H[n].job)}</p><div><p class="soft small" style="margin-bottom:6px">ย้ายไปเลน</p><div class="chips">${LANES.map(l => `<button type="button" class="chip" data-a="move" data-side="${side}" data-h="${esc(n)}" data-v="${l}" aria-pressed="${l === lane}">${li(l)}${LNL[l]}</button>`).join('')}</div></div><div class="menu"><button type="button" class="btn" data-a="swap" data-side="${side}" data-h="${esc(n)}">เปลี่ยนเป็นตัวอื่น</button>${side === 'us' ? `<button type="button" class="btn" data-a="mylane" data-v="${lane}">${myLane === lane ? 'ยกเลิก "นี่คือตำแหน่งของฉัน"' : 'นี่คือตำแหน่งของฉัน'}</button>` : ''}<button type="button" class="btn" data-a="hero" data-h="${esc(n)}">ดูข้อมูลฮีโร่</button><button type="button" class="btn" data-a="remove" data-side="${side}" data-h="${esc(n)}">เอาออกจากกระดาน</button></div>`);
}
function banMenu(side, i, n) {
  openSheet(`<header class="hh">${mag(n)}<h2><span class="${side}">${side === 'us' ? 'ทีมเรา' : 'ศัตรู'}แบน</span></h2>${xBtn}</header><div class="menu"><button type="button" class="btn" data-a="swapban" data-side="${side}" data-i="${i}">เปลี่ยนเป็นตัวอื่น</button><button type="button" class="btn" data-a="hero" data-h="${esc(n)}">ดูข้อมูลฮีโร่</button><button type="button" class="btn" data-a="unban" data-side="${side}" data-i="${i}">เอาออกจากแบน</button></div>`, '', 'ban');
}
const menuSheet = () => openSheet(`<header><h2>ตั้งค่า</h2>${xBtn}</header><div class="opt"><b>ตำแหน่งของคุณ</b><div class="chips">${LANES.map(l => chip('mylane', l, myLane === l, li(l), LNL[l])).join('')}</div></div>${st.mode === 'pro' && (st.used.us.length || st.used.them.length) ? '<div class="menu"><button type="button" class="btn" data-a="newseries">เริ่มซีรีส์ใหม่</button></div>' : ''}<p class="small soft">แรงก์แบนทีมละ 5 ตัว แข่งแบนทีมละ 4 ตัวและใช้ฮีโร่ซ้ำใน${esc('ซีรีส์')}ไม่ได้</p>`, '', 'menu');
function savesSheet() {
  const row = s => { const cx = E.context({ ...s.d, banUs: [], banThem: [] }), mine = myLane && cx.usL[myLane]; return `<li class="save"><p><b>${s.d.mode === 'pro' ? `แข่ง เกมที่ ${s.d.game}` : 'แรงก์'}</b> ${mine ? `คุณเล่น ${esc(nm(mine))} ` : ''}<span class="soft small">${new Date(s.t).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</span></p><div class="faces2"><div class="u">${s.d.us.map(p => photo(p.hero)).join('')}</div><div class="t">${s.d.them.map(p => photo(p.hero)).join('')}</div></div><div class="chips" style="justify-content:space-between"><button type="button" class="btn sm go" data-a="load" data-id="${esc(s.id)}">เปิดดราฟต์นี้</button><button type="button" class="btn sm" data-a="delsave" data-id="${esc(s.id)}">ลบ</button></div></li>`; };
  openSheet(`<header><h2>ดราฟต์ที่บันทึกไว้</h2>${xBtn}</header>${st.us.length || st.them.length ? '<button type="button" class="btn go" data-a="save">บันทึกดราฟต์ตอนนี้</button>' : ''}${saves.length ? `<ul class="saves">${saves.map(row).join('')}</ul>` : '<p class="soft">ยังไม่มีดราฟต์ที่บันทึก จบดราฟต์แล้วกดบันทึกเพื่อกลับมาดูแผนได้ทุกเมื่อ</p>'}<p class="small soft">${cloud ? 'ข้อมูลตามบัญชีของคุณ เปิดบนมือถือหรือไอแพดก็เห็นเหมือนกัน' : LS.set('probe', 1) ? 'บันทึกไว้ในเครื่องนี้เท่านั้น' : 'เครื่องนี้ไม่ให้บันทึกข้อมูล ปิดหน้านี้แล้วดราฟต์จะหาย'}</p>`, '', 'saves');
}

/* ---------- ask the coach (Claude, when the page is allowed to) ---------- */
let sample = null, ctl = null, askFor = '';
const QS = ['ไฟต์นี้ควรเข้ายังไง', 'ออกของอะไรแก้ทางทีมนี้', 'เราตามอยู่ ทำยังไงดี', 'ฉันควรเดินไปช่วยเลนไหนก่อน'];
const askBox = () => sample && (st.us.length + st.them.length) ? `<section class="sec ask"><h2>ถามโค้ช</h2><div class="chips row">${QS.map(q => `<button type="button" class="chip" data-a="askq" data-v="${esc(q)}" ${ui.asking ? 'disabled' : ''}>${esc(q)}</button>`).join('')}</div><textarea id="askt" placeholder="เช่น เล่น ${esc(nm((st.us[0] || st.them[0]).hero))} เจอทีมนี้ต้องยืนตรงไหน" aria-label="คำถามถึงโค้ช">${raw(ui.ask)}</textarea><div>${ui.asking ? '<button type="button" class="btn" data-a="stopask">หยุด</button>' : '<button type="button" class="btn go" data-a="ask">ถามโค้ช</button>'}</div>${ui.ans && ui.askq ? `<p><b>${esc(ui.askq)}</b></p>` : ''}<div class="ans" id="ans" aria-live="polite" ${ui.ans ? '' : 'hidden'}>${esc(ui.ans)}</div><p class="small soft">คำตอบสร้างโดย Claude จากดราฟต์และข้อมูลในหน้านี้ อาจพลาดได้</p></section>` : '';
const WAIT = 'กำลังอ่านดราฟต์...';
function stopAsk(clear) { const c = ctl; ctl = null; ui.asking = false; if (clear || ui.ans === WAIT) ui.ans = ''; if (c) c.abort(); }
async function ask(q) {
  if (!sample || ui.asking || !q.trim()) return;
  const mine = ctl = new AbortController(), live = () => ctl === mine; let slow; askFor = boardKey(); ui.askq = q.trim(); ui.asking = true; ui.ans = WAIT; render();
  const put = t => { if (!live()) return; ui.ans = t; const a = $('#ans'); if (a) { a.hidden = false; a.textContent = t; } };
  const patience = () => { clearTimeout(slow); slow = setTimeout(() => { if (!live()) return; stopAsk(true); ui.ans = 'โค้ชตอบช้าเกินไป ลองถามใหม่อีกครั้ง'; render(); }, 45000); };
  patience();
  try { const r = await sample(Plan.prompt(E, eng(), D, q, myLane, LNL), { onText: ({ text }) => { patience(); put(text); }, signal: mine.signal, modelTier: 'default' }); put(r.text.trim()); }
  catch (e) {
    if (live()) {
      if (e && e.code === 'not_granted') { sample = null; ui.ans = ''; toast('ยังไม่ได้อนุญาตให้ถามโค้ช เปิดหน้านี้ใหม่แล้วลองอีกครั้ง'); }
      else put((e && e.text) || (e && e.code === 'rate_limited' ? 'ถามถี่เกินไป รอสักครู่แล้วถามใหม่' : 'โค้ชตอบไม่ได้ตอนนี้ ลองกดถามอีกครั้ง'));
    }
  }
  clearTimeout(slow); if (live()) { ctl = null; ui.asking = false; if (view === 'plan') render(); }
}

/* ---------- sync between the person's own devices ---------- */
let cloud = null, connecting = false, pushing = false, again = false;
/* read the account copy, merge both ways, write only when this device knows something the account does not */
async function sync(doc) {
  const s = await doc.get(); if (s.metadata && s.metadata.fromCache && !s.exists) throw new Error('offline');
  const there = unpack(s.exists ? s.data() : null), both = merge(my, there), news = mark(both) !== mark(my);
  if (news) { adopt(both); LS.set('me', pack(my)); }
  if (mark(both) !== mark(there)) await doc.set(pack(both));
  if (news) { if (view === 'draft' || view === 'heroes' || view === 'plan') render(); if ($('#sheet').dataset.k === 'saves') savesSheet(); }
}
async function connect() {
  if (cloud || connecting || !window.claude || !claude.use) return; connecting = true;
  if (!sample) claude.use('sample').then(s => { sample = s; if (view === 'plan') render(); }).catch(() => { });
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user && await user.id();
    if (id) { const doc = db.doc('data/users/' + id); await sync(doc); cloud = doc; if (again) { again = false; push(); } }
  } catch { }
  connecting = false;
}
async function push() {
  if (!cloud) { again = true; connect(); return; } if (pushing) { again = true; return; } pushing = true;
  try { await sync(cloud); } catch { }
  pushing = false; if (again) { again = false; push(); }
}
const wake = () => { if (document.visibilityState === 'visible' && window.claude) push(); };
document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', e => { if (e.persisted) wake(); });

/* ---------- render and events ---------- */
const TABS = [['draft', 'ดราฟต์'], ['plan', 'แผนเล่น'], ['heroes', 'ฮีโร่'], ['combos', 'คอมโบ'], ['meta', 'เทียร์']], TI = { draft: 'draft', plan: 'plan', heroes: 'hero', combos: 'combo', meta: 'meta' };
function render() {
  const a = document.activeElement, inSheet = $('#sheet').contains(a), keep = a && a.id && a.selectionStart != null && !inSheet ? [a.id, a.selectionStart] : null, y = scrollY, back = a && !inSheet ? pathOf(a) : '', rows = all('#main .row').map(e => e.scrollLeft), inner = ($('.draft>.pick .grid') || {}).scrollTop || 0;
  document.body.classList.toggle('tight', tight.matches); document.body.classList.toggle('pics', !!PICS); document.body.dataset.view = view;
  $('#tabs').innerHTML = TABS.map(([k, t]) => `<button type="button" data-a="tab" data-v="${k}" ${view === k ? 'aria-current="page"' : ''}>${I[TI[k]]}<span>${t}</span></button>`).join('');
  $('#acct').innerHTML = `<button type="button" class="icon" data-a="saves" aria-label="ดราฟต์ที่บันทึกไว้">${I.save}<span>ที่บันทึกไว้</span></button><button type="button" class="icon" data-a="menu" aria-label="ตั้งค่า">${I.dots}<span>ตั้งค่า</span></button>`;
  $('#main').innerHTML = V[view](); scrollTo(0, y);
  { const g = $('.draft>.pick .grid'); if (g) g.scrollTop = inner; }
  all('#main .row').forEach((e, i) => { e.scrollLeft = rows[i] || 0; reveal(e.querySelector('[aria-pressed=true]')); });
  if (back && !keep) { const e = $('#main').querySelector(back) || document.querySelector(back); const s = a.dataset, f = e || (view === 'draft' && ((s.side && s.lane && $('#main').querySelector(`[data-a=slot][data-side="${s.side}"][data-lane="${s.lane}"]`)) || $('.draft>.advice'))); if (f) f.focus({ preventScroll: true }); }
  if (keep) { const e = document.getElementById(keep[0]); if (e) { e.focus({ preventScroll: true }); try { e.setSelectionRange(keep[1], keep[1]); } catch { } } }
  hot && hot.snapshot && hot.snapshot(() => ({ st, view, ui: { ...ui, asking: false } }));
}
let tt, onUndo = null;
function toast(t, undo) { const e = $('#toast'); onUndo = undo || null; e.innerHTML = `<span>${esc(t)}</span>${undo ? '<button type="button" data-a="tundo">ย้อน</button>' : ''}`; e.classList.toggle('act', !!undo); e.classList.add('on'); clearTimeout(tt); tt = setTimeout(hush, undo ? 3600 : 2400); }
const hush = () => { $('#toast').classList.remove('on', 'act'); onUndo = null; };
/* show a tab; go() also makes it a step the Back button can return from */
function show(v) { if (v === 'meta' && view !== v) ui.metaMode = st.mode; view = v; ui.q = ''; if (v === 'heroes' || v === 'draft') ui.lane = ui.cls = ''; hideSheet(); render(); scrollTo(0, 0); }
function go(v) { if (sheetEntry && v === view) { closeSheet(); return show(v); } try { if (sheetEntry) history.replaceState(null, '', '#' + v); else if (v !== view) history.pushState(null, '', '#' + v); } catch { } sheetEntry = false; show(v); }
const board10 = (g, us, them) => ({ ...fresh(), mode: 'pro', back: st.back || st.mode, first: st.first, used: st.used, game: st.game, us, them });
/* after taking a hero off the board, the next one entered goes back into the same row */
const refill = (side, kind, at) => { if (!locked()) { st.target = { side, kind, once: 1, at }; st.laneSel = null; } };
/* the hero leaves its place and the next one entered takes it. Not saved until then, so closing the search, Back, ยกเลิก or a reload all keep the old hero */
function exchange(side, kind, n, at, lane) {
  st.target = { side, kind, once: 1, swap: n, at }; st.laneSel = lane || null; ui.lane = st.laneSel || '';
  if (inline()) { closeSheet(); render(); const q = $('.draft>.pick #q'); if (q && matchMedia('(hover:hover)').matches) q.focus({ preventScroll: true }); } else { render(); openPicker(); }
}
/* taps that belong to choosing the new hero; anything else first puts the old one back */
const DURING = new Set(['place', 'undo', 'tundo', 'hero', 'picker', 'close', 'plane', 'pcls', 'poolonly', 'alllanes', 'mylanes', 'star']);
const giveUp = (a, d) => { if (swapping() && !DURING.has(a) && !(a === 'slot' && !d.h && d.side === st.target.side && st.target.kind === 'pick')) A.undo(); };
/* a filter only redraws the grid it belongs to */
const filtered = b => { const box = $('#sheet').dataset.k === 'picker' ? '.sheet' : '#main', s = pathOf(b); if (box === '.sheet') freshPicker(); else if (view === 'draft') freshGrid(); else render(); reveal($(box + ' ' + s)); };
const A = {
  tab: d => go(d.v), close: closeSheet, menu: menuSheet, picker: openPicker, hero: d => heroSheet(d.h),
  mode: d => { if (st.mode === d.v) return; snap(); st.mode = d.v; st.back = null; ui.metaMode = d.v; st.target = null; st.laneSel = null; persist(); render(); },
  first: d => { if (st.first === d.v && !starting()) return; snap(); st.first = d.v; st.go = 1; st.target = null; st.laneSel = null; persist(); render(); },
  undo: () => { if (!hist.length) return; let o; try { o = JSON.parse(hist.pop()); } catch { return; } st = clean(o); const g = o && o.target;
    if (g && g.once && ['us', 'them'].includes(g.side) && ['ban', 'pick'].includes(g.kind)) { st.target = { side: g.side, kind: g.kind, once: 1, at: Number.isInteger(g.at) ? g.at : undefined }; st.laneSel = LANES.includes(o.laneSel) ? o.laneSel : null; } last = null; hush(); persist(); render(); if ($('#sheet').dataset.k === 'picker') freshPicker(); },
  tundo: () => { const f = onUndo; hush(); if (f) f(); },
  reset: () => { snap(); st = { ...fresh(), mode: st.back || st.mode, first: st.first, used: st.used, game: st.game }; last = null; ui.lane = ''; ui.cls = ''; persist(); closeSheet(); render(); toast('ล้างกระดานแล้ว', A.undo); },
  newseries: () => { snap(); st = { ...fresh(), mode: st.mode, first: st.first }; last = null; persist(); closeSheet(); render(); toast('เริ่มซีรีส์ใหม่แล้ว', A.undo); },
  pen: d => { if (full(d.side, d.kind)) return toast(`${act(d)}ครบแล้ว แตะชื่อบนกระดานเพื่อเอาออก`); const lit = cur(); if (!locked() && !st.laneSel && lit && lit.side === d.side && lit.kind === d.kind) return; /* already this row's turn: locking it would send later heroes to the wrong team */ const same = locked() && st.target.side === d.side && st.target.kind === d.kind; st.target = same ? null : { side: d.side, kind: d.kind }; st.laneSel = null; ui.lane = ''; persist(); render(); },
  auto: () => { st.target = null; st.laneSel = null; ui.lane = ''; persist(); render(); },
  slot: d => {
    if (d.h) return slotMenu(d.side, d.lane, d.h);
    if (swapping()) { st.laneSel = st.laneSel === d.lane ? null : d.lane; ui.lane = st.laneSel || ''; return render(); }
    const c = cur(), same = st.laneSel === d.lane && c && c.side === d.side && c.kind === 'pick', stay = locked() && st.target.side === d.side && st.target.kind === 'pick';
    if (!stay) st.target = same ? null : { side: d.side, kind: 'pick', once: 1 }; st.laneSel = same ? null : d.lane; ui.lane = st.laneSel || ''; render();
  },
  unban: d => { const L = bansOf(d.side), n = L[+d.i]; if (!n) return; snap(); L.splice(+d.i, 1); st[BK[d.side]] = L; refill(d.side, 'ban', +d.i); persist(); closeSheet(); render(); toast(n === '-' ? 'เปิดช่องแบนที่ข้าม' : `เอา ${nm(n)} ออก`, A.undo); },
  ban: d => { if (+d.i === 9) return; const n = bansOf(d.side)[+d.i]; if (n === '-') A.unban(d); else if (n) banMenu(d.side, +d.i, n); else { const c = cur(); if (FMT().sim) st.target = { side: d.side, kind: 'ban' }; else if (!(c && c.side === d.side && c.kind === 'ban')) st.target = { side: d.side, kind: 'ban', once: 1 }; st.laneSel = null; persist(); render(); } },
  skipban: () => { const c = cur(); if (!c || c.kind !== 'ban') return; snap(); put(st[BK[c.side]], '-'); if (!locked()) st.target = null; persist(); render(); },
  /* every ban still ahead by the official order: all ten in ranked, one round in a tournament */
  skipbans: () => { const ban = () => { const s = nextStep(); return s && s.kind === 'ban' ? s : null; }; if (!ban()) return; const round = roundOf(ban()); snap(); for (let s; s = ban();) st[BK[s.side]].push('-'); st.target = null; st.laneSel = null; ui.lane = ''; persist(); render(); toTop(); toast(`ข้าม${round || 'แบน'}แล้ว`, A.undo); },
  swap: d => { const p = st[d.side].find(x => x.hero === d.h); if (!p) return; snap(); const at = st[d.side].indexOf(p); st[d.side] = st[d.side].filter(x => x !== p); exchange(d.side, 'pick', d.h, at, p.lane); },
  swapban: d => { const L = bansOf(d.side), n = L[+d.i]; if (!n) return; snap(); L.splice(+d.i, 1); st[BK[d.side]] = L; exchange(d.side, 'ban', n, +d.i); },
  place: (d, b, e) => { const key = e && e.detail === 0, away = view !== 'draft'; if (!place(d.h, cur() && cur().side === 'us' ? d.lane : '')) return; if (!away && scrollY > 0 && (!wide.matches || !locked())) scrollTo(0, 0); if (key && !away) { const f = $('.rec button') || $('.advice .btn'); if (f) f.focus({ preventScroll: true }); } },
  poolonly: () => { ui.poolOnly = !ui.poolOnly; render(); }, heropool: () => { ui.heroPool = !ui.heroPool; render(); },
  alllanes: () => { const c = cur(); st.laneSel = null; ui.lane = ''; if (c && c.side === 'us') ui.allLanes = true; render(); }, mylanes: () => { ui.allLanes = false; render(); },
  usedopen: usedSheet, unuse: d => { snap(); st.used[d.side] = st.used[d.side].filter(n => n !== d.h); persist(); render(); if (st.used.us.length + st.used.them.length) usedSheet(); else closeSheet(); toast(`เอา ${nm(d.h)} ออก`, A.undo); },
  plane: (d, b) => { ui.lane = d.v; if (!d.v && view === 'draft') ui.cls = ''; filtered(b); }, pcls: (d, b) => { ui.cls = ui.cls === d.v ? '' : d.v; filtered(b); },
  star: (d, b) => { const on = pool.includes(d.h) ? 0 : 1; my.pool[d.h] = [on, Date.now()]; keepMy(); b.setAttribute('aria-pressed', !!on); toast(on ? `เพิ่ม ${nm(d.h)} ในตัวที่ฉันเล่น` : `เอา ${nm(d.h)} ออก`); render(); },
  move: d => { snap(); const L = st[d.side], cx = E.context(eng()), m = d.side === 'us' ? cx.usL : cx.themL, from = E.laneOf(m, d.h), other = m[d.v], done = L.length > 4;
    /* lanes the app only guessed stay guesses until the team is complete */
    st[d.side] = L.map(p => p.hero === d.h ? { hero: p.hero, lane: d.v } : done || p.lane ? { hero: p.hero, lane: p.hero === other ? from : E.laneOf(m, p.hero) } : { hero: p.hero }); persist(); closeSheet(); render(); },
  remove: d => { snap(); const at = st[d.side].findIndex(p => p.hero === d.h); st[d.side] = st[d.side].filter(p => p.hero !== d.h); refill(d.side, 'pick', at); persist(); closeSheet(); render(); toast(`เอา ${nm(d.h)} ออก`, A.undo); },
  mylane: d => { my.lane = [myLane === d.v ? '' : d.v, Date.now()]; ui.allLanes = false; keepMy(); persist(); const k = $('#sheet').dataset.k; if (k === 'menu') { render(); menuSheet(); } else { closeSheet(); render(); } },
  nextgame: () => { snap(); const u = { us: [...new Set([...st.used.us, ...st.us.map(p => p.hero)])], them: [...new Set([...st.used.them, ...st.them.map(p => p.hero)])] }; st = { ...fresh(), mode: 'pro', first: st.first, used: u, game: st.game + 1 }; last = null; persist(); render(); toast('เลือกตัวเดิมซ้ำในซีรีส์นี้ไม่ได้แล้ว', A.undo); },
  save: () => {
    if (!st.us.length && !st.them.length) return; const d = clean({ ...st, target: null }), key = x => JSON.stringify([x.mode, x.us, x.them, x.banUs, x.banThem]);
    if (saves[0] && key(saves[0].d) === key(d)) toast('ดราฟต์นี้บันทึกไว้แล้ว'); else { my.saves = [{ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: Date.now(), d }, ...my.saves].slice(0, 40); toast(keepMy() ? 'บันทึกดราฟต์แล้ว' : 'เครื่องนี้ไม่ให้บันทึกข้อมูล ปิดหน้านี้แล้วดราฟต์จะหาย'); }
    if (!$('#sheet').hidden) savesSheet();
  },
  saves: () => { savesSheet(); if (cloud) push(); }, load: d => { const s = saves.find(x => x.id === d.id); if (!s) return; snap(); const run = st; st = clean(s.d); if (run.used.us.length || run.used.them.length) { st.used = run.used; st.game = run.game; } last = null; persist(); go('draft'); toast('เปิดดราฟต์ที่บันทึกไว้แล้ว', A.undo); },
  delsave: d => { const s = saves.find(x => x.id === d.id); if (!s) return; my.saves = my.saves.filter(x => x !== s); my.gone[s.id] = Date.now(); keepMy(); savesSheet(); toast('ลบแล้ว', () => { my.saves = [{ ...s, id: s.id + 'r' }, ...my.saves].sort((a, b) => b.t - a.t); keepMy(); if ($('#sheet').dataset.k === 'saves') savesSheet(); }); },
  ctab: d => { ui.comboTab = d.v; ui.q = ''; render(); }, ckind: d => { ui.ckind = d.v; ui.cmore = false; render(); }, cmore: () => { ui.cmore = true; render(); }, lesson: d => { ui.lesson = d.v; render(); }, mmode: d => { ui.metaMode = d.v; render(); },
  tlane: d => { ui.tlane = d.v; render(); }, tfilter: (d, b) => { ui.tf[d.k] = ui.tf[d.k] === d.v ? '' : d.v; filtered(b); }, tmore: () => { ui.tf.more = 1; render(); },
  usecomp: d => { snap(); const c = D.comps[+d.i], cx = E.context(eng()), no = new Set([...cx.them, ...bansOf('us'), ...bansOf('them'), ...(st.mode === 'pro' ? st.used.us : [])]); st.us = LANES.filter(l => !no.has(c.lanes[l])).map(l => ({ hero: c.lanes[l], lane: l })); st.target = st.laneSel = null; persist(); go('draft'); toast(st.us.length < 5 ? 'วางแล้ว บางตัวใช้ไม่ได้ เลือกแทนได้เลย' : 'วางคอมป์บนกระดานแล้ว', A.undo); },
  example: () => { snap(); const g = D.games.find(g => g.ev === 'AIC Playoffs' && g.vod) || D.games[0], w = g.win === 1, f = L => L.map((h, i) => ({ hero: h, lane: LANES[i] })); st = board10(g, f(w ? g.p1 : g.p2), f(w ? g.p2 : g.p1)); persist(); render(); toast(`ตัวอย่าง: ${w ? g.t1 : g.t2} เจอ ${w ? g.t2 : g.t1}`, A.undo); },
  usecase: d => { snap(); const g = D.studied[+d.i], f = o => LANES.map(l => ({ hero: o[l], lane: l })); st = board10(g, f(g.us), f(g.them)); last = null; persist(); go('draft'); toast('วางเกมนี้แล้ว ย้อนเพื่อกลับไปดราฟต์เดิม', A.undo); },
  copy: async () => { const t = Plan.text(E, eng(), D); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;opacity:0'; document.body.append(x); x.select(); try { ok = document.execCommand('copy'); } catch { } x.remove(); } if (ok) toast('คัดลอกแผนแล้ว'); else openSheet(`<header><h2>คัดลอกข้อความนี้</h2>${xBtn}</header><textarea readonly rows="14" aria-label="แผนเล่น">${esc(t)}</textarea>`); },
  askq: d => ask(d.v), ask: () => ask($('#askt').value), stopask: () => { stopAsk(); render(); }
};
/* hold a face, or right-click it, to read about the hero without placing it */
let held = null, swallow = 0;
const drop = () => { clearTimeout(held); held = null; };
document.addEventListener('pointerdown', e => { drop(); const b = e.button === 0 && e.target.closest('[data-a=place][data-h].tile,.rec [data-a=place]'); if (!b) return; const x = e.clientX, y = e.clientY; held = setTimeout(() => { held = null; swallow = Date.now(); heroSheet(b.dataset.h); }, 480); const mv = m => { if (Math.hypot(m.clientX - x, m.clientY - y) > 9) { drop(); removeEventListener('pointermove', mv); } }; addEventListener('pointermove', mv); });
['pointerup', 'pointercancel', 'scroll'].forEach(t => addEventListener(t, () => { drop(); if (swallow) swallow = Date.now(); }, true));
document.addEventListener('contextmenu', e => { const b = e.target.closest('[data-a=place][data-h]'); if (!b) return; e.preventDefault(); drop(); if ($('#sheet').hidden) heroSheet(b.dataset.h); });
/* under the mouse another suggestion shows its own score and reasons; only the best one is called a recommendation */
function look(h) {
  const d = $('.draft .detail'), c = cur(), i = recCache.findIndex(x => x.hero === h); if (!d || !c || i < 0 || d.dataset.h === h) return;
  d.dataset.h = h; d.innerHTML = detail(recCache[i], ourStep(c).kind); $('.draft>.advice>h2').textContent = i ? `${recCache[i].score} คะแนน` : recTitle(c); all('.rec').forEach((e, k) => e.classList.toggle('look', i > 0 && k === i));
}
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || view !== 'draft' || !recCache.length) return; const b = e.target.closest('.rec button'); if (b) look(b.dataset.h); else if (!e.target.closest('.advice')) look(recCache[0].hero); });
document.addEventListener('click', e => { if (swallow && Date.now() - swallow < 350) { swallow = 0; return; } swallow = 0; const b = e.target.closest('[data-a]'); if (b) { if (!b.disabled) giveUp(b.dataset.a, b.dataset), A[b.dataset.a](b.dataset, b, e); } else if (e.target.id === 'sheet') closeSheet(); });
/* searching only redraws the list under the box, so phone keyboards that compose text are never interrupted */
const LISTS = { q: b => { const g = b.closest('.pick').querySelector('.grid'); g.innerHTML = grid(cur()); g.scrollTop = 0; }, hq: () => { $('#hgrid').innerHTML = heroList(); }, cq: () => { $('#clist').innerHTML = comboList(); }, bq: () => { $('#blist').innerHTML = bombList(); } };
document.addEventListener('input', e => { const i = e.target.id; if (i === 'askt') ui.ask = e.target.value; else if (LISTS[i]) { ui.q = e.target.value; LISTS[i](e.target); } });
document.addEventListener('keydown', e => {
  if (e.isComposing) return; if (e.key === 'Escape') { if ($('#sheet').hidden) { if (swapping()) A.undo(); } else closeSheet(); }
  if (e.key === 'Enter' && e.target.id === 'q') enter(e.target.value, e.target);
  if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && $('#sheet').hidden) { const s = $('#main .search'); if (s) { e.preventDefault(); s.focus(); } }
  if (e.key === 'Tab' && !$('#sheet').hidden) { const f = [...$('.sheet').querySelectorAll('button:not(:disabled),input,textarea,a[href],summary')].filter(x => x.getClientRects().length), a = document.activeElement; if (!f.length) return; if (e.shiftKey && (a === f[0] || a === $('.sheet'))) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); } }
});
const sameTab = () => { const v = location.hash.slice(1) || 'draft'; if (V[v] && v !== view) show(v); };
addEventListener('popstate', () => { if (!$('#sheet').hidden) { sheetEntry = false; hideSheet(); } sameTab(); });
addEventListener('hashchange', sameTab);
[tight, wide].forEach(m => m.addEventListener('change', () => { const a = document.activeElement; if (!(a && a.matches('#main input,#main textarea'))) render(); }));

const hot = window.claude && window.claude.hot;
function start(d) {
  adopt(merge(unpack(LS.get('me', null)), unpack({ pool: LS.get('pool', []), lane: LS.get('lane', ''), poolT: LS.get('poolT', 0), saves: LS.get('saves', []), gone: LS.get('gone', []) })));
  st = clean(d && d.st ? d.st : LS.get('draft', null)); hist = arr(LS.get('hist', [])).filter(x => typeof x === 'string'); ui.metaMode = st.mode;
  if (d && d.ui && typeof d.ui === 'object') ui = { ...ui, ...d.ui, asking: false }; if (d && V[d.view]) view = d.view;
  const h = location.hash.slice(1); if (V[h]) view = h;
  try { render(); } catch { st = fresh(); hist = []; view = 'draft'; render(); }
  connect();
  /* fonts load after the board is usable, so a slow connection never delays a pick */
  const f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&display=swap'; document.head.append(f);
}
hot && hot.ready ? hot.ready(start) : start(hot && hot.data);
}
