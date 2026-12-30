# The Long Run

**A century of market data and backtests, computed live in your browser.**

The Long Run is a static research site about long-term investing in US equities, the Nasdaq-100 and semiconductors. It starts from one dollar put into the S&P 500 at the end of 1927 and follows it through every crash since, then lets you compare instruments, backtest more than 30 investment rules, study the 3× ETFs SOXL and TQQQ in depth and plan towards a savings goal. Every number on the site is recomputed in the browser from daily data (1927-12-30 to the latest close, plus the current session while the market is open); nothing is pre-rendered.

The site opens in English; the **中文** button in the header switches it to Chinese (and back), and a separate button switches the up/down colors between green-up (US) and red-up (China). Both choices are remembered in the browser.

![Overview](docs/screenshots/overview.jpg)

## What's inside

| Tab | What it does |
| --- | --- |
| **Overview** | $1 in the S&P 500 since 1927 (total return, nominal or real); where the S&P 500, the Nasdaq-100 and the semiconductor index stand in the bull/bear cycle today; a market snapshot computed from the latest data (with hand-kept forward P/Es and the Fed funds rate) and a 2025–26 timeline; cards for each instrument; six data-driven findings. |
| **Bull/Bear** (experimental) | Eight pages, in reading order, each with its own address (`#regime/now`, `history`, `edge`, `signals`, `links`, `semi`, `lev`, `method`). **Overview**: today in brief (phase, how past moments like today went on, the evidence for and against the low being in), where each index stands, what would change the read, the leverage dial. **Position and history**: how far past falls of the same depth went, this fall's path against theirs, bull markets' age and size, bear-market templates. **The boundary**: six ways of telling a bull from a bear market, what they say today and the close at which each would change its mind, how large a rebound has to be before the low holds, the signals that mark a turn with their record and their cost, how often a fall of each depth became a bear market. **Indicators and valuation**: alerts, the usual signs of a top and of panic tested against the record, a scorecard, CAPE and the next ten years, every indicator in full, the watchlist. **How they relate**: which of 29 variables told anything at each of four moments, trend together with a second condition, three lights (yield curve, bank lending, consumer sentiment) and what followed with none to all of them on, whether more variables forecast better out of sample, what leads and what lags, readings around past peaks and lows, which indicators say the same thing, the three indices' turns against each other, which phase today resembles. **Semiconductor cycle**: worldwide sales and the index, crashes after a run-up. **Leverage and holdings**: the dial's rules and backtests, a 3× stress test, keep or switch. **Methods and data**: tests, limits, the research behind the design, readings that stand in for a late source. Tests are corrected for the number of variables tried and keep the dependence over time; what does not pass is shown as such. |
| **Compare** | Any mix of S&P 500, Nasdaq-100 (QQQ), SMH, SOXX, VGT, SPY, SOXL, TLT/IEF/GLD and ten chip stocks over any window: growth, drawdowns, rolling returns and volatility, relative strength, 24 risk/return statistics, calendar and monthly heatmaps, correlation matrix, drawdown episodes. |
| **Backtest Lab** | One funding plan, up to eight strategies side by side: lump sum, DCA at any cadence, staged entry, buy-the-dip and dip ladders, smart DCA, value averaging, moving-average and golden-cross timing, trailing stops, volatility targeting, RSI mean reversion, Donchian breakouts, seasonality, grids, take-profit, absolute momentum, custom rule sets, combos of rules, leverage, and multi-asset rotation / risk parity / minimum variance / max-Sharpe portfolios. Includes an in-sample/out-of-sample check with the probability of backtest overfitting, a dip analysis, rolling-start robustness tests and a Monte Carlo of future paths. |
| **Goal Planner** | The chance of reaching a savings target by holding SPY or QQQ; the monthly saving needed for 50/75/90% confidence; safe withdrawal rates afterwards. USD or CNY, nominal or real. |
| **SOXL Deep Dive** | What "3×" really delivers: a calibrated simulation back to 2001, year-by-year decay, holding-period odds, the growth-optimal leverage, drawdowns, what came after a fall from the high under any combination of conditions (the fall, the rebound from the low, VIX or volatility, the trend, the broad market; measured on SOXL or SOXX) with mean, median and any percentiles over horizons you choose (from one trading day to 30 years), the worst fall while holding, SOXX on the same days and a side-by-side comparison of combinations, and eight ways to hold it. |
| **TQQQ Deep Dive** | The same eight studies for the 3× Nasdaq-100 fund, with a simulation on QQQ back to 1999 (through the dot-com bust). In both deep dives the whole history, the holding-period odds, the leverage study and the eight approaches each take their own start and end dates. |
| **SOXL vs TQQQ** | The two 3× funds side by side, each section with its own dates: today's signal for every rule on the page; growth, drawdowns, risk and year-by-year winners; holding periods and entry dates; mixes with rebalancing, rolling correlation and relative strength; returns after big falls under the same combined conditions (fall, rebound, fear, trend, market), each fund on its own days or both on one fund's days, with a comparison of combinations and an out-of-sample check; a plan — a first amount plus regular purchases, optionally boosted when C4's conditions hold — under one of six ways of holding, as one backtest from your start to your end (with the time below the money put in), as the spread of results from every start date (any start can be loaded into the backtest), and with all six ways side by side; and when to sell: ten selling rules plus the hindsight best for the same purchases over the same period, ranked by the geometric mean with a cluster-bootstrap 90% interval for each difference from holding, the money after a sale in T-bills or the 1× index, the rules decade by decade (2000–09 including the simulated years, since 2010, and three bear markets) with a chart of what each costs in good years against what it saves in bad ones, every take-profit, stop-loss and trailing-stop level and a take-profit × stop-loss heat map. Every rule is explained on hover and in full. |
| **Chip Stocks** | Micron, Western Digital, Seagate, Nvidia, AMD, Broadcom, Intel, Applied Materials, Lam Research and KLA: memory-cycle depth and recovery times, forward returns after big falls, correlations, where each stands today. |
| **Research** | Seventeen studies in five groups: holding and entering (holding periods, decades, missing the best days, the value of market timing, lump sum vs staging, seasonality), falls and fear (crisis recoveries, buying after drawdowns, VIX), inflation and valuation (dividends and inflation, inflation regimes since 1973, CAPE), technology, chips and leverage (the Nasdaq-100 since 1985, concentration, the semiconductor cycle, leverage decay), and the literature. |
| **Fund Profiles** | Index methodology, fees, assets, holdings and structure of each fund, with this site's returns checked against the issuers' official figures. |
| **Methodology** | Data health (how current each series is, the latest update runs and their warnings), data sources, how each series is built, validation results, metric definitions, backtest assumptions and limitations. |

