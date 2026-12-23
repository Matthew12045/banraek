/* The tier chart: all five lanes side by side. Every face shows how hard the hero is (frame), when it is strong (three bars), what it hits with (sign) and whether it is a ban target. */
(function (root) {
  const TIERS = [['S+', 'แบนหรือหยิบก่อน'], ['S', 'เก่งมาก'], ['A', 'เก่ง'], ['B', 'พอใช้'], ['C', 'เฉพาะทาง']];
  const HARD = { 1: 'เล่นง่าย', 2: 'ปานกลาง', 3: 'เล่นยาก' }, PHASE = ['ต้นเกม', 'กลางเกม', 'ท้ายเกม'];
  const HIT = { phys: 'กายภาพ', magic: 'เวท', mixed: 'ผสม', tank: 'แทงค์' };
  const SIGN = {
    phys: '<path d="M13.500 1.500l1 1-7 7 1.500 1.500-1.200 1.200-1.600-1.600-2.700 2.700-1.300-1.300 2.700-2.700-1.600-1.600L4.500 6.500 6 8z"/>',
    magic: '<path d="M8 1.200l1.700 5.100L14.800 8l-5.100 1.700L8 14.800l-1.700-5.100L1.200 8l5.100-1.700z"/>',
    mixed: '<path d="M8 1.500a6.500 6.500 0 1 0 0 13z"/><path d="M9.300 1.700a6.400 6.400 0 0 1 0 12.600" fill="none" stroke="currentColor" stroke-width="1.600"/>',
    tank: '<path d="M8 1l6 2.200v4.300c0 3.500-2.500 6.100-6 7.500-3.500-1.400-6-4-6-7.500V3.200z"/>'
  };
  const sign = k => `<svg class="hit" viewBox="0 0 16 16" aria-hidden="true">${SIGN[k]}</svg>`;
  const bars = c => `<span class="ph3" aria-hidden="true">${c.map(v => `<i class="v${v}"></i>`).join('')}</span>`;
  const hitOf = h => h.cls[0] === 'tank' ? 'tank' : h.dmg;
  /* strong phases: the hero's best third of the game; a hero that never changes has none */
  const strong = h => { const m = Math.max(...h.curve); return h.curve.every(v => v === m) ? [] : [0, 1, 2].filter(i => h.curve[i] === m); };
  /* strength for the chart only, from raw results: how often a hero is picked or banned, and how often it wins (win rates from few games are pulled towards 50%).
     Tiers are given inside each lane, so every lane has its own best heroes, but S needs to be strong among all heroes too */
  const cache = {}, z = L => { const m = L.reduce((a, b) => a + b, 0) / L.length, d = Math.sqrt(L.reduce((a, b) => a + (b - m) ** 2, 0) / L.length) || 1; return L.map(x => (x - m) / d); };
  function build(E, mode) {
    if (cache[mode]) return cache[mode];
    const H = E.H, M = E.D.meta, pro = mode === 'pro', N = E.names.filter(n => !pro || H[n].proG + H[n].proB >= 8);
    const seen = N.map(n => { const h = H[n]; return pro ? .4 * h.presence + .6 * h.aicPresence : (h.rank[1] + h.rank[2]) / 100; }), win = N.map(n => { const h = H[n]; return pro ? (h.proW + 12) / (h.proG + 24) : .5 + (h.rank[0] / 100 - .5) * h.rank[1] / (h.rank[1] + 2.5); });
    const zs = z(seen.map(Math.sqrt)), zw = z(win), v = Object.fromEntries(N.map((n, i) => [n, .62 * zs[i] + .38 * zw[i]])), order = [...N].sort((x, y) => v[y] - v[x]), place = Object.fromEntries(order.map((n, i) => [n, i / N.length]));
    const banned = n => pro ? H[n].proB / M.proGames >= .3 : H[n].rank[2] >= 30, lanes = {}, tier = {}, best = {};
    for (const l of E.LANES) {
      const L = N.filter(n => E.laneProb(n, mode)[l] >= .2).sort((x, y) => v[y] - v[x]); lanes[l] = L; tier[l] = {};
      L.forEach((n, i) => { const q = (i + .5) / L.length, g = place[n]; let t = q < .09 && g < .14 ? 0 : q < .24 && g < .32 ? 1 : q < .5 && g < .6 ? 2 : q < .78 ? 3 : 4; tier[l][n] = t; best[n] = Math.min(best[n] ?? 4, t); });
    }
    /* no letter ('') for a hero with too few games to rate, or in a lane it does not play */
    return cache[mode] = { tier: (n, l) => TIERS[l ? tier[l][n] : best[n]]?.[0] ?? '', banned, lanes, v };
  }
  const say = h => `${HARD[h.diff]}${strong(h).length ? ' เก่ง' + strong(h).map(i => PHASE[i]).join('และ') : ''}`;
  function tile(E, u, t, n) {
    const h = E.H[n], ban = t.banned(n), hit = hitOf(h);
    return `<button type="button" class="tt d${h.diff}" data-a="hero" data-h="${u.esc(n)}" aria-label="${u.esc(u.nm(n))} ${say(h)} ${HIT[hit]}${ban ? ' ถูกแบนบ่อย' : ''}"><span class="tp">${u.pic(n, 1) || u.glyph(n)}${ban ? '<em>แบน</em>' : ''}${bars(h.curve)}${sign(hit)}</span><b>${u.esc(u.nm(n))}</b></button>`;
  }
  /* f = {diff, phase, ban, mine, lane, more} */
  function chart(E, u, mode, f, pool) {
    const t = build(E, mode), H = E.H, fits = n => (!f.diff || H[n].diff === +f.diff) && (f.phase === '' || f.phase == null || strong(H[n]).includes(+f.phase)) && (!f.ban || t.banned(n)) && (!f.mine || pool.includes(n));
    const lanes = f.lane ? [f.lane] : E.LANES, rows = TIERS.map(([k, w]) => [k, w, lanes.map(l => t.lanes[l].filter(n => t.tier(n, l) === k && fits(n)))]).filter(r => r[2].some(L => L.length)), open = f.more || f.diff || f.phase || f.ban || f.mine, shown = open ? rows : rows.filter(r => r[0] !== 'C'), rest = rows.length - shown.length;
    if (!rows.length) return '<p class="soft tnone">ไม่มีฮีโร่ที่ตรงตัวกรอง</p>';
    return `<div class="tchart ${f.lane ? 'one' : 'all'}"><div class="thead" aria-hidden="true"><span></span>${lanes.map(l => `<span>${u.laneSign(l)}<b>${u.LN[l]}</b></span>`).join('')}</div>${shown.map(([k, w, C]) => `<section class="trow" data-t="${k}" aria-label="เทียร์ ${k} ${w}"><h3 class="tk t${TIERS.findIndex(x => x[0] === k)}">${k}<small>${w}</small></h3>${C.map((L, i) => `<div class="tcell" data-lane="${lanes[i]}">${L.map(n => tile(E, u, t, n)).join('')}</div>`).join('')}</section>`).join('')}</div>${rest ? '<button type="button" class="btn sm tmore" data-a="tmore">ดูเทียร์ C</button>' : ''}`;
  }
  /* the filters are also the legend: same frame colours, bars and signs as on the faces */
  function filters(f, n) {
    const b = (k, v, on, html, c = '') => `<button type="button" class="chip tf ${c}" data-a="tfilter" data-k="${k}" data-v="${v}" aria-pressed="${on}">${html}</button>`;
    return `<div class="tfilters" role="group" aria-label="ตัวกรอง">${[1, 2, 3].map(d => b('diff', d, +f.diff === d, `<i class="fr d${d}"></i>${HARD[d]}`)).join('')}${PHASE.map((p, i) => b('phase', i, f.phase !== '' && f.phase != null && +f.phase === i, `${bars([0, 1, 2].map(j => j === i ? 3 : 1))}${p}`)).join('')}${b('ban', 1, !!f.ban, '<em>แบน</em>ถูกแบนบ่อย')}${n ? b('mine', 1, !!f.mine, `ที่ฉันเล่น (${n})`) : ''}</div>`;
  }
  /* what the damage signs mean */
  const key = () => `<p class="tkey">${Object.keys(HIT).map(k => `<span>${sign(k)}${HIT[k]}</span>`).join('')}</p>`;
  /* one line of facts for the hero sheet */
  const facts = h => `<div class="tfacts"><span class="tf"><i class="fr d${h.diff}"></i>${HARD[h.diff]}</span><span class="tf">${bars(h.curve)}${strong(h).length ? 'เก่ง' + strong(h).map(i => PHASE[i]).join('และ') : 'เก่งเท่ากันทั้งเกม'}</span><span class="tf">${sign(hitOf(h))}${HIT[hitOf(h)]}</span></div>`;
  const api = { chart, filters, key, facts, build, strong, TIERS, HARD, PHASE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Tier = api;
})(typeof window !== 'undefined' ? window : globalThis);
