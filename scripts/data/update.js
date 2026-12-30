// Append new trading sessions to data/market-data.js from freshly downloaded data.
//
// applyUpdate() is pure: `src` holds the downloads (see sources.js for the format), so it can be tested offline.
// Rules:
//  * Daily market series (calendar, S&P 500, ETFs and stocks, VIX) are append-only. The last VERIFY_DAYS stored
//    sessions are first recomputed from the download and must match what is stored, which proves that source and
//    method still agree with the existing data. Only the newest REVISE_DAYS stored sessions may be corrected, and
//    only by a clear amount (a dividend the source posted late, say).
//  * A fund or stock with no bar for a new session gets a flat day there, and the next session catches up. Once the
//    source has the bar, the flat day is filled in (re-split with the session that caught up, whose level must not
//    change). A new session most funds and stocks have no bar for yet (the source can post the index first) is left,
//    with any later one, for the next run.
//  * A dividend the source posts late is added wherever it falls in the verification window; one the source no longer
//    lists is kept (when the next session agrees, which shows the close itself is unchanged), with a warning.
//  * Every fund and stock is checked before the update stops, so one series cannot hide another's problem.
//  * Opening prices (OPEN_KEYS, from OPEN_FROM) are derived data that never stop the update: each session's move from the
//    previous close to its open is appended, a stored one the download disagrees with is replaced, and a series without
//    them is filled in once from a download of its whole history, if that agrees with the stored returns.
//  * Values that were provisional are rebuilt from their last confirmed point: the T-bill rate and USD/CNY after
//    their last published observation, and the S&P 500 dividend of a month that was still running.
//  * Monthly series (CPI, 10-year yield) gain the months published since.
//  * Anything suspicious throws, so nothing is written.
//  * opts.live also adds the session that is still trading in New York (after 09:30) with its latest prices. That
//    session is provisional (data.live says so): rates are carried forward, and the result is only ever deployed,
//    never committed. The committed data are rebuilt from closed sessions each evening.
'use strict';
const path = require('path');
const { encodeGap, decodeCalendar, dayNum, isoOf, monthKey, monthIso, cumsum, diffs } = require('./codec.js');

const VERIFY_DAYS = 20;     // stored sessions recomputed and compared with the download
const REVISE_DAYS = 5;      // the newest of those, which may be corrected
const TOL_OK = 3e-4;        // |difference in a daily return| that still counts as a match
const TOL_FAIL = 3e-3;      // any larger difference in the verification window stops the update
const MAX_SOFT = 2;         // differences between TOL_OK and TOL_FAIL tolerated per series
const REVISE_MAX = 0.03;    // the largest correction allowed in the revision window
const DIV_MAX = 0.03;       // the largest single distribution (a share of the price) taken for a dividend
const PRICE_ONLY = new Set();                     // series built from closes only, distributions excluded (none since SOXL
                                                  // and TQQQ were rebuilt as total return by scripts/rebuild-leveraged.js)
const MIRRORS = { SOXLX: 'SOXL', TQQQX: 'TQQQ' }; // simulated before the fund's launch, the real fund afterwards
const LEVERAGED = new Set(['SOXL', 'TQQQ', 'SOXLX', 'TQQQX']);
const OPEN_KEYS = ['SOXL', 'TQQQ', 'SOXX', 'QQQ']; // series with opening prices (judging and buying at the next open, S6)
const OPEN_FROM = '2010-02-01';                    // from the leveraged funds' launch
const RF_EXACT_UNTIL = '2025-12-19';            // last FRED DTB3 value in the original build (then the Fed funds target midpoint)
const SPY_FEE = 0.000945;                       // SPY's expense ratio, added back to its yield to estimate the index yield

const OPEN_MIN = 9 * 60 + 30, CLOSE_MIN = 16 * 60, FINAL_MIN = 18 * 60; // New York clock, minutes after midnight
// The New York date (day number) and time of day (minutes) at `now`.
function nyClock(now) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const get = (t) => parts.find(p => p.type === t).value;
  return { day: dayNum(get('year') + '-' + get('month') + '-' + get('day')), min: +get('hour') * 60 + +get('minute') };
}
const hhmm = (min) => String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
// The last New York date whose session has certainly closed (it is 18:00 or later in New York).
function lastClosedDay(now) { const c = nyClock(now); return c.min >= FINAL_MIN ? c.day : c.day - 1; }
// The last New York date whose session has started (09:30 in New York): what a live update may show.
function lastOpenedDay(now) { const c = nyClock(now); return c.min >= OPEN_MIN ? c.day : c.day - 1; }
function barsOf(item, name) {
  if (!item || !Array.isArray(item.bars) || !item.bars.length) throw new Error(name + ': no data downloaded');
  const m = new Map();
  for (const b of item.bars) { if (!(b.close > 0) || !Number.isFinite(b.close)) continue; m.set(dayNum(b.date), { close: b.close, div: +b.div || 0, open: b.open > 0 ? b.open : NaN }); }
  return m;
}
const round2 = (x) => Math.round(x * 100) / 100;
const fmtPct = (x) => (x * 100).toFixed(2) + '%';

