// The site's market data as they were k sessions ago: every daily series cut by k sessions, the monthly S&P 500
// dividends through the new last month, and the monthly 10-year yield through the last complete month.
// Used by scripts/rewind-tests.js and by the tests that hold findings against one day's data (tests/helpers/site.js).
'use strict';
const codec = require('./codec.js');
const mk = (iso) => +iso.slice(0, 4) * 12 + +iso.slice(5, 7) - 1;

function rewind(data, k) {
  if (!(k > 0)) return data;
  const days = codec.decodeCalendar(data), d = JSON.parse(JSON.stringify(data)), last = codec.isoOf(days[days.length - 1 - k]);
  d.cal = d.cal.slice(0, -k); d.asOf = last; d.spx.pxd = d.spx.pxd.slice(0, -k); d.rf = d.rf.slice(0, -k); d.vix.v = d.vix.v.slice(0, -k);
  for (const key in d.etf) d.etf[key].r = d.etf[key].r.slice(0, -k);
  for (const key in d.open || {}) d.open[key].r = d.open[key].r.slice(0, -k);
  for (const key in d.meta) d.meta[key] = Object.assign({}, d.meta[key], { last, n: d.meta[key].n - k });
  d.fx.cny.dv = d.fx.cny.dv.slice(0, -k); if (d.fx.cny.last > last) d.fx.cny.last = last;
  if (d.rfThrough && d.rfThrough > last) d.rfThrough = last;
  d.spx.D = d.spx.D.slice(0, mk(last) - mk(d.spx.m0) + 1);
  if (d.lr && d.lr.y10 && d.lr.y10.m0) d.lr.y10.v = d.lr.y10.v.slice(0, Math.max(0, mk(last) - mk(d.lr.y10.m0)));
  if (d.lastPx && d.lastPx.date > last) delete d.lastPx;
  if (d.live && d.live.day > last) delete d.live;
  return d;
}
// the data through a day: unchanged when they end by then
function through(data, iso) {
  const days = codec.decodeCalendar(data), end = codec.dayNum(iso); let k = 0; while (k < days.length - 2 && days[days.length - 1 - k] > end) k++;
  return rewind(data, k);
}
module.exports = { rewind, through };
