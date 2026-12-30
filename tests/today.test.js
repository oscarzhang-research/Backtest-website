// The bull/bear dashboard on the newest data. Only what must hold in any market is asserted here: the series line up, every
// calculation runs, counts match a count by hand, shares are shares. What the record says (which signs worked, how
// many bear markets there were) is held against one day's data in regime.test.js and relate.test.js: the daily update
// commits new data only when the tests pass, so a finding that a new bear market changes must not stop it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { Core, DATA, ROOT } = require('./helpers/site.js');
const R = require('../assets/js/regime.js');
require('../assets/js/relate.js');
const X = R.rel;

const REG = (() => { const f = path.join(ROOT, 'data/regime-data.js'); if (!fs.existsSync(f)) return null; const t = fs.readFileSync(f, 'utf8').trim(); return JSON.parse(t.slice('window.__REGIME__='.length).replace(/;\s*$/, '')); })();
const MAN = (() => { const sb = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/manual.js'), 'utf8'), sb); return sb.window.__MANUAL__; })();
R.init(REG, MAN, DATA);
const KEYS = ['SPX', 'NDX', 'SOX'], opt = { skip: !REG }, fin = Number.isFinite, e = Core.N - 1;
const share = (x, msg) => assert.ok(!fin(x) || (x >= 0 && x <= 1), `${msg}: ${x}`);

test('the series line up with the calendar, and their values are possible', opt, () => {
  for (const k of ['NDX', 'SOX', 'VIX3M', 'HYG', 'RSP', 'QQEW', 'XSD']) {
    const x = R.d[k]; assert.ok(x, k + ' decoded'); assert.equal(Core.iso(x.s), REG.d[k].d0, k + ' starts on its stated date'); assert.ok(x.e <= e && x.e >= x.s + 1000, k + ' ends inside the calendar');
  }
  for (const k of KEYS) { const x = R.measures(k); assert.equal(x.e, e, k + ' reaches the newest session'); for (let i = Math.max(x.s, e - 300); i <= e; i++) assert.ok(x.v[i] > 0, `${k} ${Core.iso(i)}`); }
  for (const [k, lo, hi] of [['UNRATE', 2, 20], ['Y3M', -1, 15], ['Y2', -1, 15], ['EBP', -2, 6], ['GZ', 0, 15], ['CAPE', 3, 80], ['SEMI3', 1, 2000]]) { const m = R.m[k]; assert.ok(m, k); for (const v of m.v) if (fin(v)) assert.ok(v >= lo && v <= hi, `${k} value ${v}`); }
  // WSTS: the running year's year-to-date total must not pass for a month
  const s1 = R.m.SEMI1; for (let k = s1.k0 + 1; k <= s1.last; k++) { const a = s1.get(k), b = s1.get(k - 1); if (fin(a) && fin(b)) assert.ok(a < 2 * b, `single-month sales jump in ${R.mkIso(k)}`); }
  const C = R.m.CAPE, end = R.mkOf(e) - 1; assert.ok(C.last >= end, 'CAPE reaches the last finished month'); if (C.est) for (let k = C.est; k <= end; k++) assert.ok(C.get(k) > 3 && Math.abs(C.get(k) / C.get(k - 1) - 1) < 0.4, `CAPE of ${R.mkIso(k)}`);
});

test('where each index stands: phase, template, alerts, the six calls and what would change them', () => {
  for (const k of KEYS) {
    if (!R.A[k]) continue; const P = R.position(k), T = R.template(k), V = X.votes(k), v = R.A[k].sig;
    assert.ok(['bull', 'weak', 'edge', 'bear', 'newbull'].includes(P.phase)); assert.ok(['none', 'T0', 'T1', 'T2', 'T3'].includes(T.code)); assert.ok(P.mdd <= P.dd && P.dd <= 0 && P.reb >= 0, k);
    assert.equal(V.list.length, 6); assert.ok(V.bull + V.bear <= 6 && V.bull + V.bear >= 4, `${k}: ${V.bull} + ${V.bear}`);
    for (const z of V.list) { share(z.agree, `${k} ${z.id}`); if (z.now < 0) continue; const f = z.flip; assert.equal(f.now, z.now); if (z.id === 'ms') continue; assert.ok(fin(f.level), `${k} ${z.id}`); near(f.level / v[e] - 1, f.dist); assert.equal(f.due, z.now ? f.level > v[e] : f.level <= v[e]); }
  }
  const al = R.alertsAt(e); assert.equal(al.list.length, 5); assert.ok(al.lit <= al.known && al.known <= 5);
  for (const f of ['TQ3', 'SX3']) { const d = R.dial(f); if (d) assert.ok([-1, 0, 1, 2, 3].includes(d.g[e]), `${f} gear ${d.g[e]}`); }
});
function near(a, b) { assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`); }

test('how the variables relate: every table is computed, and the groups match a count by hand', opt, () => {
  for (const k of KEYS) {
    const x = R.measures(k), o = R.A[k].out, dd = R.ASSETS[k].dd, S = X.LIGHTS.map(id => R.state(id)), inv = R.curve().inv18, L = X.lights(k), T = X.pair(k, 'curveInv18', 252);
    const g = [0, 1].map(() => [0, 1, 2, 3].map(() => [0, 0])), p = [[0, 0], [0, 0], [0, 0], [0, 0]];
    for (let i = Math.max(X.from(k), x.s + 252); i + 252 <= x.e; i++) {
      if (Core.month[i + 1] === Core.month[i] || !fin(x.sma[i])) continue; let lo = Infinity; for (let j = i + 1; j <= i + 252; j++) lo = Math.min(lo, o[j]); const hit = lo / o[i] - 1 <= -dd ? 1 : 0, a = x.v[i] < x.sma[i] ? 0 : 1;
      if (S.every(s => s[i] >= 0)) { const z = g[a][S[0][i] + S[1][i] + S[2][i]]; z[0]++; z[1] += hit; } if (inv[i] >= 0) { const z = p[2 * a + (inv[i] ? 0 : 1)]; z[0]++; z[1] += hit; }
    }
    [L.below, L.above].forEach((rows, a) => rows.forEach((r, c) => assert.deepEqual([r.n, r.hit], g[a][c], `${k} lights ${a} ${c}`))); T.cells.forEach((c, j) => assert.deepEqual([c.n, c.hit], p[j], `${k} trend and curve ${j}`));
    assert.equal(L.now, L.on.some(s => s < 0) ? -1 : L.on.reduce((a, b) => a + b, 0)); share(L.p, k + ' p of the lights'); share(T.p, k + ' p of the pair');
    for (const z of X.when(k)) for (const w of X.MOMENTS) { share(z[w].auc, `${k} ${z.id} ${w}`); share(z[w].p, `${k} ${z.id} ${w} p`); }
    for (const [id, z] of Object.entries(X.verdicts(k))) { assert.ok(['yes', 'hint', 'no', 'rev', 'few', 'na'].includes(z.say), id); share(z.p, `${k} ${id}`); }
    const O = X.oos(k); assert.ok(O && O.sets.length > 3 && O.sets.every(z => !fin(z.skill) || z.skill < 1)); assert.ok(X.lightsOos(k));
    const H = X.lowHeld(k); if (H) for (const z of [H.all, H.deep, H.on, H.off, H.like]) assert.ok(z.held <= z.n && z.hit <= z.hn && z.hn <= z.n, k + ' moments like today');
    for (const z of X.leadLag(k)) for (const a of z.a) share(a, `${k} ${z.id} lead and lag`); assert.ok(X.around(k).rows.length > 20); assert.equal(X.finger(k).med.length, 5);
    for (const z of X.upSignals(k, R.LINES[k].corr).list.concat(X.downSignals(k).list)) assert.ok(z.ok <= z.n, `${k} ${z.id}`);
    assert.ok(R.conversion(k).rows.length > 3 && R.bulls(k).done.length > 3); assert.equal(R.phaseOutcomes(k, 126).length, 5);
  }
  const C = X.corr(); assert.deepEqual(C.groups.flat().sort(), X.VARS.slice().sort()); assert.ok(C.eff > 1 && C.eff <= C.n);
  assert.ok(X.turns('SOX').rows.length > 5 && X.runup().bins.length > 2 && X.soxFirst() && X.capeDepth().n > 10);
});

test('indicators, valuation, the semiconductor cycle and leverage run on the newest data', opt, () => {
  for (const k of KEYS) { const S = R.scorecard('curveInv18', k); if (S) share(S.share, k + ' share of days on'); const c = R.cond(R.state('curveInv18'), k, 252); assert.ok(!c.on.n || (c.on.lo <= c.on.geo && c.on.geo <= c.on.hi), k); }
  const V = R.cape10(); assert.ok(V && V.pts.length > 1000 && V.now > 0); share(V.pctl, 'CAPE percentile');
  const L = R.semiLatest(); if (L) assert.ok(fin(L.yoy)); assert.ok(R.semiFalls().neg.n > 0); // null once the newest month is too old to use
  for (const f of ['TQ3', 'SX3']) { assert.ok(R.stress(f, 63).rows.length > 3); const st = R.f3State(f, e); if (st) assert.ok(R.f3(f, st).rows.length > 0); for (const r of R.RULES) { const p = R.rulePos(f, r); assert.ok([0, 1, 2, 3].includes(p(e)) || p(e) < 0 || p(e) == null || !fin(p(e)), `${f} ${r}: ${p(e)}`); } }
});
