/* RoV draft engine: pure functions, no DOM. Works in the browser (window.Engine) and in Node (module.exports). */
(function (root) {
  const LANES = ['ds', 'jg', 'mid', 'ad', 'sp'];
  const LTH = { ds: 'ออฟเลน', jg: 'ป่า', mid: 'เลนกลาง', ad: 'เลนแครี่', sp: 'โรม' };
  const S = ['tank', 'engage', 'cc', 'peel', 'burst', 'dps', 'poke', 'sustain', 'mobility', 'clear', 'push', 'pick'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shrink = (w, g, prior, k) => (w + k * prior) / (g + k);

  function create(D) {
    const H = D.heroes, names = Object.keys(H);
    for (const n of names) {
      const h = H[n];
      h.name = n;
      h.st = Object.fromEntries(S.map((k, i) => [k, h.s[i]]));
      h.tag = new Set(h.tags);
      h.wk = new Set(h.weak);
      h.proG = h.pro[0]; h.proW = h.pro[1]; h.proB = h.pro[2];
      h.proWR = shrink(h.pro[1], h.pro[0], .5, 28);
      h.presence = (h.pro[0] + h.pro[2]) / D.meta.proGames;
      h.aicPresence = (h.pro[3] + h.pro[5]) / D.meta.aicGames;
      h.rankWR = 50 + (h.rank[0] - 50) * (h.rank[1] / (h.rank[1] + 5));
    }
    const key = (a, b) => a + '|' + b;
    const edgeMap = new Map(), synMap = new Map(), ctrStat = new Map(), laneStat = new Map(), synStat = new Map();
    for (const e of D.edges) { const k = key(e.a, e.b); (edgeMap.get(k) || edgeMap.set(k, []).get(k)).push(e); }
    const into = {}; for (const e of D.edges) (into[e.b] = into[e.b] || []).push(e);
    const trioCombos = D.combos.filter(c => c.heroes.length > 2);
    for (const c of D.combos) if (c.heroes.length === 2) for (const a of c.heroes) for (const b of c.heroes) if (a !== b) {
      const k = key(a, b); (synMap.get(k) || synMap.set(k, []).get(k)).push(c);
    }
    for (const [a, b, g, w] of D.ctr) ctrStat.set(key(a, b), [g, w]);
    for (const [a, b, l, g, w] of D.lan) laneStat.set(key(a, b) + '|' + l, [g, w]);
    for (const [a, b, g, w] of D.syn) { synStat.set(key(a, b), [g, w]); synStat.set(key(b, a), [g, w]); }

    const laneCache = {};
    function laneProb(n, mode) {
      const id = n + mode;
      if (laneCache[id]) return laneCache[id];
      const h = H[n], out = {}; let sum = 0;
      const flags = LANES.filter(l => h.lanes.includes(l)).length || 1;
      const proListed = LANES.reduce((s, l, i) => s + (h.lanes.includes(l) ? h.proLane[i] : 0), 0);
      const isSupMid = mode === 'rank' && h.cls.includes('support') && h.lanes.includes('sp') && h.lanes.includes('mid');
      /* pro drafts follow pro lane history (ignoring 1-2 game flukes); ranked separates listed main vs off-role using listed pro shares while keeping SoloQ support/mid flexes Roam-first */
      LANES.forEach((l, i) => {
        const listed = h.lanes.includes(l);
        if (mode === 'pro') {
          const proW = (listed || h.proLane[i] >= 3) ? h.proLane[i] : 0;
          out[l] = proW + (listed ? 3 / flags : 0) + .02;
        } else if (isSupMid) {
          const pureSup = !h.cls.includes('mage');
          out[l] = !listed ? .02 : (l === 'sp' ? (pureSup ? 16 : 11) : l === 'mid' ? (pureSup ? 4 : 9) : 3) + .02;
        } else {
          const baseW = listed ? 4 / flags : 0;
          const proW = listed && proListed > 0 ? Math.min(20, proListed) * (h.proLane[i] / proListed)
            : (!listed && h.proG >= 20 && h.proLane[i] / h.proG >= .55 ? 2.5 : 0);
          out[l] = baseW + proW + .02;
        }
        sum += out[l];
      });
      LANES.forEach(l => out[l] /= sum);
      return laneCache[id] = out;
    }
    const mainLanes = (n, mode) => { const p = laneProb(n, mode); return LANES.filter(l => p[l] >= .14).sort((a, b) => p[b] - p[a]); };

    const flexLanes = (n, mode) => { const h = H[n]; return mainLanes(n, mode).filter(l => mode === 'rank' ? h.lanes.includes(l) : (h.proG < 20 || h.proLane[LANES.indexOf(l)] / h.proG >= .12)); };

    /* picks: [{hero, lane?}] -> {ds:hero,...}; a pick with lane is locked */
    function assign(picks, mode) {
      const out = {}, free = [], left = new Set(LANES);
      for (const p of picks) if (p.lane && left.has(p.lane)) { out[p.lane] = p.hero; left.delete(p.lane); } else free.push(p.hero);
      let best = null, bs = -1e9; const lanes = [...left];
      (function rec(i, used, sc, acc) {
        if (i === free.length) { if (sc > bs) { bs = sc; best = acc; } return; }
        for (const l of lanes) if (!used.has(l)) {
          used.add(l); rec(i + 1, used, sc + Math.log(laneProb(free[i], mode)[l]), { ...acc, [l]: free[i] }); used.delete(l);
        }
      })(0, new Set(), 0, {});
      return { ...out, ...best };
    }

    /* 0..100 strength in the current patch (optionally adjusted for a specific lane) */
    const metaCache = {};
    const oldWR = {};
    function banMeta(n) {
      const h = H[n]; oldWR[n] ??= shrink(h.pro[1], h.pro[0], .5, 12);
      const patch = h.patch ? { buff: 3, nerf: -3, rework: 1 }[h.patch.type] || 0 : 0;
      return clamp(30 + 48 * Math.sqrt(.45 * h.presence + .55 * h.aicPresence) + 130 * (oldWR[n] - .5) + 2 * (h.rank[0] - 50) + patch, 0, 100);
    }
    function meta(n, mode, lane) {
      const id = n + '|' + mode + '|' + (lane || '');
      if (id in metaCache) return metaCache[id];
      const h = H[n], [, pr, br] = h.rank;
      const isLivePatch = h.patch && h.patch.date === D.meta.patchDate;
      const patch = isLivePatch ? ({ buff: mode === 'pro' ? 3 : 1, nerf: mode === 'pro' ? -3 : -1, rework: mode === 'pro' ? 1.5 : .5 }[h.patch.type] || 0) : 0;
      let v;
      if (mode === 'pro') {
        /* recent AIC presence carries more weight, especially for newer/rising heroes */
        const pres = Math.max(.35 * h.presence + .65 * h.aicPresence, .85 * h.aicPresence);
        v = 22 + 64 * Math.pow(clamp(pres, 0, 1), .55) + 55 * (h.proWR - .5) + .8 * (h.rankWR - 50) + patch;
      } else {
        /* Commander+ rank: contested pick+ban presence (1.8x PR because PR caps near 25% while BR reaches 80%) + volume-shrunk WR */
        const rankPres = 1.8 * pr + br;
        v = 27 + 47 * Math.pow(clamp(rankPres, 0, 115) / 100, .56) + 3.6 * (h.rankWR - 50) + 4.5 * Math.sqrt(h.presence) + 10 * (h.proWR - .5) + patch;
      }
      if (lane) {
        const p = laneProb(n, mode), lp = p[lane] || 0, maxP = Math.max(...Object.values(p));
        const rel = lp / (maxP || 1);
        if (rel < .75) v -= (.75 - rel) * (mode === 'pro' ? 14 : 22);
      }
      return metaCache[id] = clamp(v, 5, 99);
    }

    /* what beats a weakness key */
    const HAS = {
      burst: a => a.st.burst >= 3, hard_cc: a => a.tag.has('hard_cc') && a.st.cc >= 2, point_cc: a => a.tag.has('point_cc') || a.tag.has('suppress'),
      poke: a => a.st.poke >= 3, kite: a => a.tag.has('long_range') && (a.tag.has('slow') || a.st.mobility >= 2), dive: a => a.st.mobility >= 2 && a.st.burst >= 2 && a.st.poke < 3 && !a.tag.has('long_range') && a.lanes.join() !== 'ad' && !(a.proG >= 8 && a.proLane[3] / a.proG >= .5),
      anti_heal: a => a.tag.has('anti_heal'), split: a => a.st.push >= 3, percent_dmg: a => a.tag.has('percent_dmg') || a.tag.has('true_dmg'),
      silence: a => a.tag.has('silence'), displace: a => a.tag.has('displace') || a.tag.has('hook'), early_invade: a => a.curve[0] === 3 && a.lanes.includes('jg'),
      aoe_ult: a => a.tag.has('aoe_ult') && !!a.bomb, tank: a => a.st.tank >= 3, cleanse: a => a.tag.has('cleanse_ally') || a.tag.has('cleanse_self'),
      untargetable: a => a.tag.has('untargetable') || a.tag.has('damage_immune'), mobility: a => a.st.mobility >= 3, long_range: a => a.tag.has('long_range'),
      cc_immune: a => a.tag.has('cc_immune'), shield: a => a.tag.has('shield_ally') || a.tag.has('shield_self')
    };
    const WHY = {
      burst: 'ดาเมจก้อนเดียวหนักพอจะเก็บก่อนตั้งตัว', hard_cc: 'ล็อกตัวได้นาน ทำให้เล่นไม่ออก', point_cc: 'ล็อกเป้าแบบหลบไม่ได้',
      poke: 'ตอดจากไกลจนเข้าไฟต์ไม่ได้', kite: 'ถอยยิงรักษาระยะได้ตลอด', dive: 'พุ่งถึงตัวแนวหลังได้เร็ว', anti_heal: 'ลดการฟื้นเลือด',
      split: 'ดันเลนข้างจนต้องแยกคนไปรับ', percent_dmg: 'ดาเมจตามเลือดหรือดาเมจจริง ตัวหนาก็ละลาย', silence: 'ทำให้กดสกิลไม่ได้', displace: 'ดึงหรือผลักให้เสียตำแหน่ง',
      early_invade: 'เข้าป่ากดได้ตั้งแต่ต้นเกม', aoe_ult: 'อัลติวงกว้างลงโทษการยืนรวมกัน', tank: 'ตัวหนา ดาเมจเจาะไม่เข้า', cleanse: 'ล้างสถานะ ทำให้คอมโบขาด',
      untargetable: 'หายตัวจากการเป็นเป้า สกิลหลักวืด', mobility: 'เคลื่อนที่ไวกว่า สกิลจับไม่ทัน', long_range: 'ระยะไกลกว่า โดนตีก่อนเสมอ', cc_immune: 'ต้านสถานะ ล็อกไม่อยู่', shield: 'โล่รับดาเมจก้อนแรกได้'
    };

    const edgeCache = new Map();
    /* how well a does against b. lane: lane code when they meet in lane, else null */
    function edge(a, b, lane) {
      const id = a + '|' + b + '|' + (lane || '');
      if (edgeCache.has(id)) return edgeCache.get(id);
      const A = H[a], B = H[b], why = []; let v = 0;
      const cur = edgeMap.get(key(a, b));
      if (cur) {
        const e = cur.find(x => x.lane === lane) || cur[0];
        const f = (e.lane === 'any' || !e.lane || e.lane === lane) ? 1 : .65;
        const p = e.p * f * (e.conf === 'low' ? .7 : 1); v += p;
        why.push({ v: p + 1, kind: 'coach', text: e.why, src: e.src });
      }
      const ls = lane && laneStat.get(key(a, b) + '|' + lane), cs = ctrStat.get(key(a, b));
      const exp = clamp(.5 + (A.proWR - B.proWR) / 2, .3, .7);
      let sv = 0, sg = 0, sw = 0, inLane = false;
      /* head-to-head records did not predict unseen AIC games (tools/backtest.js), so they only nudge and need 10+ games to be quoted */
      if (ls && ls[0] >= 8) { sv = (shrink(ls[1], ls[0], exp, 22) - exp) * 7; [sg, sw] = ls; inLane = true; }
      else if (cs && cs[0] >= 14) { sv = (shrink(cs[1], cs[0], exp, 45) - exp) * 6; [sg, sw] = cs; }
      sv = clamp(sv, -.7, .7); v += sv;
      if (sv > .25 && sg >= 10 && sw / sg > .55) why.push({ v: sv + .4, kind: 'stat', text: `โปรเจอกัน${inLane ? 'ในเลน' : ''} ${sg} เกม ชนะ ${Math.round(100 * sw / sg)}%` });
      let t = 0;
      for (const w of B.weak) if (HAS[w] && !(w === 'dive' && lane === 'ad') && HAS[w](A)) { t += .4; why.push({ v: .4, kind: 'trait', text: WHY[w], w }); }
      if (B.tag.has('channel_ult') && (A.tag.has('hard_cc') || A.tag.has('silence') || A.tag.has('hook'))) { t += .35; why.push({ v: .5, kind: 'trait', text: `ขัดอัลติของ ${b} ได้`, w: 'channel' }); }
      if (B.st.mobility >= 3 && (A.tag.has('point_cc') || A.tag.has('suppress'))) { t += .3; if (!B.wk.has('point_cc')) why.push({ v: .4, kind: 'trait', text: WHY.point_cc, w: 'point_cc' }); }
      v += Math.min(t, 1.2);
      why.sort((x, y) => y.v - x.v);
      const r = { v, why }; edgeCache.set(id, r); return r;
    }
    const net = (a, b, lane) => edge(a, b, lane).v - edge(b, a, lane).v;

    const synCache = new Map();
    function synergy(a, b) {
      const id = a < b ? a + '|' + b : b + '|' + a;
      if (synCache.has(id)) return synCache.get(id);
      const A = H[a], B = H[b], why = []; let v = 0;
      const cs = (synMap.get(key(a, b)) || []).slice().sort((x, y) => y.p - x.p);
      if (cs.length) { const c = cs[0], p = c.p; v += p; why.push({ v: p + 1, kind: 'combo', text: c.why, combo: c }); }
      const st = synStat.get(key(a, b));
      if (st && st[0] >= 6) {
        const exp = clamp((A.proWR + B.proWR) / 2, .3, .7), d = clamp((shrink(st[1], st[0], exp, 14) - exp) * 8, -1.3, 1.6);
        v += d;
        if (d > .35 && st[0] >= 8 && st[1] / st[0] > .55) why.push({ v: d + .4, kind: 'stat', text: `โปรจับคู่กัน ${st[0]} เกม ชนะ ${Math.round(100 * st[1] / st[0])}%` });
        if (d < -.5 && st[0] >= 10) why.push({ v: .1, kind: 'bad', text: `โปรจับคู่กัน ${st[0]} เกม ชนะแค่ ${Math.round(100 * st[1] / st[0])}%` });
      }
      let t = 0;
      const pair = (f, g, p, text, tpl) => { let x = null, lead = null; if (f(A) && g(B)) { x = text(A, B); lead = a; } else if (f(B) && g(A)) { x = text(B, A); lead = b; } if (x) { t += p; why.push({ v: p, kind: 'trait', text: x, tpl, lead }); } };
      pair(x => x.tag.has('aoe_cc') && x.st.engage >= 2, y => !!y.bomb && y.st.burst >= 2 && y.tag.has('aoe_ult'), .7, (x, y) => `${x.name} จับหลายคน แล้ว ${y.name} ลงอัลติซ้ำ`, 'ult');
      pair(x => x.st.peel >= 3 || x.tag.has('shield_ally') || x.tag.has('heal_ally'), y => y.st.dps >= 3 && y.st.mobility <= 1, .6, (x, y) => `${x.name} คุ้มกันให้ ${y.name} ยืนยิงได้นาน`);
      pair(x => x.tag.has('ride_ally'), y => y.st.mobility >= 2 && y.st.burst >= 2, .6, (x, y) => `${x.name} เกาะไปกับ ${y.name} ตอนล้วงหลัง`);
      pair(x => x.tag.has('ult_refresh'), y => !!y.bomb, .9, (x, y) => `${x.name} รีเซ็ตอัลติให้ ${y.name} กดได้สองรอบ`);
      pair(x => x.tag.has('hook') || x.tag.has('point_cc'), y => y.st.burst >= 3, .4, (x, y) => `${x.name} จับหนึ่งคน ${y.name} ปิดทันที`);
      v += Math.min(t, 1.3);
      why.sort((x, y) => y.v - x.v);
      const r = { v, why }; synCache.set(id, r); return r;
    }

    /* ---------- team reading ---------- */
    function team(list) {
      const t = { n: list.length, sum: {}, phys: 0, magic: 0, curve: [0, 0, 0], tags: {} };
      S.forEach(k => t.sum[k] = 0);
      for (const n of list) {
        const h = H[n]; S.forEach(k => t.sum[k] += h.st[k]);
        const w = Math.max(.5, h.st.burst + h.st.dps + h.st.poke * .6);
        if (h.dmg === 'phys') t.phys += w; else if (h.dmg === 'magic') t.magic += w; else { t.phys += w / 2; t.magic += w / 2; }
        h.curve.forEach((c, i) => t.curve[i] += c);
        for (const g of h.tags) (t.tags[g] = t.tags[g] || []).push(n);
      }
      const all = t.phys + t.magic || 1; t.magicShare = t.magic / all;
      t.front = list.filter(n => H[n].st.tank >= 2).length;
      return t;
    }
    const NEED = [
      { id: 'front', target: 2, get: t => t.front, gain: h => h.st.tank >= 2 ? 1 : 0, say: (h, l) => h.st.tank >= 3 || (h.st.tank === 2 && l !== 'mid' && l !== 'ad'), text: 'ทีมยังขาดแนวหน้า ตัวนี้ยืนรับแทนได้', miss: 'ไม่มีแนวหน้า ใครโดนเปิดก่อนคือตาย', w: 7 },
      { id: 'engage', target: 4, get: t => t.sum.engage, gain: h => h.st.engage, say: h => h.st.engage >= 2, text: 'ช่วยเปิดไฟต์ให้ทีม', miss: 'ไม่มีตัวเปิดไฟต์ ต้องรอให้ศัตรูพลาดเอง', w: 2.4 },
      { id: 'cc', target: 7, get: t => t.sum.cc, gain: h => h.st.cc, say: h => h.st.cc >= 2 && ['hard_cc', 'point_cc', 'silence', 'suppress', 'displace', 'hook'].some(t => h.tag.has(t)), text: 'เติมสกิลหยุดศัตรูที่ทีมยังขาด', miss: 'สกิลหยุดน้อย จับตัวคล่องไม่อยู่', w: 1.7 },
      { id: 'dps', target: 5, get: t => t.sum.dps, gain: h => h.st.dps, say: h => h.st.dps >= 2, text: 'เติมดาเมจต่อเนื่องไว้ตีแทงค์กับออบเจกต์', miss: 'ดาเมจต่อเนื่องน้อย ตีแทงค์กับออบเจกต์ช้า', w: 1.7 },
      { id: 'clear', target: 7, get: t => t.sum.clear, gain: h => h.st.clear, say: h => h.st.clear >= 2, text: 'เคลียร์เวฟไว ช่วยป้องกันป้อม', miss: 'เคลียร์เวฟช้า โดนล้อมป้อมแล้วลำบาก', w: 1.1 }
    ];
    function needs(list, h, lane) {
      const t = team(list), left = 5 - list.length, out = []; let v = 0;
      for (const n of NEED) {
        const have = n.get(t), expect = n.target * (left - 1) / 5, gap = n.target - have - expect;
        if (gap > 0) { const g = Math.min(gap, n.gain(h)); if (g > 0) { v += g * n.w; if (n.say(h, lane)) out.push({ v: g * n.w, text: n.text, id: n.id }); } else if (left <= 2 && n.id === 'front') v -= 5; }
      }
      if (list.length >= 2) {
        const after = team([...list, h.name]).magicShare, before = t.magicShare;
        if (before < .25 && after > before + .05) { v += 6; out.push({ v: 6, text: list.some(x => H[x].dmg !== 'phys') ? 'ทีมมีดาเมจเวทน้อย ตัวนี้เติมให้ ศัตรูจะออกเกราะอย่างเดียวไม่ได้' : 'ทีมดาเมจกายภาพล้วน ตัวนี้เติมดาเมจเวท' }); }
        else if (before > .75 && after < before - .05) { v += 6; out.push({ v: 6, text: list.some(x => H[x].dmg !== 'magic') ? 'ทีมมีดาเมจกายภาพน้อย ตัวนี้เติมให้ ศัตรูจะออกต้านเวทอย่างเดียวไม่ได้' : 'ทีมดาเมจเวทล้วน ตัวนี้เติมดาเมจกายภาพ' }); }
        else if (left <= 2 && (after < .15 || after > .88)) v -= 6;
      }
      return { v, out };
    }
    /* how strongly the other team can still counter n: top-4 open answers weighted so well-researched heroes are not penalized for having more edges */
    const EXP_W = [1, .75, .55, .4];
    function exposure(n, gone, mode, open) {
      const list = [];
      for (const e of into[n] || []) if (!gone.has(e.a) && mainLanes(e.a, mode).some(l => open.includes(l))) { const p = e.p * meta(e.a, mode) / 60; list.push([p, e.a]); }
      list.sort((a, b) => b[0] - a[0]);
      const v = list.slice(0, EXP_W.length).reduce((s, x, i) => s + x[0] * EXP_W[i], 0);
      return { v, list: list.map(x => x[1]) };
    }

    /* state: {mode, us:[{hero,lane}], them:[...], banUs:[], banThem:[], used:[], pool:[] , poolOnly} */
    function context(st) {
      const us = st.us.map(p => p.hero), them = st.them.map(p => p.hero);
      const blocked = new Set([...us, ...them, ...st.banUs, ...st.banThem]);
      const used = { us: new Set((st.used || {}).us || []), them: new Set((st.used || {}).them || []) };
      return { us, them, blocked, used, usL: assign(st.us, st.mode), themL: assign(st.them, st.mode) };
    }
    const laneOf = (map, n) => LANES.find(l => map[l] === n);

    /* three-hero combos that hero n completes, or could still complete with an open lane left */
    function trios(n, team, blocked, room, openLanes, mode) {
      const out = [];
      for (const c of trioCombos) {
        if (!c.heroes.includes(n)) continue;
        const rest = c.heroes.filter(h => h !== n), have = rest.filter(h => team.includes(h)), miss = rest.filter(h => !team.includes(h));
        if (!miss.length) out.push({ v: c.p, full: true, combo: c, have, text: `ครบคอมโบ "${c.name}" กับ ${have.join(' และ ')}: ${c.why}` });
        else if (have.length && miss.length === 1 && room > 1 && !blocked.has(miss[0]) && (!openLanes || mainLanes(miss[0], mode).some(l => openLanes.includes(l)))) out.push({ v: c.p * .3, full: false, combo: c, have, text: `ต่อยอดเป็นคอมโบ "${c.name}" ได้ ถ้าหยิบ ${miss[0]} เพิ่ม` });
      }
      return out.sort((x, y) => y.v - x.v);
    }
    /* squeeze both ends so strong options stay in order without piling up at 99 */
    const shown = raw => clamp(Math.round(50 + 49 * Math.tanh((raw - 50) / 42)), 1, 99);

    function scorePick(n, side, st, cx, lane) {
      const mode = st.mode, h = H[n], mine = side === 'us' ? cx.us : cx.them, foes = side === 'us' ? cx.them : cx.us;
      const mineL = side === 'us' ? cx.usL : cx.themL, foesL = side === 'us' ? cx.themL : cx.usL;
      const free = LANES.filter(l => !mineL[l]);
      const p = laneProb(n, mode);
      let L = lane;
      if (!L) { L = free.slice().sort((a, b) => p[b] - p[a])[0]; }
      const laneFit = p[L] || 0;
      const good = [], bad = [], traits = [], gone = new Set([...cx.blocked, ...cx.used[side]]), foeGone = new Set([...cx.blocked, ...cx.used[side === 'us' ? 'them' : 'us']]);
      const m = meta(n, mode, L); let score = 50 + (m - 50) * .68;
      let cv = 0;
      for (const f of foes) {
        const fl = laneOf(foesL, f), same = fl === L ? L : null;
        const e = edge(n, f, same), r = edge(f, n, same), w = same ? 1.35 : (L === 'jg' || fl === 'jg') ? 1 : .8, d = clamp(e.v - r.v, -4, 4) * w;
        cv += d;
        if (e.v >= .75 && d > .3 && e.why[0]) { const wy = L === 'ad' ? e.why.find(x => x.w !== 'dive') || e.why[0] : e.why[0]; if (!(L === 'ad' && wy.w === 'dive')) good.push({ v: d * 5, tone: 'counter', hero: f, text: `ชนะทาง ${f}: ${wy.text}`, kind: wy.kind }); }
        if (r.v >= .75 && d < -.3 && r.why[0]) bad.push({ v: -d * 5, tone: 'bad', hero: f, text: `แพ้ทาง ${f}: ${r.why[0].text}` });
      }
      score += clamp(cv * 4.4, -26, 26);
      let sv = 0;
      for (const a of mine) { const s = synergy(n, a); sv += clamp(s.v, -1.5, 3.5); if (s.v >= .6 && s.why[0] && s.why[0].kind === 'trait') traits.push({ v: s.v * 4.4, hero: a, w: s.why[0] }); else if (s.v >= .6 && s.why[0] && s.why[0].kind !== 'bad') good.push({ v: s.v * 4.4, tone: 'syn', hero: a, text: `เข้าคู่ ${a}: ${s.why[0].text}`, kind: s.why[0].kind }); if (s.v < -.7) bad.push({ v: 3, tone: 'bad', hero: a, text: `ไม่ค่อยเข้ากับ ${a}: ${(s.why.find(x => x.kind === 'bad') || {}).text || 'หน้าที่ซ้อนกัน'}` }); }
      /* skill-based pairings: one line per card, partners merged */
      if (traits.length) {
        traits.sort((x, y) => y.v - x.v); const t = traits[0], lead = t.w.lead === n, same = t.w.tpl ? traits.filter(x => x.w.tpl === t.w.tpl && (x.w.lead === n) === lead).slice(0, 2).map(x => x.hero).join(' กับ ') : '';
        good.push({ v: t.v, tone: 'syn', hero: t.hero, text: !t.w.tpl ? t.w.text : lead ? `เปิดให้ ${same} ลงอัลติซ้ำได้` : `ลงอัลติซ้ำต่อจาก ${same} ที่จับหลายคนไว้`, kind: 'trait' });
      }
      const restLanes = free.filter(l => l !== L);
      const tr = trios(n, mine, gone, 5 - mine.length, restLanes, mode)[0]; if (tr) { sv += tr.v; good.push({ v: tr.v * 4.4, tone: 'syn', hero: tr.full ? 'trio' : 'trio?', text: tr.text, kind: 'combo' }); }
      score += clamp(sv * 3.6, -8, 20);
      const nd = needs(mine, h, L); score += clamp(nd.v, -8, 14); if (mine.length > 1) nd.out.forEach(o => good.push({ v: o.v * .9, tone: 'need', text: o.text, kind: 'need' }));
      const foesLeft = 5 - foes.length;
      if (foesLeft > 0) {
        const x = exposure(n, foeGone, mode, LANES.filter(l => !foesL[l])), pen = Math.min(x.v, 7) * .85 * foesLeft / 5; score -= pen;
        if (x.v > 4.2 && foesLeft >= 3 && x.list.length) bad.push({ v: pen, tone: 'risk', text: `เลือกก่อนมีโอกาสโดนแก้ ระวัง ${x.list.slice(0, 2).join(' กับ ')}` });
        if (x.v < 1.8 && foesLeft >= 3 && m > 55 && (into[n] || []).length >= 4) good.push({ v: 4, tone: 'safe', text: 'หยิบก่อนได้ ตัวแก้ทางแรง ๆ มีน้อยหรือโดนแบนไปแล้ว' });
        const flex = flexLanes(n, mode).filter(l => !mineL[l]);
        if (flex.length >= 2 && foesLeft >= 2) { score += 2.5; good.push({ v: 2.2, tone: 'flex', text: `ลงได้ทั้ง${LTH[flex[0]]}และ${LTH[flex[1]]} ศัตรูเดายาก` }); }
      }
      score += 7 * Math.min(1, laneFit / .5) - 5;
      if (laneFit < .06) { score -= 45; bad.push({ v: 20, tone: 'bad', text: 'ไม่ใช่เลนถนัดของฮีโร่ตัวนี้' }); }
      else if (laneFit < .15) { score -= 8; bad.push({ v: 2, tone: 'risk', text: 'เลนนี้เล่นได้แต่ไม่ค่อยมีคนใช้' }); }
      if (st.pool && st.pool.includes(n) && side === 'us') { score += 5; }
      if (m >= 70 && metaText(n, mode)) good.push({ v: 3, tone: 'meta', text: metaText(n, mode) });
      const wr = h.proG ? h.proW / h.proG : 1; if (h.proG >= 30 && wr < .46 && h.presence > .15) bad.push({ v: 2.5, tone: 'risk', text: `โปรใช้บ่อยแต่ชนะแค่ ${Math.round(100 * wr)}% ต้องมีทีมช่วยถึงจะคุ้ม` });
      /* written notes first, then numbers, then lines worked out from skill types */
      const rk = r => r.v * (r.kind === 'trait' ? .5 : 1) + (r.kind === 'coach' || r.kind === 'combo' ? 40 : 0);
      good.sort((a, b) => rk(b) - rk(a)); bad.sort((a, b) => b.v - a.v);
      const seen = new Set(), g2 = good.filter(r => { const k = r.tone + (r.hero || r.text); if (seen.has(k)) return false; seen.add(k); return true; });
      const extra = g2.slice(0, 3).filter(r => r.kind === 'need').slice(1); for (const r of extra) { g2.splice(g2.indexOf(r), 1); g2.push(r); }
      if (!g2.length) g2.push({ v: 1, tone: 'meta', text: metaText(n, mode) || 'ไม่มีจุดเด่นกับดราฟต์นี้ เลือกถ้าเล่นถนัด' });
      return { hero: n, lane: L, score: shown(score), raw: score, good: g2, bad };
    }
    function metaText(n, mode) {
      const h = H[n], pres = Math.round(100 * h.presence), wr = h.proG ? Math.round(100 * h.proW / h.proG) : 0;
      if (h.presence > (mode === 'pro' ? .08 : .4)) return h.proG >= 8 && wr >= 50 ? `โปรเลือกหรือแบน ${pres}% ของเกม ชนะ ${wr}%` : `โปรเลือกหรือแบน ${pres}% ของเกม`;
      if (h.rank[0] >= 50) return `แรงก์คอมมานเดอร์ขึ้นไป ชนะ ${h.rank[0].toFixed(1)}% เลือก ${h.rank[1].toFixed(1)}%`;
      return h.rank[1] >= 12 ? `คนเล่นเยอะในแรงก์ เลือก ${h.rank[1].toFixed(1)}%` : '';
    }
    function suggestPicks(side, st, opt = {}) {
      const cx = context(st), mineL = side === 'us' ? cx.usL : cx.themL;
      const free = LANES.filter(l => !mineL[l]);
      if (!free.length) return [];
      const out = [];
      for (const n of names) {
        if (cx.blocked.has(n) || cx.used[side].has(n)) continue;
        if (opt.poolOnly && side === 'us' && st.pool.length && !st.pool.includes(n)) continue;
        if (opt.lane) { if (laneProb(n, st.mode)[opt.lane] < .06 && !(side === 'us' && (st.pool || []).includes(n))) continue; out.push(scorePick(n, side, st, cx, opt.lane)); }
        else { const ls = mainLanes(n, st.mode).filter(l => free.includes(l)); if (!ls.length) continue; out.push(ls.slice(0, 2).map(l => scorePick(n, side, st, cx, l)).sort((a, b) => b.raw - a.raw)[0]); }
      }
      return out.sort((a, b) => b.raw - a.raw);
    }
    function suggestBans(side, st) {
      const cx = context(st), mine = side === 'us' ? cx.us : cx.them, foes = side === 'us' ? cx.them : cx.us;
      const foesL = side === 'us' ? cx.themL : cx.usL, openF = LANES.filter(l => !foesL[l]);
      const foeUsed = cx.used[side === 'us' ? 'them' : 'us'];
      const phase1 = !mine.length && !foes.length;
      const isFirst = st.first ? st.first === side : side === 'us';
      const out = [];
      for (const n of names) {
        if (cx.blocked.has(n) || foeUsed.has(n)) continue;
        const ls = mainLanes(n, st.mode); if (!ls.some(l => openF.includes(l))) continue;
        const h = H[n], good = [], bad = []; let score = st.mode === 'pro' ? 45 + (banMeta(n) - 50) * .85 : 40 + (meta(n, st.mode) - 50) * .72;
        if (st.mode === 'pro') {
          const proBan = .35 * h.proB / D.meta.proGames + .65 * h.pro[5] / D.meta.aicGames;
          score += 16 * (.5 * h.proB / D.meta.proGames + .5 * h.pro[5] / D.meta.aicGames);
          if (phase1 && h.aicPresence >= .85) {
            if (!isFirst) { score += 5; good.push({ v: 9, tone: 'meta', text: 'อีกฝั่งได้เลือกคนแรก ต้องแบนกันเขาหยิบเปิด' }); }
            else if (side === 'us') {  bad.push({ v: 4, tone: 'risk', text: 'เราเลือกคนแรก ปล่อยหลุดไว้หยิบเองหรือบีบให้อีกฝั่งแบนได้' }); }
          }
        } else {
          score += 26 * Math.pow(clamp(h.rank[2], 0, 85) / 80, .72) + 3 * h.proB / D.meta.proGames;
        }
        let cBan = 0;
        for (const a of mine) { const d = net(n, a, null); if (d > .6) { const dv = Math.min(d * 4.5, 11); cBan += dv; const y = edge(n, a, null).why[0]; good.push({ v: dv, tone: 'counter', hero: a, text: `กันไว้ก่อน ชนะทาง ${a}: ${y ? y.text : ''}` }); } }
        score += Math.min(cBan, 18);
        for (const f of foes) { const s = synergy(n, f); if (s.v > .8 && s.why[0] && s.why[0].kind !== 'bad') { score += Math.min(s.v * 4, 12); good.push({ v: s.v * 4, tone: 'syn', hero: f, text: `ตัดคอมโบกับ ${f}: ${s.why[0].text}` }); } }
        const tr = foes.length < 5 && trios(n, foes, new Set([...cx.blocked, ...foeUsed]), 5 - foes.length, openF, st.mode)[0]; if (tr && tr.full) { score += tr.v * 4; good.push({ v: tr.v * 4, tone: 'syn', hero: 'trio', text: `ตัวสุดท้ายของคอมโบ "${tr.combo.name}" ที่เขาถืออยู่แล้ว ${tr.have.join(' กับ ')}` }); }
        if (side === 'us' && st.pool && !mine.length) for (const a of st.pool.slice(0, 8)) { const d = net(n, a, null); if (d > 1) { score += d * 1.2; good.push({ v: d * 1.6, tone: 'counter', hero: a, text: `ชนะทาง ${a} ที่คุณเล่น` }); } }
        const pb = Math.round(100 * (st.mode === 'pro' ? (.35 * h.proB / D.meta.proGames + .65 * h.pro[5] / D.meta.aicGames) : h.proB / D.meta.proGames)), rb = h.rank[2];
        if (st.mode === 'pro' ? (h.proB >= 30 || h.pro[5] >= 15) : rb >= 18) good.push({ v: 4 + (st.mode === 'pro' ? pb / 10 : rb / 12), tone: 'meta', text: st.mode === 'pro' ? `โปรแบน ${pb}% ของเกม (AIC ${h.pro[5]} เกม)` : `แรงก์แบน ${rb.toFixed(0)}% เลือก ${h.rank[1].toFixed(0)}%` });
        if (h.bomb) good.push({ v: 2.4, tone: 'bomb', text: `อัลติพลิกไฟต์: ${h.bomb.what}` });
        if (st.pool && st.pool.includes(n) && side === 'us') { score -= 14; }
        good.sort((a, b) => b.v - a.v); if (!good.length) good.push({ v: 1, tone: 'meta', text: metaText(n, st.mode) || 'แบนได้ถ้าทีมเรารับมือตัวนี้ไม่ถนัด' });
        out.push({ hero: n, lane: ls[0], score: shown(score), raw: score, good, bad });
      }
      return out.sort((a, b) => b.raw - a.raw);
    }

    /* ---------- comparison and plan ---------- */
    function compare(us, them, usL, themL) {
      let c = 0, s = 0, m = 0;
      for (const a of us) for (const b of them) { const la = laneOf(usL, a), lb = laneOf(themL, b); c += clamp(net(a, b, la === lb ? la : null), -3, 3) * (la === lb ? 1.3 : .8); }
      const syn = L => { let v = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) v += clamp(synergy(L[i], L[j]).v, -1.5, 3); return v; };
      const three = L => trioCombos.filter(c => c.heroes.every(h => L.includes(h))).reduce((v, c) => v + c.p, 0);
      s = syn(us) + three(us) - syn(them) - three(them);
      return { counter: c, synergy: s };
    }
    /* a team's style is what it has more of than a normal pro team, so raw scores are compared with all pro line-ups */
    let base = null;
    function style(list) {
      if (!base) {
        const all = D.games.flatMap(g => [rawStyle(g.p1), rawStyle(g.p2)]); base = {};
        for (const k of Object.keys(all[0])) { const v = all.map(x => x[k]), m = v.reduce((a, b) => a + b, 0) / v.length; base[k] = [m, Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1]; }
      }
      const r = rawStyle(list), f = 5 / Math.max(1, list.length);
      const out = Object.entries(r).map(([k, x]) => [k, (x * f - base[k][0]) / base[k][1]]), at = k => out.find(x => x[0] === k), top = () => Math.max(...out.map(x => x[1]));
      const splitter = list.some(n => H[n].st.push >= 3 && (H[n].st.mobility >= 2 || H[n].st.sustain >= 3)), big = areaBombs(list).length;
      if (!splitter || (big >= 2 && at('split')[1] - at('wombo')[1] < .4)) at('split')[1] = Math.min(at('split')[1], at('wombo')[1] - .01, at('pick')[1] - .01);
      if (big >= 2 && list.some(n => H[n].st.engage >= 3) && top() - at('wombo')[1] < .35) at('wombo')[1] = top() + .01;
      return out.sort((a, b) => b[1] - a[1]);
    }
    const areaBombs = list => list.filter(n => H[n].bomb && (H[n].tag.has('aoe_ult') || H[n].tag.has('aoe_cc')));
    function rawStyle(list) {
      const t = team(list), s = t.sum, has = k => (t.tags[k] || []).length;
      const bombs = list.filter(n => H[n].bomb && H[n].tag.has('aoe_ult')).length;
      const hyper = list.filter(n => H[n].st.dps >= 3 && H[n].curve[2] === 3).length;
      return {
        wombo: s.engage * .9 + bombs * 2 + has('aoe_cc') * 1.2 + s.burst * .35,
        dive: s.mobility * .95 + s.burst * .75 + list.filter(n => H[n].st.mobility >= 3 && H[n].st.burst >= 2).length * 1.8,
        protect: s.peel * 1.1 + s.sustain * .8 + hyper * 2.4 + (has('shield_ally') + has('heal_ally')) * 1.1,
        poke: s.poke * 1.5 + has('long_range') * 1.1 + s.clear * .25,
        pick: s.pick * 1.15 + (has('hook') + has('point_cc') + has('suppress') + has('stealth')) * 1.2,
        split: s.push * 1.35 + list.filter(n => H[n].st.push >= 3).length * 1.6
      };
    }
    /* enemy fight-winning ultimates and which of our heroes answer each */
    function bombs(themList, usList) {
      return themList.filter(n => H[n].bomb).map(n => {
        const b = H[n], ans = [], waitOut = n === 'TeeMee';
        for (const u of usList) {
          const h = H[u];
          if (b.tag.has('channel_ult') && (h.tag.has('hard_cc') || h.tag.has('hook') || h.tag.has('silence') || h.tag.has('suppress'))) ans.push([u, 'ขัดจังหวะ']);
          else if (h.tag.has('cleanse_ally')) ans.push([u, 'ล้างสถานะ']);
          else if (h.tag.has('damage_immune') && h.tag.has('shield_ally')) ans.push([u, 'กันดาเมจ']);
          else if (!waitOut && (h.tag.has('silence') || h.tag.has('suppress'))) ans.push([u, 'ล็อกก่อนกด']);
          else if (h.tag.has('heal_ally') || h.tag.has('shield_ally')) ans.push([u, 'ยื้อหลังระเบิด']);
          else if (!waitOut && h.tag.has('displace') && h.st.peel >= 2) ans.push([u, 'ผลักออก']);
          else if (h.tag.has('wall')) ans.push([u, 'กั้นทาง']);
        }
        const size = b.st.cc + b.st.burst + (b.tag.has('aoe_ult') ? 2 : 0) + (b.tag.has('aoe_cc') ? 2 : 0);
        return { hero: n, bomb: b.bomb, ans, waitOut, size, w: size + (usList.length && !ans.length && !waitOut ? .8 : 0) + b.presence * 3 };
      }).sort((a, b) => b.w - a.w);
    }
    function focus(themList, usList) {
      return themList.map(n => {
        const h = H[n], v = h.st.dps * 1.3 + h.st.burst + h.st.sustain * .6 - h.st.tank * 1.2 - h.st.mobility * .4 + usList.reduce((x, u) => x + clamp(net(u, n, null), -1, 2) * .35, 0);
        return [n, v];
      }).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    }
    function threat(themList, usList) {
      return themList.map(n => [n, usList.reduce((x, u) => x + clamp(net(n, u, null), -1, 3), 0) + H[n].st.burst * .5 + H[n].st.pick * .4]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    }
    const combosIn = list => { const s = new Set(list); return D.combos.filter(c => c.heroes.every(h => s.has(h))).sort((a, b) => b.p - a.p); };
    const combosNear = (list, blocked) => { const s = new Set(list); return D.combos.filter(c => c.heroes.some(h => s.has(h)) && !c.heroes.every(h => s.has(h)) && c.heroes.every(h => s.has(h) || !blocked.has(h))).sort((a, b) => b.p - a.p); };
    /* pro games with the most heroes in common */
    function similar(us, them, k = 3) {
      const A = new Set(us), B = new Set(them), out = [];
      for (const g of D.games) for (const flip of [0, 1]) {
        const x = flip ? g.p2 : g.p1, y = flip ? g.p1 : g.p2;
        const a = x.filter(h => A.has(h)), b = y.filter(h => B.has(h)), v = a.length * 1.2 + b.length + (a.length >= 2 ? .6 : 0) + (g.ev.startsWith('AIC') ? .15 : 0);
        if (a.length >= 2 || a.length + b.length >= 3) out.push({ g, flip, same: a, sameThem: b, v, won: (g.win === 1) !== !!flip });
      }
      return out.sort((x, y) => y.v - x.v).slice(0, k);
    }
    function countersOf(n, mode, blocked = new Set()) {
      return names.filter(a => a !== n && !blocked.has(a)).map(a => { const same = mainLanes(a, mode).find(l => mainLanes(n, mode)[0] === l) || null; const e = edge(a, n, same), r = edge(n, a, same); return { hero: a, v: e.v - r.v, raw: e.v, why: e.why, lane: same, m: meta(a, mode) }; })
        .filter(x => x.raw >= .8 && x.v > .4).sort((x, y) => (y.v + y.m / 90) - (x.v + x.m / 90));
    }
    function beatenBy(n, mode) {
      return names.filter(b => b !== n).map(b => { const same = mainLanes(b, mode).find(l => mainLanes(n, mode)[0] === l) || null; const e = edge(n, b, same), r = edge(b, n, same); return { hero: b, v: e.v - r.v, raw: e.v, why: e.why, lane: same, m: meta(b, mode) }; })
        .filter(x => x.raw >= .8 && x.v > .4).sort((x, y) => (y.v + y.m / 90) - (x.v + x.m / 90));
    }
    /* tier borders: per-lane when lane is given, else global (top 14% S, next 26% A, next 30% B) */
    const cutCache = {};
    function cuts(mode, lane) {
      const id = mode + '|' + (lane || '');
      if (cutCache[id]) return cutCache[id];
      const pool = lane ? names.filter(n => mainLanes(n, mode).includes(lane)) : names;
      const v = pool.map(n => meta(n, mode, lane)).sort((a, b) => b - a);
      const q = p => v[Math.min(v.length - 1, Math.floor(p * v.length))] ?? 50;
      const floorS = mode === 'pro' ? 58 : lane ? 52 : 62;
      return cutCache[id] = [Math.max(q(.15), floorS), q(.38), q(.68)];
    }
    const tierCache = {};
    function tier(n, mode, lane) {
      const id = mode + '|' + (lane || '');
      if (!tierCache[id]) {
        const pool = lane ? names.filter(x => mainLanes(x, mode).includes(lane)) : names;
        const [a, b, c] = cuts(mode, lane);
        const top = pool.map(x => meta(x, mode, lane)).filter(v => v >= a).sort((x, y) => y - x);
        const floorSP = mode === 'pro' ? 70 : lane ? 59 : 70;
        const sp = Math.max(top[Math.max(0, Math.min(top.length - 1, Math.round(top.length * .38) - 1))] ?? 999, floorSP);
        const map = {};
        for (const x of pool) { const v = meta(x, mode, lane); map[x] = v >= sp ? 'S+' : v >= a ? 'S' : v >= b ? 'A' : v >= c ? 'B' : 'C'; }
        tierCache[id] = map;
      }
      return tierCache[id][n] || 'C';
    }
    const partners = n => names.filter(b => b !== n).map(b => ({ hero: b, ...synergy(n, b) })).filter(x => x.v >= .9).sort((x, y) => y.v - x.v);
    return { D, H, names, LANES, S, flexLanes, areaBombs, laneProb, mainLanes, assign, meta, metaText, edge, net, synergy, team, NEED, needs, context, laneOf, scorePick, suggestPicks, suggestBans, compare, style, bombs, focus, threat, combosIn, combosNear, similar, countersOf, beatenBy, partners, cuts, tier, clamp, shrink };
  }
  const api = { create, LANES, S };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
