/* ============================================================
   Regime view — the bull/bear dashboard
   Today's readings for the S&P 500, the Nasdaq-100 and the PHLX Semiconductor index; the structural-bear alerts; the
   leverage dial for TQQQ and SOXL; the indicators of seven layers with what followed each of them in the past (on this
   site's data, with intervals); the bear-market templates; the semiconductor cycle; the hand-kept watchlist; methods.
   How the variables relate, and the signals of a turn: assets/js/views/regime-relate.js (which adds its sections here).
   Calculations: assets/js/regime.js and relate.js. Data: data/regime-data.js (scripts/update-regime.js) and data/manual.js.
   ============================================================ */
(function (root) {
  'use strict';
  const { U, I18N, Core, App, Regime: R } = root;
  const t = (k, v) => I18N.t(k, v); const L = (o) => (o && typeof o === 'object' && ('zh' in o || 'en' in o) ? I18N.L(o) : o);
  const h = U.h; const zh = () => I18N.lang === 'zh';
  const fin = (x) => typeof x === 'number' && isFinite(x);
  const RS = Object.assign({ page: 'now', pathsF: 'ix', stressF: 'TQ3', stressH: 63, pos: 'NDX', h: 252, fall: 0.2, dialFund: 'TQ3', dialPer: 'all', g: 'since2010', f3: 'TQ3', f3px: '', semiH: 252, second: 'curveInv18', upD: 'corr' }, U.store.get('regime', {}));
  const save = () => U.store.set('regime', RS);
  const OPEN = new Set(); // indicator cards left open, kept across re-renders
  const V = {};
  const b = (s) => '<b>' + U.esc(String(s)) + '</b>';
  const take = (html) => h('div', { class: 'takeaway', html });
  const SEP = () => (zh() ? '；' : '; ');
  const pp = (x, d = 2) => { if (!fin(x)) return '—'; const r = +x.toFixed(d); return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toFixed(d); }; // no "+0.00"
  const pct = (x, d = 1, sign) => { if (fin(x) && Math.abs(x) < 0.5 * Math.pow(10, -d - 2)) x = 0; return U.pct(x, d, sign); };
  const mddTxt = (x) => pct(x, x < -0.99 ? 1 : 0);
  const last = () => Core.N - 1;
  const iso = (i) => (i >= 0 ? Core.iso(i) : '—');
  const dayIso = (dn) => Core.isoOf(dn);
  const ts = (i) => Core.days[i] * 864e5;
  const mts = (k) => Date.UTC(Math.floor(k / 12), k % 12, 15);
  const legendOpt = (tk) => ({ top: 0, left: 0, right: 0, type: (root.innerWidth || 1200) < 640 ? 'scroll' : 'plain', icon: 'roundRect', itemWidth: 12, itemHeight: 8, textStyle: { color: tk.ink2, fontSize: 11.5 }, pageIconColor: tk.ink2, pageIconInactiveColor: tk.ruleStrong, pageTextStyle: { color: tk.muted, fontSize: 11 } });

  const NAMES = {
    SPX: { zh: '标普500', en: 'S&P 500' }, NDX: { zh: '纳指100', en: 'Nasdaq-100' }, SOX: { zh: '费城半导体', en: 'PHLX Semiconductor' },
    TQ3: { zh: 'TQQQ*（3 倍纳指）', en: 'TQQQ* (3× Nasdaq-100)' }, SX3: { zh: 'SOXL*（3 倍费半）', en: 'SOXL* (3× semiconductors)' },
  };
  const FUND = { TQ3: 'TQQQ', SX3: 'SOXL' };
  const nm = (k) => L(NAMES[k]);
  const sales = (bn) => (fin(bn) ? (zh() ? Math.round(bn * 10).toLocaleString('en-US') + ' 亿美元' : '$' + bn.toFixed(1) + 'B') : '—');

  // ---------- small parts ----------
  function chip(state, labels) {
    const cls = state === 1 ? 'on' : state === 0 ? 'off' : 'na';
    const txt = state === 1 ? (labels ? L(labels.on) : (zh() ? '亮灯' : 'On')) : state === 0 ? (labels ? L(labels.off) : (zh() ? '未亮' : 'Off')) : (zh() ? '无数据' : 'No data');
    return h('span', { class: 'rg-state ' + cls }, txt);
  }
  // what this site's data say of an on/off indicator, for the index picked (X.verdicts in assets/js/relate.js)
  const SAY = { yes: { zh: '经得起检验', en: 'Stands up' }, hint: { zh: '有线索', en: 'A hint' }, no: { zh: '看不出区别', en: 'No clear difference' }, rev: { zh: '历史相反', en: 'The opposite' }, few: { zh: '样本太少', en: 'Too few cases' }, na: { zh: '没有历史可查', en: 'No history here' } };
  const sayChip = (say) => h('span', { class: 'rg-say s-' + say }, L(SAY[say]));
  const verdict = (id) => (R.A[RS.pos] && R.rel.verdicts(RS.pos)[id]) || { say: 'na', p: NaN, k: 0 };
  // on against off for each index, e.g. "S&P 500 23% against 10%", and which of them pass the test
  const duo = (id, f) => ['SPX', 'NDX', 'SOX'].map(k => { const c = R.A[k] ? R.cond(R.state(id), k, 252) : null; return c && c.on.n && c.off.n ? `${nm(k)} ${f(c.on)}${zh() ? ' 对 ' : ' against '}${f(c.off)}` : null; }).filter(Boolean).join(zh() ? '、' : ', ');
  const passes = (id) => { const ks = ['SPX', 'NDX', 'SOX'].filter(k => R.A[k]), g = ks.filter(k => (R.rel.verdicts(k)[id] || {}).say === 'yes'), n = ks.map(k => (R.rel.verdicts(k)[id] || {}).k || 0), lo = Math.min(...n), hi = Math.max(...n), span = lo === hi ? String(lo) : `${lo}–${hi}`;
    return g.length === ks.length ? { zh: `三个指数上都经得起检验（亮过 ${span} 段）`, en: `it stands up to testing on all three (${span} stretches on)` } : g.length ? { zh: `只有${g.map(nm).join('、')}上经得起检验（亮过 ${span} 段）`, en: `it stands up to testing only on ${g.map(nm).join(' and ')} (${span} stretches on)` } : { zh: `但只亮过 ${span} 段，还分不清是不是碰巧`, en: `but it has been on in only ${span} stretches, too few to rule out luck` }; };
  const SAY_NOTE = () => ({ zh: `标签按 ${nm(RS.pos)} 算：风险类指标看亮灯之后 12 个月内大跌是否更常见，恐慌类（VIX、波动）看之后一年回报是否更高。“经得起检验”：把日历整体平移、碰巧出现这么大差别的概率，按指标个数校正后仍低于 10%；“有线索”：校正前低于 10%；“样本太少”：亮过不到 ${R.rel.MIN_K} 段（相隔一年以上算一段）。`, en: `The labels are for ${nm(RS.pos)}: for risk signs, whether a deep fall within 12 months was more common after they were on; for signs of panic (VIX, volatility), whether the next year returned more. “Stands up”: the chance of so large a difference by luck, found by shifting the calendar, stays below 10% after adjusting for the number of indicators; “a hint”: below 10% only before that; “too few cases”: on in fewer than ${R.rel.MIN_K} stretches (a year or more apart).` });
  const levelName = (lv) => (lv >= 2 ? (zh() ? '红色' : 'Red') : lv === 1 ? (zh() ? '黄色' : 'Yellow') : (zh() ? '绿色' : 'Green'));
  function card(id, title, sub, ...body) {
    return h('section', { class: 'card study', id }, h('div', { class: 'card-head' }, h('h3', null, L(title)), sub ? h('span', { class: 'sub' }, L(sub)) : null), ...body);
  }
  const noteP = (o) => h('p', { class: 'note' }, L(o));
  // open one of the tab's pages at a section (or an indicator's card, opened)
  function openAt(page, id) {
    const y = root.scrollY; RS.page = page; save();
    if (App.current === 'regime') App.renderView('regime'); else { App.rendered.regime = false; App.show('regime', { noHash: true, noScroll: true }); }
    App.mark(y);
    setTimeout(() => { const el = document.getElementById(id); if (!el) return; if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
  }
  const volPctl = (key, v) => { // share of days since 2010 with a lower 20-day volatility
    const x = R.measures(key); if (!x || !fin(v)) return NaN; const a = Core.idxOnOrAfter(Core.parseISO('2010-01-04'));
    let n = 0, lo = 0; for (let i = Math.max(a, x.s); i <= x.e; i++) if (fin(x.vol[i])) { n++; if (x.vol[i] < v) lo++; }
    return n ? lo / n : NaN;
  };

  // ---------- the indicators ----------
  // id: the state in Regime.state; layer; now(): {text, date, extra};
  // series(): {pts: [[ms, value]], unit: 'pct'|'pp'|'x'|'num', thr: [values], name}; what / why / caveat; refs
  const REFS = {
    nyfed: ['New York Fed: The Yield Curve as a Leading Indicator', 'https://www.newyorkfed.org/research/capital_markets/ycfaq'],
    es: ['Engstrom & Sharpe (2019), FAJ', 'https://www.federalreserve.gov/econres/feds/the-near-term-forward-yield-spread-as-a-leading-indicator-a-less-distorted-mirror.htm'],
    sahm: ['Sahm (2019), Hamilton Project', 'https://www.hamiltonproject.org/publication/policy-proposal/direct-stimulus-payments-to-individuals/'],
    gtt: ['Philosophical Economics: growth–trend timing', 'https://www.philosophicaleconomics.com/?p=7644'],
    ebp: ['Federal Reserve FEDS Note (2016): recession risk and the EBP', 'https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.htm'],
    nfci: ['Chicago Fed: NFCI revisions (2020)', 'https://www.chicagofed.org/publications/blogs/chicago-fed-insights/2020/nfci-revisions'],
    gwz: ['Goyal, Welch & Zafirov (2024), RFS', 'https://econpapers.repec.org/RePEc:oup:rfinst:v:37:y:2024:i:11:p:3490-3557'],
    faber: ['Faber (2007), A Quantitative Approach to Tactical Asset Allocation', 'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=962461'],
    gb: ['Gayed & Bilello (2016), Leverage for the Long Run', 'https://www.cxoadvisory.com/volatility-effects/leveraging-the-u-s-stock-market-based-on-sma-rules/'],
    mm: ['Moreira & Muir (2017), Volatility-Managed Portfolios', 'https://www.nber.org/papers/w22208'],
    harvey: ['Harvey et al. (2018), The Impact of Volatility Targeting', 'https://people.duke.edu/~charvey/Research/Published_Papers/P135_The_impact_of.pdf'],
    az: ['Avellaneda & Zhang (2010), leveraged ETF returns', 'https://math.nyu.edu/~avellane/LeveragedETF20090515.pdf'],
    shiller: ['Shiller: online data (CAPE)', 'https://shillerdata.com/'],
    wsts: ['WSTS: historical billings report', 'https://www.wsts.org/67/Historical-Billings-Report'],
    claims: ['U.S. Department of Labor: weekly claims', 'https://oui.doleta.gov/unemploy/claims.asp'],
    cgp: ['Chava, Gallmeyer & Park (2015), Journal of Monetary Economics', 'https://econpapers.repec.org/RePEc:eee:moneco:v:74:y:2015:i:c:p:117-132'],
    sloos: ['Federal Reserve: Senior Loan Officer Opinion Survey', 'https://www.federalreserve.gov/data/sloos.htm'],
    cp: ['FRED: corporate profits after tax (BEA)', 'https://fred.stlouisfed.org/series/CP'],
    umich: ['FRED: consumer sentiment (University of Michigan)', 'https://fred.stlouisfed.org/series/UMCSENT'],
    schaeffer: ["Schaeffer's (2016): VIX/VXV above 1", 'https://www.schaeffersresearch.com/content/analysis/2016/01/07/is-it-time-to-hit-the-bunkers'],
  };
  const lastOf = (K, i) => { i = i == null ? last() : i; return { v: K.v[i], k: K.mk ? K.mk[i] : K.d[i] }; };
  const ratioPts = (r) => { const pts = []; if (r) for (let i = r.s; i <= r.e; i++) if (fin(r.v[i])) pts.push([ts(i), r.v[i]]); return pts; };
  const dailyPts = (arr, s, e, f) => { const pts = []; for (let i = s; i <= e; i++) { const y = f ? f(i) : arr[i]; if (fin(y)) pts.push([ts(i), y]); } return pts; };
  const monthPts = (M) => { const pts = []; if (M) M.v.forEach((y, j) => { if (fin(y)) pts.push([mts(M.k0 + j), y]); }); return pts; };

  const quarterPts = (Q) => { const pts = []; if (Q) Q.v.forEach((y, j) => { if (fin(y)) pts.push([mts(Q.k0 + 3 * j), y]); }); return pts; };
  const quarterOf = (k) => (k >= 0 ? `${Math.floor(k / 12)} Q${Math.floor(k % 12 / 3) + 1}` : '—');
  // with the index below its 200-day average: how often a deep fall followed within a year with a sign on against off
  const below = (id) => ['SPX', 'NDX', 'SOX'].map(k => { const c = R.A[k] ? R.rel.pair(k, id, 252).cells : null; return c && c[0].n && c[1].n ? `${nm(k)} ${pct(c[0].deep, 0)}${zh() ? ' 对 ' : ' against '}${pct(c[1].deep, 0)}` : null; }).filter(Boolean).join(zh() ? '、' : ', ');

  const IND = [
    // ---- A: recession ----
    { id: 'curveInv18', layer: 'A', name: { zh: '收益率曲线：18 个月内曾倒挂', en: 'Yield curve: inverted within 18 months' },
      now: () => { const c = R.curve(); if (!c) return null; const x = lastOf(c.K); return { text: (zh() ? '10年−3个月 ' : '10y–3m ') + pp(x.v) + (zh() ? ' 个百分点；纽约联储模型 12 个月衰退概率 ' : ' pp; New York Fed model, 12-month recession probability ') + pct(R.nyfedProb(x.v), 0), date: R.mkIso(x.k) }; },
      series: () => { const c = R.curve(); return c && { pts: monthPts(c.M), unit: 'pp', thr: [0], name: zh() ? '10 年期减 3 个月（个百分点）' : '10-year minus 3-month (pp)' }; },
      what: { zh: '10 年期国债收益率月均值减 3 个月国库券利率月均值，月末之后才算已知。亮灯：最近 18 个月里有任何一个月为负。纽约联储用同一个利差的概率模型估计 12 个月内的衰退概率。', en: 'The 10-year Treasury yield less the 3-month bill rate, monthly averages, known once the month is over. On: any of the last 18 months was negative. The New York Fed turns the same spread into a 12-month recession probability.' },
      whyFn: () => { const P = passes('curveInv18'), d = duo('curveInv18', (c) => pct(c.deep, 0)); return { zh: `倒挂期间股市常常还在涨，麻烦多在倒挂结束之后：所以看“曾倒挂”而不是“正在倒挂”。之后 12 个月内大跌的比例，亮灯对未亮：${d}；${P.zh}。它在见顶之前有用；到了跌破回调线的那一刻，就和其他变量一样分不出深浅。2022–24 年倒挂约 25 个月而没有衰退；2022 年的熊市在倒挂之前就开始了。`, en: `Stocks often keep rising while the curve is inverted; the trouble tends to come after it un-inverts, hence “inverted within 18 months”. A deep fall within 12 months, on against off: ${d}; ${P.en}. It helps before a top; on the day a fall reaches the correction line it cannot tell deep from shallow, like every other variable here. 2022–24 saw some 25 months of inversion and no recession, and the 2022 bear market began before the curve inverted.` }; },
      refs: ['nyfed'] },
    { id: 'ntfsNeg', layer: 'A', name: { zh: '近端远期利差为负', en: 'Near-term forward spread below zero' },
      now: () => { const c = R.ntfs(); if (!c) return null; const x = lastOf(c.K); return { text: pp(x.v) + (zh() ? ' 个百分点' : ' pp'), date: R.mkIso(x.k) }; },
      series: () => { const c = R.ntfs(); return c && { pts: monthPts(c.M), unit: 'pp', thr: [0], name: zh() ? '近端远期利差（个百分点）' : 'Near-term forward spread (pp)' }; },
      what: { zh: '用美国财政部 1 年和 2 年期收益率算出的 1→2 年远期利率，减去 3 个月期收益率（月均，1990 年起）。Engstrom 与 Sharpe 用的是 6 个季度后的远期利率，这里是近似。', en: 'The 1-to-2-year forward rate implied by Treasury 1- and 2-year yields, less the 3-month yield (monthly averages, from 1990). Engstrom and Sharpe use the six-quarter-ahead forward rate; this is an approximation.' },
      why: { zh: '为负表示市场在定价美联储将在未来一年半内降息，通常是因为预期经济转弱。研究显示它比长端利差更能预测衰退。', en: 'Below zero means markets price Fed cuts within about eighteen months, usually because they expect the economy to weaken. Research finds it predicts recessions better than the long-term spread.' },
      refs: ['es'] },
    { id: 'unemp', layer: 'A', name: { zh: '失业率上行（萨姆规则或 3 个月均值高于 12 个月均值）', en: 'Unemployment rising (Sahm rule, or 3-month average above the 12-month)' },
      now: () => { const u = R.unemp(); if (!u) return null; const i = last(), k = u.KU.mk[i]; return { text: (zh() ? '失业率 ' : 'Unemployment ') + U.num(u.KU.v[i], 1) + '%' + SEP() + (zh() ? '萨姆读数 ' : 'Sahm ') + pp(u.KS.v[i], 2) + SEP() + (zh() ? '3月均−12月均 ' : '3-mo − 12-mo avg ') + pp(u.KT.v[i], 2), date: R.mkIso(k) }; },
      series: () => { const u = R.unemp(); return u && { pts: monthPts(u.sahm), unit: 'pp', thr: [0.5], name: zh() ? '萨姆读数（个百分点）' : 'Sahm reading (pp)' }; },
      what: { zh: '美国劳工统计局失业率（月度，次月第一个周五发布，按次月 8 日起已知）。亮灯：萨姆读数 ≥ 0.5，或失业率 3 个月均值高于 12 个月均值。', en: 'The BLS unemployment rate (monthly, out on the first Friday of the next month: known from the 8th). On: the Sahm reading at least 0.5, or the 3-month average above the 12-month average.' },
      whyFn: () => { const z = R.rel.leadLag('SPX').find(q => q.id === 'labor'), m = z && z.best < 0 ? -z.best : 0; return { zh: `失业率上行是衰退最可靠的同步信号，也是“均线 + 宏观过滤”趋势规则里最常用的过滤器。但对股市来说它偏晚：${m ? `在标普的记录里，它和熊市的联系要在约 ${m} 个月之后才最强，等它好转再行动，低点往往早已过去。` : ''}2024 年萨姆规则触发而没有衰退（劳动力供给上升抬高了失业率）。`, en: `Rising unemployment is the most reliable coincident sign of recession, and the usual filter in trend-plus-macro rules. For stocks it comes late: ${m ? `in the S&P 500’s record its link with bear markets is strongest about ${m} months afterwards, and by the time it improves the low has often long passed. ` : ''}In 2024 the Sahm rule triggered without a recession (more labor supply lifted unemployment).` }; },
      caveat: { zh: '用的是修订后的数据。', en: 'Revised data.' }, refs: ['sahm', 'gtt'] },
    { id: 'claims', layer: 'A', name: { zh: '初请失业金同比 ≥ 15%', en: 'Initial claims up 15% or more from a year earlier' },
      now: () => { const c = R.claims(); if (!c) return null; const i = last(), x = c.K.v[i], d = c.K.d[i]; return { text: (zh() ? '4 周均值同比 ' : '4-week average vs a year earlier ') + pct(x, 1, true), date: d >= 0 ? dayIso(d) : '—' }; },
      series: () => { const c = R.claims(); return c && { pts: c.yoy.map(z => [z[0] * 864e5, z[1]]), unit: 'pct', thr: [0.15], name: zh() ? '初请 4 周均值同比' : 'Claims, 4-week average, y/y' }; },
      what: { zh: '劳工部每周公布的全国初请失业金人数（未季调，经 FRED，1967 年起），取 4 周均值与一年前同期相比（同比消除了季节性）。每周四公布上一周的数字，按周末后 5 天可知处理。', en: 'The Labor Department’s weekly count of initial jobless claims (national, not seasonally adjusted, via FRED, from 1967); the 4-week average against a year earlier (the comparison removes the season). Published on Thursday for the week before: known 5 days after the week ends.' },
      whyFn: () => { const P = passes('claims'); return { zh: `就业转差最快的信号。它也常在恐慌后期飙升，所以亮灯之后的平均回报未必差；之后 12 个月内大跌的比例更高（亮灯对未亮：${duo('claims', (c) => pct(c.deep, 0))}），${P.zh}。`, en: `The fastest sign of a weakening job market. It also spikes late in a panic, so returns after it are not always poor on average; deep falls within 12 months were more common (on against off: ${duo('claims', (c) => pct(c.deep, 0))}), ${P.en}.` }; },
      refs: ['claims'] },
    { id: 'profNeg', layer: 'A', name: { zh: '企业利润低于一年前', en: 'Corporate profits below a year earlier' },
      now: () => { const c = R.profits(); if (!c) return null; const x = lastOf(c.K); return { text: (zh() ? '税后企业利润同比 ' : 'Corporate profits after tax, y/y ') + pct(x.v, 1, true), date: quarterOf(x.k) }; },
      series: () => { const c = R.profits(); return c && { pts: quarterPts(c.Q), unit: 'pct', thr: [0], name: zh() ? '企业利润同比' : 'Corporate profits, y/y' }; },
      what: { zh: '国民账户里的税后企业利润（季度），与一年前相比。随 GDP 的后续估算公布：季度结束后约 60 天、四季度约 90 天可知。', en: 'Corporate profits after tax in the national accounts (quarterly), against a year earlier. Published with later estimates of GDP: known about 60 days after the quarter, 90 for the fourth.' },
      whyFn: () => { const P = passes('profNeg'); return { zh: `盈利下滑是下跌变深的常见原因。之后 12 个月内大跌的比例，亮灯对未亮：${duo('profNeg', (c) => pct(c.deep, 0))}；${P.zh}。和趋势合起来区别更大：指数在 200 日线下方时，${below('profNeg')}。`, en: `Falling earnings are a common reason for a fall to deepen. A deep fall within 12 months, on against off: ${duo('profNeg', (c) => pct(c.deep, 0))}; ${P.en}. With the trend the gap widens: below the 200-day average, ${below('profNeg')}.` }; },
      caveat: { zh: '会修订，历史统计会比当时能看到的好看一些；公布也晚。', en: 'Revised, so the record flatters what could be seen at the time; and published late.' }, refs: ['cp'] },
    { id: 'sentDrop', layer: 'A', name: { zh: '消费者信心一年降 10 点以上', en: 'Consumer sentiment down 10 points or more in a year' },
      now: () => { const c = R.sentiment(); if (!c) return null; const x = lastOf(c.K); return { text: (zh() ? '密歇根信心指数 ' : 'Michigan index ') + U.num(c.KL.v[last()], 1) + SEP() + (zh() ? '12 个月变化 ' : '12-month change ') + pp(x.v, 1), date: R.mkIso(x.k) }; },
      series: () => { const c = R.sentiment(); return c && { pts: monthPts(c.D), unit: 'num', thr: [-R.SENT_DROP], name: zh() ? '消费者信心 12 个月变化（点）' : 'Sentiment, 12-month change (points)' }; },
      what: { zh: '密歇根大学消费者信心指数与一年前之差（点）。终值在月底公布；FRED 应来源要求晚一个月提供，所以这里的最新月份会迟一些。', en: 'The University of Michigan’s sentiment index against a year earlier, in points. The final reading comes at the month’s end; FRED carries it a month late at the source’s request, so the newest month here lags.' },
      whyFn: () => { const P = passes('sentDrop'); return { zh: `看的是变化，不是高低：信心本身的水平没有预测作用。之后 12 个月内大跌的比例，亮灯对未亮：${duo('sentDrop', (c) => pct(c.deep, 0))}；${P.zh}。它和收益率曲线说的不是一件事：2022 年它全年亮着，曲线到四季度才倒挂。`, en: `The change is what counts: the level of sentiment forecasts nothing here. A deep fall within 12 months, on against off: ${duo('sentDrop', (c) => pct(c.deep, 0))}; ${P.en}. It does not repeat the yield curve: in 2022 it was on all year, while the curve inverted only in the fourth quarter.` }; },
      refs: ['umich'] },
    // ---- B: credit and financial conditions ----
    { id: 'credit', layer: 'B', name: { zh: '信用利差 3 个月走阔 ≥ 0.75 个百分点', en: 'Credit spread up 0.75 pp or more in 3 months' },
      now: () => { const c = R.credit(); if (!c) return null; const i = last(); return { text: (zh() ? 'GZ 利差 3 个月变化 ' : 'GZ spread, 3-month change ') + pp(c.K.v[i]) + SEP() + 'EBP ' + pp(c.KE.v[i]) + (fin(c.KP.v[i]) ? SEP() + (zh() ? '模型衰退概率 ' : 'model recession probability ') + pct(c.KP.v[i], 0) : ''), date: R.mkIso(c.K.mk[i]) }; },
      series: () => { const c = R.credit(); return c && { pts: monthPts(c.d3), unit: 'pp', thr: [R.CREDIT_JUMP], name: zh() ? 'GZ 信用利差 3 个月变化（个百分点）' : 'GZ credit spread, 3-month change (pp)' }; },
      what: { zh: '美联储公布的 GZ 公司债利差（Gilchrist–Zakrajšek）及其中与违约风险无关的部分“超额债券溢价”（EBP），月度，约次月 10 日更新。亮灯：GZ 利差 3 个月走阔 ≥ 0.75 个百分点（ICE 高收益利差拿不到，这是报告里“高收益利差 3 个月走阔 1.5 个百分点”的对应口径）。', en: 'The Fed’s GZ corporate bond spread (Gilchrist–Zakrajšek) and its part unrelated to default risk, the excess bond premium (EBP); monthly, updated about the 10th of the next month. On: the GZ spread up at least 0.75 pp in three months (the ICE high-yield spread is not available here; this stands in for the reports’ “high-yield spread up 1.5 pp in three months”).' },
      why: { zh: '信用收缩把估值下跌变成衰退和盈利下修，是“结构性熊市”的核心传导环节。', en: 'Tightening credit is what turns a valuation fall into a recession and earnings cuts: the core of a structural bear.' },
      caveat: { zh: 'EBP 的整段历史每月都会重新估计（修订数据）；阈值是本站按报告口径换算的。', en: 'The whole EBP history is re-estimated each month (revised data); the threshold is this site’s translation of the reports’ one.' }, refs: ['ebp'] },
    { id: 'nfci', layer: 'B', name: { zh: '金融条件偏紧（NFCI > 0）', en: 'Financial conditions tight (NFCI above 0)' },
      now: () => { const c = R.nfci(); if (!c) return null; const i = last(), d = c.K.d[i]; const W = R.w.NFCI, lp = W && W.pts[W.pts.length - 1]; return fin(c.K.v[i]) ? { text: 'NFCI ' + pp(c.K.v[i], 3) + (c.K.hand >= 0 && i >= c.K.hand ? (zh() ? '（手工）' : ' (by hand)') : ''), date: dayIso(d) } : { text: (zh() ? '数据源停更：最后一周 ' : 'Source stopped: last week ') + (lp ? dayIso(lp[0]) + (zh() ? '，' : ', ') + 'NFCI ' + pp(lp[1], 3) : '—'), date: '—' }; },
      series: () => { const W = R.w.NFCI; return W && { pts: W.pts.map(p => [p[0] * 864e5, p[1]]), unit: 'num', thr: [0], name: 'NFCI' }; },
      what: { zh: '芝加哥联储全国金融条件指数（周度，高于 0 表示比历史平均偏紧）。', en: 'The Chicago Fed National Financial Conditions Index (weekly; above 0 means tighter than average).' },
      whyFn: () => { const P = passes('nfci'); return { zh: `把利率、信用、杠杆和风险偏好合成一个读数。偏紧之后 12 个月内大跌的比例更高（亮灯对未亮：${duo('nfci', (c) => pct(c.deep, 0))}），${P.zh}。`, en: `Rates, credit, leverage and risk appetite in one reading. Deep falls within 12 months were more common after it was tight (on against off: ${duo('nfci', (c) => pct(c.deep, 0))}), ${P.en}.` }; },
      caveat: { zh: '整段历史每周都会重新估计。芝加哥联储自己的文件停在 2026 年 4 月，现在取自 FRED；万一断更，用手工核对的最新一周补三周，之后按“无数据”处理。', en: 'The whole history is re-estimated every week. The Chicago Fed’s own file stopped in April 2026, so the data now come from FRED; should that stop, a reading checked by hand stands in for three weeks, and then it counts as “no data”.' }, refs: ['nfci'] },
    { id: 'sloos20', layer: 'B', name: { zh: '银行收紧放贷（净 ≥ 20%）', en: 'Banks tightening lending (net 20% or more)' },
      now: () => { const c = R.lending(); if (!c) return null; const x = lastOf(c.K); return { text: (zh() ? '收紧的银行比放松的多 ' : 'Banks tightening less those easing: ') + pp(x.v, 1) + '%', date: quarterOf(x.k) }; },
      series: () => { const c = R.lending(); return c && { pts: quarterPts(c.Q), unit: 'num', thr: [R.SLOOS_TIGHT], name: zh() ? '净收紧比例（%）' : 'Net share tightening (%)' }; },
      what: { zh: '美联储每季度调查约 80 家银行：对大中型企业贷款收紧标准的银行比例，减去放松的比例（1990 年起）。二、五、八、十一月上旬公布，按季度开始后 45 天可知处理。', en: 'Each quarter the Fed asks about 80 banks: the share tightening standards on loans to large and middle-market firms, less the share easing them (from 1990). Published early in February, May, August and November; counted as known 45 days into the quarter.' },
      whyFn: () => { const P = passes('sloos20'); return { zh: `银行先于市场看到借款人的困难。之后 12 个月内大跌的比例，亮灯对未亮：${duo('sloos20', (c) => pct(c.deep, 0))}；${P.zh}。指数在 200 日线下方时区别最大：${below('sloos20')}。学术研究也发现，收紧之后约一年的股票回报偏低，样本内外都成立。`, en: `Banks see borrowers’ trouble before markets do. A deep fall within 12 months, on against off: ${duo('sloos20', (c) => pct(c.deep, 0))}; ${P.en}. The gap is widest below the 200-day average: ${below('sloos20')}. Research finds the same: returns over about a year after a tightening are lower, in and out of sample.` }; },
      caveat: { zh: '每季度才一次，而且只有 1990 年以来的数据，长熊市只有两三次。', en: 'Only once a quarter, and only since 1990, which holds two or three long bear markets.' }, refs: ['cgp', 'sloos'] },
    { id: 'hygWeak', layer: 'B', name: { zh: '高收益债相对国债 3 个月跑输 ≥ 5%', en: 'High-yield bonds 5% behind Treasuries over 3 months' },
      now: () => { const r = R.ratioChange('HYG', 'IEF', 63); if (!r) return null; return { text: 'HYG/IEF ' + pct(r.v[r.e], 1, true), date: iso(r.e) }; },
      series: () => { const r = R.ratioChange('HYG', 'IEF', 63); return r && { pts: ratioPts(r), unit: 'pct', thr: [-0.05], name: zh() ? 'HYG 相对 IEF 的 3 个月表现' : 'HYG vs IEF, 3 months' }; },
      what: { zh: '高收益债 ETF（HYG）相对 7–10 年国债 ETF（IEF）的 3 个月总回报差，日度、不修订，2007 年起。', en: 'High-yield bonds (HYG) against 7–10-year Treasuries (IEF), 3-month total-return difference: daily, never revised, from 2007.' },
      why: { zh: '信用压力的日频代理：在官方利差月度更新之间先看到变化。', en: 'A daily stand-in for credit stress, visible between the monthly official spread updates.' }, refs: [] },
    // ---- C: policy and rates (context) ----
    { id: 'hike', layer: 'C', name: { zh: '加息周期（3 个月国库券 12 个月升 ≥ 1 个百分点）', en: 'Hiking (3-month bill up 1 pp or more over 12 months)' },
      now: () => { const p = R.policy(); return { text: (zh() ? '国库券利率 12 个月变化 ' : 'Bill rate, 12-month change ') + pp(p.tb[last()] * 100) + (zh() ? ' 个百分点' : ' pp'), date: iso(last()) }; },
      series: () => { const p = R.policy(); return { pts: dailyPts(p.tb, 252, last(), (i) => p.tb[i] * 100), unit: 'pp', thr: [1], name: zh() ? '3 个月国库券利率 12 个月变化' : '3-month bill rate, 12-month change' }; },
      what: { zh: '用 3 个月国库券利率的 12 个月变化代表美联储的加息幅度。', en: 'The 12-month change in the 3-month bill rate, standing in for Fed hikes.' },
      why: { zh: '报告的结论：利率上行和股市只有同期关系，加息之后一年的平均回报并不差。放在这里是为了解释估值压缩（2022 型熊市），不作为离场信号。', en: 'The reports found rate rises move with stocks at the same time but do not predict the next year; it is here to explain valuation squeezes (2022-type bears), not as an exit signal.' }, refs: [] },
    { id: 'realRise', layer: 'C', name: { zh: '实际利率 6 个月升 ≥ 0.5 个百分点', en: 'Real yield up 0.5 pp or more over 6 months' },
      now: () => { const p = R.policy(); if (!p.KR) return null; const i = last(); return { text: (zh() ? '10 年期实际利率 ' : '10-year real yield ') + U.num(p.KR.v[i], 2) + '%', date: R.mkIso(p.KR.mk[i]) }; },
      series: () => { const ry = R.m.RY10; return ry && { pts: monthPts(ry), unit: 'num', thr: [], name: zh() ? '10 年期实际利率（%，TIPS）' : '10-year real yield (%, TIPS)' }; },
      what: { zh: '美国财政部 10 年期通胀保值债券（TIPS）收益率，月均，2003 年起。', en: 'The 10-year TIPS yield from the Treasury, monthly averages, from 2003.' },
      refs: [],
      whyFn: () => { const c = R.realCorr(); const a = c ? pp(c.same) : '—', q = c ? pp(c.next) : '—'; return { zh: `实际利率的月度变化和纳指当月涨跌的相关系数是 ${a}（${c ? c.n : 0} 个月），和其后一年的只有 ${q}：它能解释成长股当时的估值压缩，不能预测之后。`, en: `The month’s change in the real yield correlates ${a} with the Nasdaq-100’s return that month (${c ? c.n : 0} months), but only ${q} with its next year: it explains a growth-stock de-rating as it happens and does not predict what follows.` }; } },
    // ---- D: valuation ----
    { id: 'cape30', layer: 'D', name: { zh: '估值：CAPE 高于 30', en: 'Valuation: CAPE above 30' },
      now: () => { const v = R.valuation(); if (!v) return null; const i = last(); return { text: 'CAPE ' + U.num(v.KC.v[i], 1) + (v.C.est && v.KC.mk[i] >= v.C.est ? (zh() ? '（推算）' : ' (estimate)') : '') + (zh() ? '；超额 CAPE 收益率 ' : '; excess CAPE yield ') + pct(v.KE.v[i], 2), date: R.mkIso(v.KC.mk[i]) }; },
      series: () => { const v = R.valuation(); return v && { pts: monthPts(v.C), unit: 'num', thr: [30], name: 'CAPE' }; },
      what: { zh: '席勒周期调整市盈率（标普500 价格除以 10 年平均实际盈利）。超额 CAPE 收益率 = 1/CAPE 减 10 年期实际利率（10 年期收益率减过去 10 年年化通胀）。', en: 'Shiller’s cyclically adjusted P/E (S&P 500 price over ten-year average real earnings). Excess CAPE yield = 1/CAPE less a real 10-year yield (the 10-year yield less the past ten years’ annual inflation).' },
      whyFn: () => { const V10 = R.cape10(), r10 = V10 ? V10.r2.toFixed(2) : '—', r1 = fin(R.cape1y()) ? R.cape1y().toFixed(2) : '—', cd = R.rel.capeDepth(); return { zh: `它能解释此后 10 年回报差异的 ${V10 ? pct(V10.r2, 0) : '—'}（R² ${r10}），对其后 1 年只有 ${r1}。和熊市深度的关系也弱：标普 ${cd ? cd.n : '—'} 次熊市里，见顶时的 CAPE 与跌幅的秩相关 ${cd ? pp(cd.r) : '—'}。它说明长期预期，不负责择时。`, en: `It explains ${V10 ? pct(V10.r2, 0) : '—'} of the differences in ten-year returns (R² ${r10}) but only ${r1} for the next year. The link with how deep a bear market goes is weak too: over the S&P 500’s ${cd ? cd.n : '—'}, CAPE at the peak and the fall have a rank correlation of ${cd ? pp(cd.r) : '—'}. It speaks to long-run expectations, not to timing.` }; },
      caveat: { zh: '2023-09 之前取自席勒数据，之后取自 multpl.com 的月度值；来源还没更新的月份按股价、通胀和盈利趋势推算（与正式值相差的中位数约 0.2%–0.9%），标为“推算”。', en: 'Shiller’s data until 2023-09, multpl.com’s monthly values after. Months the source has not delivered are carried forward from prices, inflation and the earnings trend (a median miss of 0.2–0.9%) and marked as estimates.' }, refs: ['shiller', 'gwz'] },
    // ---- E: trend, volatility, breadth ----
    { id: 'spxBelow200', layer: 'E', name: { zh: '标普500 低于 200 日均线', en: 'S&P 500 below its 200-day average' }, trend: 'SPX', refs: ['faber', 'gb'] },
    { id: 'ndxBelow200', layer: 'E', name: { zh: '纳指100 低于 200 日均线', en: 'Nasdaq-100 below its 200-day average' }, trend: 'NDX', refs: ['gb'] },
    { id: 'soxBelow200', layer: 'E', name: { zh: '费半低于 200 日均线', en: 'Semiconductors below their 200-day average' }, trend: 'SOX', refs: [] },
    { id: 'vix30', layer: 'E', name: { zh: '恐慌：VIX ≥ 30', en: 'Fear: VIX at 30 or above' },
      now: () => ({ text: 'VIX ' + U.num(Core.vix[last()], 2) + (R.d.VIX3M ? SEP() + 'VIX3M ' + U.num(R.d.VIX3M.v[R.d.VIX3M.e], 2) : ''), date: iso(last()) }),
      series: () => ({ pts: dailyPts(Core.vix, Core.vixStart, last()), unit: 'num', thr: [30], name: 'VIX' }),
      what: { zh: '芝加哥期权交易所波动率指数，日度，1990 年起。', en: 'The Cboe Volatility Index, daily, from 1990.' },
      whyFn: () => { const P = passes('vix30'); return { zh: `找底用，不是逃顶用：VIX 在 30 以上的日子买入，其后一年的几何平均回报高于平时（${duo('vix30', (c) => pct(c.geo, 0, true))}），${P.zh}。但高波动本身对 3 倍基金是很大的损耗，亮灯之后也可能还要跌很多（2008 年）。`, en: `For finding a bottom, not a top: buying on days with the VIX at 30 or more returned more than usual over the next year (geometric mean, ${duo('vix30', (c) => pct(c.geo, 0, true))}), ${P.en}. High volatility is itself a heavy drain on 3× funds, though, and the fall can still have far to go (2008).` }; }, refs: [] },
    { id: 'vixInv', layer: 'E', name: { zh: '波动率期限结构倒挂（VIX > VIX3M）', en: 'Volatility curve inverted (VIX above VIX3M)' },
      now: () => { const v3 = R.d.VIX3M; if (!v3) return null; const i = Math.min(last(), v3.e); return { text: 'VIX/VIX3M ' + U.num(Core.vix[i] / v3.v[i], 2), date: iso(i) }; },
      series: () => { const v3 = R.d.VIX3M; return v3 && { pts: dailyPts(null, v3.s, v3.e, (i) => (fin(Core.vix[i]) && fin(v3.v[i]) ? Core.vix[i] / v3.v[i] : NaN)), unit: 'num', thr: [1], name: 'VIX / VIX3M' }; },
      what: { zh: '近月隐含波动率高于 3 个月隐含波动率，市场在为眼前的风险付更高的价。', en: 'Near-term implied volatility above three-month implied volatility: markets pay more for immediate protection.' },
      why: { zh: '学术证据很弱：去掉重叠后的样本只有几十次，与其后回报的相关系数不到 0.1。作为恐慌程度的参考。', en: 'Weak evidence: a few dozen independent cases and a correlation with later returns under 0.1. A gauge of panic, nothing more.' }, refs: ['schaeffer'] },
    { id: 'rspWeak', layer: 'E', name: { zh: '广度变窄：等权标普 6 个月跑输 ≥ 5%', en: 'Narrow breadth: equal-weight S&P 5% behind over 6 months' },
      now: () => { const r = R.ratioChange('RSP', 'SPY', 126); return r && { text: 'RSP/SPY ' + pct(r.v[r.e], 1, true), date: iso(r.e) }; },
      series: () => { const r = R.ratioChange('RSP', 'SPY', 126); return r && { pts: ratioPts(r), unit: 'pct', thr: [-0.05], name: zh() ? '等权相对市值加权（6 个月）' : 'Equal weight vs cap weight (6 months)' }; },
      what: { zh: '等权标普500（RSP）相对市值加权（SPY）的 6 个月总回报差，2003 年起，没有成分股的幸存者偏差。', en: 'Equal-weight S&P 500 (RSP) against cap-weight (SPY), 6-month total-return difference, from 2003; no survivorship bias.' },
      whyFn: () => { const c = R.cond(R.state('rspWeak'), 'NDX', 252), o = c && c.on.n ? c.on : null; return { zh: `常被当作顶部信号，但 2003 年以来的记录不支持：亮灯之后纳指其后一年几何平均 ${o ? pct(o.geo, 0, true) : '—'}，未亮时 ${c ? pct(c.off.geo, 0, true) : '—'}（约 ${o ? o.k : '—'} 个独立时段）。它在集中牛市里会长期亮灯。`, en: `Often called a sign of a top, but the record since 2003 does not support it: after days on, the Nasdaq-100’s next year averaged ${o ? pct(o.geo, 0, true) : '—'}, against ${c ? pct(c.off.geo, 0, true) : '—'} otherwise (about ${o ? o.k : '—'} separate stretches). It stays on for long stretches in concentrated bull markets.` }; }, refs: [] },
    { id: 'qqewWeak', layer: 'E', name: { zh: '广度变窄：等权纳指 6 个月跑输 ≥ 5%', en: 'Narrow breadth: equal-weight Nasdaq-100 5% behind over 6 months' },
      now: () => { const r = R.ratioChange('QQEW', 'QQQ', 126); return r && { text: 'QQEW/QQQ ' + pct(r.v[r.e], 1, true), date: iso(r.e) }; },
      series: () => { const r = R.ratioChange('QQEW', 'QQQ', 126); return r && { pts: ratioPts(r), unit: 'pct', thr: [-0.05], name: zh() ? '等权纳指相对 QQQ（6 个月）' : 'Equal-weight Nasdaq-100 vs QQQ (6 months)' }; },
      what: { zh: '等权纳指100（QQEW）相对 QQQ 的 6 个月总回报差，2006 年起。', en: 'Equal-weight Nasdaq-100 (QQEW) against QQQ, 6-month total-return difference, from 2006.' },
      why: { zh: '同上，针对纳指的集中度。', en: 'As above, for the Nasdaq-100’s concentration.' }, refs: [] },
    // ---- F: semiconductor cycle ----
    { id: 'soxMom80', layer: 'F', name: { zh: '费半 12 个月涨幅 ≥ 80%', en: 'Semiconductors up 80% or more over 12 months' },
      now: () => { const x = R.measures('SOX'); return x && { text: (zh() ? '12 个月涨跌 ' : '12-month change ') + pct(x.mom[x.e], 0, true), date: iso(x.e) }; },
      series: () => { const x = R.measures('SOX'); return x && { pts: dailyPts(x.mom, x.s + 252, x.e), unit: 'pct', thr: [0.8], name: zh() ? '费半 12 个月涨跌' : 'Semiconductors, 12-month change' }; },
      what: { zh: '费城半导体指数过去 252 个交易日的涨幅（1994 年起）。', en: 'The PHLX Semiconductor index over the last 252 sessions (from 1994).' },
      whyFn: () => { const c = R.cond(R.state('soxMom80'), 'SOX', 252), o = c && c.on.n ? c.on : null; return { zh: `对费半其后一年区分度很大的单一指标：涨幅超过 80% 之后的 12 个月，几何平均 ${o ? pct(o.geo, 0, true) : '—'}（未亮时 ${c ? pct(c.off.geo, 0, true) : '—'}），${o ? pct(o.deep, 0) : '—'} 的时候出现 30% 以上的回撤。独立时段只有约 ${o ? o.k : '—'} 个，以 1999–2000 年为主。`, en: `One of the sharpest single warnings for semiconductors: in the 12 months after a rise of more than 80% the geometric mean was ${o ? pct(o.geo, 0, true) : '—'} (${c ? pct(c.off.geo, 0, true) : '—'} otherwise) and ${o ? pct(o.deep, 0) : '—'} of the time a fall of 30% or more followed. Only about ${o ? o.k : '—'} separate stretches, mostly 1999–2000.` }; }, refs: [] },
    { id: 'soxRel50', layer: 'F', name: { zh: '费半相对标普 12 个月超额 ≥ 50%', en: 'Semiconductors 50% ahead of the S&P 500 over 12 months' },
      now: () => { const a = R.measures('SOX'), c = R.measures('SPX'); return a && { text: (zh() ? '超额 ' : 'Ahead by ') + pct((1 + a.mom[a.e]) / (1 + c.mom[Math.min(a.e, c.e)]) - 1, 0, true), date: iso(a.e) }; },
      series: () => { const a = R.measures('SOX'), c = R.measures('SPX'); return a && { pts: dailyPts(null, a.s + 252, a.e, (i) => (1 + a.mom[i]) / (1 + c.mom[i]) - 1), unit: 'pct', thr: [0.5], name: zh() ? '费半相对标普（12 个月）' : 'Semiconductors vs S&P 500 (12 months)' }; },
      what: { zh: '费半与标普500 价格指数 12 个月涨幅之比减 1。', en: 'The semiconductor index’s 12-month change relative to the S&P 500’s.' },
      why: { zh: '与上一个信号几乎同时亮，衡量的是板块是否过热。', en: 'Lights up almost together with the previous one: a measure of a sector running hot.' }, refs: [] },
    { id: 'semiNeg', layer: 'F', name: { zh: '全球半导体销售额同比转负', en: 'Worldwide chip sales below a year earlier' },
      now: () => { const s = R.semiLatest(); return s && { text: (zh() ? '三个月均值 ' : 'Three-month average ') + sales(s.sales) + (zh() ? '，同比 ' : ', y/y ') + pct(s.yoy, 1, true), date: s.m }; },
      series: () => { const c = R.semi(); return c && { pts: monthPts(c.Y), unit: 'pct', thr: [0, 0.3], name: zh() ? 'WSTS 全球销售额同比（三个月均值）' : 'WSTS worldwide sales, y/y (3-month average)' }; },
      what: { zh: 'WSTS 全球半导体销售额（三个月移动平均，SIA 每月公布的就是这个数），按两个月后的上旬可知处理。', en: 'WSTS worldwide semiconductor sales (three-month moving average, the figure SIA announces each month), known early in the month after next.' },
      whyFn: () => { const g = R.semiFalls(); return g ? { zh: `决定费半下跌深度的变量：在跌 20% 以上的下跌里，期间销售额同比转负的 ${g.neg.n} 次中位 ${pct(g.neg.med, 0)}，始终为正的 ${g.pos.n} 次中位 ${pct(g.pos.med, 0)}。股价比销售增速早见底，中位早 ${Math.round(g.lag)} 个月，所以它不用来择时。`, en: `What decides how deep a semiconductor fall goes: of its falls of 20% or more, the ${g.neg.n} in which sales fell below a year earlier went ${pct(g.neg.med, 0)} at the median, the ${g.pos.n} in which they never did ${pct(g.pos.med, 0)}. Prices bottomed before sales growth, by ${Math.round(g.lag)} months at the median, so it is not a timing tool.` } : { zh: '', en: '' }; }, refs: ['wsts'] },
    { id: 'semiHot', layer: 'F', name: { zh: '全球半导体销售额同比 > 30%', en: 'Worldwide chip sales up more than 30% from a year earlier' },
      now: () => { const s = R.semiLatest(); return s && { text: (zh() ? '同比 ' : 'y/y ') + pct(s.yoy, 1, true) + (zh() ? '，3 个月前 ' : ', three months before ') + pct(s.yoy - s.acc, 1, true), date: s.m }; },
      series: () => { const c = R.semi(); return c && { pts: monthPts(c.Y), unit: 'pct', thr: [0.3], name: zh() ? 'WSTS 全球销售额同比' : 'WSTS worldwide sales, y/y' }; },
      what: { zh: '同上，增速高于 30% 的月份。', en: 'As above, the months growing faster than 30%.' },
      whyFn: () => { const c = R.cond(R.state('semiHot'), 'SOX', 252), o = c && c.on.n ? c.on : null; return { zh: `反直觉：行业数据最好的时候，费半其后一年反而更差——几何平均 ${o ? pct(o.geo, 0, true) : '—'}，未亮时 ${c ? pct(c.off.geo, 0, true) : '—'}；12 个月内跌 30% 以上的比例 ${o ? pct(o.deep, 0) : '—'} 对 ${c ? pct(c.off.deep, 0) : '—'}。独立时段约 ${o ? o.k : '—'} 个。`, en: `Counter-intuitive: when the industry data are best, the semiconductor index’s next year has been worse — a geometric mean of ${o ? pct(o.geo, 0, true) : '—'} against ${c ? pct(c.off.geo, 0, true) : '—'} otherwise, and a 30% fall within 12 months ${o ? pct(o.deep, 0) : '—'} of the time against ${c ? pct(c.off.deep, 0) : '—'}. About ${o ? o.k : '—'} separate stretches.` }; }, refs: ['wsts'] },
  ];
  // trend indicators share their text
  const trendNow = (key) => () => { const x = R.measures(key); if (!x) return null; const i = x.e; return { text: (zh() ? '相对 200 日线 ' : 'vs 200-day ') + pct(x.v[i] / x.sma[i] - 1, 1, true) + (zh() ? '；距高点 ' : '; from the high ') + pct(x.ddAll[i], 1), date: iso(i) }; };
  const trendSeries = (key) => () => { const x = R.measures(key); return x && { pts: dailyPts(null, x.s + 199, x.e, (i) => x.v[i] / x.sma[i] - 1), unit: 'pct', thr: [0], name: zh() ? '相对 200 日线' : 'vs the 200-day average' }; };
  for (const d of IND) if (d.trend) {
    d.now = trendNow(d.trend); d.series = trendSeries(d.trend);
    d.what = { zh: '收盘价相对 200 个交易日的简单移动平均。', en: 'The close against its 200-session simple moving average.' };
    d.whyFn = () => { const a = pp(R.trendCost('NDX', '2010-01-04') * 100, 1), c = pp(R.trendCost('SOX', '2010-01-04') * 100, 1); return { zh: `趋势规则是结构性熊市的保险：它躲开了 2000–02 和 2008 年的大部分跌幅，但 2010 年以来在 V 形下跌里反复低位离场，代价是每年几个百分点（10 月均线相对持有：纳指 ${a}、费半 ${c}）。单看它没有多少预测力；和收益率曲线合起来才有，见“变量关系”。`, en: `Trend rules are insurance against structural bears: they missed most of 2000–02 and 2008, but since 2010 they kept selling low in V-shaped falls, at a cost of a few points a year (10-month average against holding: ${a} on the Nasdaq-100, ${c} on semiconductors). On its own it forecasts little; together with the yield curve it does: see “How they relate”.` }; };
  }
  const LAYERS = [
    ['A', { zh: 'A 衰退、盈利与信心', en: 'A Recession, profits and confidence' }, { zh: '决定熊市的深度和时长。', en: 'Decides how deep and how long a bear market is.' }],
    ['B', { zh: 'B 信用与金融条件', en: 'B Credit and financial conditions' }, { zh: '估值下跌变成结构性熊市的传导环节。', en: 'How a valuation fall becomes a structural bear.' }],
    ['C', { zh: 'C 政策与利率（背景）', en: 'C Policy and rates (context)' }, { zh: '解释估值压缩，不作为离场信号。', en: 'Explains de-ratings; not an exit signal.' }],
    ['D', { zh: 'D 估值', en: 'D Valuation' }, { zh: '和之后十年的回报关系明显，和时点、熊市的深度关系弱。', en: 'Clearly linked to the next ten years’ return, only weakly to timing or to how deep a bear goes.' }],
    ['E', { zh: 'E 趋势、波动与广度', en: 'E Trend, volatility and breadth' }, { zh: '确认与杠杆开关；波动是 3 倍基金最重要的变量。', en: 'Confirmation and the leverage switch; volatility matters most for 3× funds.' }],
    ['F', { zh: 'F 半导体周期', en: 'F Semiconductor cycle' }, { zh: '费半自己的节奏：过热、销售额与深度。', en: 'Semiconductors’ own rhythm: overheating, sales and depth.' }],
  ];

  // ---------- chart helpers ----------
  const nberAreas = () => R.NBER.map(([a, z]) => [{ xAxis: Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, 1) }, { xAxis: Date.UTC(+z.slice(0, 4), +z.slice(5, 7), 0) }]);
  const fmtVal = (unit, d) => (v) => (unit === 'pct' ? (v * 100).toFixed(d == null ? 0 : d) + '%' : unit === 'pp' ? (v > 0 ? '+' : '') + v.toFixed(d == null ? 1 : d) : v.toFixed(d == null ? 1 : d));
  function seriesChart(el, spec) {
    const c = U.chart(el); if (!c || !spec) return;
    const tk = U.tokens(), col = tk.s[1];
    c.setOption(U.baseOpt(tk, {
      grid: { left: 8, right: 16, top: 14, bottom: 8, containLabel: true },
      tooltip: { trigger: 'axis', confine: true, backgroundColor: tk.surface, borderColor: tk.rule, textStyle: { color: tk.ink, fontSize: 12.5 }, valueFormatter: fmtVal(spec.unit, 2) },
      xAxis: U.timeAxis(tk), yAxis: U.valAxis(tk, { axisLabel: { color: tk.muted, fontSize: 11.5, formatter: fmtVal(spec.unit) } }),
      series: [U.lineSeries(spec.name, spec.pts, col, { lineStyle: { width: 1.4, color: col }, sampling: 'lttb',
        markLine: { silent: true, symbol: 'none', data: (spec.thr || []).map(y => ({ yAxis: y })), lineStyle: { color: tk.accentLine || tk.ruleStrong, type: 'dashed', width: 1.2 }, label: { show: true, position: 'insideStartTop', color: tk.muted, fontSize: 11, formatter: (p) => fmtVal(spec.unit, 2)(p.value) } },
        markArea: { silent: true, label: { show: false }, itemStyle: { color: tk.ruleStrong, opacity: 0.18 }, data: nberAreas() } })],
    }), true);
  }

  // ---------- conditional table ----------
  const ASSETS = ['SPX', 'NDX', 'SOX', 'TQ3', 'SX3'];
  function condTable(state, hh) {
    const rows = ASSETS.map(a => ({ a, c: R.cond(state, a, hh) })).filter(r => r.c && (r.c.on.n || r.c.off.n));
    const cell = (g, k) => (g.n ? g[k] : NaN);
    const geoCell = (g) => (g.n ? h('span', null, h('b', { class: U.signCls(g.geo) }, pct(g.geo, 1)), h('span', { class: 'muted small' }, fin(g.lo) ? ` [${pct(g.lo, 0)}, ${pct(g.hi, 0)}]` : '')) : '—');
    return h('div', { class: 'table-wrap' }, h('table', { class: 'data rg-cond' },
      h('thead', null,
        h('tr', null, h('th', { rowspan: 2 }, zh() ? '资产' : 'Asset'), h('th', { rowspan: 2 }, zh() ? '亮灯天数占比' : 'Share of days on'), h('th', { colspan: 3, class: 'grp' }, zh() ? '亮灯之后' : 'After days on'), h('th', { colspan: 3, class: 'grp' }, zh() ? '未亮之后' : 'After days off')),
        h('tr', null, ...[0, 1].flatMap(() => [h('th', null, zh() ? '几何平均 [90% 区间]' : 'Geo mean [90% interval]'), h('th', null, zh() ? '亏损概率' : 'Chance of loss'), h('th', null, zh() ? '深度回撤概率' : 'Chance of a deep fall')]))),
      h('tbody', null, rows.map(({ a, c }) => h('tr', null,
        h('td', null, nm(a), h('div', { class: 'muted small' }, (zh() ? '深度回撤：' : 'deep fall: ') + pct(c.ddX, 0) + (c.on.k ? (zh() ? '；亮灯独立时段 ' : '; separate stretches on ') + c.on.k : ''))),
        h('td', null, pct(c.share, 0)),
        h('td', null, geoCell(c.on)), h('td', null, pct(cell(c.on, 'loss'), 0)), h('td', null, pct(cell(c.on, 'deep'), 0)),
        h('td', null, geoCell(c.off)), h('td', null, pct(cell(c.off, 'loss'), 0)), h('td', null, pct(cell(c.off, 'deep'), 0)))))));
  }
  // at each bear market's peak, was the indicator on? (index: SPX, NDX, SOX)
  function peaksLine(state) {
    const parts = [];
    for (const k of ['SPX', 'NDX', 'SOX']) {
      const bs = R.bears(k); if (!bs.length) continue;
      const items = bs.filter(z => Core.year[z.pk] >= 1950).map(z => { const s = state ? state[z.pk] : -1; return h('span', { class: 'rg-peak ' + (s === 1 ? 'on' : s === 0 ? 'off' : 'na'), title: iso(z.pk) + ' ' + pct(z.depth, 0) }, String(Core.year[z.pk]) + (s === 1 ? ' ●' : s === 0 ? ' ○' : ' –')); });
      parts.push(h('div', { class: 'rg-peaks' }, h('span', { class: 'muted small' }, nm(k) + (zh() ? ' 熊市高点：' : ' bear-market peaks: ')), ...items));
    }
    return h('div', null, ...parts);
  }

  // ---------- 1. today: where each index stands ----------
  const PHASE = {
    bull: { zh: '牛市', en: 'Bull market' },
    weak: { zh: '牛市，趋势转弱', en: 'Bull market, trend weakening' },
    edge: { zh: '牛熊边界（回调区）', en: 'Bull/bear boundary (a correction)' },
    bear: { zh: '熊市', en: 'Bear market' },
    newbull: { zh: '熊市后反弹满 20%', en: 'Up 20% from a bear’s low' },
  };
  const phaseWhy = (P) => {
    const c = pct(P.Ln.corr, 0), bl = pct(P.Ln.bear, 0);
    return L({
      bull: { zh: `距高点不到 ${c}，在 200 日线上方。`, en: `Less than ${c} below the high and above the 200-day average.` },
      weak: { zh: `距高点不到 ${c}，但已跌破 200 日线。`, en: `Less than ${c} below the high, but below the 200-day average.` },
      edge: { zh: `已跌 ${c} 以上、未到 ${bl}：再跌是熊市，涨回去就只是一次回调。`, en: `Down more than ${c} but not ${bl}: further, and it is a bear market; back up, and it was a correction.` },
      bear: { zh: `这一轮跌破了 ${bl} 的熊市线，还没从低点涨回 20%。`, en: `This fall crossed the ${bl} bear line and has not risen 20% from its low.` },
      newbull: { zh: `跌破熊市线后从低点涨过 20%（最多 ${pct(P.top, 1, true)}），之后没再创新低，也还没回到前高。常用定义把这叫“新牛市”，但它不等于底部已经确认。`, en: `It crossed the bear line, then rose more than 20% from its low (${pct(P.top, 1, true)} at most) and has made no new low since, nor a new high. The usual definition calls this a new bull market; it is not proof that the low is in.` },
    }[P.phase]);
  };
  const sinceYr = (P) => Core.year[P.from];
  // a group of past falls in a few words: each value when there are three or fewer, else the median and middle half
  const grpDepth = (g, compact) => {
    if (!g || !g.n) return zh() ? '（没有先例）' : '(no precedent)';
    if (g.n <= 3) return g.eps.map(z => z.final).sort((p, q) => q - p).map(z => pct(z, 0)).join(zh() ? '、' : ', ');
    return (zh() ? '中位 ' : 'a median of ') + pct(g.med, 0) + (compact ? '' : zh() ? `（中间一半 ${pct(g.shallow, 0)} 至 ${pct(g.deep, 0)}）` : ` (middle half ${pct(g.shallow, 0)} to ${pct(g.deep, 0)})`);
  };
  // the same in a sentence: "分别为 a、b、c" / "at a, b and c" for three or fewer
  const grpWords = (g, compact) => (g && g.n && g.n <= 3 ? (zh() ? (g.n === 1 ? '为 ' : '分别为 ') : 'at ') + grpDepth(g) : (zh() ? '' : 'at ') + grpDepth(g, compact));
  // the group known at the time: falls that reached this depth with as many alerts lit as today (0–1, or 2 and more)
  const rtGroup = (P) => (P.alerts.known < 4 ? null : P.alerts.lit <= 1 ? 'a01' : 'a2');
  const rtTxt = (P) => {
    const id = rtGroup(P), al = P.alerts;
    if (!id) return zh() ? '警报数据不全，无法按当时的警报分组。' : 'Too few alerts known to group the falls by the alerts at the time.';
    const G = P.g[id], imp = G.n >= 4 ? R.impliedFromToday(P, G.med) : NaN;
    return zh() ? `现在警报 ${al.lit}/${al.known}；当时警报同样${id === 'a01' ? '只有 0–1 项' : '有 2 项以上'}的 ${G.n} 次：${grpDepth(G)}${fin(imp) ? `，中位数相当于从今天再跌约 ${pct(-imp, 0)}` : ''}。`
      : `Alerts now ${al.lit} of ${al.known}; the ${G.n} falls with ${id === 'a01' ? 'only 0–1' : '2 or more'} alerts at the time ended ${grpWords(G)}${fin(imp) ? `, at the median about ${pct(-imp, 0)} more from today` : ''}.`;
  };
  function posShort(P) {
    const g = P.g, crossed = P.mdd <= -P.Ln.bear;
    if (P.mdd > -R.POS_MIN) return zh() ? `离历史高点不到 ${pct(R.POS_MIN, 0)}，没有在进行中的下跌；这时更该看下面的顶部迹象。` : `Within ${pct(R.POS_MIN, 0)} of the high, with no fall under way: the signs of a top below matter more now.`;
    if (!g.all.n) return (zh() ? `${sinceYr(P)} 年以来没有跌到本轮这么深（${pct(P.mdd, 1)}）、又收复了前高的先例。` : `Since ${sinceYr(P)}, no fall that went as deep as this one (${pct(P.mdd, 1)}) has recovered its high. `) + rtTxt(P);
    return zh()
      ? `${sinceYr(P)} 年以来跌到本轮这么深（${pct(P.mdd, 1)}）的 ${g.all.n} 次下跌，最终${grpWords(g.all)}${crossed ? '' : g.all.stop > 0 ? `，${Math.round(g.all.stop * g.all.n)} 次没跌破熊市线` : '，后来全都跌破了熊市线'}。没有衰退的 ${g.norec.n} 次${grpWords(g.norec, true)}，伴随衰退的 ${g.rec.n} 次${grpWords(g.rec, true)}。${rtTxt(P)}`
      : `Since ${sinceYr(P)}, ${g.all.n} falls went as deep as this one (${pct(P.mdd, 1)}) and ended ${grpWords(g.all)}${crossed ? '' : g.all.stop > 0 ? `; ${Math.round(g.all.stop * g.all.n)} stopped before the bear line` : '; all went on to cross the bear line'}. Without a recession (${g.norec.n}): ${grpDepth(g.norec, true)}; with one (${g.rec.n}): ${grpDepth(g.rec, true)}. ${rtTxt(P)}`;
  }
  // the fall so far against where past falls of the same depth ended (middle half and median of each group)
  function ruler(P) {
    const g = P.g, deep = (G) => (G.n ? (G.n <= 3 ? G.worst : G.deep) : 0);
    const scale = Math.min(0.9, Math.max(0.3, Math.ceil((-Math.min(P.mdd, deep(g.norec), deep(g.rec), -P.Ln.bear) + 0.04) * 10) / 10));
    const X = (d) => Math.max(0, Math.min(100, (-d / scale) * 100)) + '%';
    const lines = () => [P.Ln.corr, P.Ln.bear].map(l => h('i', { class: 'ln', style: { left: X(-l) } }));
    const grpRow = (G, cls, lab) => h('div', { class: 'row' }, h('span', null, lab), h('div', { class: 'trk' }, ...lines(),
      ...(!G.n ? [] : G.n <= 3 ? G.eps.map(z => h('i', { class: 'dot ' + cls, style: { left: X(z.final) }, title: iso(z.pk) + ' → ' + pct(z.final, 0) }))
        : [h('i', { class: 'band ' + cls, style: { left: X(G.shallow), width: `calc(${X(G.deep)} - ${X(G.shallow)})` }, title: (zh() ? '中间一半 ' : 'middle half ') + pct(G.shallow, 0) + ' … ' + pct(G.deep, 0) }), h('i', { class: 'med', style: { left: X(G.med) }, title: (zh() ? '中位 ' : 'median ') + pct(G.med, 0) })])));
    const ticks = []; const step = scale > 0.6 ? 0.2 : 0.1; for (let t0 = 0; t0 <= scale + 1e-9; t0 += step) ticks.push(h('span', { style: { left: X(-t0) } }, t0 ? pct(-t0, 0) : '0'));
    return h('div', { class: 'rg-ruler', 'aria-hidden': 'true' },
      h('div', { class: 'row' }, h('span', null, zh() ? '本轮' : 'This fall'), h('div', { class: 'trk' }, ...lines(), h('i', { class: 'fill', style: { width: X(P.mdd) }, title: (zh() ? '本轮最深 ' : 'deepest so far ') + pct(P.mdd, 1) }), h('i', { class: 'now', style: { left: X(P.dd) }, title: (zh() ? '今天 ' : 'today ') + pct(P.dd, 1) }))),
      grpRow(g.norec, 'nr', zh() ? '无衰退' : 'No rec.'), grpRow(g.rec, 'r', zh() ? '伴随衰退' : 'Recession'),
      h('div', { class: 'ax' }, ticks));
  }
  // the fall from the index's record close, which can lie above the current cycle's high
  const offAth = (k, i) => { const x = R.measures(k); return x.ddAll[i == null ? x.e : i]; };
  function nowSection(host) {
    const wrap = h('div', { class: 'grid-3' });
    const desc = {
      none: { zh: '没有明显回撤', en: 'No meaningful fall' },
      T0: { zh: 'T0 牛市中的回调', en: 'T0 correction in a bull market' },
      T1: { zh: 'T1 估值或政策型熊市', en: 'T1 valuation or policy bear' },
      T2: { zh: 'T2 半导体行业下行', en: 'T2 semiconductor downturn' },
      T3: { zh: 'T3 衰退与信用型结构性熊市', en: 'T3 recession and credit bear' },
    };
    for (const k of ['SPX', 'NDX', 'SOX']) {
      const x = R.measures(k), P = R.position(k); if (!x || !P) continue; const i = P.i, T = R.template(k, i);
      const lvl = k === 'SPX' ? Core.spxPrice[i] : x.v[i], vp = volPctl(k, x.vol[i]);
      wrap.appendChild(h('div', { class: 'card rg-idx' },
        h('div', { class: 'card-head' }, h('h3', null, nm(k)), h('span', { class: 'sub' }, iso(i))),
        h('div', { class: 'rg-big ' + U.signCls(P.dd) }, pct(P.dd, 1), h('small', null, zh() ? `距 ${iso(P.pk)} 的${P.ath ? '历史' : '本轮'}高点` : `from the ${iso(P.pk)} ${P.ath ? 'all-time' : 'cycle'} high`)),
        h('div', { class: 'rg-chips' }, h('span', { class: 'rg-phase p-' + P.phase }, L(PHASE[P.phase])), h('span', { class: 'rg-tpl t-' + T.code }, L(desc[T.code]))),
        h('p', { class: 'small ink2' }, phaseWhy(P)),
        ruler(P),
        h('div', { class: 'kv' },
          h('div', null, h('span', null, zh() ? '本轮最深' : 'Deepest so far'), h('b', { class: U.signCls(P.mdd) }, pct(P.mdd, 1)), h('span', null, iso(P.lo) + (P.reb > 0.0005 ? (zh() ? '，之后 ' : ', since ') + pct(P.reb, 1, true) : ''))),
          h('div', null, h('span', null, zh() ? '到熊市线' : 'To the bear line'), h('b', null, fin(P.toBear) ? pct(P.toBear, 1) : (zh() ? '已越过' : 'crossed'))),
          h('div', null, h('span', null, zh() ? '回到历史新高' : 'To a new record'), h('b', null, pct(1 / (1 + offAth(k, i)) - 1, 1, true)))),
        h('div', { class: 'kv' },
          h('div', null, h('span', null, zh() ? '点位' : 'Level'), h('b', null, lvl > 1000 ? U.int(lvl) : U.num(lvl, 2))),
          h('div', null, h('span', null, zh() ? '相对 200 日线' : 'vs 200-day'), h('b', { class: U.signCls(x.v[i] / x.sma[i] - 1) }, pct(x.v[i] / x.sma[i] - 1, 1, true))),
          h('div', null, h('span', null, zh() ? '20 日波动' : '20-day volatility'), h('b', null, pct(x.vol[i], 0)), h('span', null, fin(vp) ? (zh() ? `百分位 ${Math.round(vp * 100)}（2010 年起）` : `${Math.round(vp * 100)}th pct. since 2010`) : ''))),
        h('p', { class: 'small rg-verdict' }, posShort(P))));
    }
    host.appendChild(card('rg-now', { zh: '今天的位置：离底部近，还是离顶部近？', en: 'Where each index stands: nearer the bottom or the top?' }, { zh: '牛熊阶段、这一轮下跌，以及历史上跌到同样深度的下跌最后停在哪里', en: 'The phase, this fall, and where past falls of the same depth ended' }, wrap,
      h('p', { class: 'note rg-legend' }, h('i', { class: 'lg fill' }), zh() ? ' 本轮已跌到的深度（竖线是今天）  ' : ' this fall so far (the tick is today)  ', h('i', { class: 'lg nr' }), zh() ? ' 无衰退：历史同等跌幅最终停在哪里（色块为中间一半，竖线为中位）  ' : ' no recession: where past falls of this depth ended (band: middle half; tick: median)  ', h('i', { class: 'lg r' }), zh() ? ' 伴随衰退（3 次及以下时逐个画点）。虚线：回调线和熊市线。' : ' with a recession (three or fewer: each one a dot). Dashed: the correction and bear lines.'),
      noteP({ zh: '阶段按常用约定划分（回调线：标普和纳指 10%、费半 15%；熊市线：20%、费半 30%；熊市后从低点涨满 20% 单列一段）。历史比较只用低点已经确认的下跌；衰退按 NBER 事后认定，当时并不知道——所以“位置与历史”页另按当时的警报分组。', en: 'Phases follow the usual conventions (correction line: 10% for the S&P 500 and the Nasdaq-100, 15% for semiconductors; bear line: 20%, 30% for semiconductors; up 20% from a bear’s low is a phase of its own). The comparison uses only falls whose low is confirmed; recessions are NBER’s dates, known only later — so the page “Position and history” also groups the falls by the alerts lit at the time.' })));
  }

  // ---------- 1b. how far to the bottom: past falls of the same depth ----------
  function posChart(el, P) {
    const c = U.chart(el); if (!c) return; const tk = U.tokens();
    const rows = [zh() ? '本轮' : 'This fall', zh() ? '无衰退' : 'No recession', zh() ? '伴随衰退' : 'Recession'];
    const jit = (k) => (((k * 0.6180339) % 1) - 0.5) * 0.44;
    const pts = (rec, row) => P.eps.filter(z => z.recession === rec).map((z, k) => ({ value: [z.final, row + jit(k)], z }));
    const minX = Math.floor(Math.min(-P.Ln.bear - 0.05, P.mdd, ...P.eps.map(z => z.final)) * 10) / 10;
    const meds = []; if (P.g.norec.n) meds.push([P.g.norec.med, 1]); if (P.g.rec.n) meds.push([P.g.rec.med, 2]);
    const fmtZ = (z) => `${iso(z.pk)} ${zh() ? '高点' : 'peak'}<br>${zh() ? '最终' : 'final'} <b>${pct(z.final, 0)}</b> (${iso(z.tr)})<br>${zh() ? '跌到本轮深度之后又跌' : 'further after this depth'} ${pct(z.more, 0)}<br>${zh() ? '当时警报' : 'alerts then'} ${z.ac >= 0 ? z.ac : '—'}${fin(z.r12) ? `<br>${zh() ? '12 个月后' : '12 months on'} ${pct(z.r12, 0, true)}` : ''}`;
    c.setOption(U.baseOpt(tk, {
      grid: { left: 8, right: 18, top: 26, bottom: 8, containLabel: true },
      tooltip: { trigger: 'item', confine: true, backgroundColor: tk.surface, borderColor: tk.rule, textStyle: { color: tk.ink, fontSize: 12.5 }, formatter: (p) => (p.data && p.data.z ? fmtZ(p.data.z) : p.data && p.data.tip ? p.data.tip : '') },
      xAxis: { type: 'value', min: minX, max: 0, inverse: true, axisLabel: { color: tk.muted, fontSize: 11.5, formatter: (v) => (v ? pct(v, 0) : '0') }, splitLine: { lineStyle: { color: tk.rule } } },
      yAxis: { type: 'value', min: -0.5, max: 2.5, interval: 0.5, inverse: true, axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { color: tk.ink2, fontSize: 12, formatter: (v) => (Number.isInteger(v) ? rows[v] || '' : '') } },
      series: [
        { name: rows[1], type: 'scatter', symbolSize: 9, itemStyle: { color: tk.s[1], opacity: 0.75 }, data: pts(false, 1),
          markLine: { silent: true, symbol: 'none', lineStyle: { color: tk.ruleStrong, type: 'dashed' }, label: { color: tk.muted, fontSize: 11, position: 'start', formatter: (p) => p.name }, data: [{ xAxis: -P.Ln.corr, name: (root.innerWidth || 1200) < 640 ? '' : zh() ? '回调线' : 'correction' }, { xAxis: -P.Ln.bear, name: zh() ? '熊市线' : 'bear line' }] } },
        { name: rows[2], type: 'scatter', symbolSize: 9, itemStyle: { color: tk.s[2], opacity: 0.8 }, data: pts(true, 2) },
        { name: zh() ? '中位' : 'median', type: 'scatter', symbol: 'rect', symbolSize: [3, 26], itemStyle: { color: tk.ink }, data: meds.map(m => ({ value: m, tip: (zh() ? '中位 ' : 'median ') + pct(m[0], 0) })) },
        { name: rows[0], type: 'line', symbol: 'none', lineStyle: { width: 8, color: tk.ink2, opacity: 0.3, cap: 'round' }, data: [[0, 0], [P.mdd, 0]], silent: true },
        { name: rows[0], type: 'scatter', data: [{ value: [P.mdd, 0], symbol: 'circle', symbolSize: 10, itemStyle: { color: tk.ink2 }, tip: (zh() ? '本轮最深 ' : 'deepest so far ') + pct(P.mdd, 1) + ' (' + iso(P.lo) + ')' }, { value: [P.dd, 0], symbol: 'triangle', symbolRotate: 180, symbolSize: 13, itemStyle: { color: tk.accent }, tip: (zh() ? '今天 ' : 'today ') + pct(P.dd, 1) }] },
      ],
    }), true);
  }
  function posSection(host) {
    const k = RS.pos, P = R.position(k);
    const title = { zh: '离底部还有多远：历史上跌到同样深度之后', en: 'How far to the bottom: after past falls of the same depth' };
    if (!P) { host.appendChild(card('rg-pos', title, null, h('p', { class: 'note' }, zh() ? '没有这个指数的数据。' : 'No data for this index.'))); return; }
    const g = P.g, chartEl = h('div', { class: 'chart short' });
    const rowDef = [['all', { zh: '全部', en: 'All' }], ['norec', { zh: '没有衰退', en: 'Without a recession' }], ['rec', { zh: '伴随衰退（NBER，事后才知道）', en: 'With a recession (NBER, known only later)' }], ['a01', { zh: '当时警报 0–1 项', en: '0–1 alerts at the time' }], ['a2', { zh: '当时警报 ≥ 2 项', en: '2 or more alerts at the time' }]];
    const curRow = rtGroup(P);
    const finCell = (G) => (!G.n ? '—' : G.n <= 3 ? grpDepth(G) : h('span', null, h('b', null, pct(G.med, 0)), h('span', { class: 'muted small' }, ` [${pct(G.shallow, 0)}, ${pct(G.deep, 0)}]`)));
    const tbl = h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', null, h('tr', null, ...[[zh() ? '这些下跌' : 'These falls'], [zh() ? '次数' : 'Count'], [zh() ? '最终跌幅 [中间一半]' : 'Final fall [middle half]'], [zh() ? '从今天再跌' : 'From today'], [zh() ? `未破 ${pct(-P.Ln.bear, 0)}` : `Held ${pct(-P.Ln.bear, 0)}`], [zh() ? '到最低点' : 'Peak to low'], [zh() ? '12 个月后更高' : 'Higher in 12 mo.'], [zh() ? '12 个月后中位' : '12 mo., median'], [P.f3 ? (zh() ? `${FUND[P.f3]}* 12 个月后（最差）` : `${FUND[P.f3]}* 12 mo. (worst)`) : null]].filter(z => z[0]).map(z => h('th', null, z[0])))),
      h('tbody', null, rowDef.map(([id, lab]) => { const G = g[id]; const imp = G.n >= 4 ? R.impliedFromToday(P, G.med) : NaN; return h('tr', { class: id === curRow ? 'rg-cur' : '' },
        h('td', null, L(lab), id === curRow ? h('span', { class: 'rg-state on', style: { marginLeft: '6px' } }, zh() ? '现在' : 'now') : null),
        h('td', null, G.n), h('td', null, finCell(G)), h('td', { class: U.signCls(imp) }, fin(imp) ? pct(imp, 0) : '—'),
        h('td', null, G.n ? `${Math.round(G.stop * G.n)}/${G.n}` : '—'), h('td', null, G.n ? U.dur(G.days) : '—'),
        h('td', null, G.n12 ? `${Math.round(G.up12 * G.n12)}/${G.n12}` : '—'), h('td', { class: U.signCls(G.r12) }, G.n12 ? pct(G.r12, 0, true) : '—'),
        P.f3 ? h('td', { class: U.signCls(G.r3) }, G.n3 ? pct(G.r3, 0, true) + ` (${pct(G.r3min, 0, true)})` : '—') : null); }))));
    // the falls one by one
    const epRows = P.eps.slice().reverse().map(z => h('tr', null, h('td', null, iso(z.pk)), h('td', null, iso(z.at)), h('td', null, iso(z.tr)), h('td', { class: 'neg' }, pct(z.final, 0)), h('td', { class: 'neg' }, pct(z.more, 0)), h('td', null, iso(z.rec)),
      h('td', null, z.recession ? (zh() ? '是' : 'yes') : (zh() ? '否' : 'no')), h('td', null, z.ac >= 0 ? z.ac : '—'), h('td', { class: U.signCls(z.r12) }, pct(z.r12, 0, true)), P.f3 ? h('td', { class: U.signCls(z.r3) }, pct(z.r3, 0, true)) : null));
    const list = h('details', { class: 'rg-eps' }, h('summary', null, zh() ? `逐次列出这 ${P.eps.length} 次下跌` : `The ${P.eps.length} falls one by one`),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...[zh() ? '高点' : 'Peak', zh() ? `跌到 ${pct(-P.depth, 1)} 的日子` : `Reached ${pct(-P.depth, 1)}`, zh() ? '最低点' : 'Low', zh() ? '最终跌幅' : 'Final fall', zh() ? '之后又跌' : 'Further fall', zh() ? '收复前高' : 'Back to the high', zh() ? '衰退' : 'Recession', zh() ? '当时警报' : 'Alerts then', zh() ? '12 个月后' : '12 months on', P.f3 ? FUND[P.f3] + '*' : null].filter(Boolean).map(s => h('th', null, s)))), h('tbody', null, epRows))));
    // the read, in words
    const caught = P.eps.filter(z => z.ac >= 0 && z.ac <= 1 && z.final <= -P.Ln.bear).map(z => `${Core.year[z.pk]}（${pct(z.final, 0)}）`);
    const caughtEn = P.eps.filter(z => z.ac >= 0 && z.ac <= 1 && z.final <= -P.Ln.bear).map(z => `${Core.year[z.pk]} (${pct(z.final, 0)})`);
    const crossed = P.mdd <= -P.Ln.bear, rid = rtGroup(P), RG = rid ? g[rid] : null, rimp = RG && RG.n >= 4 ? R.impliedFromToday(P, RG.med) : NaN;
    const words = P.mdd > -R.POS_MIN || !g.all.n ? posShort(P) : zh()
      ? `${b(nm(k))}：${b(L(PHASE[P.phase]))}。距高点 ${b(pct(P.dd, 1))}，本轮最深 ${pct(P.mdd, 1)}（${iso(P.lo)}），已持续 ${U.dur(P.days)}。<br>${sinceYr(P)} 年以来跌到这么深的 ${g.all.n} 次下跌，最终${grpWords(g.all)}${crossed ? '' : g.all.stop > 0 ? `，${Math.round(g.all.stop * g.all.n)} 次没跌破熊市线` : '，后来全都跌破了熊市线'}，从高点到最低点中位 ${U.dur(g.all.days)}${g.all.n12 ? `；跌到这个深度之后 12 个月，${Math.round(g.all.up12 * g.all.n12)}/${g.all.n12} 次更高` : ''}。<br>决定深浅的是有没有衰退：没有衰退的 ${g.norec.n} 次${grpWords(g.norec, true)}，伴随衰退的 ${g.rec.n} 次${grpWords(g.rec, true)}——但衰退往往事后才知道。<br>按现在能知道的：${RG ? `警报 ${P.alerts.lit}/${P.alerts.known}，当时警报同样${rid === 'a01' ? '只有 0–1 项' : '有 2 项以上'}的 ${RG.n} 次${grpWords(RG, true)}${fin(rimp) ? `，相当于从今天再跌约 ${b(pct(-rimp, 0))}` : ''}。` : '警报数据不全。'}${rid === 'a01' && caught.length ? `其中 ${caught.join('、')} 当时警报也不多，${crossed ? '最后仍跌到了括号里的深度' : '最后都跌破了熊市线'}：在下跌早期，警报区分不了深浅，它更适合确认衰退型熊市。` : ''}`
      : `${b(nm(k))}: ${b(L(PHASE[P.phase]))}. ${b(pct(P.dd, 1))} from the high, ${pct(P.mdd, 1)} at the deepest (${iso(P.lo)}), ${U.dur(P.days)} so far.<br>Since ${sinceYr(P)}, ${g.all.n} falls went this deep and ended ${grpWords(g.all)}${crossed ? '' : g.all.stop > 0 ? `; ${Math.round(g.all.stop * g.all.n)} stopped before the bear line` : '; all went on to cross the bear line'}; peak to low took ${U.dur(g.all.days)} at the median${g.all.n12 ? `; twelve months after reaching this depth, ${Math.round(g.all.up12 * g.all.n12)} of ${g.all.n12} were higher` : ''}.<br>Recessions decide the depth: without one (${g.norec.n}) ${grpWords(g.norec, true)}, with one (${g.rec.n}) ${grpWords(g.rec, true)} — but a recession is often known only later.<br>With what is known now: ${RG ? `alerts ${P.alerts.lit} of ${P.alerts.known}; the ${RG.n} falls with ${rid === 'a01' ? 'only 0–1' : '2 or more'} alerts at the time ended ${grpWords(RG, true)}${fin(rimp) ? `, about ${b(pct(-rimp, 0))} more from today` : ''}.` : 'too few alerts known.'}${rid === 'a01' && caughtEn.length ? ` Of these, ${caughtEn.join(', ')} still ${crossed ? 'fell as far as shown' : 'went past the bear line'}: early in a fall the alerts cannot tell deep from shallow; they confirm recession bears.` : ''}`;
    host.appendChild(card('rg-pos', title, { zh: `以本轮已经跌到的深度（${pct(P.mdd, 1)}）为条件，${sinceYr(P)} 年以来`, en: `Given the depth this fall has reached (${pct(P.mdd, 1)}), since ${sinceYr(P)}` },
      take(words), chartEl, tbl, list,
      noteP({ zh: '每个点是一次历史下跌（从高点到重新创新高）的最终跌幅；只比较跌到至少和本轮一样深的下跌（不足 5% 按 5%）。“相当于从今天再跌”把各组的中位最终跌幅换算成从今天价格起的跌幅（4 次以下不算）。“当时警报”是跌到这个深度那天亮着的结构性熊市警报数，当时就能知道（1970 年代起有数据）；衰退分组是事后认定。12 个月后为含分红的总回报；3 倍基金上市前为模拟值。样本少（纳指 1985 年起、费半 1994 年起），这是历史分布，不是预测。', en: 'Each dot is the final fall of a past decline (peak to a new high); only falls at least as deep as this one count (5% at least). “From today’s price” turns each group’s median final fall into a fall from today’s price (not shown for fewer than four). “Alerts then” is the number of structural-bear alerts lit on the day the fall reached this depth, known at the time (data from the 1970s); the recession groups are known only later. Twelve-month figures are total returns; the 3× funds are simulated before launch. Few cases (the Nasdaq-100 from 1985, semiconductors from 1994): a past distribution, not a forecast.' })));
    requestAnimationFrame(() => { try { posChart(chartEl, P); } catch (e) { console.error(e); } });
  }

  // ---------- 1c. what would change the read ----------
  // The boundaries of the moment, each with what followed when it was reached before (relate.js)
  function trigSection(host) {
    const i = last(), al = R.alertsAt(i), X = R.rel, rows = [], narrow = (root.innerWidth || 1200) < 640; // on a phone the meaning goes under the condition
    const row = (cond, now, dist, on, means) => rows.push(narrow ? h('tr', null, h('td', { style: { whiteSpace: 'normal', minWidth: '190px' } }, cond, h('div', { class: 'small ink2' }, means)), h('td', null, chip(on, { on: { zh: '已触发', en: 'Triggered' }, off: { zh: '未触发', en: 'Not yet' } }), h('div', { class: 'small', style: { whiteSpace: 'normal', minWidth: '92px', marginTop: '4px' } }, now, dist && dist !== '—' ? h('div', { class: 'muted' }, (/^[+\-−\d]/.test(dist) ? (zh() ? '距离 ' : 'to go: ') : '') + dist) : null))) : h('tr', null, h('td', { style: { whiteSpace: 'normal', minWidth: '200px' } }, cond), h('td', null, chip(on, { on: { zh: '已触发', en: 'Triggered' }, off: { zh: '未触发', en: 'Not yet' } })), h('td', { style: { whiteSpace: 'normal', maxWidth: '150px' } }, now), h('td', { style: { whiteSpace: 'normal', maxWidth: '180px' } }, dist), h('td', { class: 'small', style: { whiteSpace: 'normal', minWidth: '300px', textAlign: 'left' } }, means)));
    const grp = (t0) => rows.push(h('tr', { class: 'grp' }, h('td', { colspan: narrow ? 2 : 5 }, t0)));
    for (const k of ['SPX', 'NDX', 'SOX']) {
      const P = R.position(k); if (!P) continue; grp(nm(k));
      const Ln = P.Ln, falling = P.mdd <= -Ln.corr, U0 = X.upSignals(k, Ln.corr).list, D0 = X.downSignals(k).list, u = (id) => U0.find(z => z.id === id), step = pct(X.REB[k], 0), rec = (z) => `${pct(z.ok / z.n, 0)} (${z.ok}/${z.n})`;
      const vsMa = -P.to200 / (1 + P.to200), M = u('up1ma200'), B = D0.find(z => z.id === 'b200'), up1 = P.reb >= X.REB[k];
      if (falling) row(zh() ? `往上：从低点涨 ${step} 以上，且站上 200 日线` : `Up: ${step} or more off the low and above the 200-day average`, `${pct(P.reb, 1, true)}${zh() ? '；对 200 日线 ' : '; vs 200-day '}${pct(vsMa, 1, true)}`, M.now === 1 ? '—' : [up1 ? '' : (zh() ? '涨幅差 ' : 'rebound short by ') + pct((1 + X.REB[k]) / (1 + P.reb) - 1, 1), P.to200 > 0 ? (zh() ? '均线差 ' : 'average ') + pct(P.to200, 1, true) : ''].filter(Boolean).join(zh() ? '、' : ', '), M.now,
        zh() ? `历史上这样之后低点守住的比例是 ${rec(M)}；只看涨幅是 ${rec(u('up1'))}。满足了，“低点已过”就更可信。` : `After this the low held ${rec(M)} of the time, against ${rec(u('up1'))} for the rebound alone. Once met, the low being in becomes more credible.`);
      if (P.phase === 'bear' || P.phase === 'newbull') row(zh() ? '往上：从熊市低点涨满 20%' : 'Up: 20% from the bear market’s low', (zh() ? '已反弹 ' : 'up ') + pct(P.reb, 1, true), P.top >= 0.2 ? '—' : pct(P.toNewBull, 1, true), P.top >= 0.2 ? 1 : 0, (() => { const Z = X.rebounds(k, Ln.bear, 0.2), ok = Z.filter(z => z.held).length; return zh() ? `常用的“熊市结束”定义，但不可靠：历史上熊市里这样涨过 ${Z.length} 次，低点守住 ${ok} 次。` : `The usual definition of the end of a bear market, but not a reliable one: of ${Z.length} such rises in past bear markets, ${ok} were from the final low.`; })());
      if (fin(P.toBear)) { const C = R.conversion(k), cur = C.rows.filter(z => z.d <= -P.mdd + 1e-9).pop(); row(zh() ? `往下：跌破熊市线（${pct(-Ln.bear, 0)}）` : `Down: the bear line (${pct(-Ln.bear, 0)})`, pct(P.dd, 1), pct(P.toBear, 1), 0, cur && P.mdd <= -Ln.corr ? (zh() ? `从回调变成熊市。历史上最深跌到过 ${pct(-cur.d, 1)} 的 ${cur.n} 次下跌，${cur.bear} 次最终跌破。` : `A correction becomes a bear market. Of the ${cur.n} past falls that reached ${pct(-cur.d, 1)}, ${cur.bear} went on to cross it.`) : (zh() ? '从回调变成熊市。' : 'A correction becomes a bear market.')); }
      else row(zh() ? '往下：跌破这一轮的低点' : 'Down: a new low for this fall', `${zh() ? '高出低点 ' : 'above the low by '}${pct(P.reb, 1)}`, pct(1 / (1 + P.reb) - 1, 1), 0, zh() ? '之前的反弹就成了熊市里的反弹，阶段退回“熊市”。' : 'The rebound becomes a rally within the bear market, and the phase goes back to “bear market”.');
      if (falling && P.to200 <= 0) { const Lt = X.lights(k), W = Lt && Lt.now >= 0 ? Lt.now : -1; row(zh() ? '往下：收盘跌回 200 日线下方' : 'Down: back below the 200-day average', pct(vsMa, 1, true), pct(P.to200, 1), 0,
        (M.now === 1 ? (zh() ? '上面“往上”的条件不再成立，看均线的划分法转熊。' : 'The condition for “up” above no longer holds, and the method that reads the average says bear.') : (zh() ? '离上面“往上”的条件更远，看均线的划分法转熊。' : 'The condition for “up” above is then further away, and the method that reads the average says bear.')) + (W >= 0 ? (zh() ? `要紧的是当时亮几盏灯：历史上均线下方、和今天一样亮 ${W} 盏的月末，之后一年再大跌的有 ${Lt.below[W].hit}/${Lt.below[W].n}；亮满 3 盏的有 ${Lt.below[3].hit}/${Lt.below[3].n}。` : ` What matters is how many of the three lights are on: of past month ends below the average with ${W} on, as today, ${Lt.below[W].hit} of ${Lt.below[W].n} were followed by a deep fall within a year; with all three on, ${Lt.below[3].hit} of ${Lt.below[3].n}.`) : '')); }
      if (!falling) row(zh() ? '往下：跌破 200 日线' : 'Down: below the 200-day average', pct(vsMa, 1, true), P.to200 < 0 ? pct(P.to200, 1) : '—', P.to200 > 0 ? 1 : 0, zh() ? `单独看不算预警：历史上每次从新高之后跌破，后面真是熊市的只有 ${rec(B)}。` : `No warning by itself: of its first breaks after a new high, only ${rec(B)} led to a bear market.`);
    }
    grp(zh() ? '宏观与行业' : 'Economy and industry');
    const inv = X.v('curve18')[i], pc = ['SPX', 'NDX', 'SOX'].filter(k => R.A[k]).map(k => [k, X.pair(k, 'curveInv18', 252).cells[0]]);
    if (fin(inv)) row(zh() ? '收益率曲线（10年−3个月）倒挂' : 'The yield curve (10y − 3m) inverts', pp(R.curve().K.v[i]), zh() ? `18 个月内最低 ${pp(inv)}` : `18-month low ${pp(inv)}`, inv < 0 ? 1 : 0, zh() ? `和趋势合起来是最有用的一对：倒挂后 18 个月内、指数又在 200 日线下方时，之后一年再大跌的比例是 ${pc.map(([k, c]) => `${nm(k)} ${pct(c.deep, 0)}`).join('、')}。` : `Together with the trend the most telling pair: within 18 months of an inversion and below the 200-day average, a deep fall followed within a year ${pc.map(([k, c]) => `${pct(c.deep, 0)} (${nm(k)})`).join(', ')} of the time.`);
    const TL = ['SPX', 'NDX', 'SOX'].filter(k => R.A[k]).map(k => [k, X.lights(k)]).filter(z => z[1]), ld = R.lending(), se = R.sentiment();
    if (TL.length && ld && se && TL[0][1].now >= 0) row(zh() ? '三盏灯亮起：收益率曲线、银行放贷、消费者信心' : 'The three lights: yield curve, bank lending, consumer sentiment', `${TL[0][1].now}/3`, zh() ? `银行净收紧 ${pp(ld.K.v[i], 1)}%（到 20% 亮）；信心一年 ${pp(se.K.v[i], 1)}（到 −10 亮）` : `banks ${pp(ld.K.v[i], 1)}% (on at 20%); sentiment ${pp(se.K.v[i], 1)} in a year (on at −10)`, TL[0][1].now > 0 ? 1 : 0,
      zh() ? `指数在 200 日线下方时，亮 0、1、2、3 盏之后一年再大跌的比例：${TL.map(([k, z]) => `${nm(k)} ${z.below.map(r => pct(r.share, 0)).join('、')}`).join('；')}。` : `Below the 200-day average, a deep fall followed within a year with 0, 1, 2 and 3 on: ${TL.map(([k, z]) => `${nm(k)} ${z.below.map(r => pct(r.share, 0)).join(', ')}`).join('; ')}.`);
    row(zh() ? '衰退与信用警报亮到 2 项' : 'Two recession or credit alerts on', `${al.lit}/${al.known}`, al.lit >= 2 ? '—' : (zh() ? `还差 ${2 - al.lit} 项` : `${2 - al.lit} more`), al.known >= 4 ? (al.lit >= 2 ? 1 : 0) : -1,
      zh() ? '杠杆上限降到 2 倍。亮到 3 项是衰退与信用型熊市（T3）的确认条件，刻度盘转到国库券。' : 'Leverage capped at 2×. Three confirm a recession-and-credit bear market (T3), and the dial moves to T-bills.');
    const s = R.semiLatest(), g = R.semiFalls(), q = g && g.negNoRec;
    if (s) row(zh() ? '全球芯片销售额低于一年前' : 'Worldwide chip sales below a year earlier', pct(s.yoy, 0, true) + (zh() ? `（${s.m}）` : ` (${s.m})`), '—', s.yoy < 0 ? 1 : 0,
      q && q.n ? (zh() ? `行业下行（T2）：历史上跌 20% 以上、期间销售额转负而没有衰退的 ${q.n} 轮下跌，费半跌 ${pct(-q.max, 0)} 至 ${pct(-q.min, 0)}（中位 ${pct(-q.med, 0)}），历时 ${Math.round(q.d0 / 30.44)}–${Math.round(q.d1 / 30.44)} 个月。` : `An industry downturn (T2): in the ${q.n} falls of 20% or more with falling sales and no recession, semiconductors lost ${pct(-q.max, 0)} to ${pct(-q.min, 0)} (median ${pct(-q.med, 0)}) over ${Math.round(q.d0 / 30.44)}–${Math.round(q.d1 / 30.44)} months.`) : '');
    grp(zh() ? '杠杆' : 'Leverage');
    for (const f of ['TQ3', 'SX3']) {
      const Pv = R.VOL_RULE[f], x = R.measures(Pv.idx), gr = R.volGear(f); if (!x || !gr) continue; const v = x.vol[x.e], g0 = gr[x.e];
      if (g0 === 1) row(zh() ? `${FUND[f]} 回到 3 倍：${nm(Pv.idx)} 20 日波动低于 ${pct(Pv.lo, 0)}` : `${FUND[f]} back to 3×: ${nm(Pv.idx)} 20-day volatility below ${pct(Pv.lo, 0)}`, pct(v, 0), (zh() ? '还要降 ' : 'down ') + Math.max(1, Math.round((v - Pv.lo) * 100)) + (zh() ? ' 个百分点' : ' points'), 0, zh() ? '波动损耗降到 3 倍划算的水平（警报不设上限时）。' : 'The volatility drain is low enough for 3× to pay (unless the alerts cap it).');
      else if (g0 === 3) row(zh() ? `${FUND[f]} 降到 1 倍：${nm(Pv.idx)} 20 日波动高于 ${pct(Pv.hi, 0)}` : `${FUND[f]} down to 1×: ${nm(Pv.idx)} 20-day volatility above ${pct(Pv.hi, 0)}`, pct(v, 0), (zh() ? '还差 ' : 'up ') + Math.max(1, Math.round((Pv.hi - v) * 100)) + (zh() ? ' 个百分点' : ' points'), 0, zh() ? '波动损耗超过 3 倍的收益优势。' : 'The volatility drain outweighs the 3× gain.');
    }
    host.appendChild(card('rg-trig', { zh: '什么情况下判断要改', en: 'What would change the read' }, { zh: '往上、往下各看哪条线，触到之后历史上怎样；每天更新', en: 'Which line to watch above and below, and what followed before; updated daily' },
      h('div', { class: 'table-wrap' }, h('table', { class: 'data rg-trig' }, h('thead', null, h('tr', null, ...(narrow ? [zh() ? '条件和含义' : 'Condition and meaning', zh() ? '现在' : 'Now'] : [zh() ? '条件' : 'Condition', zh() ? '状态' : 'State', zh() ? '现在' : 'Now', zh() ? '距离' : 'Distance', zh() ? '触发后意味着' : 'What it means']).map((t0, j) => h('th', j === 4 ? { style: { textAlign: 'left' } } : null, t0)))), h('tbody', null, rows)))));
  }

  // ---------- 1d. signs of a top and of a bottom ----------
  // The signs people quote, each with what followed the days it was on (the page's index, 12 months), and whether that
  // supports calling it a sign at all
  function signsSection(host) {
    const i = last(), k = RS.pos, ddX = (R.ASSETS[k] || {}).dd || 0.2;
    const item = (id, name, now) => { const st = R.state(id), c = st ? R.cond(st, k, 252) : null, v = verdict(id); return { id, name, now, st: st ? st[i] : -1, c: c && c.on.n && c.off.n ? c : null, say: v.say, p: v.p, k: v.k }; };
    const ind = (id) => { const d = IND.find(z => z.id === id); let now = null; try { now = d.now(); } catch (e) { now = null; } return Object.assign(item(id, L(d.name), now ? now.text : ''), { link: true }); };
    const manual = (id, name, test, txt) => { const m = R.man(id); if (!m || !fin(m.x)) return { id, name: L(name), st: -1, now: zh() ? '没有读数' : 'no reading', c: null, say: 'na' }; const old = R.ageDays(m.date) > (m.stale || 60); return { id, name: L(name), st: old ? -1 : test(m.x) ? 1 : 0, now: L(m.value) + (zh() ? `（${m.date}${old ? '，已过期' : ''}）` : ` (${m.date}${old ? ', out of date' : ''})`), c: null, say: 'na' }; };
    const vol = (key) => { const x = R.measures(key), p = x ? volPctl(key, x.vol[x.e]) : NaN, c = pct(R.volCut(key), 0); return item('vol' + key, zh() ? `${nm(key)} 20 日波动 ≥ ${c}（2010 年以来最高的一成）` : `${nm(key)} 20-day volatility at ${c} or more (the top tenth since 2010)`, x ? pct(x.vol[x.e], 0) + (fin(p) ? (zh() ? `，2010 年以来百分位 ${Math.round(p * 100)}` : `, percentile ${Math.round(p * 100)} since 2010`) : '') : ''); };
    const TOP = ['curveInv18', 'sloos20', 'cape30', 'soxMom80', 'soxRel50', 'semiHot', 'hygWeak', 'hike', 'realRise', 'rspWeak', 'qqewWeak'].map(ind).concat([manual('bofaBB', { zh: '美银牛熊指标 ≥ 8（卖出区）', en: 'BofA Bull & Bear indicator at 8 or more (sell zone)' }, (x) => x >= 8)]);
    const BOT = [ind('vix30'), ind('vixInv'), vol('NDX'), vol('SOX'), manual('aaiiBears', { zh: 'AAII 看空比例 ≥ 50%（散户极度悲观）', en: 'AAII bears at 50% or more (extreme pessimism)' }, (x) => x >= 0.5)];
    const ord = { yes: 0, hint: 1, no: 2, rev: 3, few: 4, na: 5 };
    const tab = (arr) => h('div', { class: 'table-wrap' }, h('table', { class: 'data rg-signs' }, h('thead', null, h('tr', null, ...[zh() ? '迹象' : 'Sign', zh() ? '历史怎么说' : 'What the record says', zh() ? '状态' : 'State', zh() ? '读数' : 'Reading', zh() ? `12 个月内跌超 ${pct(ddX, 0)}：亮 / 未亮` : `A ${pct(ddX, 0)} fall within 12 months: on / off`, zh() ? '其后一年几何平均：亮 / 未亮' : 'Next year, geo mean: on / off', zh() ? '碰巧的概率' : 'Chance of luck', zh() ? '亮过几段' : 'Stretches on'].map(t0 => h('th', null, t0)))),
      h('tbody', null, arr.sort((p, q) => ord[p.say] - ord[q.say]).map(z => h('tr', null, h('td', { style: { whiteSpace: 'normal', minWidth: '150px' } }, z.link ? h('a', { href: '#regime', onclick: (e) => { e.preventDefault(); openAt('signals', 'rg-i-' + z.id); } }, z.name) : z.name), h('td', null, sayChip(z.say)), h('td', null, chip(z.st)), h('td', { class: 'small', style: { whiteSpace: 'normal', minWidth: '150px', textAlign: 'left' } }, z.now),
        h('td', null, z.c ? h('span', null, h('b', null, pct(z.c.on.deep, 0)), h('span', { class: 'muted small' }, ' / ' + pct(z.c.off.deep, 0))) : '—'), h('td', null, z.c ? h('span', null, h('b', { class: U.signCls(z.c.on.geo) }, pct(z.c.on.geo, 0, true)), h('span', { class: 'muted small' }, ' / ' + pct(z.c.off.geo, 0, true))) : '—'), h('td', null, fin(z.p) ? pct(z.p, z.p < 0.1 ? 1 : 0) : '—'), h('td', null, z.k || '—'))))));
    const tT = tab(TOP), tB = tab(BOT), count = (arr) => { const f = (w) => arr.filter(z => z.say === w), on = (g) => g.filter(z => z.st === 1).length, y = f('yes'), n = f('hint'); return zh() ? `经得起检验的 ${b(y.length)} 项${y.length ? `（现在亮 ${on(y)} 项）` : ''}，有线索的 ${b(n.length)} 项${n.length ? `（现在亮 ${on(n)} 项）` : ''}` : `${b(y.length)} stand${y.length === 1 ? 's' : ''} up to testing${y.length ? ` (${on(y)} on now)` : ''} and ${b(n.length)} give${n.length === 1 ? 's' : ''} a hint${n.length ? ` (${on(n)} on now)` : ''}`; };
    host.appendChild(card('rg-signs', { zh: '常说的顶部迹象和恐慌迹象，历史支持吗', en: 'The usual signs of a top and of panic: does the record support them?' }, { zh: `按 ${nm(k)} 其后 12 个月检验`, en: `Tested on the next 12 months of ${nm(k)}` },
      take(zh() ? `${TOP.length} 项顶部迹象里，${count(TOP)}。${BOT.length} 项恐慌（抄底）迹象里，${count(BOT)}。其余的亮不亮，之后没有可靠的区别，不该当成信号。` : `Of ${TOP.length} signs of a top, ${count(TOP)}. Of ${BOT.length} signs of panic (buying signs), ${count(BOT)}. For the rest, on or off made no dependable difference: they should not be read as signals.`),
      h('h4', { class: 'sh-h4' }, zh() ? '顶部与过热' : 'A top, overheating'), tT, h('h4', { class: 'sh-h4', style: { marginTop: '12px' } }, zh() ? '恐慌' : 'Panic'), tB,
noteP({ zh: L(SAY_NOTE()) + '比例和回报按交易日统计，检验用月末读数。换一个指数，结论可能不同。', en: L(SAY_NOTE()) + ' The shares and returns count sessions; the tests use month ends. Another index may tell a different story.' })));
  }

  // ---------- 2. structural-bear alerts ----------
  function alertsSection(host) {
    const i = last(), al = R.alertsAt(i);
    const info = {
      unemp: () => { const u = R.unemp(); return u && [(zh() ? '萨姆 ' : 'Sahm ') + pp(u.KS.v[i], 2) + SEP() + (zh() ? '3月均−12月均 ' : '3m − 12m ') + pp(u.KT.v[i], 2), zh() ? '萨姆 ≥ 0.5 或 3月均高于12月均' : 'Sahm ≥ 0.5 or 3-month above 12-month', R.mkIso(u.KU.mk[i])]; },
      claims: () => { const c = R.claims(); return c && [pct(c.K.v[i], 1, true), zh() ? '4 周均值同比 ≥ +15%' : '4-week average ≥ +15% y/y', c.K.d[i] >= 0 ? dayIso(c.K.d[i]) : '—']; },
      credit: () => { const c = R.credit(); return c && [pp(c.K.v[i]) + (zh() ? ' 个百分点' : ' pp'), zh() ? 'GZ 利差 3 个月走阔 ≥ ' + R.CREDIT_JUMP : 'GZ spread up ≥ ' + R.CREDIT_JUMP + ' pp in 3 months', R.mkIso(c.K.mk[i])]; },
      nfci: () => { const c = R.nfci(); const W = R.w.NFCI, lp = W && W.pts[W.pts.length - 1]; return c && [fin(c.K.v[i]) ? pp(c.K.v[i], 3) + (c.K.hand >= 0 && i >= c.K.hand ? (zh() ? '（手工核对）' : ' (kept by hand)') : '') : (zh() ? '停更（最后 ' : 'stopped (last ') + (lp ? dayIso(lp[0]) : '—') + ')', 'NFCI > 0', fin(c.K.v[i]) ? dayIso(c.K.d[i]) : '—']; },
      curveInv18: () => { const c = R.curve(); return c && [(zh() ? '当前 ' : 'now ') + pp(c.K.v[i]), zh() ? '18 个月内任一月 < 0' : 'any month below 0 in 18 months', R.mkIso(c.K.mk[i])]; },
    };
    const names = { unemp: { zh: '失业率上行', en: 'Unemployment rising' }, claims: { zh: '初请失业金激增', en: 'Jobless claims surging' }, credit: { zh: '信用利差走阔', en: 'Credit spreads widening' }, nfci: { zh: '金融条件偏紧', en: 'Financial conditions tight' }, curveInv18: { zh: '收益率曲线曾倒挂', en: 'Yield curve inverted recently' } };
    const rows = al.list.map(z => { const x = info[z.id](); return h('tr', null, h('td', null, L(names[z.id])), h('td', null, x ? x[0] : '—'), h('td', { class: 'small' }, x ? x[1] : '—'), h('td', null, chip(z.on)), h('td', { class: 'small muted' }, x ? x[2] : '—')); });
    // history of the count: share of days by count and what followed
    const ac = R.alertCount(); const tab = [0, 1, 2, 3].map(n => { const st = new Int8Array(Core.N).fill(-1); for (let q = 0; q < Core.N; q++) if (ac[q] >= 0) st[q] = (n === 3 ? ac[q] >= 3 : ac[q] === n) ? 1 : 0; return { n, c: R.cond(st, 'SPX', 252), c2: R.cond(st, 'NDX', 252) }; });
    host.appendChild(card('rg-alerts', { zh: '结构性熊市警报', en: 'Structural-bear alerts' }, { zh: '亮 2 项为黄色，3 项及以上为红色', en: 'Two on is yellow; three or more is red' },
      h('div', { class: 'rg-level lv' + al.level }, h('b', null, `${al.lit} / ${al.known}`), h('span', null, levelName(al.level) + (zh() ? '：' : ': ') + (al.level >= 2 ? (zh() ? '符合 T3（衰退与信用型熊市）的确认条件。' : 'meets the confirmation of T3 (recession and credit bear).') : al.level === 1 ? (zh() ? '两项亮灯，结构性熊市风险上升；杠杆上限降到 2 倍。' : 'two on: structural-bear risk rising; leverage capped at 2×.') : (zh() ? '衰退和信用层没有共振，下跌更可能属于 T0 或 T1。' : 'no joint signal from recession and credit: a fall is more likely T0 or T1.')))),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, h('th', null, zh() ? '警报' : 'Alert'), h('th', null, zh() ? '读数' : 'Reading'), h('th', null, zh() ? '亮灯条件' : 'On when'), h('th', null, zh() ? '状态' : 'State'), h('th', null, zh() ? '数据截至' : 'As of'))), h('tbody', null, rows))),
      h('div', { class: 'table-wrap', style: { marginTop: '10px' } }, h('table', { class: 'data' },
        h('thead', null, h('tr', null, h('th', null, zh() ? '亮灯项数（四项以上有数据的日子）' : 'Alerts on (days with four or more known)'), h('th', null, zh() ? '天数占比' : 'Share of days'), h('th', null, zh() ? '标普其后 12 个月几何平均' : 'S&P 500, next 12 months, geo mean'), h('th', null, zh() ? '回撤 ≥ 20% 概率' : 'Chance of a 20% fall'), h('th', null, zh() ? '纳指其后 12 个月几何平均' : 'Nasdaq-100, next 12 months'), h('th', null, zh() ? '回撤 ≥ 20% 概率' : 'Chance of a 20% fall'))),
        h('tbody', null, tab.map(r => h('tr', null, h('td', null, r.n === 3 ? '≥ 3' : String(r.n)), h('td', null, pct(r.c && r.c.share, 0)), h('td', { class: U.signCls(r.c && r.c.on.geo) }, r.c && r.c.on.n ? pct(r.c.on.geo, 1) + ` [${pct(r.c.on.lo, 0)}, ${pct(r.c.on.hi, 0)}]` : '—'), h('td', null, r.c && r.c.on.n ? pct(r.c.on.deep, 0) : '—'), h('td', { class: U.signCls(r.c2 && r.c2.on.geo) }, r.c2 && r.c2.on.n ? pct(r.c2.on.geo, 1) : '—'), h('td', null, r.c2 && r.c2.on.n ? pct(r.c2.on.deep, 0) : '—')))))),
      noteP({ zh: '前三项是研究报告里 T3 的确认条件。月度和周度数据按发布时滞处理（失业率次月 8 日、信用利差次月 10 日、NFCI 和初请 5 天后才算已知）；数据源停更超过约两个月（周度三周）的项按“无数据”计。信用利差、失业率和 NFCI 用的是修订后的历史，表中的历史统计会比实时使用时好看一些。', en: 'The first three are the reports’ confirmations of T3. Monthly and weekly data count as known only after publication (unemployment on the 8th of the next month, credit spreads on the 10th, the NFCI and claims five days on); a source more than about two months (weekly: three weeks) out of date counts as no data. Credit spreads, unemployment and the NFCI use revised history, so the table flatters what they would have shown at the time.' })));
  }

  // ---------- 3. leverage dial (summary) ----------
  function dialSummary(host) {
    const i = last(), r = Core.rfAnn[i], wrap = h('div', { class: 'grid-2' });
    const gearName = (g) => (g === 3 ? (zh() ? '3 倍' : '3×') : g === 2 ? (zh() ? '2 倍（一半 3 倍、一半 1 倍）' : '2× (half 3×, half 1×)') : g === 1 ? (zh() ? '1 倍（换成指数）' : '1× (the index)') : g === 0 ? (zh() ? '国库券' : 'T-bills') : '—');
    const whyTxt = { 0: null, 2: { zh: '两项结构性熊市警报亮灯：上限 2 倍。', en: 'Two structural-bear alerts on: capped at 2×.' }, 3: { zh: '三项以上警报亮灯：离场到国库券。', en: 'Three or more alerts on: out to T-bills.' }, 4: { zh: '费半 12 个月涨幅 ≥ 80%：SOXL 上限 1 倍。', en: 'Semiconductors up 80% in a year: SOXL capped at 1×.' } };
    for (const f of ['TQ3', 'SX3']) {
      const P = R.VOL_RULE[f], x = R.measures(P.idx), d = R.dial(f); if (!x || !d) continue;
      const g = d.g[x.e], base = R.volGear(f)[x.e], v = x.vol[x.e], be = R.breakEven(v, r, 0.01);
      const fund = Core.S[FUND[f]], fdd = fund ? (() => { let m = 0; for (let q = fund.s; q <= fund.e; q++) if (fund.v[q] > m) m = fund.v[q]; return fund.v[fund.e] / m - 1; })() : NaN;
      const dist = base === 1 ? (zh() ? `20 日波动 ${pct(v, 0)}，要降到 ${pct(P.lo, 0)} 以下才加回 3 倍。` : `20-day volatility ${pct(v, 0)}: back to 3× below ${pct(P.lo, 0)}.`) : (zh() ? `20 日波动 ${pct(v, 0)}，升到 ${pct(P.hi, 0)} 以上会降到 1 倍。` : `20-day volatility ${pct(v, 0)}: down to 1× above ${pct(P.hi, 0)}.`);
      wrap.appendChild(h('div', { class: 'card rg-dial' },
        h('div', { class: 'card-head' }, h('h3', null, FUND[f]), h('span', { class: 'sub' }, (zh() ? '按 ' : 'on ') + nm(P.idx) + (zh() ? ' 的波动' : '’s volatility'))),
        h('div', { class: 'rg-gear g' + g }, gearName(g)),
        whyTxt[d.why[x.e]] ? h('p', { class: 'small' }, L(whyTxt[d.why[x.e]])) : null,
        h('p', { class: 'small ink2' }, dist),
        h('p', { class: 'small ink2', html: zh() ? `按当前波动，指数一年要涨超过 ${b(pct(be, 0))}，3 倍才跑得赢 1 倍。${FUND[f]} 现在距自己的历史高点 ${b(pct(fdd, 0))}。` : `At today’s volatility the index must gain more than ${b(pct(be, 0))} a year for 3× to beat 1×. ${FUND[f]} is ${b(pct(fdd, 0))} from its own high.` })));
    }
    host.appendChild(card('rg-dial-now', { zh: '杠杆刻度盘', en: 'Leverage dial' }, { zh: '默认规则的当前档位（规则与回测见“杠杆与持仓”页）', en: 'Where the default rule stands today (rules and backtests on the page “Leverage and holdings”)' }, wrap,
      noteP({ zh: '档位是一条公开规则的输出，不是投资建议：基础档位由指数 20 日波动决定（TQQQ：低于 25% 用 3 倍、高于 30% 换 1 倍；SOXL：35% / 45%），结构性熊市警报和费半过热只设上限。', en: 'The gear is the output of a stated rule, not advice: the base gear follows the index’s 20-day volatility (TQQQ: 3× below 25%, 1× above 30%; SOXL: 35% / 45%); structural-bear alerts and overheated semiconductors only cap it.' })));
  }

  // ---------- 4. the layers ----------
  function layersSection(host) {
    const hs = [[63, zh() ? '3 个月' : '3 months'], [126, zh() ? '6 个月' : '6 months'], [252, zh() ? '12 个月' : '12 months']];
    const ctl = h('div', { class: 'controls' }, U.ctl(zh() ? '其后' : 'Horizon', U.seg('rgH', hs, RS.h, (v) => { RS.h = v; save(); App.renderView('regime'); })));
    const body = h('div', { class: 'stack' });
    for (const [lk, title, sub] of LAYERS) {
      const list = IND.filter(d => d.layer === lk);
      body.appendChild(h('h4', { class: 'sh-h4 rg-layer' }, L(title), h('span', { class: 'muted small' }, ' · ' + L(sub))));
      for (const d of list) {
        let now = null; try { now = d.now(); } catch (e) { now = null; }
        const st = R.state(d.id), cur = st ? st[last()] : -1;
        const det = h('details', { class: 'rg-ind', id: 'rg-i-' + d.id });
        const sum = h('summary', null, h('span', { class: 'rg-ind-name' }, L(d.name)), chip(cur), sayChip(verdict(d.id).say), h('span', { class: 'rg-ind-now small ink2' }, now ? now.text + (now.date && now.date !== '—' ? (zh() ? '（' : ' (') + now.date + (zh() ? '）' : ')') : '') : (zh() ? '暂无数据' : 'no data yet')));
        det.appendChild(sum);
        let filled = false;
        det.addEventListener('toggle', () => {
          if (det.open) OPEN.add(d.id); else OPEN.delete(d.id);
          if (!det.open || filled) return; filled = true;
          const chartEl = h('div', { class: 'chart short' });
          // (Element.append would print a null as the text "null")
          det.append(...[h('p', { class: 'small' }, L(d.what)), h('p', { class: 'small ink2' }, L(d.whyFn ? d.whyFn() : d.why)), d.caveat ? h('p', { class: 'small muted' }, (zh() ? '注意：' : 'Note: ') + L(d.caveat)) : null, chartEl,
            st ? condTable(st, RS.h) : h('p', { class: 'note' }, zh() ? '没有可用的历史。' : 'No history available.'),
            st ? peaksLine(st) : null,
            d.refs && d.refs.length ? h('p', { class: 'small' }, (zh() ? '出处：' : 'Sources: '), ...d.refs.flatMap((rk, j) => [j ? ' · ' : '', h('a', { href: REFS[rk][1], target: '_blank', rel: 'noopener' }, REFS[rk][0])])) : null].filter(Boolean));
          requestAnimationFrame(() => { try { seriesChart(chartEl, d.series()); } catch (e) { console.error(e); } });
        });
        body.appendChild(det);
        if (OPEN.has(d.id)) det.open = true;
      }
    }
    host.appendChild(card('rg-layers', { zh: '六层指标与它们的历史', en: 'Six layers of indicators and their record' }, { zh: '展开每一项：定义、为什么重要、历史走势（灰色为 NBER 衰退期）、亮灯之后发生了什么', en: 'Open any item: definition, why it matters, history (grey: NBER recessions), what followed' },
      ctl, body,
      noteP({ zh: '“亮灯之后”统计的是在该状态的每一个交易日买入、持有所选期限的结果：几何平均、亏损概率，以及期间最大跌幅超过“深度回撤”线（标普和纳指 20%、费半 30%、3 倍基金 50%）的概率。区间：把日子按约一个持有期分块、整块重抽 400 次的 90% 区间；“独立时段”是亮灯日子覆盖的块数。纳指100 和费半 1999/2001 年以前用价格指数，3 倍基金在上市前用指数模拟（3 × 日收益 − 2 × 国库券 − 成本）。', en: '“After days on” buys on every session in that state and holds for the horizon: the geometric mean, the chance of a loss, and the chance that the fall within the horizon passes the deep-fall line (20% for the S&P 500 and the Nasdaq-100, 30% for semiconductors, 50% for 3× funds). Intervals: the days are grouped in blocks of about one holding period and whole blocks are resampled 400 times (90% interval); “separate stretches” counts the blocks with the state on. The Nasdaq-100 and semiconductors use their price indices before 1999/2001, and the 3× funds are simulated before launch (3 × the daily return − 2 × the T-bill rate − cost).' }),
      noteP(SAY_NOTE()),
      noteP({ zh: '第七层（情绪）只有手工记录的读数，没有可回测的历史，见下方观察清单。', en: 'The seventh layer (sentiment) has only hand-kept readings and no testable history: see the watchlist below.' })));
  }

  // ---------- 5. templates ----------
  function templatesSection(host) {
    const k = RS.pos, x = R.measures(k), steps = k === 'SOX' ? [0.2, 0.3, 0.4, 0.5] : [0.1, 0.2, 0.3, 0.4]; const box = h('div'); if (!steps.includes(RS.fall)) RS.fall = k === 'SOX' ? 0.3 : 0.2;
    const ctl = h('div', { class: 'controls' }, U.ctl(zh() ? '首次跌满' : 'First close down', U.seg('rgFall', steps.map(f => [f, pct(f, 0)]), RS.fall, (v) => { RS.fall = v; save(); App.renderView('regime'); })));
    if (!x) { host.appendChild(card('rg-tpl', { zh: '熊市模板与历史', en: 'Bear-market templates and history' }, null, h('p', { class: 'note' }, zh() ? '缺少这个指数的数据。' : 'No data for this index.'))); return; }
    const lev = k === 'SOX' ? 'SX3' : 'TQ3';
    const bs = R.bears(k);
    const fundFall = (z) => { const F = R.A[lev]; if (!F || z.pk < F.s) return NaN; let m = Infinity; for (let i = z.pk; i <= z.tr; i++) m = Math.min(m, F.out[i]); return m / F.out[z.pk] - 1; };
    const T = Core.S.TLT, bond = (z) => (T && z.pk >= T.s && z.tr <= T.e ? T.v[z.tr] / T.v[z.pk] - 1 : NaN);
    const rowsB = bs.slice().reverse().map(z => h('tr', null,
      h('td', null, iso(z.pk)), h('td', null, iso(z.tr) + (z.ongoing ? (zh() ? '（进行中）' : ' (ongoing)') : '')), h('td', { class: 'neg' }, pct(z.depth, 1)),
      h('td', null, U.dur(z.days)), h('td', null, z.recession ? (zh() ? '是' : 'yes') : (zh() ? '否' : 'no')),
      h('td', null, z.rec >= 0 ? iso(z.rec) : (zh() ? '未收复' : 'not yet')), h('td', { class: U.signCls(bond(z)) }, pct(bond(z), 0, true)), k !== 'SPX' ? h('td', { class: 'neg' }, pct(fundFall(z), 0)) : null));
    const rec = bs.filter(z => z.recession && !z.ongoing), non = bs.filter(z => !z.recession && !z.ongoing);
    const med = (a) => { if (!a.length) return NaN; const s = a.slice().sort((p, q) => p - q); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
    const A = R.afterFall(k, RS.fall, k), A3 = R.afterFall(k, RS.fall, lev);
    const doneA = A.filter(z => z.done);
    const rowsA = A.slice().reverse().map((z, j) => { const z3 = A3[A.length - 1 - j]; return h('tr', null, h('td', null, iso(z.pk)), h('td', null, iso(z.at)), h('td', { class: 'neg' }, pct(z.more, 1)), h('td', null, U.dur(z.toLow)), h('td', { class: U.signCls(z.r6) }, pct(z.r6, 0)), h('td', { class: U.signCls(z.r12) }, pct(z.r12, 0)), h('td', { class: U.signCls(z3 && z3.r12) }, pct(z3 && z3.r12, 0))); });
    const r12 = A.filter(z => fin(z.r12)).map(z => z.r12);
    box.append(
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, h('th', null, zh() ? '高点' : 'Peak'), h('th', null, zh() ? '低点' : 'Low'), h('th', null, zh() ? '跌幅' : 'Fall'), h('th', null, zh() ? '历时' : 'Length'), h('th', null, zh() ? '伴随衰退' : 'Recession'), h('th', null, zh() ? '收复前高' : 'Back to the high'), h('th', null, zh() ? '同期长期国债（TLT）' : 'Long Treasuries (TLT) meanwhile'), k !== 'SPX' ? h('th', null, zh() ? '3 倍基金同期最深' : '3× fund, deepest') : null)), h('tbody', null, rowsB))),
      take(zh() ? `${b(nm(k))} 共 ${b(bs.length)} 次熊市（跌 ${pct(R.ASSETS[k].bear.D, 0)} 起算，低点以反弹 ${pct(R.ASSETS[k].bear.R, 0)} 确认）：伴随衰退的 ${rec.length} 次跌幅中位数 ${b(pct(med(rec.map(z => z.depth)), 0))}、历时中位数 ${b(U.dur(med(rec.map(z => z.days))))}；没有衰退的 ${non.length} 次中位数 ${b(pct(med(non.map(z => z.depth)), 0))}、${b(U.dur(med(non.map(z => z.days))))}。${bs.length > rec.length + non.length ? '这一次还没有结束，不算在两组里。' : ''}`
        : `${b(nm(k))}: ${b(bs.length)} bear markets (a fall of ${pct(R.ASSETS[k].bear.D, 0)}, the low confirmed by a ${pct(R.ASSETS[k].bear.R, 0)} rise). With a recession (${rec.length}): median fall ${b(pct(med(rec.map(z => z.depth)), 0))} over ${b(U.dur(med(rec.map(z => z.days))))}; without (${non.length}): ${b(pct(med(non.map(z => z.depth)), 0))} over ${b(U.dur(med(non.map(z => z.days))))}.${bs.length > rec.length + non.length ? ' The one under way is in neither group.' : ''}`),
      h('h4', { class: 'sh-h4', style: { marginTop: '14px' } }, zh() ? `首次跌满 ${pct(RS.fall, 0)} 之后` : `After the first close ${pct(RS.fall, 0)} below the high`),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, h('th', null, zh() ? '高点' : 'Peak'), h('th', null, zh() ? '跌满之日' : 'Day reached'), h('th', null, zh() ? '之后还跌' : 'Further fall'), h('th', null, zh() ? '距最终低点' : 'To the low'), h('th', null, zh() ? '6 个月后' : '6 months on'), h('th', null, zh() ? '12 个月后' : '12 months on'), h('th', null, (zh() ? '3 倍基金 12 个月后' : '3× fund, 12 months on')))), h('tbody', null, rowsA))),
      take(zh() ? `${A.length} 次里，之后还跌的中位数 ${b(pct(med(doneA.map(z => z.more)), 1))}；12 个月后上涨的占 ${b(pct(r12.filter(z => z > 0).length / Math.max(1, r12.length), 0))}，中位数 ${b(pct(med(r12), 0))}。` : `In ${A.length} cases the median further fall was ${b(pct(med(doneA.map(z => z.more)), 1))}; ${b(pct(r12.filter(z => z > 0).length / Math.max(1, r12.length), 0))} were higher 12 months on, median ${b(pct(med(r12), 0))}.`));
    host.appendChild(card('rg-tpl', { zh: '熊市模板与历史', en: 'Bear-market templates and history' }, { zh: '四类模板：T0 回调、T1 估值或政策型、T2 半导体行业下行、T3 衰退与信用型', en: 'Four templates: T0 correction, T1 valuation or policy, T2 semiconductor downturn, T3 recession and credit' }, ctl, box,
      noteP({ zh: '分类规则：结构性熊市警报 ≥ 3 项为 T3；费半在全球销售额同比为负、且距高点超过 15% 时为 T2；跌到熊市线（标普和纳指 20%、费半 30%）为 T1；跌 10%（费半 15%）以上为 T0。分类只能随数据滚动更新：2000 年 3–5 月的费半下跌当时看像 T1，反弹 46% 之后才进入真正的下行。衰退期按 NBER 的事后认定标注。同期长期国债（TLT，2002 年起）能帮忙辨认类型：衰退型熊市里国债通常上涨、能对冲，2022 年这样由加息和通胀引起的则一起跌。', en: 'Rules: three or more structural-bear alerts make T3; semiconductors more than 15% down while worldwide sales are below a year earlier make T2; a fall to the bear line (20% for the S&P 500 and the Nasdaq-100, 30% for semiconductors) is T1; a fall of 10% (15% for semiconductors) is T0. The label can only follow the data: the semiconductor fall of March–May 2000 looked like T1 at the time and turned into a real downturn after a 46% rebound. Recessions are NBER’s dates, set after the fact. Long Treasuries over the same span (TLT, from 2002) help tell the type: in recession bears they usually rise and cushion the fall; in one driven by rates and inflation, like 2022, they fall too.' })));
  }

  // ---------- 6. leverage dial in detail ----------
  function dialSection(host) {
    const i = last(), r = Core.rfAnn[i], C = 0.01;
    const g2010 = (key) => { const A = R.A[key]; const a = Math.max(A.s, Core.idxOnOrAfter(Core.parseISO('2010-01-04'))); return Math.pow(A.out[A.e] / A.out[a], 365.25 / (Core.days[A.e] - Core.days[a])) - 1; };
    const gAll = (key) => { const A = R.A[key]; return Math.pow(A.out[A.e] / A.out[A.s], 365.25 / (Core.days[A.e] - Core.days[A.s])) - 1; };
    const gOf = (key) => (RS.g === 'all' ? gAll(key) : g2010(key));
    // (a) break-even chart
    const chartEl = h('div', { class: 'chart' }), beNote = h('p', { class: 'small', style: { margin: '4px 0 0' } });
    const drawBE = () => {
      const c = U.chart(chartEl); if (!c) return; const tk = U.tokens();
      const series = [], vols = [], beTxt = []; for (let s = 0; s <= 0.9 + 1e-9; s += 0.01) vols.push(Math.round(s * 100) / 100);
      ['NDX', 'SOX'].forEach((key, j) => {
        const g = gOf(key), col = j ? tk.s[2] : tk.s[1], x = R.measures(key);
        const lim = R.volLimit(g, r, C);
        series.push(U.lineSeries(nm(key), vols.map(s => [s, Math.max(-1.2, R.adv3(s, g, r, C))]), col, { showSymbol: false, sampling: null,
          markPoint: { label: { show: false }, data: [
            { name: (zh() ? '现在的 20 日波动 ' : '20-day volatility now ') + pct(x.vol[x.e], 0), coord: [x.vol[x.e], Math.max(-1.2, R.adv3(x.vol[x.e], g, r, C))], symbol: 'circle', symbolSize: 10, itemStyle: { color: col, borderColor: tk.surface, borderWidth: 1.5 } },
            ...(fin(lim) ? [{ name: (zh() ? '门槛 ' : 'Limit ') + pct(lim, 0), coord: [lim, 0], symbol: 'diamond', symbolSize: 12, itemStyle: { color: col, borderColor: tk.ink, borderWidth: 1 } }] : [])] } }));
        beTxt.push(zh() ? `${nm(key)}：门槛 ${b(fin(lim) ? pct(lim, 0) : '—')}，现在 ${b(pct(x.vol[x.e], 0))}` : `${nm(key)}: limit ${b(fin(lim) ? pct(lim, 0) : '—')}, now ${b(pct(x.vol[x.e], 0))}`);
      });
      beNote.innerHTML = (zh() ? '菱形是门槛（3 倍与 1 倍打平的波动），圆点是现在的 20 日波动。' : 'Diamonds mark the limit (the volatility at which 3× and 1× break even); dots, the 20-day volatility now. ') + beTxt.join(SEP()) + (zh() ? '。' : '.');
      c.setOption(U.baseOpt(tk, {
        legend: legendOpt(tk), grid: { left: 8, right: 16, top: 34, bottom: 30, containLabel: true },
        tooltip: { trigger: 'axis', confine: true, backgroundColor: tk.surface, borderColor: tk.rule, textStyle: { color: tk.ink, fontSize: 12.5 }, valueFormatter: (v) => pct(v, 1, true) },
        xAxis: { type: 'value', min: 0, max: 0.9, name: zh() ? '年化波动率' : 'Annual volatility', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: tk.muted }, axisLabel: { color: tk.muted, formatter: (v) => pct(v, 0) }, splitLine: { show: false } },
        yAxis: U.valAxis(tk, { min: -1.2, axisLabel: { color: tk.muted, fontSize: 11.5, formatter: (v) => pct(v, 0, true) } }),
        series: series.concat([{ type: 'line', data: [], markLine: { silent: true, symbol: 'none', data: [{ yAxis: 0 }], lineStyle: { color: tk.ruleStrong }, label: { show: false } } }]),
      }), true);
    };
    const ctlG = U.ctl(zh() ? '假设指数年化增长' : 'Assumed index growth', U.seg('rgG', [['since2010', zh() ? '2010 年以来' : 'Since 2010'], ['all', zh() ? '全样本' : 'Whole history']], RS.g, (v) => { RS.g = v; save(); drawBE(); }));
    // (b) Kelly
    const kRows = []; const a2010 = Core.idxOnOrAfter(Core.parseISO('2010-01-04'));
    for (const key of ['SPX', 'NDX', 'SOX']) {
      const P = key === 'NDX' ? R.VOL_RULE.TQ3 : key === 'SOX' ? R.VOL_RULE.SX3 : { lo: 0.2, hi: 0.25 };
      const ks = [R.kelly(key, 0, i), R.kelly(key, a2010, i), R.kelly(key, 0, i, (w) => fin(w) && w < P.lo), R.kelly(key, 0, i, (w) => fin(w) && w > P.hi)];
      kRows.push(h('tr', null, h('td', null, nm(key)), ...ks.map(k => h('td', null, k ? U.num(k.L, 2) + '×' : '—', k ? h('div', { class: 'muted small' }, `μ ${pct(k.mu, 0)} σ ${pct(k.sigma, 0)}`) : null))));
    }
    // (c) rules
    const per = { all: [0, i], pre: [0, Core.idxOnOrBefore(Core.parseISO('2009-12-31'))], post: [a2010, i] };
    const fund = RS.dialFund, [i0, i1] = per[RS.dialPer];
    const ruleNames = { hold3: { zh: '一直持有 3 倍', en: 'Hold 3×' }, hold1: { zh: '一直持有 1 倍（指数）', en: 'Hold 1× (the index)' }, trend: { zh: '200 日线上 3 倍、下方 1 倍', en: '3× above the 200-day, else 1×' }, vol: { zh: '波动开关', en: 'Volatility switch' }, trendVol: { zh: '200 日线上且波动平静才 3 倍', en: '3× only above the 200-day and calm' }, dial: { zh: '刻度盘（波动开关 + 警报上限）', en: 'Dial (volatility switch + caps)' }, volPair: { zh: '波动开关 + 趋势×曲线离场', en: 'Volatility switch + trend-and-curve exit' } };
    const res = R.RULES.map(rule => ({ rule, x: R.ruleVsHold(fund, rule, i0, i1) }));
    const ctlR = h('div', { class: 'controls' },
      U.ctl(zh() ? '基金' : 'Fund', U.seg('rgDialF', [['TQ3', 'TQQQ*'], ['SX3', 'SOXL*']], fund, (v) => { RS.dialFund = v; save(); App.renderView('regime'); })),
      U.ctl(zh() ? '区间' : 'Period', U.seg('rgDialP', [['all', zh() ? '全部' : 'All'], ['pre', zh() ? '2009 年前' : 'To 2009'], ['post', zh() ? '2010 年后' : 'Since 2010']], RS.dialPer, (v) => { RS.dialPer = v; save(); App.renderView('regime'); })));
    const tblR = h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', null, h('tr', null, h('th', null, zh() ? '规则' : 'Rule'), h('th', null, zh() ? '年化' : 'CAGR'), h('th', null, zh() ? '最大回撤' : 'Max drawdown'), h('th', null, zh() ? '3 倍时间' : 'Time at 3×'), h('th', null, zh() ? '每年切换' : 'Switches a year'), h('th', null, zh() ? '相对一直持有 3 倍（年化对数差，90% 区间）' : 'Against holding 3× (log, a year, 90% interval)'), h('th', null, zh() ? '逐次去掉一次熊市后的范围' : 'Range leaving out one bear market at a time'))),
      h('tbody', null, res.map(({ rule, x }) => h('tr', null, h('td', null, L(ruleNames[rule])), h('td', { class: U.signCls(x.rule.cagr) }, pct(x.rule.cagr, 1)), h('td', { class: 'neg' }, mddTxt(x.rule.mdd)), h('td', null, pct(x.rule.t3, 0)), h('td', null, U.num(x.rule.swYr, 1)),
        h('td', null, rule === 'hold3' ? '—' : h('span', null, h('b', { class: U.signCls(x.d) }, pct(x.d, 1, true)), h('span', { class: 'muted small' }, fin(x.lo) ? ` [${pct(x.lo, 0, true)}, ${pct(x.hi, 0, true)}]` : ''))),
        h('td', { class: 'small' }, rule === 'hold3' || !fin(x.exMin) ? '—' : `${pct(x.exMin, 0, true)} … ${pct(x.exMax, 0, true)}`))))));
    const dl = res.find(z => z.rule === 'dial').x, vr = res.find(z => z.rule === 'vol').x, h3 = res.find(z => z.rule === 'hold3').x, vp = res.find(z => z.rule === 'volPair').x;
    const eqEl = h('div', { class: 'chart' });
    const drawEq = () => {
      const c = U.chart(eqEl); if (!c) return; const tk = U.tokens(); const ser = [];
      [['hold3', tk.s[0]], ['hold1', tk.s[3]], ['vol', tk.s[1]], ['dial', tk.s[2]]].forEach(([rule, col]) => {
        const x = res.find(z => z.rule === rule).x.rule; let v = 1; const pts = [[ts(x.s), 1]];
        for (let q = 1; q < x.daily.length; q++) { v *= Math.exp(x.daily[q]); if (q % 3 === 0 || q === x.daily.length - 1) pts.push([ts(x.s + q), v]); }
        ser.push(U.lineSeries(L(ruleNames[rule]), pts, col, { lineStyle: { width: 1.5, color: col } }));
      });
      c.setOption(U.baseOpt(tk, { legend: legendOpt(tk), grid: { left: 8, right: 16, top: 34, bottom: 8, containLabel: true }, tooltip: { trigger: 'axis', confine: true, backgroundColor: tk.surface, borderColor: tk.rule, textStyle: { color: tk.ink, fontSize: 12.5 }, valueFormatter: (v) => U.mult(v) },
        xAxis: U.timeAxis(tk), yAxis: U.valAxis(tk, { type: 'log', axisLabel: { color: tk.muted, fontSize: 11.5, formatter: (v) => U.mult(v) } }), series: ser }), true);
    };
    host.appendChild(card('rg-dial', { zh: '杠杆刻度盘：规则、证据与回测', en: 'The leverage dial: rule, evidence and backtests' }, { zh: '为什么由波动决定档位', en: 'Why volatility sets the gear' },
      h('p', { class: 'small', html: zh() ? `每日重置的 3 倍基金，对数增长约为 ${b('r + 3(μ − r) − c − 4.5σ²')}，比 3 倍指数涨幅少一项 ${b('3σ²')} 的波动损耗。所以 3 倍跑赢 1 倍的条件是指数对数增长超过 ${b('r + c/2 + 1.5σ²')}：波动一高，门槛按平方上升。下图按所选的指数年化增长，画出不同波动下 3 倍比 1 倍每年多（少）赚多少；与零线的交点就是波动门槛。` : `A daily-reset 3× fund grows (in logs) by about ${b('r + 3(μ − r) − c − 4.5σ²')}, a ${b('3σ²')} volatility drain short of three times the index. 3× beats 1× only if the index grows (in logs) faster than ${b('r + c/2 + 1.5σ²')}: the hurdle rises with the square of volatility. The chart shows, at the chosen index growth, how much 3× gains or loses against 1× a year at each volatility; where it crosses zero is the volatility limit.` }),
      h('div', { class: 'controls' }, ctlG), chartEl, beNote,
      noteP({ zh: `国库券 ${pct(r, 2)}，基金费用与融资利差合计约 1%/年；“20 日”是指数现在的 20 日波动。假设波动维持一年，实际波动会均值回归。`, en: `T-bills at ${pct(r, 2)}, fund fees and swap spread about 1% a year; “20-day” is the index’s volatility now. Assumes the volatility lasts a year; in practice it mean-reverts.` }),
      h('h4', { class: 'sh-h4', style: { marginTop: '14px' } }, zh() ? '凯利最优杠杆 (μ − r) / σ²' : 'Kelly growth-optimal leverage (μ − r) / σ²'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, h('th', null, zh() ? '指数' : 'Index'), h('th', null, zh() ? '全部' : 'All'), h('th', null, zh() ? '2010 年后' : 'Since 2010'), h('th', null, zh() ? '平静时（波动低于下限）' : 'Calm (below the lower line)'), h('th', null, zh() ? '紧张时（波动高于上限）' : 'Stressed (above the upper line)'))), h('tbody', null, kRows))),
      noteP({ zh: '按次日收益估计；μ 的估计误差很大，实务上常用一半（半凯利）。3 倍在多数时期高于全样本的凯利杠杆，只在平静的上涨期接近合理。', en: 'From next-day returns; μ is very uncertain, so half of it (half-Kelly) is common in practice. 3× is above the whole-history Kelly leverage most of the time and close to sensible only in calm uptrends.' }),
      h('h4', { class: 'sh-h4', style: { marginTop: '14px' } }, zh() ? '规则回测' : 'Rule backtests'), ctlR, tblR, eqEl,
      take(zh() ? `${b(FUND[fund] + '*')}：刻度盘年化 ${b(pct(dl.rule.cagr, 1))}、最大回撤 ${b(pct(dl.rule.mdd, 0))}；波动开关 ${b(pct(vr.rule.cagr, 1))}；一直持有 3 倍 ${b(pct(h3.rule.cagr, 1))}、最大回撤 ${b(pct(h3.rule.mdd, 0))}。规则改善的是复利，最大回撤依然很深。加上“趋势 × 曲线”离场（指数在 200 日线下方、且收益率曲线 18 个月内倒挂过时换成国库券）是 ${b(pct(vp.rule.cagr, 1))}、${b(pct(vp.rule.mdd, 0))}。` : `${b(FUND[fund] + '*')}: the dial ${b(pct(dl.rule.cagr, 1))} a year with a ${b(pct(dl.rule.mdd, 0))} worst fall; the volatility switch ${b(pct(vr.rule.cagr, 1))}; holding 3× ${b(pct(h3.rule.cagr, 1))} with ${b(pct(h3.rule.mdd, 0))}. The rules improve compounding; the worst falls stay deep. Adding the trend-and-curve exit (T-bills while the index is below its 200-day average and the yield curve was inverted within 18 months) gives ${b(pct(vp.rule.cagr, 1))} and ${b(pct(vp.rule.mdd, 0))}.`),
      noteP({ zh: '信号在收盘时确认，第二天收盘执行，每次换档扣 0.05%。2 倍 = 一半 3 倍基金、一半指数，每天再平衡。阈值是事先定的（来自盈亏平衡和早前的探针），没有在这份数据上优化，但仍有样本内成分；“趋势×曲线离场”是在这份数据上发现关系之后才提出的，样本内成分更重（切换到 2010 年后看，它对 SOXL 是拖累）。3 倍基金上市前是模拟值。', en: 'Signals are taken at a close and acted on at the next close; each change costs 0.05%. 2× = half 3× fund, half index, rebalanced daily. The thresholds were set in advance (from the break-even and earlier probes), not optimised on these data, but some in-sample element remains; the trend-and-curve exit was proposed after the relationship was found on these very data, so trust it less (since 2010 it has been a drag on SOXL). The 3× funds are simulated before launch.' })));
    requestAnimationFrame(() => { drawBE(); drawEq(); });
  }

  // ---------- 7. F3: keep 3×, switch to 1×, or T-bills ----------
  function f3Section(host) {
    const f = RS.f3, P = R.VOL_RULE[f], x = R.measures(P.idx); if (!x) return;
    const etf = f === 'TQ3' ? 'QQQ' : 'SOXX', E = Core.S[etf], i = x.e;
    const typed = parseFloat(RS.f3px), lp = Core.lastPx[etf];
    const L = typed > 0 && lp > 0 ? x.v[i] * typed / lp : null; // a live ETF price, scaled to the index
    const st = R.f3State(f, i, L);
    const res = R.f3(f, st);
    const B = R.F3_BANDS[f], volBand = (k) => (k === 0 ? `< ${pct(B.vol[0], 0)}` : k === B.vol.length ? `≥ ${pct(B.vol[k - 1], 0)}` : `${pct(B.vol[k - 1], 0)}–${pct(B.vol[k], 0)}`), ddBand = (k) => (k === 0 ? `< ${pct(B.dd[0], 0)}` : k === B.dd.length ? `≥ ${pct(B.dd[k - 1], 0)}` : `${pct(B.dd[k - 1], 0)}–${pct(B.dd[k], 0)}`);
    const inp = h('input', { type: 'number', id: 'rgF3px', value: RS.f3px, step: '0.01', placeholder: Core.lastPx[etf] ? String(Core.lastPx[etf]) : '' });
    inp.addEventListener('change', () => { RS.f3px = inp.value; save(); App.renderView('regime'); });
    const ctl = h('div', { class: 'controls' }, U.ctl(zh() ? '持有的基金' : 'Fund held', U.seg('rgF3', [['TQ3', 'TQQQ'], ['SX3', 'SOXL']], f, (v) => { RS.f3 = v; RS.f3px = ''; save(); App.renderView('regime'); })),
      U.ctl((zh() ? '用盘中价判断（' : 'Judge at a live price (') + etf + (zh() ? '，可空）' : ', optional)'), inp));
    const hName = (hh) => ({ 21: zh() ? '1 个月' : '1 month', 63: zh() ? '3 个月' : '3 months', 126: zh() ? '6 个月' : '6 months', 252: zh() ? '12 个月' : '12 months' }[hh]);
    const rows = res ? res.rows.map(rw => h('tr', null, h('td', null, hName(rw.h)), h('td', null, String(rw.n), h('div', { class: 'muted small' }, (zh() ? '独立时段 ' : 'stretches ') + rw.k)),
      h('td', { class: U.signCls(rw.s3.geo) }, pct(rw.s3.geo, 1), h('div', { class: 'muted small' }, (zh() ? '中位 ' : 'median ') + pct(rw.s3.q(0.5), 0))), h('td', null, pct(1 - rw.s3.pos, 0)), h('td', null, pct(rw.half3, 0)),
      h('td', { class: U.signCls(rw.s1.geo) }, pct(rw.s1.geo, 1), h('div', { class: 'muted small' }, (zh() ? '中位 ' : 'median ') + pct(rw.s1.q(0.5), 0))), h('td', null, pct(1 - rw.s1.pos, 0)),
      h('td', null, pct(rw.sc.geo, 1)),
      h('td', null, rw.d31 ? h('span', null, h('b', { class: U.signCls(rw.d31.d) }, pct(rw.d31.d, 1, true)), h('span', { class: 'muted small' }, fin(rw.d31.lo) ? ` [${pct(rw.d31.lo, 0, true)}, ${pct(rw.d31.hi, 0, true)}]` : '')) : '—'))) : [];
    const y12 = res && res.rows.find(z => z.h === 252);
    const lvlTxt = res ? [zh() ? '只按波动区间匹配（同时匹配三项的日子太少）' : 'Matched on volatility only (too few days matched all three)', zh() ? '按波动区间和趋势匹配' : 'Matched on volatility and trend', zh() ? '按波动区间、趋势和跌幅三项匹配' : 'Matched on volatility, trend and fall'][res.lvl] : '';
    host.appendChild(card('rg-f3', { zh: '持有中：继续 3 倍、换 1 倍，还是国库券？', en: 'Holding: keep 3×, switch to 1×, or T-bills?' }, { zh: '历史上和今天状态相同的日子之后发生了什么', en: 'What followed the days in the same state as today' }, ctl,
      h('p', { class: 'small', html: zh() ? `${b(nm(P.idx))} 今天：20 日波动 ${b(pct(st.vol, 0))}（区间 ${volBand(st.vb)}），${st.up ? b('在 200 日线上方') : b('在 200 日线下方')}，距 52 周高点 ${b(pct(-st.dd, 1))}（区间 ${ddBand(st.db)}）${L ? '（按输入的盘中价）' : ''}。${lvlTxt}：${res ? res.n : 0} 个交易日。` : `${b(nm(P.idx))} today: 20-day volatility ${b(pct(st.vol, 0))} (band ${volBand(st.vb)}), ${st.up ? b('above its 200-day') : b('below its 200-day')}, ${b(pct(-st.dd, 1))} from the 52-week high (band ${ddBand(st.db)})${L ? ' (at the typed price)' : ''}. ${lvlTxt}: ${res ? res.n : 0} sessions.` }),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, h('th', null, zh() ? '持有' : 'Hold for'), h('th', null, zh() ? '样本天数' : 'Days'), h('th', null, zh() ? '3 倍几何平均' : '3×, geo mean'), h('th', null, zh() ? '3 倍亏损概率' : '3×, chance of a loss'), h('th', null, zh() ? '3 倍亏一半以上' : '3×, loses half or more'), h('th', null, zh() ? '1 倍几何平均' : '1×, geo mean'), h('th', null, zh() ? '1 倍亏损概率' : '1×, chance of a loss'), h('th', null, zh() ? '国库券' : 'T-bills'), h('th', null, zh() ? '3 倍减 1 倍（90% 区间）' : '3× minus 1× (90% interval)'))), h('tbody', null, rows))),
      y12 ? take(zh() ? `状态相同的日子之后持有 12 个月：3 倍几何平均 ${b(pct(y12.s3.geo, 1))}、亏损概率 ${b(pct(1 - y12.s3.pos, 0)) }，1 倍 ${b(pct(y12.s1.geo, 1))}；3 倍减 1 倍 ${b(pct(y12.d31 && y12.d31.d, 1, true))}${y12.d31 && fin(y12.d31.lo) ? `（90% 区间 ${pct(y12.d31.lo, 0, true)} 至 ${pct(y12.d31.hi, 0, true)}）` : ''}。` : `After days in the same state, held 12 months: 3× ${b(pct(y12.s3.geo, 1))} (geo mean), chance of a loss ${b(pct(1 - y12.s3.pos, 0))}; 1× ${b(pct(y12.s1.geo, 1))}; 3× minus 1× ${b(pct(y12.d31 && y12.d31.d, 1, true))}${y12.d31 && fin(y12.d31.lo) ? ` (90% interval ${pct(y12.d31.lo, 0, true)} to ${pct(y12.d31.hi, 0, true)})` : ''}.`) : null,
      noteP({ zh: '只看指数的状态，不看你的买入价；买入价不改变之后的走势，只改变税和心理。盘中价输入的是 ETF 的价格，按比例换算到指数。', en: 'Only the index’s state counts, not your purchase price: it does not change what comes next, only taxes and feelings. A live price is the ETF’s, scaled to the index.' })));
  }

  // ---------- 8. semiconductor cycle ----------
  function semiSection(host) {
    const c = R.semi(), sL = R.semiLatest();
    if (!c || !sL) { host.appendChild(card('rg-semi', { zh: '半导体周期', en: 'Semiconductor cycle' }, null, h('p', { class: 'note' }, zh() ? 'WSTS 销售额数据还没有下载到。' : 'The WSTS sales data have not been downloaded yet.'))); return; }
    const chartEl = h('div', { class: 'chart' });
    const draw = () => {
      const ch = U.chart(chartEl); if (!ch) return; const tk = U.tokens(), x = R.measures('SOX');
      const yoy = monthPts(c.Y), mom = []; if (x) for (const me of Core.monthEnds) if (me >= x.s + 252 && me <= x.e && fin(x.mom[me])) mom.push([ts(me), x.mom[me]]);
      ch.setOption(U.baseOpt(tk, { legend: legendOpt(tk), grid: { left: 8, right: 16, top: 34, bottom: 8, containLabel: true },
        tooltip: { trigger: 'axis', confine: true, backgroundColor: tk.surface, borderColor: tk.rule, textStyle: { color: tk.ink, fontSize: 12.5 }, valueFormatter: (v) => pct(v, 0, true) },
        xAxis: U.timeAxis(tk), yAxis: U.valAxis(tk, { axisLabel: { color: tk.muted, fontSize: 11.5, formatter: (v) => pct(v, 0) } }),
        series: [U.lineSeries(zh() ? '全球销售额同比（WSTS，三个月均值）' : 'Worldwide sales y/y (WSTS, 3-month average)', yoy, tk.s[1], { lineStyle: { width: 1.6, color: tk.s[1] }, markLine: { silent: true, symbol: 'none', data: [{ yAxis: 0 }, { yAxis: 0.3 }], lineStyle: { color: tk.ruleStrong, type: 'dashed' }, label: { show: false } } }),
          U.lineSeries(zh() ? '费半 12 个月涨跌（月末）' : 'Semiconductors, 12-month change (month ends)', mom, tk.s[4], { lineStyle: { width: 1.2, color: tk.s[4], opacity: 0.85 } })] }), true);
    };
    const quadNames = [{ zh: '同比为正且加速', en: 'Growing, faster' }, { zh: '同比为正但减速', en: 'Growing, slower' }, { zh: '同比为负且恶化', en: 'Shrinking, worse' }, { zh: '同比为负但改善', en: 'Shrinking, better' }];
    const curQ = c.quad[last()];
    const hh = RS.semiH;
    const qRows = [0, 1, 2, 3].map(q => { const st = new Int8Array(Core.N).fill(-1); for (let k = 0; k < Core.N; k++) if (c.quad[k] >= 0) st[k] = c.quad[k] === q ? 1 : 0; const a = R.cond(st, 'SOX', hh), a3 = R.cond(st, 'SX3', hh); return h('tr', { class: q === curQ ? 'rg-cur' : '' }, h('td', null, L(quadNames[q]), q === curQ ? h('span', { class: 'rg-state on', style: { marginLeft: '6px' } }, zh() ? '现在' : 'now') : null), h('td', null, pct(a && a.share, 0)), h('td', { class: U.signCls(a && a.on.geo) }, a && a.on.n ? pct(a.on.geo, 1) + ` [${pct(a.on.lo, 0)}, ${pct(a.on.hi, 0)}]` : '—'), h('td', null, a && a.on.n ? pct(a.on.loss, 0) : '—'), h('td', null, a && a.on.n ? pct(a.on.deep, 0) : '—'), h('td', { class: U.signCls(a3 && a3.on.geo) }, a3 && a3.on.n ? pct(a3.on.geo, 1) : '—')); });
    const flat = R.semiFlat(12);
    const S1 = R.m.SEMI1; const k1 = S1 ? S1.last : null;
    const mDown = S1 && k1 != null ? [k1, k1 - 1].every(k => fin(S1.get(k)) && fin(S1.get(k - 1)) && S1.get(k) < S1.get(k - 1)) : null;
    const dram = R.man('dramContract'), capex = R.man('capexDebt'), byHand = (m) => (m && fin(m.on) && R.ageDays(m.date) <= (m.stale || 60) ? m.on : -1);
    const t2 = [
      [{ zh: '全球销售额同比转负（WSTS）', en: 'Worldwide sales below a year earlier (WSTS)' }, sL.yoy < 0 ? 1 : 0, pct(sL.yoy, 1, true) + ' (' + sL.m + ')'],
      [{ zh: '单月销售额连续两个月环比下降', en: 'Single-month sales down two months running' }, mDown == null ? -1 : mDown ? 1 : 0, S1 && k1 != null ? `${R.mkIso(k1)}: ${sales(S1.get(k1))}` : '—'],
      [{ zh: '存储合约价转跌（手工）', en: 'Memory contract prices falling (by hand)' }, byHand(dram), dram ? L(dram.value) + ' (' + dram.date + ')' : '—'],
      [{ zh: '云厂商下调资本开支指引（手工）', en: 'Hyperscalers cutting capex guidance (by hand)' }, byHand(capex), capex ? L(capex.value) + ' (' + capex.date + ')' : '—'],
    ];
    const ctl = h('div', { class: 'controls' }, U.ctl(zh() ? '其后' : 'Horizon', U.seg('rgSemiH', [[126, zh() ? '6 个月' : '6 months'], [252, zh() ? '12 个月' : '12 months']], hh, (v) => { RS.semiH = v; save(); App.renderView('regime'); })));
    host.appendChild(card('rg-semi', { zh: '半导体周期', en: 'Semiconductor cycle' }, { zh: 'WSTS 全球销售额（1986 年起）与费半', en: 'WSTS worldwide sales (since 1986) and the semiconductor index' },
      h('div', { class: 'kv' },
        h('div', null, h('span', null, zh() ? '最新月份' : 'Latest month'), h('b', null, sL.m)),
        h('div', null, h('span', null, zh() ? '三个月均值' : 'Three-month average'), h('b', null, sales(sL.sales))),
        h('div', null, h('span', null, zh() ? '同比 / 3 个月前' : 'y/y / three months before'), h('b', null, pct(sL.yoy, 1, true) + ' / ' + pct(sL.yoy - sL.acc, 1, true)))),
      chartEl,
      h('h4', { class: 'sh-h4', style: { marginTop: '12px' } }, zh() ? '按销售额状态看费半其后表现' : 'The semiconductor index by the state of sales'), ctl,
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, h('th', null, zh() ? '销售额状态（按发布时滞）' : 'State of sales (as published)'), h('th', null, zh() ? '天数占比' : 'Share of days'), h('th', null, zh() ? '费半几何平均 [90%]' : 'Semis, geo mean [90%]'), h('th', null, zh() ? '亏损概率' : 'Chance of a loss'), h('th', null, zh() ? '回撤 ≥ 30%' : 'Fall of 30%+'), h('th', null, zh() ? 'SOXL* 几何平均' : 'SOXL*, geo mean'))), h('tbody', null, qRows))),
      h('h4', { class: 'sh-h4', style: { marginTop: '12px' } }, zh() ? '基数效应：如果销售额从此不再增长' : 'Base effect: if sales stopped growing now'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...flat.map(z => h('th', null, z.m)))), h('tbody', null, h('tr', null, ...flat.map(z => h('td', { class: U.signCls(z.yoy) }, pct(z.yoy, 0, true))))))),
      noteP({ zh: '同比增速在基数翻倍后必然大幅回落，它本身不是新信息；有信息量的是销售额的绝对水平是否下降，即同比是否转负。', en: 'After the base doubles, growth must fall a long way; that is not news in itself. What carries information is whether sales actually fall, i.e. growth turning negative.' }),
      h('h4', { class: 'sh-h4', style: { marginTop: '12px' } }, zh() ? 'T2（行业下行）的确认条件' : 'Confirmations of T2 (industry downturn)'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('tbody', null, t2.map(([n, s, v]) => h('tr', null, h('td', null, L(n)), h('td', null, chip(s)), h('td', { class: 'small' }, v)))))),
      noteP({ zh: '销售额在两个月后的上旬公布（9 月的数据 11 月初），并且是三个月平均；历史上股价比同比增速先见底（中位早约 3 个月，差别很大）。', en: 'Sales come out early in the month after next (September’s in early November) as three-month averages; prices have bottomed before sales growth did (by about three months at the median, with a wide range).' })));
    requestAnimationFrame(draw);
  }

  // ---------- 9. watchlist ----------
  function watchSection(host) {
    // the hand-kept stand-ins for the NFCI and claims show only when they are in use
    const used = (id) => { const c = id === 'nfci' ? R.nfci() : id === 'claims' ? R.claims() : null; return !!c && c.K.hand >= 0; }, items = ((R.MAN && R.MAN.items) || []).filter(x => !x.standin || used(x.id)).map(x => R.man(x.id) || x);
    const groups = { policy: { zh: '政策', en: 'Policy' }, valuation: { zh: '估值', en: 'Valuation' }, sentiment: { zh: '情绪', en: 'Sentiment' }, credit: { zh: '信用与就业', en: 'Credit and jobs' }, semis: { zh: '半导体与 AI 资本开支', en: 'Semiconductors and AI capex' } }, CHECK = { auto: { zh: '自动更新', en: 'Automatic' }, source: { zh: '核对过原文', en: 'Read at the source' }, cross: { zh: '多处来源一致', en: 'Several reports agree' }, single: { zh: '单一来源', en: 'One report' } };
    const rows = []; for (const g of ['policy', 'credit', 'valuation', 'sentiment', 'semis']) {
      const own = items.filter(x => x.group === g); if (!own.length) continue; rows.push(h('tr', { class: 'grp' }, h('td', { colspan: 5 }, L(groups[g]))));
      for (const x of own) { const age = R.ageDays(x.date), stale = fin(age) && age > (x.stale || 45); rows.push(h('tr', { class: stale ? 'rg-stale' : '' },
        h('td', { style: { whiteSpace: 'normal', minWidth: '230px' } }, h('b', null, L(x.name)), x.note ? h('div', { class: 'small ink2' }, L(x.note)) : null), h('td', { style: { whiteSpace: 'normal', minWidth: '130px' } }, h('b', null, L(x.value))),
        h('td', { class: 'small' }, x.date + (stale ? (zh() ? '（已过期）' : ' (out of date)') : '')), h('td', { class: 'small', style: { whiteSpace: 'normal', minWidth: '120px' } }, x.src && x.src.url ? h('a', { href: x.src.url, target: '_blank', rel: 'noopener' }, L(x.src.name)) : L(x.src && x.src.name)), h('td', { class: 'small' }, L(CHECK[x.check] || CHECK.single)))); }
    }
    host.appendChild(card('rg-watch', { zh: '观察清单（手工记录）', en: 'Watchlist (kept by hand)' }, { zh: '没有免费自动数据源的项目（联邦基金区间除外）；只作背景，不进入警报和统计', en: 'Items without a free automatic source (the Fed’s range aside); context only, not used in alerts or statistics' },
      h('div', { class: 'table-wrap' }, h('table', { class: 'data rg-watch' }, h('thead', null, h('tr', null, ...[zh() ? '项目与说明' : 'Item and note', zh() ? '读数' : 'Reading', zh() ? '日期' : 'Date', zh() ? '来源' : 'Source', zh() ? '核实' : 'Checked'].map(t0 => h('th', null, t0)))), h('tbody', null, rows))),
      noteP({ zh: `清单更新于 ${(R.MAN && R.MAN.updated) || '—'}。“核实”一栏：核对过原文、多处来源一致（没有打开原文）、或只有单一来源。过了有效期的项目变灰，不再使用。NFCI 和初请失业金在自动数据断更时，会用这里的读数补上警报。`, en: `List updated ${(R.MAN && R.MAN.updated) || '—'}. The “Checked” column says whether a figure was read at the source, several reports agree (without opening the original), or there is one report. Items past their shelf life are greyed and no longer used. The NFCI and jobless claims stand in for the alerts when their automatic data stop.` })));
  }

  // ---------- 10. methods and data ----------
  // Research the tab's methods and tests rest on (as summarised in the publishers' abstracts), for and against
  const LIT = [
    ['Chen (2009), Journal of Banking & Finance', 'https://econpapers.repec.org/RePEc:eee:jbfina:v:33:y:2009:i:2:p:211-223', { zh: '在一批宏观变量里，对预测美股熊市最有用的是收益率曲线和通胀，样本内外都成立；预测熊市比预测回报容易。本站数据得到同样的结论。', en: 'Of a set of macro variables, yield-curve spreads and inflation were the most useful predictors of US bear markets, in and out of sample; bear markets are easier to predict than returns. This site’s data agree.' }],
    ['Resnick & Shoesmith (2002), Financial Analysts Journal', 'https://rpc.cfainstitute.org/research/financial-analysts-journal/2002/using-the-yield-curve-to-time-the-stock-market', { zh: '收益率利差含有熊市概率的信息。', en: 'The yield spread carries information about the probability of a bear market.' }],
    ['Fama & French (2019), Inverted Yield Curves and Expected Stock Returns', 'https://www.pwlcapital.com/wp-content/uploads/2023/11/inverted-yield-curves-and-expected-stock-returns-july-28-2019.pdf', { zh: '反方：没有证据表明倒挂之后 1–5 年股票会跑输国库券。所以本站不单独用曲线，只看它和趋势合起来的结果。', en: 'Against: no evidence that stocks underperform bills over the one to five years after an inversion. Hence the curve is not used here on its own, only together with the trend.' }],
    ['Kole & van Dijk (2017), Journal of Applied Econometrics', 'https://pure.eur.nl/en/publications/how-to-identify-and-forecast-bull-and-bear-markets/', { zh: '事后划分牛熊用规则法，往前看用同时考虑涨跌和波动的切换模型更好。', en: 'Rules date bull and bear markets best afterwards; looking ahead, switching models that use volatility as well as returns do better.' }],
    ['Goulding, Harvey & Mazzoleni (2023), Journal of Financial Economics', 'https://econpapers.repec.org/RePEc:eee:jfinec:v:149:y:2023:i:3:p:378-406', { zh: '快慢两种动量不一致时，市场更可能处在转折点。', en: 'When slow and fast momentum disagree, the market is more likely at a turning point.' }],
    ['Goyal, Welch & Zafirov (2024), Review of Financial Studies', 'https://econpapers.repec.org/RePEc:oup:rfinst:v:37:y:2024:i:11:p:3490-3557', { zh: '多数收益率预测变量在样本外不如历史平均。', en: 'Most predictors of returns do worse out of sample than the historical average.' }],
    ['Chava, Gallmeyer & Park (2015), Journal of Monetary Economics', 'https://econpapers.repec.org/RePEc:eee:moneco:v:74:y:2015:i:c:p:117-132', { zh: '银行收紧放贷标准之后，约一年内的股票回报偏低，样本内外都成立。本站数据里它是收益率曲线之外最有用的第二条线索。', en: 'After banks tighten lending standards, stock returns over about a year are lower, in and out of sample. In this site’s data it is the most useful clue after the yield curve.' }],
    ['Greenwood, Shleifer & You (2019), Journal of Financial Economics', 'https://shleifer.scholars.harvard.edu/publications/bubbles-fama', { zh: '行业大涨之后崩跌的概率明显上升，但平均回报不一定更低，也说不准时点。', en: 'After a big run-up an industry is much likelier to crash, though not to earn less on average, and the timing is unknowable.' }],
  ];
  function methodSection(host) {
    const src = (R.REG && R.REG.src) || {}, issues = (R.REG && R.REG.issues) || [];
    // where a source has stopped or is late, what is used in its place today
    const stand = [], C = R.m.CAPE, nf = R.nfci(), cl = R.claims();
    const hand = (K, key, id, name) => { const m = R.man(id); if (!K || !(K.hand >= 0) || !m) return; const at = src[key] ? src[key].last : '—', d = m.stale || 21; stand.push(zh() ? `${L(name)}：自动数据停在 ${at}，现在用手工核对的 ${m.date} 读数（${L(m.value)}），${d} 天内有效，过期按“无数据”处理。` : `${L(name)}: the automatic data stop at ${at}; the reading of ${m.date}, checked by hand (${L(m.value)}), stands in for ${d} days and then counts as “no data”.`); };
    hand(nf && nf.K, 'NFCI', 'nfci', { zh: '金融条件指数（NFCI）', en: 'Financial conditions (NFCI)' }); hand(cl && cl.K, 'ICNSA', 'claims', { zh: '初请失业金', en: 'Initial jobless claims' });
    if (C && C.est) stand.push(zh() ? `席勒市盈率（CAPE）：来源停在 ${R.mkIso(C.est - 1)}，之后的月份按标普月均价、CPI 和十年平均盈利的趋势推算。用 1990 年以来的正式值检验，推算 1 个月的误差中位 0.2%，6 个月 0.9%。` : `Shiller CAPE: the source stops at ${R.mkIso(C.est - 1)}; later months are carried forward from the S&P 500’s monthly average, consumer prices and the trend of ten-year average earnings. Against the published values since 1990 the median miss is 0.2% one month ahead and 0.9% six months ahead.`);
    const rows = Object.entries(src).map(([k, s]) => h('tr', null, h('td', { class: 'mono small' }, k), h('td', { style: { whiteSpace: 'normal', minWidth: '220px' } }, s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.name) : s.name, s.revised ? h('span', { class: 'muted small' }, zh() ? '（历史会修订）' : ' (history revised)') : null), h('td', { class: 'small' }, s.first), h('td', { class: 'small' }, s.last), h('td', { class: 'small' }, String(s.n) + (s.filled ? (zh() ? `（补 ${s.filled} 天）` : ` (${s.filled} carried)`) : ''))));
    host.appendChild(card('rg-method', { zh: '方法、局限与数据', en: 'Methods, limits and data' }, R.REG ? (zh() ? `牛熊数据生成于 ${R.REG.at}` : `Regime data built ${R.REG.at}`) : (zh() ? '牛熊数据缺失' : 'Regime data missing'),
      h('ul', { class: 'rg-list small' },
        h('li', null, zh() ? '不给“熊市概率”：学术上大多数收益率预测变量在样本外失效（Goyal、Welch、Zafirov，2024）。这里给的是历史上同类时刻的次数和结果，并在“变量关系”页写明哪些关系经得起检验、哪些没有。' : 'No “bear-market probability”: most return predictors fail out of sample (Goyal, Welch and Zafirov, 2024). What is given is how often, at comparable moments in the past, things went one way or the other, and the page “How they relate” says which relationships stand up to testing and which do not.'),
        h('li', null, zh() ? '一次比较二十多个变量，总有几个会碰巧好看。所以检验都按尝试的个数校正，用平移或整轮重抽保留时间上的相关，并把样本外的成绩单独列出。' : 'Compare over twenty variables at once and a few will look good by luck. Tests are therefore adjusted for the number tried, keep the dependence over time by shifting the calendar or redrawing whole falls, and out-of-sample results are shown separately.'),
        h('li', null, zh() ? '只用当时能拿到的数据：月度、周度数据按发布时滞处理；会修订的序列（失业率、信用利差、NFCI）用的是今天的版本，会让历史统计偏乐观。' : 'Only what was known at the time: monthly and weekly data with their publication lags; revised series (unemployment, credit spreads, NFCI) are today’s versions, which flatters the history.'),
        h('li', null, zh() ? '独立样本很少：熊市只有个位数，统计用分块重抽的区间并标出独立时段数；2000–02 年一次往往主导全样本，所以回测都按年代分开看。' : 'Few independent samples: bear markets number in single digits, so intervals come from block resampling with the number of separate stretches shown; 2000–02 alone often drives the whole history, hence the split by era.'),
        h('li', null, zh() ? '阈值取自研究报告与文献（信用利差阈值是对报告口径的换算），没有在本站数据上调参。' : 'Thresholds come from the reports and the literature (the credit threshold translates the reports’ one); none were tuned on these data.'),
        h('li', null, zh() ? '牛熊周期从“本轮高点”量起：上一次熊市低点确认之后的最高收盘，不一定是历史最高——这样长期低于旧高点期间的熊市（如纳指 2007–09 年、费半 2008 年）也单独计入。' : 'The bull/bear cycle is measured from the cycle’s peak: the highest close since the last bear market’s low was confirmed, not necessarily the all-time high, so bear markets during long stretches below an old high (the Nasdaq-100 in 2007–09, semiconductors in 2008) count on their own.'),
        h('li', null, zh() ? '统计描述历史上的条件分布，不是预测，也不是投资建议。' : 'The statistics describe past conditional distributions; they are not forecasts and not advice.')),
      h('h4', { class: 'sh-h4', style: { marginTop: '10px' } }, zh() ? '设计依据的研究' : 'The research behind the design'),
      h('ul', { class: 'rg-list small' }, LIT.map(([t0, url, d]) => h('li', null, h('a', { href: url, target: '_blank', rel: 'noopener' }, t0), (zh() ? '：' : ': ') + L(d)))),
      stand.length ? h('h4', { class: 'sh-h4', style: { marginTop: '10px' } }, zh() ? '现在用替代读数的地方' : 'Readings that stand in for a source right now') : null, stand.length ? h('ul', { class: 'rg-list small' }, stand.map(x => h('li', null, x))) : null,
      issues.length ? h('div', { class: 'callout warn small' }, (zh() ? '最近一次更新没能下载（沿用已存的数据）：' : 'Not downloaded in the last update (the stored data are kept): ') + issues.join(SEP())) : null,
      h('div', { class: 'table-wrap', style: { marginTop: '8px' } }, h('table', { class: 'data' }, h('thead', null, h('tr', null, h('th', null, zh() ? '序列' : 'Series'), h('th', null, zh() ? '来源' : 'Source'), h('th', null, zh() ? '起' : 'From'), h('th', null, zh() ? '止' : 'To'), h('th', null, zh() ? '观测数' : 'Observations'))), h('tbody', null, rows)))));
  }

  // ======================================================================================================================
  // ---------- 0. today in a few lines ----------
  // What the variables say at the turn, for and against the low being in — each point with its record on this site's data
  function evidence() {
    const X = R.rel, i = last(), al = R.alertsAt(i), pro = [], con = [], KS = ['SPX', 'NDX', 'SOX'].filter(k => R.position(k)), x100 = (v) => pct(v, 0);
    const below = KS.filter(k => X.v('tr', k)[R.measures(k).e] < 0), falling = KS.some(k => R.position(k).mdd <= -R.LINES[k].corr), inv = X.v('curve18')[i], names = (ks) => ks.map(nm).join(zh() ? '、' : ', ');
    // moments like today: as deep, as big a rebound, with and without a recently inverted curve
    const H = KS.map(k => [k, X.lowHeld(k)]).filter(z => z[1]), S2 = H.filter(([, z]) => z.on.n && z.off.n), sh = (z) => z.held / z.n, frac = (a, b0) => `${a}/${b0}`, cut = (f) => S2.map(([k, z]) => `${nm(k)} ${f(z)}`).join(zh() ? '、' : ', ');
    const curveTxt = zh() ? `收益率曲线过去 18 个月${inv < 0 ? '倒挂过' : '没有倒挂'}（最低 ${pp(inv)} 个百分点${inv >= 0 && inv < 0.25 ? '，离倒挂不远' : ''}）。${S2.length ? `历史上同样深、反弹同样多的时刻：没倒挂时，之后一年再大跌的有 ${cut(z => frac(z.off.hit, z.off.hn))}；倒挂过时是 ${cut(z => frac(z.on.hit, z.on.hn))}。` : ''}` : `The yield curve ${inv < 0 ? 'was' : 'has not been'} inverted in the last 18 months (lowest ${pp(inv)} pp${inv >= 0 && inv < 0.25 ? ', not far off' : ''}).${S2.length ? ` At past moments as deep and after as big a rebound, a deep fall followed within a year without an inversion in ${cut(z => frac(z.off.hit, z.off.hn))}; with one, in ${cut(z => frac(z.on.hit, z.on.hn))}.` : ''}`;
    if (fin(inv)) (inv >= 0 ? pro : con).push(curveTxt);
    const TL = KS.map(k => [k, X.lights(k)]).filter(z => z[1]); // the three lights
    if (TL.length && TL[0][1].now >= 0) { const n = TL[0][1].now, g = (c) => TL.map(([k, z]) => `${nm(k)} ${frac(z.below[c].hit, z.below[c].n)}`).join(zh() ? '、' : ', ');
      (n === 0 ? pro : con).push(zh() ? `最有用的三盏灯（收益率曲线、银行放贷、消费者信心）今天${n ? `亮 ${n} 盏` : '一盏没亮'}。指数在 200 日线下方、亮 ${n} 盏的月末，之后一年再大跌的有 ${g(n)}${n < 3 ? `；三盏全亮时是 ${g(3)}` : ''}。` : `Of the three lights that say most (yield curve, bank lending, consumer sentiment) ${n || 'none'} ${n === 1 ? 'is' : 'are'} on. Of month ends below the 200-day average with ${n || 'none'} on, a deep fall followed within a year in ${g(n)}${n < 3 ? `; with all three, in ${g(3)}` : ''}.`); }
    const held = (zs) => zs.map(([k, z]) => `${nm(k)} ${frac(z.like.held, z.like.n)}`).join(zh() ? '、' : ', '), good = H.filter(([, z]) => sh(z.like) >= 0.6), poor = H.filter(([, z]) => sh(z.like) < 0.6);
    if (good.length) pro.push(zh() ? `和今天同类的时刻，低点最终守住的多于没守住的：${held(good)}。` : `At moments like today the low held more often than not: ${held(good)}.`);
    if (poor.length) con.push(zh() ? `和今天同类的时刻，低点守住的只有约一半或更少：${held(poor)}。` : `At moments like today the low held only about half the time or less: ${held(poor)}.`);
    if (al.lit < 2 && al.known < 4) con.push(zh() ? `五项衰退与信用警报里只有 ${al.known} 项有数据，暂时不能用来判断。` : `Only ${al.known} of the five recession and credit alerts have data: they cannot be used for now.`);
    else if (al.lit <= 1) pro.push(zh() ? `衰退与信用警报 ${al.lit}/${al.known}：看不到衰退或信用危机。但在下跌早期，它们分不出深浅。` : `Recession and credit alerts ${al.lit} of ${al.known}: no recession or credit crisis in sight. Early in a fall, though, they cannot tell deep from shallow.`);
    else con.push(zh() ? `衰退与信用警报 ${al.lit}/${al.known} 亮起：深熊的可能上升。` : `${al.lit} of ${al.known} recession and credit alerts are on: a deep bear market has become more likely.`);
    const vx = X.pctl('vix', 'SPX')(X.v('vix')[i]), W = X.medians('vix', 'NDX', 'low');
    if (fin(vx) && falling) { const txt = zh() ? `VIX ${U.num(Core.vix[i], 1)}（1990 年以来第 ${Math.round(vx * 100)} 百分位）。纳指反弹时，低点真的过了的那些 VIX 中位 ${U.num(W.yes, 0)}，假反弹 ${U.num(W.no, 0)}。` : `VIX ${U.num(Core.vix[i], 1)} (percentile ${Math.round(vx * 100)} since 1990). At the Nasdaq-100’s rebounds the VIX was ${U.num(W.yes, 0)} at the median when the low had passed and ${U.num(W.no, 0)} when it had not.`; (Core.vix[i] < (W.yes + W.no) / 2 ? pro : con).push(txt); }
    if (below.length) con.push(zh() ? `${names(below)}在 200 日线下方${below.length < KS.length ? `，${names(KS.filter(k => !below.includes(k)))}在上方` : ''}。` : `${names(below)} below the 200-day average${below.length < KS.length ? `; ${names(KS.filter(k => !below.includes(k)))} above it` : ''}.`);
    else pro.push(zh() ? `三个指数都在 200 日线上方。` : `All three indices are above their 200-day averages.`);
    const hot = R.semiLatest(), c = hot && hot.yoy > 0.3 ? R.cond(R.state('semiHot'), 'SOX', 252) : null;
    if (c && c.on.n) con.push(zh() ? `全球芯片销售额同比 ${pct(hot.yoy, 0, true)}：行业数据最好的时候，费半其后一年几何平均 ${pct(c.on.geo, 0, true)}（平时 ${pct(c.off.geo, 0, true)}）。` : `Worldwide chip sales are up ${pct(hot.yoy, 0, true)} on the year: after such months semiconductors averaged ${pct(c.on.geo, 0, true)} over the next year (${pct(c.off.geo, 0, true)} otherwise).`);
    const ia = X.v('infl12')[i], iy = X.v('infl')[i], tb = R.policy().tb[i];
    if (ia >= 0.005 || tb >= 0.005) { const w = [];
      if (fin(ia) && fin(iy)) w.push(zh() ? `通胀 ${pct(iy, 1)}（比一年前${ia >= 0 ? '高' : '低'} ${Math.abs(ia * 100).toFixed(1)} 个百分点）` : `inflation ${pct(iy, 1)} (${ia >= 0 ? 'up' : 'down'} ${Math.abs(ia * 100).toFixed(1)} pp on the year)`);
      if (fin(tb)) w.push(zh() ? `短端利率一年${tb >= 0 ? '升' : '降'} ${Math.abs(tb * 100).toFixed(1)} 个百分点` : `the T-bill rate ${tb >= 0 ? 'up' : 'down'} ${Math.abs(tb * 100).toFixed(1)} pp`);
      const t0 = w.join(zh() ? '，' : ', '); con.push(zh() ? `${t0}：2022 年的熊市就是在通胀加速时、曲线倒挂之前开始的，曲线抓不住这一类（那一年亮的灯是消费者信心）。` : `${t0[0].toUpperCase() + t0.slice(1)}: the 2022 bear market began with inflation rising and before the curve inverted. The curve misses that kind (the light that year was consumer sentiment).`); }
    const V = R.cape10(); if (V && V.pctl >= 0.9) con.push(zh() ? `估值高：CAPE ${V.now.toFixed(1)}${V.est ? '（推算）' : ''}，高于 1881 年以来 ${pct(V.pctl, 0)} 的月份。历史上这预示着之后十年回报偏低；和时点、熊市深度的关系都很弱。` : `Valuations are high: CAPE ${V.now.toFixed(1)}${V.est ? ' (estimate)' : ''}, above ${pct(V.pctl, 0)} of months since 1881. In the past that meant low returns over the next ten years; its link with timing, or with how deep a bear goes, is weak.`);
    return { pro, con, falling };
  }
  function summarySection(host) {
    const X = R.rel, i = last(), al = R.alertsAt(i), r = Core.rfAnn[i], KS = ['SPX', 'NDX', 'SOX'].filter(k => R.position(k));
    const go = (page, id) => (e) => { e.preventDefault(); openAt(page, id); };
    // one row per index
    const rows = KS.map(k => {
      const P = R.position(k), V = X.votes(k), H = X.lowHeld(k), up = [], T = (s) => h('div', { class: 'muted small' }, s);
      // [distance, what is there]: the nearest first
      if (P.to200 > 0) up.push([P.to200, zh() ? '站上 200 日线' : '200-day average']); if (P.phase === 'bear') up.push([P.toNewBull, zh() ? '距低点 +20%' : '20% off the low']); if (!up.length) up.push([P.toHigh, zh() ? '回到高点' : 'the high']);
      const down = P.to200 <= 0 ? [[P.to200, zh() ? '跌破 200 日线' : '200-day average']] : []; down.push(fin(P.toBear) ? [P.toBear, zh() ? '熊市线' : 'bear line'] : [1 / (1 + P.reb) - 1, zh() ? '跌破低点' : 'a new low']);
      const lines = (a) => a.sort((p, q) => Math.abs(p[0]) - Math.abs(q[0])).map(([d, s]) => h('div', null, `${s} ${pct(d, 1, true)}`));
      return [h('b', null, nm(k)), h('span', { class: 'rg-phase p-' + P.phase, style: { fontSize: '12.5px', padding: '1px 8px' } }, L(PHASE[P.phase])),
        [h('b', { class: U.signCls(P.dd) }, pct(P.dd, 1)), T((zh() ? '最深 ' : 'deepest ') + pct(P.mdd, 1)), offAth(k) < P.dd - 0.005 ? T((zh() ? '距历史高点 ' : 'from the record ') + pct(offAth(k), 1)) : null],
        [h('b', null, zh() ? `${V.bull} 牛 ${V.bear} 熊` : `${V.bull} bull, ${V.bear} bear`), T(Math.min(V.bull, V.bear) >= 2 ? (zh() ? '意见分裂' : 'split') : (zh() ? '大体一致' : 'mostly agreed')), V.near.length ? T(zh() ? `${V.near.length} 种接近改口` : `${V.near.length} close to changing`) : null],
        [H && H.like.n ? h('b', null, pct(H.like.held / H.like.n, 0)) : '—', H && H.like.n ? T(`${H.like.held}/${H.like.n}`) : null],
        [H && H.like.hn ? h('b', null, pct(H.like.hit / H.like.hn, 0)) : '—', H && H.like.hn ? T(`${H.like.hit}/${H.like.hn}`) : null], lines(up), lines(down)];
    });
    const HEAD = [[zh() ? '指数' : 'Index'], [zh() ? '阶段' : 'Phase'], [zh() ? '距高点' : 'From the high'], [zh() ? '六种划分法' : 'Six methods', 'edge', 'rg-vote'], [zh() ? '同类时刻：低点守住' : 'Like now: the low held', 'edge', 'rg-low'], [zh() ? '同类时刻：一年内再大跌' : 'Like now: a deep fall within a year', 'edge', 'rg-low'], [zh() ? '往上的边界' : 'Boundary above'], [zh() ? '往下的边界' : 'Boundary below']], head = (j) => { const [s, pg, id] = HEAD[j]; return pg ? h('a', { href: '#regime', onclick: go(pg, id) }, s) : s; };
    const table = (root.innerWidth || 1200) < 640
      ? h('div', { class: 'rg-mini' }, rows.map(c => h('div', null, h('div', { class: 'top' }, c[0], c[1]), h('div', { class: 'cells' }, c.slice(2).map((x, j) => h('div', null, h('span', { class: 'muted small' }, head(j + 2)), h('div', { class: j > 3 ? 'small' : '' }, x)))))))
      : h('div', { class: 'table-wrap' }, h('table', { class: 'data rg-glance' }, h('thead', null, h('tr', null, HEAD.map((x, j) => h('th', null, head(j))))), h('tbody', null, rows.map(c => h('tr', null, c.map((x, j) => h('td', { class: j > 5 ? 'small' : null }, x)))))));
    // the read in one line
    const V3 = KS.map(k => [k, X.votes(k)]), split = V3.filter(([, V]) => Math.min(V.bull, V.bear) >= 2).map(z => z[0]), bulls = V3.filter(([, V]) => V.bear < 2).map(z => z[0]), bears = V3.filter(([, V]) => V.bull < 2).map(z => z[0]), names = (ks) => ks.map(nm).join(zh() ? '、' : ', ');
    const vN = R.measures('NDX') ? R.measures('NDX').vol[R.measures('NDX').e] : NaN, vS = R.measures('SOX') ? R.measures('SOX').vol[R.measures('SOX').e] : NaN, pN = volPctl('NDX', vN);
    const soon = (ks) => { const z = ks.map(k => [k, X.votes(k).near.filter(q => q.now === X.majority(k)).length]).filter(q => q[1]); return z.length ? (zh() ? `（${z.map(([k, n]) => `${ks.length > 1 ? nm(k) : ''}其中 ${n} 种已在改口边上`).join('，')}）` : ` (${z.map(([k, n]) => `${n} of them${ks.length > 1 ? ` for the ${nm(k)}` : ''} about to change`).join(', ')})`) : ''; };
    const parts = zh() ? [bulls.length ? `${names(bulls)}：多数划分法判牛市${soon(bulls)}` : '', split.length ? `${names(split)}：意见分裂，正处在牛熊边界` : '', bears.length ? `${names(bears)}：多数判熊市${soon(bears)}` : ''].filter(Boolean).join('；') : [bulls.length ? `${names(bulls)}: most methods say bull market${soon(bulls)}` : '', split.length ? `${names(split)}: split — at the boundary` : '', bears.length ? `${names(bears)}: most say bear market${soon(bears)}` : ''].filter(Boolean).join('; ');
    const E = evidence(), verdict = al.lit >= 3 ? { zh: '衰退与信用信号齐亮：历史上最深、最久的熊市情景，刻度盘的规则是退到国库券。', en: 'Recession and credit signals together: historically the deepest, longest bear markets; the dial’s rule is T-bills.' }
      : E.falling && (bears.length || split.length) ? { zh: '历史记录不足以判断底部是否已过，下面正反两面的证据都有。与其猜，不如盯住“往上”和“往下”两条边界，先触到哪一边，判断就往哪一边改。', en: 'The record cannot say whether the low has passed; there is evidence on both sides below. Rather than guess, watch the two boundaries: whichever is reached first changes the read.' }
      : { zh: '下跌风险看收益率曲线与估值，杠杆看波动。', en: 'For the risk of a fall watch the yield curve and valuations; for leverage, volatility.' };
    const li = (arr) => (arr.length ? h('ul', { class: 'rg-list' }, arr.map(s => h('li', null, s))) : h('p', { class: 'small muted' }, zh() ? '目前没有。' : 'None at the moment.'));
    // volatility and leverage, and what to watch
    const gear = (f) => { const d = R.dial(f), x = R.measures(R.VOL_RULE[f].idx); return d && x ? d.g[x.e] : -1; }, gname = (g) => (g === 3 ? (zh() ? '3 倍' : '3×') : g === 2 ? (zh() ? '2 倍' : '2×') : g === 1 ? (zh() ? '1 倍' : '1×') : g === 0 ? (zh() ? '国库券' : 'T-bills') : '—'), be = R.breakEven(vN, r, 0.01), trig = [];
    for (const f of ['TQ3', 'SX3']) { const Pv = R.VOL_RULE[f], g = R.volGear(f), x = R.measures(Pv.idx); if (g && x && g[x.e] === 1) trig.push(zh() ? `${nm(Pv.idx)} 20 日波动降到 ${pct(Pv.lo, 0)}（现在 ${pct(x.vol[x.e], 0)}）时，${FUND[f]} 回到 3 倍` : `${FUND[f]} back to 3× once ${nm(Pv.idx)} 20-day volatility falls to ${pct(Pv.lo, 0)} (now ${pct(x.vol[x.e], 0)})`); }
    const lev = zh() ? `${b('波动与杠杆')}：纳指 20 日波动 ${pct(vN, 0)}${fin(pN) ? `（2010 年以来第 ${Math.round(pN * 100)} 百分位）` : ''}、费半 ${pct(vS, 0)}。这样的波动下，纳指一年要涨 ${pct(be, 0)} 以上，3 倍才跑得赢 1 倍；刻度盘：TQQQ ${gname(gear('TQ3'))}、SOXL ${gname(gear('SX3'))}${trig.length ? '；' + trig.join('，') : ''}。` : `${b('Volatility and leverage')}: Nasdaq-100 20-day volatility ${pct(vN, 0)}${fin(pN) ? ` (percentile ${Math.round(pN * 100)} since 2010)` : ''}, semiconductors ${pct(vS, 0)}. At this volatility the Nasdaq-100 must gain more than ${pct(be, 0)} a year for 3× to beat 1×; the dial: TQQQ ${gname(gear('TQ3'))}, SOXL ${gname(gear('SX3'))}${trig.length ? '; ' + trig.join('; ') : ''}.`;
    host.appendChild(card('rg-sum', { zh: '今日综述', en: 'Today in brief' }, { zh: '读数和历史统计，不是预测，也不是投资建议', en: 'Readings and past statistics, not a forecast or advice' },
      take(b(parts) + (zh() ? '。' : '. ') + U.esc(L(verdict))), table,
      h('div', { class: 'grid-2 rg-evid' }, h('div', null, h('h4', { class: 'sh-h4' }, E.falling ? (zh() ? '支持“低点可能已过”的证据' : 'For the low being in') : (zh() ? '有利的一面' : 'In its favour')), li(E.pro)), h('div', null, h('h4', { class: 'sh-h4' }, E.falling ? (zh() ? '反对的证据和风险' : 'Against it, and risks') : (zh() ? '风险' : 'Risks')), li(E.con))),
      h('p', { class: 'small', html: lev }),
noteP({ zh: '“同类时刻”：历史上至少和本轮一样深、从低点反弹到今天这个幅度、而且收益率曲线在此前 18 个月内同样没有（或同样有过）倒挂的那些日子；样本很少，看的是大概。“低点守住”是那个低点后来就是最终低点；“再大跌”是从那天起 12 个月内跌超 20%（费半 30%）。没守住不等于大跌，新低可能只低一点。没有跌过回调线的下跌在进行，或从低点反弹还不到 2% 时，不显示。点带下划线的标题看详细统计。', en: '“Moments like this”: past days at least as deep into a fall, after as big a rebound from its low, and with the yield curve likewise not inverted (or inverted) within the previous 18 months; few cases, so a rough guide. “The low held”: that low turned out to be the final one. “A deep fall”: 20% (semiconductors 30%) from that day within 12 months. A low that gives way need not mean a deep fall: the new one may be only a little lower. Not shown when no fall past the correction line is under way, or while the rebound from its low is under 2%. Click an underlined heading for the full record.' })));
  }

  // ---------- 2b. this fall against past ones, and what followed ----------
  // The tooltip of a chart with one line per past fall: on the session under the pointer, this fall, the line nearest the
  // pointer (drawn forward, the others faded) and the spread of them all. The lines carry no symbols, so a tooltip that waits
  // for a point would never show. now, med: the names of the lines that are not past falls. (The axis needs triggerEmphasis
  // off, or every line under the pointer is drawn forward at once.)
  function pathTip(c, tk, { now, med, head, signed }) {
    let y = NaN, last = -1; const zr = c.getZr(), quiet = () => { if (last >= 0) c.dispatchAction({ type: 'downplay', seriesIndex: last }); last = -1; };
    const past = () => (c.getOption() || { series: [] }).series.map((s, i) => ({ s, i })).filter(({ s }) => s.type === 'line' && s.name !== now && s.name !== med), lines = { v: null };
    zr.on('mousemove', (e) => {
      const q = c.convertFromPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [e.offsetX, e.offsetY]); if (!q || !c.containPixel('grid', [e.offsetX, e.offsetY])) { y = NaN; quiet(); return; }
      y = q[1]; const x = Math.round(q[0]); lines.v = lines.v || past(); let best = -1, gap = Infinity;
      for (const { s, i } of lines.v) { const d = s.data.find(z => z[0] === x); if (d && Math.abs(d[1] - y) < gap) { gap = Math.abs(d[1] - y); best = i; } }
      if (best !== last) { quiet(); last = best; if (best >= 0) c.dispatchAction({ type: 'highlight', seriesIndex: best }); }
    });
    zr.on('globalout', quiet);
    return { trigger: 'axis', confine: true, axisPointer: { type: 'line', lineStyle: { color: tk.muted, type: 'dashed' } }, backgroundColor: tk.surface, borderColor: tk.rule, textStyle: { color: tk.ink, fontSize: 12.5 },
      formatter: (ps) => {
        const q = [].concat(ps).filter(p => p.seriesType === 'line' && Array.isArray(p.data) && Math.abs(p.data[0] - Math.round(p.axisValue)) < 0.5 && fin(p.data[1])); if (!q.length) return '';
        const P0 = q.find(p => p.seriesName === now), M = q.find(p => p.seriesName === med), old = q.filter(p => p !== P0 && p !== M), v = old.map(p => p.data[1]), f = (x) => pct(x, 1, signed), near = fin(y) ? old.slice().sort((a, b) => Math.abs(a.data[1] - y) - Math.abs(b.data[1] - y))[0] : null, out = [head(q[0].data[0])];
        if (P0) out.push(`${now}${zh() ? '：' : ': '}<b>${f(P0.data[1])}</b>`); if (near) out.push(`${zh() ? '离鼠标最近的线：' : 'Nearest line: '}${near.seriesName} <b>${f(near.data[1])}</b>`);
        if (v.length > 1) out.push(zh() ? `历史 ${v.length} 次：中位 ${f(R.quant(v, 0.5))}，最低 ${f(Math.min(...v))}，最高 ${f(Math.max(...v))}` : `${v.length} past falls: median ${f(R.quant(v, 0.5))}, lowest ${f(Math.min(...v))}, highest ${f(Math.max(...v))}`);
        return out.join('<br>');
      } };
  }
  function pathsSection(host) {
    const k = RS.pos, A = R.analogs(k); const title = { zh: '这一轮下跌与历史路径', en: 'This fall and the paths of past ones' };
    const ctl = h('div', { class: 'controls' },
      A && A.P.f3 ? U.ctl(zh() ? '其后走势看' : 'After: show', U.seg('rgPathsF', [['ix', nm(k)], ['fx', FUND[A.P.f3] + '*']], RS.pathsF, (v) => { RS.pathsF = v; save(); App.renderView('regime'); })) : null);
    if (!A || !A.peak.length) { host.appendChild(card('rg-paths', title, null, ctl, h('p', { class: 'note' }, zh() ? '没有足够的历史下跌可比。' : 'Too few past falls to compare.'))); return; }
    const P = A.P, useF = RS.pathsF === 'fx' && P.f3, el1 = h('div', { class: 'chart' }), el2 = h('div', { class: 'chart' });
    const draw = () => {
      const tk = U.tokens(), c1 = U.chart(el1), c2 = U.chart(el2); if (!c1 || !c2) return;
      const line = (name, pts, col, w, op) => ({ name, type: 'line', showSymbol: false, data: pts, lineStyle: { width: w, color: col, opacity: op }, itemStyle: { color: col }, emphasis: { focus: 'series', lineStyle: { width: Math.max(w, 2.4), opacity: 1 } }, blur: { lineStyle: { opacity: w > 2 ? op : op * 0.45 } } });
      const yr = (z) => String(Core.year[z.pk]);
      const s1 = A.peak.map(({ z, pts }) => line(yr(z) + (z.recession ? (zh() ? '（衰退）' : ' (recession)') : ''), pts.map((y, t) => [t, y]), z.recession ? tk.s[2] : tk.s[1], 1.1, 0.55));
      s1.push(line(zh() ? '本轮' : 'This fall', A.nowPeak.map((y, t) => [t, y]), tk.accent, 3, 1));
      c1.setOption(U.baseOpt(tk, { grid: { left: 8, right: 16, top: 14, bottom: 30, containLabel: true }, legend: { show: false },
        tooltip: pathTip(c1, tk, { now: zh() ? '本轮' : 'This fall', head: (t) => (zh() ? `高点后第 ${t} 个交易日` : `Session ${t} after the peak`) }),
        xAxis: { type: 'value', axisPointer: { triggerEmphasis: false }, min: 0, max: Math.max(A.nowPeak.length + 20, Math.min(A.L, Math.max(...A.peak.map(q => q.pts.length)))), name: zh() ? '高点之后的交易日' : 'Sessions after the peak', nameLocation: 'middle', nameGap: 24, nameTextStyle: { color: tk.muted }, axisLabel: { color: tk.muted }, splitLine: { show: false } },
        yAxis: U.valAxis(tk, { max: 0, axisLabel: { color: tk.muted, fontSize: 11.5, formatter: (v) => pct(v, 0) } }), series: s1 }), true);
      const key = useF ? 'fx' : 'ix', band = useF ? A.bandF : A.bandI, nowP = useF ? A.nowFund : A.nowFwd;
      const s2 = A.fwd.map(({ z, ix, fx }) => line(yr(z), (useF ? fx : ix).map((y, t) => [t, y]).filter(p => fin(p[1])), z.recession ? tk.s[2] : tk.s[1], 1, 0.45));
      const lo = [], hi = [], md = []; band.forEach((q, t) => { if (q) { lo.push([t, q[0]]); md.push([t, q[1]]); hi.push([t, q[2]]); } });
      if (md.length) {
        // the middle half as one polygon: up the upper quartile, back down the lower one
        s2.push({ name: zh() ? '中间一半' : 'middle half', type: 'custom', silent: true, data: [[0, 0]], z: 1, tooltip: { show: false },
          renderItem: (params, api) => (params.dataIndex ? null : { type: 'polygon', shape: { points: hi.concat(lo.slice().reverse()).map(p => api.coord(p)) }, style: { fill: tk.ink2, opacity: 0.13 } }) });
        s2.push(line(zh() ? '中位' : 'median', md, tk.ink, 2.2, 0.9));
      }
      s2.push(line(zh() ? '本轮（从低点起）' : 'This fall (from its low)', nowP.map((y, t) => [t, y]).filter(p => fin(p[1])), tk.accent, 3, 1));
      c2.setOption(U.baseOpt(tk, { grid: { left: 8, right: 16, top: 14, bottom: 30, containLabel: true }, legend: { show: false },
        tooltip: pathTip(c2, tk, { now: zh() ? '本轮（从低点起）' : 'This fall (from its low)', med: zh() ? '中位' : 'median', signed: true, head: (t) => (zh() ? `之后第 ${t} 个交易日` : `Session ${t} after that day`) }),
        xAxis: { type: 'value', axisPointer: { triggerEmphasis: false }, min: 0, max: A.H, name: zh() ? `跌到 ${pct(-P.depth, 1)} 之后的交易日` : `Sessions after reaching ${pct(-P.depth, 1)}`, nameLocation: 'middle', nameGap: 24, nameTextStyle: { color: tk.muted }, axisLabel: { color: tk.muted }, splitLine: { show: false } },
        yAxis: U.valAxis(tk, { axisLabel: { color: tk.muted, fontSize: 11.5, formatter: (v) => pct(v, 0, true) } }), series: s2 }), true);
    };
    const at = (t) => { const q = (useF ? A.bandF : A.bandI)[t]; const xs = A.fwd.map(f => (useF ? f.fx : f.ix)[t]).filter(fin); return { q, n: xs.length, min: xs.length ? Math.min(...xs) : NaN, max: xs.length ? Math.max(...xs) : NaN, med: R.quant(xs, 0.5), up: xs.length ? xs.filter(y => y > 0).length : 0 }; };
    const rows = [[21, zh() ? '1 个月' : '1 month'], [63, zh() ? '3 个月' : '3 months'], [126, zh() ? '6 个月' : '6 months'], [252, zh() ? '12 个月' : '12 months']].map(([t, lab]) => { const s = at(t); return h('tr', null, h('td', null, lab), h('td', null, s.n), h('td', { class: U.signCls(s.med) }, s.n ? pct(s.med, 0, true) : '—'), h('td', null, s.q ? `${pct(s.q[0], 0, true)} … ${pct(s.q[2], 0, true)}` : '—'), h('td', { class: 'neg' }, s.n ? pct(s.min, 0, true) : '—'), h('td', { class: 'pos' }, s.n ? pct(s.max, 0, true) : '—'), h('td', null, s.n ? `${s.up}/${s.n}` : '—')); });
    host.appendChild(card('rg-paths', title, { zh: `${sinceYr(P)} 年以来跌到至少 ${pct(-P.depth, 1)} 的 ${A.peak.length} 次下跌（蓝色无衰退、橙色伴随衰退，粗线是本轮）`, en: `The ${A.peak.length} falls since ${sinceYr(P)} that reached at least ${pct(-P.depth, 1)} (blue without a recession, orange with one; the thick line is this fall)` }, ctl,
      h('h4', { class: 'sh-h4' }, zh() ? '从高点算起：本轮走到了哪里' : 'From the peak: where this fall stands'), el1,
      h('h4', { class: 'sh-h4', style: { marginTop: '12px' } }, zh() ? `跌到这个深度之后：${useF ? FUND[P.f3] + '*' : nm(k)} 的走势` : `After reaching this depth: ${useF ? FUND[P.f3] + '*' : nm(k)}`), el2,
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...[zh() ? '其后' : 'After', zh() ? '次数' : 'Falls', zh() ? '中位' : 'Median', zh() ? '中间一半' : 'Middle half', zh() ? '最差' : 'Worst', zh() ? '最好' : 'Best', zh() ? '上涨' : 'Higher'].map(s => h('th', null, s)))), h('tbody', null, rows))),
      noteP({ zh: '下跌从本轮高点（上一次熊市低点确认后的最高收盘，不一定是历史最高）量起。上图每条线是一次下跌，画到收复高点或 750 个交易日为止；下图从每次下跌第一次跌到本轮深度的那天起，画此后一年的价格变化（3 倍基金为含分红总回报，上市前为模拟），中位和中间一半在 5 次以上时画出。粗线是本轮：上图从高点起，下图从本轮低点起。样本很少，看的是可能的范围，不是预测。', en: 'Falls are measured from the cycle’s peak (the highest close since the last bear market’s low was confirmed, not necessarily the all-time high). Top: each line is a fall, drawn to its recovery or 750 sessions. Bottom: from the day each fall first reached this fall’s depth, the year that followed (price; the 3× fund as total return, simulated before launch); the median and middle half from five falls on. The thick line is this fall: from its peak above, from its low below. Few cases: a range of what happened, not a forecast.' })));
    requestAnimationFrame(() => { try { draw(); } catch (e) { console.error(e); } });
  }

  // ---------- 2c. how often a fall turned into a bear market, and the phases over time ----------
  function convSection(host) {
    const k = RS.pos, C = R.conversion(k), P = R.position(k), O = R.phaseOutcomes(k, 126); const title = { zh: '跌到多深会变成熊市：阶段与转换', en: 'When a fall becomes a bear market: phases and transitions' };
    if (!C || !P || !O) { host.appendChild(card('rg-conv', title, null, h('p', { class: 'note' }, zh() ? '没有数据。' : 'No data.'))); return; }
    const cur = C.rows.filter(z => z.d <= -P.mdd + 1e-9).pop();
    const tC = h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...[zh() ? '下跌到过' : 'Fell at least', zh() ? '次数' : 'Falls', zh() ? '最终跌破熊市线' : 'Went on to the bear line', zh() ? '比例' : 'Share', zh() ? '其中伴随衰退' : 'Of which with a recession'].map(s => h('th', null, s)))),
      h('tbody', null, C.rows.map(z => h('tr', { class: cur && z.d === cur.d ? 'rg-cur' : '' }, h('td', null, pct(-z.d, 1), cur && z.d === cur.d ? h('span', { class: 'rg-state on', style: { marginLeft: '6px' } }, zh() ? '本轮' : 'this fall') : null), h('td', null, z.n), h('td', null, z.bear), h('td', null, pct(z.share, 0)), h('td', null, z.rec))))));
    // the phases over time
    const el = h('div', { class: 'chart' }), runs = R.phaseRuns(k).filter(r => r[1] >= C.from && r[2] >= 2);
    const draw = () => {
      const c = U.chart(el); if (!c) return; const tk = U.tokens(), a = R.A[k], x = R.measures(k); const pts = []; for (let q = Math.max(C.from, x.s); q <= x.e; q += 2) pts.push([ts(q), a.sig[q]]); pts.push([ts(x.e), a.sig[x.e]]);
      const col = { 2: tk.s[4], 3: tk.s[2], 4: tk.s[3] };
      const area = (p) => runs.filter(r => r[2] === p).map(r => [{ xAxis: ts(Math.max(r[0], C.from)), itemStyle: { color: col[p], opacity: 0.22 } }, { xAxis: ts(r[1]) }]);
      const mk = (p, name) => ({ name, type: 'line', data: [], itemStyle: { color: col[p] }, lineStyle: { color: col[p] }, markArea: { silent: true, label: { show: false }, data: area(p) } });
      c.setOption(U.baseOpt(tk, { legend: legendOpt(tk), grid: { left: 8, right: 16, top: 34, bottom: 8, containLabel: true },
        tooltip: { trigger: 'axis', confine: true, backgroundColor: tk.surface, borderColor: tk.rule, textStyle: { color: tk.ink, fontSize: 12.5 }, valueFormatter: (v) => U.num(v, 0) },
        xAxis: U.timeAxis(tk), yAxis: U.valAxis(tk, { type: 'log', axisLabel: { color: tk.muted, fontSize: 11.5, formatter: (v) => U.num(v, 0) } }),
        series: [U.lineSeries(nm(k), pts, tk.ink2, { lineStyle: { width: 1.2, color: tk.ink2 } }), mk(2, L(PHASE.edge)), mk(3, L(PHASE.bear)), mk(4, L(PHASE.newbull))] }), true);
    };
    const curP = R.PHASES.indexOf(P.phase);
    const tO = h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...[zh() ? '阶段' : 'Phase', zh() ? '日子占比' : 'Share of days', zh() ? '独立时段' : 'Stretches', zh() ? '6 个月内进入熊市' : 'Into a bear market within 6 months', zh() ? '6 个月内创历史新高' : 'New all-time high within 6 months', zh() ? '6 个月后（中位）' : '6 months on (median)', zh() ? '6 个月后上涨' : 'Higher 6 months on'].map(s => h('th', null, s)))),
      h('tbody', null, (() => { const tot = O.reduce((s0, o) => s0 + o.n, 0); return O.map(o => h('tr', { class: o.p === curP ? 'rg-cur' : '' }, h('td', null, L(PHASE[o.name]), o.p === curP ? h('span', { class: 'rg-state on', style: { marginLeft: '6px' } }, zh() ? '现在' : 'now') : null), h('td', null, pct(o.n / Math.max(1, tot), 0)), h('td', null, o.runs),
        h('td', null, o.name === 'bear' ? (zh() ? `（从低点反弹 20%：${pct(o.newbull, 0)}）` : `(20% off the low: ${pct(o.newbull, 0)})`) : pct(o.bear, 0)), h('td', null, pct(o.high, 0)), h('td', { class: U.signCls(o.med) }, pct(o.med, 1, true)), h('td', null, pct(o.up, 0)))); })())));
    const lag = R.quant(C.lag, 0.5);
    host.appendChild(card('rg-conv', title, { zh: `${Core.year[C.from]} 年以来；按本轮高点（上一次熊市低点确认后的最高收盘）量`, en: `Since ${Core.year[C.from]}; measured from the cycle’s peak (the highest close since the last bear market’s low was confirmed)` },
      take(cur ? (zh() ? `${b(nm(k))} 本轮最深 ${b(pct(P.mdd, 1))}：历史上跌到 ${pct(-cur.d, 1)} 以上的 ${cur.n} 次下跌，${b(cur.bear + ' 次')}最终跌破 ${pct(-P.Ln.bear, 0)} 的熊市线（${pct(cur.share, 0)}）${P.mdd <= -P.Ln.bear ? '——本轮已经跌破' : ''}。跌破回调线之后，跌破熊市线的那些中位只用了 ${fin(lag) ? Math.round(lag) : '—'} 个交易日：转换往往很快。` : `${b(nm(k))} has fallen ${b(pct(P.mdd, 1))} at the deepest: of the ${cur.n} past falls that reached ${pct(-cur.d, 1)}, ${b(String(cur.bear))} went on to the ${pct(-P.Ln.bear, 0)} bear line (${pct(cur.share, 0)})${P.mdd <= -P.Ln.bear ? ' — this one already has' : ''}. Those that did crossed it a median of ${fin(lag) ? Math.round(lag) : '—'} sessions after the correction line: the turn tends to be quick.`)
        : (zh() ? `${b(nm(k))} 本轮最深 ${pct(P.mdd, 1)}，还没到回调线（${pct(-P.Ln.corr, 0)}）。` : `${b(nm(k))} is ${pct(P.mdd, 1)} down at the deepest, short of the correction line (${pct(-P.Ln.corr, 0)}).`)),
      tC, h('h4', { class: 'sh-h4', style: { marginTop: '12px' } }, zh() ? '阶段的历史（阴影：黄色回调区、红色熊市、绿色熊市后反弹满 20%）' : 'The phases over time (shaded: amber correction, red bear, green up 20% from a bear’s low)'), el,
      h('h4', { class: 'sh-h4', style: { marginTop: '12px' } }, zh() ? '每个阶段之后的 6 个月' : 'The six months after each phase'), tO,
      noteP({ zh: '阶段规则：回调线（标普和纳指 10%、费半 15%）与熊市线（20%、费半 30%）从本轮高点量起；熊市的低点以反弹（标普 30%、纳指 60%、费半 40%）或收复高点确认，之后开始新一轮；从低点反弹满 20% 之后、收复熊市前高点之前单列一段（常用定义称为“新牛市”；一旦跌破那个低点就退回熊市）。“日子占比”和“之后”按交易日统计，相邻的日子高度相关，独立时段数才是有效样本。', en: 'Phase rules: the correction line (10% for the S&P 500 and the Nasdaq-100, 15% for semiconductors) and the bear line (20%, 30%) are measured from the cycle’s peak; a bear market’s low is confirmed by a rise (30% for the S&P 500, 60% for the Nasdaq-100, 40% for semiconductors) or a close above the peak, and a new cycle starts there; from 20% off the low until the old peak is regained counts as its own phase (commonly called a new bull market; a new low turns it back into a bear). The shares and outcomes count sessions; neighbouring sessions are closely related, so the number of stretches is the real sample.' })));
    requestAnimationFrame(() => { try { draw(); } catch (e) { console.error(e); } });
  }

  // ---------- 2d. bull markets: age and size ----------
  function bullsSection(host) {
    const k = RS.pos, B = R.bulls(k); const title = { zh: '牛市的年龄与涨幅', en: 'Bull markets: age and size' };
    if (!B || !B.list.length) { host.appendChild(card('rg-bulls', title, null, h('p', { class: 'note' }, zh() ? '没有数据。' : 'No data.'))); return; }
    const yrs = (d) => (d / 365.25).toFixed(1);
    const rows = B.list.slice().reverse().map(z => h('tr', { class: z.running ? 'rg-cur' : '' }, h('td', null, iso(z.s)), h('td', null, z.running ? (zh() ? `至今（高点 ${iso(z.e)}）` : `running (high ${iso(z.e)})`) : iso(z.e)), h('td', null, yrs(z.days) + (zh() ? ' 年' : ' y')), h('td', { class: 'pos' }, pct(z.gain, 0, true)), h('td', { class: 'neg' }, pct(z.mdd, 0)), h('td', null, z.running ? '—' : z.endsInRecession ? (zh() ? '是' : 'yes') : (zh() ? '否' : 'no'))));
    const cu = B.cur, T0 = R.rel.sample(k, 'top').y, base = T0.length ? T0.reduce((p, q) => p + q, 0) / T0.length : NaN;
    const words = cu ? (zh() ? `本轮牛市（${iso(cu.s)} 熊市低点起）已 ${b(yrs(cu.days) + ' 年')}、到高点涨 ${b(pct(cu.gain, 0, true))}：比 ${pct(cu.agePct, 0)} 已结束的牛市更久，比 ${pct(cu.gainPct, 0)} 更大。持续到这么久的 ${cu.older} 次牛市里，${pct(cu.endWithinYear, 0)} 在接下来一年内结束；牛市里随便哪个月末，一年内见顶的比例是 ${pct(base, 0)}。样本只有几次，看不出“老了”就会结束。已结束的 ${B.done.length} 次牛市中位 ${yrs(B.medDays)} 年、${pct(B.medGain, 0, true)}，其中 ${B.done.filter(z => z.endsInRecession).length} 次以衰退结束。` : `This bull market (from the ${iso(cu.s)} low) is ${b(yrs(cu.days) + ' years')} old and was up ${b(pct(cu.gain, 0, true))} at its high: older than ${pct(cu.agePct, 0)} of finished ones and bigger than ${pct(cu.gainPct, 0)}. Of the ${cu.older} that lasted this long, ${pct(cu.endWithinYear, 0)} ended within the next year; from any month end in a bull market, the top came within a year ${pct(base, 0)} of the time. A handful of cases does not show that bull markets die of old age. The ${B.done.length} finished ones lasted ${yrs(B.medDays)} years and gained ${pct(B.medGain, 0, true)} at the median; ${B.done.filter(z => z.endsInRecession).length} ended with a recession.`)
      : (zh() ? `${nm(k)} 这轮下跌的低点还没有确认（要从低点反弹 ${pct(R.ASSETS[k].bear.R, 0)} 或收复高点），所以还不算进入新牛市；上一轮牛市 ${iso(B.done[B.done.length - 1].s)} 至 ${iso(B.done[B.done.length - 1].e)}，${yrs(B.done[B.done.length - 1].days)} 年、${pct(B.done[B.done.length - 1].gain, 0, true)}。已结束牛市的中位：${yrs(B.medDays)} 年、${pct(B.medGain, 0, true)}。` : `${nm(k)}’s low is not confirmed yet (that takes a rise of ${pct(R.ASSETS[k].bear.R, 0)} from it, or a close above the high), so no new bull market is counted; the last one ran from ${iso(B.done[B.done.length - 1].s)} to ${iso(B.done[B.done.length - 1].e)}: ${yrs(B.done[B.done.length - 1].days)} years, ${pct(B.done[B.done.length - 1].gain, 0, true)}. Finished ones: ${yrs(B.medDays)} years and ${pct(B.medGain, 0, true)} at the median.`);
    host.appendChild(card('rg-bulls', title, { zh: '从每次熊市低点到下一次熊市的高点', en: 'From each bear market’s low to the next one’s peak' }, take(words),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...[zh() ? '起点（熊市低点）' : 'Start (bear low)', zh() ? '终点（下一次熊市高点）' : 'End (next bear’s peak)', zh() ? '历时' : 'Length', zh() ? '涨幅' : 'Gain', zh() ? '期间最大回调' : 'Deepest pullback', zh() ? '以衰退结束' : 'Ended with a recession'].map(s => h('th', null, s)))), h('tbody', null, rows))),
      noteP({ zh: `熊市的定义和本页其他部分一样：从高点跌 ${pct(R.ASSETS[k].bear.D, 0)} 起算，低点以反弹 ${pct(R.ASSETS[k].bear.R, 0)}（或收复高点）确认。`, en: `Bear markets are defined as on the rest of the page: a fall of ${pct(R.ASSETS[k].bear.D, 0)} from a high, the low confirmed by a rise of ${pct(R.ASSETS[k].bear.R, 0)} (or a close above the high).` })));
  }

  // ---------- 3b. the indicators' record in one table ----------
  function scoreSection(host) {
    const k = RS.pos, x = R.measures(k); const title = { zh: '指标记分卡', en: 'Indicator scorecard' };
    const ddX = (R.ASSETS[k] || {}).dd || 0.2, rows = [];
    for (const [lk] of LAYERS) for (const d of IND.filter(z => z.layer === lk)) {
      const S = R.scorecard(d.id, k); if (!S) continue;
      const lift = fin(S.deepOn) && fin(S.deepOff) && S.deepOff > 0 ? S.deepOn / S.deepOff : NaN;
      const since = S.gap ? (zh() ? '数据中断过' : 'after a gap') : S.since >= 0 ? U.dur(Core.days[last()] - Core.days[S.since]) : '—';
      rows.push(h('tr', null, h('td', { style: { whiteSpace: 'normal', minWidth: '200px' } }, h('a', { href: '#regime', onclick: (e) => { e.preventDefault(); openAt('signals', 'rg-i-' + d.id); } }, L(d.name)), ' ', sayChip(verdict(d.id).say)),
        h('td', null, chip(S.now)), h('td', { class: 'small' }, S.now >= 0 ? since : '—'), h('td', null, pct(S.share, 0)),
        h('td', null, h('b', null, pct(S.deepOn, 0)), h('span', { class: 'muted small' }, ' / ' + pct(S.deepOff, 0))), h('td', { class: fin(lift) && lift >= 1.5 ? 'neg' : '' }, fin(lift) ? lift.toFixed(1) + '×' : '—'),
        h('td', null, h('span', { class: U.signCls(S.geoOn) }, pct(S.geoOn, 1)), h('span', { class: 'muted small' }, ' / ' + pct(S.geoOff, 1))),
        h('td', null, S.hits.length ? `${S.hits.filter(z => z.on).length}/${S.hits.length}` : '—'), h('td', { class: 'small' }, fin(S.lead) ? (S.lead >= 250 ? (zh() ? '≥ 12 个月' : '≥ 12 months') : Math.round(S.lead / 21) + (zh() ? ' 个月' : ' months')) : '—')));
    }
    host.appendChild(card('rg-score', title, { zh: '每个指标一行：现在的状态，和它在历史上的表现', en: 'One row per indicator: where it stands and how it did' },
      h('div', { class: 'table-wrap' }, h('table', { class: 'data rg-score' }, h('thead', null, h('tr', null, ...[zh() ? '指标' : 'Indicator', zh() ? '现在' : 'Now', zh() ? '已持续' : 'For', zh() ? '亮灯日子占比' : 'Share of days on', zh() ? `12 个月内跌超 ${pct(ddX, 0)}：亮 / 未亮` : `A ${pct(ddX, 0)} fall within 12 months: on / off`, zh() ? '倍数' : 'Ratio', zh() ? '12 个月几何平均：亮 / 未亮' : '12-month geo mean: on / off', zh() ? '熊市高点前一年内亮过' : 'On within a year before bear peaks', zh() ? '提前（中位）' : 'Lead (median)'].map(s => h('th', null, s)))), h('tbody', null, rows))),
      noteP({ zh: `按 ${nm(k)} ${Core.year[fromOf(k)]} 年以来的交易日统计（之后有 12 个月数据的）。“倍数”是亮灯后 12 个月内深跌的概率相对未亮时的倍数，越高越有用；但亮灯日子占比高的指标，“熊市高点前亮过”的比例天然偏高。点指标名看它的走势、区间和亮灯之后的详细统计。没有一项能单独择时：它们的价值在于组合起来看下跌的性质。`, en: `${nm(k)} sessions since ${Core.year[fromOf(k)]} (with 12 months after them). “Ratio” is the chance of a deep fall within 12 months after sessions on against off: the higher, the more useful; an indicator on much of the time is naturally “on before” more bear peaks. Click a name for its history, intervals and full record. None times the market alone: their value is in judging, together, what kind of fall it is.` })));
  }
  const fromOf = (k) => { const P = R.position(k); return P ? P.from : 0; };

  // ---------- 3c. valuation and the next ten years ----------
  function capeSection(host) {
    const V = R.cape10(); const title = { zh: '估值与此后十年', en: 'Valuation and the next ten years' };
    if (!V) { host.appendChild(card('rg-cape', title, null, h('p', { class: 'note' }, zh() ? '没有 CAPE 数据。' : 'No CAPE data.'))); return; }
    const el = h('div', { class: 'chart' });
    const draw = () => {
      const c = U.chart(el); if (!c) return; const tk = U.tokens();
      const fit = []; for (let cp = 5; cp <= 46; cp += 1) fit.push([cp, V.a + V.b * Math.log(cp)]);
      c.setOption(U.baseOpt(tk, { grid: { left: 8, right: 16, top: 26, bottom: 30, containLabel: true },
        tooltip: { trigger: 'item', confine: true, backgroundColor: tk.surface, borderColor: tk.rule, textStyle: { color: tk.ink, fontSize: 12.5 }, formatter: (p) => (p.data && p.data.k != null ? `${R.mkIso(p.data.k)}: CAPE ${p.data.value[0].toFixed(1)}<br>${zh() ? '此后十年实际年化' : 'next ten years, real, a year'} <b>${pct(p.data.value[1], 1, true)}</b>` : '') },
        xAxis: { type: 'value', min: 4, max: 46, name: 'CAPE', nameLocation: 'middle', nameGap: 24, nameTextStyle: { color: tk.muted }, axisLabel: { color: tk.muted }, splitLine: { show: false } },
        yAxis: U.valAxis(tk, { axisLabel: { color: tk.muted, fontSize: 11.5, formatter: (v) => pct(v, 0, true) } }),
        series: [{ type: 'scatter', symbolSize: 4, itemStyle: { color: tk.s[1], opacity: 0.45 }, data: V.pts.map(p => ({ value: [p.cape, p.r], k: p.k })) },
          { type: 'line', showSymbol: false, data: fit, lineStyle: { color: tk.ink, width: 1.6 }, silent: true },
          { type: 'line', data: [], markLine: { silent: true, symbol: 'none', lineStyle: { color: tk.accent, width: 2 }, label: { show: true, color: tk.accent, formatter: () => (zh() ? '今天 ' : 'today ') + V.now.toFixed(1) }, data: [{ xAxis: V.now }] },
            markArea: { silent: true, itemStyle: { color: tk.accent, opacity: 0.12 }, data: [[{ xAxis: V.now - 0.6, yAxis: V.lo }, { xAxis: V.now + 0.6, yAxis: V.hi }]] } }] }), true);
    };
    const rows = V.bins.map(bn => h('tr', { class: V.now >= bn.lo && V.now < bn.hi ? 'rg-cur' : '' }, h('td', null, bn.hi === Infinity ? `≥ ${bn.lo}` : `${bn.lo}–${bn.hi}`), h('td', null, bn.n), h('td', { class: U.signCls(bn.med) }, pct(bn.med, 1, true)), h('td', { class: 'neg' }, pct(bn.min, 1, true)), h('td', { class: 'pos' }, pct(bn.max, 1, true)),
      h('td', { class: 'small', style: { whiteSpace: 'normal', minWidth: '160px' } }, bn.years.length > 12 ? `${bn.years[0]}–${bn.years[bn.years.length - 1]}` : bn.years.join(', '))));
    host.appendChild(card('rg-cape', title, { zh: `Shiller CAPE 与标普500 此后十年的实际年化总回报（${R.mkIso(V.first)} 至 ${R.mkIso(V.last)} 起算的月份）`, en: `Shiller CAPE and the S&P 500’s real total return over the next ten years, a year (months from ${R.mkIso(V.first)} to ${R.mkIso(V.last)})` },
      take(zh() ? `CAPE 现在 ${b(V.now.toFixed(1))}${V.est ? '（来源还没更新，按股价和通胀推算）' : ''}，高于 1881 年以来 ${pct(V.pctl, 0)} 的月份。历史关系（实际年化 = a + b·ln CAPE，R² ${V.r2.toFixed(2)}）给出未来十年实际年化约 ${b(pct(V.fitNow, 1, true))}，八成的历史误差落在 ${pct(V.lo, 0, true)} 至 ${pct(V.hi, 0, true)}。CAPE 30 以上起算的月份不多（${V.bins[V.bins.length - 1].n} 个，集中在 ${V.bins[V.bins.length - 1].years.slice(0, 3).join('、')}… 等少数年份），十年实际年化中位 ${pct(V.bins[V.bins.length - 1].med, 1, true)}。` : `CAPE is ${b(V.now.toFixed(1))}${V.est ? ' (carried forward from prices and inflation: the source has not been updated)' : ''}, above ${pct(V.pctl, 0)} of months since 1881. The historical link (real return a year = a + b·ln CAPE, R² ${V.r2.toFixed(2)}) puts the next ten years at about ${b(pct(V.fitNow, 1, true))} a year after inflation, with eight in ten past misses within ${pct(V.lo, 0, true)} to ${pct(V.hi, 0, true)}. Few months started with CAPE above 30 (${V.bins[V.bins.length - 1].n}, in a handful of years: ${V.bins[V.bins.length - 1].years.slice(0, 3).join(', ')}…), with a median of ${pct(V.bins[V.bins.length - 1].med, 1, true)} a year.`),
      el,
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...[zh() ? 'CAPE 区间' : 'CAPE range', zh() ? '月份数' : 'Months', zh() ? '十年实际年化：中位' : 'Ten years, real, a year: median', zh() ? '最差' : 'Worst', zh() ? '最好' : 'Best', zh() ? '起算年份' : 'Starting years'].map(s => h('th', null, s)))), h('tbody', null, rows))),
      noteP({ zh: '每个月一个点，相邻十年窗口大量重叠：独立的十年其实只有九段左右，拟合的不确定性比点数看起来大得多。CAPE 在 1990 年代后长期偏高（会计准则、利润率和利率都变了），只按它择时会错过很多年的上涨。它衡量的是长期回报的高低；和熊市深度的关系很弱（见“指标与它们的历史”里的估值一项）。', en: 'One point a month; neighbouring ten-year windows overlap heavily, so there are only about nine independent decades and the fit is far less certain than the points suggest. CAPE has stayed high since the 1990s (accounting, margins and rates changed); timing by it alone would have missed many years of gains. It speaks to long-run returns; its link with how deep a bear market goes is weak (see valuation among the layers below).' })));
    requestAnimationFrame(() => { try { draw(); } catch (e) { console.error(e); } });
  }

  // ---------- 4a. the 3× funds under stress ----------
  function stressSection(host) {
    const f = RS.stressF, hh = RS.stressH, S = R.stress(f, hh), Pv = R.VOL_RULE[f], x = R.measures(Pv.idx); const title = { zh: '3 倍基金压力测试', en: 'The 3× funds under stress' };
    const ctl = h('div', { class: 'controls' }, U.ctl(zh() ? '基金' : 'Fund', U.seg('rgStressF', [['TQ3', 'TQQQ'], ['SX3', 'SOXL']], f, (v) => { RS.stressF = v; save(); App.renderView('regime'); })),
      U.ctl(zh() ? '期间' : 'Over', U.seg('rgStressH', [[21, zh() ? '1 个月' : '1 month'], [63, zh() ? '3 个月' : '3 months'], [126, zh() ? '6 个月' : '6 months']], hh, (v) => { RS.stressH = +v; save(); App.renderView('regime'); })));
    if (!S || !x) { host.appendChild(card('rg-stress', title, null, ctl, h('p', { class: 'note' }, zh() ? '没有数据。' : 'No data.'))); return; }
    const i = last(), r = Core.rfAnn[i], c = 0.01, sig = x.vol[x.e], T = hh / 252, px = Core.lastPx && Core.lastPx[FUND[f]];
    const F = Core.S[FUND[f]]; let fdd = NaN; if (F) { let m = 0; for (let q = F.s; q <= F.e; q++) if (F.v[q] > m) m = F.v[q]; fdd = F.v[F.e] / m - 1; }
    const rows = S.rows.map(z => { const th = R.lev3(z.sc, sig, r, c, T); return h('tr', { class: z.sc === 0 ? 'rg-cur' : '' }, h('td', { class: U.signCls(z.sc) }, pct(z.sc, 0, true)), h('td', null, z.n),
      h('td', { class: U.signCls(z.med) }, z.n ? h('b', null, pct(z.med, 0, true)) : '—'), h('td', { class: 'small' }, z.n ? `${pct(z.p10, 0, true)} … ${pct(z.p90, 0, true)}` : '—'), h('td', { class: U.signCls(th) }, pct(th, 0, true)),
      h('td', null, fin(px) && z.n ? '$' + (px * (1 + z.med)).toFixed(2) : '—')); });
    const vols = [[sig, zh() ? `现在的 ${pct(sig, 0)}` : `today’s ${pct(sig, 0)}`], [Pv.lo, zh() ? `平静时的 ${pct(Pv.lo, 0)}` : `a calm ${pct(Pv.lo, 0)}`]];
    const back = vols.map(([s0, lab]) => h('tr', null, h('td', null, lab), ...[1, 2].map(y => h('td', null, pct(R.backToHigh(fdd, s0, r, c, y), 0, true)))));
    host.appendChild(card('rg-stress', title, { zh: `如果 ${nm(Pv.idx)} 在${hh === 21 ? '一个月' : hh === 63 ? '三个月' : '六个月'}内涨跌这么多，${FUND[f]} 历史上怎样`, en: `If ${nm(Pv.idx)} moves this much over ${hh === 21 ? 'a month' : hh === 63 ? 'three months' : 'six months'}, what ${FUND[f]} did` }, ctl,
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...[zh() ? `${nm(Pv.idx)} 涨跌` : `${nm(Pv.idx)} move`, zh() ? '历史窗口数' : 'Past windows', zh() ? `${FUND[f]} 中位` : `${FUND[f]} median`, zh() ? '10%–90% 范围' : '10th–90th percentile', zh() ? `按现在波动（${pct(sig, 0)}）的公式值` : `By formula at today’s volatility (${pct(sig, 0)})`, zh() ? `${FUND[f]} 价格（按中位，现价 ${fin(px) ? '$' + px.toFixed(2) : '—'}）` : `${FUND[f]} price at the median (now ${fin(px) ? '$' + px.toFixed(2) : '—'})`].map(s => h('th', null, s)))), h('tbody', null, rows))),
      h('h4', { class: 'sh-h4', style: { marginTop: '12px' } }, zh() ? `${FUND[f]} 回到自己的高点需要什么` : `What it takes for ${FUND[f]} to regain its high`),
      take(zh() ? `${FUND[f]} 现在距自己的历史高点 ${b(pct(fdd, 0))}。3 倍基金每天重置，波动越大损耗越大：要在一年内回到高点，${nm(Pv.idx)} 在现在的波动下要涨 ${b(pct(R.backToHigh(fdd, sig, r, c, 1), 0, true))}，在平静时也要 ${pct(R.backToHigh(fdd, Pv.lo, r, c, 1), 0, true)}——而指数自己回到高点只需 ${pct(R.position(Pv.idx) ? R.position(Pv.idx).toHigh : NaN, 0, true)}。` : `${FUND[f]} is ${b(pct(fdd, 0))} below its own high. A daily-reset 3× fund loses more the more volatile the index: to regain its high within a year, ${nm(Pv.idx)} must gain ${b(pct(R.backToHigh(fdd, sig, r, c, 1), 0, true))} at today’s volatility and ${pct(R.backToHigh(fdd, Pv.lo, r, c, 1), 0, true)} in calm conditions — while the index itself needs ${pct(R.position(Pv.idx) ? R.position(Pv.idx).toHigh : NaN, 0, true)} to regain its own.`),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ...[zh() ? '假设波动' : 'Volatility', zh() ? '一年内回到高点：指数需涨' : 'Back to the high within a year: the index must gain', zh() ? '两年内' : 'Within two years'].map(s => h('th', null, s)))), h('tbody', null, back))),
      noteP({ zh: `历史窗口：${nm(Pv.idx)} 与 ${FUND[f]}*（上市前为模拟）每一段 ${hh} 个交易日的总回报，取指数涨跌在情景值 ±2.5 个百分点内的窗口；窗口重叠，样本远少于窗口数。公式值：每日重置的 3 倍基金在波动 σ 下，指数涨跌 R 时约为 (1+R)³·e^−(3σ²+2r+c)T，r 为国库券利率、c 为费用与融资利差（约 1%/年），波动越大越吃亏。`, en: `Past windows: every ${hh}-session stretch of ${nm(Pv.idx)} and ${FUND[f]}* (simulated before launch), total returns, keeping those where the index moved within 2.5 points of the scenario; the windows overlap, so the real sample is much smaller. Formula: a daily-reset 3× fund at volatility σ returns about (1+R)³·e^−(3σ²+2r+c)T when the index returns R, with r the T-bill rate and c fees and swap spread (about 1% a year); the more volatile, the worse.` })));
  }

  // ---------- pages ----------
  // In reading order: where things stand; what history says of a fall like this one; where the boundary is; the single
  // indicators; how they relate and which of them say anything when; the semiconductor cycle; what to do; methods.
  // The third entry lists a page's sections (S: those of regime-relate.js); the fourth, whether they share one index.
  const S = {};
  const PAGES = () => [
    ['now', { zh: '总览', en: 'Overview' }, [summarySection, nowSection, trigSection, dialSummary]],
    ['history', { zh: '位置与历史', en: 'Position and history' }, [posSection, pathsSection, bullsSection, templatesSection], true],
    ['edge', { zh: '牛熊边界', en: 'The boundary' }, [S.vote, S.low, S.signals, convSection], true],
    ['signals', { zh: '指标与估值', en: 'Indicators and valuation' }, [alertsSection, signsSection, scoreSection, capeSection, layersSection, watchSection], true],
    ['links', { zh: '变量关系', en: 'How they relate' }, [S.when, S.pair, S.lights, S.oos, S.lead, S.around, S.corr, S.turns, S.finger], true],
    ['semi', { zh: '半导体周期', en: 'Semiconductor cycle' }, [semiSection, S.runup]],
    ['lev', { zh: '杠杆与持仓', en: 'Leverage and holdings' }, [dialSection, stressSection, f3Section]],
    ['method', { zh: '方法与数据', en: 'Methods and data' }, [methodSection]],
  ];
  // the parts the sections in regime-relate.js are built from
  root.RegimeKit = { S, RS, save, h, zh, L, fin, b, take, pp, pct, iso, ts, nm, card, chip, noteP, legendOpt, openAt, PHASE, FUND };

  // what is too old to use today, with the last date each source reached
  function lateSources() {
    if (!R.REG) return []; const i = last(), src = R.REG.src || {}, out = [], F = (f, k) => { const c = f(); return c && c[k] ? c[k].v[i] : NaN; };
    const chk = (v, name, key) => { if (!fin(v)) out.push(L(name) + (src[key] ? (zh() ? `（到 ${src[key].last}）` : ` (to ${src[key].last})`) : '')); };
    chk(F(R.curve, 'K'), { zh: '收益率曲线', en: 'the yield curve' }); chk(F(R.unemp, 'KU'), { zh: '失业率', en: 'unemployment' }, 'UNRATE'); chk(F(R.claims, 'K'), { zh: '初请失业金', en: 'jobless claims' }, 'ICNSA'); chk(F(R.credit, 'K'), { zh: '信用利差', en: 'credit spreads' }, 'GZ'); chk(F(R.nfci, 'K'), { zh: '金融条件', en: 'financial conditions' }, 'NFCI');
    chk(F(R.lending, 'K'), { zh: '银行放贷标准', en: 'bank lending standards' }, 'SLOOS'); chk(F(R.sentiment, 'K'), { zh: '消费者信心', en: 'consumer sentiment' }, 'UMCSENT'); chk(F(R.profits, 'K'), { zh: '企业利润', en: 'corporate profits' }, 'CP'); chk(F(R.semi, 'KY'), { zh: '芯片销售额', en: 'chip sales' }, 'SEMI3'); chk(F(R.valuation, 'KC'), { zh: 'CAPE', en: 'CAPE' }, 'CAPE');
    for (const [k, name] of [['NDX', { zh: '纳指100 收盘（之后按 QQQ 推算）', en: 'Nasdaq-100 closes (carried on by QQQ)' }], ['SOX', { zh: '费半收盘（之后按 SOXX 推算）', en: 'semiconductor closes (carried on by SOXX)' }], ['VIX3M', { zh: 'VIX3M', en: 'VIX3M' }]]) if (R.d[k] && Core.N - 1 - R.d[k].e > 5) out.push(L(name) + (zh() ? `（到 ${iso(R.d[k].e)}）` : ` (to ${iso(R.d[k].e)})`));
    return out;
  }
  V.render = function (el) {
    if (!R.ready) { try { R.init(root.__REGIME__, root.__MANUAL__, root.__DATA__); } catch (e) { console.error(e); } }
    el.appendChild(h('div', { class: 'section-head' },
      h('div', { class: 'eyebrow' }, t('asOf', { d: Core.asOf }) + (zh() ? ' · 实验版' : ' · experimental')),
      h('h2', null, zh() ? '牛熊仪表盘：现在处在什么状态？' : 'Bull/bear dashboard: where are we now?'),
      h('p', { class: 'lede' }, zh() ? '从左到右：现在在哪、历史上这样之后怎样、离牛熊边界多远、单个指标怎么说、哪些变量合起来才有用、半导体周期到哪了、杠杆怎么调。所有统计都在本站数据上现算，附样本数；检验不通过的也照实写出来。' : 'From left to right: where things stand, what followed such times before, how far the bull/bear boundary is, what each indicator says, which variables help only together, where the semiconductor cycle is, and what to do with leverage. Every statistic is computed here from this site’s data, with sample sizes; what fails its test is shown as failing.')));
    if (!R.REG) el.appendChild(h('div', { class: 'callout warn' }, zh() ? '牛熊数据（data/regime-data.js）没有加载：宏观层和扩展历史暂缺，下面只显示能用本站行情计算的部分。' : 'The regime data (data/regime-data.js) did not load: the macro layers and the longer histories are missing; only what the site’s prices allow is shown.'));
    const late = lateSources(); if (late.length) el.appendChild(h('div', { class: 'callout warn small' }, (zh() ? '有数据断更太久，用到它们的判断暂时缺着：' : 'Some sources have been silent for too long; what depends on them is missing for now: ') + late.join(zh() ? '、' : ', ') + (zh() ? '。' : '.')));
    const pages = PAGES(), page = pages.find(p => p[0] === RS.page) || pages[0];
    el.appendChild(h('div', { class: 'controls rg-pages' }, U.seg('rgPage', pages.map(p => [p[0], L(p[1])]), page[0], (v) => {
      const y = root.scrollY; RS.page = v; save(); App.renderView('regime'); App.mark(y);
      requestAnimationFrame(() => { const s0 = document.getElementById('rgPage'); if (s0 && s0.getBoundingClientRect().top < 0) s0.scrollIntoView({ block: 'start' }); });
    })));
    const toc = h('nav', { class: 'toc', 'aria-label': 'Contents' }); el.appendChild(toc);
    if (page[3]) el.appendChild(h('div', { class: 'controls rg-pick' }, U.ctl(zh() ? '这一页看' : 'This page: ', U.seg('rgIdx', ['SPX', 'NDX', 'SOX'].filter(k => R.A[k]).map(k => [k, nm(k)]), RS.pos, (v) => { RS.pos = v; save(); const y = root.scrollY; App.renderView('regime'); root.scrollTo(0, y); }))));
    for (const f of page[2].filter(Boolean)) {
      try { f(el); } catch (e) { console.error(e); el.appendChild(h('div', { class: 'card empty' }, 'Error: ' + e.message)); }
    }
    // this page's contents
    const cards = [...el.querySelectorAll('section.card.study')];
    for (const c of cards) { const t0 = c.querySelector('.card-head h3'); toc.appendChild(h('a', { href: '#regime', onclick: (e) => { e.preventDefault(); c.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, t0 ? t0.textContent : c.id)); }
    if (cards.length < 3) toc.remove();
  };
  // the page in the address (#regime/edge); setSub: true when it opens another page
  V.sub = () => (PAGES().some(p => p[0] === RS.page) ? RS.page : 'now');
  V.setSub = (p) => { if (!p || p === V.sub() || !PAGES().some(q => q[0] === p)) return false; RS.page = p; save(); return true; };
  V.onShow = function () { setTimeout(U.resizeAll, 20); };
  App.register('regime', V);
})(window);
