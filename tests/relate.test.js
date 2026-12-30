// How the bull/bear dashboard's variables relate (assets/js/relate.js): each result is recomputed here in the plainest way,
// and what history has already settled is pinned (past bear markets, past episodes), so new data cannot change it.
'use strict';
process.env.DATA_THROUGH = '2026-12-28'; // findings hold on these data; the newest are checked in tests/today.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { Core, DATA, ROOT } = require('./helpers/site.js');
const R = require('../assets/js/regime.js');
require('../assets/js/relate.js');
const X = R.rel;

const REG = (() => { const f = path.join(ROOT, 'data/regime-data.js'); if (!fs.existsSync(f)) return null; const t = fs.readFileSync(f, 'utf8').trim(); return JSON.parse(t.slice('window.__REGIME__='.length).replace(/;\s*$/, '')); })();
R.init(REG, null, DATA);
const KEYS = ['SPX', 'NDX', 'SOX'], opt = { skip: !REG };
const at = (s) => Core.idxOnOrBefore(Core.parseISO(s)), iso = (i) => Core.iso(i), fin = Number.isFinite;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const med = (a) => { const s = a.slice().sort((p, q) => p - q), m = (s.length - 1) / 2; return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2; };
const DAY0 = '2025-12-31'; // what had ended by then is settled

test('AUC is the share of pairs in the right order, ties counting half', () => {
  const xs = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, NaN], ys = [1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1];
  let s = 0, n = 0; for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) if (ys[i] && !ys[j]) { n++; s += xs[i] > xs[j] ? 1 : xs[i] === xs[j] ? 0.5 : 0; }
  near(X.auc(xs, ys), s / n, 1e-12, 'pairs');
  assert.ok(!fin(X.auc([1, 2, 3, 4], [1, 0, 0, 0])), 'too few cases');
});

test('the tests of luck: a real link gives a small p, noise does not, and many tries are adjusted for', () => {
  let z = 5; const rnd = () => { z = (Math.imul(z, 1664525) + 1013904223) >>> 0; return z / 4294967296; };
  const n = 400, y = Array.from({ length: n }, (_, t) => (Math.floor(t / 20) % 5 === 0 ? 1 : 0)), good = y.map(v => v + rnd() * 0.8), noise = y.map(() => rnd());
  assert.ok(X.shiftTest(good, y).p < 0.02, 'shifts: a link'); assert.ok(X.shiftTest(noise, y).p > 0.05, 'shifts: noise');
  const ys = Array.from({ length: 40 }, (_, i) => i % 2), g2 = ys.map(v => v + rnd()), n2 = ys.map(() => rnd());
  assert.ok(X.permTest(g2, ys).p < 0.01); assert.ok(X.permTest(n2, ys).p > 0.05);
  const gs = ys.map((_, i) => Math.floor(i / 4)), T = X.fallTest(g2, ys, gs); assert.ok(T.p < 0.05 && T.lo <= T.auc && T.auc <= T.hi, 'whole falls drawn again');
  assert.equal(X.permTest(n2, ys).p, X.permTest(n2, ys).p, 'the same data give the same answer');
  // Benjamini–Hochberg by hand: p·m/rank, made monotone from the largest down
  const q = X.fdr([0.01, 0.04, 0.03, NaN, 0.5]); near(q[0], 0.04, 1e-12, 'first'); near(q[2], 0.04 * 4 / 3, 1e-12, 'second'); near(q[1], 0.04 * 4 / 3, 1e-12, 'third'); near(q[4], 0.5, 1e-12, 'last'); assert.ok(!fin(q[3]));
});

