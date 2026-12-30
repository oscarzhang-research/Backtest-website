/* ============================================================
   app.js — shell: state, language, theme, routing, views
   ============================================================ */
(function (root) {
  'use strict';
  const { U, I18N, Core } = root;
  const t = (k, v) => I18N.t(k, v);

  const App = {
    views: {},
    current: null,
    rendered: {},
    state: {
      lang: U.store.get('lang', 'en') === 'zh' ? 'zh' : 'en', // English unless the visitor picked Chinese
      theme: U.store.get('theme', 'system'),
      colors: U.store.get('colors', 'us') === 'cn' ? 'cn' : 'us', // gains green (US) unless the visitor picked red (China); independent of language
    },
  };
  root.App = App;

  App.register = function (id, mod) { App.views[id] = mod; };

  App.applyLang = function () {
    I18N.setLang(App.state.lang);
    const zh = App.state.lang === 'zh';
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    document.title = t('pageTitle');
    U.$$('[data-i18n]').forEach(el => { el.textContent = t(el.getAttribute('data-i18n')); });
    const bl = U.$('#btnLang');
    U.$('#btnLangTxt').textContent = t('tool.lang');
    bl.lang = zh ? 'en' : 'zh-CN'; // the button names the other language, in that language
    bl.title = t('tool.langTitle'); bl.setAttribute('aria-label', t('tool.langTitle'));
    U.$('#btnColor').title = t('tool.colorTitle'); U.$('#btnColor').setAttribute('aria-label', t('tool.colorTitle'));
    App.applyColors();
    App.applyTheme();
    App.renderFooter();
  };
  App.applyColors = function () {
    const cn = App.state.colors === 'cn';
    document.documentElement.classList.toggle('cn-colors', cn);
    U.$('#btnColorTxt').textContent = cn ? t('tool.colorCN') : t('tool.colorUS');
  };
  App.applyTheme = function () {
    const th = App.state.theme;
    if (th === 'light' || th === 'dark') document.documentElement.setAttribute('data-theme', th);
    else document.documentElement.removeAttribute('data-theme');
    U.$('#btnThemeTxt').textContent = t('theme.' + th);
  };
  // the clock the freshness check uses (tests set window.__NOW__)
  App.now = () => (root.__NOW__ ? new Date(root.__NOW__) : new Date());
  App.renderFooter = function () {
    const f = U.$('#footer'); U.clear(f);
    f.appendChild(U.h('div', null, t('footer1')));
    f.appendChild(U.h('div', null, t('footer2', { d: Core.asOf })));
    // the newest session is provisional (intraday, or closed but not yet final): say so above every tab
    const bar = U.$('#liveBar'), L = U.live();
    if (bar) { U.clear(bar); bar.hidden = !L; if (L) bar.append(U.h('span', { class: 'dot' }), U.h('span', null, t(L.closed ? 'live.closed' : 'live.open', { d: L.day, t: L.et }))); }
    // a preview of the next version (published at /beta/ from the branch under review): say so above every tab
    const bb = U.$('#betaBar');
    if (bb) { const beta = /\/beta\//.test(root.location ? root.location.pathname : ''); bb.hidden = !beta; U.clear(bb); if (beta) bb.append(U.h('span', { html: t('beta.msg') })); }
    // sessions that should be in the data by now and are not: the daily update has stopped
    const sb = U.$('#staleBar'); let F = null; try { F = Core.freshness(App.now()); } catch (e) { F = null; }
    if (sb) { U.clear(sb); sb.hidden = !(F && F.behind > 0); if (!sb.hidden) sb.append(U.h('span', { html: t('stale.msg', { d: '<b>' + F.last + '</b>', n: '<b>' + F.behind + '</b>', f: F.due[0] }) }), U.h('button', { class: 'linkbtn', type: 'button', onclick: () => App.goHealth() }, t('stale.link'))); }
  };

  // The address names the tab, and the page inside Bull/Bear: #compare, #regime/edge. Moving on adds a step that the
  // browser's Back undoes; the step being left keeps how far down the reader was (y, read before the view changed).
  App.address = () => { const V = App.views[App.current]; return '#' + App.current + (V && V.sub ? '/' + V.sub() : ''); };
  App.mark = function (y) {
    const to = App.address(); if ((location.hash || '#overview') === to) return;
    try { history.replaceState({ y: Math.round(y) }, ''); history.pushState(null, '', to); } catch (e) { /* sandbox */ }
  };
  const jump = (y) => root.scrollTo({ top: y, behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
  // Back, Forward, or an address typed by hand
  function follow(e) {
    const [id, sub] = (location.hash || '#overview').slice(1).split('/'), V = App.views[id]; if (!V) return;
    const page = V.setSub ? V.setSub(sub) : false; if (id === App.current && !page) return; // page: another page of that tab
    if (id === App.current) App.renderView(id); else { if (page) App.rendered[id] = false; App.show(id, { noHash: true, noScroll: true }); }
    const y = (e.state && e.state.y) || 0; jump(y); requestAnimationFrame(() => jump(y));
  }
  App.show = function (id, opts) {
    const y = root.scrollY; if (!App.views[id]) id = 'overview';
    App.current = id;
    U.$$('.tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.view === id)));
    U.$$('.view').forEach(v => { v.hidden = v.id !== 'view-' + id; });
    const el = U.$('#view-' + id);
    if (!App.rendered[id]) { App.renderView(id); }
    else if (App.views[id].onShow) App.views[id].onShow(el);
    setTimeout(U.resizeAll, 30);
    if (!(opts && opts.noScroll)) jump(0);
    if (!(opts && opts.noHash)) App.mark(y);
    const tab = U.$('.tab[data-view="' + id + '"]'); if (tab && tab.scrollIntoView) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  App.renderView = function (id) {
    const el = U.$('#view-' + id);
    U.disposeIn(el);
    U.clear(el);
    try { App.views[id].render(el); App.rendered[id] = true; }
    catch (e) { console.error(e); el.appendChild(U.h('div', { class: 'empty' }, 'Error: ' + e.message)); }
  };
  // Re-render all rendered views (language/theme/color change)
  App.rerenderAll = function () {
    const cur = App.current;
    for (const id in App.rendered) { if (id !== cur) App.rendered[id] = false; }
    if (cur) App.renderView(cur);
  };
  App.goHealth = function () {
    App.show('method', { noScroll: true });
    setTimeout(() => { const el = document.getElementById('m-health'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
  };
  // Open a study on the research tab. The studies above it are still filling in and push it down, so the page follows it
  // until it stays put (or the reader scrolls).
  App.goStudy = function (sid) {
    App.show('research', { noScroll: true }); let n = 0, calm = 0, stop = false; const evs = ['wheel', 'touchstart', 'keydown', 'pointerdown'], quit = () => { stop = true; for (const e of evs) root.removeEventListener(e, quit); };
    const step = () => {
      const el = document.getElementById(sid); if (!el || stop || n > 60 || App.current !== 'research') return quit();
      const gap = el.getBoundingClientRect().top - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0), end = root.innerHeight + root.scrollY >= document.documentElement.scrollHeight - 2;
      if (Math.abs(gap) > 6 && !(end && gap > 0)) { el.scrollIntoView({ behavior: n ? 'auto' : 'smooth', block: 'start' }); calm = 0; } else if (++calm > 6) return quit();
      requestAnimationFrame(() => setTimeout(step, n++ ? 160 : 800)); // a frame in between: the studies fill in on frames, which a busy phone delays
    };
    setTimeout(() => { for (const e of evs) root.addEventListener(e, quit, { passive: true }); step(); }, 80);
  };

  App.init = function () {
    Core.init(root.__DATA__);
    // the bull/bear dashboard's data (data/regime-data.js, data/manual.js): optional, the site works without them
    if (root.Regime) { try { root.Regime.init(root.__REGIME__, root.__MANUAL__, root.__DATA__); } catch (e) { console.error(e); } }
    App.applyLang();
    U.$('#btnLang').addEventListener('click', () => {
      App.state.lang = App.state.lang === 'zh' ? 'en' : 'zh'; U.store.set('lang', App.state.lang);
      App.applyLang(); App.rerenderAll();
    });
    U.$('#btnColor').addEventListener('click', () => {
      App.state.colors = App.state.colors === 'us' ? 'cn' : 'us'; U.store.set('colors', App.state.colors);
      App.applyColors(); App.rerenderAll();
    });
    U.$('#btnTheme').addEventListener('click', () => {
      const order = ['system', 'light', 'dark']; const k = order.indexOf(App.state.theme);
      App.state.theme = order[(k + 1) % 3]; U.store.set('theme', App.state.theme);
      App.applyTheme(); App.rerenderAll();
    });
    if (root.matchMedia) {
      const mq = root.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => { if (App.state.theme === 'system') App.rerenderAll(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
    }
    U.$$('.tab').forEach(b => b.addEventListener('click', () => App.show(b.dataset.view)));
    U.$('#brandLink').addEventListener('click', (e) => { e.preventDefault(); App.show('overview'); });
    root.addEventListener('popstate', follow); root.addEventListener('hashchange', follow);
    let still = 0; // where the reader stopped, for a later Back or Forward to this step
    root.addEventListener('scroll', () => { clearTimeout(still); still = setTimeout(() => { try { history.replaceState({ y: Math.round(root.scrollY) }, ''); } catch (e) { /* sandbox */ } }, 250); }, { passive: true });
    const [h, sub] = (location.hash || '').slice(1).split('/'), V = App.views[h];
    if (V && V.setSub) V.setSub(sub);
    App.show(V ? h : 'overview', { noHash: true, noScroll: true });
    if (V && location.hash !== App.address()) { try { history.replaceState(null, '', App.address()); } catch (e) { /* sandbox */ } } // #regime: the page last read
  };

  function boot() {
    if (root.echarts || root.__echartsDead) return App.init();
    let done = false;
    const go = () => { if (!done) { done = true; App.init(); } };
    root.addEventListener('echarts-ready', go);
    setTimeout(go, 6000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