<p>
<img src="docs/screenshots/backtest-lab.jpg" width="49%" alt="Backtest Lab">
<img src="docs/screenshots/levcmp.jpg" width="49%" alt="SOXL vs TQQQ">
</p>

## How the numbers are built

- **Total return everywhere.** ETF series compound raw closes and per-share dividends; the S&P 500 is rebuilt from the daily price index plus Shiller dividends (SPY-implied yield after mid-2023). Against S&P Dow Jones Indices' official annual total returns (1988–2025) the mean gap is 0.08 percentage points a year.
- **No look-ahead.** Price signals use the previous close and trade at today's close by default; cash earns the T-bill rate; costs are charged per trade. A test rewrites every price after a cut-off date and checks that 26 strategies produce identical results up to that date (strategies that use hindsight on purpose are labelled as such and are excluded from rankings).
- **Validated against published studies.** The test suite reproduces J.P. Morgan's "missing the best days" (11.0% → 6.6%, 2006–2025), Vanguard's lump-sum win rate (two-thirds), Schwab's market-timing study (2005–2024, within 6%) and the issuers' 1/3/5/10-year returns for SMH and SOXX (within 0.1 pp).
- **Honest about overfitting.** The Lab's in-sample/out-of-sample check reports the probability of backtest overfitting, and the leveraged-ETF studies report the number of separate falls behind every conditional result, not just the number of days.

Full details are on the Methodology tab.

## Data

