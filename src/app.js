/**
 * NubAgent Skill OS — interactive application layer.
 *
 * Owns: live @nub/mascot-engine mounts, theme + motion preferences,
 * mobile drawer, the skill workbench (tree / inspector / graph / markdown),
 * the three scripted run-demos, collection filters, quick installs, the
 * Ctrl/Cmd+K palette and the multi-skill stack builder.
 *
 * Every DOM lookup is guarded so the page never throws while markup and
 * styles are being iterated on by other owners.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Constants & tiny helpers
   * ------------------------------------------------------------------ */

  const SKILLS = Array.isArray(window.NUB_SKILLS)
    ? window.NUB_SKILLS.filter((s) => s && typeof s.id === 'string' && s.id)
    : [];

  const CATEGORIES = ['All', 'NubAgent', 'Design & Web', 'Video & Motion', 'Agents & Code'];
  const PANELS = ['overview', 'graph', 'markdown', 'raw'];
  const PAGE_SIZE = 8;
  const SITE_ORIGIN = 'https://skills.nub.lol';
  const THEME_KEY = 'nub-skills-theme';
  const MOTION_KEY = 'nub-skills-reduce-motion';

  const CAT_COLORS = {
    NubAgent: '#4f8cff',
    'Design & Web': '#d46aa6',
    'Video & Motion': '#1fa995',
    'Agents & Code': '#8b7cf6',
  };

  const DEFAULT_ID =
    SKILLS.find((s) => s.id === 'agent-text-ablation')?.id || (SKILLS[0] ? SKILLS[0].id : null);

  function byId(id) {
    return document.getElementById(id);
  }

  function $(selector, root) {
    try {
      return (root || document).querySelector(selector);
    } catch (err) {
      return null;
    }
  }

  function $$(selector, root) {
    try {
      return Array.from((root || document).querySelectorAll(selector));
    } catch (err) {
      return [];
    }
  }

  function on(el, type, handler, opts) {
    if (el && typeof el.addEventListener === 'function') el.addEventListener(type, handler, opts);
  }

  function setText(el, value) {
    if (el) el.textContent = value == null ? '' : String(value);
  }

  function setHTML(el, value) {
    if (el) el.innerHTML = value == null ? '' : String(value);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function store(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (err) {
      /* private mode / file protocol — preference just won't persist */
    }
  }

  function readStore(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function prefersReducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (err) {
      return false;
    }
  }

  const SUN_ICON =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';

  const MOON_ICON =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8z"/></svg>';

  /* ------------------------------------------------------------------ *
   * Preference state
   * ------------------------------------------------------------------ */

  const storedTheme = readStore(THEME_KEY);
  const storedMotion = readStore(MOTION_KEY);

  let currentTheme = storedTheme === 'dark' ? 'dark' : 'light';
  let motionOn = storedMotion === 'true' ? true : storedMotion === 'false' ? false : prefersReducedMotion();

  const engines = [];
  const gazeTargets = [];

  /* ------------------------------------------------------------------ *
   * Mascots
   * ------------------------------------------------------------------ */

  function padSvg(engine, px) {
    try {
      const svg = engine && typeof engine.getSvgElement === 'function' ? engine.getSvgElement() : null;
      if (!svg) return;
      svg.style.width = px + 'px';
      svg.style.height = px + 'px';
      svg.style.overflow = 'visible';
      svg.style.pointerEvents = 'none';
      svg.style.display = 'block';
    } catch (err) {
      /* visual only */
    }
  }

  function mountMascot(host, options) {
    const Ctor = window.NubMascotEngine && window.NubMascotEngine.MascotEngine;
    if (!host || typeof Ctor !== 'function') return null;

    const opts = Object.assign({ theme: currentTheme, reducedMotion: motionOn }, options || {});
    try {
      const engine = new Ctor(host, opts);
      padSvg(engine, opts.px || 32);
      engines.push({ engine: engine, host: host, kind: opts.kind || '' });
      return engine;
    } catch (err) {
      if (window.console && console.warn) console.warn('[NubSkills] mascot mount skipped:', err);
      return null;
    }
  }

  function tintPinnedMascot(engine, paletteName) {
    if (!engine) return;
    const tints = {
      mint: { body: '#c9f6e4', eye: '#0f3d2e', orb: 'aurora' },
      sky: { body: '#cfe6ff', eye: '#0b2b52', orb: 'classic' },
      lavender: { body: '#e4dcff', eye: '#2d1b5e', orb: 'spectrum' },
    };
    const tint = tints[paletteName];
    if (!tint) return;

    if (typeof engine.setCharacter === 'function') {
      try {
        engine.setCharacter({ bodyColor: tint.body, eyeColor: tint.eye });
      } catch (err) {
        /* optional */
      }
    }

    if (typeof engine.setOrbPalette === 'function') {
      let applied = false;
      try {
        applied = engine.setOrbPalette(paletteName) === true;
      } catch (err) {
        applied = false;
      }
      if (!applied) {
        try {
          engine.setOrbPalette(tint.orb);
        } catch (err) {
          /* keep the crisp default */
        }
      }
    }
  }

  function setEnginesTheme(theme) {
    engines.forEach(({ engine }) => {
      if (engine && typeof engine.setTheme === 'function') {
        try {
          engine.setTheme(theme);
        } catch (err) {
          /* optional */
        }
      }
    });
  }

  function setEnginesMotion(reduced) {
    engines.forEach(({ engine }) => {
      if (!engine) return;
      if (typeof engine.setReducedMotion === 'function') {
        try {
          engine.setReducedMotion(reduced);
        } catch (err) {
          /* optional */
        }
      }
      if (reduced && typeof engine.clearLookTarget === 'function') {
        try {
          engine.clearLookTarget();
        } catch (err) {
          /* optional */
        }
      }
    });
  }

  function spin(engine) {
    if (engine && typeof engine.spinOnce === 'function') {
      try {
        engine.spinOnce(1);
      } catch (err) {
        /* optional */
      }
    }
  }

  function setMascotState(engine, state) {
    if (engine && typeof engine.setState === 'function') {
      try {
        engine.setState(state);
      } catch (err) {
        /* optional */
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * Toast
   * ------------------------------------------------------------------ */

  let toastTimer = null;

  function showToast(message) {
    const toast = byId('osToast');
    if (!toast) return;
    setText(toast, message);
    toast.hidden = false;
    toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
      toast.hidden = true;
    }, 1900);
  }

  function flashLabel(button, label, delay) {
    if (!button) return;
    const original = button.getAttribute('data-original-label') || button.textContent;
    button.setAttribute('data-original-label', original);
    button.textContent = label;
    setTimeout(() => {
      button.textContent = original;
      button.removeAttribute('data-original-label');
    }, delay || 1400);
  }

  async function copyText(text) {
    const value = String(text == null ? '' : text);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (err) {
      /* fall through to the legacy path */
    }
    try {
      const area = document.createElement('textarea');
      area.value = value;
      area.setAttribute('readonly', 'readonly');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return !!ok;
    } catch (err) {
      return false;
    }
  }

  /* ------------------------------------------------------------------ *
   * Theme & motion toggles
   * ------------------------------------------------------------------ */

  function renderThemeButtons() {
    const dark = currentTheme === 'dark';
    $$('#themeToggleBtn, [data-theme-toggle]').forEach((button) => {
      button.setAttribute('aria-pressed', String(dark));
      button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
      button.setAttribute('title', dark ? 'Switch to light theme' : 'Switch to dark theme');
      const icon = $('[data-theme-icon]', button);
      if (icon) icon.innerHTML = dark ? SUN_ICON : MOON_ICON;
      $$('.x-theme-icon--sun', button).forEach((sun) => {
        sun.style.display = dark ? 'none' : '';
      });
      $$('.x-theme-icon--moon', button).forEach((moon) => {
        moon.style.display = dark ? '' : 'none';
      });
      const label = $('[data-theme-label], .x-theme-label', button);
      if (label) label.textContent = dark ? 'Light' : 'Dark';
    });
  }

  function applyTheme(theme, persist) {
    currentTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = currentTheme;
    $$('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', currentTheme === 'dark' ? '#0c0d10' : '#ffffff');
    });
    renderThemeButtons();
    setEnginesTheme(currentTheme);
    if (persist) store(THEME_KEY, currentTheme);
  }

  function toggleTheme() {
    applyTheme(currentTheme === 'dark' ? 'light' : 'dark', true);
    showToast(currentTheme === 'dark' ? 'Dark theme on' : 'Light theme on');
  }

  function renderMotionButtons() {
    $$('#reduceMotionBtn, [data-motion-toggle]').forEach((button) => {
      button.textContent = motionOn ? 'Reduce motion: On' : 'Reduce motion: Off';
      button.setAttribute('aria-pressed', String(motionOn));
    });
  }

  function applyMotion(reduced, persist) {
    motionOn = !!reduced;
    document.documentElement.dataset.reduceMotion = String(motionOn);
    renderMotionButtons();
    setEnginesMotion(motionOn);
    if (persist) store(MOTION_KEY, motionOn ? 'true' : 'false');
  }

  function toggleMotion() {
    applyMotion(!motionOn, true);
    showToast(motionOn ? 'Reduce motion on' : 'Reduce motion off');
  }

  /* ------------------------------------------------------------------ *
   * Pointer gaze (brand + hero only)
   * ------------------------------------------------------------------ */

  const pointer = { x: 0, y: 0 };
  let gazeQueued = false;

  function updateGaze() {
    gazeQueued = false;
    if (motionOn) return;
    gazeTargets.forEach(({ engine, host }) => {
      if (!host.isConnected || typeof engine.setLookTarget !== 'function') return;
      try {
        const rect = host.getBoundingClientRect();
        const turn = clamp((pointer.x - (rect.left + rect.width / 2)) / 280, -1, 1);
        const tilt = clamp(-(pointer.y - (rect.top + rect.height / 2)) / 240, -1, 1);
        engine.setLookTarget(turn, tilt);
      } catch (err) {
        /* optional */
      }
    });
  }

  function bindGaze() {
    on(
      document,
      'pointermove',
      (event) => {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        if (motionOn || !gazeTargets.length || gazeQueued) return;
        gazeQueued = true;
        window.requestAnimationFrame(updateGaze);
      },
      { passive: true }
    );

    on(document, 'pointerleave', () => {
      gazeTargets.forEach(({ engine }) => {
        if (typeof engine.clearLookTarget !== 'function') return;
        try {
          engine.clearLookTarget();
        } catch (err) {
          /* optional */
        }
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * Mobile drawer
   * ------------------------------------------------------------------ */

  function setDrawer(open) {
    const drawer = byId('mobileDrawer');
    const button = byId('mobileMenuBtn');
    if (!drawer) return;
    drawer.hidden = !open;
    drawer.classList.toggle('is-open', open);
    if (button) button.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('is-drawer-open', open);
  }

  function bindDrawer() {
    const drawer = byId('mobileDrawer');
    const button = byId('mobileMenuBtn');
    on(button, 'click', () => setDrawer(!drawer || drawer.hidden));
    on(drawer, 'click', (event) => {
      const link = event.target && event.target.closest ? event.target.closest('a') : null;
      if (link) setDrawer(false);
    });
    $$('[data-drawer-close]').forEach((el) => on(el, 'click', () => setDrawer(false)));
  }

  /* ------------------------------------------------------------------ *
   * Workbench state
   * ------------------------------------------------------------------ */

  function readDeepLink() {
    let skill = null;
    let tab = null;
    try {
      const search = new URLSearchParams(window.location.search);
      skill = search.get('skill');
      tab = search.get('tab');
      const hash = window.location.hash ? window.location.hash.replace(/^#/, '') : '';
      if (hash) {
        const params = new URLSearchParams(hash);
        if (!skill && params.get('skill')) skill = params.get('skill');
        if (!tab && params.get('tab')) tab = params.get('tab');
      }
    } catch (err) {
      /* malformed URL — ignore */
    }
    return {
      skill: skill && SKILLS.some((s) => s.id === skill) ? skill : null,
      tab: PANELS.includes(tab) ? tab : null,
    };
  }

  const deepLink = readDeepLink();
  const initialId = deepLink.skill || DEFAULT_ID;

  const state = {
    category: 'All',
    query: '',
    page: 0,
    selectedId: initialId,
    tab: deepLink.tab || 'overview',
    target: 'agents',
    stack: new Set(
      ['agent-text-ablation', 'blueprint', 'ui-eval-loop'].filter((id) => SKILLS.some((s) => s.id === id))
    ),
  };

  const mdCache = new Map();
  let docRequest = 0;
  let simTimers = [];

  function selectedSkill() {
    return SKILLS.find((s) => s.id === state.selectedId) || null;
  }

  function normalizeCategory(value) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw) return 'All';
    const key = raw.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
    const map = {
      all: 'All',
      nubagent: 'NubAgent',
      'nub agent': 'NubAgent',
      design: 'Design & Web',
      'design web': 'Design & Web',
      'design and web': 'Design & Web',
      video: 'Video & Motion',
      'video motion': 'Video & Motion',
      'video and motion': 'Video & Motion',
      agents: 'Agents & Code',
      code: 'Agents & Code',
      'agents code': 'Agents & Code',
      'agents and code': 'Agents & Code',
    };
    return map[key] || (CATEGORIES.includes(raw) ? raw : 'All');
  }

  function matchesQuery(skill, query) {
    if (!query) return true;
    const haystack = [
      skill.name,
      skill.desc,
      skill.category,
      skill.typeLine,
      skill.trigger,
      Array.isArray(skill.tags) ? skill.tags.join(' ') : '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  }

  function filteredSkills() {
    const query = state.query.trim().toLowerCase();
    return SKILLS.filter((skill) => {
      if (state.category !== 'All' && skill.category !== state.category) return false;
      return matchesQuery(skill, query);
    });
  }

  function updateUrl() {
    if (!state.selectedId) return;
    try {
      const url = new URL(window.location.href);
      const currently = url.searchParams.get('skill');
      const hashHasSkill = /(?:^|[#&])skill=/.test(url.hash || '');
      if (currently === state.selectedId && !hashHasSkill) return;
      url.searchParams.set('skill', state.selectedId);
      if (hashHasSkill) url.hash = '';
      window.history.replaceState(null, '', url);
    } catch (err) {
      /* history may be unavailable in sandboxed previews */
    }
  }

  function syncStats() {
    $$('[data-skill-count]').forEach((el) => setText(el, String(SKILLS.length)));
    const packs = new Set(SKILLS.map((s) => s.category)).size;
    $$('[data-pack-count]').forEach((el) => setText(el, String(packs)));
  }

  /* ------------------------------------------------------------------ *
   * Sidebar tree + pack pills
   * ------------------------------------------------------------------ */

  function renderPackPills() {
    const container = byId('packPills');
    if (!container) return;
    container.innerHTML = '';

    CATEGORIES.forEach((category) => {
      const count =
        category === 'All' ? SKILLS.length : SKILLS.filter((s) => s.category === category).length;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pack-pill x-pack-pill' + (category === state.category ? ' is-active' : '');
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(category === state.category));
      button.innerHTML =
        '<span class="x-pack-name">' +
        escapeHtml(category) +
        '</span><span class="x-pack-count">' +
        count +
        '</span>';
      on(button, 'click', () => applyCategory(category, { keepSelection: true }));
      container.appendChild(button);
    });
  }

  function renderTree() {
    const tree = byId('skillTree');
    const pool = filteredSkills();
    const totalPages = Math.max(1, Math.ceil(pool.length / PAGE_SIZE));
    if (state.page >= totalPages) state.page = totalPages - 1;
    if (state.page < 0) state.page = 0;

    const start = state.page * PAGE_SIZE;
    const visible = pool.slice(start, start + PAGE_SIZE);

    setText(byId('winStatusText'), pool.length + ' of ' + SKILLS.length + ' skills');
    setText(byId('winPathSlug'), state.selectedId || '');

    if (tree) {
      tree.innerHTML = '';
      if (!visible.length) {
        tree.innerHTML = '<div class="x-tree-empty tree-empty">No skills match this filter.</div>';
      }
      visible.forEach((skill) => {
        const active = skill.id === state.selectedId;
        const index = SKILLS.indexOf(skill);
        const button = document.createElement('button');
        button.type = 'button';
        button.className =
          'tree-item x-skill-item' + (active ? ' is-active is-selected' : '');
        button.setAttribute('role', 'option');
        button.setAttribute('aria-selected', String(active));
        button.setAttribute('data-skill-id', skill.id);
        button.innerHTML =
          '<span class="x-skill-num">' +
          String(index + 1).padStart(2, '0') +
          '</span>' +
          '<span class="x-skill-name">' +
          escapeHtml(skill.name) +
          '</span>' +
          '<span class="x-skill-sub">' +
          escapeHtml(skill.typeLine || skill.tier + ' · ' + skill.lines + ' lines') +
          '</span>' +
          '<span class="x-skill-dot" data-cat="' +
          escapeHtml(skill.category) +
          '"></span>';
        on(button, 'click', () => selectSkill(skill.id, { announce: true }));
        tree.appendChild(button);
      });
    }

    setText(byId('treePageInfo'), state.page + 1 + ' / ' + totalPages);
    const prev = byId('treePrevBtn');
    const next = byId('treeNextBtn');
    if (prev) prev.disabled = state.page <= 0;
    if (next) next.disabled = state.page >= totalPages - 1;
    const pager = byId('treePager');
    if (pager) pager.hidden = totalPages <= 1;
  }

  function renderPinned() {
    $$('[data-pinned-id]').forEach((tile) => {
      const id = tile.getAttribute('data-pinned-id');
      const active = id === state.selectedId;
      tile.classList.toggle('is-active', active);
      tile.classList.toggle('is-selected', active);
      tile.setAttribute('aria-pressed', String(active));
      if (!tile.getAttribute('data-bound')) {
        tile.setAttribute('data-bound', '1');
        on(tile, 'click', () => {
          const skill = SKILLS.find((s) => s.id === id);
          if (skill) selectSkill(skill.id, { announce: true });
        });
        on(tile, 'keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            const skill = SKILLS.find((s) => s.id === id);
            if (skill) selectSkill(skill.id, { announce: true });
          }
        });
      }
    });
  }

  function ensureVisible(skill) {
    let changed = false;
    if (state.category !== 'All' && skill.category !== state.category) {
      state.category = 'All';
      state.page = 0;
      changed = true;
    }
    if (state.query && !matchesQuery(skill, state.query.trim().toLowerCase())) {
      state.query = '';
      const input = byId('sidebarSearch');
      if (input) input.value = '';
      state.page = 0;
      changed = true;
    }
    return changed;
  }

  function revealInTree(skill) {
    const pool = filteredSkills();
    const index = pool.findIndex((s) => s.id === skill.id);
    if (index >= 0) state.page = Math.floor(index / PAGE_SIZE);
  }

  function applyCategory(category, opts) {
    const options = opts || {};
    state.category = category;
    state.page = 0;
    const pool = filteredSkills();
    const selectionVisible = pool.some((s) => s.id === state.selectedId);

    if (pool.length && (options.selectFirst || !selectionVisible)) {
      selectSkill(pool[0].id, { announce: options.announce !== false });
    } else {
      renderPackPills();
      renderTree();
    }

    if (options.scroll) {
      const target = byId('workbench');
      window.requestAnimationFrame(() => {
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: motionOn ? 'auto' : 'smooth', block: 'start' });
        }
      });
    }
  }

  /* ------------------------------------------------------------------ *
   * Markdown (escaped first, zero XSS) + heading extraction
   * ------------------------------------------------------------------ */

  function stripFrontmatter(markdown) {
    const text = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n');
    if (!text.startsWith('---\n')) return text;
    const end = text.indexOf('\n---', 4);
    if (end === -1) return text;
    const after = text.indexOf('\n', end + 4);
    return after === -1 ? '' : text.slice(after + 1);
  }

  function headingId(text, used) {
    const base =
      String(text)
        .toLowerCase()
        .replace(/[`*_~]/g, '')
        .replace(/[^a-z0-9\u00c0-\uffff]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'section';
    let slug = base;
    let n = 2;
    while (used.has(slug)) {
      slug = base + '-' + n;
      n += 1;
    }
    used.add(slug);
    return 'md-' + slug;
  }

  function inlineMd(value) {
    const codes = [];
    const text = String(value == null ? '' : value).replace(/`([^`]+)`/g, (match, code) => {
      codes.push(code);
      return '\u0000' + (codes.length - 1) + '\u0000';
    });

    let html = escapeHtml(text);

    // href/label are already fully escaped from the step above.
    html = html.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      (match, label, href) =>
        '<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + label + '</a>'
    );
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(^|[^\w*])\*([^*\n]+)\*(?=[^\w*]|$)/g, '$1<em>$2</em>');
    html = html.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    html = html.replace(/\u0000(\d+)\u0000/g, (match, index) => {
      return '<code>' + escapeHtml(codes[Number(index)] || '') + '</code>';
    });
    return html;
  }

  function splitTableRow(line) {
    return String(line)
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());
  }

  function renderMarkdown(markdown) {
    const lines = stripFrontmatter(markdown).split('\n');
    const used = new Set();
    const out = [];
    let paragraph = [];
    let listType = null;
    let i = 0;

    function flushParagraph() {
      if (paragraph.length) {
        out.push('<p>' + inlineMd(paragraph.join(' ')) + '</p>');
        paragraph = [];
      }
    }

    function closeList() {
      if (listType) {
        out.push('</' + listType + '>');
        listType = null;
      }
    }

    function openList(type) {
      if (listType !== type) {
        closeList();
        out.push('<' + type + '>');
        listType = type;
      }
    }

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      const fence = trimmed.match(/^(```|~~~)\s*([A-Za-z0-9+#._-]*)\s*$/);
      if (fence) {
        flushParagraph();
        closeList();
        const marker = fence[1];
        const buffer = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith(marker)) {
          buffer.push(lines[i]);
          i += 1;
        }
        i += 1; // closing fence
        const code = buffer.join('\n');
        out.push('<pre class="x-md-pre"><code>' + escapeHtml(code) + '</code></pre>');
        continue;
      }

      if (!trimmed) {
        flushParagraph();
        closeList();
        i += 1;
        continue;
      }

      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        flushParagraph();
        closeList();
        out.push('<hr />');
        i += 1;
        continue;
      }

      const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (heading) {
        flushParagraph();
        closeList();
        const level = heading[1].length;
        const raw = heading[2].trim();
        let idAttr = '';
        if ((level === 2 || level === 3) && raw) {
          idAttr = ' id="' + headingId(raw, used) + '"';
        }
        out.push('<h' + level + idAttr + '>' + inlineMd(raw) + '</h' + level + '>');
        i += 1;
        continue;
      }

      if (/^>\s?/.test(line)) {
        flushParagraph();
        closeList();
        const quoted = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quoted.push(lines[i].replace(/^>\s?/, ''));
          i += 1;
        }
        out.push('<blockquote>' + inlineMd(quoted.join(' ')) + '</blockquote>');
        continue;
      }

      if (
        trimmed.indexOf('|') !== -1 &&
        i + 1 < lines.length &&
        /^\|?\s*:?-{2,}/.test(lines[i + 1].trim())
      ) {
        flushParagraph();
        closeList();
        const headerRow = splitTableRow(lines[i]);
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          rows.push(splitTableRow(lines[i]));
          i += 1;
        }
        let table = '<div class="x-table-wrap"><table class="x-table"><thead><tr>';
        headerRow.forEach((cell) => {
          table += '<th>' + inlineMd(cell) + '</th>';
        });
        table += '</tr></thead><tbody>';
        rows.forEach((row) => {
          table += '<tr>';
          row.forEach((cell) => {
            table += '<td>' + inlineMd(cell) + '</td>';
          });
          table += '</tr>';
        });
        table += '</tbody></table></div>';
        out.push(table);
        continue;
      }

      const unordered = line.match(/^\s{0,3}[-*+]\s+(.+)$/);
      const ordered = line.match(/^\s{0,3}\d+[.)]\s+(.+)$/);
      if (unordered || ordered) {
        flushParagraph();
        const type = unordered ? 'ul' : 'ol';
        openList(type);
        out.push('<li>' + inlineMd(unordered ? unordered[1] : ordered[1]) + '</li>');
        i += 1;
        continue;
      }

      paragraph.push(trimmed);
      i += 1;
    }

    flushParagraph();
    closeList();
    return out.join('\n');
  }

  function collectHeadings(markdown) {
    const lines = stripFrontmatter(markdown).split('\n');
    const used = new Set();
    const headings = [];
    let fenced = false;

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (/^\s*(```|~~~)/.test(line)) {
        fenced = !fenced;
        continue;
      }
      if (fenced) continue;

      const match = line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/);
      if (!match) continue;

      const name = match[2].replace(/[*_`~]/g, '').trim();
      if (!name) continue;

      let sub = '';
      for (let j = i + 1; j < Math.min(lines.length, i + 9); j += 1) {
        const next = lines[j].trim();
        if (!next) continue;
        if (/^#{1,6}\s/.test(next) || /^(```|~~~)/.test(next) || /^\|/.test(next)) break;
        sub = next
          .replace(/^[-*+]\s+/, '')
          .replace(/^\d+[.)]\s+/, '')
          .replace(/[*_`~]/g, '')
          .trim();
        break;
      }

      headings.push({
        name: name,
        sub: sub.length > 96 ? sub.slice(0, 93).trim() + '...' : sub,
        anchor: headingId(name, used),
      });
    }

    return headings;
  }

  const FALLBACK_STEPS = {
    NubAgent: [
      { name: 'Inspect context and assets', sub: 'Verify the environment and prerequisites' },
      { name: 'Apply the NubAgent playbook', sub: 'Execute the core skill rules end to end' },
      { name: 'Verify and hand off', sub: 'Check rendered output before reporting' },
    ],
    'Design & Web': [
      { name: 'Recon the surface', sub: 'Audit layout, tokens and motion' },
      { name: 'Build the layers', sub: 'Compose typography, components and states' },
      { name: 'Run the visual gate', sub: 'Check 1440, 390 and 320 widths' },
    ],
    'Video & Motion': [
      { name: 'Scaffold the timeline', sub: 'Define composition, FPS and runtime' },
      { name: 'Assemble blocks and media', sub: 'Place registry blocks and mix audio' },
      { name: 'Render and frame-check', sub: 'Verify the output frame by frame' },
    ],
    'Agents & Code': [
      { name: 'Bridge and isolate', sub: 'Scope the workspace or subagent' },
      { name: 'Execute the review or edit', sub: 'Apply the skill rules cleanly' },
      { name: 'Verify and report', sub: 'Run checks before handing back' },
    ],
  };

  function fallbackSteps(skill) {
    return (FALLBACK_STEPS[skill.category] || FALLBACK_STEPS.NubAgent).map((step) => ({
      name: step.name,
      sub: step.sub,
      anchor: '',
    }));
  }

  async function loadSkillText(skill) {
    if (mdCache.has(skill.id)) return mdCache.get(skill.id);
    const response = await fetch(skill.skillPath, { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const text = await response.text();
    mdCache.set(skill.id, text);
    return text;
  }

  /* ------------------------------------------------------------------ *
   * Inspector
   * ------------------------------------------------------------------ */

  function renderBadges(skill) {
    const container = byId('inspBadges');
    if (!container) return;
    const parts = [
      '<span class="insp-badge x-badge x-badge--tier">' + escapeHtml(skill.tier || 'SKILL') + '</span>',
      '<span class="insp-badge x-badge x-badge--cat" data-cat="' +
        escapeHtml(skill.category || '') +
        '">' +
        escapeHtml(skill.category || 'Uncategorized') +
        '</span>',
      '<span class="insp-badge x-badge x-badge--meta">' +
        (skill.lines || 0) +
        ' lines · ~' +
        Number(skill.tokensEst || 0).toLocaleString() +
        ' tok</span>',
    ];
    if (skill.isNew) parts.push('<span class="insp-badge x-badge x-badge--new is-new">NEW</span>');
    container.innerHTML = parts.join('');
  }

  function renderTags(skill) {
    const container = byId('inspTags');
    if (!container) return;
    const tags = Array.isArray(skill.tags) ? skill.tags : [];
    container.innerHTML = tags
      .map(
        (tag) =>
          '<button type="button" class="insp-tag x-tag" data-tag="' +
          escapeHtml(tag) +
          '">' +
          escapeHtml(tag) +
          '</button>'
      )
      .join('');
  }

  function targetDir(id) {
    if (state.target === 'claude') return '~/.claude/skills/' + id;
    if (state.target === 'nub') return '~/.nubagent/skills/' + id;
    return '~/.agents/skills/' + id;
  }

  function installCommand(skill) {
    const dir = targetDir(skill.id);
    return [
      'mkdir -p ' + dir,
      'curl -fsSL ' + SITE_ORIGIN + '/skills/' + skill.id + '/SKILL.md \\',
      '  -o ' + dir + '/SKILL.md',
    ].join('\n');
  }

  function updateInstallCommand(skill) {
    if (!skill) return;
    setText(byId('installCmdPre'), installCommand(skill));
  }

  function updateStackButton() {
    const button = byId('toggleStackBtn');
    if (!button) return;
    const inStack = !!state.selectedId && state.stack.has(state.selectedId);
    button.textContent = inStack ? 'In Stack ✓' : 'Add to Stack';
    button.classList.toggle('is-in-stack', inStack);
    button.setAttribute('aria-pressed', String(inStack));
    setText(byId('stackCount'), String(state.stack.size));
    setText(byId('mobileStackCount'), String(state.stack.size));
  }

  function resetSimulation(skill) {
    if (simTimers.length) {
      simTimers.forEach((id) => clearTimeout(id));
      simTimers = [];
    }
    setSimStatus((skill.headings || 0) + ' sections · ' + (skill.codeBlocks || 0) + ' blocks', 'ready');
    const consoleEl = byId('simConsole');
    if (consoleEl) {
      consoleEl.innerHTML =
        '<div class="sim-line x-sim-line x-sim-line--muted"><span class="x-sim-tag">ready</span><span>Trace ' +
        escapeHtml(skill.name) +
        ' to load the real SKILL.md and walk its headings.</span></div>';
    }
  }

  function setSimStatus(text, modifier) {
    const status = byId('simStatus');
    if (!status) return;
    status.textContent = text;
    ['ready', 'running', 'done'].forEach((name) => status.classList.remove('x-sim-badge--' + name));
    status.classList.add('x-sim-badge--' + modifier);
  }

  function renderPipeline(steps) {
    const flow = byId('pipelineFlow');
    if (!flow) return;
    flow.classList.add('x-pipeline-flow');
    flow.innerHTML = steps
      .map((step, index) => {
        const anchor = step.anchor ? ' data-anchor="' + escapeHtml(step.anchor) + '"' : '';
        const label =
          step.name.length > 32 ? step.name.slice(0, 30).trim() + '…' : step.name;
        return (
          '<button type="button" class="x-pipe-step' +
          (index === 0 ? ' is-active' : '') +
          '"' +
          anchor +
          ' title="' +
          escapeHtml(step.name) +
          '">' +
          escapeHtml(label) +
          '</button>'
        );
      })
      .join('');
  }

  async function loadDocumentation(skill) {
    const request = ++docRequest;
    const mdEl = byId('mdRender');
    const rawEl = byId('rawPre');
    const rawMeta = byId('rawMeta');

    if (mdEl) mdEl.innerHTML = '<p class="x-md-loading">Loading ' + escapeHtml(skill.id) + '/SKILL.md…</p>';
    setText(rawEl, 'Loading SKILL.md…');
    setText(rawMeta, skill.id + '/SKILL.md · ' + (skill.lines || 0) + ' lines');
    renderPipeline(fallbackSteps(skill));

    try {
      const text = await loadSkillText(skill);
      if (request !== docRequest || state.selectedId !== skill.id) return;

      if (mdEl) mdEl.innerHTML = renderMarkdown(text);
      setText(rawEl, text);
      setText(
        rawMeta,
        skill.id +
          '/SKILL.md · ' +
          (skill.lines || text.split('\n').length) +
          ' lines · ~' +
          Number(skill.tokensEst || 0).toLocaleString() +
          ' tokens'
      );

      const headings = collectHeadings(text);
      renderPipeline(headings.length >= 2 ? headings.slice(0, 6) : fallbackSteps(skill));
    } catch (err) {
      if (request !== docRequest) return;
      if (mdEl) {
        mdEl.innerHTML =
          '<p class="x-md-error">Could not load <code>' +
          escapeHtml(skill.skillPath) +
          '</code> from this preview. Serve the site over HTTP to fetch real SKILL.md files.</p>';
      }
      setText(rawEl, 'Could not load ' + skill.skillPath + '.');
      renderPipeline(fallbackSteps(skill));
    }
  }

  function renderInspector(skill) {
    if (!skill) return;

    renderBadges(skill);
    setText(byId('inspTitle'), skill.name);
    setText(byId('inspDesc'), skill.desc || skill.typeLine || '');
    renderTags(skill);
    updateInstallCommand(skill);
    updateStackButton();

    const rawLink = byId('openRawLink');
    if (rawLink) rawLink.setAttribute('href', skill.skillPath || '#');

    const prompt = byId('promptBox');
    if (prompt) prompt.textContent = skill.trigger || 'Use the ' + skill.name + ' skill.';

    resetSimulation(skill);
    loadDocumentation(skill);
  }

  function selectSkill(id, opts) {
    const options = opts || {};
    const skill = SKILLS.find((s) => s.id === id);
    if (!skill) return;

    state.selectedId = skill.id;
    ensureVisible(skill);
    revealInTree(skill);

    renderPackPills();
    renderTree();
    renderPinned();
    renderInspector(skill);

    if (state.tab === 'graph') renderGraph();
    if (options.sync !== false) updateUrl();

    if (options.announce !== false) {
      if (inspMascot) {
        setMascotState(inspMascot, skill.mood || 'happy');
        spin(inspMascot);
      }
      setText(byId('winPathSlug'), skill.id);
    }
  }

  /* ------------------------------------------------------------------ *
   * Simulation trace
   * ------------------------------------------------------------------ */

  function appendSimLine(consoleEl, line) {
    if (!consoleEl) return;
    const row = document.createElement('div');
    row.className = 'sim-line x-sim-line ' + (line.cls || '');
    row.innerHTML =
      '<span class="sim-time x-sim-tag">' +
      escapeHtml(line.tag) +
      '</span><span class="x-sim-text">' +
      escapeHtml(line.text) +
      '</span>';
    consoleEl.appendChild(row);
    consoleEl.scrollTop = consoleEl.scrollHeight;
  }

  async function runSimulation() {
    const skill = selectedSkill();
    if (!skill) return;

    switchTab('overview');

    if (simTimers.length) {
      simTimers.forEach((id) => clearTimeout(id));
      simTimers = [];
    }

    const consoleEl = byId('simConsole');
    setSimStatus('Tracing…', 'running');
    if (consoleEl) consoleEl.innerHTML = '';

    const started = performance.now();
    let text = mdCache.get(skill.id) || '';
    let failed = false;

    if (!text) {
      try {
        text = await loadSkillText(skill);
      } catch (err) {
        failed = true;
      }
    }

    if (state.selectedId !== skill.id) return;

    const elapsed = Math.max(1, Math.round(performance.now() - started));
    const headings = text ? collectHeadings(text) : [];
    const steps = headings.length >= 2 ? headings.slice(0, 4) : fallbackSteps(skill).slice(0, 3);

    const lines = [
      {
        cls: 'x-sim-line--muted',
        tag: 'prompt',
        text: skill.trigger || 'Use the ' + skill.name + ' skill.',
      },
      {
        cls: 'x-sim-line--cmd',
        tag: failed ? 'offline' : elapsed + 'ms',
        text: failed
          ? 'GET ' + skill.id + '/SKILL.md · unavailable in this preview'
          : 'GET ' + skill.id + '/SKILL.md · ' + text.length.toLocaleString() + ' chars',
      },
    ];

    steps.forEach((step, index) => {
      lines.push({ cls: 'x-sim-line--cmd', tag: 'step ' + (index + 1), text: step.name });
    });

    lines.push({
      cls: 'x-sim-line--ok',
      tag: 'verified',
      text:
        skill.id +
        ' · ' +
        (skill.lines || 0) +
        ' lines · ' +
        (headings.length || steps.length) +
        ' sections',
    });

    const finish = () => {
      setSimStatus(failed ? 'Trace complete · offline' : 'Verified · ' + elapsed + 'ms', 'done');
    };

    if (motionOn) {
      lines.forEach((line) => appendSimLine(consoleEl, line));
      finish();
      return;
    }

    const tokenSkill = skill.id;
    lines.forEach((line, index) => {
      simTimers.push(
        setTimeout(() => {
          if (state.selectedId !== tokenSkill) return;
          appendSimLine(consoleEl, line);
          if (index === lines.length - 1) finish();
        }, index * 210)
      );
    });
  }

  /* ------------------------------------------------------------------ *
   * Tabs
   * ------------------------------------------------------------------ */

  function switchTab(tab) {
    if (!PANELS.includes(tab)) return;
    state.tab = tab;

    $$('.x-tab[data-tab], .insp-tab[data-tab]').forEach((button) => {
      const active = button.getAttribute('data-tab') === tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });

    PANELS.forEach((name) => {
      const panel = byId('panel-' + name);
      if (!panel) return;
      const active = name === tab;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
    });

    if (tab === 'graph') renderGraph();
  }

  /* ------------------------------------------------------------------ *
   * Skill graph
   * ------------------------------------------------------------------ */

  const GRAPH_ANCHORS = {
    NubAgent: { cx: 215, cy: 122, rx: 118, ry: 66 },
    'Design & Web': { cx: 640, cy: 122, rx: 172, ry: 78 },
    'Video & Motion': { cx: 215, cy: 330, rx: 152, ry: 68 },
    'Agents & Code': { cx: 640, cy: 330, rx: 140, ry: 68 },
  };

  function graphPositions() {
    const groups = {};
    SKILLS.forEach((skill) => {
      if (!groups[skill.category]) groups[skill.category] = [];
      groups[skill.category].push(skill);
    });

    const positions = new Map();
    Object.keys(groups).forEach((category) => {
      const anchor = GRAPH_ANCHORS[category] || GRAPH_ANCHORS.NubAgent;
      const list = groups[category];
      list.forEach((skill, index) => {
        const angle = -Math.PI / 2 + (index / list.length) * Math.PI * 2;
        const radius = index % 2 === 0 ? 1 : 0.82;
        positions.set(skill.id, {
          x: anchor.cx + Math.cos(angle) * anchor.rx * radius,
          y: anchor.cy + Math.sin(angle) * anchor.ry,
        });
      });
    });
    return { positions: positions, groups: groups };
  }

  function renderGraph() {
    const svg = byId('skillGraphSvg');
    if (!svg) return;

    const { positions, groups } = graphPositions();
    const edges = [];
    const seen = new Set();

    SKILLS.forEach((skill) => {
      (skill.related || []).forEach((target) => {
        if (!positions.has(target)) return;
        const key = [skill.id, target].sort().join('::');
        if (seen.has(key)) return;
        seen.add(key);
        edges.push([skill.id, target]);
      });
    });

    let clusterMarkup = '';
    Object.keys(GRAPH_ANCHORS).forEach((category) => {
      if (!groups[category] || !groups[category].length) return;
      const anchor = GRAPH_ANCHORS[category];
      clusterMarkup +=
        '<text class="x-graph-cluster" x="' +
        anchor.cx +
        '" y="' +
        (anchor.cy - anchor.ry - 20) +
        '" text-anchor="middle">' +
        escapeHtml(category.toUpperCase()) +
        '</text>';
    });

    let edgeMarkup = '';
    edges.forEach(([a, b], index) => {
      const pa = positions.get(a);
      const pb = positions.get(b);
      if (!pa || !pb) return;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const length = Math.hypot(dx, dy) || 1;
      const bend = (index % 2 === 0 ? 1 : -1) * 16;
      const cx = (pa.x + pb.x) / 2 + (-dy / length) * bend;
      const cy = (pa.y + pb.y) / 2 + (dx / length) * bend;
      edgeMarkup +=
        '<path class="graph-edge x-graph-edge" data-a="' +
        escapeHtml(a) +
        '" data-b="' +
        escapeHtml(b) +
        '" d="M ' +
        pa.x.toFixed(1) +
        ' ' +
        pa.y.toFixed(1) +
        ' Q ' +
        cx.toFixed(1) +
        ' ' +
        cy.toFixed(1) +
        ' ' +
        pb.x.toFixed(1) +
        ' ' +
        pb.y.toFixed(1) +
        '" fill="none" />';
    });

    let nodeMarkup = '';
    SKILLS.forEach((skill) => {
      const position = positions.get(skill.id);
      if (!position) return;
      const selected = skill.id === state.selectedId;
      const color = CAT_COLORS[skill.category] || '#8a94a6';
      nodeMarkup +=
        '<g class="graph-node x-graph-node' +
        (selected ? ' is-selected is-hot' : '') +
        '" data-node="' +
        escapeHtml(skill.id) +
        '" transform="translate(' +
        position.x.toFixed(1) +
        ', ' +
        position.y.toFixed(1) +
        ')" tabindex="0" role="button" aria-label="' +
        escapeHtml(skill.name) +
        '">' +
        '<circle class="x-graph-halo" r="' +
        (selected ? 17 : 13) +
        '" fill="' +
        color +
        '" opacity="0.14" />' +
        (selected
          ? '<circle r="14" fill="none" stroke="' + color + '" stroke-width="1.5" opacity="0.55" />'
          : '') +
        '<circle class="x-graph-core" r="' +
        (selected ? 9.5 : 7.5) +
        '" fill="' +
        color +
        '" stroke="#ffffff" stroke-width="2" />' +
        '<text class="x-graph-label" x="0" y="24" text-anchor="middle" fill="currentColor" opacity="' +
        (selected ? 1 : 0) +
        '">' +
        escapeHtml(skill.name) +
        '</text>' +
        '</g>';
    });

    svg.innerHTML =
      '<g class="x-graph-clusters">' +
      clusterMarkup +
      '</g><g class="x-graph-edges">' +
      edgeMarkup +
      '</g><g class="x-graph-nodes">' +
      nodeMarkup +
      '</g>';

    $$('.x-graph-node', svg).forEach((node) => {
      const id = node.getAttribute('data-node');
      on(node, 'mouseenter', () => highlightGraph(id));
      on(node, 'mouseleave', () => highlightGraph(state.selectedId));
      on(node, 'focus', () => highlightGraph(id));
      on(node, 'blur', () => highlightGraph(state.selectedId));
      on(node, 'click', () => selectSkill(id, { announce: true }));
      on(node, 'keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectSkill(id, { announce: true });
        }
      });
    });

    highlightGraph(state.selectedId);
  }

  function highlightGraph(id) {
    const svg = byId('skillGraphSvg');
    if (!svg) return;

    const neighbours = new Set();
    if (id) {
      neighbours.add(id);
      SKILLS.forEach((skill) => {
        if (skill.id === id) (skill.related || []).forEach((target) => neighbours.add(target));
        if ((skill.related || []).includes(id)) neighbours.add(skill.id);
      });
    }

    $$('.x-graph-node', svg).forEach((node) => {
      const nodeId = node.getAttribute('data-node');
      const isHot = !!id && nodeId === id;
      const dim = !!id && !neighbours.has(nodeId);
      node.classList.toggle('is-hot', isHot);
      node.classList.toggle('is-dim', dim);
      const label = $('.x-graph-label', node);
      if (label) label.style.opacity = !id || !dim ? '1' : '0';
      const core = $('.x-graph-core', node);
      if (core) core.setAttribute('r', isHot ? '9.5' : '7.5');
    });

    $$('.x-graph-edge', svg).forEach((edge) => {
      const hot = !!id && (edge.getAttribute('data-a') === id || edge.getAttribute('data-b') === id);
      edge.classList.toggle('is-hot', hot);
      edge.classList.toggle('is-dim', !!id && !hot);
    });
  }

  /* ------------------------------------------------------------------ *
   * Demo playbooks
   * ------------------------------------------------------------------ */

  const ART_KICKER =
    'font-size:8.5px;font-weight:700;letter-spacing:.11em;text-transform:uppercase;color:var(--ca-primary-ink)';
  const ART_CHIP =
    'padding:2px 7px;border-radius:999px;background:var(--ca-primary-soft);color:var(--ca-primary-ink);font-size:8px;font-weight:700;letter-spacing:.06em';
  const ART_TITLE = 'font-size:11.5px;font-weight:600;color:var(--ca-ink);line-height:1.4';
  const ART_CELL = 'padding:3px 5px;border-bottom:1px solid var(--ca-hairline);white-space:normal';
  const ART_HEAD_CELL =
    'padding:3px 5px;text-align:left;font-size:8px;text-transform:uppercase;letter-spacing:.06em;color:var(--ca-muted);border-bottom:1px solid var(--ca-border)';
  const ART_FOOT = 'color:var(--ca-muted);font-size:8.5px;line-height:1.5';

  function artTable(headers, rows) {
    return (
      '<table style="width:100%;border-collapse:collapse;font-size:9.5px;margin-top:2px">' +
      '<thead><tr>' +
      headers.map((head) => '<th style="' + ART_HEAD_CELL + '">' + head + '</th>').join('') +
      '</tr></thead><tbody>' +
      rows
        .map(
          (row) =>
            '<tr>' +
            row.map((cell) => '<td style="' + ART_CELL + '">' + cell + '</td>').join('') +
            '</tr>'
        )
        .join('') +
      '</tbody></table>'
    );
  }

  function artList(items) {
    return (
      '<ul style="margin:0;padding-left:15px;list-style:disc;display:flex;flex-direction:column;gap:3px">' +
      items
        .map((item) => '<li style="line-height:1.5;color:var(--ca-ink-soft)">' + item + '</li>')
        .join('') +
      '</ul>'
    );
  }

  function artShell(kicker, chip, title, body, foot) {
    return (
      '<div style="white-space:normal;display:flex;flex-direction:column;gap:7px;font-family:var(--ca-mono);font-size:10px;line-height:1.5;color:var(--ca-ink-soft)">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
      '<span style="' +
      ART_KICKER +
      '">' +
      kicker +
      '</span><span style="' +
      ART_CHIP +
      '">' +
      chip +
      '</span></div>' +
      '<strong style="' +
      ART_TITLE +
      '">' +
      title +
      '</strong>' +
      body +
      '<div style="' +
      ART_FOOT +
      '">' +
      foot +
      '</div></div>'
    );
  }

  const ART_ABLATION = artShell(
    'ABLATION REPORT',
    'PRE-REGISTERED',
    'AGENTS.md pruned -38.4% tokens · pass@1 +0.4pp',
    artTable(
      ['Arm', 'Context', 'pass@1', 'Delta'],
      [
        ['A · control', '8,420 tok', '71.2%', 'baseline'],
        ['B · pruned', '5,190 tok', '71.6%', '<strong>+0.4pp</strong>'],
      ]
    ) +
      artList([
        '<strong>KEEP 12</strong> passages: verification gates, file-scope rules, command contracts.',
        '<strong>DEMOTE 9</strong> passages into lint rules or CI checks.',
        '<strong>DELETE 27</strong> passages: restated defaults, motivational prose, duplicate examples.',
      ]),
    '5 seeds · 240 paired runs · 95% CI [-0.6, +1.4] · rubric frozen before run'
  );

  const ART_UI_EVAL = artShell(
    'VISUAL QA DIFF',
    '2 VIEWPORTS',
    '7 defects found · 7 fixed · 0 regressions',
    artTable(
      ['Severity', 'Defect', 'Viewport', 'Status'],
      [
        ['High', 'Horizontal overflow from grid child', '390', 'fixed'],
        ['High', '12px tap targets under footer', '390', 'fixed'],
        ['Med', 'Focus ring invisible on dark', 'both', 'fixed'],
        ['Med', '3 text contrast fails (3.9:1)', 'both', 'fixed'],
        ['Low', 'CLS 0.18 from unsized hero art', '1440', 'fixed'],
      ]
    ) +
      artList([
        '<strong>Before</strong> 7 deltas · 3 contrast fails · CLS 0.18',
        '<strong>After</strong> 0 deltas · 0 contrast fails · CLS 0.02',
      ]),
    '1440×900 + 390×844 · light and dark · reduced-motion pass'
  );

  const ART_BLUEPRINT = artShell(
    'EVIDENCE SUMMARY',
    'REPRODUCIBLE',
    '12 artifacts hashed · 12/12 reproduced byte-identical',
    artTable(
      ['Evidence', 'Count', 'Source', 'Reproduced'],
      [
        ['Routes', '4', 'Playwright crawl', '4 / 4'],
        ['API responses', '3', 'curl + headers', '3 / 3'],
        ['Screenshots', '16', '1440 / 390 capture', '16 / 16'],
        ['Timings', '24', 'Cold + warm runs', '24 / 24'],
      ]
    ) +
      artList([
        '<strong>Readiness</strong> 19 pass · 4 warn · 1 fail - CSP header missing on worker.',
        '<strong>Stack</strong> Next.js 15 · Cloudflare Worker · 9 dependencies pinned by hash.',
        '<strong>Deliverable</strong> 52KB Markdown + 2.2MB DOCX · every claim cites an artifact.',
      ]),
    'Clean-checkout rerun · SHA-256 per artifact · 0 unsourced claims'
  );

  const DEMOS = [
    {
      id: 'agent-text-ablation',
      num: '01',
      pack: 'AGENTS & CODE',
      name: 'Agent Text Ablation',
      desc: 'Prune AGENTS.md & skills with blinded evals',
      badge: 'AT',
      prompt:
        'Audit every agent-facing document in this repo. Convert each enforceable claim into a type, lint rule, test, or CI gate. Then run the pre-registered blinded ablation and tell me exactly which remaining passages earn their context window — with measured deltas.',
      steps: [
        { title: 'Enumerate agent text', detail: 'Scan AGENTS.md, rules, and 22 SKILL.md files · hash every line' },
        { title: 'Classify enforceability', detail: '1,140 claims → 412 enforceable, 728 prose-only · tag scope + failure mode' },
        { title: 'Convert to guardrails', detail: 'Write 9 lint rules + 3 CI gates · retire 61% of prose-only claims' },
        { title: 'Pre-register the ablation', detail: 'Freeze rubric, 5 seeds, and a ±3% significance threshold' },
        { title: 'Run blinded evals', detail: '240 paired runs · no model preference leak · pass@1 scored blind' },
        { title: 'Verify and report', detail: '-38.4% tokens, +0.4pp pass@1 · restore 12 passages that still earn context' },
      ],
      artifact: ART_ABLATION,
    },
    {
      id: 'ui-eval-loop',
      num: '02',
      pack: 'NUBAGENT CORE',
      name: 'UI Eval Loop',
      desc: 'Capture 1440px & 390px screenshots and fix defects',
      badge: 'UI',
      prompt:
        'Run the UI eval loop on the current build. Capture 1440×900 and 390×844, diff against the last baseline, fix every layout, contrast, tap-target, and CLS defect you find, then re-shoot both viewports and report the delta.',
      steps: [
        { title: 'Boot the preview', detail: 'Start the dev server, wait for ready, pin build a4f21c' },
        { title: 'Capture 1440', detail: 'Full-page desktop screenshot + console and network log' },
        { title: 'Capture 390', detail: 'Throttled phone viewport · touch targets + overflow audit' },
        { title: 'Diff and detect', detail: 'Baseline compare: 7 layout deltas, 3 contrast fails, CLS 0.18' },
        { title: 'Fix the defects', detail: 'Patch grid breakpoints, 44px targets, focus ring · rebuild' },
        { title: 'Re-verify', detail: 'Re-shoot both viewports: 0 overflow, 0 contrast fails, CLS 0.02' },
      ],
      artifact: ART_UI_EVAL,
    },
    {
      id: 'blueprint',
      num: '03',
      pack: 'NUBAGENT CORE',
      name: 'Blueprint Report',
      desc: 'Build a reproducible product & platform evidence report',
      badge: 'BP',
      prompt:
        'Build a reproducible product and platform evidence report for this release. Capture routes, APIs, screenshots, headers, and timings; hash every artifact; re-run from a clean checkout; score readiness and publish the report.',
      steps: [
        { title: 'Scope the surface', detail: '4 routes · 3 APIs · 1 CLI · define the evidence matrix' },
        { title: 'Collect evidence', detail: 'Playwright + curl captures · screenshots, headers, timings' },
        { title: 'Reproduce clean', detail: 'Re-run from a clean checkout in CI · 12/12 artifacts identical' },
        { title: 'Map the platform', detail: 'Next.js 15 + Cloudflare Worker · 9 dependencies pinned' },
        { title: 'Score readiness', detail: '24 checks: 19 pass · 4 warn · 1 fail (CSP missing)' },
        { title: 'Publish the report', detail: '52KB MD + 2.2MB DOCX · 16 screenshots · 0 unsourced claims' },
      ],
      artifact: ART_BLUEPRINT,
    },
  ];

  const demoState = { id: DEMOS[0] ? DEMOS[0].id : null, running: false, timer: null, token: 0 };

  function demoById(id) {
    return DEMOS.find((demo) => demo.id === id) || null;
  }

  function setDemoStatus(text, modifier) {
    const badge = byId('demoStatusBadge');
    if (!badge) return;
    badge.textContent = text;
    ['ready', 'running', 'done'].forEach((name) => badge.classList.remove('x-demo-status-pill--' + name));
    badge.classList.add('x-demo-status-pill--' + (modifier || 'ready'));
  }

  function setDemoProgress(percent) {
    const bar = byId('demoProgressBar');
    if (!bar) return;
    const value = clamp(percent, 0, 100);
    bar.style.width = value + '%';
    bar.style.setProperty('--p', value + '%');
    if ('value' in bar && typeof bar.value === 'number') {
      try {
        bar.value = value;
      } catch (err) {
        /* element may be a plain div */
      }
    }
    if (bar.setAttribute) bar.setAttribute('aria-valuenow', String(Math.round(value)));
  }

  function renderDemoTimeline(demo) {
    const timeline = byId('demoTimeline');
    if (!timeline) return;
    timeline.innerHTML = demo.steps
      .map(
        (step, index) =>
          '<li class="x-demo-step is-pending" data-step="' +
          index +
          '">' +
          '<strong>' +
          escapeHtml(step.title) +
          '</strong> · ' +
          escapeHtml(step.detail) +
          '</li>'
      )
      .join('');
  }

  function renderDemoEmptyArtifact(demo) {
    const body = byId('demoArtifactBody');
    if (!body) return;
    body.innerHTML =
      '<div class="x-demo-artifact-empty">' +
      '<span class="x-demo-artifact-kicker">ARTIFACT</span>' +
      '<p>Run the ' +
      escapeHtml(demo.name) +
      ' playbook to generate its verified output.</p>' +
      '</div>';
    const shell = byId('demoArtifact');
    if (shell) {
      shell.classList.remove('is-revealed');
      shell.setAttribute('aria-busy', 'false');
    }
  }

  function setDemoCardsActive(id) {
    $$('#demoCards [data-demo-id]').forEach((card) => {
      const active = card.getAttribute('data-demo-id') === id;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-pressed', String(active));
    });
  }

  function cancelDemo() {
    demoState.token += 1;
    if (demoState.timer) {
      clearTimeout(demoState.timer);
      demoState.timer = null;
    }
    demoState.running = false;
  }

  function selectDemo(id, opts) {
    const demo = demoById(id);
    if (!demo) return;
    const options = opts || {};

    if (demoState.running) cancelDemo();
    demoState.id = id;
    demoState.running = false;

    setDemoCardsActive(id);
    const skill = SKILLS.find((entry) => entry.id === demo.id);
    setText(byId('demoSkillName'), demo.name);
    setText(
      byId('demoSkillMeta'),
      skill
        ? skill.origin + ' · ' + skill.category + ' · ' + skill.lines + ' lines'
        : demo.pack + ' · 6 steps'
    );
    setText(byId('demoAgentBadge'), demo.badge);
    setText(byId('demoPromptText'), demo.prompt);
    renderDemoTimeline(demo);
    renderDemoEmptyArtifact(demo);
    setDemoStatus('READY', 'ready');
    setText(byId('demoStepCount'), '0 / 6');
    setDemoProgress(0);

    const runButton = byId('demoRunBtn');
    if (runButton) {
      runButton.disabled = false;
      runButton.textContent = 'Run demo ↗';
    }

    if (options.run) runDemo(id);
  }

  function runDemo(id) {
    if (id && id !== demoState.id) selectDemo(id);
    const demo = demoById(demoState.id);
    if (!demo || demoState.running) return;

    cancelDemo();
    demoState.running = true;
    const token = ++demoState.token;

    const timeline = byId('demoTimeline');
    const steps = timeline ? $$('[data-step]', timeline) : [];
    if (!steps.length) renderDemoTimeline(demo);
    const rows = timeline ? $$('[data-step]', timeline) : [];

    rows.forEach((row) => {
      row.classList.remove('is-running', 'is-done', 'is-pending');
      const stateEl = $('.x-demo-step-state', row);
      if (stateEl) stateEl.textContent = 'queued';
    });

    setDemoStatus('RUNNING', 'running');
    setDemoProgress(0);
    setText(byId('demoStepCount'), '0 / 6');

    const runButton = byId('demoRunBtn');
    if (runButton) {
      runButton.disabled = true;
      runButton.textContent = 'Running…';
    }

    const shell = byId('demoArtifact');
    if (shell) {
      shell.classList.remove('is-revealed');
      shell.setAttribute('aria-busy', 'true');
    }

    const complete = () => {
      if (token !== demoState.token) return;
      demoState.running = false;
      rows.forEach((row) => {
        row.classList.remove('is-running', 'is-pending');
        row.classList.add('is-done');
        const stateEl = $('.x-demo-step-state', row);
        if (stateEl) stateEl.textContent = 'done';
      });
      setDemoStatus('VERIFIED', 'done');
      setDemoProgress(100);
      setText(byId('demoStepCount'), '6 / 6');

      const body = byId('demoArtifactBody');
      if (body) body.innerHTML = demo.artifact;
      if (shell) {
        shell.classList.add('is-revealed');
        shell.setAttribute('aria-busy', 'false');
      }

      if (runButton) {
        runButton.disabled = false;
        runButton.textContent = 'Run again ↗';
      }
      showToast(demo.name + ' verified · zero network calls');
    };

    if (motionOn) {
      rows.forEach((row) => row.classList.add('is-done'));
      complete();
      return;
    }

    let index = 0;
    const tick = () => {
      if (token !== demoState.token) return;

      if (index > 0) {
        const previous = rows[index - 1];
        if (previous) {
          previous.classList.remove('is-running');
          previous.classList.add('is-done');
          const prevState = $('.x-demo-step-state', previous);
          if (prevState) prevState.textContent = 'done';
        }
      }

      if (index >= rows.length) {
        complete();
        return;
      }

      const current = rows[index];
      current.classList.add('is-running');
      const stateEl = $('.x-demo-step-state', current);
      if (stateEl) stateEl.textContent = 'running';

      setText(byId('demoStepCount'), index + 1 + ' / ' + rows.length);
      setDemoProgress(((index + 1) / rows.length) * 100);

      index += 1;
      demoState.timer = setTimeout(tick, 420);
    };

    tick();
  }

  function demoCardMarkup(demo) {
    return (
      '<button type="button" class="x-demo-card" data-demo-id="' +
      escapeHtml(demo.id) +
      '" aria-pressed="false">' +
      '<span class="x-demo-card-num">' +
      escapeHtml(demo.num) +
      '</span>' +
      '<span class="x-demo-card-kicker">' +
      escapeHtml(demo.pack) +
      '</span>' +
      '<span class="x-demo-card-title">' +
      escapeHtml(demo.name) +
      '</span>' +
      '<span class="x-demo-card-sub">' +
      escapeHtml(demo.desc) +
      '</span>' +
      '<span class="x-demo-card-foot"><span>6 steps · simulated</span>' +
      '<span class="x-demo-card-run" data-demo-run="' +
      escapeHtml(demo.id) +
      '">Run ↗</span></span>' +
      '</button>'
    );
  }

  function bindDemoCards(cards) {
    cards.forEach((card) => {
      const id = card.getAttribute('data-demo-id');
      const runEl = $('[data-demo-run], .x-demo-run, .x-demo-card-run', card);

      on(card, 'click', (event) => {
        const runTarget = event.target && event.target.closest ? event.target.closest('[data-demo-run], .x-demo-run, .x-demo-card-run') : null;
        if (runTarget) {
          event.preventDefault();
          selectDemo(id, { run: true });
          return;
        }
        selectDemo(id);
      });

      on(card, 'keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectDemo(id);
        }
      });

      if (runEl && !runEl.getAttribute('data-bound')) {
        runEl.setAttribute('data-bound', '1');
        on(runEl, 'click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          selectDemo(id, { run: true });
        });
      }
    });
  }

  function initDemos() {
    const container = byId('demoCards');
    if (container) {
      const existing = $$('#demoCards [data-demo-id]');
      if (!existing.length) {
        if (!container.children.length) {
          container.innerHTML = DEMOS.map(demoCardMarkup).join('');
        } else {
          // Markup authored in index.html: bind direct children to the playbooks by order.
          Array.from(container.children).forEach((child, index) => {
            if (DEMOS[index] && child.nodeType === 1) {
              child.setAttribute('data-demo-id', DEMOS[index].id);
              child.setAttribute('aria-pressed', 'false');
            }
          });
        }
      }
    }

    const cards = $$('#demoCards [data-demo-id]');
    if (cards.length) bindDemoCards(cards);

    on(byId('demoRunBtn'), 'click', () => runDemo(demoState.id));

    if (demoState.id) selectDemo(demoState.id);
  }

  /* ------------------------------------------------------------------ *
   * Collections, quick install
   * ------------------------------------------------------------------ */

  function findPreFor(button) {
    if (!button) return null;
    let node = button.parentElement;
    for (let depth = 0; node && depth < 4; depth += 1) {
      const pre = $('pre, code', node);
      if (pre) return pre;
      node = node.parentElement;
    }
    return null;
  }

  function bindCollections() {
    $$('[data-filter-category]').forEach((el) => {
      on(el, 'click', (event) => {
        event.preventDefault();
        const category = normalizeCategory(el.getAttribute('data-filter-category'));
        const search = byId('sidebarSearch');
        if (search) search.value = '';
        state.query = '';
        applyCategory(category, { selectFirst: true, scroll: true, announce: true });
      });
    });

    ['quickCopy1', 'quickCopy2'].forEach((id) => {
      const button = byId(id);
      if (!button) return;
      on(button, 'click', async () => {
        const pre = findPreFor(button);
        const text = pre ? pre.textContent.trim() : '';
        if (!text) {
          showToast('Nothing to copy here');
          return;
        }
        const ok = await copyText(text);
        if (ok) {
          flashLabel(button, 'Copied ✓');
          showToast('Install command copied');
        } else {
          showToast('Copy failed — select the command manually');
        }
      });
    });

    on(byId('openStackFromInstallBtn'), 'click', () => openStackModal());
  }

  /* ------------------------------------------------------------------ *
   * Command palette
   * ------------------------------------------------------------------ */

  let cmdIndex = 0;
  let cmdRuns = [];

  function openCmdModal() {
    const modal = byId('cmdModal');
    const input = byId('cmdInput');
    if (!modal) return;
    setDrawer(false);
    modal.hidden = false;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    if (input) input.value = '';
    renderCmdResults('');
    if (input) input.focus();
    syncModalLock();
  }

  function closeCmdModal() {
    const modal = byId('cmdModal');
    if (!modal) return;
    modal.hidden = true;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    syncModalLock();
  }

  function syncModalLock() {
    const cmd = byId('cmdModal');
    const stack = byId('stackModal');
    const any = (cmd && !cmd.hidden) || (stack && !stack.hidden);
    document.documentElement.classList.toggle('is-modal-open', !!any);
  }

  function highlightMatch(text, query) {
    if (!query) return escapeHtml(text);
    const source = String(text);
    const index = source.toLowerCase().indexOf(query.toLowerCase());
    if (index === -1) return escapeHtml(source);
    return (
      escapeHtml(source.slice(0, index)) +
      '<mark>' +
      escapeHtml(source.slice(index, index + query.length)) +
      '</mark>' +
      escapeHtml(source.slice(index + query.length))
    );
  }

  function setCmdIndex(next) {
    if (!cmdRuns.length) return;
    cmdIndex = (next + cmdRuns.length) % cmdRuns.length;
    const results = byId('cmdResults');
    if (!results) return;
    $$('.x-cmd-item', results).forEach((row, index) => {
      const active = index === cmdIndex;
      row.classList.toggle('is-selected', active);
      row.setAttribute('aria-selected', String(active));
      if (active && typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' });
    });
  }

  function renderCmdResults(rawQuery) {
    const results = byId('cmdResults');
    if (!results) return;
    const query = String(rawQuery || '').trim();
    const lower = query.toLowerCase();

    const matched = SKILLS.filter((skill) => matchesQuery(skill, lower)).slice(0, 8);

    const actions = [
      {
        label: 'Open skill stack',
        meta: 'Bundle · ' + state.stack.size,
        run: () => openStackModal(),
      },
      {
        label: 'Surprise me with a random skill',
        meta: 'Action',
        run: () => pickRandom(),
      },
      {
        label: 'Toggle light / dark theme',
        meta: 'Preference',
        run: () => toggleTheme(),
      },
      {
        label: 'Toggle reduced motion',
        meta: 'Preference',
        run: () => toggleMotion(),
      },
    ].filter((action) => !lower || action.label.toLowerCase().includes(lower));

    cmdRuns = [];
    cmdIndex = 0;
    let html = '';

    if (matched.length) {
      html += '<div class="x-cmd-group" style="padding:7px 10px 3px;font-size:9px;font-weight:700;letter-spacing:.11em;text-transform:uppercase;color:var(--ca-muted)">Skills</div>';
      matched.forEach((skill) => {
        const index = cmdRuns.length;
        cmdRuns.push(() => {
          closeCmdModal();
          selectSkill(skill.id, { announce: true });
        });
        html +=
          '<div class="x-cmd-item" role="option" tabindex="-1" data-cmd-index="' +
          index +
          '" aria-selected="false">' +
          '<strong>' +
          highlightMatch(skill.name, query) +
          '</strong>' +
          '<span style="margin-left:auto">' +
          escapeHtml(skill.category + ' · ' + skill.tier) +
          '</span>' +
          '</div>';
      });
    }

    if (actions.length) {
      html += '<div class="x-cmd-group" style="padding:9px 10px 3px;font-size:9px;font-weight:700;letter-spacing:.11em;text-transform:uppercase;color:var(--ca-muted)">Actions</div>';
      actions.forEach((action) => {
        const index = cmdRuns.length;
        cmdRuns.push(() => {
          closeCmdModal();
          action.run();
        });
        html +=
          '<div class="x-cmd-item" role="option" tabindex="-1" data-cmd-index="' +
          index +
          '" aria-selected="false">' +
          '<strong>' +
          highlightMatch(action.label, query) +
          '</strong>' +
          '<span style="margin-left:auto">' +
          escapeHtml(action.meta) +
          '</span>' +
          '</div>';
      });
    }

    if (!cmdRuns.length) {
      html = '<div class="x-cmd-empty" style="padding:18px 12px;color:var(--ca-muted);font-size:12px;text-align:center">No skills or actions match “' + escapeHtml(query) + '”.</div>';
    }

    results.innerHTML = html;

    $$('.x-cmd-item', results).forEach((row) => {
      const index = Number(row.getAttribute('data-cmd-index'));
      on(row, 'mouseenter', () => {
        cmdIndex = index;
        setCmdIndex(cmdIndex);
      });
      on(row, 'click', () => {
        const run = cmdRuns[index];
        if (run) run();
      });
    });

    setCmdIndex(0);
  }

  /* ------------------------------------------------------------------ *
   * Stack builder
   * ------------------------------------------------------------------ */

  function buildStackCommand(list) {
    if (!list.length) return '# Add skills to your stack to generate an installer.';
    const dirs = list.map((skill) => targetDir(skill.id));
    const parts = ['mkdir -p ' + dirs.join(' ')];
    list.forEach((skill, index) => {
      parts.push(
        'curl -fsSL ' +
          SITE_ORIGIN +
          '/skills/' +
          skill.id +
          '/SKILL.md \\\n  -o ' +
          dirs[index] +
          '/SKILL.md'
      );
    });
    return parts.join(' && \\\n');
  }

  function renderStackModal() {
    const chips = byId('stackChips');
    const pre = byId('stackCmdPre');
    const list = Array.from(state.stack)
      .map((id) => SKILLS.find((skill) => skill.id === id))
      .filter(Boolean);

    if (chips) {
      if (!list.length) {
        chips.innerHTML = '<span class="x-stack-empty">No skills in the stack yet — add one from the inspector.</span>';
      } else {
        chips.innerHTML = list
          .map(
            (skill) =>
              '<span class="stack-chip x-stack-chip">' +
              '<span class="x-stack-chip-name">' +
              escapeHtml(skill.name) +
              '</span>' +
              '<button type="button" class="x-stack-remove" data-remove="' +
              escapeHtml(skill.id) +
              '" aria-label="Remove ' +
              escapeHtml(skill.name) +
              '"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>' +
              '</span>'
          )
          .join('');

        $$('[data-remove]', chips).forEach((button) => {
          on(button, 'click', () => {
            const id = button.getAttribute('data-remove');
            state.stack.delete(id);
            updateStackButton();
            renderStackModal();
            showToast(id + ' removed from stack');
          });
        });
      }
    }

    setText(pre, buildStackCommand(list));
    setText(byId('stackCount'), String(state.stack.size));
    setText(byId('mobileStackCount'), String(state.stack.size));
  }

  function openStackModal() {
    const modal = byId('stackModal');
    if (!modal) return;
    setDrawer(false);
    renderStackModal();
    modal.hidden = false;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    syncModalLock();
  }

  function closeStackModal() {
    const modal = byId('stackModal');
    if (!modal) return;
    modal.hidden = true;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    syncModalLock();
  }

  /* ------------------------------------------------------------------ *
   * Misc actions
   * ------------------------------------------------------------------ */

  function pickRandom() {
    const pool = filteredSkills().length ? filteredSkills() : SKILLS;
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    selectSkill(pick.id, { announce: true });
  }

  function copyDeepLink() {
    const skill = selectedSkill();
    if (!skill) return;
    try {
      const url = new URL(window.location.href);
      url.search = '';
      url.searchParams.set('skill', skill.id);
      url.hash = '';
      return url.href;
    } catch (err) {
      return '?skill=' + encodeURIComponent(skill.id);
    }
  }

  /* ------------------------------------------------------------------ *
   * Gaze / mascot wiring
   * ------------------------------------------------------------------ */

  let brandMascot = null;
  let heroMascot = null;
  let inspMascot = null;
  let heroCelebrateTimer = null;
  let pinnedMascots = [];

  function mountMascots() {
    brandMascot = mountMascot(byId('brandMascotHost'), {
      px: 32,
      seed: 11,
      state: 'idle',
      orbs: false,
      idPrefix: 'nub-brand',
      kind: 'brand',
    });

    heroMascot = mountMascot(byId('heroMascotHost'), {
      px: 62,
      seed: 5,
      state: 'happy',
      orbs: true,
      idPrefix: 'nub-hero',
      kind: 'hero',
    });

    const pinnedDefinitions = [
      { host: 'pinnedMascot0', palette: 'mint', seed: 23 },
      { host: 'pinnedMascot1', palette: 'sky', seed: 41 },
      { host: 'pinnedMascot2', palette: 'lavender', seed: 67 },
    ];

    pinnedMascots = pinnedDefinitions.map((definition) => {
      const engine = mountMascot(byId(definition.host), {
        px: 44,
        seed: definition.seed,
        state: 'idle',
        orbs: true,
        idPrefix: 'nub-pin-' + definition.host,
        kind: 'pinned',
      });
      if (engine) tintPinnedMascot(engine, definition.palette);
      return engine;
    });

    inspMascot = mountMascot(byId('inspMascotHost'), {
      px: 52,
      seed: 31,
      state: 'idle',
      orbs: true,
      idPrefix: 'nub-insp',
      kind: 'inspector',
    });

    mountMascot(byId('footerMascotHost'), {
      px: 28,
      seed: 13,
      state: 'idle',
      orbs: false,
      idPrefix: 'nub-footer',
      kind: 'footer',
    });

    [
      { engine: brandMascot, host: byId('brandMascotHost') },
      { engine: heroMascot, host: byId('heroMascotHost') },
    ].forEach((entry) => {
      if (entry.engine && entry.host && typeof entry.engine.setLookTarget === 'function') {
        gazeTargets.push(entry);
      }
    });

    on(byId('brandMascotHost'), 'click', () => spin(brandMascot));
    on(byId('brandLockup'), 'click', () => spin(brandMascot));

    const heroHost = byId('heroMascotHost');
    if (heroHost) {
      heroHost.setAttribute('tabindex', '0');
      heroHost.setAttribute('role', 'button');
      heroHost.setAttribute('aria-label', 'Spin the Nub mascot');
      const celebrate = () => {
        if (!heroMascot) return;
        setMascotState(heroMascot, 'celebrate');
        spin(heroMascot);
        if (heroCelebrateTimer) clearTimeout(heroCelebrateTimer);
        heroCelebrateTimer = setTimeout(() => {
          setMascotState(heroMascot, 'happy');
          heroCelebrateTimer = null;
        }, 1200);
      };
      on(heroHost, 'click', celebrate);
      on(heroHost, 'keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          celebrate();
        }
      });
    }

    const initial = selectedSkill();
    if (inspMascot && initial) setMascotState(inspMascot, initial.mood || 'happy');
  }

  /* ------------------------------------------------------------------ *
   * Bindings
   * ------------------------------------------------------------------ */

  function bindPreferences() {
    $$('#themeToggleBtn, [data-theme-toggle]').forEach((button) => {
      on(button, 'click', (event) => {
        event.preventDefault();
        toggleTheme();
      });
    });

    $$('#reduceMotionBtn, [data-motion-toggle]').forEach((button) => {
      on(button, 'click', (event) => {
        event.preventDefault();
        toggleMotion();
      });
    });
  }

  function bindWorkbench() {
    const search = byId('sidebarSearch');
    on(search, 'input', () => {
      state.query = search.value;
      state.page = 0;
      renderTree();
    });

    on(byId('treePrevBtn'), 'click', () => {
      if (state.page > 0) {
        state.page -= 1;
        renderTree();
      }
    });

    on(byId('treeNextBtn'), 'click', () => {
      state.page += 1;
      renderTree();
    });

    on(byId('copyUrlBtn'), 'click', async () => {
      const skill = selectedSkill();
      if (!skill) return;
      const ok = await copyText(copyDeepLink());
      if (ok) {
        flashLabel(byId('copyUrlBtn'), 'Copied ✓');
        showToast('Deep link copied · ?skill=' + skill.id);
      } else {
        showToast('Copy failed — use the address bar');
      }
    });

    on(byId('copyInstallBtn'), 'click', async () => {
      const skill = selectedSkill();
      if (!skill) return;
      const ok = await copyText(installCommand(skill));
      if (ok) {
        flashLabel(byId('copyInstallBtn'), 'Copied');
        showToast('Install command copied');
      } else {
        showToast('Copy failed — select the command manually');
      }
    });

    on(byId('copyPromptBtn'), 'click', async () => {
      const skill = selectedSkill();
      if (!skill) return;
      const ok = await copyText(skill.trigger || 'Use the ' + skill.name + ' skill.');
      if (ok) {
        flashLabel(byId('copyPromptBtn'), 'Copied');
        showToast('Prompt trigger copied');
      }
    });

    on(byId('copyRawBtn'), 'click', async () => {
      const skill = selectedSkill();
      if (!skill) return;
      let text = mdCache.get(skill.id) || '';
      if (!text) {
        try {
          text = await loadSkillText(skill);
        } catch (err) {
          text = '';
        }
      }
      if (!text) {
        showToast('SKILL.md is unavailable in this preview');
        return;
      }
      const ok = await copyText(text);
      if (ok) {
        flashLabel(byId('copyRawBtn'), 'Copied');
        showToast(skill.id + '/SKILL.md copied');
      }
    });

    on(byId('randomSkillBtn'), 'click', pickRandom);

    $$('#targetPills [data-target]').forEach((pill) => {
      on(pill, 'click', () => {
        const target = pill.getAttribute('data-target');
        if (!target || target === state.target) return;
        state.target = target;
        $$('#targetPills [data-target]').forEach((other) => {
          const active = other.getAttribute('data-target') === target;
          other.classList.toggle('is-active', active);
          other.setAttribute('aria-selected', String(active));
        });
        const skill = selectedSkill();
        if (skill) updateInstallCommand(skill);
      });
    });

    on(byId('toggleStackBtn'), 'click', () => {
      if (!state.selectedId) return;
      if (state.stack.has(state.selectedId)) {
        state.stack.delete(state.selectedId);
        showToast(state.selectedId + ' removed from stack');
      } else {
        state.stack.add(state.selectedId);
        showToast(state.selectedId + ' added to stack · ' + state.stack.size + ' total');
      }
      updateStackButton();
    });

    on(byId('simulateBtn'), 'click', runSimulation);

    on(document, 'click', (event) => {
      const tab = event.target && event.target.closest ? event.target.closest('.x-tab[data-tab], .insp-tab[data-tab]') : null;
      if (!tab) return;
      const name = tab.getAttribute('data-tab');
      if (!PANELS.includes(name)) return;
      event.preventDefault();
      switchTab(name);
    });

    const flow = byId('pipelineFlow');
    on(flow, 'click', (event) => {
      const step = event.target && event.target.closest ? event.target.closest('[data-anchor]') : null;
      if (!step) return;
      const anchor = step.getAttribute('data-anchor');
      if (!anchor) return;
      $$('.x-pipe-step', flow).forEach((chip) => chip.classList.toggle('is-active', chip === step));
      switchTab('markdown');
      window.requestAnimationFrame(() => {
        const target = document.getElementById(anchor);
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: motionOn ? 'auto' : 'smooth', block: 'start' });
        }
      });
    });

    const tags = byId('inspTags');
    on(tags, 'click', (event) => {
      const tag = event.target && event.target.closest ? event.target.closest('[data-tag]') : null;
      if (!tag) return;
      const value = tag.getAttribute('data-tag') || '';
      const input = byId('sidebarSearch');
      if (input) {
        input.value = value;
        input.focus();
      }
      state.query = value;
      state.page = 0;
      state.category = 'All';
      renderPackPills();
      renderTree();
    });

    const md = byId('mdRender');
    on(md, 'click', async (event) => {
      const button = event.target && event.target.closest ? event.target.closest('[data-copy]') : null;
      if (!button) return;
      const code = button.getAttribute('data-copy') || '';
      const ok = await copyText(code);
      if (ok) {
        flashLabel(button, 'Copied');
        showToast('Code block copied');
      }
    });
  }

  function bindModals() {
    $$('#cmdTrigger, #navCmdBtn, #navCmdLink, #mobileCmdBtn, [data-cmd-open]').forEach((el) => {
      on(el, 'click', (event) => {
        event.preventDefault();
        openCmdModal();
      });
    });

    on(byId('cmdBackdrop'), 'click', closeCmdModal);

    const input = byId('cmdInput');
    on(input, 'input', () => renderCmdResults(input.value));

    $$('#stackBtn, #mobileStackBtn, #openStackBtn, [data-stack-open]').forEach((el) => {
      on(el, 'click', (event) => {
        event.preventDefault();
        openStackModal();
      });
    });

    on(byId('closeStackBtn'), 'click', closeStackModal);
    on(byId('stackBackdrop'), 'click', closeStackModal);

    on(byId('copyStackCmdBtn'), 'click', async () => {
      const pre = byId('stackCmdPre');
      const text = pre ? pre.textContent.trim() : '';
      if (!text) return;
      const ok = await copyText(text);
      if (ok) {
        flashLabel(byId('copyStackCmdBtn'), 'Copied');
        showToast('Stack installer copied');
      }
    });

    on(window, 'keydown', (event) => {
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const modal = byId('cmdModal');
        if (modal && !modal.hidden) closeCmdModal();
        else openCmdModal();
        return;
      }

      if (event.key === 'Escape') {
        const cmd = byId('cmdModal');
        const stack = byId('stackModal');
        const drawer = byId('mobileDrawer');
        if (cmd && !cmd.hidden) {
          closeCmdModal();
          return;
        }
        if (stack && !stack.hidden) {
          closeStackModal();
          return;
        }
        if (drawer && !drawer.hidden) {
          setDrawer(false);
        }
        return;
      }

      const cmd = byId('cmdModal');
      if (!cmd || cmd.hidden) return;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setCmdIndex(cmdIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setCmdIndex(cmdIndex - 1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const run = cmdRuns[cmdIndex];
        if (run) run();
      }
    });

    on(window, 'hashchange', () => {
      const link = readDeepLink();
      if (link.skill && link.skill !== state.selectedId) {
        selectSkill(link.skill, { announce: true });
      }
    });

    on(byId('footGraphLink'), 'click', (event) => {
      event.preventDefault();
      switchTab('graph');
      const target = byId('workbench');
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: motionOn ? 'auto' : 'smooth', block: 'start' });
      }
    });
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */

  function init() {
    applyTheme(currentTheme, false);
    applyMotion(motionOn, false);

    // The stage stacks its head card, tab bar and scrollable panels. The
    // stylesheet currently declares `display:flex` without a direction, so
    // pin the intended column flow here rather than depending on load order.
    const stage = byId('inspector');
    if (stage && stage.classList.contains('x-stage')) stage.style.flexDirection = 'column';

    mountMascots();
    bindGaze();
    bindPreferences();
    bindDrawer();
    bindWorkbench();
    bindModals();
    bindCollections();
    initDemos();
    syncStats();

    if (state.selectedId) {
      selectSkill(state.selectedId, { announce: false, sync: false });
    } else {
      renderPackPills();
      renderTree();
      renderPinned();
    }

    switchTab(state.tab);

    // Normalise a legacy "#skill=..." hash into a clean canonical URL.
    if (window.location.hash && /(?:^#|&)skill=/.test(window.location.hash)) {
      try {
        const url = new URL(window.location.href);
        url.hash = '';
        window.history.replaceState(null, '', url);
      } catch (err) {
        /* ignore */
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
