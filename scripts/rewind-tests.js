#!/usr/bin/env node
// Runs the unit tests as if the data ended on each of the last N trading days, to catch tests that pass or fail
// depending on where the newest session falls (a holiday week, a stored flat day, the turn of a month). The daily
// update commits new data only when the unit tests pass, so such a test stops the update on the day it trips: it did
// on 2026-11-21 (a week holding Thanksgiving) and on 2026-12-03 (a stored flat day). CI runs this on every push.
//
//   node scripts/rewind-tests.js [--sessions 20] [--jobs 4]
//
// "The data as they were k sessions ago": every daily series cut by k sessions, the monthly S&P 500 dividends through
// the new last month, and the monthly 10-year yield through the last complete month. Tests pinned to data through a
// date further back than N sessions (calibrations, published returns) are not affected.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const codec = require('./data/codec.js');

const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2), opt = (k, d) => { const j = argv.indexOf('--' + k); return j < 0 ? d : +argv[j + 1]; };
const SESSIONS = opt('sessions', 20), JOBS = opt('jobs', Math.max(1, Math.min(8, os.cpus().length)));

const DATA = codec.readDataFile(path.join(ROOT, 'data/market-data.js'));
const days = codec.decodeCalendar(DATA), N = days.length;
const mk = (iso) => +iso.slice(0, 4) * 12 + +iso.slice(5, 7) - 1;

function rewind(data, k) {
  const d = JSON.parse(JSON.stringify(data)), last = codec.isoOf(days[N - 1 - k]);
  d.cal = d.cal.slice(0, -k); d.asOf = last; d.spx.pxd = d.spx.pxd.slice(0, -k); d.rf = d.rf.slice(0, -k); d.vix.v = d.vix.v.slice(0, -k);
  for (const key in d.etf) d.etf[key].r = d.etf[key].r.slice(0, -k);
  for (const key in d.open || {}) d.open[key].r = d.open[key].r.slice(0, -k);
  for (const key in d.meta) d.meta[key] = Object.assign({}, d.meta[key], { last, n: d.meta[key].n - k });
  d.fx.cny.dv = d.fx.cny.dv.slice(0, -k); if (d.fx.cny.last > last) d.fx.cny.last = last;
  if (d.rfThrough && d.rfThrough > last) d.rfThrough = last;
  d.spx.D = d.spx.D.slice(0, mk(last) - mk(d.spx.m0) + 1);
  if (d.lr && d.lr.y10 && d.lr.y10.m0) d.lr.y10.v = d.lr.y10.v.slice(0, Math.max(0, mk(last) - mk(d.lr.y10.m0)));
  if (d.lastPx && d.lastPx.date > last) delete d.lastPx;
  return d;
}
// a copy of what the tests read: the site's code and data, the scripts and the tests themselves
function copyTree(dst) {
  for (const p of ['assets', 'data', 'scripts', 'tests', 'package.json', 'index.html']) fs.cpSync(path.join(ROOT, p), path.join(dst, p), { recursive: true });
}
function runOne(k) {
  return new Promise((resolve) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rewind-' + k + '-'));
    copyTree(dir);
    const d = rewind(DATA, k);
    codec.writeDataFile(path.join(dir, 'data/market-data.js'), d);
    const files = fs.readdirSync(path.join(dir, 'tests')).filter(f => f.endsWith('.test.js')).map(f => path.join('tests', f));
    execFile(process.execPath, ['--test', ...files], { cwd: dir, maxBuffer: 64 << 20, timeout: 600000 }, (err, stdout, stderr) => {
      const out = String(stdout) + String(stderr);
      const fails = [...out.matchAll(/^not ok \d+ - (.*)$/gm)].map(m => m[1]);
      fs.rmSync(dir, { recursive: true, force: true });
      resolve({ k, asOf: d.asOf, fails, ok: !err && !fails.length, out });
    });
  });
}

(async () => {
  const ks = []; for (let k = 1; k <= Math.min(SESSIONS, N - 2); k++) ks.push(k);
  const results = []; let next = 0;
  await Promise.all(Array.from({ length: JOBS }, async () => { while (next < ks.length) { const k = ks[next++]; results.push(await runOne(k)); } }));
  results.sort((a, b) => a.k - b.k);
  let bad = 0;
  for (const r of results) {
    console.log(`${r.ok ? 'ok  ' : 'FAIL'} data through ${r.asOf} (${r.k} session${r.k > 1 ? 's' : ''} back)${r.fails.length ? ': ' + r.fails.join(' | ') : ''}`);
    if (!r.ok) { bad++; if (!r.fails.length) console.log(r.out.slice(-2000)); }
  }
  console.log(bad ? `\n${bad} of ${results.length} dates fail: a test depends on where the newest session falls.` : `\nThe unit tests pass with the data ending on each of the last ${results.length} sessions.`);
  process.exit(bad ? 1 : 0);
})();
