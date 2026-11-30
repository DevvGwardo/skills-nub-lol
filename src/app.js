(function () {
  const SKILLS = window.NUB_SKILLS || [];
  const CATEGORIES = ['All', 'NubAgent', 'Design & Web', 'Video & Motion', 'Agents & Code'];
  const PAGE_SIZE = 6;

  const CAT_ICONS = {
    'NubAgent': '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    'Design & Web': '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',
    'Video & Motion': '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>',
    'Agents & Code': '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  };

  let activeCategory = 'All';
  let searchQuery = '';
  let currentPage = 0;

  const tabsEl = document.getElementById('archiveTabs');
  const pagerEl = document.getElementById('archivePager');
  const gridEl = document.getElementById('skillsGrid');
  const searchEl = document.getElementById('archiveSearch');

  const skillModal = document.getElementById('skillModal');
  const skillModalTitle = document.getElementById('skillModalTitle');
  const skillModalKicker = document.getElementById('skillModalKicker');
  const skillModalBody = document.getElementById('skillModalBody');
  const rawSkillLink = document.getElementById('rawSkillLink');
  const copySkillBtn = document.getElementById('copySkillBtn');
  let activeModalText = '';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function shortSentence(str) {
    const clean = String(str || '').replace(/\s+/g, ' ').trim();
    const first = clean.split(/(?<=[.!?])\s+/)[0] || clean;
    if (first.length <= 105) return first;
    return first.slice(0, 102).trimEnd() + '...';
  }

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
    } catch {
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
    copySkillBtn.textContent = 'Copied';
    setTimeout(() => {
      copySkillBtn.textContent = 'Copy SKILL.md';
    }, 1400);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !skillModal.hidden) {
      closeSkillModal();
    }
  });

  function renderTabs() {
    tabsEl.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const count = cat === 'All' ? SKILLS.length : SKILLS.filter((s) => s.category === cat).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = 'archive-tab' + (cat === activeCategory ? ' is-active' : '');
      btn.setAttribute('aria-selected', String(cat === activeCategory));
      btn.textContent = `${cat} (${count})`;
      btn.addEventListener('click', () => {
        activeCategory = cat;
        currentPage = 0;
        renderTabs();
        renderGrid();
      });
      tabsEl.appendChild(btn);
    });
  }

  function getFiltered() {
    const q = searchQuery.trim().toLowerCase();
    return SKILLS.filter((s) => {
      const catMatch = activeCategory === 'All' || s.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.desc.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }

  function renderPager(totalPages) {
    pagerEl.innerHTML = '';
    if (totalPages <= 1) return;

    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'btn btn--secondary';
    prev.textContent = 'Prev';
    prev.disabled = currentPage === 0;
    prev.addEventListener('click', () => {
      if (currentPage > 0) {
        currentPage -= 1;
        renderGrid();
      }
    });

    const label = document.createElement('span');
    label.className = 'pager-label';
    label.textContent = `${currentPage + 1} / ${totalPages}`;

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'btn btn--secondary';
    next.textContent = 'Next';
    next.disabled = currentPage >= totalPages - 1;
    next.addEventListener('click', () => {
      if (currentPage < totalPages - 1) {
        currentPage += 1;
        renderGrid();
      }
    });

    pagerEl.appendChild(prev);
    pagerEl.appendChild(label);
    pagerEl.appendChild(next);
  }

  function renderGrid() {
    const list = getFiltered();
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (currentPage >= totalPages) currentPage = totalPages - 1;
    renderPager(totalPages);

    const slice = list.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
    gridEl.innerHTML = '';

    if (!slice.length) {
      gridEl.innerHTML = '<p>No skills match that filter.</p>';
      return;
    }

    slice.forEach((skill) => {
      const card = document.createElement('article');
      card.className = 'skill-card';
      const icon = CAT_ICONS[skill.category] || CAT_ICONS['NubAgent'];
      card.innerHTML = `
        <div class="skill-card__visual panel panel--inset" data-cat="${escapeHtml(skill.category)}" role="img" aria-label="${escapeHtml(skill.category)} skill icon">
          <span class="skill-card__icon" aria-hidden="true">${icon}</span>
          <span class="skill-card__meta">${escapeHtml(skill.origin)} · ${skill.lines}L</span>
          <span class="skill-card__tier">${escapeHtml(skill.tier)}</span>
        </div>
        <h3 class="skill-card__title">${escapeHtml(skill.name)}</h3>
        <p class="skill-card__desc">${escapeHtml(shortSentence(skill.desc))}</p>
        <div class="skill-card__foot">
          <button type="button" class="btn btn--secondary" data-open>Read SKILL.md</button>
          <button type="button" class="skill-card__copy" data-copy>Copy URL</button>
        </div>
      `;

      card.querySelector('[data-open]').addEventListener('click', () => openSkillModal(skill));
      const copyBtn = card.querySelector('[data-copy]');
      copyBtn.addEventListener('click', async () => {
        const url = new URL(skill.skillPath, window.location.href).href;
        await navigator.clipboard.writeText(url);
        copyBtn.textContent = 'Copied URL';
        setTimeout(() => {
          copyBtn.textContent = 'Copy URL';
        }, 1400);
      });

      gridEl.appendChild(card);
    });
  }

  searchEl.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    currentPage = 0;
    renderGrid();
  });

  document.querySelectorAll('[data-filter-link]').forEach((link) => {
    link.addEventListener('click', () => {
      const cat = link.getAttribute('data-filter-link');
      if (CATEGORIES.includes(cat)) {
        activeCategory = cat;
        currentPage = 0;
        renderTabs();
        renderGrid();
      }
    });
  });

  renderTabs();
  renderGrid();
})();