// SPY's dividends of a year up to day t: its last four, which it pays in March, June, September and December. A window of
// 365 days would hold five on the day the ex-date comes a day earlier than the year before (2026-12-18 after 2025-12-19)
// and three on the days before one that comes later. spy: Map of day number → { div }.
function yearOfDividends(spy, t) {
  const ex = [...spy.keys()].filter(d => d <= t && spy.get(d).div > 0).sort((a, b) => a - b).slice(-4);
  if (ex.length < 4 || ex[0] <= t - 380) throw new Error('SPY: the download is too short for a year of dividends');
  return ex.reduce((s, d) => s + spy.get(d).div, 0);
}

function applyUpdate(data0, src, opts = {}) {
  if (data0.live) throw new Error(`the stored data end with a provisional session (${data0.live.day}); start from the committed file`);
  const data = JSON.parse(JSON.stringify(data0));
  const now = opts.now || new Date();
  const rep = { from: data0.asOf, to: data0.asOf, added: [], series: [], revisions: [], warnings: [], checks: [], live: null };
  const warn = (m) => rep.warnings.push(m);
  const check = (m) => rep.checks.push(m);

  // ---------- 1. calendar: new S&P 500 sessions ----------
  const days0 = decodeCalendar(data); const N0 = days0.length; const last0 = days0[N0 - 1];
  if (isoOf(last0) !== data.asOf) throw new Error(`calendar ends ${isoOf(last0)} but asOf is ${data.asOf}`);
  const gspc = barsOf(src.gspc, '^GSPC');
  const first = Math.min(...gspc.keys());
  // the download must agree with the stored calendar where they overlap
  const stored = days0.filter(d => d >= first), seen = [...gspc.keys()].filter(d => d <= last0).sort((a, b) => a - b);
  if (stored.join() !== seen.join()) {
    const extra = seen.filter(d => !stored.includes(d)).map(isoOf), lack = stored.filter(d => !seen.includes(d)).map(isoOf);
    throw new Error(`^GSPC sessions disagree with the stored calendar (extra: ${extra.join(', ') || 'none'}; missing: ${lack.join(', ') || 'none'})`);
  }
  const cutoff = opts.live ? lastOpenedDay(now) : lastClosedDay(now);
  const newDays = [...gspc.keys()].filter(d => d > last0 && d <= cutoff).sort((a, b) => a - b);
  for (const d of newDays) { const wd = new Date(d * 864e5).getUTCDay(); if (wd === 0 || wd === 6) throw new Error('^GSPC has a weekend session on ' + isoOf(d)); }
  // a session most funds and stocks have no bar for yet is only partly published: leave it, and any later one, for the
  // next run rather than store flat days for nearly every series
  {
    const ser = Object.keys(data.etf).filter(k => !MIRRORS[k]);
    const has = ser.map(k => { const it = src.etf && src.etf[k]; return new Set((it && Array.isArray(it.bars) ? it.bars : []).filter(x => x.close > 0).map(x => dayNum(x.date))); });
    const posted = (d) => has.filter(h => h.has(d)).length;
    const cut = newDays.findIndex(d => posted(d) * 2 < ser.length);
    if (cut >= 0) {
      warn(`${isoOf(newDays[cut])}: only ${posted(newDays[cut])} of ${ser.length} funds and stocks have a bar for it so far; ${newDays.length - cut > 1 ? `it and the ${newDays.length - cut - 1} session(s) after it are` : 'it is'} left for the next run`);
      newDays.splice(cut);
    }
  }
  let prev = last0; for (const d of newDays) { data.cal += encodeGap(d - prev); prev = d; }
  const days = days0.concat(newDays); const N = days.length;
  const idx = new Map(days.map((d, i) => [d, i]));
  rep.added = newDays.map(isoOf); rep.to = isoOf(days[N - 1]);
  const lastSessionOf = (pred) => { for (let i = N - 1; i >= 0; i--) if (pred(days[i])) return i; return -1; };

  // ---------- 2. S&P 500 price index (cents, delta-encoded) ----------
  const pxC = cumsum(data.spx.pxd);
  {
    let n = 0, maxD = 0, rev = 0;
    for (let i = Math.max(0, N0 - VERIFY_DAYS); i < N0; i++) {
      const b = gspc.get(days[i]); if (!b) continue;
      const c = Math.round(b.close * 100), d = Math.abs(c - pxC[i]);
      if (d > 1 && i >= N0 - REVISE_DAYS && d <= REVISE_MAX * pxC[i]) { // a close revised after it was stored
        rep.revisions.push(`S&P 500 ${isoOf(days[i])}: ${pxC[i] / 100} → ${c / 100}`); pxC[i] = c; rev++; continue;
      }
      n++; maxD = Math.max(maxD, d);
      if (d > 1) throw new Error(`^GSPC close on ${isoOf(days[i])} is ${b.close}, stored ${pxC[i] / 100}`);
    }
    if (rev) data.spx.pxd = diffs(pxC);
    for (const d of newDays) { const c = Math.round(gspc.get(d).close * 100); data.spx.pxd.push(c - pxC[pxC.length - 1]); pxC.push(c); }
    rep.series.push({ k: 'S&P 500', last: pxC[N - 1] / 100, ret: pxC[N - 1] / pxC[N0 - 1] - 1, n, maxD: maxD / 100, unit: 'points', revised: rev });
  }

  // ---------- 3. ETFs and stocks: daily returns in millionths ----------
  const revisedAt = {}; // key -> Map(calendar index -> new value) for the mirrors
  const updateEtf = (k) => {
    const o = data.etf[k];
    const end = o.s + o.r.length; // calendar index of the last stored session
    if (end !== N0 - 1) { warn(`${k}: the stored series ends on ${isoOf(days0[end])}, not ${data.asOf}; left unchanged`); return; }
    const b = barsOf(src.etf && src.etf[k], k);
    const priceOnly = PRICE_ONLY.has(k);
    const from = Math.max(o.s + 1, N0 - VERIFY_DAYS);
    // the close just before the window: the latest bar on or before that session
    let prevClose = null; for (const [d, x] of b) if (d <= days[from - 1] && (prevClose === null || d > prevClose.d)) prevClose = { d, close: x.close };
    if (!prevClose) throw new Error(`${k}: the download starts after ${isoOf(days[from - 1])}`);
    let pc = prevClose.close, gap = false, n = 0, maxD = 0, soft = 0, missNew = 0; const rev = new Map(); const appended = [], dropped = [];
    const lim = LEVERAGED.has(k) ? 0.95 : 0.5; // the largest plausible daily return
    // Stored flat days from session i on (the source had no bar yet) that the download now has: their returns, plus the
    // session after them when it is stored (it caught up, spanning the gap) and its level agrees. null otherwise.
    const fillGap = (i, r) => {
      const out = [[i, r]]; let q = i + 1, c = b.get(days[i]).close;
      for (; q < N0; q++) {
        const bq = b.get(days[q]); if (!bq) return null;
        out.push([q, (bq.close + (priceOnly ? 0 : bq.div)) / c - 1]); c = bq.close;
        if (o.r[q - o.s - 1] !== 0) break; // the session that caught up
      }
      if (!out.every(([, x]) => Math.abs(x) <= lim)) return null;
      if (q < N0 && Math.abs(out.reduce((a, [, x]) => a * (1 + x), 1) / (1 + o.r[q - o.s - 1] / 1e6) - 1) > TOL_OK) return null;
      return out;
    };
    // the next stored session's return agrees with the download, so the close of session i is the one stored
    const nextAgrees = (i) => { const b0 = b.get(days[i]), b1 = i + 1 < N0 && b.get(days[i + 1]); return !!b1 && Math.abs((b1.close + (priceOnly ? 0 : b1.div)) / b0.close - 1 - o.r[i - o.s] / 1e6) <= TOL_OK; };
    for (let i = from; i < N; i++) {
      const bar = b.get(days[i]);
      if (!bar) { // carry the close; the next return spans both days
        if (i >= N0) { missNew++; appended.push(0); warn(`${k}: no data for ${isoOf(days[i])} (return set to 0, the next day catches up)`); }
        else warn(`${k}: no data for ${isoOf(days[i])} in the verification window`);
        gap = true; continue;
      }
      const p0 = pc, r = (bar.close + (priceOnly ? 0 : bar.div)) / p0 - 1; pc = bar.close;
      if (i >= N0) { appended.push(r); gap = false; continue; }
      const j = i - o.s - 1; const old = o.r[j] / 1e6; const d = Math.abs(r - old);
      if (gap) { gap = false; continue; } // a return spanning a missing bar cannot be compared
      const fill = o.r[j] === 0 && d > TOL_OK ? fillGap(i, r) : null;
      if (fill) { // the later sessions of the gap now match what is stored, so the loop counts them as verified
        for (const [q, x] of fill) { const jq = q - o.s - 1; rep.revisions.push(`${k} ${isoOf(days[q])}: ${fmtPct(o.r[jq] / 1e6)} → ${fmtPct(x)} (filled in: no data when stored)`); o.r[jq] = Math.round(x * 1e6); rev.set(q, o.r[jq]); }
        continue;
      }
      if (!priceOnly && d > TOL_OK) {
        // a dividend the stored return lacks and the download now has, which accounts for the whole difference
        if (bar.div > 0 && bar.div / p0 <= DIV_MAX && Math.abs(old - (bar.close / p0 - 1)) <= TOL_OK) {
          o.r[j] = Math.round(r * 1e6); rev.set(i, o.r[j]);
          rep.revisions.push(`${k} ${isoOf(days[i])}: ${fmtPct(old)} → ${fmtPct(r)} (dividend ${bar.div} posted late)`); continue;
        }
        // a dividend the stored return has and the source no longer lists: kept. A stored return of exactly 0 is a flat
        // day (no bar when stored), never a dividend: one the next session did not catch up stops the update below
        if (!bar.div && old !== 0 && old - r > TOL_OK && old - r <= DIV_MAX && nextAgrees(i)) { dropped.push(`${isoOf(days[i])} (${fmtPct(old - r)})`); n++; continue; }
      }
      if (i < N0 - REVISE_DAYS) {
        n++; maxD = Math.max(maxD, d);
        if (d > TOL_FAIL) throw new Error(`${k}: return on ${isoOf(days[i])} is ${fmtPct(r)} in the download but ${fmtPct(old)} stored`);
        if (d > TOL_OK) soft++;
      } else if (d > TOL_OK) {
        if (d > REVISE_MAX) throw new Error(`${k}: return on ${isoOf(days[i])} would change from ${fmtPct(old)} to ${fmtPct(r)}`);
        o.r[j] = Math.round(r * 1e6); rev.set(i, o.r[j]);
        rep.revisions.push(`${k} ${isoOf(days[i])}: ${fmtPct(old)} → ${fmtPct(r)}${bar.div ? ` (dividend ${bar.div})` : ''}`);
      } else { n++; maxD = Math.max(maxD, d); }
    }
    if (dropped.length) warn(`${k}: the download has no dividend on ${dropped.join(', ')}, where the stored return has one; the stored returns are kept, and new dividends may be missing from the source too`);
    if (soft > MAX_SOFT) throw new Error(`${k}: ${soft} returns in the verification window differ by more than ${TOL_OK}`);
    if (missNew > 2) throw new Error(`${k}: no data for ${missNew} of the ${newDays.length} new sessions`);
    appended.forEach((r, q) => { if (!(Math.abs(r) <= lim)) throw new Error(`${k}: implausible return ${fmtPct(r)} on ${isoOf(newDays[q])}`); o.r.push(Math.round(r * 1e6)); });
    revisedAt[k] = rev;
    const lastBar = b.get(days[N - 1]);
    if (newDays.length && data.lastPx && k in data.lastPx) {
      if (lastBar) data.lastPx[k] = round2(lastBar.close); else warn(`${k}: no close on ${isoOf(days[N - 1])} for the share calculator`);
    }
    let lv = 1; appended.forEach(r => { lv *= 1 + r; });
    rep.series.push({ k, last: lastBar ? lastBar.close : NaN, ret: lv - 1, n, maxD, soft, revised: rev.size });
  };
  const errs = [];
  for (const k of Object.keys(data.etf)) { if (MIRRORS[k]) continue; try { updateEtf(k); } catch (e) { errs.push(e.message); } }
  if (errs.length) throw new Error(errs.join('; '));
  for (const [k, from] of Object.entries(MIRRORS)) {
    const o = data.etf[k], s = data.etf[from]; if (!o || !s) continue;
    const o0 = data0.etf[k], s0 = data0.etf[from];
    if (o.s + o.r.length !== N0 - 1) { warn(`${k}: the stored series ends early; left unchanged`); continue; }
    for (let i = Math.max(N0 - VERIFY_DAYS, s0.s + 1); i < N0; i++) if (o0.r[i - o0.s - 1] !== s0.r[i - s0.s - 1]) throw new Error(`${k} and ${from} differ on ${isoOf(days[i])} before the update`);
    for (let i = Math.max(N0 - REVISE_DAYS, s.s + 1); i < s.s + 1 + s.r.length; i++) o.r[i - o.s - 1] = s.r[i - s.s - 1];
    for (const i of (revisedAt[from] || new Map()).keys()) o.r[i - o.s - 1] = s.r[i - s.s - 1]; // a gap filled in further back
  }
  for (const k in data.meta || {}) { const o = data.etf[k]; if (o) data.meta[k] = Object.assign({}, data.meta[k], { last: isoOf(days[o.s + o.r.length]), n: o.r.length + 1 }); }

  // ---------- 3b. Opening prices: each session's (open + dividend) / previous close − 1, in millionths ----------
  if (data.open || !opts.live) {
    const oo = data.open || {}, f0 = days.findIndex(d => d >= dayNum(OPEN_FROM));
    for (const k of OPEN_KEYS) {
      const E = data.etf[k]; if (!E || f0 < 0) continue;
      const lim = LEVERAGED.has(k) ? 0.95 : 0.5, s0 = Math.max(E.s + 1, f0);
      const ovn = (bm, i) => { const b1 = bm.get(days[i]), b0 = bm.get(days[i - 1]); if (!b1 || !b0 || !(b1.open > 0)) return null; const x = (b1.open + b1.div) / b0.close - 1; return Math.abs(x) <= lim ? Math.round(x * 1e6) : null; };
      let o = oo[k];
      if (!o) { // added once from the whole history, where it agrees with the stored returns (not in a live update)
        const it = !opts.live && src.openHist && src.openHist[k];
        if (!it || !Array.isArray(it.bars) || !it.bars.length) { if (!opts.live) warn(`${k}: no opening prices yet (its whole history was not downloaded); next time`); continue; }
        const h = barsOf(it, k), r = []; let cnt = 0, bad = 0;
        for (let i = s0; i < N0; i++) {
          const b1 = h.get(days[i]), b0 = h.get(days[i - 1]); let x = null;
          if (b1 && b0) { cnt++; if (Math.abs((b1.close + b1.div) / b0.close - 1 - E.r[i - E.s - 1] / 1e6) > 0.005) bad++; else x = ovn(h, i); }
          r.push(x);
        }
        if (cnt < 0.9 * (N0 - s0) || bad > 0.01 * cnt) { warn(`${k}: its whole-history download covers ${cnt} of ${N0 - s0} sessions and disagrees with the stored returns on ${bad}; no opening prices added`); continue; }
        o = oo[k] = { s: s0, r };
        check(`${k}: opening prices added from ${isoOf(days[s0])} (${r.filter(x => x != null).length} of ${r.length} sessions${bad ? `; ${bad} left out where the download disagrees with the stored return` : ''})`);
      }
      while (o.s + o.r.length < N0) o.r.push(null); o.r.length = N0 - o.s;
      // the verification window again, then the new sessions, from the regular download
      const bm = barsOf(src.etf && src.etf[k], k); let fixed = 0;
      for (let i = Math.max(o.s, N0 - VERIFY_DAYS); i < N; i++) {
        const x = ovn(bm, i), j = i - o.s;
        if (i >= N0) o.r.push(x); else if (x != null && (o.r[j] == null || Math.abs(x - o.r[j]) > TOL_OK * 1e6)) { o.r[j] = x; fixed++; }
      }
      if (fixed) check(`${k}: ${fixed} opening price(s) of the last ${VERIFY_DAYS} sessions replaced by the download's`);
    }
    if (Object.keys(oo).length) data.open = oo;
  }
  if (newDays.length && data.lastPx) {
    const t = isoOf(days[N - 1]); data.lastPx.date = t;
    for (const key of Object.keys(data.lastPx)) if (/_d$/.test(key)) data.lastPx[key] = t;
  }

  // ---------- 4. VIX (close × 100) ----------
  {
    const vx = barsOf(src.vix, '^VIX'); const v = data.vix.v;
    if (data.vix.s + v.length - 1 !== N0 - 1) throw new Error('VIX: the stored series does not end on ' + data.asOf);
    let n = 0, soft = 0, maxD = 0;
    for (let i = Math.max(data.vix.s, N0 - VERIFY_DAYS); i < N0; i++) {
      const b = vx.get(days[i]); if (!b) continue;
      const d = Math.abs(Math.round(b.close * 100) - v[i - data.vix.s]); n++; maxD = Math.max(maxD, d);
      if (d > 100) throw new Error(`VIX on ${isoOf(days[i])} is ${b.close} in the download but ${v[i - data.vix.s] / 100} stored`);
      if (d > 2) soft++;
    }
    if (soft > MAX_SOFT) throw new Error(`VIX: ${soft} closes in the verification window differ`);
    for (const d of newDays) { const b = vx.get(d); if (b) v.push(Math.round(b.close * 100)); else { v.push(v[v.length - 1]); warn('VIX: no close on ' + isoOf(d) + ', previous value kept'); } }
    rep.series.push({ k: 'VIX', last: v[v.length - 1] / 100, ret: NaN, n, maxD: maxD / 100, unit: 'points' });
  }

  // ---------- 5. T-bill rate (3-month bill, discount basis; basis points, delta-encoded) ----------
  {
    const rfB = cumsum(data.rf); for (let q = 0; q < newDays.length; q++) rfB.push(rfB[rfB.length - 1]);
    const thru0 = data.rfThrough || RF_EXACT_UNTIL, t0 = dayNum(thru0); const tb = src.tbill;
    if (tb && tb.size) {
      const obs = [...tb].filter(([, x]) => x != null).map(([d, x]) => [dayNum(d), Math.round(x * 100)]).sort((a, b) => a[0] - b[0]);
      let n = 0, bad = 0;
      for (const [d, x] of obs) { if (d > t0 || d < t0 - 60) continue; const i = idx.get(d); if (i == null) continue; n++; if (Math.abs(x - rfB[i]) > 2) bad++; }
      if (n && bad > 3) throw new Error(`the downloaded T-bill rates differ from the stored ones by more than 2 bp on ${bad} of ${n} days up to ${thru0}`);
      let p = 0, cur = null, lastObs = null, changedOld = 0;
      for (let i = 0; i < N; i++) {
        while (p < obs.length && obs[p][0] <= days[i]) { cur = obs[p][1]; lastObs = obs[p][0]; p++; }
        if (days[i] <= t0) continue;
        const x = cur != null ? cur : rfB[i - 1];
        if (i < N0 && x !== rfB[i]) changedOld++;
        rfB[i] = x;
      }
      if (lastObs != null && lastObs > t0) data.rfThrough = isoOf(Math.min(lastObs, days[N - 1]));
      else if (!data.rfThrough) data.rfThrough = thru0;
      check(`T-bill rate (${src.tbillName || 'download'}) known through ${data.rfThrough}${n ? `; within 2 bp of the stored rate on ${n - bad} of ${n} earlier days` : ''}${changedOld ? `; ${changedOld} provisional stored days replaced` : ''}; latest ${(rfB[N - 1] / 100).toFixed(2)}%`);
    } else { if (!opts.live) warn('T-bill rates unavailable: the rate is carried forward and will be revised next time'); if (!data.rfThrough) data.rfThrough = thru0; }
    for (const x of rfB) if (!(x > -100 && x < 2500)) throw new Error('T-bill rate out of range: ' + x + ' bp');
    data.rf = diffs(rfB);
  }

  // ---------- 6. USD/CNY (×1e4 per session, delta-encoded) ----------
  if (data.fx && data.fx.cny) {
    const f = data.fx.cny; const vals = [f.v0].concat(cumsum(f.dv, f.v0));
    if (f.s + vals.length - 1 !== N0 - 1) throw new Error('USD/CNY: the stored series does not end on ' + data.asOf);
    for (let q = 0; q < newDays.length; q++) vals.push(vals[vals.length - 1]);
    if (src.cny && src.cny.size) {
      const lastF = dayNum(f.last);
      const obs = [...src.cny].filter(([, x]) => x != null).map(([d, x]) => [dayNum(d), Math.round(x * 1e4)]).sort((a, b) => a[0] - b[0]);
      let n = 0, bad = 0;
      const tol = src.cnyTol || 0; // relative tolerance when the source fixes the rate at another time of day
      for (const [d, x] of obs) { if (d > lastF || d < lastF - 60) continue; const i = idx.get(d); if (i == null || i < f.s) continue; n++; if (Math.abs(x - vals[i - f.s]) > tol * vals[i - f.s]) bad++; }
      if (n && bad > 2) throw new Error(`the downloaded USD/CNY rates disagree with the stored ones on ${bad} of ${n} days`);
      let p = 0, cur = null, lastObs = null;
      for (let i = f.s; i < N; i++) {
        while (p < obs.length && obs[p][0] <= days[i]) { cur = obs[p][1]; lastObs = obs[p][0]; p++; }
        if (days[i] > lastF && cur != null) vals[i - f.s] = cur; else if (days[i] > lastF) vals[i - f.s] = vals[i - f.s - 1];
      }
      if (lastObs != null && lastObs > lastF) f.last = isoOf(Math.min(lastObs, days[N - 1]));
      check(`USD/CNY known through ${f.last}${n ? `; matched the stored rate on ${n - bad} of ${n} earlier days` : ''}; latest ${(vals[vals.length - 1] / 1e4).toFixed(4)}`);
    } else if (!opts.live) warn('USD/CNY unavailable: carried forward and will be revised next time');
    f.dv = diffs(vals.slice(1), vals[0]);
  }

  // ---------- 7. S&P 500 dividends: SPY's trailing 12-month dividends (+ its fee) scaled to index points ----------
  if (newDays.length) {
    const spy = barsOf(src.etf && src.etf.SPY, 'SPY'); const spyDays = [...spy.keys()].sort((a, b) => a - b);
    const ttm = (t) => yearOfDividends(spy, t);
    const closeOn = (t) => { let c = null; for (const d of spyDays) if (d <= t) c = spy.get(d).close; return c; };
    const Dm = (i) => { const t = days[i]; return Math.round((ttm(t) / closeOn(t) + SPY_FEE) * pxC[i]); }; // pxC is in cents: ×100 already
    const m0 = monthKey(data.spx.m0); const mLast0 = monthKey(data.asOf), mNew0 = monthKey(isoOf(newDays[0]));
    const start = mNew0 === mLast0 ? mLast0 : mNew0; // the old last month was still running: recompute it
    // how well the rule reproduces the stored values of the 12 finished months before
    const cmp = [];
    for (let m = mLast0 - 12; m < mLast0; m++) { const i = lastSessionOf(d => monthKey(isoOf(d)) === m); if (i < 0 || days[i] - 365 < spyDays[0]) continue; const j = m - m0; if (j < 0 || j >= data0.spx.D.length) continue; cmp.push(Dm(i) / data0.spx.D[j] - 1); }
    if (cmp.length) { const mx = Math.max(...cmp.map(Math.abs)); check(`S&P 500 dividend rule vs the stored values of the previous ${cmp.length} months: mean ${fmtPct(cmp.reduce((a, x) => a + x, 0) / cmp.length)}, max ${fmtPct(mx)}`); if (mx > 0.1) throw new Error('the S&P 500 dividend rule no longer matches the stored values (max difference ' + fmtPct(mx) + ')'); }
    for (let m = start; m <= monthKey(isoOf(days[N - 1])); m++) {
      const i = lastSessionOf(d => monthKey(isoOf(d)) === m); if (i < 0) continue;
      const j = m - m0, v = Dm(i);
      if (j < data.spx.D.length) data.spx.D[j] = v; else if (j === data.spx.D.length) data.spx.D.push(v); else throw new Error('S&P 500 dividends: gap before ' + monthIso(m));
    }
  }

  // ---------- 8. CPI-U (not seasonally adjusted, monthly) ----------
  if (src.cpi && src.cpi.size) {
    const c = data.cpi; const m0 = monthKey(c.m0); const filled = new Set(c.filled || []);
    const lastM = m0 + c.v.length - 1;
    for (let m = lastM - 5; m <= lastM; m++) { const x = src.cpi.get(monthIso(m)); if (x == null || filled.has(monthIso(m))) continue; if (Math.abs(x - c.v[m - m0]) > 0.0015) throw new Error(`CPI ${monthIso(m)} is ${x} in the download but ${c.v[m - m0]} stored`); }
    for (const fm of [...filled]) { const x = src.cpi.get(fm); if (x != null) { c.v[monthKey(fm) - m0] = x; filled.delete(fm); check(`CPI ${fm} is now published (${x}); the interpolated value was replaced`); } }
    const later = [...src.cpi].filter(([m, x]) => x != null && monthKey(m) > lastM).map(([m]) => monthKey(m));
    const upTo = later.length ? Math.max(...later) : lastM;
    for (let m = lastM + 1; m <= upTo; m++) {
      const x = src.cpi.get(monthIso(m));
      if (x != null) { c.v.push(x); continue; }
      // a month that was never published: interpolate geometrically between its neighbours
      let k = m + 1; while (src.cpi.get(monthIso(k)) == null) k++;
      const a = c.v[c.v.length - 1], z = src.cpi.get(monthIso(k)), w = 1 / (k - m + 1);
      c.v.push(Math.round(a * Math.pow(z / a, w) * 1000) / 1000); filled.add(monthIso(m)); warn(`CPI ${monthIso(m)} was not published; interpolated`);
    }
    for (let q = Math.max(1, lastM - m0 - 1); q < c.v.length; q++) if (!(Math.abs(c.v[q] / c.v[q - 1] - 1) < 0.05)) throw new Error('CPI: implausible change in ' + monthIso(m0 + q));
    c.filled = [...filled].sort();
    check(`CPI-U through ${monthIso(m0 + c.v.length - 1)}`);
  } else if (!opts.live) warn('CPI unavailable this time');

  // ---------- 9. 10-year Treasury yield (monthly average, ×100) ----------
  if (data.lr && data.lr.y10 && src.gs10 && src.gs10.size) {
    const y = data.lr.y10; const m0 = monthKey(y.m0); const lastM = m0 + y.v.length - 1;
    for (let m = lastM - 5; m <= lastM; m++) { const x = src.gs10.get(monthIso(m)); if (x != null && Math.abs(Math.round(x * 100) - y.v[m - m0]) > 1) throw new Error(`10-year yield ${monthIso(m)} is ${x} in the download but ${y.v[m - m0] / 100} stored`); }
    for (let m = lastM + 1; src.gs10.get(monthIso(m)) != null; m++) y.v.push(Math.round(src.gs10.get(monthIso(m)) * 100));
    check(`10-year Treasury yield through ${monthIso(m0 + y.v.length - 1)}`);
  } else if (data.lr && data.lr.y10 && !opts.live) warn('10-year yield unavailable this time');

  // ---------- 10. Nasdaq-100 year-end levels ----------
  if (src.ndx && src.ndx.bars && data.ndxA) {
    const nd = barsOf(src.ndx, '^NDX');
    for (let yr = +data0.asOf.slice(0, 4) - 1; yr < +isoOf(days[N - 1]).slice(0, 4); yr++) {
      if (data.ndxA[yr] != null) continue;
      const i = lastSessionOf(d => +isoOf(d).slice(0, 4) === yr); const b = i >= 0 && nd.get(days[i]);
      if (b) { data.ndxA[yr] = round2(b.close); check(`Nasdaq-100 year-end ${yr}: ${data.ndxA[yr]}`); } else warn(`Nasdaq-100: no close for the last session of ${yr}`);
    }
  }

  // ---------- 11. done ----------
  data.asOf = isoOf(days[N - 1]);
  if (opts.live && newDays.length && days[N - 1] > lastClosedDay(now)) {
    // the newest session is still trading (or closed less than two hours ago): label its prices with their time
    const clk = nyClock(now); const t = src.gspc.time ? nyClock(new Date(src.gspc.time * 1000)) : null;
    const et = t && t.day === days[N - 1] ? Math.min(t.min, clk.min) : clk.min;
    data.live = { day: data.asOf, et: hhmm(et), closed: clk.min >= CLOSE_MIN };
    rep.live = data.live;
  }
  const strip = (x) => { const y = Object.assign({}, x); delete y.updated; return JSON.stringify(y); };
  const changed = strip(data) !== strip(data0);
  if (changed) data.updated = { at: now.toISOString().slice(0, 16) + 'Z', sessions: newDays.length };
  return { data: changed ? data : data0, report: rep, changed };
}