test('every variable is what was known on the day', opt, () => {
  const i = at('2023-05-31'), k = R.isoMk('2023-05'), cpi = Core.cpiRaw, c0 = R.isoMk(cpi.m0), C = (m) => +cpi.v[m - c0];
  // on May 31 the newest published CPI is April's (out in mid-May), and not yet May's
  near(X.v('infl')[i], C(k - 1) / C(k - 13) - 1, 1e-12, 'CPI inflation'); near(X.v('infl12')[i], C(k - 1) / C(k - 13) - C(k - 13) / C(k - 25), 1e-12, 'against a year ago');
  const M = R.curve().M; let lo = Infinity; for (let j = 1; j <= 18; j++) lo = Math.min(lo, M.get(k - j)); near(X.v('curve18')[i], lo, 1e-12, 'the lowest spread of 18 months'); assert.ok(lo < 0, 'inverted in 2022–23');
  for (let q = at('1990-01-31'); q < Core.N; q += 97) { const a = X.v('curve18')[q], b = R.curve().inv18[q]; if (fin(a) && b >= 0) assert.equal(a < 0 ? 1 : 0, b, iso(q) + ' inverted within 18 months'); }
  const x = R.measures('NDX'); near(X.v('tr', 'NDX')[i], x.v[i] / x.sma[i] - 1, 1e-12, 'against the 200-day average'); near(X.v('mom1', 'NDX')[i], x.v[i] / x.v[i - 21] - 1, 1e-12, 'one month');
  // the stock–bond correlation, straight from its definition
  const p = Core.spxPrice, b = Core.S.TLT.v, a = [], c = []; for (let j = i - 125; j <= i; j++) { a.push(Math.log(p[j] / p[j - 1])); c.push(Math.log(b[j] / b[j - 1])); }
  const ma = a.reduce((s, z) => s + z, 0) / 126, mc = c.reduce((s, z) => s + z, 0) / 126; let u = 0, v = 0, w = 0; for (let j = 0; j < 126; j++) { u += (a[j] - ma) * (c[j] - mc); v += (a[j] - ma) ** 2; w += (c[j] - mc) ** 2; } near(X.v('sbc')[i], u / Math.sqrt(v * w), 1e-6, 'stock–bond correlation');
  for (const id of X.VARS) { const z = X.v(id, 'SPX'); assert.equal(z.length, Core.N, id); assert.ok(z.some(fin), id + ' has values'); }
});

test('rebounds: at most one per fall comes off the final low, and it is the last', opt, () => {
  for (const k of KEYS) for (const r of [0.05, 0.1, 0.2]) {
    const Ln = R.LINES[k], Z = X.rebounds(k, Ln.corr, r), v = R.A[k].sig, by = new Map(); for (const z of Z) { if (!by.has(z.pk)) by.set(z.pk, []); by.get(z.pk).push(z); }
    for (const [pk, zs] of by) {
      assert.ok(zs.filter(z => z.held).length <= 1 && zs.slice(0, -1).every(z => !z.held), `${k} ${iso(pk)}: only the last can hold`);
      for (const z of zs) { assert.ok(v[z.i] >= v[z.run] * (1 + r) - 1e-9 && v[z.i - 1] < v[z.run] * (1 + r), 'the first close that far up'); assert.ok(v[z.run] <= v[pk] * (1 - Ln.corr) + 1e-9); let lo = Infinity; for (let q = pk; q <= z.i; q++) lo = Math.min(lo, v[q]); assert.equal(v[z.run], lo, 'counted from the lowest close so far'); if (!z.held) assert.ok(z.more < 0, 'a false one is followed by a lower low'); }
    }
  }
  // settled history: the S&P 500's 10% rebounds in falls of 10% or more that began by 2025
  const S = X.rebounds('SPX', 0.1, 0.1).filter(z => iso(z.pk) <= DAY0); assert.equal(S.length, 50); assert.equal(S.filter(z => z.held).length, 33);
});

test('the signals of a turn: counted once after each new low or high', opt, () => {
  for (const k of KEYS) {
    const Ln = R.LINES[k], A = X.upSignals(k, Ln.corr), B = X.downSignals(k), id = (L, x) => L.list.find(z => z.id === x);
    const Z = X.rebounds(k, Ln.corr, X.REB[k]); assert.equal(id(A, 'up1').n, Z.length, k + ' the plain rebound is the same count'); assert.equal(id(A, 'up1').ok, Z.filter(z => z.held).length);
    for (const z of A.list) { assert.ok(z.ok <= z.n && z.caught <= A.falls && z.caught === z.ok, `${k} ${z.id}`); if (z.ok) assert.ok(z.gain > 0 && z.wait > 0); }
    assert.ok(id(A, 'up1ma200').ok / id(A, 'up1ma200').n > id(A, 'up1').ok / id(A, 'up1').n, k + ': the 200-day average adds to the rebound');
    for (const z of B.list) { assert.ok(z.ok <= z.n && z.caught <= z.ok, `${k} ${z.id}`); if (z.ok) assert.ok(z.lost < 0); }
    assert.equal(id(B, 'corr').caught, B.bears, k + ': every bear market passes the correction line first');
  }
});