| Series | Coverage | Source |
| --- | --- | --- |
| S&P 500 price index (daily) | 1927-12-30 → present | Yahoo Finance ^GSPC via public GitHub datasets |
| S&P 500 dividends (monthly) | 1928 → 2023-06, then SPY-implied | Robert Shiller via datahub.io |
| SPY, QQQ, SOXX, TLT, IEF, GLD | from 1995 / 1999 / 2001 / 2002 / 2004 | Yahoo closes + dividends + splits (Johnbrick123/sp500-data) |
| SMH, VGT | from 2006-09-29 | yfinance adjusted closes (public cache) |
| SOXL, TQQQ | from 2010 (simulated from 2001 / 1999) | Yahoo full-precision closes + distributions; before launch SOXL\* = 3× the PHLX Semiconductor index, TQQQ\* = 3× QQQ, calibrated on the real funds ([`scripts/rebuild-leveraged.js`](scripts/rebuild-leveraged.js)) |
| Opening prices of SOXL, TQQQ, SOXX, QQQ | from 2010 | Yahoo split-adjusted opens, kept as each session's move from the previous close to its open (S6's check of judging and buying at the next open) |
| Ten chip stocks | mostly from 1995 | Yahoo closes + dividends + splits |
| T-bills · CPI-U · VIX | 1928+ · 1913+ · 1990+ | Ken French, FRED DTB3, then the U.S. Treasury · BLS · CBOE, then Yahoo |
| 10-year yield · gold · USD/CNY (long-run and currency views) | 1953+ · 1960+ · 1981+ | FRED GS10, then the U.S. Treasury · World Bank · FRED H.10, then Yahoo |

All data is embedded in [`data/market-data.js`](data/market-data.js) in a compact delta encoding and decoded by [`assets/js/core.js`](assets/js/core.js).

The Bull/Bear tab adds its own series in [`data/regime-data.js`](data/regime-data.js), built by [`scripts/update-regime.js`](scripts/update-regime.js) (no API keys):

