/* CAM SPORTS — phone section tabs and addresses.
   Inside NFL: Hoy · Quiniela · Takes · Noticias (4 nov 2026: La semana, now «Quiniela», holds the
   quiniela, the duel of the week and the scores; Power Rankings lives in Noticias;
   ?v=quiniela still works and opens it).
   Inside Fútbol: Hoy · Quiniela · Takes · Noticias, with the same saved quiniela
   and its competition selector. Both scoreboards close La semana.
   Inside Picks: Picks · Chefs · Historial (9 nov 2026, pedido del dueño).
   A sticky bar at the top of the section shows one part at a time (the hiding
   rules live in cam-mobile-bottom-nav.css). Nothing is moved or re-rendered:
   the same live modules stay where their own scripts put them.
   Every section and tab has its own address (?s=nfl&v=quiniela), so the phone's
   Back button works and a link can open a section directly.
   Desktop sports use one continuous page; Picks keeps its section tabs.
   Existing sport-tab addresses remain anchors into the complete desktop page. */
(() => {
  'use strict';

  const main = document.getElementById('mainContent');
  if (!main || typeof window.filterByCategory !== 'function' || !window.matchMedia) return;

  const mobile = window.matchMedia('(max-width: 760px), (orientation: landscape) and (max-height: 500px) and (hover: none) and (pointer: coarse)');
  // 22 dic 2026 (pedido de Eduard): NFL y Fútbol abren en Hoy, con el mismo orden en las dos:
  // ¿Quién gana? → el Take → Power Rankings → Noticias (assets/cam-sport-hoy.js). Lo demás sigue en su pestaña.
  const NFL_TABS = [['hoy', 'Hoy'], ['semana', 'Quiniela'], ['takes', 'Takes'], ['noticias', 'Noticias']];
  // Old addresses keep working: ?v=clasificacion now opens Takes.
  const OLD_TABS = { clasificacion: 'takes' };
  const SECTIONS = {
    // ?s=nfl&v=quiniela (atajos de Inicio, perfil, enlaces viejos) abre La semana.
    NFL: { key: 'nfl', group: 'sport', owners: 'nfl', label: 'NFL', tabs: NFL_TABS, aliases: { quiniela: 'semana' } },
    'Fútbol': { key: 'futbol', group: 'sport', owners: 'football', label: 'Fútbol', tabs: NFL_TABS, aliases: { quiniela: 'semana' } },
    Picks: { key: 'picks', group: 'picks', label: 'Picks', tabs: [['picks', 'Picks'], ['chefs', 'Chefs'], ['historial', 'Historial']] }
  };
  // Address of each top-level page (Inicio has none).
  const SLUGS = { NFL: 'nfl', 'Fútbol': 'futbol', Picks: 'picks', Takes: 'takes', Opiniones: 'opiniones' };
  const FROM_SLUG = Object.fromEntries(Object.entries(SLUGS).map(([category, slug]) => [slug, category]));
  // 18 dic 2026: Actualidad sale de la navegación y Takes ocupa su lugar; ?s=opiniones abre Takes.
  // (Un enlace a una opinión, ?opinion=…, sigue abriendo su lectura.)
  FROM_SLUG.opiniones = 'Takes';
  // Which tab owns each part (kept in step with the CSS hiding rules).
  const OWNERS = {
    sport: {
      noticias: '#nflRankings, #championsRankings, #heroSection, #aeNewsHeadingRow, #aeSportLatestNews, #articlesGrid, #aeSportAllNewsFooter, #camSportNewsCommunity, #aeMoreNews, #aeNflLatestComments, #mainContent > .editorial-layout, #aeFootballMobileStage > .editorial-trending',
      quiniela: '#camNflQuiniela, #camFootballQuiniela, #aeSeasonPredictions',
      takes: '#freeTakes'
    },
    // La quiniela vive dentro de #freeTakes; el ranking completo encabeza Noticias.
    nfl: {
      semana: '#camNflSemana, #camNflQuiniela, #camNflScore, #aeSeasonPredictions',
      noticias: '#nflRankings, #heroSection, #aeNewsHeadingRow, #aeSportLatestNews, #articlesGrid, #aeSportAllNewsFooter, #camSportNewsCommunity, #aeMoreNews, #aeNflLatestComments, #mainContent > .editorial-layout',
      takes: '#freeTakes'
    },
    football: {
      semana: '#camFootballSemana, #camFootballQuiniela, #camFootballScore, #aeSeasonPredictions',
      noticias: '#championsRankings, #heroSection, #aeNewsHeadingRow, #aeSportLatestNews, #articlesGrid, #aeSportAllNewsFooter, #camSportNewsCommunity, #aeMoreNews, #mainContent > .editorial-layout, #aeFootballMobileStage > .editorial-trending',
      takes: '#freeTakes'
    },
    picks: {
      historial: '#cpSettleHistorySection',
      chefs: '#camPartyEntryPicks, #aeHomePickHistoric, #communityPicks > .ae-chefs-dual-standings',
      picks: '#aePicksTopPair, #aeWeeklyPickAdmin, #camWeeklyResultsAdmin, #communityPicks'
    }
  };

  // Hoy enseña partes que también viven en otra pestaña: si ya se ven, no hace falta cambiar.
  const HOY = '#camHoy, #camNflSemana, #camFootballSemana, #heroSection, #aeNewsHeadingRow, #aeSportLatestNews, #articlesGrid, #aeSportAllNewsFooter';

  const chosen = new Map();   // section → last tab chosen in this visit
  let applyingUrl = false;
  let pendingTab = null;

  const category = () => (typeof currentCategory === 'string' ? currentCategory : 'Todos');
  const searching = () => typeof currentSearchQuery === 'string' && currentSearchQuery.trim() !== '';
  const sectionOf = cat => (!searching() && SECTIONS[cat]) || null;
  const aliasOf = (section, tab) => (section && section.aliases && section.aliases[tab]) || tab;
  const validTab = (section, tab) => section.tabs.some(([key]) => key === aliasOf(section, tab));
  const tabOf = cat => {
    const section = SECTIONS[cat];
    if (!section) return null;
    const tab = chosen.get(cat);
    return validTab(section, tab) ? tab : section.tabs[0][0];
  };

  // ---------- The bar ----------
  const bar = document.createElement('nav');
  bar.id = 'camSectionTabs';
  bar.className = 'cam-section-tabs';
  bar.hidden = true;
  main.insertBefore(bar, main.firstChild);
  let barFor = null;

  function buildBar(cat) {
    if (barFor === cat) return;
    barFor = cat;
    const section = SECTIONS[cat];
    bar.replaceChildren();
    bar.setAttribute('aria-label', 'Apartados de ' + section.label);
    for (const [key, label] of section.tabs) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cam-section-tab';
      button.dataset.tab = key;
      button.textContent = label;
      bar.append(button);
    }
  }

  function render() {
    const cat = category();
    const section = sectionOf(cat);
    const body = document.body;
    if (!section) {
      bar.hidden = true;
      delete body.dataset.camTabs;
      delete body.dataset.camTab;
      delete body.dataset.camSection;
      delete body.dataset.camSportPage;
      return;
    }
    if (!mobile.matches && section.group === 'sport') {
      body.dataset.camSection = section.key;
      body.dataset.camSportPage = section.key;
      delete body.dataset.camTabs;
      delete body.dataset.camTab;
      bar.hidden = true;
      return;
    }
    delete body.dataset.camSportPage;
    buildBar(cat);
    // Each section pads #mainContent differently; the bar always meets the header.
    main.style.setProperty('--cam-tabs-pull', getComputedStyle(main).paddingTop);
    const tab = tabOf(cat);
    body.dataset.camTabs = section.group;
    body.dataset.camSection = section.key;
    body.dataset.camTab = tab;
    bar.hidden = false;
    for (const button of bar.children) {
      const on = button.dataset.tab === tab;
      if (on) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
    const active = bar.querySelector('[aria-current="true"]');
    if (active && (active.offsetLeft < bar.scrollLeft || active.offsetLeft + active.offsetWidth > bar.scrollLeft + bar.clientWidth)) {
      bar.scrollLeft = active.offsetLeft - 16;
    }
  }

  // ---------- Scroll ----------
  // Every page starts at the top; browser history must not restore an old height.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  function jumpTop() {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  // ---------- Address ----------
  function wanted() {
    const cat = category();
    const slug = SLUGS[cat] || null;
    const section = SECTIONS[cat];
    // Desktop sports are complete pages; phone and Picks tabs retain their addresses.
    const tab = section && !searching() && (mobile.matches || section.group !== 'sport') ? tabOf(cat) : null;
    return { slug, tab };
  }
  function userGesture() {
    const activation = navigator.userActivation;
    return activation ? activation.isActive : document.readyState === 'complete';
  }
  // A new section adds a step to the phone's Back button; switching tabs inside
  // a section only updates the address, so Back leaves the section in one step.
  function syncUrl(options = {}) {
    if (applyingUrl) return;
    let url;
    try { url = new URL(location.href); } catch { return; }
    const { slug, tab } = wanted();
    const currentSlug = url.searchParams.get('s');
    const currentTab = url.searchParams.get('v');
    if (currentSlug === slug && currentTab === tab) return;
    if (slug) url.searchParams.set('s', slug); else url.searchParams.delete('s');
    if (tab) url.searchParams.set('v', tab); else url.searchParams.delete('v');
    try {
      if (userGesture() && !options.replace) history.pushState(history.state, '', url.href);
      else history.replaceState(history.state, '', url.href);
    } catch {}
  }
  function fromUrl() {
    let params;
    try { params = new URL(location.href).searchParams; } catch { return { cat: 'Todos', tab: null }; }
    const cat = FROM_SLUG[params.get('s')] || 'Todos';
    const asked = params.get('v');
    const old = OLD_TABS[asked];
    const tab = aliasOf(SECTIONS[cat], old || asked);
    return { cat, tab, old: !!old || (asked != null && tab !== asked) };
  }

  // ---------- Navigation ----------
  function selectTab(tab, options = {}) {
    const cat = category();
    const section = SECTIONS[cat];
    if (!section || !validTab(section, tab)) return false;
    const askedTab = tab;
    tab = aliasOf(section, tab);
    const previous = tabOf(cat);
    if (!mobile.matches && section.group === 'sport') {
      chosen.set(cat, tab);
      render();
      if (options.scroll !== false) requestAnimationFrame(() => {
        const selector = tab === 'noticias' ? '#aeNewsHeadingRow' : tab === 'takes' ? '#freeTakes' : '#cam' + (cat === 'NFL' ? 'Nfl' : 'Football') + (askedTab === 'quiniela' ? 'Quiniela' : 'Semana');
        document.querySelector(selector)?.scrollIntoView({block:'start', behavior:'instant'});
      });
      if (options.url !== false) syncUrl({replace:true});
      document.dispatchEvent(new CustomEvent('cam:section-tab', {detail:{section:section.key,tab}}));
      return true;
    }
    if (previous === tab && !options.force) {
      if (options.scroll !== false) jumpTop();
      return true;
    }
    chosen.set(cat, tab);
    render();
    if (options.scroll !== false) jumpTop();
    if (options.url !== false) syncUrl({ replace: true });
    document.dispatchEvent(new CustomEvent('cam:section-tab', { detail: { section: SECTIONS[cat].key, tab } }));
    return true;
  }

  const originalFilter = window.filterByCategory;
  window.filterByCategory = function camSectionAwareFilter() {
    const before = category();
    // The section entrance prepares all its tabs. Internal navigation stays instant.
    if (['Todos', 'NFL', 'Fútbol', 'Picks', 'Opiniones', 'Takes'].includes(arguments[0]) && arguments[0] !== before) window.camPageLoader?.start?.();
    const result = originalFilter.apply(this, arguments);
    const after = category();
    if (pendingTab && SECTIONS[after] && validTab(SECTIONS[after], pendingTab)) chosen.set(after, aliasOf(SECTIONS[after], pendingTab));
    pendingTab = null;
    render();
    if (after !== before) jumpTop();
    syncUrl();
    return result;
  };

  bar.addEventListener('click', event => {
    const button = event.target.closest('button.cam-section-tab');
    if (button) selectTab(button.dataset.tab);
  });
  bar.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    const tabs = [...bar.querySelectorAll('button.cam-section-tab')];
    let index = tabs.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[index].focus();
    selectTab(tabs[index].dataset.tab);
  });

  // Scripts that scroll to a part of the section (Top 10, Pick del editor…)
  // first open the tab that contains it.
  function reveal(element) {
    const cat = category();
    const section = sectionOf(cat);
    if (!section || !(element instanceof Element) || (!mobile.matches && section.group === 'sport')) return;
    if (tabOf(cat) === 'hoy' && element.closest(HOY)) return;
    const owners = OWNERS[section.owners || section.group];
    for (const [tab, selector] of Object.entries(owners)) {
      if (element.closest(selector)) {
        if (tab !== tabOf(cat)) selectTab(tab, { scroll: false });
        return;
      }
    }
  }
  const nativeScrollIntoView = Element.prototype.scrollIntoView;
  if (typeof nativeScrollIntoView === 'function') {
    Element.prototype.scrollIntoView = function camRevealThenScroll() {
      try { reveal(this); } catch {}
      return nativeScrollIntoView.apply(this, arguments);
    };
  }

  window.addEventListener('popstate', () => {
    const { cat, tab } = fromUrl();
    applyingUrl = true;
    try {
      if (cat !== category()) {
        pendingTab = tab;
        window.filterByCategory(cat);
      } else if (tab && SECTIONS[cat] && tab !== tabOf(cat)) {
        selectTab(tab, { url: false });
      }
      jumpTop();
    } finally {
      applyingUrl = false;
      pendingTab = null;
    }
  });

  function onLayoutChange() {
    window.camEscritorio?.restore?.();
    render();
    syncUrl();
  }
  if (typeof mobile.addEventListener === 'function') mobile.addEventListener('change', onLayoutChange);
  else if (typeof mobile.addListener === 'function') mobile.addListener(onLayoutChange);

  // Search results are not split into tabs.
  for (const id of ['searchInput', 'mobileSearchInput']) {
    document.getElementById(id)?.addEventListener('input', () => queueMicrotask(render));
  }

  // First visit: open the section and tab of the address (?s=nfl&v=quiniela).
  const start = fromUrl();
  if (start.cat !== 'Todos' && start.cat !== category()) {
    applyingUrl = true;
    try {
      pendingTab = start.tab;
      window.filterByCategory(start.cat);
    } finally {
      applyingUrl = false;
      pendingTab = null;
    }
  } else if (start.tab && SECTIONS[start.cat] && validTab(SECTIONS[start.cat], start.tab)) {
    chosen.set(start.cat, aliasOf(SECTIONS[start.cat], start.tab));
  }
  render();
  if (start.old) syncUrl({ replace: true });
  if (!mobile.matches && SECTIONS[start.cat]?.group === 'sport' && start.tab) {
    requestAnimationFrame(() => selectTab(start.tab, {url:false}));
  }

  window.camSectionTabs = Object.freeze({
    select: (tab, options) => selectTab(tab, options),
    current: () => ({ section: SECTIONS[category()]?.key || null, tab: sectionOf(category()) ? tabOf(category()) : null }),
    reveal
  });
})();
