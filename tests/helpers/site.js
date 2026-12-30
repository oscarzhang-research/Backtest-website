// Loads the site's market data and calculation modules into Node.
// core/engine/calc/lr export themselves via module.exports when run outside a browser.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const Core = require(path.join(ROOT, 'assets/js/core.js'));
const Engine = require(path.join(ROOT, 'assets/js/engine.js'));
const Calc = require(path.join(ROOT, 'assets/js/calc.js'));
const LR = require(path.join(ROOT, 'assets/js/lr.js'));

function readData() {
  const txt = fs.readFileSync(path.join(ROOT, 'data/market-data.js'), 'utf8').trim();
  const prefix = 'window.__DATA__=';
  if (!txt.startsWith(prefix)) throw new Error('data/market-data.js: unexpected format');
  return JSON.parse(txt.slice(prefix.length).replace(/;\s*$/, ''));
}

// A test file whose assertions are findings ("deep falls were more common after an inverted curve") sets DATA_THROUGH
// before it loads this file: they are held against the data through that day, so no market still to come can fail them
// and stop the daily update, which commits new data only when the tests pass. The newest data get tests/today.test.js.
const DATA = process.env.DATA_THROUGH ? require(path.join(ROOT, 'scripts/data/rewind.js')).through(readData(), process.env.DATA_THROUGH) : readData();
if (!Core.ready) Core.init(DATA);

const idx = (iso) => Core.idxOnOrBefore(Core.parseISO(iso));
const idxAfter = (iso) => Core.idxOnOrAfter(Core.parseISO(iso));

module.exports = { ROOT, Core, Engine, Calc, LR, DATA, idx, idxAfter };