| Series | Coverage | Source |
| --- | --- | --- |
| Nasdaq-100 and PHLX Semiconductor price indices | 1985-10 / 1994-05 → present | Yahoo Finance ^NDX, ^SOX (they extend TQQQ\* and SOXL\* before QQQ and SOXX) |
| VIX3M · HYG · RSP · QQEW · XSD (total return) | 2007 · 2007 · 2003 · 2006 · 2006 → present | Yahoo Finance |
| Treasury yields: 3-month, 1-, 2-year; 10-year real | 1990+ (real 2003+), monthly averages | U.S. Treasury |
| Unemployment rate · initial jobless claims (not seasonally adjusted) | 1948+ · 1967+ | BLS · Department of Labor via FRED (ICNSA; the states' file, ETA 539, if FRED does not answer) |
| Bank lending standards (Senior Loan Officer Survey) · corporate profits after tax | 1990+ · 1947+, quarterly | Federal Reserve Board · BEA, via FRED (DRTSCILM, CP) |
| Building permits · consumer sentiment | 1960+ · 1952+, monthly | Census Bureau · Surveys of Consumers, University of Michigan, via FRED (PERMIT, UMCSENT) |
| The Fed's target range (latest day) | — | Federal Reserve via FRED (DFEDTARL, DFEDTARU) |
| GZ credit spread, excess bond premium and its recession probability | 1973+ | Federal Reserve Board |
| NFCI / ANFCI | 1971+ | Federal Reserve Bank of Chicago via FRED (the bank's own file stopped at 2026-04-24 and is only the fallback) |
| Worldwide semiconductor sales (single months and three-month averages) | 1986+ | WSTS Historical Billings Report |
| Shiller CAPE after the site's own series ends | 2023-10+ | multpl.com |

FRED answers `curl` under its own name but turns away programs that pose as a browser, so the updater asks it through `curl`; when it does not answer, the stored series stay and the tab says so.

Monthly and weekly series are used only from the day they were published (each has a publication lag), so the tab's statistics do not look ahead; revised series (unemployment, credit spreads, NFCI) are today's vintages. Figures that cannot be downloaded (forward P/Es, sentiment surveys, memory prices, company figures, the Fed funds target) are kept by hand in [`data/manual.js`](data/manual.js), each with its date, source and whether it has been checked.

## Daily data updates

After every US market close (23:17 UTC: 19:17 in New York in summer, 18:17 in winter) and again before the next open (11:17 UTC, to catch up anything the evening run missed), the [Update market data](.github/workflows/update-data.yml) workflow:

1. downloads the new sessions from Yahoo Finance (the S&P 500, VIX, USD/CNY and every ETF and stock: closes, dividends, splits, and the opens of SOXL, TQQQ, SOXX and QQQ), the U.S. Treasury (T-bill rate, 10-year yield) and the BLS (CPI). FRED refuses connections from GitHub's servers;
2. recomputes the last 20 stored sessions of every series from the new download and stops if they disagree;
3. appends the new sessions to `data/market-data.js` and rebuilds values that were provisional (the latest T-bill rate and exchange rate, the S&P 500 dividend of the current month);
4. updates the Bull/Bear tab's series (`node scripts/update-regime.js`; best effort, so a source that is down never holds up the market data: it keeps its stored series and the tab lists it) and, on `main`, compares the tab's state with the previous update's ([`scripts/regime-alert.js`](scripts/regime-alert.js), `data/regime-state.json`);
5. runs the unit tests and the browser smoke test on the result, commits it to `main` and redeploys the site. If the Bull/Bear state changed — the number of structural-bear alerts, a template moving into or out of T1–T3, or a leverage gear for TQQQ or SOXL — it opens an issue labelled `regime-alert` (mentioning the owner, so GitHub sends an e-mail) and closes the previous one.

A session counts once it is 18:00 in New York, two hours after the close. If any step fails, nothing is committed and the site keeps the previous data. A failed scheduled or manual run opens an issue labelled `data-update-failure` (mentioning the repository owner, so GitHub sends an e-mail) or adds the failure to the one already open, quoting the failing step's log; the next successful run closes it. Independently, every page shows a red banner once a session is missing from the data at 20:00 New York time the next day, and the Methodology tab's *Data health* card lists each series' last date, the last eight update runs and the warnings of the latest data commits (read from GitHub's public API in the visitor's browser). To run it by hand: **Actions → Update market data → Run workflow** (tick *check only* to download and verify without committing). Locally: `node scripts/update-data.js --check`.

Because the tests decide whether new data are committed, none of them may depend on where the newest session falls in the calendar: the freshness rules are tested for every possible newest session from 2025 through 2028 (an assumption of five sessions a week stopped the update in Thanksgiving week 2026), and a weekday without data after the last review of the calendar is reported rather than failed, since a closure outside the rules cannot be known in advance (add it to `Core.CLOSURES`). CI also runs the unit tests with the data ending on each of the last 20 sessions (`npm run test:rewind`), so a test that depends on where the newest session falls fails there first: one that altered a close a fixed number of sessions back stopped the update on 2026-12-03 when that day was a stored flat day. A Treasury year file that cannot be read (the new year's, before its first observation) is skipped with a warning rather than losing the other year. After each update the branch previewed at `/beta/` gets the same market data (and, when it has the bull/bear updater, its own series rebuilt), and every Pages deployment gives the preview the site's latest prices. Findings ("nine bear markets since 1985", "deep falls were more common after an inverted curve") are held against the data of 2026-12-28, and the newest data are only checked for structure (`tests/today.test.js`): otherwise a new bear market would stop the updates on the day it begins. `scripts/forward-tests.js` proves it on every push by running the tests on seven made-up futures.

### Intraday prices

While the market is open, the [Pages deployment](.github/workflows/pages.yml) runs every 30 minutes (13:07–21:37 UTC on weekdays) and adds the session that is still trading to the deployed copy of the data with `node scripts/update-data.js --live --out _site/data/market-data.js`. That session is provisional: its prices are Yahoo's latest quotes, the T-bill rate and exchange rate are carried forward, and a banner on every tab gives the time of the prices ("Intraday data: prices for … are as of 13:45 New York time"). After the close it is labelled a preliminary close until the evening update commits the official data and redeploys. Provisional prices are never committed: `--live` refuses to write into `data/market-data.js`, and the updater refuses to build on a file that contains them. A scheduled run that finds nothing newer than the committed data (before the open, on holidays, or when Yahoo cannot be reached) leaves the deployed site as it is.

Not updated automatically: hand-written facts (fund profiles, the parts of the market snapshot kept by hand, the timeline, the Bull/Bear watchlist in `data/manual.js`) and the World Bank gold history. Where a source is late, the Bull/Bear tab says what stands in for it: CAPE is carried forward from prices, the CPI and the earnings trend, and if the NFCI or jobless claims stop, a reading in `data/manual.js` counts for three weeks. Each carries its date, and the Bull/Bear tab greys out a figure once it is older than its stated shelf life.

## Running it

The site has no build step and no runtime dependencies (ECharts is bundled in `assets/vendor`).

```sh
# open index.html directly, or serve the folder:
npm run serve            # http://127.0.0.1:8080/

npm test                 # unit tests: data, calendar, metrics, engine, no-look-ahead, replications, data updaters, Bull/Bear
npx playwright install chromium && npm run test:e2e   # renders every tab in a headless browser (one part: -- en, zh, regime or other)
npm run test:rewind     # the unit tests with the data ending on each of the last 20 sessions
npm run test:forward    # the unit tests on made-up markets still to come: a crash, a day like 1987, a slide, a boom, silent sources, a year and a half on
```

## Publishing on GitHub Pages

1. In the repository go to **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Merge into `main`. The [Pages workflow](.github/workflows/pages.yml) runs the unit tests and, if they pass, publishes `index.html`, `assets/` and `data/` to `https://oscarzhang-research.github.io/Backtest-website/`.
3. The same workflow also publishes the branch under review (`BETA_REF` in the workflow) as a preview at `/beta/`, on a best-effort basis; a bar at the top of the preview says so. The preview shares the browser storage of the live site.

Every push and pull request also runs the [CI workflow](.github/workflows/ci.yml) (unit tests plus the browser smoke test).

## Project layout

```
index.html               page shell: header, tabs, view containers
assets/css/site.css      design tokens (light/dark), layout, components
assets/js/i18n.js        UI strings in English and Chinese, and the t()/L() helpers
assets/js/core.js        data decoding, calendar, total-return series, metrics
assets/js/engine.js      backtest engine: funding plans, 30+ rules, multi-asset runner, XIRR, Monte Carlo
assets/js/calc.js        research statistics (holding periods, best days, PBO, selling rules, ...)
assets/js/lr.js          monthly 1971–today data and inflation regimes (Research R11)
assets/js/regime.js      Bull/Bear: indicators, alerts, templates, bear markets, conditional statistics, the leverage dial
assets/js/relate.js      Bull/Bear: which variables told anything at the market's turns, alone and together, and the tests of luck
assets/js/facts.js       sourced fund facts, market snapshot, timeline, literature
assets/js/ui.js, app.js  DOM and chart helpers, routing, theme
assets/js/views/*.js     one module per tab
data/market-data.js      embedded market data
data/regime-data.js      Bull/Bear series (scripts/update-regime.js; scripts/regime/: sources, builder, a minimal .xlsx reader)
data/manual.js           hand-kept figures for the Bull/Bear watchlist and the market snapshot
scripts/update-data.js   daily data update and intraday prices (scripts/data/: download, verify, append)
scripts/regime-alert.js  the Bull/Bear state after an update, compared with data/regime-state.json
tests/                   node:test suites and the Playwright smoke test
```

## Roadmap

What was added most recently and what could come next (a live track record, costs and taxes, inflation-resistant assets, withdrawal rules): see [docs/ROADMAP.md](docs/ROADMAP.md).

## Disclaimer

For research and education only; this is not investment advice. Backtests describe the past under simplifying assumptions (no taxes, idealised execution) and do not predict future returns. Real-world ETF returns also depend on taxes, spreads and tracking error.

Charts by [Apache ECharts](https://echarts.apache.org/) (Apache License 2.0).