test('trend with an inverted curve: the four groups by hand, and the two long bear markets behind them', opt, () => {
  for (const k of KEYS) {
    const T = X.pair(k, 'curveInv18', 252), x = R.measures(k), inv = R.curve().inv18, o = R.A[k].out, dd = R.ASSETS[k].dd, g = [[0, 0], [0, 0], [0, 0], [0, 0]];
    for (let i = Math.max(X.from(k), x.s + 252); i + 252 <= x.e; i++) { if (Core.month[i + 1] === Core.month[i] || !fin(x.sma[i]) || inv[i] < 0) continue; let lo = Infinity; for (let j = i + 1; j <= i + 252; j++) lo = Math.min(lo, o[j]); const c = (x.v[i] < x.sma[i] ? 0 : 2) + (inv[i] ? 0 : 1); g[c][0]++; if (lo / o[i] - 1 <= -dd) g[c][1]++; }
    T.cells.forEach((c, j) => { assert.equal(c.n, g[j][0], `${k} group ${j}`); assert.equal(c.hit, g[j][1], `${k} group ${j} deep falls`); });
    assert.ok(T.cells[0].deep > 5 * T.cells[1].deep || T.cells[1].deep === 0 || T.cells[0].deep - T.cells[1].deep > 0.4, k + ': far more deep falls with the inversion'); assert.ok(T.p < 0.02, `${k} p ${T.p}`);
  }
  const E = X.pair('NDX', 'curveInv18', 252).eps.map(z => `${iso(z.a).slice(0, 7)} ${iso(z.b).slice(0, 7)} ${z.hit}/${z.n}`);
  assert.ok(E.includes('2000-09 2002-06 22/22') && E.includes('2008-01 2008-10 9/9'), E.join('; '));
  assert.ok(X.pair('NDX', 'curveInv18', 252).miss.some(z => iso(z.a).startsWith('2022')), '2022 is a known miss');
});

test('out of sample: the forecast uses only outcomes already known, and more variables do not help', opt, () => {
  for (const k of KEYS) {
    const O = X.oos(k), g = (id) => O.sets.find(z => z.set.join() === id);
    // the same forecast, written out for one pair of variables
    const tr = X.v('tr', k), cv = X.v('curve18'), fl = X.fwdLow(k, 252), dd = X.deepLine(k), M = X.months(k).filter(i => fin(tr[i]) && fin(cv[i])), y = M.map(i => (fin(fl[i]) ? +(fl[i] <= -dd) : -1)), s = M.map(i => (tr[i] < 0 ? 1 : 0) + (cv[i] < 0 ? 2 : 0)); let e1 = 0, e0 = 0;
    for (let t = M.findIndex(i => Core.year[i] >= X.OOS_FROM[k]); t < M.length; t++) { if (y[t] < 0) continue; const past = []; for (let u = 0; u <= t - 12; u++) if (y[u] >= 0) past.push(u); const b = past.reduce((q, u) => q + y[u], 0) / past.length, same = past.filter(u => s[u] === s[t]), p = (same.reduce((q, u) => q + y[u], 0) + 12 * b) / (same.length + 12); e1 += (p - y[t]) ** 2; e0 += (b - y[t]) ** 2; }
    near(g('trend,curve').skill, 1 - e1 / e0, 1e-9, k + ' skill of trend and curve');
    assert.ok(g('trend,curve').skill > g('trend').skill && g('trend,curve').skill > g('curve').skill, k + ': together better than apart');
    assert.ok(O.sets[O.sets.length - 1].skill < g('trend,curve').skill, k + ': eight variables do worse than two');
  }
});

