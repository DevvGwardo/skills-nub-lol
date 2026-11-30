(function () {
  const { MascotEngine } = window.NubMascotEngine;
  const SKILLS = window.NUB_SKILLS || [];
  const CATEGORIES = ['All', 'NubAgent', 'Design & Web', 'Video & Motion', 'Agents & Code'];

  const SPARK_SVG = '<svg class="ico-star" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.7.9-4.9 4.7 1.2 6.7L12 17.7 6.1 20.9l1.2-6.7L2.4 9.5l6.7-.9L12 2.5z"/></svg>';
  const DOC_SVG = '<svg class="ico-arrow" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function tierToRarity(tier) {
    if (tier === 'CORE') return 'MYTHIC';
    if (tier === 'PRO') return 'EPIC';
    return 'RARE';
  }

  function applyOrbitPad(engine, displayPx) {
    const svg = engine.getSvgElement();
    if (!svg) return;
    const vb = (svg.getAttribute('viewBox') || '-15 -15 259 259').trim().split(/\s+/).map(Number);
    const pad = 0.04;
    const span = vb[2] * (1 + 2 * pad);
    const cx = vb[0] + vb[2] / 2;
    const cy = vb[1] + vb[3] / 2;
    svg.setAttribute('viewBox', `${cx - span / 2} ${cy - span / 2} ${span} ${span}`);
    const padded = Math.round(displayPx * (1 + 2 * pad));
    svg.style.overflow = 'visible';
    svg.style.display = 'block';
    svg.style.width = `${padded}px`;
    svg.style.height = `${padded}px`;
    svg.style.pointerEvents = 'none';
  }

  // 1) Header Brand Mascot + Center Core Mascot
  const brandHost = document.getElementById('brandMascotHost');
  const brandEngine = new MascotEngine(brandHost, {
    px: 28,
    idPrefix: 'brand-logo',
    seed: 19,
    state: 'idle',
    theme: 'light',
    palette: 'classic',
    orbs: true,
  });
  applyOrbitPad(brandEngine, 28);

  let brandResetTimer = null;
  function pulseBrandState(state, ms = 1400) {
    if (brandResetTimer) clearTimeout(brandResetTimer);
    brandEngine.setState(state);
    brandResetTimer = setTimeout(() => {
      brandEngine.setState('idle');
      brandResetTimer = null;
    }, ms);
  }

  document.getElementById('brandLockup').addEventListener('click', () => {
    brandEngine.spinOnce(1);
    pulseBrandState('happy', 1400);
  });

  const coreHost = document.getElementById('coreMascotHost');
  const coreEngine = new MascotEngine(coreHost, {
    px: 92,
    idPrefix: 'core-mascot',
    seed: 13,
    state: 'idle',
    theme: 'light',
    palette: 'classic',
    orbs: true,
  });
  applyOrbitPad(coreEngine, 92);

  let coreResetTimer = null;
  let chatTimer = null;
  let trickIdx = 0;
  const chatWrap = document.getElementById('coreChatWrap');
  const chatText = document.getElementById('coreChatText');

  function showCoreChat(text, ms = 2400) {
    chatText.textContent = text;
    chatWrap.classList.add('show');
    if (chatTimer) clearTimeout(chatTimer);
    chatTimer = setTimeout(() => {
      chatWrap.classList.remove('show');
      chatTimer = null;
    }, ms);
  }

  function pulseCoreState(state, ms = 1600) {
    if (coreResetTimer) clearTimeout(coreResetTimer);
    coreEngine.setState(state);
    coreResetTimer = setTimeout(() => {
      coreEngine.setState('idle');
      coreResetTimer = null;
    }, ms);
  }

  function lookAtPoint(x, y) {
    const r = coreHost.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const turn = Math.max(-1, Math.min(1, (x - cx) / 220));
    const tilt = Math.max(-1, Math.min(1, -(y - cy) / 200));
    coreEngine.setLookTarget(turn, tilt);
  }

  function lookAtElement(el) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    lookAtPoint(r.left + r.width / 2, r.top + r.height / 2);
  }

  window.addEventListener('mousemove', (e) => {
    if (!isHoveringNode) lookAtPoint(e.clientX, e.clientY);
    const br = brandHost.getBoundingClientRect();
    const bx = br.left + br.width / 2;
    const by = br.top + br.height / 2;
    brandEngine.setLookTarget(
      Math.max(-1, Math.min(1, (e.clientX - bx) / 260)),
      Math.max(-1, Math.min(1, -(e.clientY - by) / 220))
    );
  });

  const CORE_TRICKS = [
    { state: 'happy', spin: true, quip: 'click any skill node!' },
    { state: 'celebrate', spin: true, quip: 'press R for a random skill!' },
    { state: 'curious', spin: false, quip: `${SKILLS.length} skills archived` },
    { state: 'happy', spin: true, quip: 'open any SKILL.md inline' },
  ];

  const nubCore = document.getElementById('nubCore');
  function triggerCoreTrick() {
    const t = CORE_TRICKS[trickIdx % CORE_TRICKS.length];
    trickIdx += 1;
    if (t.spin) coreEngine.spinOnce(1);
    else coreEngine.nudgeKeystroke();
    pulseCoreState(t.state, 1500);
    showCoreChat(t.quip);
  }
  nubCore.addEventListener('mouseenter', () => {
    if (!chatWrap.classList.contains('show')) {
      showCoreChat('click me for a trick!', 1600);
    }
    pulseCoreState('curious', 900);
  });
  nubCore.addEventListener('click', triggerCoreTrick);
  nubCore.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerCoreTrick();
    }
  });

  // 2) First-Load Intro Overlay Choreography
  const introOverlay = document.getElementById('introOverlay');
  const introOrbWrap = document.getElementById('introOrbWrap');
  const introBubbleWrap = document.getElementById('introBubbleWrap');
  const introHost = document.getElementById('introMascotHost');
  let introEngine = null;
  let introTimers = [];
  let introLeaving = false;

  function clearIntroTimers() {
    introTimers.forEach((id) => clearTimeout(id));
    introTimers = [];
  }

  function finishIntro() {
    if (introLeaving) return;
    introLeaving = true;
    clearIntroTimers();
    introOverlay.classList.add('nub-intro--leaving', 'nub-intro--iris');
    introOrbWrap.classList.remove('nub-intro-orb--rest');
    introOrbWrap.classList.add('nub-intro-orb--shrink');

    introTimers.push(
      setTimeout(() => {
        const root = document.getElementById('appRoot');
        root.classList.remove('is-waiting-build');
        root.classList.add('replay-anim');
        void root.offsetWidth;
        root.classList.remove('replay-anim');
        coreEngine.spinOnce(1);
        brandEngine.spinOnce(1);
        buildOrbitNodes(true);
        if (SKILLS[0]) showCoreChat(`${SKILLS[0].name} · ${SKILLS[0].tier}`, 2600);
      }, 340)
    );

    introTimers.push(
      setTimeout(() => {
        introOverlay.classList.add('is-hidden');
        if (introEngine) {
          introEngine.destroy();
          introEngine = null;
        }
      }, 1060)
    );
  }

  function startIntro() {
    clearIntroTimers();
    introLeaving = false;
    document.getElementById('appRoot').classList.add('is-waiting-build');
    if (introEngine) {
      introEngine.destroy();
      introEngine = null;
    }
    introHost.innerHTML = '';
    introOverlay.className = 'nub-intro';
    introOrbWrap.className = 'nub-intro-orb nub-intro-orb--rest';
    introBubbleWrap.classList.remove('show');

    introEngine = new MascotEngine(introHost, {
      px: 128,
      idPrefix: 'intro-mascot',
      seed: 42,
      state: 'loading',
      theme: 'light',
      palette: 'classic',
      orbs: true,
    });
    applyOrbitPad(introEngine, 128);

    introTimers.push(setTimeout(() => introEngine && introEngine.spinOnce(1), 720));
    introTimers.push(setTimeout(() => introEngine && introEngine.setState('idle'), 1250));
    introTimers.push(
      setTimeout(() => {
        if (!introEngine) return;
        introEngine.setState('happy');
        introBubbleWrap.classList.add('show');
      }, 1550)
    );
    introTimers.push(setTimeout(finishIntro, 3000));
  }

  document.getElementById('introSkipBtn').addEventListener('click', finishIntro);

  // 3) Orbital Constellation Physics & SVG Beam
  // Ring 0 (4 NubAgent Core) | Ring 1 (7 skills) | Ring 2 (remaining skills)
  const RING_CONFIG = [
    { r: 118, speed: 0.11, size: 54 },
    { r: 176, speed: -0.072, size: 48 },
    { r: 234, speed: 0.048, size: 42 },
  ];

  function getNodeRingLayout(idx, total) {
    const r0Count = Math.min(4, total);
    const r1Count = Math.min(7, Math.max(0, total - r0Count));
    const r2Count = Math.max(0, total - r0Count - r1Count);
    if (idx < r0Count) return { ring: 0, slot: idx, count: r0Count, phase: -Math.PI / 4 };
    if (idx < r0Count + r1Count) return { ring: 1, slot: idx - r0Count, count: r1Count, phase: Math.PI / 7 };
    return { ring: 2, slot: idx - r0Count - r1Count, count: r2Count, phase: 0 };
  }

  let currentCategory = 'All';
  let selectedId = SKILLS[0] ? SKILLS[0].id : null;
  let orbitPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isHoveringNode = false;
  let nodeEntries = [];

  const orbitNodesEl = document.getElementById('orbitNodes');
  const orbitBeam = document.getElementById('orbitBeam');
  const orbitBeamPulse = document.getElementById('orbitBeamPulse');
  const orbitBeamRing = document.getElementById('orbitBeamRing');
  const orbitBeamDot = document.getElementById('orbitBeamDot');
  let cometBoost = 0;

  function buildOrbitNodes(animateDeal) {
    orbitNodesEl.innerHTML = '';
    nodeEntries = [];

    SKILLS.forEach((s, idx) => {
      const layout = getNodeRingLayout(idx, SKILLS.length);
      const cfg = RING_CONFIG[layout.ring];
      const baseAngle = layout.phase + (layout.slot / layout.count) * Math.PI * 2;
      const matches = currentCategory === 'All' || s.category === currentCategory;
      const rarity = tierToRarity(s.tier);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'orbit-node' +
        (s.id === selectedId ? ' selected' : '') +
        (!matches ? ' is-dimmed' : '') +
        (animateDeal ? ' is-dealing' : '');
      btn.setAttribute('data-rarity', rarity);
      btn.setAttribute('aria-label', `${s.name}, ${s.category}`);
      if (s.id === selectedId) btn.setAttribute('aria-current', 'true');
      btn.style.setProperty('--node-size', `${cfg.size}px`);
      btn.style.setProperty('--deal-i', String(idx));

      btn.innerHTML = `
        <div class="orbit-node-img"><img src="${escapeHtml(s.art)}" alt="${escapeHtml(s.name)}" loading="lazy" /></div>
        <span class="orbit-node-star">${SPARK_SVG}<span>${escapeHtml(s.tier)}</span></span>
        <span class="orbit-node-label">${escapeHtml(s.name)}</span>
      `;

      btn.addEventListener('mouseenter', () => {
        isHoveringNode = true;
        lookAtElement(btn);
        coreEngine.nudgeKeystroke();
        pulseCoreState(s.mood || 'curious', 1200);
      });
      btn.addEventListener('mouseleave', () => {
        isHoveringNode = false;
      });
      btn.addEventListener('click', () => selectSkill(s, true));

      orbitNodesEl.appendChild(btn);
      nodeEntries.push({ skill: s, el: btn, ring: layout.ring, baseAngle });
    });

    updateOrbitPositions(0);
  }

  let simTime = 0;
  let lastFrame = performance.now();

  function updateOrbitPositions(dt) {
    if (cometBoost > 0.001) {
      simTime += dt * cometBoost;
      cometBoost *= Math.pow(0.06, dt);
    } else {
      cometBoost = 0;
    }

    if (!orbitPaused && !isHoveringNode) {
      simTime += dt;
    }

    let activeX = 270;
    let activeY = 270;
    let activeRingR = 34;

    nodeEntries.forEach((entry) => {
      const cfg = RING_CONFIG[entry.ring];
      const angle = entry.baseAngle + simTime * cfg.speed;
      const x = 270 + Math.cos(angle) * cfg.r;
      const y = 270 + Math.sin(angle) * cfg.r;
      entry.el.style.left = `${(x / 540) * 100}%`;
      entry.el.style.top = `${(y / 540) * 100}%`;

      if (entry.skill.id === selectedId) {
        activeX = x;
        activeY = y;
        activeRingR = Math.round(cfg.size / 2 + 8);
      }
    });

    const sx = activeX.toFixed(1);
    const sy = activeY.toFixed(1);
    orbitBeam.setAttribute('x2', sx);
    orbitBeam.setAttribute('y2', sy);
    orbitBeamPulse.setAttribute('x2', sx);
    orbitBeamPulse.setAttribute('y2', sy);
    orbitBeamRing.setAttribute('cx', sx);
    orbitBeamRing.setAttribute('cy', sy);
    orbitBeamRing.setAttribute('r', String(activeRingR));
    orbitBeamDot.setAttribute('cx', sx);
    orbitBeamDot.setAttribute('cy', sy);
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    updateOrbitPositions(dt);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // 4) Spotlight & SKILL.md Modal Reader
  const skillModal = document.getElementById('skillModal');
  const skillModalTitle = document.getElementById('skillModalTitle');
  const skillModalKicker = document.getElementById('skillModalKicker');
  const skillModalBody = document.getElementById('skillModalBody');
  const rawSkillLink = document.getElementById('rawSkillLink');
  const copySkillBtn = document.getElementById('copySkillBtn');
  let activeModalText = '';

  async function openSkillModal(skill) {
    skillModalTitle.textContent = skill.name;
    skillModalKicker.textContent = `${skill.origin} · ${skill.category} · ${skill.lines} lines`;
    rawSkillLink.href = skill.skillPath;
    skillModalBody.textContent = 'Loading SKILL.md...';
    activeModalText = '';
    skillModal.hidden = false;
    document.body.style.overflow = 'hidden';

    try {
      const res = await fetch(skill.skillPath);
      const text = await res.text();
      activeModalText = text;
      skillModalBody.textContent = text;
    } catch (err) {
      skillModalBody.textContent = `Could not load ${skill.skillPath}.`;
    }
  }

  function closeSkillModal() {
    skillModal.hidden = true;
    document.body.style.overflow = '';
  }

  document.getElementById('closeSkillModalBtn').addEventListener('click', closeSkillModal);
  document.getElementById('skillModalBackdrop').addEventListener('click', closeSkillModal);
  copySkillBtn.addEventListener('click', async () => {
    if (!activeModalText) return;
    await navigator.clipboard.writeText(activeModalText);
    copySkillBtn.textContent = 'Copied!';
    setTimeout(() => {
      copySkillBtn.textContent = 'Copy SKILL.md';
    }, 1500);
  });

  function renderSpotlight(animateSwap) {
    const skill = SKILLS.find((s) => s.id === selectedId) || SKILLS[0];
    if (!skill) return;

    const spot = document.getElementById('spotlight');
    if (animateSwap) {
      spot.classList.remove('is-swapping');
      void spot.offsetWidth;
      spot.classList.add('is-swapping');
    }

    const img = document.getElementById('spotImg');
    img.src = skill.art;
    img.alt = `${skill.name} emblem`;

    const rarity = tierToRarity(skill.tier);
    document.getElementById('spotTitle').textContent = skill.name;
    document.getElementById('spotMeta').innerHTML =
      `<span class="spot-pill" data-rarity="${rarity}">${SPARK_SVG}<span>${escapeHtml(skill.tier)}</span></span>` +
      `<span>${escapeHtml(skill.origin)}</span>` +
      `<span>&middot;</span>` +
      `<span>${escapeHtml(skill.category)}</span>` +
      `<span>&middot;</span>` +
      `<span>${skill.lines} lines</span>` +
      `<span>&middot;</span>` +
      `<span>#${skill.num} / ${String(SKILLS.length).padStart(2, '0')}</span>`;

    document.getElementById('spotDesc').textContent = skill.desc;
    document.getElementById('spotTags').innerHTML = skill.tags
      .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
      .join('');

    const ctaWrap = document.getElementById('spotCtaWrap');
    ctaWrap.innerHTML =
      `<button type="button" class="primary-link" id="viewSkillBtn"><span>View SKILL.md</span>${DOC_SVG}</button>` +
      `<button type="button" class="ghost-btn" id="copyUrlBtn">Copy URL</button>`;

    const viewBtn = document.getElementById('viewSkillBtn');
    viewBtn.addEventListener('click', () => openSkillModal(skill));
    viewBtn.addEventListener('mouseenter', () => {
      pulseCoreState('happy', 1000);
      lookAtElement(viewBtn);
    });

    const copyUrlBtn = document.getElementById('copyUrlBtn');
    copyUrlBtn.addEventListener('click', async () => {
      const fullUrl = new URL(skill.skillPath, window.location.href).href;
      await navigator.clipboard.writeText(fullUrl);
      copyUrlBtn.textContent = 'Copied URL!';
      setTimeout(() => {
        copyUrlBtn.textContent = 'Copy URL';
      }, 1500);
    });
  }

  function renderDots() {
    const dotsEl = document.getElementById('spotDots');
    if (!dotsEl) return;
    dotsEl.innerHTML = '';
    SKILLS.forEach((s) => {
      const matches = currentCategory === 'All' || s.category === currentCategory;
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className =
        'spot-dot' +
        (s.id === selectedId ? ' active' : '') +
        (!matches ? ' is-dimmed' : '');
      dot.title = `${s.name} (${s.category})`;
      dot.setAttribute('aria-label', `Select ${s.name}`);
      dot.addEventListener('click', () => selectSkill(s, false));
      dotsEl.appendChild(dot);
    });
  }

  function selectSkill(skill, spinCore) {
    selectedId = skill.id;
    nodeEntries.forEach((entry) => {
      const sel = entry.skill.id === selectedId;
      entry.el.classList.toggle('selected', sel);
      if (sel) {
        entry.el.setAttribute('aria-current', 'true');
        lookAtElement(entry.el);
      } else {
        entry.el.removeAttribute('aria-current');
      }
    });
    renderSpotlight(true);
    renderDots();
    pulseCoreState(skill.mood || 'happy', 1700);
    pulseBrandState(skill.mood || 'happy', 1500);
    coreEngine.nudgeKeystroke();
    brandEngine.nudgeKeystroke();
    if (spinCore) coreEngine.spinOnce(1);
    showCoreChat(`${skill.name} · ${skill.tier}`);
  }

  function getFilteredSkills() {
    if (currentCategory === 'All') return SKILLS;
    return SKILLS.filter((s) => s.category === currentCategory);
  }

  function stepSkill(delta) {
    const pool = getFilteredSkills();
    if (!pool.length) return;
    const idx = pool.findIndex((s) => s.id === selectedId);
    const base = idx === -1 ? 0 : idx;
    const next = (base + delta + pool.length) % pool.length;
    selectSkill(pool[next], false);
  }

  function renderFilters() {
    const row = document.getElementById('filterPills');
    row.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-pill' + (cat === currentCategory ? ' active' : '');
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        currentCategory = cat;
        const pool = getFilteredSkills();
        if (pool.length && !pool.some((s) => s.id === selectedId)) {
          selectedId = pool[0].id;
          renderSpotlight(true);
        }
        renderFilters();
        renderDots();
        nodeEntries.forEach((entry) => {
          const matches = currentCategory === 'All' || entry.skill.category === currentCategory;
          entry.el.classList.toggle('is-dimmed', !matches);
          entry.el.classList.toggle('selected', entry.skill.id === selectedId);
        });
        pulseCoreState('curious', 1000);
      });
      row.appendChild(btn);
    });
  }

  const orbitToggleBtn = document.getElementById('orbitToggleBtn');
  orbitToggleBtn.textContent = orbitPaused ? 'Resume Orbit' : 'Pause Orbit';
  orbitToggleBtn.addEventListener('click', () => {
    orbitPaused = !orbitPaused;
    orbitToggleBtn.textContent = orbitPaused ? 'Resume Orbit' : 'Pause Orbit';
    coreEngine.nudgeKeystroke();
  });

  function jumpRandom() {
    const pool = getFilteredSkills().filter((s) => s.id !== selectedId);
    const candidates = pool.length ? pool : getFilteredSkills();
    if (!candidates.length) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    cometBoost = 14;
    selectSkill(pick, true);
    pulseCoreState('celebrate', 1600);
  }

  document.getElementById('randomBtn').addEventListener('click', jumpRandom);
  document.getElementById('prevBtn').addEventListener('click', () => stepSkill(-1));
  document.getElementById('nextBtn').addEventListener('click', () => stepSkill(1));
  document.getElementById('replayIntroBtn').addEventListener('click', startIntro);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!skillModal.hidden) {
        closeSkillModal();
        return;
      }
      if (!introOverlay.classList.contains('is-hidden')) {
        finishIntro();
        return;
      }
    }
    if (!skillModal.hidden || !introOverlay.classList.contains('is-hidden')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') {
      stepSkill(1);
    } else if (e.key === 'ArrowLeft') {
      stepSkill(-1);
    } else if (e.key === 'r' || e.key === 'R') {
      jumpRandom();
    } else if (e.key === ' ') {
      if (document.activeElement === document.body) {
        e.preventDefault();
        triggerCoreTrick();
      }
    }
  });

  renderFilters();
  renderSpotlight(false);
  renderDots();
  buildOrbitNodes(false);
  startIntro();
})();