// Decode the result with the site's own decoder and check invariants.
function validate(data) {
  const corePath = path.join(__dirname, '..', '..', 'assets', 'js', 'core.js');
  delete require.cache[require.resolve(corePath)];
  const Core = require(corePath);
  Core.init(data);
  const N = Core.N;
  if (Core.iso(N - 1) !== data.asOf) throw new Error('decoded calendar ends ' + Core.iso(N - 1));
  for (let i = 1; i < N; i++) { const wd = Core.wday[i]; if (Core.days[i] <= Core.days[i - 1]) throw new Error('calendar not increasing at ' + i); if (i > N - 400 && (wd === 0 || wd === 6)) throw new Error('weekend session ' + Core.iso(i)); }
  for (const k in Core.S) { const s = Core.S[k]; for (let i = s.s; i <= s.e; i++) if (!(s.v[i] > 0) || !Number.isFinite(s.v[i])) throw new Error(`${k}: bad value on ${Core.iso(i)}`); }
  for (const k in data.etf) if (Core.S[k].e !== N - 1) throw new Error(`${k} ends on ${Core.iso(Core.S[k].e)}`);
  for (const k in data.open || {}) {
    const o = data.open[k]; if (!data.etf[k] || o.s + o.r.length !== N) throw new Error(`opening prices of ${k} do not end on ${data.asOf}`);
    for (const x of o.r) if (x !== null && !(Number.isInteger(x) && Math.abs(x) < 1e6)) throw new Error(`opening prices of ${k}: bad value ${x}`);
  }
  for (let i = N - 400; i < N; i++) {
    if (!(Core.rfAnn[i] > -0.01 && Core.rfAnn[i] < 0.25)) throw new Error('T-bill rate out of range on ' + Core.iso(i));
    if (!(Core.vix[i] >= 5 && Core.vix[i] <= 150)) throw new Error('VIX out of range on ' + Core.iso(i));
    if (Core.fxCNY && !(Core.fxCNY[i] > 1 && Core.fxCNY[i] < 20)) throw new Error('USD/CNY out of range on ' + Core.iso(i));
  }
  return Core;
}