test('six ways to call it: states on known days, and a sound switching model', opt, () => {
  for (const k of KEYS) {
    const V = X.votes(k), x = R.measures(k); assert.equal(V.list.length, 6); assert.ok(V.bull + V.bear <= 6 && V.bull + V.bear >= 5);
    for (const z of V.list) { assert.ok(z.agree > 0.5 && z.agree <= 1, `${k} ${z.id} agrees with hindsight ${z.agree}`); assert.ok(z.peak.n + z.peak.early <= z.peak.of && z.low.n + z.low.early <= z.low.of); if (z.peak.n) assert.ok(z.peak.wait > 0, 'a call made after the peak, not one that stood already'); if (z.low.n) assert.ok(z.low.wait > 0); }
    const m = X.method(k, 'ma200'); for (let i = Math.max(X.from(k), x.s + 250); i < x.e; i += 131) assert.equal(m[i], x.v[i] >= x.sma[i] ? 1 : 0); assert.equal(m[X.from(k) - 1], -1, 'no call before the record starts');
    // the filter changes its mind only at its thresholds
    const f = X.method(k, 'filter'), [up, dn] = X.FILT[k]; let ext = X.from(k); for (let i = X.from(k) + 1; i <= x.e; i++) { if (f[i] !== f[i - 1]) { assert.ok(f[i] ? x.v[i] >= x.v[ext] * (1 + up) : x.v[i] <= x.v[ext] * (1 - dn), `${k} ${iso(i)}`); ext = i; } else if (f[i] ? x.v[i] > x.v[ext] : x.v[i] < x.v[ext]) ext = i; }
    const { p, th } = X.ms(k); assert.ok(th.sg[1] > 1.5 * th.sg[0], 'the bear state is the volatile one'); assert.ok(th.P[0][0] > 0.9 && th.P[1][1] > 0.8, 'states last'); for (const q of p) if (fin(q)) assert.ok(q >= 0 && q <= 1);
  }
  const s = (id, d) => X.method('SPX', id)[at(d)]; for (const id of X.METHODS) assert.equal(s(id, '2008-11-20'), 0, id + ' in November 2008'); for (const id of X.METHODS) assert.equal(s(id, '2017-10-31'), 1, id + ' in October 2017');
});

test('the switching model recovers the states of a made-up series', () => {
  let z = 9; const u = () => { z = (Math.imul(z, 1664525) + 1013904223) >>> 0; return (z + 0.5) / 4294967296; }, nrm = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
  const n = 3000, r = new Float64Array(n), st = []; let s = 0; for (let t = 0; t < n; t++) { if (u() < (s ? 0.05 : 0.02)) s = 1 - s; st.push(s); r[t] = s ? -0.004 + 0.035 * nrm() : 0.003 + 0.014 * nrm(); }
  const th = X.msFit(r, n, null, 80); near(th.sg[0], 0.014, 0.0015, 'calm'); near(th.sg[1], 0.035, 0.004, 'turbulent'); near(th.P[0][0], 0.98, 0.015, 'calm lasts'); near(th.P[1][1], 0.95, 0.03, 'turbulence lasts'); assert.ok(th.mu[0] > th.mu[1]);
});

test('lead and lag, around the turns, correlations: bounds, symmetry and known relationships', opt, () => {
  for (const k of KEYS) {
    const L = X.leadLag(k), g = (id) => L.find(z => z.id === id); for (const z of L) for (const a of z.a) if (fin(a)) assert.ok(a >= 0 && a <= 1);
    assert.ok(g('labor').best <= -6 && g('labor').peak > 0.6, k + ': jobs follow the market'); assert.ok(g('curve').best >= 3 && g('curve').peak < 0.5, k + ': a flat curve comes first'); assert.ok(g('vol').a[X.LAGS.indexOf(0)] > 0.65, k + ': volatility is high while it lasts');
    const A = X.around(k), row = (id) => A.rows.find(z => z.id === id), mid = X.OFFS.indexOf(0); assert.ok(row('tr').low[mid] < 0.2 && row('vol').low[mid] > 0.8, k + ': lows are far below trend and volatile'); assert.ok(row('tr').peak[mid] > 0.6, k + ': peaks are above trend');
    for (const z of A.rows) for (const q of z.peak.concat(z.low)) if (fin(q)) assert.ok(q >= 0 && q <= 1);
  }
  const C = X.corr(), n = C.n; for (let a = 0; a < n; a++) { near(C.C[a][a], 1, 1e-9, 'with itself'); for (let b = 0; b < a; b++) if (fin(C.C[a][b])) { assert.equal(C.C[a][b], C.C[b][a]); assert.ok(Math.abs(C.C[a][b]) <= 1); } }
  assert.deepEqual(C.groups.flat().sort(), X.VARS.slice().sort(), 'every variable in one group'); assert.ok(C.eff > 3 && C.eff < n / 1.5, `worth ${C.eff} signals`); assert.ok(C.groups.some(g => g.includes('vol') && g.includes('vix')), 'volatility and the VIX say the same');
});

