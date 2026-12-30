/* data/manual.js — hand-kept figures for the bull/bear dashboard (the regime tab and the overview's market snapshot).
   Only what cannot be downloaded automatically: forward P/Es, sentiment surveys, memory prices, company and policy facts,
   and a reading of the NFCI and of jobless claims (standin: 1) that takes over, while fresh, if their download stops.
   The Fed's target range is downloaded too: its item here lends the name and the note.
   Each item: id, group, name {zh, en}, value (text as shown), x (the number, when there is one), date (YYYY-MM-DD or
   YYYY-MM: the date the figure describes), stale (days after which it is shown as out of date), src {name, url},
   check: how it was checked — 'source' (read in the original publication), 'cross' (two or more independent reports agree,
   or a report quotes the original filing; the original itself not opened), 'single' (one report) —, note {zh, en}.
   on: for the two hand-kept confirmations of an industry downturn (dramContract, capexDebt), 1 once it has happened, 0 not.
   To update: change value/x/date/src and set check to what was actually done. */
window.__MANUAL__ = {
  updated: '2026-12-30',
  items: [
    // ---- policy ----
    { id: 'fedFunds', group: 'policy', name: { zh: '联邦基金目标区间', en: 'Fed funds target range' }, value: '4.00–4.25%', x: 4.125, date: '2026-12-09', stale: 50,
      src: { name: 'Advisor Perspectives (2026-12-09)', url: 'https://www.advisorperspectives.com/dshort/updates/2026/12/09/feds-interest-rate-decision-december-9-2026' }, check: 'cross',
      note: { zh: '12 月 9 日加息 25 个基点，是 9 月 16 日之后今年第二次；点阵图中位数预计 2027 年底到 4.6%（9 月预计 4.1%）。', en: 'Raised 25 bp on December 9, the second rise this year after September 16; the median projection for the end of 2027 is 4.6% (4.1% in September).' } },
    { id: 'gsRec', group: 'policy', name: { zh: '高盛：12 个月衰退概率', en: 'Goldman Sachs: 12-month recession odds' }, value: { zh: '20%（此前 15%）', en: '20% (was 15%)' }, x: 0.20, date: '2026-12-15', stale: 60,
      src: { name: 'Nacionale (2026-12)', url: 'https://www.nacionale.com/en/articles/is-us-heading-for-recession-goldman-raises-odds-20-percent-december-2026' }, check: 'cross',
      note: { zh: '理由是金融条件收紧、加息、股市下跌和 AI 融资压力；基准情景仍是扩张。各报道的日期在 12 月 14–19 日之间。', en: 'Citing tighter financial conditions, rate rises, falling stocks and strained AI financing; its base case is still expansion. Reports date it between December 14 and 19.' } },
    // ---- credit and jobs (nfci and claims: only used and shown when their download has stopped) ----
    { id: 'nfci', group: 'credit', name: { zh: '芝加哥联储金融条件指数（NFCI）', en: 'Chicago Fed NFCI' }, value: '−0.438', x: -0.438, date: '2026-12-18', stale: 21, standin: 1,
      src: { name: 'FRED', url: 'https://fred.stlouisfed.org/series/NFCI' }, check: 'source',
      note: { zh: '12 月 23 日公布；低于 0 表示比历史平均宽松。自动数据断更时，在有效期内用于警报。', en: 'Published December 23; below 0 is looser than average. Feeds the alerts, while fresh, if the download stops.' } },
    { id: 'claims', group: 'credit', name: { zh: '初请失业金 4 周均值（季调），同比', en: 'Jobless claims, 4-week average (seasonally adjusted), y/y' }, value: { zh: '18.45 万，同比 −14.9%', en: '184,500, −14.9% y/y' }, x: -0.149, date: '2026-12-19', stale: 21, standin: 1,
      src: { name: 'FRED', url: 'https://fred.stlouisfed.org/series/IC4WSA' }, check: 'source',
      note: { zh: '当周 18.1 万；4 周均值为 1969 年 6 月以来最低，一年前为 21.675 万。', en: '181,000 in the week; the 4-week average is the lowest since June 1969, against 216,750 a year earlier.' } },
    { id: 'hyOas', group: 'credit', name: { zh: '高收益债利差（ICE BofA）', en: 'High-yield spread (ICE BofA)' }, value: '3.52%', x: 3.52, date: '2026-12-28', stale: 21,
      src: { name: 'FRED', url: 'https://fred.stlouisfed.org/series/BAMLH0A0HYM2' }, check: 'source',
      note: { zh: '12 月 15 日到过 3.91%，是一年来最高；52 周区间 2.60%–3.91%。走阔但远没到危机水平。', en: 'It touched 3.91% on December 15, the highest in a year; 52-week range 2.60–3.91%. Wider, but far from crisis levels.' } },
    // ---- valuation ----
    { id: 'spxFwdPE', group: 'valuation', name: { zh: '标普500 远期市盈率', en: 'S&P 500 forward P/E' }, value: '16.6×', x: 16.6, date: '2026-12-11', stale: 45,
      src: { name: 'FactSet Earnings Insight (2026-12-11)', url: 'https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121126.pdf' }, check: 'cross',
      note: { zh: '5 年均值 19.7 倍、10 年均值 19.1 倍；9 月 30 日为 19.0 倍。盈利预期在涨、股价在跌，所以远期市盈率不贵，CAPE 却很高——后者用的是十年平均盈利。', en: 'Five-year average 19.7×, ten-year 19.1×; 19.0× on September 30. Earnings estimates rose while prices fell, so the forward multiple is not high while CAPE, on ten-year average earnings, is.' } },
    { id: 'ndxFwdPE', group: 'valuation', name: { zh: '纳指100 远期市盈率', en: 'Nasdaq-100 forward P/E' }, value: '≈ 18.9×', x: 18.9, date: '2026-12-29', stale: 45,
      src: { name: 'XTB (2026-12)', url: 'https://xtb.com/en/market-analysis/it-s-happened-analysts-have-just-cut-their-earnings-forecasts-for-the-nasdaq-100-for-the-first-time-in-months' }, check: 'single',
      note: { zh: '三个月前约 21.7 倍；另一来源 12 月 4 日为 17.97 倍，5 年中位约 24.3 倍。口径不同。', en: 'About 21.7× three months earlier; another source had 17.97× on December 4 and a five-year median near 24.3×. Providers differ.' } },
    { id: 'soxFwdPE', group: 'semis', name: { zh: '费半远期市盈率', en: 'PHLX Semiconductor forward P/E' }, value: '13.5×', x: 13.5, date: '2026-12-26', stale: 45,
      src: { name: 'dollarliquidity.com', url: 'https://dollarliquidity.com/en/valuation/semiconductor-forward-pe' }, check: 'cross',
      note: { zh: '近 5 年第 3 百分位，2011 年以来中位约 15.7 倍。周期顶部时盈利预期最高，低市盈率在半导体里不等于便宜。', en: 'The 3rd percentile of the last five years; median about 15.7× since 2011. Estimates are highest at a cycle’s top, so in semiconductors a low multiple does not mean cheap.' } },
    { id: 'mag7', group: 'valuation', name: { zh: '七巨头权重', en: 'Magnificent Seven weight' }, value: { zh: '标普约 1/3，纳指100 约 40%', en: '≈1/3 of the S&P 500, ≈40% of the Nasdaq-100' }, date: '2026-11-10', stale: 90,
      src: { name: { zh: '研究报告（2026-11-18）引 Motley Fool、StoneX', en: 'Research report (2026-11-18), citing Motley Fool and StoneX' }, url: null }, check: 'single' },
    // ---- sentiment ----
    { id: 'bofaBB', group: 'sentiment', name: { zh: '美银牛熊指标', en: 'BofA Bull & Bear indicator' }, value: '6.0', x: 6.0, date: '2026-12-17', stale: 21,
      src: { name: 'IBTimes / The Dark Side of the Boom (2026-12)', url: 'https://www.ibtimes.com/bofa-strategist-warns-us-stocks-more-downside-3810785' }, check: 'cross',
      note: { zh: '8 以上是卖出区，2 以下是买入区；8 月到过 9.7，12 月 10 日为 6.1，现在处在中间，没有信号。', en: 'Above 8 is the sell zone, below 2 the buy zone; 9.7 in August, 6.1 on December 10, now in the middle: no signal.' } },
    { id: 'bofaSign', group: 'sentiment', name: { zh: '美银十项熊市路标', en: 'BofA’s ten bear-market signposts' }, value: { zh: '亮 4 项', en: '4 on' }, x: 4, date: '2026-12-12', stale: 45,
      src: { name: 'TheStreet (2026-12)', url: 'https://www.thestreet.com/investing/bank-of-america-says-4-of-10-bear-market-alarms-are-lit-and-3-more-are-closing-in' }, check: 'cross',
      note: { zh: '春季最多到 7 项；1990 年以来标普见顶前平均亮 7 项。美银的判断是“典型的回调”，不是熊市的开始。', en: 'As many as seven in the spring; an average of seven were on before S&P 500 peaks since 1990. BofA’s view: a typical correction rather than the start of a bear market.' } },
    { id: 'aaiiBears', group: 'sentiment', name: { zh: 'AAII 看空比例', en: 'AAII bears' }, value: '33.2%', x: 0.332, date: '2026-12-23', stale: 14,
      src: { name: 'MacroMicro (AAII)', url: 'https://en.macromicro.me/charts/20828/us-aaii-sentimentsurvey' }, check: 'single',
      note: { zh: '看多 41.5%；一周前看空 40.2%，11 月中旬 51.4%。长期均值约 31%：恐慌已经退去。', en: 'Bulls 41.5%; bears were 40.2% a week earlier and 51.4% in mid-November. The long-run average is about 31%: the panic has passed.' } },
    { id: 'marginDebt', group: 'sentiment', name: { zh: '融资余额', en: 'Margin debt' }, value: { zh: '1.36 万亿美元，同比 +12%', en: '$1.36T, +12% y/y' }, date: '2026-11', stale: 60,
      src: { name: 'Advisor Perspectives (FINRA, 2026-12-17)', url: 'https://www.advisorperspectives.com/dshort/updates/2026/12/17/margin-debt-finra-november-2026' }, check: 'cross',
      note: { zh: '11 月减少 6.1%，连续第二个月下降，比 6 月的历史高点低约 9%：去杠杆在进行。', en: 'Down 6.1% in November, the second monthly fall in a row, about 9% below June’s record: deleveraging is under way.' } },
    // ---- semiconductors and AI capex ----
    { id: 'wstsFcst', group: 'semis', name: { zh: 'WSTS 全球芯片销售预测', en: 'WSTS worldwide chip sales forecast' }, value: { zh: '2026 年 1.80 万亿美元（+127%），2027 年 2.60 万亿（+44%）', en: '$1.80T in 2026 (+127%), $2.60T in 2027 (+44%)' }, date: '2026-12-01', stale: 180,
      src: { name: 'The Elec (2026-12)', url: 'https://www.thelec.net/news/articleView.html?idxno=16134' }, check: 'cross',
      note: { zh: '存储占了增量的大部分（2026 年预计 +345%）。也有分析师认为 2027 年会萎缩约 20%：分歧很大。', en: 'Memory supplies most of it (+345% expected in 2026). One analyst warns of a 20% shrinkage in 2027: views differ widely.' } },
    { id: 'dramContract', group: 'semis', name: { zh: '存储合约价（TrendForce，一季度预测）', en: 'Memory contract prices (TrendForce, Q1 forecast)' }, value: { zh: 'DRAM +3%–8%，NAND −3%–8%', en: 'DRAM +3–8%, NAND −3–8%' }, on: 0, date: '2026-12-29', stale: 90,
      src: { name: 'TrendForce (2026-12-29)', url: 'https://www.trendforce.com/presscenter/news/20261229-13376.html' }, check: 'cross',
      note: { zh: 'DRAM 涨幅从四季度的 10%–15% 收窄，NAND 转为下跌：存储价格转跌是行业下行（T2）的确认条件之一，现在触发了一半。', en: 'DRAM’s rise narrows from 10–15% in Q4 and NAND turns down: falling memory prices are one of the confirmations of an industry downturn (T2), now half met.' } },
    { id: 'tsmcRev', group: 'semis', name: { zh: '台积电月营收', en: 'TSMC monthly revenue' }, value: { zh: '5,619 亿新台币，同比 +63.5%', en: 'NT$561.9B, +63.5% y/y' }, x: 0.635, date: '2026-11', stale: 45,
      src: { name: 'TSMC, Form 6-K (2026-12-10)', url: 'https://www.sec.gov/Archives/edgar/data/0001046179/000104617926000870/tsm-revenue20261210.htm' }, check: 'cross',
      note: { zh: '比 10 月少 4.3%；1–11 月同比 +45.3%。', en: 'Down 4.3% from October; +45.3% for January to November.' } },
    { id: 'nvdaRev', group: 'semis', name: { zh: '英伟达季度收入', en: 'NVIDIA quarterly revenue' }, value: { zh: '1,158 亿美元，同比 +103%；下季指引 1,300 亿美元（±3%）', en: '$115.8B, +103% y/y; next quarter guided at $130B (±3%)' }, date: '2026-11-17', stale: 100,
      src: { name: 'NVIDIA (2026-11-17)', url: 'https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2027' }, check: 'cross' },
    { id: 'micron', group: 'semis', name: { zh: '美光季度收入', en: 'Micron quarterly revenue' }, value: { zh: '636 亿美元；下季指引 680 亿（±15 亿）', en: '$63.6B; next quarter guided at $68.0B (±$1.5B)' }, date: '2026-12-17', stale: 100,
      src: { name: 'Micron (2026-12-17)', url: 'https://investors.micron.com/news/press-release/2026/Micron-Technology-Inc--Reports-Record-Results-for-the-First-Quarter-of-Fiscal-2027/default.aspx' }, check: 'cross',
      note: { zh: '上年同期 136 亿美元；上半财年资本开支从 250 亿下调到约 240 亿美元。财报后股价连跌。', en: '$13.6B a year earlier; first-half capital spending trimmed to about $24B from $25B. The shares fell after the report.' } },
    { id: 'exportAct', group: 'semis', name: { zh: '美国《2026 年出口管制现代化法》', en: 'Export Controls Modernization Act of 2026 (US)' }, value: { zh: '2027-01-01 生效', en: 'In force from 2027-01-01' }, date: '2026-12-27', stale: 120,
      src: { name: 'CNBC (2026-12-27)', url: 'https://www.cnbc.com/2026/12/27/trump-chip-export-control-bill.html' }, check: 'cross',
      note: { zh: '总统未签署而自动成为法律：最先进的 AI 芯片不得出口中国，制造设备限制收紧并写进法律。中国商务部称将采取反制。', en: 'Became law without the president’s signature: the most advanced AI chips may not go to China, and limits on chipmaking equipment are tightened and put into statute. China’s commerce ministry has promised countermeasures.' } },
    { id: 'capexDebt', group: 'semis', name: { zh: '云厂商资本开支', en: 'Hyperscaler capital spending' }, value: { zh: '四家都说 2027 年继续增加，尚无具体数字', en: 'All four say 2027 will be higher; no figures yet' }, on: 0, date: '2026-12-02', stale: 75,
      src: { name: 'Motley Fool (2026-12-02)', url: 'https://www.fool.com/investing/2026/12/02/this-chart-highlights-the-biggest-debate-about-hyperscalers-right-now/' }, check: 'cross',
      note: { zh: '正式预算预计在 1 月底至 2 月初的财报里公布。谷歌、亚马逊、Meta 的自由现金流已转负，靠发债和增发融资；下调指引是 T2 的确认条件之一。', en: 'Budgets are due with the late-January and early-February reports. Free cash flow has turned negative at Alphabet, Amazon and Meta, which are raising debt and equity; a cut would be one of T2’s confirmations.' } },
  ],
};
