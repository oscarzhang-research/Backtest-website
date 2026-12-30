/* ============================================================
   relate.js — how the bull/bear dashboard's variables relate to each other and to the market's turns
   Adds to Regime (assets/js/regime.js): the variables as numbers, each as known on the day; which of them told anything
   at the four moments that matter (before a peak, at the correction line, inside a bear market, at a rebound); trend and
   a second condition together; the signals that mark a turn, with how often they were right and what waiting for them
   cost; who leads and who lags; which variables say the same thing; whether more variables forecast better out of
   sample; six ways of telling a bull market from a bear market; the three indices' turns against each other.
   Everything is counted on this site's data and recomputed when they are updated. Works in the browser and in Node.
   ============================================================ */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports && typeof require !== 'undefined';
  const Core = root.Core || (node ? require('./core.js') : null);
  const R = root.Regime || (node ? require('./regime.js') : null);
  const X = {};
  const fin = (x) => typeof x === 'number' && isFinite(x);
  const blank = () => new Float64Array(Core.N).fill(NaN);
  const each = (s, e, f) => { const o = blank(); for (let i = s; i <= e; i++) o[i] = f(i); return o; };
  const quant = (a, p) => R.quant(a, p);
  const memo = (k, f) => R.memo('rel:' + k, f);
  const lcg = (seed) => { let x = seed >>> 0 || 1; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; };

  // ---------- the variables, each as known on the day ----------
  // own: computed on the index in question. Percentage-point series are in points, the rest as fractions.
  X.VARS = ['tr', 'mom12', 'mom1', 'relx', 'vol', 'vix', 'vts', 'ebp', 'gz3', 'nfci', 'sloos', 'hyg', 'curve', 'curve18', 'ntfs', 'labor', 'claims', 'permits', 'sent12', 'profits', 'tb12', 'y10d6', 'infl', 'infl12', 'cape', 'rsp', 'sbc', 'chips', 'chipsacc'];
  X.OWN = ['tr', 'mom12', 'mom1', 'vol'];
  // a monthly series and what is made of it, known lag days after each month's end
  const monthly = (raw, scale) => { const k0 = R.isoMk(raw.m0), v = raw.v.map(x => (x == null ? NaN : x * scale)); return { k0, v, last: k0 + v.length - 1, get: (k) => { const j = k - k0; return j >= 0 && j < v.length ? v[j] : NaN; } }; };
  const known = (M, lag, f) => { const K = R.monthlyKnown(M, lag); return each(0, Core.N - 1, (i) => (K.mk[i] < 0 ? NaN : f ? f(K.mk[i]) : K.v[i])); };
  X.v = function (id, key) {
    const own = X.OWN.includes(id);
    return memo('v:' + id + (own ? ':' + key : ''), () => {
      const N = Core.N, m = own ? R.measures(key) : null; if (own && !m) return blank();
      switch (id) {
        case 'tr': return each(m.s, m.e, (i) => m.v[i] / m.sma[i] - 1);
        case 'mom12': return m.mom;
        case 'mom1': return each(m.s + 21, m.e, (i) => m.v[i] / m.v[i - 21] - 1);
        case 'vol': return m.vol;
        case 'relx': { const a = R.measures('SOX'), b = R.measures('SPX'); return a ? each(a.s + 252, a.e, (i) => (1 + a.mom[i]) / (1 + b.mom[i]) - 1) : blank(); }
        case 'vix': return each(Core.vixStart, N - 1, (i) => Core.vix[i]);
        case 'vts': { const o = R.d.VIX3M; return o ? each(o.s, o.e, (i) => Core.vix[i] / o.v[i]) : blank(); }
        case 'ebp': { const c = R.credit(); return c ? c.KE.v : blank(); }
        case 'gz3': { const c = R.credit(); return c ? c.K.v : blank(); }
        case 'nfci': { const c = R.nfci(); return c ? c.K.v : blank(); }
        case 'sloos': { const c = R.lending(); return c ? c.K.v : blank(); }
        case 'permits': { const c = R.permits(); return c ? c.K.v : blank(); }
        case 'sent12': { const c = R.sentiment(); return c ? c.K.v : blank(); }
        case 'profits': { const c = R.profits(); return c ? c.K.v : blank(); }
        case 'hyg': { const r = R.ratioChange('HYG', 'IEF', 63); return r ? r.v : blank(); }
        case 'rsp': { const r = R.ratioChange('RSP', 'SPY', 126); return r ? r.v : blank(); }
        case 'curve': { const c = R.curve(); return c ? c.K.v : blank(); }
        // the lowest monthly 10-year − 3-month spread of the last 18 months (below 0: the curve was inverted within them)
        case 'curve18': { const c = R.curve(); return c ? each(0, N - 1, (i) => { const k = c.K.mk[i]; if (k < 0) return NaN; let lo = Infinity; for (let j = 0; j < 18; j++) { const z = c.M.get(k - j); if (!fin(z)) return NaN; if (z < lo) lo = z; } return lo; }) : blank(); }
        case 'ntfs': { const c = R.ntfs(); return c ? c.K.v : blank(); }
        case 'labor': { const u = R.unemp(); return u ? u.KT.v : blank(); }
        case 'claims': { const c = R.claims(); return c ? c.K.v : blank(); }
        case 'tb12': return R.policy().tb;
        case 'y10d6': { const y = Core.lrRaw && Core.lrRaw.y10; if (!y) return blank(); const M = monthly(y, 0.01); return known(M, 0, (k) => M.get(k) - M.get(k - 6)); }
        // consumer prices: out around the 13th of the next month
        case 'infl': case 'infl12': { if (!Core.cpiRaw) return blank(); const M = monthly(Core.cpiRaw, 1), yy = (k) => M.get(k) / M.get(k - 12) - 1; return known(M, 14, id === 'infl' ? yy : (k) => yy(k) - yy(k - 12)); }
        case 'cape': { const c = R.valuation(); return c ? c.KC.v : blank(); }
        case 'chips': { const c = R.semi(); return c ? c.KY.v : blank(); }
        case 'chipsacc': { const c = R.semi(); return c ? c.KA.v : blank(); }
        // correlation of daily changes, the S&P 500 with long Treasuries (TLT), over 126 sessions
        case 'sbc': {
          const b = Core.S.TLT, p = Core.spxPrice, W = 126; if (!b) return blank(); const o = blank(); let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
          const add = (i, w) => { const x = Math.log(p[i] / p[i - 1]), y = Math.log(b.v[i] / b.v[i - 1]); n += w; sx += w * x; sy += w * y; xx += w * x * x; yy += w * y * y; xy += w * x * y; };
          for (let i = b.s + 1; i <= b.e; i++) { add(i, 1); if (n > W) add(i - W, -1); if (n === W) o[i] = (xy - sx * sy / W) / Math.sqrt((xx - sx * sx / W) * (yy - sy * sy / W)); }
          return o;
        }
        default: return blank();
      }
    });
  };

  // ---------- samples ----------
  X.from = (key) => { const m = R.measures(key); return R.POS_FROM[key] ? Core.idxOnOrAfter(Core.parseISO(R.POS_FROM[key])) : m.s; };
  // the last session of every finished month, once the index has a year of history
  X.months = (key) => memo('months:' + key, () => { const m = R.measures(key), a = Math.max(X.from(key), m.s + 252), out = []; for (let i = a; i < m.e; i++) if (Core.month[i + 1] !== Core.month[i]) out.push(i); return out; });
  // the index's bear markets by its own line (20%; semiconductors 30%), as the phases use them
  X.bears = (key) => memo('bears:' + key, () => R.episodes(key, R.LINES[key].bear, R.cycle(key).Rr).filter(z => z.pk >= X.from(key)));
  // 1 from a bear market's peak to its low (known only afterwards), 0 elsewhere
  X.bearState = (key) => memo('bearState:' + key, () => { const o = new Int8Array(Core.N); for (const b of X.bears(key)) for (let i = b.pk + 1; i <= b.tr; i++) o[i] = 1; return o; });
  // the lowest total-return close over the h sessions after each session, against that session
  X.fwdLow = (key, h) => R.memo('fm:' + key + ':' + h, () => { const a = R.A[key]; return R.fwdMinRel(a.out, a.s, a.e, h); });
  X.deepLine = (key) => R.ASSETS[key].dd;

  // ---------- tests ----------
  function ranks(xs) {
    const n = xs.length, o = Array.from(xs.keys()).sort((a, b) => xs[a] - xs[b]), r = new Float64Array(n);
    for (let i = 0; i < n;) { let j = i; while (j + 1 < n && xs[o[j + 1]] === xs[o[i]]) j++; for (let k = i; k <= j; k++) r[o[k]] = (i + j) / 2 + 1; i = j + 1; }
    return r;
  }
  const spear = (xs, ys) => { const p = ranks(xs), q = ranks(ys), m = (xs.length + 1) / 2; let u = 0, w = 0, z = 0; for (let t = 0; t < xs.length; t++) { u += (p[t] - m) * (q[t] - m); w += (p[t] - m) ** 2; z += (q[t] - m) ** 2; } return u / Math.sqrt(w * z); };
  // The chance that a case (y = 1) has a higher value than a non-case: 0.5 = no information. Needs MIN_N of each.
  X.MIN_N = 4;
  const aucR = (r, y) => { let n1 = 0, s = 0; const n = r.length; for (let i = 0; i < n; i++) if (y[i]) { n1++; s += r[i]; } const n0 = n - n1; return n1 >= X.MIN_N && n0 >= X.MIN_N ? (s - n1 * (n1 + 1) / 2) / (n1 * n0) : NaN; };
  const pick = (xs, ys) => { const a = [], b = []; for (let i = 0; i < xs.length; i++) if (fin(xs[i]) && ys[i] >= 0) { a.push(xs[i]); b.push(ys[i]); } return [a, b]; };
  X.auc = (xs, ys) => { const [a, b] = pick(xs, ys); return aucR(ranks(a), b); };
  // Is it luck? Months are not independent, so the outcome is moved along the calendar (every shift of two years and
  // more, which keeps its runs) and the share of shifts at least as telling is the p-value.
  X.shiftTest = function (xs, ys, gap) {
    const [a, y] = pick(xs, ys), n = a.length, r = ranks(a), a0 = aucR(r, y); gap = gap || 24;
    if (!fin(a0) || n < 3 * gap) return { auc: a0, p: NaN, n };
    const at = []; for (let i = 0; i < n; i++) if (y[i]) at.push(i); const n1 = at.length, base = n1 * (n1 + 1) / 2, d0 = Math.abs(a0 - 0.5) - 1e-9;
    let hit = 0, tot = 0; for (let s = gap; s < n - gap; s++) { let t = 0; for (const i of at) t += r[(i + s) % n]; tot++; if (Math.abs((t - base) / (n1 * (n - n1)) - 0.5) >= d0) hit++; }
    return { auc: a0, p: (hit + 1) / (tot + 1), n, n1 };
  };
  // The same for a handful of separate events: the labels are dealt out at random (fixed seed)
  X.permTest = function (xs, ys, B) {
    const [a, y] = pick(xs, ys), n = a.length, r = ranks(a), a0 = aucR(r, y); if (!fin(a0)) return { auc: NaN, p: NaN, n };
    const z = y.slice(), rnd = lcg(29), d0 = Math.abs(a0 - 0.5) - 1e-9; let hit = 0; B = B || 1500;
    for (let b = 0; b < B; b++) { for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = z[i]; z[i] = z[j]; z[j] = t; } if (Math.abs(aucR(r, z) - 0.5) >= d0) hit++; }
    return { auc: a0, p: (hit + 1) / (B + 1), n, n1: y.reduce((s, q) => s + q, 0) };
  };
  // The same when several events belong to one fall and move together: whole falls are drawn again (with replacement, fixed
  // seed). p: twice the share of draws on the other side of 0.5; lo, hi: the 90% interval of the AUC.
  X.fallTest = function (xs, ys, gs, B) {
    const by = new Map(), at = []; for (let i = 0; i < xs.length; i++) if (fin(xs[i])) { if (!by.has(gs[i])) by.set(gs[i], by.size); at.push(i); }
    const G = by.size, a0 = X.auc(xs, ys), rnd = lcg(71), d = []; B = B || 400; if (!fin(a0)) return { auc: NaN, p: NaN };
    // The events stay sorted by value; a draw only sets how often each fall counts (m), so nothing has to be sorted again.
    at.sort((a, b) => xs[a] - xs[b]); const n = at.length, f = at.map(i => by.get(gs[i])), m = new Int32Array(G);
    for (let b = 0; b < B; b++) {
      m.fill(0); for (let k = 0; k < G; k++) m[Math.floor(rnd() * G)]++;
      let n1 = 0, s = 0, c = 0; // cases, their ranks added up, events so far
      for (let i = 0; i < n;) { let j = i, all = 0, hit = 0; for (; j < n && xs[at[j]] === xs[at[i]]; j++) { all += m[f[j]]; if (ys[at[j]]) hit += m[f[j]]; } s += hit * (c + (all + 1) / 2); c += all; n1 += hit; i = j; }
      if (n1 >= X.MIN_N && c - n1 >= X.MIN_N) d.push((s - n1 * (n1 + 1) / 2) / (n1 * (c - n1)));
    }
    if (d.length < B / 2) return { auc: a0, p: NaN }; const lo = d.filter(a => a <= 0.5).length, hi = d.filter(a => a >= 0.5).length;
    return { auc: a0, p: Math.min(1, 2 * (Math.min(lo, hi) + 1) / (d.length + 1)), lo: quant(d, 0.05), hi: quant(d, 0.95) };
  };
  // Many variables are tried at once, so some look good by luck: the false-discovery-rate adjustment (Benjamini–Hochberg)
  X.fdr = function (ps) {
    const o = Array.from(ps.keys()).filter(i => fin(ps[i])).sort((a, b) => ps[a] - ps[b]), m = o.length, q = ps.map(() => NaN); let lo = 1;
    for (let k = m - 1; k >= 0; k--) { lo = Math.min(lo, ps[o[k]] * m / (k + 1)); q[o[k]] = lo; } return q;
  };
  X.Q = 0.1; // established: the adjusted p is below this (and, at a rebound, the falls of 2000–02 are not what makes it so)

  // ---------- which variable tells what, and when ----------
  // Four moments, one question each: 'top' (month ends in a bull market: does a bear market's peak come within a year?),
  // 'turn' (the day a fall first closes at the correction line: does it go on to the bear line?), 'bear' (any month end:
  // is this between a bear market's peak and its low?), 'low' (a rise of REB from the lowest close of a fall: has the low
  // been seen?). auc: above 0.5, high values go with "yes"; below, low values do.
  X.REB = { SPX: 0.10, NDX: 0.10, SOX: 0.15 };
  X.MOMENTS = ['top', 'turn', 'bear', 'low'];
  X.sample = function (key, what) {
    return memo('sample:' + key + ':' + what, () => {
      const bs = X.bears(key), st = X.bearState(key), D = Core.days, e = R.measures(key).e, M = X.months(key);
      if (what === 'bear') return { at: M, y: M.map(i => st[i]) };
      if (what === 'top') { const at = [], y = []; for (const i of M) { if (st[i]) continue; const hit = bs.some(b => b.pk >= i && D[b.pk] - D[i] < 365); if (!hit && D[e] - D[i] < 365) continue; at.push(i); y.push(hit ? 1 : 0); } return { at, y }; }
      const v = R.A[key].sig, Ln = R.LINES[key], eps = R.conversion(key).eps;
      if (what === 'turn') { const at = [], y = []; for (const z of eps) { for (let k = z.pk + 1; k <= z.tr; k++) if (v[k] <= v[z.pk] * (1 - Ln.corr)) { at.push(k); y.push(z.depth <= -Ln.bear ? 1 : 0); break; } } return { at, y }; }
      const S = X.rebounds(key, Ln.corr, X.REB[key]); return { at: S.map(z => z.i), y: S.map(z => (z.held ? 1 : 0)), pk: S.map(z => z.pk) };
    });
  };
  // The median value of a variable where the answer was yes, and where it was no
  X.medians = function (id, key, w) {
    const S = X.sample(key, w), v = X.v(id, key), g = (y) => S.at.map((i, j) => (S.y[j] === y ? v[i] : NaN)).filter(fin), yes = g(1), no = g(0);
    return { yes: quant(yes, 0.5), no: quant(no, 0.5), n1: yes.length, n0: no.length };
  };
  X.when = function (key) {
    return memo('when:' + key, () => {
      const out = X.VARS.map(id => ({ id, now: X.v(id, key)[R.measures(key).e] }));
      for (const w of X.MOMENTS) {
        const S = X.sample(key, w), ps = [];
        out.forEach((o) => {
          const v = X.v(o.id, key), xs = S.at.map(i => v[i]), T = w === 'top' || w === 'bear' ? X.shiftTest(xs, S.y) : w === 'low' ? X.fallTest(xs, S.y, S.pk) : X.permTest(xs, S.y);
          Object.assign(T, X.medians(o.id, key, w));
          if (!(T.n1 >= X.MIN_N && T.n0 >= X.MIN_N)) T.auc = T.p = NaN;
          // the same without the falls of 2000–02, which supply many of the false rallies
          if (w === 'low') { const k = xs.map((x, j) => j).filter(j => { const y = Core.year[S.pk[j]]; return y < 2000 || y > 2002; }); T.ex = X.auc(k.map(j => xs[j]), k.map(j => S.y[j])); }
          o[w] = T; ps.push(T.p);
        });
        const q = X.fdr(ps); out.forEach((o, j) => { const T = o[w]; T.q = q[j]; T.ok = q[j] < X.Q && (w !== 'low' || (T.ex - 0.5) * (T.auc - 0.5) > 0 && Math.abs(T.ex - 0.5) >= 0.1); T.hint = !T.ok && T.p < 0.05; });
      }
      return out;
    });
  };

  // ---------- rebounds: has the low been seen? ----------
  // In every finished fall of at least D: each time the index first closes `rise` above the lowest close so far (counted
  // from the day the fall reached D). held: that low turned out to be the fall's low.
  X.rebounds = (key, D, rise) => memo(`reb:${key}:${D}:${rise}`, () => {
    const v = R.A[key].sig, out = [];
    for (const z of R.episodes(key, D, R.cycle(key).Rr)) {
      if (z.ongoing || z.pk < X.from(key)) continue; let run = -1, up = false;
      for (let i = z.pk + 1; i <= z.conf; i++) {
        if (run < 0) { if (v[i] <= v[z.pk] * (1 - D)) run = i; continue; }
        if (v[i] < v[run]) { run = i; up = false; } else if (!up && v[i] >= v[run] * (1 + rise)) { up = true; out.push({ i, run, pk: z.pk, held: run === z.tr, more: v[z.tr] / v[i] - 1 }); }
      }
    }
    return out;
  });
  // of a set of rebounds: how many came off the final low; when not, how much further the index fell; and after how many
  // (hit, of the hn with a year of data after them) it fell by its deep line within 12 months of that day
  X.held = function (key, S) {
    const fl = X.fwdLow(key, 252), dd = X.deepLine(key), bad = S.filter(z => !z.held), ex = S.filter(z => { const y = Core.year[z.pk]; return y < 2000 || y > 2002; }), k = S.filter(z => fin(fl[z.i]));
    return { n: S.length, held: S.length - bad.length, falls: new Set(S.map(z => z.pk)).size, badFalls: new Set(bad.map(z => z.pk)).size, more: quant(bad.map(z => z.more), 0.5), worst: bad.length ? Math.min(...bad.map(z => z.more)) : NaN, exN: ex.length, exHeld: ex.filter(z => z.held).length, hn: k.length, hit: k.filter(z => fl[z.i] <= -dd).length };
  };
  // The current fall against past moments like it: a rise as big as this one, in falls that had gone at least to the
  // correction line (all) and in falls at least as deep as this one (deep); the deep ones split by whether the yield curve
  // had been inverted within 18 months (off, on). like: the group today belongs to (deep, and the same side of the curve;
  // the whole deep group when fewer than MIN_LIKE cases are left). null when no fall past the correction line is under way.
  X.MIN_LIKE = 5;
  X.lowHeld = function (key) {
    const P = R.position(key), Ln = R.LINES[key]; if (!P || P.mdd > -Ln.corr || P.reb < 0.02) return null;
    return memo('held:' + key, () => {
      const d = Math.floor(-P.mdd * 1000) / 1000, r = P.reb, D = X.rebounds(key, Math.max(Ln.corr, d), r), c = R.state('curveInv18'), on = c ? D.filter(z => c[z.i] === 1) : [], off = c ? D.filter(z => c[z.i] === 0) : [], now = c ? c[P.i] : -1, same = now === 1 ? on : now === 0 ? off : [];
      return { d, r, now, all: X.held(key, X.rebounds(key, Ln.corr, r)), deep: X.held(key, D), on: X.held(key, on), off: X.held(key, off), split: same.length >= X.MIN_LIKE, like: X.held(key, same.length >= X.MIN_LIKE ? same : D) };
    });
  };

  // ---------- the signals that mark a turn ----------
  const sma = (key, n) => memo(`sma:${key}:${n}`, () => { const a = R.measures(key), o = blank(); let t = 0; for (let i = a.s; i <= a.e; i++) { t += a.v[i]; if (i >= a.s + n) t -= a.v[i - n]; if (i >= a.s + n - 1) o[i] = t / n; } return o; });
  // A fall ending. For each finished fall that reached D: the first session after each running low on which the signal
  // holds; right when that low was the fall's low. gain, wait: how far above the low and how many sessions after it the
  // signal came, when right; more: how much further the index then fell, when wrong; caught: falls whose low it confirmed.
  X.UP = ['up1', 'up2', 'ma50', 'ma200', 'up1ma50', 'up1ma200', 'cross'];
  X.STEP2 = { SPX: 0.20, NDX: 0.20, SOX: 0.30 };
  const upTest = (key) => { const v = R.A[key].sig, s2 = R.measures(key).sma, s5 = sma(key, 50), a = 1 + X.REB[key] - 1e-12, b = 1 + X.STEP2[key] - 1e-12; return {
    up1: (i, lo) => v[i] >= v[lo] * a, up2: (i, lo) => v[i] >= v[lo] * b, ma50: (i) => v[i] > s5[i], ma200: (i) => v[i] > s2[i],
    up1ma50: (i, lo) => v[i] >= v[lo] * a && v[i] > s5[i], up1ma200: (i, lo) => v[i] >= v[lo] * a && v[i] > s2[i], cross: (i) => s5[i] > s2[i] && v[i] > s5[i] }; };
  X.upSignals = (key, D) => memo(`up:${key}:${D}`, () => {
    const v = R.A[key].sig, T = upTest(key), eps = R.episodes(key, D, R.cycle(key).Rr).filter(z => !z.ongoing && z.pk >= X.from(key)), P = R.position(key), falling = P.mdd <= -R.LINES[key].corr;
    return { falls: eps.length, list: X.UP.map(id => {
      const f = T[id]; let n = 0, ok = 0, caught = 0; const gain = [], wait = [], more = [], wrong = [];
      for (const z of eps) {
        let run = -1, up = false, got = false;
        for (let i = z.pk + 1; i <= z.conf; i++) {
          if (run < 0) { if (v[i] <= v[z.pk] * (1 - D)) run = i; continue; }
          if (v[i] < v[run]) { run = i; up = false; } else if (!up && f(i, run)) { up = true; n++; if (run === z.tr) { ok++; got = true; gain.push(v[i] / v[run] - 1); wait.push(i - run); } else { more.push(v[z.tr] / v[i] - 1); wrong.push(i); } }
        }
        if (got) caught++;
      }
      return { id, n, ok, gain: quant(gain, 0.5), wait: quant(wait, 0.5), more: quant(more, 0.5), worst: more.length ? Math.min(...more) : NaN, wrong, caught, now: falling ? (f(P.i, P.lo) ? 1 : 0) : -1 };
    }) };
  });
  // A bull market ending. For each cycle high (R.cycle), the first session after it on which the signal holds; right when
  // a bear market started from that high. The current high counts only once its fall has reached the bear line.
  X.DOWN = ['b200', 'corr', 'deep', 'cross', 'mom', 'b200inv', 'b200al'];
  X.DEEPER = { SPX: 0.15, NDX: 0.15, SOX: 0.225 };
  const downTest = (key) => { const v = R.A[key].sig, m = R.measures(key), s5 = sma(key, 50), Ln = R.LINES[key], c = R.curve(), ac = R.alertCount(), b = (i) => v[i] < m.sma[i]; return {
    b200: b, corr: (i, pk) => v[i] <= v[pk] * (1 - Ln.corr), deep: (i, pk) => v[i] <= v[pk] * (1 - X.DEEPER[key]), cross: (i) => s5[i] < m.sma[i] && b(i), mom: (i) => m.mom[i] < 0, b200inv: (i) => b(i) && !!c && c.inv18[i] === 1, b200al: (i) => b(i) && ac[i] >= 2 }; };
  X.downSignals = (key) => memo('down:' + key, () => {
    const v = R.A[key].sig, T = downTest(key), C = R.cycle(key), e = R.measures(key).e, a = Math.max(X.from(key), R.measures(key).s + 252), bs = X.bears(key).filter(z => z.pk >= a), byPk = new Map(bs.map(z => [z.pk, z])), pkNow = C.PK[e];
    return { bears: bs.length, list: X.DOWN.map(id => {
      const f = T[id]; let n = 0, ok = 0, pk = -1, up = false; const lost = [], wait = [], more = [], hit = new Set();
      for (let i = a; i <= e; i++) {
        if (C.PK[i] !== pk) { pk = C.PK[i]; up = false; } if (up || i <= pk || !f(i, pk)) continue; up = true;
        const z = byPk.get(pk); if (!z && pk === pkNow) continue; n++; if (!z) continue; ok++;
        if (i <= z.tr) { hit.add(z.pk); lost.push(v[i] / v[pk] - 1); wait.push(i - pk); if (!z.ongoing) more.push(v[z.tr] / v[i] - 1); }
      }
      return { id, n, ok, lost: quant(lost, 0.5), wait: quant(wait, 0.5), more: quant(more, 0.5), caught: hit.size, now: e > pkNow ? (f(e, pkNow) ? 1 : 0) : 0 };
    }) };
  });

  // ---------- does an on/off indicator say anything? ----------
  // Month ends with the sign on against those with it off. risk: a fall by the deep line within 12 months follows more
  // often; buy (signs of panic): the next 12 months return more. p: shiftTest; q: adjusted for the number of signs tested.
  // k: separate stretches on (a year or more apart). say: yes (stands after the adjustment), hint (p < 0.10 only before
  // it), rev (p < 0.10 the other way), no, few (under MIN_K stretches), na (no history).
  X.SIGNS = { risk: ['curveInv18', 'ntfsNeg', 'unemp', 'claims', 'profNeg', 'sentDrop', 'credit', 'nfci', 'sloos20', 'hygWeak', 'hike', 'realRise', 'cape30', 'spxBelow200', 'ndxBelow200', 'soxBelow200', 'rspWeak', 'qqewWeak', 'soxMom80', 'soxRel50', 'semiNeg', 'semiHot'], buy: ['vix30', 'vixInv', 'volNDX', 'volSOX'] };
  X.MIN_K = 4;
  X.verdicts = (key) => memo('verdicts:' + key, () => {
    const h = 252, A = R.A[key], fl = X.fwdLow(key, h), dd = X.deepLine(key), M = X.months(key).filter(i => fin(fl[i]) && i + h <= A.e), out = {}, tested = [];
    for (const kind of ['risk', 'buy']) for (const id of X.SIGNS[kind]) {
      const st = R.state(id), o = out[id] = { kind, say: 'na', k: 0, p: NaN, q: NaN, auc: NaN }; if (!st) continue;
      const at = M.filter(i => st[i] >= 0), s = at.map(i => st[i]); let last = -Infinity; at.forEach((i, j) => { if (!s[j]) return; if (Core.days[i] - last > 365) o.k++; last = Core.days[i]; });
      o.n = at.length; o.n1 = s.reduce((a, b) => a + b, 0); if (!o.n1) continue; if (o.k < X.MIN_K) { o.say = 'few'; continue; }
      const T = kind === 'risk' ? X.shiftTest(s, at.map(i => (fl[i] <= -dd ? 1 : 0))) : X.shiftTest(at.map(i => A.out[i + h] / A.out[i] - 1), s);
      if (!fin(T.p)) { o.say = 'few'; continue; } o.p = T.p; o.auc = T.auc; tested.push(o);
    }
    const q = X.fdr(tested.map(o => o.p)); tested.forEach((o, j) => { o.q = q[j]; o.say = o.p >= 0.1 ? 'no' : o.auc < 0.5 ? 'rev' : o.q < X.Q ? 'yes' : 'hint'; });
    return out;
  });
  // The S&P 500's finished bear markets: is a high CAPE at the peak followed by a deeper one? r: rank correlation of the
  // two (below 0: yes)
  X.capeDepth = () => memo('capeDepth', () => { const C = R.m.CAPE; if (!C) return null; const bs = R.bears('SPX').filter(b => !b.ongoing && fin(C.get(R.mkOf(b.pk)))); return { n: bs.length, r: spear(bs.map(b => C.get(R.mkOf(b.pk))), bs.map(b => b.depth)) }; });

  // ---------- trend and a second condition ----------
  // Month ends in four groups: the index below or above its 200-day average, with or without a second condition; in each,
  // how many, in how many separate stretches, the share after which the index fell by its deep line (20%; semiconductors
  // 30%) within h sessions, and the median total return over h. p: by shifting the outcome, the chance of so large a gap
  // between "below, with it" and "below, without it".
  X.SECOND = ['curveInv18', 'sloos20', 'profNeg', 'sentDrop', 'alerts2', 'unemp', 'credit', 'inflUp', 'hike', 'cape30', 'vix30', 'semiNeg'];
  X.flag = (id) => memo('flag:' + id, () => {
    const o = new Int8Array(Core.N).fill(-1);
    if (id === 'alerts2') { const a = R.alertCount(); for (let i = 0; i < Core.N; i++) if (a[i] >= 0) o[i] = a[i] >= 2 ? 1 : 0; return o; }
    if (id === 'inflUp') { const v = X.v('infl12'); for (let i = 0; i < Core.N; i++) if (fin(v[i])) o[i] = v[i] >= 0.005 ? 1 : 0; return o; } // inflation half a point higher than a year ago
    return R.state(id) || o;
  });
  X.pair = (key, id, h) => memo(`pair:${key}:${id}:${h}`, () => {
    const tr = X.v('tr', key), st = X.flag(id), fl = X.fwdLow(key, h), out = R.A[key].out, dd = X.deepLine(key), at = [], cell = [], y = [];
    for (const i of X.months(key)) if (fin(tr[i]) && st[i] >= 0 && fin(fl[i])) { at.push(i); cell.push((tr[i] < 0 ? 0 : 2) + (st[i] ? 0 : 1)); y.push(fl[i] <= -dd ? 1 : 0); }
    const n = at.length, cells = [0, 1, 2, 3].map(c => { let k = 0, hit = 0, runs = 0; const rs = []; for (let j = 0; j < n; j++) if (cell[j] === c) { k++; hit += y[j]; if (!j || cell[j - 1] !== c) runs++; rs.push(out[at[j] + h] / out[at[j]] - 1); } return { n: k, runs, hit, deep: k ? hit / k : NaN, med: quant(rs, 0.5), up: rs.length ? rs.filter(r => r > 0).length / rs.length : NaN }; });
    let p = NaN; const A = [], Bb = []; for (let j = 0; j < n; j++) if (cell[j] === 0) A.push(j); else if (cell[j] === 1) Bb.push(j);
    if (A.length >= X.MIN_N && Bb.length >= X.MIN_N) { const gap = (s) => { let a = 0, b = 0; for (const j of A) a += y[(j + s) % n]; for (const j of Bb) b += y[(j + s) % n]; return a / A.length - b / Bb.length; }; const g0 = gap(0) - 1e-9; let c = 0, t = 0; for (let s = 12; s < n - 12; s++) { t++; if (gap(s) >= g0) c++; } p = (c + 1) / (t + 1); }
    // the stretches of "below, with it" (joined when less than seven months apart), and the misses: "below, without it"
    // that still fell that far
    const eps = []; for (const j of A) { const l = eps[eps.length - 1]; if (l && Core.days[at[j]] - Core.days[l.b] < 210) { l.b = at[j]; l.n++; l.hit += y[j]; } else eps.push({ a: at[j], b: at[j], n: 1, hit: y[j] }); }
    const miss = []; for (const j of Bb) if (y[j]) { const l = miss[miss.length - 1]; if (l && Core.days[at[j]] - Core.days[l.b] < 210) { l.b = at[j]; l.n++; } else miss.push({ a: at[j], b: at[j], n: 1 }); }
    const e = R.measures(key).e, now = fin(tr[e]) && st[e] >= 0 ? (tr[e] < 0 ? 0 : 2) + (st[e] ? 0 : 1) : -1;
    return { n, base: y.reduce((s, q) => s + q, 0) / Math.max(1, n), cells, p, eps, miss, now, dd, h, from: at[0] };
  });

  // ---------- three lights ----------
  // The three second conditions that stand up best and say different things: the yield curve inverted within 18 months,
  // banks tightening lending, consumer sentiment well below a year ago. Month ends by how many are on (all three known:
  // from 1990), below and above the 200-day average: how many, in how many stretches, how many were followed by a deep
  // fall within 12 months, the median return over them. p: by shifting the outcome, the chance that the odds below the
  // average rise with the count as steeply as they do. early: the same on the S&P 500 before 1990, years that had no part
  // in choosing the lights (two of them: there was no survey of banks yet). bears: the count at each bear market's peak,
  // at the first close below the 200-day average after it, and at its low. now, on: today's count and the lights one by
  // one, −1 where a source is too old to say.
  X.LIGHTS = ['curveInv18', 'sloos20', 'sentDrop'];
  X.lightCount = (ids) => memo('lightCount:' + ids.join(), () => { const S = ids.map(id => R.state(id)); if (S.some(s => !s)) return null; const o = new Int8Array(Core.N).fill(-1); for (let i = 0; i < Core.N; i++) if (S.every(s => s[i] >= 0)) o[i] = S.reduce((a, s) => a + s[i], 0); return o; });
  X.lights = (key) => memo('lights:' + key, () => {
    const h = 252, C = X.lightCount(X.LIGHTS); if (!C) return null; const tr = X.v('tr', key), fl = X.fwdLow(key, h), dd = X.deepLine(key), out = R.A[key].out, m = R.measures(key), e = m.e;
    const M = X.months(key).filter(i => fin(tr[i]) && fin(fl[i]) && C[i] >= 0), y = M.map(i => (fl[i] <= -dd ? 1 : 0)), n = M.length; if (n < 60) return null;
    const row = (below) => X.LIGHTS.concat([0]).map((_, c) => { let k = 0, hit = 0, runs = 0, last = -2; const rs = []; for (let j = 0; j < n; j++) if (C[M[j]] === c && (tr[M[j]] < 0) === below) { k++; hit += y[j]; if (j !== last + 1) runs++; last = j; rs.push(out[M[j] + h] / out[M[j]] - 1); } return { n: k, runs, hit, share: k ? hit / k : NaN, med: quant(rs, 0.5) }; });
    const B = []; for (let j = 0; j < n; j++) if (tr[M[j]] < 0) B.push(j); const mc = B.reduce((a, j) => a + C[M[j]], 0) / B.length, slope = (s) => { let a = 0; for (const j of B) a += (C[M[j]] - mc) * y[(j + s) % n]; return a; }, g0 = slope(0) - 1e-9; let c = 0, t = 0; for (let s = 12; s < n - 12; s++) { t++; if (slope(s) >= g0) c++; }
    const two = X.lightCount(['curveInv18', 'sentDrop']), T = X.v('tr', 'SPX'), F = X.fwdLow('SPX', h), E = X.months('SPX').filter(i => fin(T[i]) && T[i] < 0 && fin(F[i]) && two && two[i] >= 0 && Core.year[i] < 1990);
    const bears = X.bears(key).filter(b => C[b.pk] >= 0).map(b => { let j = b.pk; while (j < e && !(m.v[j] < m.sma[j])) j++; return { pk: b.pk, tr: b.tr, depth: b.depth, ongoing: !!b.ongoing, at: [C[b.pk], C[j], C[b.tr]] }; });
    return { n, from: M[0], dd, below: row(true), above: row(false), p: (c + 1) / (t + 1), now: C[e], on: X.LIGHTS.map(id => R.state(id)[e]), under: tr[e] < 0, early: { from: E.length ? Core.year[E[0]] : NaN, rows: [0, 1, 2].map(k => { const z = E.filter(i => two[i] === k); return { n: z.length, hit: z.filter(i => F[i] <= -X.deepLine('SPX')).length }; }) }, bears };
  });
  // Out of sample, on the same months: how much smaller the error of the forecast is (as in X.oos) with the trend and the
  // curve, and with the trend and the number of lights
  X.LIGHTS_FROM = { SPX: 2000, NDX: 2000, SOX: 2004 };
  X.lightsOos = (key) => memo('lightsOos:' + key, () => {
    const C = X.lightCount(X.LIGHTS), cu = R.state('curveInv18'); if (!C) return null; const tr = X.v('tr', key), fl = X.fwdLow(key, 252), dd = X.deepLine(key), M = X.months(key).filter(i => fin(tr[i]) && C[i] >= 0), y = M.map(i => (fin(fl[i]) ? (fl[i] <= -dd ? 1 : 0) : -1)), i0 = M.findIndex(i => Core.year[i] >= X.LIGHTS_FROM[key]);
    const skill = (code) => { const cnt = new Map(); let na = 0, ha = 0, e1 = 0, e0 = 0; for (let t = 0; t < M.length; t++) { const u = t - 12; if (u >= 0 && y[u] >= 0) { na++; ha += y[u]; const c = cnt.get(code[u]) || [0, 0]; c[0]++; c[1] += y[u]; cnt.set(code[u], c); } if (t < i0 || y[t] < 0 || !na) continue; const b = ha / na, c = cnt.get(code[t]) || [0, 0], p = (c[1] + 12 * b) / (c[0] + 12); e1 += (p - y[t]) ** 2; e0 += (b - y[t]) ** 2; } return 1 - e1 / e0; };
    return { from: X.LIGHTS_FROM[key], curve: skill(M.map(i => (tr[i] < 0 ? 2 : 0) + cu[i])), lights: skill(M.map(i => (tr[i] < 0 ? 4 : 0) + C[i])) };
  });

  // ---------- do more variables forecast better? ----------
  // A forecast anyone can check: the chance of a deep fall within 12 months is the share of past months in the same state
  // (known by then; shrunk towards the overall share as if by 12 months at that share). Judged only on later months.
  // skill: how much smaller the squared error is than that of always quoting the overall share; sure: the share of
  // resampled years (400 draws) in which it is smaller.
  X.OOS_FROM = { SPX: 1974, NDX: 1998, SOX: 2004 };
  X.OOS_SETS = [['trend'], ['curve'], ['alerts2'], ['trend', 'curve'], ['trend', 'alerts2'], ['trend', 'profits'], ['trend', 'curve', 'profits'], ['trend', 'curve', 'vol'], ['trend', 'curve', 'infl', 'labor'], ['trend', 'curve', 'vol', 'infl', 'labor', 'hike', 'cape', 'mom']];
  X.oos = (key) => memo('oos:' + key, () => {
    if (['curveInv18', 'unemp', 'hike'].some(id => !R.state(id))) return null;
    const h = 252, M = X.months(key).filter(i => fin(X.v('curve18')[i]) && fin(X.v('tr', key)[i])), fl = X.fwdLow(key, h), dd = X.deepLine(key), y = M.map(i => (fin(fl[i]) ? (fl[i] <= -dd ? 1 : 0) : -1)), n = M.length;
    const i0 = M.findIndex(i => Core.year[i] >= X.OOS_FROM[key]), vol = X.v('vol', key), vm = quant(M.slice(0, i0).map(i => vol[i]).filter(fin), 0.5);
    const pr = R.state('profNeg') || []; // profits: from 1948
    const S = { trend: (i) => X.v('tr', key)[i] < 0, curve: (i) => X.v('curve18')[i] < 0, alerts2: (i) => X.flag('alerts2')[i] === 1, vol: (i) => vol[i] >= vm, infl: (i) => X.flag('inflUp')[i] === 1, labor: (i) => R.state('unemp')[i] === 1, hike: (i) => R.state('hike')[i] === 1, cape: (i) => X.v('cape')[i] >= 25, mom: (i) => X.v('mom12', key)[i] < 0, profits: (i) => pr[i] === 1 };
    return { n: y.slice(i0).filter(z => z >= 0).length, from: X.OOS_FROM[key], rate: (() => { const z = y.slice(i0).filter(q => q >= 0); return z.reduce((s, q) => s + q, 0) / z.length; })(), sets: X.OOS_SETS.filter(set => !set.includes('profits') || pr.length).map(set => {
      const code = M.map(i => set.reduce((c, s, j) => c + (S[s](i) ? 1 << j : 0), 0)), err = new Map(); let e1 = 0, e0 = 0, na = 0, ha = 0; const cnt = new Map(); const ps = [], ys = [];
      for (let t = 0; t < n; t++) {
        const u = t - 12; if (u >= 0 && y[u] >= 0) { na++; ha += y[u]; const c = cnt.get(code[u]) || [0, 0]; c[0]++; c[1] += y[u]; cnt.set(code[u], c); } // the outcome of month u is known 12 months on
        if (t < i0 || y[t] < 0 || !na) continue; const b = ha / na, c = cnt.get(code[t]) || [0, 0], p = (c[1] + 12 * b) / (c[0] + 12), a1 = (p - y[t]) ** 2, a0 = (b - y[t]) ** 2; e1 += a1; e0 += a0; ps.push(p); ys.push(y[t]);
        const Y = Core.year[M[t]]; err.set(Y, (err.get(Y) || 0) + a0 - a1);
      }
      const E = [...err.values()], rnd = lcg(53); let w = 0; for (let b = 0; b < 400; b++) { let s = 0; for (let k = 0; k < E.length; k++) s += E[Math.floor(rnd() * E.length)]; if (s > 0) w++; }
      return { set, skill: 1 - e1 / e0, sure: w / 400, auc: X.auc(ps, ys) };
    }) };
  });

  // ---------- who leads, who lags ----------
  // The variable at a month end against the bear state k months later (k < 0: earlier): where the link is strongest says
  // whether it leads, moves with the market, or follows
  X.LAGS = [-12, -9, -6, -3, 0, 3, 6, 9, 12];
  X.leadLag = (key) => memo('lead:' + key, () => {
    const M = X.months(key), st = X.bearState(key), y = M.map(i => st[i]);
    return X.VARS.map(id => { const v = X.v(id, key), xs = M.map(i => v[i]), a = X.LAGS.map(k => X.auc(xs, y.map((_, t) => (t + k >= 0 && t + k < y.length ? y[t + k] : -1)))); let best = -1; a.forEach((z, j) => { if (fin(z) && (best < 0 || Math.abs(z - 0.5) > Math.abs(a[best] - 0.5))) best = j; }); return { id, a, best: best < 0 ? NaN : X.LAGS[best], peak: best < 0 ? NaN : a[best] }; }).filter(z => fin(z.best)).sort((p, q) => q.best - p.best || Math.abs(q.peak - 0.5) - Math.abs(p.peak - 0.5));
  });

  // ---------- around the peaks and the lows ----------
  // Each variable's percentile (among all sessions since the index's sample starts), so many sessions before and after
  // every bear market's peak and low: the median over them; side: at the turn itself, how many were above the 50th
  X.OFFS = [-252, -126, -63, 0, 63, 126, 252];
  X.pctl = (id, key) => memo(`pctl:${id}:${key}`, () => { const v = X.v(id, key), a = X.from(key), e = R.measures(key).e, s = []; for (let i = a; i <= e; i++) if (fin(v[i])) s.push(v[i]); s.sort((p, q) => p - q); const n = s.length; return (x) => { if (!fin(x) || !n) return NaN; let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < x) lo = m + 1; else hi = m; } let up = lo; hi = n; while (up < hi) { const m = (up + hi) >> 1; if (s[m] <= x) up = m + 1; else hi = m; } return (lo + up) / 2 / n; }; });
  X.around = (key) => memo('around:' + key, () => {
    const bs = X.bears(key), e = R.measures(key).e, at = { peak: bs.map(b => b.pk), low: bs.filter(b => !b.ongoing).map(b => b.tr) };
    return { peaks: at.peak.length, lows: at.low.length, rows: X.VARS.map(id => { const v = X.v(id, key), f = X.pctl(id, key), o = { id, now: f(v[e]) };
      for (const w of ['peak', 'low']) { o[w] = X.OFFS.map(d => { const z = at[w].map(i => (i + d >= X.from(key) && i + d <= e ? f(v[i + d]) : NaN)).filter(fin); return z.length >= 3 ? quant(z, 0.5) : NaN; }); const z = at[w].map(i => f(v[i])).filter(fin); o[w + 'N'] = z.length; o[w + 'Hi'] = z.filter(q => q > 0.5).length; }
      return o; }) };
  });

  // ---------- which variables say the same thing ----------
  // Rank correlations of the month-end values since 1990 (the S&P 500's own trend, momentum and volatility), grouped by
  // average linkage; eff: how many independent signals the set is worth, n² / Σρ²
  X.CORR_FROM = 1990; X.CORR_CUT = 0.45;
  X.corr = () => memo('corr', () => {
    const M = X.months('SPX').filter(i => Core.year[i] >= X.CORR_FROM), ids = X.VARS, cols = ids.map(id => { const v = X.v(id, 'SPX'); return M.map(i => v[i]); }), n = ids.length, C = ids.map(() => new Float64Array(n).fill(NaN));
    for (let a = 0; a < n; a++) for (let b = a; b < n; b++) {
      const xs = [], ys = []; for (let t = 0; t < M.length; t++) if (fin(cols[a][t]) && fin(cols[b][t])) { xs.push(cols[a][t]); ys.push(cols[b][t]); } if (xs.length < 100) continue;
      C[a][b] = C[b][a] = spear(xs, ys);
    }
    let gs = ids.map((_, a) => [a]); const link = (g, h) => { let s = 0; for (const a of g) for (const b of h) s += fin(C[a][b]) ? Math.abs(C[a][b]) : 0; return s / (g.length * h.length); };
    for (;;) { let bi = -1, bj = -1, best = X.CORR_CUT; for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) { const l = link(gs[i], gs[j]); if (l > best) { best = l; bi = i; bj = j; } } if (bi < 0) break; gs[bi] = gs[bi].concat(gs[bj]); gs.splice(bj, 1); }
    gs = gs.sort((g, h) => h.length - g.length || g[0] - h[0]); let ss = 0; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) ss += fin(C[a][b]) ? C[a][b] ** 2 : 0;
    return { ids, C, groups: gs.map(g => g.map(a => ids[a])), eff: n * n / ss, n, months: M.length };
  });

  // ---------- six ways to call a bull or a bear market ----------
  // Each gives bull (1) or bear (0) every session from what was known then. rule: the tab's phases (bear from the bear
  // line until 20% off the low); filter: up FILT[0] from a low / down FILT[1] from a high (Lunde and Timmermann); ma200;
  // cross: the 50-day against the 200-day average; mom: the sign of the 12-month change (with the 1-month change: the
  // four states of Goulding, Harvey and Mazzoleni); ms: a two-state Markov-switching model of weekly returns (Hamilton),
  // refitted every January on the data to then. Judged against the bear markets as dated afterwards.
  X.METHODS = ['rule', 'filter', 'ma200', 'cross', 'mom', 'ms'];
  X.FILT = { SPX: [0.20, 0.15], NDX: [0.20, 0.15], SOX: [0.30, 0.225] };
  // EM for two normal states with different means and spreads; state 1 has the larger spread. Returns {mu, sg, P, pi}.
  X.msFit = function (r, n, th, iter) {
    let mu, sg, P, pi; if (th) ({ mu, sg, P, pi } = th); else { let m = 0, s = 0; for (let t = 0; t < n; t++) m += r[t]; m /= n; for (let t = 0; t < n; t++) s += (r[t] - m) ** 2; s = Math.sqrt(s / n); mu = [m + 0.2 * s, m - 0.3 * s]; sg = [0.7 * s, 1.6 * s]; P = [[0.97, 0.03], [0.06, 0.94]]; pi = [0.7, 0.3]; }
    const a = new Float64Array(2 * n), f = new Float64Array(2 * n), c = new Float64Array(n), g = new Float64Array(2 * n);
    for (let it = 0; it < iter; it++) {
      let p0 = pi[0], p1 = pi[1];
      for (let t = 0; t < n; t++) { const f0 = Math.exp(-0.5 * ((r[t] - mu[0]) / sg[0]) ** 2) / sg[0], f1 = Math.exp(-0.5 * ((r[t] - mu[1]) / sg[1]) ** 2) / sg[1], q0 = p0 * f0, q1 = p1 * f1, z = q0 + q1 || 1e-300; f[2 * t] = f0; f[2 * t + 1] = f1; c[t] = z; const a0 = q0 / z, a1 = q1 / z; a[2 * t] = a0; a[2 * t + 1] = a1; p0 = a0 * P[0][0] + a1 * P[1][0]; p1 = a0 * P[0][1] + a1 * P[1][1]; }
      let b0 = 1, b1 = 1, x00 = 0, x01 = 0, x10 = 0, x11 = 0; g[2 * n - 2] = a[2 * n - 2]; g[2 * n - 1] = a[2 * n - 1];
      for (let t = n - 2; t >= 0; t--) { const z0 = f[2 * t + 2] * b0 / c[t + 1], z1 = f[2 * t + 3] * b1 / c[t + 1], a0 = a[2 * t], a1 = a[2 * t + 1]; x00 += a0 * P[0][0] * z0; x01 += a0 * P[0][1] * z1; x10 += a1 * P[1][0] * z0; x11 += a1 * P[1][1] * z1; b0 = P[0][0] * z0 + P[0][1] * z1; b1 = P[1][0] * z0 + P[1][1] * z1; g[2 * t] = a0 * b0; g[2 * t + 1] = a1 * b1; }
      let w0 = 0, w1 = 0, m0 = 0, m1 = 0; for (let t = 0; t < n; t++) { w0 += g[2 * t]; w1 += g[2 * t + 1]; m0 += g[2 * t] * r[t]; m1 += g[2 * t + 1] * r[t]; } m0 /= w0; m1 /= w1; let s0 = 0, s1 = 0; for (let t = 0; t < n; t++) { s0 += g[2 * t] * (r[t] - m0) ** 2; s1 += g[2 * t + 1] * (r[t] - m1) ** 2; }
      mu = [m0, m1]; sg = [Math.sqrt(s0 / w0), Math.sqrt(s1 / w1)]; P = [[x00 / (x00 + x01), x01 / (x00 + x01)], [x10 / (x10 + x11), x11 / (x10 + x11)]]; pi = [g[0], g[1]];
    }
    return sg[0] <= sg[1] ? { mu, sg, P, pi } : { mu: [mu[1], mu[0]], sg: [sg[1], sg[0]], P: [[P[1][1], P[1][0]], [P[0][1], P[0][0]]], pi: [pi[1], pi[0]] };
  };
  // the probability of the turbulent, falling state after each finished week, by the parameters known that January
  X.ms = (key) => memo('ms:' + key, () => {
    const v = R.A[key].sig, m = R.measures(key), a = X.from(key), wk = [], W = (i) => Math.floor((Core.days[i] + 3) / 7);
    for (let i = a; i <= m.e; i++) if (i < m.e ? W(i + 1) !== W(i) : (Core.days[i] + 3) % 7 === 4) wk.push(i);
    const n = wk.length - 1, r = new Float64Array(n); for (let t = 0; t < n; t++) r[t] = Math.log(v[wk[t + 1]] / v[wk[t]]);
    const p = blank(), need = (key === 'SPX' ? 10 : 6) * 52; let th = null, t = need; if (n <= need) return { p, th };
    while (t < n) {
      const y = Core.year[wk[t + 1]]; let u = t; while (u < n && Core.year[wk[u + 1]] === y) u++;
      th = X.msFit(r, t, th, th ? 10 : 80); let p0 = th.pi[0], p1 = th.pi[1];
      for (let s = 0; s < u; s++) { const q0 = p0 * Math.exp(-0.5 * ((r[s] - th.mu[0]) / th.sg[0]) ** 2) / th.sg[0], q1 = p1 * Math.exp(-0.5 * ((r[s] - th.mu[1]) / th.sg[1]) ** 2) / th.sg[1], z = q0 + q1 || 1e-300, a0 = q0 / z, a1 = q1 / z; if (s >= t) { const to = s + 2 <= n ? wk[s + 2] - 1 : m.e; for (let i = wk[s + 1]; i <= to; i++) p[i] = a1; } p0 = a0 * th.P[0][0] + a1 * th.P[1][0]; p1 = a0 * th.P[0][1] + a1 * th.P[1][1]; }
      t = u;
    }
    return { p, th };
  });
  // the filter day by day: its call and the extreme it measures from
  const filt = (key) => memo('filt:' + key, () => {
    const m = R.measures(key), v = m.v, [u, d] = X.FILT[key], s = new Int8Array(Core.N).fill(-1), at = new Int32Array(Core.N).fill(-1); let q = 1, k = X.from(key);
    for (let i = k; i <= m.e; i++) { if (q ? v[i] > v[k] : v[i] < v[k]) k = i; else if (q ? v[i] <= v[k] * (1 - d) : v[i] >= v[k] * (1 + u)) { q = 1 - q; k = i; } s[i] = q; at[i] = k; }
    return { s, at };
  });
  X.method = (key, id) => memo(`method:${key}:${id}`, () => {
    const o = new Int8Array(Core.N).fill(-1), m = R.measures(key), v = m.v, a = X.from(key), e = m.e;
    if (id === 'rule') { const ph = R.cycle(key).ph; for (let i = a; i <= e; i++) o[i] = ph[i] === 3 ? 0 : 1; }
    if (id === 'filter') o.set(filt(key).s);
    if (id === 'ma200') for (let i = a; i <= e; i++) if (fin(m.sma[i])) o[i] = v[i] >= m.sma[i] ? 1 : 0;
    if (id === 'cross') { const s5 = sma(key, 50); for (let i = a; i <= e; i++) if (fin(m.sma[i])) o[i] = s5[i] >= m.sma[i] ? 1 : 0; }
    if (id === 'mom') for (let i = a; i <= e; i++) if (fin(m.mom[i])) o[i] = m.mom[i] >= 0 ? 1 : 0;
    if (id === 'ms') { const p = X.ms(key).p; for (let i = a; i <= e; i++) if (fin(p[i])) o[i] = p[i] < 0.5 ? 1 : 0; }
    return o;
  });
  // How far a method is from changing its call after session i (default: today). to: the new call; level: the next close it
  // turns on (at or above it to bull; below it to bear, the two rules at it as well), dist: that level against the last
  // close; due: it turns unless the index moves past the level; flat: the sessions until it turns if the index stays where
  // it is (−1: not within FLAT). The Markov model reads whole weeks: weeks: calm weeks (the calm state's average) until it
  // says bull; drop: the fall within one week that makes it say bear. near: a small step, or a few sessions, away.
  X.FLAT = 60; X.NEAR = 0.03;
  X.flip = function (key, id, i) {
    const m = R.measures(key), v = m.v; if (i == null) i = m.e; const now = X.method(key, id)[i]; if (!(now >= 0)) return null;
    const z = { id, now, to: 1 - now, level: NaN, dist: NaN, due: false, flat: -1, weeks: -1, drop: NaN, near: false }, p = v[i];
    if (id === 'ms') {
      const M = X.ms(key), th = M.th; if (!th || i !== m.e) return z;
      const next = (a1, r) => { const f = (k) => Math.exp(-0.5 * ((r - th.mu[k]) / th.sg[k]) ** 2) / th.sg[k], q0 = ((1 - a1) * th.P[0][0] + a1 * th.P[1][0]) * f(0), q1 = ((1 - a1) * th.P[0][1] + a1 * th.P[1][1]) * f(1); return q1 / (q0 + q1 || 1e-300); };
      if (now === 0) { let a1 = M.p[i]; for (let w = 1; w <= 26; w++) { a1 = next(a1, th.mu[0]); if (a1 < 0.5) { z.weeks = w; break; } } z.near = z.weeks === 1; }
      else { for (let r = 0; r > -0.3; r -= 0.001) if (next(M.p[i], Math.log(1 + r)) >= 0.5) { z.drop = r; break; } z.near = z.drop > -X.NEAR; }
      return z;
    }
    const sum = (n) => { let t = 0; for (let j = i - n + 1; j <= i; j++) t += v[j]; return t; }; // the last n closes
    if (id === 'rule') { const C = R.cycle(key), P = v[C.PK[i]], lo = v[C.LO[i]], bear = R.LINES[key].bear; z.level = lo / P - 1 > -bear ? P * (1 - bear) : now ? lo : lo * 1.2; }
    if (id === 'filter') { const [u, d] = X.FILT[key], k = filt(key).at[i]; z.level = v[k] * (now ? 1 - d : 1 + u); }
    if (id === 'ma200') z.level = sum(199) / 199;
    if (id === 'cross') z.level = (sum(199) / 200 - sum(49) / 50) / (1 / 50 - 1 / 200);
    if (id === 'mom') z.level = v[i + 1 - 252];
    z.dist = z.level / p - 1; z.due = now ? z.level > p : z.level <= p;
    // the same close day after day: old closes leave the averages, and the close a year ago changes
    const avg = (n, j) => (j >= n ? p : (sum(n - j) + j * p) / n), say = { ma200: (j) => p >= avg(200, j), cross: (j) => avg(50, j) >= avg(200, j), mom: (j) => p >= v[i + j - 252] }[id];
    if (say) for (let j = 1; j <= X.FLAT; j++) if (say(j) !== (now === 1)) { z.flat = j; break; }
    z.near = z.due || Math.abs(z.dist) <= X.NEAR || (z.flat > 0 && z.flat <= 10);
    return z;
  };
  X.votes = (key) => memo('votes:' + key, () => {
    const v = R.A[key].sig, e = R.measures(key).e, bs = X.bears(key), st = X.bearState(key);
    const list = X.METHODS.map(id => {
      const o = X.method(key, id); let since = e; while (since > 0 && o[since - 1] === o[e]) since--;
      let n = 0, ok = 0, sw = 0; for (let i = X.from(key); i <= e; i++) { if (o[i] < 0) continue; n++; if (o[i] === 1 - st[i]) ok++; if (o[i - 1] >= 0 && o[i - 1] !== o[i]) sw++; }
      const P = [], L = []; let kP = 0, kL = 0, eP = 0, eL = 0; // e: already on the other side at the turn itself, so nothing was detected there
      for (const b of bs) {
        if (o[b.pk] < 0) continue; kP++; if (o[b.pk] === 0) eP++; else for (let i = b.pk; i <= b.tr; i++) if (o[i] === 0) { P.push([i - b.pk, v[i] / v[b.pk] - 1]); break; }
        if (!b.ongoing) { kL++; if (o[b.tr] === 1) eL++; else for (let i = b.tr; i <= e; i++) if (o[i] === 1) { L.push([i - b.tr, v[i] / v[b.tr] - 1]); break; } }
      }
      return { id, now: o[e], since, flip: X.flip(key, id), agree: ok / Math.max(1, n), sw10: sw / Math.max(1, n) * 2520, peak: { n: P.length, early: eP, of: kP, wait: quant(P.map(z => z[0]), 0.5), chg: quant(P.map(z => z[1]), 0.5) }, low: { n: L.length, early: eL, of: kL, wait: quant(L.map(z => z[0]), 0.5), chg: quant(L.map(z => z[1]), 0.5) } };
    });
    const m = R.measures(key), m1 = v[e] / v[e - 21] - 1, slow = m.mom[e] >= 0, fast = m1 >= 0;
    return { list, near: list.filter(z => z.flip && z.flip.near), bull: list.filter(z => z.now === 1).length, bear: list.filter(z => z.now === 0).length, p: X.ms(key).p[e], state: slow ? (fast ? 'bull' : 'correction') : (fast ? 'rebound' : 'bear'), m12: m.mom[e], m1 };
  });

  X.majority = (key) => { const V = X.votes(key); return V.bull >= V.bear ? 1 : 0; };

  // ---------- which phase does today look like, and can one tell? ----------
  // The phases as known afterwards: each bull market (a bear's low to the next bear's peak) in thirds, each bear market
  // (peak to low) in halves. med: the median percentile of each variable in each phase; near: the phases by distance from
  // today's percentiles. walk: the same rule used honestly — percentiles among the months so far, phases learnt only from
  // cycles already over — against the 200-day average on the same months.
  X.PH5 = ['early', 'mid', 'late', 'bear1', 'bear2'];
  X.FVARS = { SPX: ['curve18', 'labor', 'tb12', 'infl12', 'cape', 'tr', 'mom12', 'vol'], NDX: ['curve18', 'labor', 'tb12', 'infl12', 'cape', 'tr', 'mom12', 'vol', 'gz3', 'ebp'], SOX: ['curve18', 'labor', 'tb12', 'infl12', 'cape', 'tr', 'mom12', 'vol', 'gz3', 'ebp', 'chips'] };
  X.finger = (key) => memo('finger:' + key, () => {
    const ids = X.FVARS[key], M = X.months(key).filter(i => ids.every(id => fin(X.v(id, key)[i]))), D = Core.days, bs = R.episodes(key, R.LINES[key].bear, R.cycle(key).Rr).filter(z => Core.year[z.pk] >= 1945), n = M.length;
    const lab = new Int8Array(n).fill(-1), cyc = new Int16Array(n).fill(-1);
    M.forEach((i, t) => { for (let c = 0; c < bs.length; c++) { const b = bs[c], nx = bs[c + 1]; if (i > b.pk && i <= b.tr) { if (!b.ongoing) { lab[t] = D[i] <= (D[b.pk] + D[b.tr]) / 2 ? 3 : 4; cyc[t] = c; } return; } if (nx && i > b.tr && i <= nx.pk) { lab[t] = Math.min(2, Math.floor((D[i] - D[b.tr]) / (D[nx.pk] - D[b.tr] + 1) * 3)); cyc[t] = c; return; } } });
    const Q = ids.map(id => { const v = X.v(id, key), f = X.pctl(id, key); return M.map(i => f(v[i])); });
    // percentiles among the months so far
    const E = ids.map(id => { const v = X.v(id, key), s = []; return M.map(i => { const x = v[i]; let lo = 0, hi = s.length; while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < x) lo = m + 1; else hi = m; } s.splice(lo, 0, x); let up = lo; while (up < s.length && s[up] <= x) up++; return (lo + up) / 2 / s.length; }); });
    const cen = (Z, ok) => { const C = X.PH5.map(() => new Float64Array(ids.length)), k = [0, 0, 0, 0, 0]; for (let t = 0; t < n; t++) if (lab[t] >= 0 && ok(t)) { k[lab[t]]++; for (let j = 0; j < ids.length; j++) C[lab[t]][j] += Z[j][t]; } C.forEach((c, p) => { for (let j = 0; j < c.length; j++) c[j] /= k[p] || 1; }); return { C, k }; };
    const dist = (x, c) => Math.sqrt(x.reduce((s, q, j) => s + (q - c[j]) ** 2, 0)), nearest = (x, C) => { let b = 0; for (let p = 1; p < 5; p++) if (dist(x, C[p]) < dist(x, C[b])) b = p; return b; };
    const med = X.PH5.map((_, p) => ids.map((__, j) => quant(Q[j].filter((q, t) => lab[t] === p), 0.5))), all = cen(Q, () => true), e = R.measures(key).e, today = ids.map(id => X.pctl(id, key)(X.v(id, key)[e])), okNow = today.every(fin);
    const near = okNow ? X.PH5.map((ph, p) => ({ ph, d: dist(today, all.C[p]) })).sort((a, b) => a.d - b.d) : [];
    // walk forward: a month is judged with the cycles before its own
    const tr = X.v('tr', key), calls = []; let c0 = -1, W = null;
    for (let t = 0; t < n; t++) { if (lab[t] < 0) continue; if (cyc[t] !== c0) { c0 = cyc[t]; W = cen(E, (u) => cyc[u] < c0); W.ok = W.k.every(k => k >= 3) && new Set(Array.from(cyc).filter((c, u) => lab[u] >= 0 && c < c0)).size >= 3; } if (!W.ok) continue; calls.push([lab[t], nearest(E.map(z => z[t]), W.C), tr[M[t]] < 0 ? 1 : 0]); }
    const share = (f, g) => { const z = calls.filter(f); return z.length ? z.filter(g).length / z.length : NaN; }, bear = (c) => c[0] >= 3, bull = (c) => c[0] < 3, top = near.length ? X.PH5.indexOf(near[0].ph) : -1, said = calls.filter(c => c[1] === top);
    return { ids, med, today, near, months: lab.filter(z => z >= 0).length, walk: { n: calls.length, five: share(() => true, c => c[0] === c[1]), bear: share(bear, c => c[1] >= 3), bull: share(bull, c => c[1] < 3), maBear: share(bear, c => c[2]), maBull: share(bull, c => !c[2]), said: said.length, was: X.PH5.map((_, p) => (said.length ? said.filter(c => c[0] === p).length / said.length : NaN)) } };
  });

  // ---------- the three indices' turns against each other ----------
  // For each S&P 500 fall that reached its correction line since the semiconductor index has a year of history: how many
  // sessions before (−) or after (+) the S&P 500's peak and low the other index had its highest close (within 126
  // sessions, up to the low) and its lowest close
  X.turns = (other) => memo('turns:' + other, () => {
    const sx = R.measures('SOX'); if (!sx || !R.A[other]) return null; const a = R.A.SPX.sig, b = R.A[other].sig, W = 126, e = Core.N - 1, C = R.cycle('SPX'), P = R.position('SPX'), Ln = R.LINES.SPX, eps = R.conversion('SPX').eps.filter(z => z.pk >= sx.s + 126).map(z => ({ pk: z.pk, tr: z.tr, depth: z.depth, now: false }));
    if (P.mdd <= -Ln.corr) eps.push({ pk: C.PK[e], tr: C.LO[e], depth: P.mdd, now: true });
    const rows = eps.map(z => { let p = Math.max(0, z.pk - W), l = z.pk; for (let i = p; i <= Math.min(z.pk + W, z.tr); i++) if (b[i] > b[p]) p = i; l = Math.max(z.pk, z.tr - W); for (let i = l; i <= Math.min(e, z.tr + W); i++) if (b[i] < b[l]) l = i; return Object.assign(z, { p: p - z.pk, l: l - z.tr }); });
    const f = rows.filter(z => !z.now), sum = (k) => ({ med: quant(f.map(z => z[k]), 0.5), before: f.filter(z => z[k] < -2).length, same: f.filter(z => Math.abs(z[k]) <= 2).length, after: f.filter(z => z[k] > 2).length });
    return { rows, n: f.length, peak: sum('p'), low: sum('l') };
  });
  // Is a fall in semiconductors first a warning? Month ends with the S&P 500 within 5% of its cycle high: the chance that
  // it falls 10% within 12 months when semiconductors are at least at their correction line, and when they are not
  X.soxFirst = () => memo('soxFirst', () => {
    if (!R.A.SOX) return null; const cs = R.cycle('SPX'), cx = R.cycle('SOX'), a = R.A.SPX.sig, b = R.A.SOX.sig, fl = X.fwdLow('SPX', 252), g = [[0, 0], [0, 0]], e = Core.N - 1, dd = (C, v, i) => v[i] / v[C.PK[i]] - 1;
    for (const i of X.months('SOX')) { if (!fin(fl[i]) || dd(cs, a, i) <= -0.05) continue; const q = g[dd(cx, b, i) <= -R.LINES.SOX.corr ? 1 : 0]; q[0]++; if (fl[i] <= -0.1) q[1]++; }
    return { on: g[1][1] / g[1][0], nOn: g[1][0], off: g[0][1] / g[0][0], nOff: g[0][0], now: dd(cs, a, e) > -0.05 && dd(cx, b, e) <= -R.LINES.SOX.corr };
  });

  // ---------- after a run-up ----------
  // Greenwood, Shleifer and You (2019) on industries: the more an industry has beaten the market over two years, the
  // likelier a crash (a fall of 40% or more within the next two). The same on the semiconductor index: its two-year total
  // return less the S&P 500's at each month end; for each range, how many month ends (those with two years after them), in
  // how many stretches (joined within six months), the share followed by a fall of 40% from some later close within 504
  // sessions, and the median return over them. eps: the stretches with 100 points or more of both.
  X.RUN_BINS = [[-Infinity, 0], [0, 0.5], [0.5, 1], [1, Infinity]]; X.CRASH = 0.4;
  X.runup = () => memo('runup', () => {
    const a = R.A.SOX, b = R.A.SPX, W = 504; if (!a) return null; const e = Math.min(a.e, b.e), raw = (i) => a.out[i] / a.out[i - W] - 1, net = (i) => raw(i) - (b.out[i] / b.out[i - W] - 1), M = []; for (let i = a.s + W; i < e; i++) if (Core.month[i + 1] !== Core.month[i]) M.push(i);
    const worst = (i) => { let hi = a.out[i], m = 0; for (let j = i; j <= Math.min(e, i + W); j++) { if (a.out[j] > hi) hi = a.out[j]; m = Math.min(m, a.out[j] / hi - 1); } return m; };
    const bins = X.RUN_BINS.map(([lo, hi]) => { const z = M.filter(i => i + W <= e && net(i) >= lo && net(i) < hi); let runs = 0, p = -99; for (const i of z) { const k = R.mkOf(i); if (k - p > 6) runs++; p = k; } return { lo, hi, n: z.length, runs, crash: z.length ? z.filter(i => worst(i) <= -X.CRASH).length / z.length : NaN, med: quant(z.map(i => a.out[i + W] / a.out[i] - 1), 0.5) }; });
    const eps = []; for (const i of M) if (net(i) >= 1 && raw(i) >= 1) { const l = eps[eps.length - 1]; if (l && R.mkOf(i) - R.mkOf(l.b) <= 6) l.b = i; else eps.push({ a: i, b: i }); }
    for (const z of eps) { z.net = net(z.a); z.worst = worst(z.a); let hi = a.out[z.a]; for (let j = z.a; j <= Math.min(e, z.a + W); j++) if (a.out[j] > hi) hi = a.out[j]; z.more = hi / a.out[z.a] - 1; z.open = z.a + W > e; }
    return { pts: M.map(i => [i, net(i)]).concat([[e, net(e)]]), bins, eps, net: net(e), raw: raw(e), now: X.RUN_BINS.findIndex(([lo, hi]) => net(e) >= lo && net(e) < hi) };
  });

  R.rel = X;
  if (node) module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
