(function () {
  const { MascotEngine } = window.NubMascotEngine;
  const SKILLS = window.NUB_SKILLS || [];
  const CATEGORIES = ['All', 'NubAgent', 'Design & Web', 'Video & Motion', 'Agents & Code'];

  const CAT_ICONS = {
    'NubAgent': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    'Design & Web': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',
    'Video & Motion': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>',
    'Agents & Code': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  };

  const CAT_COLORS = {
    'NubAgent': '#2f7ed8',
    'Design & Web': '#d94680',
    'Video & Motion': '#0284c7',
    'Agents & Code': '#1d4ed8',
  };

  const SKILL_EDGES = [
    ['clone-site', 'dom-clone'],
    ['clone-site', 'shader-extract'],
    ['clone-site', 'remix-site'],
    ['awwwards', 'jury'],
    ['awwwards', 'ui-eval-loop'],
    ['design-taste-frontend', 'ui-eval-loop'],
    ['design-taste-frontend', 'nub-mascot'],
    ['hyperframes', 'hyperframes-cli'],
    ['hyperframes', 'hyperframes-registry'],
    ['hyperframes', 'media-use'],
    ['reverse-any-video', 'hyperframes'],
    ['style-sampling', 'hyperframes'],
    ['argon-pc-subagent', 'cua-driver'],
    ['code-review', 'no-comments'],
    ['code-review', 'poteto-mode'],
    ['blueprint', 'ui-eval-loop'],
    ['gemini-local-fs', 'code-review'],
  ];

  const CATEGORY_FALLBACKS = {
    'NubAgent': [
      { name: 'Inspect Context & State', sub: 'Verify environment & assets' },
      { name: 'Apply NubAgent Playbook', sub: 'Execute core skill rules' },
      { name: 'Visual & Functional QA', sub: 'Verify rendered output' },
    ],
    'Design & Web': [
      { name: 'Surface & Brand Recon', sub: 'Audit layout, tokens, & motion' },
      { name: 'Build & Style Layers', sub: 'Compose typography & components' },
      { name: 'Browser Visual Gate', sub: 'Check 1440 / 390 / 320' },
    ],
    'Video & Motion': [
      { name: 'Scaffold Timeline', sub: 'Define composition & FPS' },
      { name: 'Assemble Blocks & Media', sub: 'Registry blocks + audio mix' },
      { name: 'Render & Frame-Check', sub: 'Verify output frame by frame' },
    ],
    'Agents & Code': [
      { name: 'Bridge & Isolate', sub: 'Scope workspace or subagent' },
      { name: 'Execute Review / Edit', sub: 'Apply rules cleanly' },
      { name: 'Verify & Report', sub: 'Run checks before handoff' },
    ],
  };

  // Parse initial hash (#skill=...&tab=...)
  function readHash() {
    const h = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(h);
    return {
      skill: params.get('skill'),
      tab: params.get('tab'),
    };
  }
  const initHash = readHash();

  let activeCategory = 'All';
  let selectedId = (initHash.skill && SKILLS.some((s) => s.id === initHash.skill))
    ? initHash.skill
    : (SKILLS[0] ? SKILLS[0].id : null);
  let searchQuery = '';
  let activeTab = ['overview', 'graph', 'markdown', 'raw'].includes(initHash.tab) ? initHash.tab : 'overview';
  let installTarget = 'agents';
  const mdCache = new Map();
  const stackIds = new Set(['nub-mascot', 'design-taste-frontend', 'ui-eval-loop'].filter((id) => SKILLS.some((s) => s.id === id)));

  let cmdItems = [];
  let cmdIdx = 0;
  let simTimers = [];
  let currentSteps = [];

  function syncHash() {
    const next = `#skill=${encodeURIComponent(selectedId)}&tab=${encodeURIComponent(activeTab)}`;
    if (window.location.hash !== next) {
      history.replaceState(null, '', next);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function slugify(str) {
    return String(str).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  const toastEl = document.getElementById('osToast');
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 1800);
  }

  // 1) Interactive Sky Canvas
  const canvas = document.getElementById('skyCanvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let mouse = { x: -999, y: -999 };

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    particles = Array.from({ length: 36 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1.5 + Math.random() * 2.5,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      pink: Math.random() > 0.72,
    }));
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  function drawSky() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;

      const dx = mouse.x - p.x;
      const dy = mouse.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 140) {
        p.x -= dx * 0.004;
        p.y -= dy * 0.004;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.pink ? 'rgba(255, 192, 216, 0.65)' : 'rgba(107, 177, 255, 0.55)';
      ctx.fill();
    }
    requestAnimationFrame(drawSky);
  }
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    requestAnimationFrame(drawSky);
  }

  // 2) Live MascotEngine
  function padSvg(engine, px) {
    const svg = engine.getSvgElement();
    if (!svg) return;
    svg.style.overflow = 'visible';
    svg.style.width = `${px}px`;
    svg.style.height = `${px}px`;
    svg.style.pointerEvents = 'none';
  }

  const brandEngine = new MascotEngine(document.getElementById('brandMascotHost'), {
    px: 26, idPrefix: 'os-brand', seed: 19, state: 'idle', theme: 'light', palette: 'classic', orbs: false,
  });
  padSvg(brandEngine, 26);

  const coreHost = document.getElementById('coreMascotHost');
  const coreEngine = new MascotEngine(coreHost, {
    px: 50, idPrefix: 'os-core', seed: 7, state: 'idle', theme: 'light', palette: 'classic', orbs: true,
  });
  padSvg(coreEngine, 50);

  const speechEl = document.getElementById('mascotSpeech');
  const moodTagEl = document.getElementById('mascotMoodTag');
  let coreTimer = null;

  function reactMascot(state, tag, text, spin) {
    if (coreTimer) clearTimeout(coreTimer);
    coreEngine.setState(state);
    brandEngine.setState(state);
    if (spin) coreEngine.spinOnce(1);
    else coreEngine.nudgeKeystroke();
    moodTagEl.textContent = tag;
    speechEl.textContent = text;
    coreTimer = setTimeout(() => {
      coreEngine.setState('idle');
      brandEngine.setState('idle');
    }, 1600);
  }

  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    const r = coreHost.getBoundingClientRect();
    coreEngine.setLookTarget(
      Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 240)),
      Math.max(-1, Math.min(1, -(e.clientY - (r.top + r.height / 2)) / 220))
    );
  });

  document.getElementById('brandLockup').addEventListener('click', () => {
    brandEngine.spinOnce(1);
    reactMascot('happy', 'NubAgent', 'Click Preview Trace!', true);
  });

  document.getElementById('coreMascotCard').addEventListener('click', () => {
    reactMascot('celebrate', 'Ready', 'Try Skill Graph or Ctrl+K', true);
  });

  // 3) Markdown + Pipeline Extractor
  function parseFrontmatterAndBody(md) {
    const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (!m) return { fm: {}, body: md };
    const fm = {};
    const lines = m[1].split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
      if (!kv) continue;
      const key = kv[1];
      let val = kv[2].trim();
      if (val === '>-' || val === '|' || val === '') {
        const buf = [];
        while (i + 1 < lines.length && /^[ \t]+/.test(lines[i + 1])) {
          i++;
          buf.push(lines[i].trim());
        }
        val = buf.join(' ');
      }
      fm[key] = val.replace(/^["']|["']$/g, '');
    }
    return { fm, body: md.slice(m[0].length) };
  }

  function extractPipelineFromMd(md, skill) {
    const { body } = parseFrontmatterAndBody(md);
    const lines = body.split(/\r?\n/);
    const steps = [];
    for (let i = 0; i < lines.length; i++) {
      const h = lines[i].match(/^##\s+(.+)$/);
      if (!h) continue;
      const title = h[1].replace(/^\d+\.\s*/, '').trim();
      let sub = '';
      for (let j = i + 1; j < Math.min(lines.length, i + 8); j++) {
        const l = lines[j].trim();
        if (!l || l.startsWith('#') || l.startsWith('```') || l.startsWith('|')) continue;
        sub = l.replace(/^[-*]\s+/, '').replace(/[*_`]/g, '');
        break;
      }
      steps.push({
        name: title,
        sub: (sub || skill.category).replace(/:\s*$/, ''),
        anchor: `md-${slugify(h[1])}`,
      });
      if (steps.length >= 4) break;
    }
    if (steps.length >= 2) return steps;
    return (CATEGORY_FALLBACKS[skill.category] || CATEGORY_FALLBACKS['NubAgent']).map((st) => ({
      ...st,
      anchor: null,
    }));
  }

  function inlineMd(s) {
    return escapeHtml(s)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function renderMarkdown(md) {
    const { fm, body } = parseFrontmatterAndBody(md);
    let html = '';
    const fmEntries = Object.entries(fm).filter(([k, v]) => v && !k.startsWith('hooks'));
    if (fmEntries.length) {
      html += '<div class="md-fm">';
      for (const [k, v] of fmEntries.slice(0, 4)) {
        html += `<div class="md-fm-row"><span class="md-fm-key">${escapeHtml(k)}</span><span class="md-fm-val">${escapeHtml(v)}</span></div>`;
      }
      html += '</div>';
    }

    const lines = body.split(/\r?\n/);
    let inCode = false;
    let codeLang = '';
    let codeBuf = [];
    let listType = null;
    let tableRows = [];

    function flushList() { if (listType) { html += `</${listType}>`; listType = null; } }
    function flushTable() {
      if (!tableRows.length) return;
      html += '<table><thead><tr>';
      tableRows[0].forEach((cell) => { html += `<th>${inlineMd(cell)}</th>`; });
      html += '</tr></thead><tbody>';
      for (let r = 1; r < tableRows.length; r++) {
        if (tableRows[r].every((c) => /^[-:\s]+$/.test(c))) continue;
        html += '<tr>';
        tableRows[r].forEach((cell) => { html += `<td>${inlineMd(cell)}</td>`; });
        html += '</tr>';
      }
      html += '</tbody></table>';
      tableRows = [];
    }

    for (const line of lines) {
      if (line.startsWith('```')) {
        flushList(); flushTable();
        if (!inCode) { inCode = true; codeLang = line.slice(3).trim() || 'text'; codeBuf = []; }
        else {
          const codeText = codeBuf.join('\n');
          html += `<div class="md-code-wrap"><div class="md-code-bar"><span>${escapeHtml(codeLang)}</span><button type="button" class="copy-mini" data-copy-code="${escapeHtml(codeText)}">Copy</button></div><pre><code>${escapeHtml(codeText)}</code></pre></div>`;
          inCode = false;
        }
        continue;
      }
      if (inCode) { codeBuf.push(line); continue; }
      if (/^\|.*\|$/.test(line.trim())) {
        flushList();
        tableRows.push(line.trim().slice(1, -1).split('|').map((c) => c.trim()));
        continue;
      } else { flushTable(); }
      if (/^---+$/.test(line.trim())) { flushList(); html += '<hr />'; continue; }
      const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (hMatch) {
        flushList();
        const rawText = hMatch[2].trim();
        html += `<h${hMatch[1].length} id="md-${slugify(rawText)}">${inlineMd(rawText)}</h${hMatch[1].length}>`;
        continue;
      }
      if (line.startsWith('> ')) { flushList(); html += `<blockquote>${inlineMd(line.slice(2))}</blockquote>`; continue; }
      const ulMatch = line.match(/^[-*]\s+(.+)$/);
      if (ulMatch) { if (listType !== 'ul') { flushList(); html += '<ul>'; listType = 'ul'; } html += `<li>${inlineMd(ulMatch[1])}</li>`; continue; }
      const olMatch = line.match(/^\d+\.\s+(.+)$/);
      if (olMatch) { if (listType !== 'ol') { flushList(); html += '<ol>'; listType = 'ol'; } html += `<li>${inlineMd(olMatch[1])}</li>`; continue; }
      if (!line.trim()) { flushList(); continue; }
      flushList();
      html += `<p>${inlineMd(line)}</p>`;
    }
    flushList(); flushTable();
    return html;
  }

  // 4) Live Agent Run Simulator
  function clearSimulation() {
    simTimers.forEach((id) => clearTimeout(id));
    simTimers = [];
  }

  function resetSimulation(skill) {
    clearSimulation();
    const statusEl = document.getElementById('simStatus');
    const consoleEl = document.getElementById('simConsole');
    statusEl.className = 'sim-badge';
    statusEl.textContent = `${skill.headings || 0} sections · ${skill.codeBlocks || 0} blocks`;
    consoleEl.innerHTML = `<div class="sim-line sim-line--muted">Ready to trace ${escapeHtml(skill.name)} (${skill.bytes ? `${(skill.bytes / 1024).toFixed(1)} KB` : `${skill.lines} lines`})</div>`;
  }

  async function runSimulation() {
    const skill = SKILLS.find((s) => s.id === selectedId);
    if (!skill) return;
    clearSimulation();

    const statusEl = document.getElementById('simStatus');
    const consoleEl = document.getElementById('simConsole');
    statusEl.className = 'sim-badge is-running';
    statusEl.textContent = 'Tracing...';
    consoleEl.innerHTML = '';
    reactMascot('working', 'Tracing', `Loading ${skill.name}...`, false);

    const t0 = performance.now();
    const res = await fetch(skill.skillPath, { cache: 'no-store' });
    const rawText = await res.text();
    const fetchMs = Math.max(1, Math.round(performance.now() - t0));

    const events = [
      { cls: 'sim-line--muted', tag: 'prompt', msg: skill.trigger || `Apply ${skill.name}` },
      { cls: 'sim-line--tool', tag: `${fetchMs}ms`, msg: `GET ${skill.skillPath} (${rawText.length.toLocaleString()} chars · ~${skill.tokensEst || 0} tok)` },
    ];
    currentSteps.slice(0, 3).forEach((st, idx) => {
      events.push({
        cls: 'sim-line--tool',
        tag: `step ${idx + 1}`,
        msg: st.name,
      });
    });
    events.push({
      cls: 'sim-line--ok',
      tag: 'ready',
      msg: `${skill.name}/SKILL.md verified (${skill.lines} lines, ${skill.headings || 0} headings)`,
    });

    events.forEach((ev, idx) => {
      simTimers.push(
        setTimeout(() => {
          const line = document.createElement('div');
          line.className = `sim-line ${ev.cls}`;
          line.innerHTML = `<span class="sim-time">${escapeHtml(ev.tag)}</span><span>${escapeHtml(ev.msg)}</span>`;
          consoleEl.appendChild(line);
          consoleEl.scrollTop = consoleEl.scrollHeight;
          if (idx === events.length - 1) {
            statusEl.className = 'sim-badge is-done';
            statusEl.textContent = `Verified (${fetchMs}ms)`;
            reactMascot('celebrate', 'Verified', `${skill.name} ready!`, true);
          }
        }, idx * 240)
      );
    });
  }

  document.getElementById('simulateBtn').addEventListener('click', runSimulation);

  // 5) Interactive Skill Graph
  function renderSkillGraph() {
    const svg = document.getElementById('skillGraphSvg');
    if (!svg) return;
    const W = 860;
    const H = 440;
    const anchors = {
      'NubAgent': { cx: 220, cy: 130, rx: 110, ry: 68 },
      'Design & Web': { cx: 635, cy: 135, rx: 145, ry: 82 },
      'Video & Motion': { cx: 225, cy: 325, rx: 135, ry: 72 },
      'Agents & Code': { cx: 635, cy: 325, rx: 130, ry: 72 },
    };

    const grouped = {};
    SKILLS.forEach((s) => {
      grouped[s.category] = grouped[s.category] || [];
      grouped[s.category].push(s);
    });

    const pos = new Map();
    Object.entries(grouped).forEach(([cat, list]) => {
      const a = anchors[cat] || anchors['NubAgent'];
      list.forEach((s, i) => {
        const ang = -Math.PI / 2 + (i / list.length) * Math.PI * 2;
        pos.set(s.id, {
          x: a.cx + Math.cos(ang) * a.rx,
          y: a.cy + Math.sin(ang) * a.ry,
          skill: s,
        });
      });
    });

    let out = '';
    SKILL_EDGES.forEach(([a, b]) => {
      const pa = pos.get(a);
      const pb = pos.get(b);
      if (!pa || !pb) return;
      const hot = a === selectedId || b === selectedId;
      out += `<line class="graph-edge${hot ? ' is-hot' : ''}" data-a="${escapeHtml(a)}" data-b="${escapeHtml(b)}" x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}" />`;
    });

    pos.forEach(({ x, y, skill }) => {
      const color = CAT_COLORS[skill.category] || '#2f7ed8';
      const sel = skill.id === selectedId;
      out += `
        <g class="graph-node${sel ? ' is-selected' : ''}" data-node="${escapeHtml(skill.id)}" transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
          <circle r="${sel ? 14 : 11}" fill="${color}" stroke="#ffffff" stroke-width="2.5" />
          <text y="24" text-anchor="middle">${escapeHtml(skill.id)}</text>
        </g>`;
    });

    svg.innerHTML = out;
    svg.querySelectorAll('.graph-node').forEach((g) => {
      const id = g.getAttribute('data-node');
      g.addEventListener('mouseenter', () => {
        svg.querySelectorAll('.graph-edge').forEach((e) => {
          const hot = e.getAttribute('data-a') === id || e.getAttribute('data-b') === id;
          e.classList.toggle('is-hot', hot);
        });
      });
      g.addEventListener('click', () => {
        const s = SKILLS.find((x) => x.id === id);
        if (s) {
          selectSkill(s, true);
          renderSkillGraph();
        }
      });
    });
  }

  // 6) Multi-Skill Stack Builder
  function updateStackUI() {
    document.getElementById('stackCount').textContent = String(stackIds.size);
    const btn = document.getElementById('toggleStackBtn');
    const inStack = stackIds.has(selectedId);
    btn.textContent = inStack ? 'In Stack' : 'Add to Stack';
    btn.classList.toggle('is-in-stack', inStack);
  }

  function renderStackModal() {
    const chipsEl = document.getElementById('stackChips');
    const preEl = document.getElementById('stackCmdPre');
    const list = [...stackIds].map((id) => SKILLS.find((s) => s.id === id)).filter(Boolean);

    if (!list.length) {
      chipsEl.innerHTML = '<span class="ov-hint">No skills in your stack yet. Click "+ Add to Stack" on any skill.</span>';
      preEl.textContent = '# Add skills to generate a bulk install command';
      return;
    }

    chipsEl.innerHTML = list
      .map((s) => `<span class="stack-chip">${escapeHtml(s.name)} <button type="button" data-rm="${escapeHtml(s.id)}" aria-label="Remove ${escapeHtml(s.name)}"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></span>`)
      .join('');
    chipsEl.querySelectorAll('[data-rm]').forEach((b) => {
      b.addEventListener('click', () => {
        stackIds.delete(b.getAttribute('data-rm'));
        updateStackUI();
        renderStackModal();
      });
    });

    const lines = list.map((s) => {
      const url = new URL(s.skillPath, window.location.href).href;
      return `mkdir -p ~/.agents/skills/${s.id} && curl -fsSL ${url} -o ~/.agents/skills/${s.id}/SKILL.md`;
    });
    preEl.textContent = lines.join(' && \\\n');
  }

  const stackModal = document.getElementById('stackModal');
  document.getElementById('stackBtn').addEventListener('click', () => {
    renderStackModal();
    stackModal.hidden = false;
  });
  document.getElementById('closeStackBtn').addEventListener('click', () => { stackModal.hidden = true; });
  document.getElementById('stackBackdrop').addEventListener('click', () => { stackModal.hidden = true; });
  document.getElementById('copyStackCmdBtn').addEventListener('click', async () => {
    const text = document.getElementById('stackCmdPre').textContent;
    await navigator.clipboard.writeText(text);
    showToast(`Copied installer for ${stackIds.size} skills`);
  });
  document.getElementById('toggleStackBtn').addEventListener('click', () => {
    if (!selectedId) return;
    if (stackIds.has(selectedId)) {
      stackIds.delete(selectedId);
      showToast(`Removed ${selectedId} from Stack`);
    } else {
      stackIds.add(selectedId);
      showToast(`Added ${selectedId} to Stack (${stackIds.size})`);
    }
    updateStackUI();
  });

  // 7) Sidebar, Dock, and Inspector
  const packPillsEl = document.getElementById('packPills');
  const treeEl = document.getElementById('skillTree');
  const searchEl = document.getElementById('sidebarSearch');

  function getFiltered() {
    const q = searchQuery.trim().toLowerCase();
    return SKILLS.filter((s) => {
      if (activeCategory !== 'All' && s.category !== activeCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.desc.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }

  function renderPackPills() {
    packPillsEl.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pack-pill' + (cat === activeCategory ? ' is-active' : '');
      btn.textContent = cat;
      btn.addEventListener('click', () => setCategory(cat));
      packPillsEl.appendChild(btn);
    });
    document.querySelectorAll('[data-dock-cat]').forEach((d) => {
      d.classList.toggle('is-active', d.getAttribute('data-dock-cat') === activeCategory);
    });
  }

  function setCategory(cat) {
    activeCategory = cat;
    const pool = getFiltered();
    if (pool.length && !pool.some((s) => s.id === selectedId)) {
      selectedId = pool[0].id;
    }
    renderPackPills();
    renderTree();
    renderInspector();
  }

  function renderTree() {
    const list = getFiltered();
    treeEl.innerHTML = '';
    document.getElementById('winStatusText').textContent = `${list.length} of ${SKILLS.length} skills`;

    list.forEach((skill) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'option';
      btn.className = 'tree-item' + (skill.id === selectedId ? ' is-selected' : '');
      btn.setAttribute('aria-selected', String(skill.id === selectedId));
      const icon = CAT_ICONS[skill.category] || CAT_ICONS['NubAgent'];
      btn.innerHTML = `
        <span class="tree-item-art" data-cat="${escapeHtml(skill.category)}" aria-hidden="true">${icon}</span>
        <span class="tree-item-name">${escapeHtml(skill.name)}</span>
        <span class="tree-item-tier">${escapeHtml(skill.tier)}</span>
      `;
      btn.addEventListener('click', () => selectSkill(skill, true));
      treeEl.appendChild(btn);
    });
  }

  function getInstallCmd(skill) {
    const url = new URL(skill.skillPath, window.location.href).href;
    const dirMap = {
      agents: `~/.agents/skills/${skill.id}`,
      claude: `~/.claude/skills/${skill.id}`,
      nub: `~/.t3/userdata/.../config/skills/${skill.id}`,
    };
    const dir = dirMap[installTarget] || dirMap.agents;
    return `mkdir -p ${dir}\ncurl -fsSL ${url} \\\n  -o ${dir}/SKILL.md`;
  }

  async function loadSkillText(skill) {
    if (mdCache.has(skill.id)) return mdCache.get(skill.id);
    const res = await fetch(skill.skillPath);
    const text = await res.text();
    mdCache.set(skill.id, text);
    return text;
  }

  function switchTab(tabName) {
    activeTab = tabName;
    syncHash();
    document.querySelectorAll('.insp-tab').forEach((t) => {
      const on = t.getAttribute('data-tab') === activeTab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('.insp-panel').forEach((p) => {
      const on = p.id === `panel-${activeTab}`;
      p.hidden = !on;
      p.classList.toggle('is-active', on);
    });
    if (activeTab === 'graph') renderSkillGraph();
  }

  function renderPipelineSteps(steps) {
    currentSteps = steps;
    const flowEl = document.getElementById('pipelineFlow');
    flowEl.innerHTML = steps
      .map(
        (st, i) => `
      <button type="button" class="pipe-step" style="--i:${i}" ${st.anchor ? `data-anchor="${escapeHtml(st.anchor)}"` : ''}>
        <span class="pipe-num">${i + 1}</span>
        <span class="pipe-text">
          <span class="pipe-title">${escapeHtml(st.name)}</span>
          <span class="pipe-sub">${escapeHtml(st.sub)}</span>
        </span>
      </button>`
      )
      .join('');

    flowEl.querySelectorAll('[data-anchor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const anchor = btn.getAttribute('data-anchor');
        switchTab('markdown');
        const target = document.getElementById(anchor);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  async function renderInspector() {
    const skill = SKILLS.find((s) => s.id === selectedId) || SKILLS[0];
    if (!skill) return;

    syncHash();
    updateStackUI();
    resetSimulation(skill);

    document.getElementById('winPathSlug').textContent = skill.id;
    const inspArtEl = document.getElementById('inspArt');
    inspArtEl.setAttribute('data-cat', skill.category);
    inspArtEl.innerHTML = (CAT_ICONS[skill.category] || CAT_ICONS['NubAgent']).replace(/width="15" height="15"/g, 'width="24" height="24"');
    document.getElementById('inspTitle').textContent = skill.name;
    document.getElementById('inspDesc').textContent = skill.desc;
    document.getElementById('openRawLink').href = skill.skillPath;
    document.getElementById('rawMeta').textContent = `${skill.id}/SKILL.md · ${skill.lines} lines`;

    const catBadge = skill.category !== skill.origin
      ? `<span class="insp-badge">${escapeHtml(skill.category)}</span>`
      : '';
    document.getElementById('inspBadges').innerHTML = `
      <span class="insp-badge">${escapeHtml(skill.tier)}</span>
      <span class="insp-badge insp-badge--pink">${escapeHtml(skill.origin)}</span>
      ${catBadge}
      <span class="insp-badge">${skill.lines} lines</span>
      ${skill.tokensEst ? `<span class="insp-badge">~${skill.tokensEst.toLocaleString()} tok</span>` : ''}
    `;

    document.getElementById('promptBox').textContent = skill.trigger || `Use the ${skill.name} skill`;
    document.getElementById('installCmdPre').textContent = getInstallCmd(skill);
    const TAG_ICONS = {
      'Next.js': './assets/ui/icons/vercel.svg',
      'Worktrees': './assets/ui/icons/git.svg',
      'Git': './assets/ui/icons/git.svg',
      'GitHub': './assets/ui/icons/github.svg',
      'TypeScript': './assets/ui/icons/typescript.svg',
      'Node.js': './assets/ui/icons/nodejs.svg',
      'Markdown': './assets/ui/icons/md.svg',
    };
    document.getElementById('inspTags').innerHTML = skill.tags
      .map((t) => {
        const ico = TAG_ICONS[t];
        const img = ico ? `<img src="${ico}" width="13" height="13" alt="" aria-hidden="true" />` : '';
        return `<span class="insp-tag">${img}${escapeHtml(t)}</span>`;
      })
      .join('');

    const mdEl = document.getElementById('mdRender');
    const rawEl = document.getElementById('rawPre');
    mdEl.textContent = 'Loading SKILL.md...';
    rawEl.textContent = 'Loading SKILL.md...';

    try {
      const text = await loadSkillText(skill);
      if (selectedId === skill.id) {
        renderPipelineSteps(extractPipelineFromMd(text, skill));
        mdEl.innerHTML = renderMarkdown(text);
        rawEl.textContent = text;
        if (activeTab === 'graph') renderSkillGraph();

        mdEl.querySelectorAll('[data-copy-code]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            await navigator.clipboard.writeText(btn.getAttribute('data-copy-code'));
            btn.textContent = 'Copied!';
            showToast('Code block copied');
            setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
          });
        });
      }
    } catch {
      renderPipelineSteps((CATEGORY_FALLBACKS[skill.category] || CATEGORY_FALLBACKS['NubAgent']).map((st) => ({ ...st, anchor: null })));
      mdEl.textContent = `Could not load ${skill.skillPath}.`;
      rawEl.textContent = `Could not load ${skill.skillPath}.`;
    }
  }

  function selectSkill(skill, spin) {
    selectedId = skill.id;
    renderTree();
    renderInspector();
    reactMascot(skill.mood || 'happy', skill.tier, `Inspecting ${skill.name}`, spin);
  }

  document.querySelectorAll('.insp-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchTab(tab.getAttribute('data-tab')));
  });

  document.querySelectorAll('.target-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      installTarget = pill.getAttribute('data-target');
      document.querySelectorAll('.target-pill').forEach((p) => {
        p.classList.toggle('is-active', p.getAttribute('data-target') === installTarget);
      });
      const skill = SKILLS.find((s) => s.id === selectedId);
      if (skill) document.getElementById('installCmdPre').textContent = getInstallCmd(skill);
    });
  });

  function flashCopy(btn, label, toastMsg) {
    const prev = btn.textContent;
    btn.textContent = label;
    if (toastMsg) showToast(toastMsg);
    setTimeout(() => { btn.textContent = prev; }, 1400);
  }

  document.getElementById('copyPromptBtn').addEventListener('click', async (e) => {
    const skill = SKILLS.find((s) => s.id === selectedId);
    if (!skill) return;
    await navigator.clipboard.writeText(document.getElementById('promptBox').textContent);
    flashCopy(e.currentTarget, 'Copied', `Copied trigger for ${skill.name}`);
  });

  document.getElementById('copyUrlBtn').addEventListener('click', async (e) => {
    const skill = SKILLS.find((s) => s.id === selectedId);
    if (!skill) return;
    await navigator.clipboard.writeText(new URL(skill.skillPath, window.location.href).href);
    flashCopy(e.currentTarget, 'Copied', `Copied raw URL for ${skill.name}`);
  });

  document.getElementById('copyInstallBtn').addEventListener('click', async (e) => {
    const skill = SKILLS.find((s) => s.id === selectedId);
    if (!skill) return;
    await navigator.clipboard.writeText(getInstallCmd(skill));
    flashCopy(e.currentTarget, 'Copied', 'Install command copied');
  });

  document.getElementById('copyRawBtn').addEventListener('click', async (e) => {
    const skill = SKILLS.find((s) => s.id === selectedId);
    if (!skill) return;
    const text = await loadSkillText(skill);
    await navigator.clipboard.writeText(text);
    flashCopy(e.currentTarget, 'Copied', `${skill.name}/SKILL.md copied`);
  });

  document.querySelectorAll('[data-dock-cat]').forEach((d) => {
    d.addEventListener('click', () => setCategory(d.getAttribute('data-dock-cat')));
  });

  const dockEl = document.querySelector('.os-dock');
  let lastY = window.scrollY;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y > lastY && y > 120) dockEl.classList.add('is-hidden-scroll');
    else dockEl.classList.remove('is-hidden-scroll');
    lastY = y;
  }, { passive: true });

  function pickRandom() {
    const pool = getFiltered();
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    selectSkill(pick, true);
  }
  document.getElementById('randomSkillBtn').addEventListener('click', pickRandom);

  searchEl.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderTree();
  });

  // 8) Keyboard-Complete Cmd+K Palette
  const cmdModal = document.getElementById('cmdModal');
  const cmdInput = document.getElementById('cmdInput');
  const cmdResults = document.getElementById('cmdResults');

  function highlightMatch(text, q) {
    if (!q) return escapeHtml(text);
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return escapeHtml(text);
    return (
      escapeHtml(text.slice(0, idx)) +
      `<mark>${escapeHtml(text.slice(idx, idx + q.length))}</mark>` +
      escapeHtml(text.slice(idx + q.length))
    );
  }

  function openCmd() {
    cmdModal.hidden = false;
    cmdInput.value = '';
    cmdIdx = 0;
    renderCmdResults('');
    cmdInput.focus();
  }
  function closeCmd() { cmdModal.hidden = true; }

  function updateCmdSelection() {
    cmdResults.querySelectorAll('.cmd-row').forEach((row, idx) => {
      const active = idx === cmdIdx;
      row.classList.toggle('is-active', active);
      if (active) row.scrollIntoView({ block: 'nearest' });
    });
  }

  function renderCmdResults(q) {
    const query = q.trim().toLowerCase();
    const matchedSkills = SKILLS.filter(
      (s) =>
        !query ||
        s.name.toLowerCase().includes(query) ||
        s.category.toLowerCase().includes(query) ||
        s.tags.some((t) => t.toLowerCase().includes(query))
    );

    const actions = [
      { id: 'act-sim', label: 'Simulate Active Skill Run', meta: 'Action', run: () => runSimulation() },
      { id: 'act-graph', label: 'Open Skill Constellation Graph', meta: 'View', run: () => switchTab('graph') },
      { id: 'act-stack', label: `Open Stack Builder (${stackIds.size})`, meta: 'Bundle', run: () => document.getElementById('stackBtn').click() },
      { id: 'act-random', label: 'Surprise Me (Random Skill)', meta: 'Action · R', run: () => pickRandom() },
    ].filter((a) => !query || a.label.toLowerCase().includes(query));

    cmdItems = [];
    cmdResults.innerHTML = '';

    if (matchedSkills.length) {
      const grp = document.createElement('div');
      grp.className = 'cmd-group';
      grp.textContent = 'Skills';
      cmdResults.appendChild(grp);

      matchedSkills.slice(0, 10).forEach((s) => {
        const idx = cmdItems.length;
        const run = () => {
          closeCmd();
          if (activeCategory !== 'All' && s.category !== activeCategory) {
            activeCategory = 'All';
            renderPackPills();
          }
          selectSkill(s, true);
        };
        cmdItems.push(run);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cmd-row' + (idx === cmdIdx ? ' is-active' : '');
        btn.innerHTML = `<span class="cmd-row-name">${highlightMatch(s.name, q.trim())}</span><span class="cmd-row-cat">${escapeHtml(s.category)} · ${escapeHtml(s.tier)}</span>`;
        btn.addEventListener('mouseenter', () => { cmdIdx = idx; updateCmdSelection(); });
        btn.addEventListener('click', run);
        cmdResults.appendChild(btn);
      });
    }

    if (actions.length) {
      const grp = document.createElement('div');
      grp.className = 'cmd-group';
      grp.textContent = 'Quick Actions';
      cmdResults.appendChild(grp);

      actions.forEach((a) => {
        const idx = cmdItems.length;
        const run = () => { closeCmd(); a.run(); };
        cmdItems.push(run);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cmd-row' + (idx === cmdIdx ? ' is-active' : '');
        btn.innerHTML = `<span class="cmd-row-name">${highlightMatch(a.label, q.trim())}</span><span class="cmd-row-cat">${escapeHtml(a.meta)}</span>`;
        btn.addEventListener('mouseenter', () => { cmdIdx = idx; updateCmdSelection(); });
        btn.addEventListener('click', run);
        cmdResults.appendChild(btn);
      });
    }

    if (!cmdItems.length) {
      cmdResults.innerHTML = '<div class="cmd-empty">No matching skills or actions.</div>';
    } else if (cmdIdx >= cmdItems.length) {
      cmdIdx = 0;
      updateCmdSelection();
    }
  }

  document.getElementById('cmdTrigger').addEventListener('click', openCmd);
  document.getElementById('dockCmdBtn').addEventListener('click', openCmd);
  document.getElementById('cmdBackdrop').addEventListener('click', closeCmd);
  cmdInput.addEventListener('input', (e) => { cmdIdx = 0; renderCmdResults(e.target.value); });

  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdModal.hidden) openCmd();
      else closeCmd();
      return;
    }
    if (!stackModal.hidden && e.key === 'Escape') {
      stackModal.hidden = true;
      return;
    }
    if (!cmdModal.hidden) {
      if (e.key === 'Escape') closeCmd();
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (cmdItems.length) { cmdIdx = (cmdIdx + 1) % cmdItems.length; updateCmdSelection(); } }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (cmdItems.length) { cmdIdx = (cmdIdx - 1 + cmdItems.length) % cmdItems.length; updateCmdSelection(); } }
      else if (e.key === 'Enter') { e.preventDefault(); if (cmdItems[cmdIdx]) cmdItems[cmdIdx](); }
      return;
    }

    if (document.activeElement === searchEl) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const pool = getFiltered();
      if (!pool.length) return;
      const idx = pool.findIndex((s) => s.id === selectedId);
      const next = (idx + (e.key === 'ArrowDown' ? 1 : -1) + pool.length) % pool.length;
      selectSkill(pool[next], false);
    } else if (e.key === 'r' || e.key === 'R') {
      pickRandom();
    }
  });

  renderPackPills();
  renderTree();
  switchTab(activeTab);
  renderInspector();
})();