test('which variable helps when: the yield curve before peaks, nothing at the correction line', opt, () => {
  for (const k of ['SPX', 'NDX']) { const W = X.when(k), g = (id) => W.find(z => z.id === id); assert.ok(g('curve18').top.auc < 0.4 && g('curve18').top.p < 0.05, k + ' a flat curve before peaks'); assert.ok(g('tr').bear.auc < 0.25 && g('tr').bear.ok, k + ' below trend in bear markets'); }
  for (const k of KEYS) for (const z of X.when(k)) for (const w of X.MOMENTS) { const T = z[w]; if (T.ok) { assert.ok(T.q < X.Q); assert.ok(!T.hint); } if (fin(T.auc)) assert.ok(T.n1 >= X.MIN_N && T.n0 >= X.MIN_N); }
  // the samples: a month end inside a bear market is not asked about a coming peak; each fall is asked once at its line
  for (const k of KEYS) { const st = X.bearState(k); assert.ok(X.sample(k, 'top').at.every(i => !st[i])); assert.equal(X.sample(k, 'turn').at.length, R.conversion(k).eps.length); }
});

test('moments like today: the groups add up and use only finished falls', opt, () => {
  for (const k of KEYS) {
    const P = R.position(k), H = X.lowHeld(k); if (!H) { assert.ok(P.mdd > -R.LINES[k].corr || P.reb < 0.02); continue; }
    assert.ok(H.deep.n <= H.all.n && H.on.n + H.off.n <= H.deep.n && H.on.held + H.off.held <= H.deep.held); for (const z of [H.all, H.deep, H.on, H.off, H.like]) assert.ok(z.held <= z.n && z.hit <= z.hn && z.hn <= z.n);
    if (H.split) assert.deepEqual(H.like, H.now === 1 ? H.on : H.off); else assert.deepEqual(H.like, H.deep);
  }
});

test('phases of the cycle: past calls use only cycles already over', opt, () => {
  for (const k of KEYS) { const F = X.finger(k); assert.equal(F.med.length, 5); for (const r of F.med) for (const q of r) if (fin(q)) assert.ok(q >= 0 && q <= 1); if (F.near.length) { assert.equal(F.near.length, 5); for (let j = 1; j < 5; j++) assert.ok(F.near[j].d >= F.near[j - 1].d); } assert.ok(F.walk.n < F.months, k + ' the first cycles cannot be judged'); for (const q of [F.walk.five, F.walk.bear, F.walk.bull, F.walk.maBear, F.walk.maBull]) assert.ok(q >= 0 && q <= 1); }
});

test('the indices’ turns and the run-up of semiconductors: settled history', opt, () => {
  const T = X.turns('SOX'), g = (d) => T.rows.find(z => iso(z.pk) === d); assert.equal(iso(g('2000-03-24').pk + g('2000-03-24').p), '2000-03-10', 'semiconductors peaked two weeks before the S&P 500'); assert.equal(iso(g('2007-10-09').tr + g('2007-10-09').l), '2008-11-20', 'and bottomed in November 2008');
  const f = T.rows.filter(z => !z.now); assert.equal(T.peak.before + T.peak.same + T.peak.after, f.length); near(T.peak.med, med(f.map(z => z.p)), 1e-9, 'median');
  const U = X.runup(), z = U.eps[0]; assert.equal(iso(z.a), '1999-12-31'); assert.ok(z.worst < -0.7 && z.more > 0.8, 'the 2000 bubble rose another 80% first'); assert.equal(U.bins.reduce((s, b) => s + b.n, 0), U.pts.filter(([i]) => i + 504 <= Math.min(R.A.SOX.e, R.A.SPX.e)).length, 'every month end is in one range');
  const F = X.soxFirst(); assert.ok(F.nOn > 30 && F.on >= 0 && F.on <= 1);
});

