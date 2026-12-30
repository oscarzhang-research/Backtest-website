#!/usr/bin/env node
// Runs the unit tests on markets still to come: the stored data carried on with made-up sessions (a crash with a
// recession, a slow slide, a boom, half a year in which every source but the prices is silent, a year and a half of
// ordinary trading). The daily update commits new data only when the unit tests pass, so a test that states a finding
// ("nine bear markets since 1985") would stop the updates on the very day a new bear market begins. CI runs this on
// every push; its counterpart for the days just past is scripts/rewind-tests.js.
//
//   node scripts/forward-tests.js [--only crash] [--jobs 4] [--keep DIR]    (--keep: leave the copies in DIR, to look at)
//
// The figures are invented with a fixed seed: they test the code, and say nothing about markets.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const codec = require('./data/codec.js');
const Core = require('../assets/js/core.js');

const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2), opt = (k, d) => { const j = argv.indexOf('--' + k); return j < 0 ? d : argv[j + 1]; };
const JOBS = +opt('jobs', Math.max(1, Math.min(8, os.cpus().length))), KEEP = opt('keep', null), ONLY = opt('only', null);

// drift: the S&P 500's average daily change; shock: its change on the first day; macro: 'weak' turns the economy and credit; regime: the other sources go on
const SCENES = [
  { id: 'next', sessions: 1, regime: false, about: 'the next session, the other sources a day behind' },
  { id: 'crash', sessions: 40, drift: -0.009, macro: 'weak', about: 'a crash with a recession' },
  { id: 'monday', sessions: 3, shock: -0.205, about: 'a day like 1987-10-19' },
  { id: 'slide', sessions: 90, drift: -0.0035, about: 'a slow slide into a bear market' },
  { id: 'boom', sessions: 60, drift: 0.004, about: 'a boom' },
  { id: 'silent', sessions: 130, drift: 0.0005, regime: false, about: 'half a year with every source but the prices silent' },
  { id: 'later', sessions: 380, drift: 0.0003, about: 'a year and a half later' },
];
const PREFIX = 'window.__REGIME__=';
const readRegime = () => { const f = path.join(ROOT, 'data/regime-data.js'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8').trim().slice(PREFIX.length).replace(/;\s*$/, '')) : null; };

function carryOn(data, reg, sc) {
  const d = JSON.parse(JSON.stringify(data)), g = reg && JSON.parse(JSON.stringify(reg)), withReg = g && sc.regime !== false, weak = sc.macro === 'weak', drift = sc.drift || 0; delete d.live;
  let s = 7; const u = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5) / 4294967296; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
  const days = codec.decodeCalendar(d); let last = days[days.length - 1]; const add = []; for (let t = last + 1; add.length < sc.sessions; t++) if (Core.isSession(t)) add.push(t);
  let px = codec.cumsum(d.spx.pxd).pop(), vix = d.vix.v[d.vix.v.length - 1]; const lv = {}; if (g) for (const k of ['NDX', 'SOX', 'VIX3M']) lv[k] = codec.cumsum(g.d[k].x).pop();
  const RATIO = ['HYG', 'RSP', 'QQEW', 'XSD'], RATES = [['Y3M', weak ? 4.9 : 4.4], ['Y1', 4.7], ['Y2', 4.8], ['RY10', 2.8]];
  for (const t of add) {
    const sp = sc.shock && t === add[0] ? sc.shock : drift + z() * 0.006, nd = 1.25 * sp + z() * 0.004, so = Math.max(-0.3, 1.9 * sp + z() * 0.012); // the indices' day, with their usual betas
    const r = { SPY: sp, QQQ: nd, SOXX: so, SMH: so * 0.95, VGT: nd * 1.05, SOXL: 3 * so - 2e-4, TQQQ: 3 * nd - 2e-4, TLT: z() * 0.007, IEF: z() * 0.004, GLD: z() * 0.009, HYG: 0.35 * sp, RSP: 0.9 * sp, QQEW: nd * 0.9, XSD: so * 0.9 }; r.SOXLX = r.SOXL; r.TQQQX = r.TQQQ;
    const m0 = codec.monthKey(codec.isoOf(last)), m1 = codec.monthKey(codec.isoOf(t)); d.cal += codec.encodeGap(t - last); last = t;
    if (m1 !== m0) { d.spx.D.push(d.spx.D[d.spx.D.length - 1]); if (d.lr.y10.v.length === m0 - codec.monthKey(d.lr.y10.m0)) d.lr.y10.v.push(weak ? 380 : 505); if (withReg) for (const [k, x] of RATES) if (g.m[k] && codec.monthKey(g.m[k].m0) + g.m[k].v.length === m0) g.m[k].v.push(x); }
    const np = Math.round(px * (1 + sp)); d.spx.pxd.push(np - px); px = np; d.rf.push(0); d.fx.cny.dv.push(0); vix = Math.min(8500, Math.max(1000, Math.round(vix * Math.exp(-6 * sp + z() * 0.03)))); d.vix.v.push(vix);
    for (const k in d.etf) { const q = r[k] == null ? so * 1.1 + z() * 0.01 : r[k], e = Math.round(q * 1e6); d.etf[k].r.push(e); if (d.open && d.open[k]) d.open[k].r.push(Math.round(e * 0.3)); if (d.lastPx && d.lastPx[k]) { d.lastPx[k] = Math.round(d.lastPx[k] * (1 + q) * 100) / 100; d.lastPx[k + '_d'] = codec.isoOf(t); } }
    if (withReg) { for (const [k, q] of [['NDX', nd], ['SOX', so], ['VIX3M', -4 * sp]]) { const x = Math.max(900, Math.round(lv[k] * (1 + q))); g.d[k].x.push(x - lv[k]); lv[k] = x; } for (const k of RATIO) g.d[k].r.push(Math.round(r[k] * 1e6)); }
  }
  const end = codec.isoOf(last); d.asOf = end; d.rfThrough = end; d.fx.cny.last = end; if (d.lastPx) d.lastPx.date = end; for (const k in d.meta) { d.meta[k].last = end; d.meta[k].n += sc.sessions; } d.updated = { at: end + 'T23:00Z', sessions: 1 };
  if (withReg) {
    g.asOf = end; g.curveLast = { d: end, y3m: 4.4, y2: 4.8, y10: 5.0 }; if (g.fed) g.fed.d = end;
    for (const [k, x] of [['NFCI', weak ? 0.6 : -0.4], ['ANFCI', weak ? 0.5 : -0.4], ['ICNSA', weak ? 420000 : 250000]]) if (g.w[k]) while (codec.dayNum(g.w[k].d0) + 7 * g.w[k].v.length + 5 <= last) g.w[k].v.push(x);
    if (weak) { // jobs, credit, sentiment, permits, bank lending and profits all turn
      const mo = (k, f) => { if (g.m[k]) while (codec.monthKey(g.m[k].m0) + g.m[k].v.length < codec.monthKey(end)) g.m[k].v.push(f(g.m[k].v[g.m[k].v.length - 1])); };
      mo('UNRATE', v => Math.round((v + 0.4) * 10) / 10); mo('GZ', v => v + 0.6); mo('EBP', v => v + 0.4); mo('EBPP', () => 0.6); mo('UMCSENT', v => v - 6); mo('PERMIT', v => v * 0.93); if (g.q) { if (g.q.SLOOS) g.q.SLOOS.v.push(45, 45); if (g.q.CP) g.q.CP.v.push(g.q.CP.v[g.q.CP.v.length - 1] * 0.9); }
    }
  }
  return { d, g, end };
}
function runOne(sc, data, reg) {
  return new Promise((resolve) => {
    const dir = KEEP ? path.join(path.resolve(KEEP), sc.id) : fs.mkdtempSync(path.join(os.tmpdir(), 'forward-' + sc.id + '-')); fs.mkdirSync(dir, { recursive: true });
    for (const p of ['assets', 'data', 'scripts', 'tests', 'package.json', 'index.html']) fs.cpSync(path.join(ROOT, p), path.join(dir, p), { recursive: true });
    const { d, g, end } = carryOn(data, reg, sc); codec.writeDataFile(path.join(dir, 'data/market-data.js'), d); if (g) fs.writeFileSync(path.join(dir, 'data/regime-data.js'), PREFIX + JSON.stringify(g) + ';\n');
    const files = fs.readdirSync(path.join(dir, 'tests')).filter(f => f.endsWith('.test.js')).map(f => path.join('tests', f));
    execFile(process.execPath, ['--test', ...files], { cwd: dir, maxBuffer: 64 << 20, timeout: 600000 }, (err, stdout, stderr) => {
      const out = String(stdout) + String(stderr), fails = [...out.matchAll(/^not ok \d+ - (.*)$/gm)].map(m => m[1]);
      if (!KEEP) fs.rmSync(dir, { recursive: true, force: true });
      resolve({ sc, end, fails, ok: !err && !fails.length, out });
    });
  });
}

if (require.main === module) (async () => {
  const data = codec.readDataFile(path.join(ROOT, 'data/market-data.js')), reg = readRegime(), list = SCENES.filter(s => !ONLY || ONLY.split(',').includes(s.id)), results = []; let next = 0;
  await Promise.all(Array.from({ length: JOBS }, async () => { while (next < list.length) { const sc = list[next++]; results.push(await runOne(sc, data, reg)); } }));
  results.sort((a, b) => list.indexOf(a.sc) - list.indexOf(b.sc)); let bad = 0;
  for (const r of results) { console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.sc.id.padEnd(7)} ${r.sc.about}, through ${r.end}${r.fails.length ? ': ' + r.fails.join(' | ') : ''}`); if (!r.ok) { bad++; if (!r.fails.length) console.log(r.out.slice(-2000)); } }
  console.log(bad ? `\n${bad} of ${results.length} futures fail: a test would stop the daily update when markets get there.` : `\nThe unit tests pass in each of the ${results.length} futures.`);
  process.exit(bad ? 1 : 0);
})();
module.exports = { SCENES, carryOn };