function reportMarkdown(rep) {
  const L = [];
  L.push(rep.added.length ? `### Market data ${rep.from} → ${rep.to} (+${rep.added.length} session${rep.added.length > 1 ? 's' : ''})` : `### Market data: no new sessions after ${rep.from}`);
  if (rep.live) L.push('', `**Provisional:** ${rep.live.day} ${rep.live.closed ? 'closing prices before they are final' : 'prices'} as of ${rep.live.et} New York time — deployed only, not committed.`);
  L.push('', '| Series | Latest close | Change over the new sessions | Sessions verified | Largest difference | Corrected |', '| --- | ---: | ---: | ---: | ---: | ---: |');
  for (const s of rep.series) L.push(`| ${s.k} | ${Number.isFinite(s.last) ? s.last.toFixed(2) : '—'} | ${Number.isFinite(s.ret) && rep.added.length ? fmtPct(s.ret) : '—'} | ${s.n} | ${s.unit ? s.maxD.toFixed(2) + ' ' + s.unit : (s.maxD * 100).toFixed(3) + ' pp'}${s.soft ? ` (${s.soft} above ${TOL_OK * 100} pp)` : ''} | ${s.revised || 0} |`);
  if (rep.checks.length) L.push('', ...rep.checks.map(x => '- ' + x));
  if (rep.revisions.length) L.push('', '**Corrected returns** (newest stored sessions):', ...rep.revisions.map(x => '- ' + x));
  if (rep.warnings.length) L.push('', '**Warnings:**', ...rep.warnings.map(x => '- ' + x));
  return L.join('\n');
}
function commitMessage(rep) {
  const L = [`Update market data through ${rep.to}`, ''];
  L.push(rep.added.length ? `Adds ${rep.added.length} session${rep.added.length > 1 ? 's' : ''} (${rep.added[0]} to ${rep.to}) from Yahoo Finance, the U.S. Treasury and the BLS.` : 'No new sessions; provisional values revised.');
  for (const c of rep.checks) L.push('- ' + c);
  if (rep.revisions.length) L.push('- Corrected: ' + rep.revisions.join('; '));
  if (rep.warnings.length) L.push('- Warnings: ' + rep.warnings.join('; '));
  return L.join('\n') + '\n';
}

module.exports = { applyUpdate, yearOfDividends, validate, reportMarkdown, commitMessage, lastClosedDay, lastOpenedDay, nyClock, MIRRORS, PRICE_ONLY, VERIFY_DAYS, REVISE_DAYS, RF_EXACT_UNTIL, SPY_FEE, OPEN_KEYS, OPEN_FROM };