test('does an indicator say anything: the verdicts follow from their own numbers, and luck is held to account', opt, () => {
  for (const k of KEYS) {
    const V = X.verdicts(k), A = R.A[k], fl = X.fwdLow(k, 252), dd = X.deepLine(k), M = X.months(k).filter(i => fin(fl[i]) && i + 252 <= A.e);
    for (const [id, o] of Object.entries(V)) {
      if (o.say === 'na') continue; const st = R.state(id), at = M.filter(i => st[i] >= 0), on = at.filter(i => st[i] === 1); assert.equal(o.n1, on.length, `${k} ${id}`);
      let runs = 0; on.forEach((i, j) => { if (!j || Core.days[i] - Core.days[on[j - 1]] > 365) runs++; }); assert.equal(o.k, runs, `${k} ${id} stretches`);
      if (o.say === 'few') { assert.ok(o.k < X.MIN_K || !fin(o.p)); continue; }
      // risk: the sign's state in months before a deep fall against the other months; buy: returns with it on against off
      const deep = (i) => fl[i] <= -dd, ret = (i) => A.out[i + 252] / A.out[i] - 1, [P, Q, f] = o.kind === 'risk' ? [at.filter(deep), at.filter(i => !deep(i)), (i) => st[i]] : [on, at.filter(i => st[i] === 0), ret];
      let s = 0; for (const a of P) for (const b of Q) { const p = f(a), q = f(b); s += p > q ? 1 : p === q ? 0.5 : 0; } near(o.auc, s / (P.length * Q.length), 1e-9, `${k} ${id} against every pair`);
      assert.equal(o.say, o.p >= 0.1 ? 'no' : o.auc < 0.5 ? 'rev' : o.q < X.Q ? 'yes' : 'hint'); assert.ok(o.q >= o.p - 1e-12);
    }
  }
  // settled: over seven decades the curve and the trend stand up on the S&P 500; CAPE above 30 has too few stretches to tell
  const S = X.verdicts('SPX'); assert.equal(S.curveInv18.say, 'yes'); assert.equal(S.spxBelow200.say, 'yes'); assert.equal(S.cape30.say, 'few');
  const D = X.capeDepth(); assert.ok(D.n >= 20 && Math.abs(D.r) < 0.45, `CAPE at the peak against the depth: ${D.r}`);
});

test('without the regime data nothing breaks: what needs them is empty', () => {
  const fresh = (f) => { const p = require.resolve(f); delete require.cache[p]; return p; };
  const p1 = fresh('../assets/js/regime.js'), p2 = fresh('../assets/js/relate.js');
  try {
    const Q = require('../assets/js/regime.js'); require('../assets/js/relate.js'); Q.init(null, null, DATA); const Z = Q.rel; assert.equal(Z.oos('SPX'), null, 'no forecasts without the curve and unemployment');
    assert.doesNotThrow(() => { Z.runup(); Z.when('SPX'); Z.votes('SPX'); Z.verdicts('SPX'); Z.leadLag('SPX'); Z.around('SPX'); Z.corr(); Z.finger('SPX'); Z.turns('SOX'); Z.lowHeld('SPX'); Z.pair('SPX', 'curveInv18', 252); Z.upSignals('SPX', 0.1); Z.downSignals('SPX'); Z.capeDepth(); });
  } finally { delete require.cache[p1]; delete require.cache[p2]; }
});

