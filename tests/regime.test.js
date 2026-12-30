// The bull/bear dashboard's calculations (assets/js/regime.js) on the site's data, and the hand-kept figures.
'use strict';
process.env.DATA_THROUGH = '2026-12-28'; // findings hold on these data; the newest are checked in tests/today.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { Core, Calc, DATA, ROOT } = require('./helpers/site.js');
const R = require('../assets/js/regime.js');

const REG = (() => { const f = path.join(ROOT, 'data/regime-data.js'); if (!fs.existsSync(f)) return null; const t = fs.readFileSync(f, 'utf8').trim(); return JSON.parse(t.slice('window.__REGIME__='.length).replace(/;\s*$/, '')); })();
const MAN = (() => { const sb = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/manual.js'), 'utf8'), sb); return sb.window.__MANUAL__; })();
const init = () => R.init(REG, MAN, DATA);
init();
const iso = (s) => Core.idxOnOrBefore(Core.parseISO(s));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('regime data: every daily series lines up with the market calendar and the monthly series are plausible', { skip: !REG }, () => {
  for (const k of ['NDX', 'SOX', 'VIX3M', 'HYG', 'RSP', 'QQEW', 'XSD']) {
    const x = R.d[k]; assert.ok(x, k + ' decoded');
    assert.equal(Core.iso(x.s), REG.d[k].d0, k + ' starts on its stated date');
    assert.ok(x.e >= x.s + 1000, k + ' has a long history');
  }
  assert.equal(Core.iso(R.d.NDX.s), '1985-10-01');
  assert.equal(Core.iso(R.d.SOX.s), '1994-05-04');
  for (const [k, lo, hi] of [['UNRATE', 2, 15], ['Y3M', -1, 10], ['Y2', -1, 10], ['EBP', -2, 4], ['GZ', 0, 10], ['CAPE', 3, 60], ['SEMI3', 1, 1000]]) {
    const m = R.m[k]; assert.ok(m, k);
    for (const v of m.v) if (Number.isFinite(v)) assert.ok(v >= lo && v <= hi, `${k} value ${v}`);
  }
  // WSTS: the running year's year-to-date total must not pass for a month
  const s1 = R.m.SEMI1; for (let k = s1.k0 + 1; k <= s1.last; k++) { const a = s1.get(k), b = s1.get(k - 1); if (Number.isFinite(a) && Number.isFinite(b)) assert.ok(a < 2 * b, `single-month sales jump in ${R.mkIso(k)}`); }
});

test('the Nasdaq-100 and semiconductor series follow the index and then the ETFs', { skip: !REG }, () => {
  const A = R.A.NDX, q = Core.S.QQQ;
  const i = iso('1995-06-30'); assert.equal(A.sig[i], R.d.NDX.v[i], 'signals on the index itself');
  // outcome series: price returns before QQQ, QQQ's total return after
  const a = iso('2005-01-03'), b = iso('2015-01-02');
  near(A.out[b] / A.out[a], q.v[b] / q.v[a], 1e-9, 'QQQ total return after 1999');
  const c = iso('1990-01-02'), d = iso('1995-01-03');
  near(A.out[d] / A.out[c], R.d.NDX.v[d] / R.d.NDX.v[c], 1e-9, 'index price return before 1999');
  // the 3× fund: the site's TQQQ* from its start, 3 × the index − 2 × T-bill − c/252 before
  const F = R.A.TQ3, t = Core.S.TQQQX;
  near(F.out[iso('2020-12-31')] / F.out[iso('2012-12-31')], t.v[iso('2020-12-31')] / t.v[iso('2012-12-31')], 1e-9, 'TQQQ* after 1999');
  const j = iso('1995-03-01'), rI = A.out[j] / A.out[j - 1] - 1, r3 = F.out[j] / F.out[j - 1] - 1;
  near(r3, 3 * rI - 2 * Core.rfDaily[j] - Core.tqqqCal.c / 252, 1e-12, 'the simulated day before 1999');
});

test('bear markets: the Nasdaq-100 list matches the research (9 since 1985), the S&P 500 has 11 since 1950', { skip: !REG }, () => {
  const ndx = R.bears('NDX').map(z => Core.iso(z.pk).slice(0, 7));
  assert.deepEqual(ndx, ['1987-10', '1990-07', '1998-07', '2000-03', '2007-10', '2018-08', '2020-02', '2021-11', '2025-02']);
  const rec = R.bears('NDX').filter(z => z.recession).map(z => Core.year[z.pk]);
  assert.deepEqual(rec, [1990, 2000, 2007, 2020]);
  const spx = R.bears('SPX').filter(z => Core.year[z.pk] >= 1950);
  assert.equal(spx.length, 11);
  assert.deepEqual(spx.filter(z => !z.recession).map(z => Core.year[z.pk]), [1961, 1966, 1987, 2022]);
  near(R.bears('NDX').find(z => Core.year[z.pk] === 2000).depth, -0.829, 0.002, '2000–02 depth');
  // the semiconductor index's first close 30% below the high: 15 cycles, as in the research (including 2026)
  const sox30 = R.afterFall('SOX', 0.3);
  assert.equal(sox30.length, 15);
  assert.deepEqual(R.bears('SOX').map(z => z.pk), sox30.map(z => z.pk), 'semiconductor bear markets count from the same 30% line everywhere');
  for (const k of ['SPX', 'NDX', 'SOX']) assert.equal(R.ASSETS[k].bear.D, R.LINES[k].bear, k + ': one bear line');
  assert.equal(Core.iso(sox30[sox30.length - 1].pk), '2026-06-22');
});

test('monthly and weekly series are known only after publication, and not once they stop', () => {
  const k0 = R.isoMk('2020-01');
  const M = { k0, v: [1, 2, 3], get: (k) => [1, 2, 3][k - k0] };
  const K = R.monthlyKnown(M, 7, 75);
  assert.ok(!Number.isFinite(K.v[iso('2020-02-07')]), 'January is not known on February 7');
  assert.equal(K.v[Core.idxOnOrAfter(Core.parseISO('2020-02-10'))], 1, 'January is known after the 8th');
  assert.equal(K.v[iso('2020-04-30')], 3);
  assert.ok(!Number.isFinite(K.v[iso('2020-07-31')]), 'March is not used once it is far out of date');
  const W = { pts: [[Core.parseISO('2020-01-03'), 5], [Core.parseISO('2020-01-10'), 6]] };
  const KW = R.weeklyKnown(W, 5, 24);
  assert.ok(!Number.isFinite(KW.v[iso('2020-01-07')]));
  assert.equal(KW.v[iso('2020-01-08')], 5);
  assert.equal(KW.v[iso('2020-01-16')], 6);
  assert.ok(!Number.isFinite(KW.v[iso('2020-02-20')]));
});

test('the yield curve: spread = 10-year less the month’s average T-bill rate; the New York Fed probit', () => {
  const c = R.curve();
  const k = R.isoMk('2023-06'), y = DATA.lr.y10, j = k - R.isoMk(y.m0);
  let s = 0, n = 0; for (let i = 0; i < Core.N; i++) if (R.mkOf(i) === k) { s += Core.rfAnn[i]; n++; }
  near(c.M.get(k), Math.round((y.v[j] / 100 - s / n * 100) * 100) / 100, 1e-9, 'June 2023');
  assert.ok(c.M.get(k) < 0, 'inverted in mid-2023');
  assert.equal(c.inv18[iso('2024-06-28')], 1);
  near(R.nyfedProb(0), Calc.normCdf(-0.5333), 1e-12, 'probit at zero');
  assert.ok(R.nyfedProb(-1) > 0.5 && R.nyfedProb(2) < 0.1);
});

test('Sahm rule and the unemployment trend on a made-up series', () => {
  const u = []; for (let k = 0; k < 40; k++) u.push(k < 30 ? 4.0 : 4.0 + 0.2 * (k - 29));
  R.init({ m: { UNRATE: { m0: '2000-01', v: u } } }, null, DATA);
  const x = R.unemp();
  near(x.sahm.get(R.isoMk('2002-06')), 0, 1e-9, 'flat');
  // month 33 (2002-10): 3-month average of 4.6, 4.8, … vs the lowest 3-month average of the previous 12 months (4.0)
  const k = R.isoMk('2000-01') + 33, a3 = (u[33] + u[32] + u[31]) / 3;
  near(x.sahm.get(k), a3 - 4.0, 1e-9, 'Sahm reading');
  assert.ok(x.sahm.get(k) >= 0.5);
  init();
});

test('conditional statistics: groups, geometric means and their intervals', () => {
  const st = new Int8Array(Core.N).fill(-1); const a = iso('2000-01-03'), b = iso('2009-12-31');
  for (let i = a; i <= b; i++) st[i] = Core.year[i] < 2005 ? 1 : 0;
  const c = R.cond(st, 'SPX', 252), v = Core.S.SPX.v;
  let n = 0, lg = 0; for (let i = a; i <= b - 252; i++) if (st[i] === 1) { n++; lg += Math.log(v[i + 252] / v[i]); }
  assert.equal(c.on.n, n);
  near(c.on.geo, Math.exp(lg / n) - 1, 1e-12, 'geo mean of the days on');
  assert.ok(c.on.lo <= c.on.geo && c.on.geo <= c.on.hi, 'the interval contains the estimate');
  assert.ok(c.on.k >= 4 && c.on.k <= 6, 'about one block per year');
  assert.ok(c.share > 0.4 && c.share < 0.6);
  assert.deepEqual(R.cond(st, 'SPX', 252), c, 'the same data give the same interval');
});

test('leverage: break-even, the volatility limit and Kelly agree with each other', () => {
  for (const [g, r] of [[0.18, 0.04], [0.25, 0.02], [0.1, 0.0]]) {
    const lim = R.volLimit(g, r, 0.01);
    near(R.adv3(lim, g, r, 0.01), 0, 1e-9, '3× ties 1× at the limit');
    assert.ok(R.adv3(lim * 0.9, g, r, 0.01) > 0 && R.adv3(lim * 1.1, g, r, 0.01) < 0);
    near(R.breakEven(lim, r, 0.01), g, 1e-9, 'break-even at the limit is g');
  }
  const k = R.kelly('NDX', 0, Core.N - 1);
  near(k.L, (k.mu - k.r) / (k.sigma * k.sigma), 1e-12, 'Kelly');
  const calm = R.kelly('NDX', 0, Core.N - 1, (w) => w < 0.2), wild = R.kelly('NDX', 0, Core.N - 1, (w) => w > 0.35);
  assert.ok(calm.L > 2 && wild.L < 1, `calm ${calm.L}, wild ${wild.L}`);
});

test('the dial: gears follow the volatility switch with hysteresis and the caps', () => {
  for (const f of ['TQ3', 'SX3']) {
    const P = R.VOL_RULE[f], x = R.measures(P.idx), g = R.volGear(f), d = R.dial(f), ac = R.alertCount(), mom = R.state('soxMom80');
    let flips = 0;
    for (let i = x.s + 30; i <= x.e; i++) {
      if (g[i] < 0 || g[i - 1] < 0) continue;
      if (g[i] !== g[i - 1]) { flips++; assert.ok(g[i] === 1 ? x.vol[i] > P.hi : x.vol[i] < P.lo, `${f} switched inside the band on ${Core.iso(i)}`); }
      const want = ac[i] >= 3 ? 0 : Math.min(g[i], ac[i] === 2 ? 2 : 3, f === 'SX3' && mom[i] === 1 ? 1 : 3);
      assert.equal(d.g[i], want, `${f} gear on ${Core.iso(i)}`);
    }
    assert.ok(flips > 10, f + ' switches now and then');
  }
});

test('rule backtests: holding 3× is the fund itself; rules are compared year by year', () => {
  const F = R.A.TQ3, a = iso('2012-01-03'), b = iso('2019-12-31');
  const h = R.runRule('TQ3', () => 3, a, b);
  near(h.mult, F.out[b] / F.out[a], 1e-9, 'hold 3×');
  const x = R.ruleVsHold('TQ3', 'vol', a, b);
  assert.ok(Number.isFinite(x.d) && x.lo <= x.d && x.d <= x.hi && x.k >= 7);
  const y = R.ruleVsHold('TQ3', 'hold3', a, b); near(y.d, 0, 1e-12, 'hold against hold');
});

test('F3: the state of the index and the days that matched it', () => {
  const st = R.f3State('TQ3', Core.N - 1); assert.ok(st && st.vb >= 0 && st.vb <= 3 && st.db >= 0 && st.db <= 3);
  const res = R.f3('TQ3', st); assert.ok(res.n >= 120 || res.lvl === 0);
  for (const row of res.rows) { assert.ok(row.n <= res.n); assert.ok(row.s3.n === row.n && row.s1.n === row.n); }
  // a live price: the index level scaled from the ETF price
  const lp = R.f3State('TQ3', Core.N - 1, R.measures('NDX').v[Core.N - 1] * 0.95);
  assert.ok(lp.dd >= st.dd, 'a lower live price is further from the high');
});

test('semiconductor sales: year-on-year change and the base effect', { skip: !REG }, () => {
  const c = R.semi(), L = R.semiLatest();
  assert.ok(L && Number.isFinite(L.yoy));
  near(L.yoy, c.S3.get(L.mk) / c.S3.get(L.mk - 12) - 1, 1e-12, 'y/y');
  const flat = R.semiFlat(12); near(flat[11].yoy, 0, 1e-12, 'flat for a year: no growth');
  assert.ok(flat[0].yoy > flat[11].yoy);
});

test('templates and alerts on today’s data are well formed', () => {
  for (const k of ['SPX', 'NDX', 'SOX']) { const T = R.template(k); assert.ok(['none', 'T0', 'T1', 'T2', 'T3'].includes(T.code), k + ' ' + T.code); }
  const al = R.alertsAt(Core.N - 1); assert.equal(al.list.length, 5); assert.ok(al.lit <= al.known);
});

test('data/manual.js: every hand-kept figure has a name in both languages, a date, a source and a check status', () => {
  assert.ok(MAN && Array.isArray(MAN.items) && MAN.items.length >= 5);
  const ids = new Set();
  for (const x of MAN.items) {
    assert.ok(x.id && !ids.has(x.id), 'unique id ' + x.id); ids.add(x.id);
    assert.ok(['policy', 'credit', 'valuation', 'sentiment', 'semis'].includes(x.group), x.id + ' group');
    assert.ok(x.name && x.name.zh && x.name.en, x.id + ' name');
    assert.ok(x.value != null && (typeof x.value === 'string' || (x.value.zh && x.value.en)), x.id + ' value');
    assert.match(x.date, /^\d{4}-\d{2}(-\d{2})?$/, x.id + ' date');
    assert.ok(x.src && x.src.name, x.id + ' source');
    assert.ok(['source', 'cross', 'single'].includes(x.check), x.id + ' how it was checked');
    if (x.standin) assert.ok(Number.isFinite(x.x) && x.stale <= 21, x.id + ' can stand in for a series');
    if (x.src.url) assert.match(x.src.url, /^https:\/\//, x.id + ' link');
    if (x.stale != null) assert.ok(x.stale > 0, x.id + ' shelf life');
    if (x.note) assert.ok(x.note.zh && x.note.en, x.id + ' note');
  }
});

test('position: the phase follows the usual conventions', () => {
  const Ln = { corr: 0.1, bear: 0.2 };
  assert.equal(R.phaseOf(-0.05, -0.05, 0, true, Ln), 'bull');
  assert.equal(R.phaseOf(-0.05, -0.05, 0, null, Ln), 'bull', 'no 200-day yet counts as above');
  assert.equal(R.phaseOf(-0.05, -0.05, 0, false, Ln), 'weak');
  assert.equal(R.phaseOf(-0.05, -0.15, 0.12, true, Ln), 'bull', 'a correction that has recovered');
  assert.equal(R.phaseOf(-0.12, -0.15, 0.035, false, Ln), 'edge');
  assert.equal(R.phaseOf(-0.12, -0.21, 0.114, false, Ln), 'bear', 'crossed the bear line, not 20% off the low');
  assert.equal(R.phaseOf(-0.10, -0.30, 0.286, true, Ln), 'newbull');
  near(R.impliedFromToday({ dd: -0.1 }, -0.2), 0.8 / 0.9 - 1, 1e-12, 'from today to a final fall of 20%');
});

test('position on past days: the current fall, and earlier falls as deep that had recovered by then', { skip: !REG }, () => {
  const at = (k, d) => R.position(k, iso(d));
  const P = at('NDX', '2022-06-16');
  assert.equal(P.phase, 'bear'); assert.equal(Core.iso(P.pk), '2021-11-19');
  assert.ok(P.mdd <= -0.3 && P.mdd > -0.4, 'about a third down by mid-June 2022');
  assert.ok(P.eps.length >= 2, 'earlier falls as deep');
  for (const z of P.eps) {
    assert.ok(z.conf <= P.i, 'its low confirmed by the day'); assert.ok(z.rec <= P.i, 'a recovery after the day is not used');
    assert.ok(z.final <= -P.depth + 1e-12, 'at least as deep');
    assert.ok(z.at > z.pk && z.at <= z.tr, 'reached the depth between peak and low');
    if (Number.isFinite(z.r12)) assert.ok(z.at + 252 <= P.i, 'no return after the day');
  }
  assert.ok(P.eps.some(z => Core.year[z.pk] === 2000 && z.final < -0.8), 'the dot-com fall is among them');
  assert.equal(P.g.norec.n + P.g.rec.n, P.g.all.n);
  assert.ok(P.g.a01.n + P.g.a2.n <= P.g.all.n);
  assert.equal(at('NDX', '2023-06-30').phase, 'newbull'); assert.equal(Core.iso(at('NDX', '2023-06-30').lo), '2022-12-28');
  assert.equal(at('NDX', '2024-01-31').phase, 'bull');
  const S = at('SPX', '2008-10-10');
  assert.equal(S.phase, 'bear'); assert.equal(Core.iso(S.pk), '2007-10-09');
  assert.ok(S.eps.every(z => Core.year[z.pk] >= 1950), 'the S&P 500 is compared from 1950');
  assert.equal(at('SOX', '2022-10-14').phase, 'bear');
  // a day near the high compares with falls of 5%
  const B = at('NDX', '2024-01-31'); assert.equal(B.depth, R.POS_MIN); assert.ok(B.g.all.n > 20);
});


test('the bull/bear cycle: a bear market below an old high counts on its own; phases on known days', { skip: !REG }, () => {
  const C = R.cycle('NDX'), at = (d) => iso(d), ph = (k, d) => R.PHASES[R.cycle(k).ph[at(d)]];
  // the Nasdaq-100 stayed below its 2000 high until 2015, but 2007–09 was a bear market of its own
  assert.equal(Core.iso(C.PK[at('2008-11-20')]), '2007-10-31');
  assert.equal(ph('NDX', '2008-11-20'), 'bear');
  assert.equal(ph('NDX', '2001-09-21'), 'bear');
  assert.equal(ph('NDX', '2009-12-31'), 'newbull', '20% off the 2008 low, below the 2007 peak');
  assert.equal(ph('NDX', '2017-06-30'), 'bull');
  assert.equal(ph('SPX', '2020-03-23'), 'bear');
  // on every day: 'weak' is within the correction line and below the 200-day, 'bull' within it and not below
  for (const k of ['SPX', 'NDX', 'SOX']) {
    const Ck = R.cycle(k), x = R.measures(k), v = R.A[k].sig, Ln = R.LINES[k];
    for (let i = x.s + 200; i <= x.e; i++) {
      const p = Ck.ph[i], dd = v[i] / v[Ck.PK[i]] - 1, below = v[i] < x.sma[i];
      if (p === 1) assert.ok(dd > -Ln.corr && below, `${k} ${Core.iso(i)} weak`);
      if (p === 0) assert.ok(dd > -Ln.corr && !below && !Ck.RC[i], `${k} ${Core.iso(i)} bull`);
      if (p === 2) assert.ok(dd <= -Ln.corr && dd > -Ln.bear - 1e-12, `${k} ${Core.iso(i)} edge`);
    }
  }
  // R.position and R.cycle agree on every day of the last year
  for (let i = Core.N - 252; i < Core.N; i += 7) { const P = R.position('NDX', i); assert.equal(P.phase, R.PHASES[C.ph[i]]); assert.equal(P.pk, C.PK[i]); }
  // the falls behind a position include 2007–09 once the depth allows
  const P = R.position('NDX', at('2009-06-30'));
  assert.ok(P.eps.some(z => Core.year[z.pk] === 2000), 'the 2000 fall'); assert.ok(!P.eps.some(z => Core.year[z.pk] === 2007), 'not 2007–09 itself (unconfirmed on the day)');
});

test('conversion, phase outcomes and bull markets are consistent', { skip: !REG }, () => {
  for (const k of ['SPX', 'NDX', 'SOX']) {
    const Cv = R.conversion(k), Ln = R.LINES[k];
    for (let q = 1; q < Cv.rows.length; q++) { assert.ok(Cv.rows[q].n <= Cv.rows[q - 1].n, k + ' fewer falls deeper'); assert.equal(Cv.rows[q].bear, Cv.rows[0].bear, k + ' every bear passed every step'); }
    assert.ok(Cv.eps.every(z => z.depth <= -Ln.corr + 1e-12));
    const O = R.phaseOutcomes(k, 126); assert.equal(O.length, 5);
    assert.ok(O[3].bear > 0.98, k + ' a bear day is in a bear market'); assert.ok(O.every(o => !o.n || (o.high >= 0 && o.high <= 1)));
    const B = R.bulls(k); assert.ok(B.done.length >= 5, k + ' bull markets');
    for (const z of B.done) { assert.ok(z.gain > 0 && z.days > 0); assert.ok(z.mdd > -Ln.bear - 1e-9 || k === 'SOX', k + ' no bear inside a bull'); }
  }
  // the S&P 500's bull market from the 2009 low
  const B = R.bulls('SPX'); assert.ok(B.list.some(z => Core.iso(z.s) === '2009-03-09'));
});

test('scorecard, CAPE and the next ten years, the 3× stress test', { skip: !REG }, () => {
  const S = R.scorecard('curveInv18', 'SPX');
  assert.ok(S.share > 0 && S.share < 1); assert.ok(S.hits.length >= 8 && S.hits.length <= 11);
  assert.ok(S.deepOn > S.deepOff, 'deep falls more common after an inverted curve');
  const V = R.cape10(); assert.ok(V.pts.length > 1000); assert.ok(V.b < 0, 'higher CAPE, lower ten-year returns');
  assert.ok(V.lo < V.fitNow && V.fitNow < V.hi);
  assert.equal(V.bins.reduce((s0, bn) => s0 + bn.n, 0), V.pts.length);
  for (const f of ['TQ3', 'SX3']) {
    const T = R.stress(f, 63); const meds = T.rows.filter(z => z.n >= 30).map(z => z.med);
    for (let q = 1; q < meds.length; q++) assert.ok(meds[q] > meds[q - 1], f + ' the fund follows the index');
  }
  // the formulas: back to the high is the index move that undoes the fall
  for (const [fdd, sg] of [[-0.5, 0.42], [-0.2, 0.2], [-0.8, 0.9]]) near(R.lev3(R.backToHigh(fdd, sg, 0.04, 0.01, 1), sg, 0.04, 0.01, 1), 1 / (1 + fdd) - 1, 1e-9, 'back to the high');
  near(R.lev3(0.1, 0, 0, 0, 1), 1.1 ** 3 - 1, 1e-12, 'no volatility, no costs: three times the log move');
});

test('the phase after a bear market: 20% off the low, and it stands until the low gives way', { skip: !REG }, () => {
  // back below 20% the phase does not return to 'bear' by itself: the highest close since the low decides
  assert.equal(R.phaseOf(-0.33, -0.425, 0.21, false, R.LINES.SOX), 'newbull'); assert.equal(R.phaseOf(-0.33, -0.425, 0.19, false, R.LINES.SOX), 'bear');
  for (const k of ['SPX', 'NDX', 'SOX']) {
    const C = R.cycle(k), x = R.measures(k), v = x.v, bull = R.PHASES.indexOf('newbull'), bear = R.PHASES.indexOf('bear'); let back = 0;
    for (let i = x.s + 1; i <= x.e; i++) {
      // the rise is counted from the lowest close since the peak, and a lower low starts it over
      if (C.PK[i] === C.PK[i - 1] && v[i] < v[C.LO[i - 1]]) { assert.equal(C.LO[i], i); assert.equal(C.TOP[i], 0); }
      if (C.ph[i] === bear && C.ph[i - 1] === bull && C.PK[i] === C.PK[i - 1]) { back++; assert.equal(C.LO[i], i, `${k} ${Core.iso(i)}: only a new low ends it`); }
    }
    assert.ok(back > 0, k + ': false starts exist');
    for (let i = x.s + 400; i <= x.e; i += 211) { let pk = -1, hi = 0; for (let j = C.LO[i]; j <= i; j++) if (v[j] > hi) { hi = v[j]; pk = j; } assert.ok(pk >= C.LO[i]); near(C.TOP[i], hi / v[C.LO[i]] - 1, 1e-12, `${k} ${Core.iso(i)} highest since the low`); }
  }
});

test('CAPE for the months its source has not delivered: rebuilt from prices, close to what was published', { skip: !REG }, () => {
  const C = R.m.CAPE, end = R.mkOf(Core.N - 1) - 1; assert.ok(C.last >= end, 'reaches the last finished month');
  if (C.est) { assert.ok(C.est > R.isoMk('2026-06') && C.est <= end); for (let k = C.est; k <= end; k++) { const a = C.get(k), b = C.get(k - 1); assert.ok(a > 5 && a < 80 && Math.abs(a / b - 1) < 0.25, R.mkIso(k) + ' ' + a); } }
  // the same rule, started from June 2025, against the published values of the next six months
  const cp = Core.cpiRaw, c0 = R.isoMk(cp.m0), avg = (k) => { let s = 0, n = 0; for (let i = 0; i < Core.N; i++) if (R.mkOf(i) === k) { s += Core.spxPrice[i]; n++; } return s / n; };
  const k0 = R.isoMk('2025-06'), E = (k) => avg(k) / cp.v[k - c0] / C.get(k), g = Math.pow(E(k0) / E(k0 - 12), 1 / 12);
  for (let k = k0 + 1; k <= R.isoMk('2025-09'); k++) if (Number.isFinite(cp.v[k - c0])) near(avg(k) / cp.v[k - c0] / (E(k0) * Math.pow(g, k - k0)) / C.get(k), 1, 0.02, R.mkIso(k));
});

test('a weekly source that has stopped: the reading kept by hand counts while fresh, and never before its date', { skip: !REG }, () => {
  const day = Core.N - 1, iso0 = (d) => new Date(d * 864e5).toISOString().slice(0, 10), last = Core.days[day];
  const run = (date, stale) => { const reg = JSON.parse(JSON.stringify(REG)); const W = reg.w.NFCI; W.v = W.v.slice(0, 2000); R.init(reg, { updated: '2026-01-01', items: [{ id: 'nfci', group: 'credit', name: { zh: 'a', en: 'a' }, value: '1', x: 0.25, date, stale, src: { name: 'a' }, check: 'cross' }] }, DATA); return R.nfci().K.v[day]; };
  try {
    const f = run(iso0(last - 10), 21); assert.equal(f, 0.25, 'fresh: used');
    assert.ok(!Number.isFinite(run(iso0(last - 60), 21)), 'past its shelf life: not used'); assert.ok(!Number.isFinite(run(iso0(last - 2), 21)), 'not known yet: a week’s reading comes out days later');
  } finally { init(); }
});

test('figures quoted in the texts: worldwide sales and bear markets, real yields, the ten-month rule', { skip: !REG }, () => {
  const F = R.semiFalls(), all = R.episodes('SOX', 0.2, 0.4).filter(b => !b.ongoing); assert.ok(F.neg.n + F.pos.n <= all.length && F.neg.n >= 6 && F.pos.n >= 3);
  // by hand: a fall of 20% or more with a month of falling sales between its peak and its low
  const Y = R.semi().Y; const neg = all.filter(b => { for (let k = R.mkOf(b.pk); k <= R.mkOf(b.tr); k++) if (Y.get(k) < 0) return true; return false; }); assert.equal(F.neg.n, neg.length);
  const d = neg.map(b => b.depth).sort((a, b) => a - b), m = (d.length - 1) / 2; near(F.neg.med, (d[Math.floor(m)] + d[Math.ceil(m)]) / 2, 1e-12, 'median fall'); assert.ok(F.neg.med < F.pos.med - 0.08, 'deeper with falling sales'); assert.ok(F.lag >= 0, 'prices bottom first');
  const Q = R.realCorr(); assert.ok(Q.same < 0 && Q.same > -0.5 && Math.abs(Q.next) < 0.25, `real yields: ${Q.same}, ${Q.next}`);
  assert.ok(R.trendCost('SPX', '2010-01-01') < 0 && R.trendCost('NDX', '2010-01-01') < 0, 'the ten-month rule cost return in the long rise'); assert.ok(R.cape1y() < 0.15, 'CAPE says little about one year');
});

test('the rule with the trend and curve exit: in T-bills exactly when the pair holds', { skip: !REG }, () => {
  assert.ok(R.RULES.includes('volPair'));
  for (const f of ['TQ3', 'SX3']) { const a = R.rulePos(f, 'volPair'), b = R.rulePos(f, 'vol'), key = f === 'TQ3' ? 'NDX' : 'SOX', x = R.measures(key), inv = R.curve().inv18; let out = 0; for (let i = x.s + 260; i <= x.e; i += 7) { const on = inv[i] === 1 && x.v[i] < x.sma[i]; if (on) out++; assert.equal(a(i), on ? 0 : b(i), `${f} ${Core.iso(i)}`); } assert.ok(out > 20, f); }
});

test('lending, profits, sentiment, permits: right on the day, not before they are published', { skip: !REG || !REG.q }, () => {
  const L = R.lending(), P = R.profits(), S = R.sentiment(), B = R.permits(), at = (d) => iso(d), k = (s) => R.isoMk(s);
  // the October 2008 survey (a net 84% tightening) counts 45 days into the quarter, on November 15
  assert.equal(L.Q.get(k('2008-10')), 83.6); assert.equal(L.K.mk[at('2008-11-14')], k('2008-07')); assert.equal(L.K.mk[at('2008-11-17')], k('2008-10')); assert.equal(L.st[at('2008-11-17')], 1);
  // profits of the third quarter: about 60 days after it ends; of the fourth: 90
  const y = (q) => P.P.get(k(q)) / P.P.get(k(q) - 12) - 1; near(P.K.v[at('2009-12-02')], y('2009-07'), 1e-12, 'third quarter'); assert.equal(P.K.mk[at('2009-11-25')], k('2009-04')); assert.equal(P.K.mk[at('2010-03-25')], k('2009-07')); assert.equal(P.K.mk[at('2010-04-05')], k('2009-10'));
  // sentiment: the change over twelve months in points, known the day after the month ends
  near(S.K.v[at('2022-07-05')], S.M.get(k('2022-06')) - S.M.get(k('2021-06')), 0.051, 'June 2022'); assert.equal(S.st[at('2022-07-05')], 1); assert.equal(S.K.mk[at('2022-06-30')], k('2022-05'));
  near(B.K.v[at('2009-02-20')], B.M.get(k('2009-01')) / B.M.get(k('2008-01')) - 1, 1e-12, 'permits'); assert.equal(B.K.mk[at('2009-02-18')], k('2008-12'));
  // the Fed's target range comes with the data; the hand-kept note only stays while it is the range it was written about
  const F = R.man('fedFunds'); assert.equal(F.check, 'auto'); assert.equal(F.value, `${REG.fed.lo.toFixed(2)}–${REG.fed.hi.toFixed(2)}%`); assert.equal(F.date, REG.fed.d);
  try { const reg = JSON.parse(JSON.stringify(REG)); reg.fed = { d: '2099-01-01', lo: 1, hi: 1.25 }; R.init(reg, MAN, DATA); const G = R.man('fedFunds'); assert.equal(G.value, '1.00–1.25%'); assert.equal(G.note, null); } finally { init(); }
});