test('what makes a method change its call: the level worked out the evening before decides every past change', opt, () => {
  const e = Core.N - 1; for (const k of KEYS) assert.equal(R.measures(k).e, e);
  for (const k of KEYS) {
    const v = R.measures(k).v, a = X.from(k) + 260;
    for (const id of X.METHODS.filter(m => m !== 'ms')) {
      const o = X.method(k, id); let turns = 0;
      for (let i = a; i < e; i++) {
        if (o[i] < 0 || o[i + 1] < 0 || (o[i] === o[i + 1] && i % 7)) continue; // every change, and one day in seven without
        const z = X.flip(k, id, i), x = v[i + 1], turn = z.to ? x >= z.level : id === 'rule' || id === 'filter' ? x <= z.level : x < z.level;
        assert.equal(turn, o[i + 1] !== o[i], `${k} ${id} ${Core.iso(i)}: ${x} against ${z.level}`); if (turn) turns++;
      }
      assert.ok(turns > 20, `${k} ${id}: ${turns} changes`);
    }
    // today: the call each method makes now, and the closest ones
    const V = X.votes(k); for (const z of V.list) { assert.equal(z.flip.now, z.now); assert.equal(z.flip.to, 1 - z.now); if (z.id !== 'ms') assert.ok((z.flip.level > 0 || z.id === 'cross') && Math.abs(z.flip.level / v[e] - 1 - z.flip.dist) < 1e-9, `${k} ${z.id} ${z.flip.level}`); /* averages far apart: no close above zero would make them cross in a day */ else assert.ok(z.now ? z.flip.drop < 0 || Number.isNaN(z.flip.drop) : z.flip.weeks !== 0); }
    assert.deepEqual(V.near.map(z => z.id), V.list.filter(z => z.flip.near).map(z => z.id));
  }
  // the index stays where it is: the averages roll on, checked against a plain simulation
  for (const k of KEYS) { const v = Array.from(R.measures(k).v.slice(0, e + 1)), p = v[e], w = v.concat(new Array(X.FLAT).fill(p)), avg = (i, n) => w.slice(i - n + 1, i + 1).reduce((s, q) => s + q, 0) / n;
    const first = (f) => { const now = f(e); for (let j = 1; j <= X.FLAT; j++) if (f(e + j) !== now) return j; return -1; };
    assert.equal(X.flip(k, 'ma200').flat, first(i => w[i] >= avg(i, 200) - 1e-9)); assert.equal(X.flip(k, 'cross').flat, first(i => avg(i, 50) >= avg(i, 200) - 1e-9)); assert.equal(X.flip(k, 'mom').flat, first(i => w[i] >= w[i - 252])); }
});

test('three lights: each group by hand, the rise with the count, and the years that had no part in the choice', opt, () => {
  for (const k of KEYS) {
    const L = X.lights(k), S = X.LIGHTS.map(id => R.state(id)), x = R.measures(k), o = R.A[k].out, dd = R.ASSETS[k].dd, g = [0, 1].map(() => [0, 1, 2, 3].map(() => [0, 0]));
    for (let i = Math.max(X.from(k), x.s + 252); i + 252 <= x.e; i++) { if (Core.month[i + 1] === Core.month[i] || !fin(x.sma[i]) || S.some(s => s[i] < 0)) continue; let lo = Infinity; for (let j = i + 1; j <= i + 252; j++) lo = Math.min(lo, o[j]); const z = g[x.v[i] < x.sma[i] ? 0 : 1][S[0][i] + S[1][i] + S[2][i]]; z[0]++; if (lo / o[i] - 1 <= -dd) z[1]++; }
    [L.below, L.above].forEach((rows, a) => rows.forEach((r, c) => { assert.equal(r.n, g[a][c][0], `${k} ${a} ${c}`); assert.equal(r.hit, g[a][c][1], `${k} ${a} ${c} deep falls`); }));
    // below the 200-day average the odds of a deep fall rise with the lights: rare with none, usual with three
    assert.ok(L.below[0].share < 0.2 && L.below[2].share > 0.3 && L.below[3].share > 0.8, k + ' ' + L.below.map(r => r.share.toFixed(2))); assert.ok(L.p < 0.03, `${k} p ${L.p}`);
    assert.equal(L.now, L.on.some(s => s < 0) ? -1 : L.on.reduce((a, b) => a + b, 0)); for (const b of L.bears) assert.ok(b.at.every(c => c >= 0 && c <= 3));
    const O = X.lightsOos(k); assert.ok(O.lights > 0 && O.curve > 0, k + ' both beat the average forecast');
  }
  // the S&P 500 in 1954–89, before the survey of banks: settled
  assert.deepEqual(X.lights('SPX').early, { from: 1956, rows: [{ n: 44, hit: 0 }, { n: 33, hit: 6 }, { n: 21, hit: 9 }] });
  // 2022: sentiment was the light the yield curve was not
  const m22 = X.months('SPX').filter(i => Core.year[i] === 2022), se = R.state('sentDrop'), cu = R.state('curveInv18'); assert.equal(m22.filter(i => se[i] === 1).length, 12); assert.ok(m22.filter(i => cu[i] === 1).length <= 2);
});
