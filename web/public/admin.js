'use strict';

(function () {
  const state = {
    authenticated: false,
    activeTab: 'sources',
    sources: [],
    sourcesLoaded: false,
    sourceSort: { key: 'name', dir: 'asc' },
    researchHistory: [],
    plans: [],
    candidates: [],
    candidateCounts: { new: 0, approved: 0, dismissed: 0 },
    hunterIntegrations: { accesstrade: false, impact: false },
    selectedResearch: null,
    slugEditedManually: false,
  };

  const els = {
    authGate: document.getElementById('auth-gate'),
    workspace: document.getElementById('admin-workspace'),
    sessionBadge: document.getElementById('session-badge'),
    logoutBtn: document.getElementById('logout-btn'),
    loginForm: document.getElementById('login-form'),
    loginKeyInput: document.getElementById('login-key-input'),
    loginError: document.getElementById('login-error'),
    loginSubmitBtn: document.getElementById('login-submit-btn'),

    statSources: document.getElementById('stat-sources'),
    statLinked: document.getElementById('stat-linked'),
    statResearch: document.getElementById('stat-research'),
    statPlans: document.getElementById('stat-plans'),
    statCandidates: document.getElementById('stat-candidates'),
    hunterCountBadge: document.getElementById('hunter-count-badge'),

    tabBtns: Array.from(document.querySelectorAll('.tab-btn')),
    tabPanels: {
      sources: document.getElementById('tab-sources'),
      research: document.getElementById('tab-research'),
      plans: document.getElementById('tab-plans'),
      hunter: document.getElementById('tab-hunter'),
    },

    sourceSearch: document.getElementById('source-search'),
    toggleAddSourceBtn: document.getElementById('toggle-add-source-btn'),
    cancelAddSourceBtn: document.getElementById('cancel-add-source-btn'),
    addSourceWrap: document.getElementById('add-source-wrap'),
    addSourceForm: document.getElementById('add-source-form'),
    addSourceError: document.getElementById('add-source-error'),
    addSourceSubmit: document.getElementById('add-source-submit'),
    srcName: document.getElementById('src-name'),
    srcSlug: document.getElementById('src-slug'),
    srcCategory: document.getElementById('src-category'),
    srcTag: document.getElementById('src-tag'),
    srcProductUrl: document.getElementById('src-product-url'),
    srcAffUrl: document.getElementById('src-aff-url'),
    srcSignupUrl: document.getElementById('src-signup-url'),
    srcCommission: document.getElementById('src-commission'),
    srcAudience: document.getElementById('src-audience'),
    srcNotes: document.getElementById('src-notes'),
    sourcesGrid: document.getElementById('sources-grid'),
    sourcesCount: document.getElementById('sources-count'),
    sourceFilterCategory: document.getElementById('source-filter-category'),
    sourceFilterLink: document.getElementById('source-filter-link'),
    sourceSort: document.getElementById('source-sort'),

    researchForm: document.getElementById('research-form'),
    resSourceSelect: document.getElementById('res-source-select'),
    resExtraQuery: document.getElementById('res-extra-query'),
    resFocusAngle: document.getElementById('res-focus-angle'),
    resPlanCount: document.getElementById('res-plan-count'),
    resFormats: document.getElementById('res-formats'),
    runResearchBtn: document.getElementById('run-research-btn'),
    researchHistoryList: document.getElementById('research-history-list'),
    researchResultTitle: document.getElementById('research-result-title'),
    researchResultMeta: document.getElementById('research-result-meta'),
    researchContextBox: document.getElementById('research-context-box'),
    researchLinksList: document.getElementById('research-links-list'),
    researchExcerptBox: document.getElementById('research-excerpt-box'),

    planFilterSource: document.getElementById('plan-filter-source'),
    planFilterFormat: document.getElementById('plan-filter-format'),
    planFilterStatus: document.getElementById('plan-filter-status'),
    refreshPlansBtn: document.getElementById('refresh-plans-btn'),
    plansList: document.getElementById('plans-list'),

    huntTopicSelect: document.getElementById('hunt-topic-select'),
    huntCustomQuery: document.getElementById('hunt-custom-query'),
    candFilterStatus: document.getElementById('cand-filter-status'),
    runHuntBtn: document.getElementById('run-hunt-btn'),
    apiStatusPills: document.getElementById('api-status-pills'),
    candidatesGrid: document.getElementById('candidates-grid'),

    editModal: document.getElementById('edit-modal'),
    editModalClose: document.getElementById('edit-modal-close'),
    editCancelBtn: document.getElementById('edit-cancel-btn'),
    editForm: document.getElementById('edit-source-form'),
    editId: document.getElementById('edit-id'),
    editName: document.getElementById('edit-name'),
    editCategory: document.getElementById('edit-category'),
    editTag: document.getElementById('edit-tag'),
    editCommission: document.getElementById('edit-commission'),
    editProductUrl: document.getElementById('edit-product-url'),
    editSignupUrl: document.getElementById('edit-signup-url'),
    editAffUrl: document.getElementById('edit-aff-url'),
    editAudience: document.getElementById('edit-audience'),
    editNotes: document.getElementById('edit-notes'),
    editError: document.getElementById('edit-source-error'),
    editSaveBtn: document.getElementById('edit-save-btn'),

    toastRegion: document.getElementById('toast-region'),
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
  }

  function showToast(msg, isError = false) {
    const t = el('div', `toast ${isError ? 'is-err' : 'is-ok'}`, msg);
    els.toastRegion.appendChild(t);
    window.setTimeout(() => t.remove(), 4200);
  }

  async function copyText(text, btn, defaultLabel) {
    try {
      await navigator.clipboard.writeText(text);
      if (btn) {
        btn.textContent = 'Đã copy';
        window.setTimeout(() => {
          btn.textContent = defaultLabel;
        }, 1500);
      }
      showToast('Đã sao chép vào clipboard.');
    } catch {
      showToast('Trình duyệt không cho phép sao chép.', true);
    }
  }

  function slugify(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
  }

  function mapCategoryKey(category) {
    const c = String(category || '').toLowerCase();
    if (c.includes('forex') || c.includes('prop')) return 'forex';
    if (c.includes('crypto') || c.includes('quant')) return 'crypto';
    if (c.includes('ai') || c.includes('automation')) return 'ai';
    return 'infra';
  }

  function setActiveTab(tabName) {
    state.activeTab = tabName;
    for (const btn of els.tabBtns) {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    for (const [k, panel] of Object.entries(els.tabPanels)) {
      if (panel) panel.hidden = k !== tabName;
    }
  }

  async function apiJson(url, options = {}) {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      state.authenticated = false;
      renderAuthState();
      throw new Error('Phiên Admin đã hết hạn, vui lòng đăng nhập lại.');
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function renderAuthState() {
    els.authGate.hidden = state.authenticated;
    els.workspace.hidden = !state.authenticated;
    els.logoutBtn.hidden = !state.authenticated;
    if (state.authenticated) {
      els.sessionBadge.textContent = 'Admin Active';
      els.sessionBadge.classList.add('is-live');
    } else {
      els.sessionBadge.textContent = 'Chưa mở khóa';
      els.sessionBadge.classList.remove('is-live');
    }
  }

  function renderKpis() {
    const total = state.sources.length;
    const linked = state.sources.filter((s) => Boolean(s.affiliate_url)).length;
    const researchTotal = state.sources.reduce((acc, s) => acc + Number(s.research_count || 0), 0);
    els.statSources.textContent = String(total);
    els.statLinked.textContent = String(linked);
    els.statResearch.textContent = String(Math.max(researchTotal, state.researchHistory.length));
    els.statPlans.textContent = String(state.plans.length);
    const newCands = Number(state.candidateCounts?.new || 0);
    if (els.statCandidates) els.statCandidates.textContent = String(newCands);
    if (els.hunterCountBadge) els.hunterCountBadge.textContent = String(newCands);
  }

  function renderSourceDropdowns() {
    const prevResVal = els.resSourceSelect.value;
    const prevPlanVal = els.planFilterSource.value;

    const resOpts = state.sources.map((s) => {
      const opt = el('option', '', `${s.name} (/go/${s.slug})`);
      opt.value = String(s.id);
      return opt;
    });
    els.resSourceSelect.replaceChildren(...resOpts);
    if (prevResVal && state.sources.some((s) => String(s.id) === prevResVal)) {
      els.resSourceSelect.value = prevResVal;
    }

    const planOpts = [el('option', '', 'Tất cả nguồn Affiliate')];
    planOpts[0].value = '';
    for (const s of state.sources) {
      const opt = el('option', '', `${s.name} (${s.slug})`);
      opt.value = String(s.id);
      planOpts.push(opt);
    }
    els.planFilterSource.replaceChildren(...planOpts);
    if (prevPlanVal) els.planFilterSource.value = prevPlanVal;
  }

  function openEditModal(source) {
    els.editError.hidden = true;
    els.editId.value = String(source.id);
    els.editName.value = source.name || '';
    els.editCategory.value = source.category || 'AI & Automation';
    els.editTag.value = source.tag || '';
    els.editCommission.value = source.commission || '';
    els.editProductUrl.value = source.product_url || '';
    els.editSignupUrl.value = source.signup_url || '';
    els.editAffUrl.value = source.affiliate_url || '';
    els.editAudience.value = source.target_audience || '';
    els.editNotes.value = source.notes || '';
    editModalOpener = document.activeElement;
    els.editModal.hidden = false;
    els.editModal.setAttribute('aria-hidden', 'false');
    els.editName.focus();
  }

  let editModalOpener = null;

  function closeEditModal() {
    if (els.editModal.hidden) return;
    els.editModal.hidden = true;
    els.editModal.setAttribute('aria-hidden', 'true');
    const opener = editModalOpener;
    editModalOpener = null;
    if (opener && opener.isConnected && !opener.disabled) opener.focus();
  }

  document.addEventListener('keydown', (evt) => {
    if (els.editModal.hidden) return;
    if (evt.key === 'Escape') {
      evt.preventDefault();
      closeEditModal();
      return;
    }
    if (evt.key !== 'Tab') return;
    const focusable = Array.from(
      els.editModal.querySelectorAll('button, input, select, textarea, a[href]')
    ).filter((n) => !n.disabled && n.type !== 'hidden' && n.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!els.editModal.contains(document.activeElement)) {
      evt.preventDefault();
      first.focus();
    } else if (evt.shiftKey && document.activeElement === first) {
      evt.preventDefault();
      last.focus();
    } else if (!evt.shiftKey && document.activeElement === last) {
      evt.preventDefault();
      first.focus();
    }
  });

  const SOURCE_COLS = 8;

  function sourceStateRow(message) {
    const tr = el('tr', 'state-row');
    const td = el('td');
    td.setAttribute('colspan', String(SOURCE_COLS));
    td.appendChild(el('div', 'empty-box', message));
    tr.appendChild(td);
    return tr;
  }

  function cmpSource(key, dir) {
    const mul = dir === 'desc' ? -1 : 1;
    return (a, b) => {
      let x = a[key];
      let y = b[key];
      if (key === 'clicks' || key === 'plan_count') {
        x = Number(x || 0);
        y = Number(y || 0);
        return (x - y) * mul || String(a.name).localeCompare(String(b.name), 'vi');
      }
      x = String(x || '');
      y = String(y || '');
      // Empty values (e.g. never scanned) always sort as the lowest value.
      return x.localeCompare(y, 'vi', { numeric: true, sensitivity: 'base' }) * mul;
    };
  }

  function syncSortHeaders() {
    document.querySelectorAll('#sources-table th[data-sort]').forEach((th) => {
      const active = th.getAttribute('data-sort') === state.sourceSort.key;
      th.setAttribute('aria-sort', active ? (state.sourceSort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
    });
    const val = `${state.sourceSort.key}:${state.sourceSort.dir}`;
    const opt = Array.from(els.sourceSort.options).find((o) => o.value === val);
    els.sourceSort.value = opt ? val : '';
  }

  function renderSourcesGrid() {
    if (!state.sourcesLoaded) {
      els.sourcesGrid.replaceChildren(sourceStateRow('Đang tải danh sách nguồn Affiliate...'));
      return;
    }
    const q = (els.sourceSearch.value || '').trim().toLowerCase();
    const cat = els.sourceFilterCategory.value;
    const link = els.sourceFilterLink.value;
    const filtered = state.sources.filter((s) => {
      if (cat && s.category !== cat) return false;
      if (link === 'linked' && !s.affiliate_url) return false;
      if (link === 'missing' && s.affiliate_url) return false;
      if (!q) return true;
      const hay = `${s.name} ${s.slug} ${s.tag} ${s.category} ${s.commission}`.toLowerCase();
      return hay.includes(q);
    });
    filtered.sort(cmpSource(state.sourceSort.key, state.sourceSort.dir));
    syncSortHeaders();
    els.sourcesCount.textContent = `${filtered.length}/${state.sources.length} nguồn`;

    if (filtered.length === 0) {
      els.sourcesGrid.replaceChildren(
        sourceStateRow(
          state.sources.length === 0
            ? 'Chưa có nguồn Affiliate nào. Bấm "+ Thêm nguồn Affiliate mới" để bắt đầu.'
            : 'Không có nguồn Affiliate nào khớp bộ lọc / tìm kiếm.'
        )
      );
      return;
    }

    const rows = filtered.map((s) => {
      const tr = el('tr', 'source-row');
      tr.setAttribute('data-category', mapCategoryKey(s.category));
      const cell = (label, cls) => {
        const td = el('td', cls || '');
        td.setAttribute('data-label', label);
        tr.appendChild(td);
        return td;
      };

      const nameTd = cell('Nguồn / Đối tác', 'cell-name');
      nameTd.appendChild(el('strong', 'source-title', s.name));
      const sub = el('div', 'badges-row');
      sub.appendChild(el('span', 'pill pill-cyan', `/go/${s.slug}`));
      if (s.tag) sub.appendChild(el('span', 'pill', s.tag));
      nameTd.appendChild(sub);

      cell('Nhóm').appendChild(el('span', 'cat-dot', s.category || '—'));
      cell('Hoa hồng', 'cell-commission').textContent = s.commission || 'Chưa ghi hoa hồng';

      // Quick affiliate link save bar
      const linkTd = cell('Link Affiliate', 'cell-link');
      linkTd.appendChild(
        el('span', `pill ${s.affiliate_url ? 'pill-ok' : 'pill-pending'}`, s.affiliate_url ? 'Đã gắn link thật' : 'Chưa có link Aff')
      );
      const linkRow = el('div', 'quick-link-row');
      const linkInput = el('input', 'text-input');
      linkInput.setAttribute('type', 'url');
      linkInput.setAttribute('placeholder', 'Dán link https://...');
      linkInput.setAttribute('aria-label', `Link Affiliate của ${s.name}`);
      linkInput.value = s.affiliate_url || '';
      const saveLinkBtn = el('button', 'btn-secondary', 'Lưu link');
      saveLinkBtn.setAttribute('type', 'button');
      saveLinkBtn.addEventListener('click', async () => {
        saveLinkBtn.disabled = true;
        saveLinkBtn.textContent = 'Đang lưu...';
        try {
          await apiJson('/api/admin/sources/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: s.id, affiliate_url: linkInput.value.trim() }),
          });
          await reloadAll();
          showToast(`Đã lưu link Affiliate cho /go/${s.slug}`);
        } catch (err) {
          showToast(err.message, true);
        } finally {
          saveLinkBtn.disabled = false;
          saveLinkBtn.textContent = 'Lưu link';
        }
      });
      linkRow.appendChild(linkInput);
      linkRow.appendChild(saveLinkBtn);
      linkTd.appendChild(linkRow);

      cell('Clicks', 'num tabular').textContent = String(s.clicks || 0);
      cell('Plan', 'num tabular').textContent = String(s.plan_count || 0);
      cell('Quét lần cuối', 'tabular').textContent = s.last_scanned_at
        ? s.last_scanned_at.slice(0, 16).replace('T', ' ')
        : 'Chưa quét';

      // Actions
      const actions = cell('Thao tác', 'col-actions');
      const wrap = el('div', 'row-actions');

      const researchBtn = el('button', 'btn-primary', 'Quét + Lập Plan AI');
      researchBtn.setAttribute('type', 'button');
      researchBtn.addEventListener('click', () => {
        els.resSourceSelect.value = String(s.id);
        setActiveTab('research');
      });

      const editBtn = el('button', 'btn-ghost', 'Sửa');
      editBtn.setAttribute('type', 'button');
      editBtn.addEventListener('click', () => openEditModal(s));

      wrap.appendChild(researchBtn);
      wrap.appendChild(editBtn);

      if (s.signup_url) {
        const signupLink = el('a', 'btn-secondary', 'Lấy link Aff');
        signupLink.setAttribute('href', s.signup_url);
        signupLink.setAttribute('target', '_blank');
        signupLink.setAttribute('rel', 'noopener noreferrer');
        wrap.appendChild(signupLink);
      }

      const delBtn = el('button', 'btn-danger', 'Xóa');
      delBtn.setAttribute('type', 'button');
      delBtn.addEventListener('click', async () => {
        if (!window.confirm(`Xóa nguồn "${s.name}"? Hành động này không thể hoàn tác.`)) return;
        delBtn.disabled = true;
        try {
          await apiJson('/api/admin/sources/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: s.id }),
          });
          await reloadAll();
          showToast(`Đã xóa nguồn ${s.name}`);
        } catch (err) {
          showToast(err.message, true);
          delBtn.disabled = false;
        }
      });
      wrap.appendChild(delBtn);
      actions.appendChild(wrap);

      return tr;
    });

    els.sourcesGrid.replaceChildren(...rows);
  }

  function renderResearchView() {
    if (state.researchHistory.length === 0) {
      els.researchHistoryList.replaceChildren(el('div', 'muted-text', 'Chưa có lịch sử quét.'));
    } else {
      const histBtns = state.researchHistory.map((item) => {
        const btn = el(
          'button',
          'history-item-btn',
          `${item.source_name || item.slug} · ${String(item.created_at || '').slice(0, 16).replace('T', ' ')}`
        );
        btn.setAttribute('type', 'button');
        btn.addEventListener('click', () => {
          state.selectedResearch = item;
          renderResearchView();
        });
        return btn;
      });
      els.researchHistoryList.replaceChildren(...histBtns);
    }

    const active = state.selectedResearch || state.researchHistory[0] || null;
    if (!active) return;

    els.researchResultTitle.textContent = active.source_name ? `Context: ${active.source_name}` : 'Kết quả phân tích';
    els.researchResultMeta.textContent = active.created_at ? active.created_at.slice(0, 19).replace('T', ' ') : '';
    els.researchContextBox.textContent = active.context_summary || '';
    els.researchExcerptBox.textContent = active.page_excerpt || '(Không có trích đoạn trực tiếp từ trang đích)';

    const hits = Array.isArray(active.search_results) ? active.search_results : [];
    if (hits.length === 0) {
      els.researchLinksList.replaceChildren(el('div', 'muted-text', 'Không có kết quả WebSearch nào.'));
    } else {
      const hitNodes = hits.map((h) => {
        const box = el('div', 'search-hit');
        const top = el('div', 'search-hit-top');
        top.appendChild(el('span', 'pill pill-cyan', h.provider || 'Web'));
        const link = el('a', '', h.title || h.url);
        link.setAttribute('href', h.url);
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        top.appendChild(link);
        box.appendChild(top);
        if (h.snippet) box.appendChild(el('p', '', h.snippet));
        return box;
      });
      els.researchLinksList.replaceChildren(...hitNodes);
    }
  }

  function renderPlansList() {
    const srcFilter = els.planFilterSource.value;
    const fmtFilter = els.planFilterFormat.value;
    const statusFilter = els.planFilterStatus.value;

    const filtered = state.plans.filter((p) => {
      if (srcFilter && String(p.source_id) !== srcFilter) return false;
      if (fmtFilter && p.format !== fmtFilter) return false;
      if (statusFilter && p.status !== statusFilter) return false;
      return true;
    });

    if (filtered.length === 0) {
      els.plansList.replaceChildren(el('div', 'empty-box', 'Chưa có Plan nào phù hợp bộ lọc.'));
      return;
    }

    const cards = filtered.map((p) => {
      const card = el('article', 'plan-card');

      const top = el('div', 'plan-top');
      const left = el('div');
      const badges = el('div', 'badges-row');
      badges.appendChild(el('span', 'pill pill-cyan', p.plan_code));
      badges.appendChild(el('span', 'pill', p.source_name || p.slug));
      badges.appendChild(
        el(
          'span',
          'pill',
          p.format === 'video_cinema' ? 'Video Cinema Pro v2' : p.format === 'thread_series' ? 'Chuỗi Thread' : 'Bài viết'
        )
      );
      badges.appendChild(
        el(
          'span',
          `pill ${p.status === 'published' || p.status === 'queued_postiz' ? 'pill-ok' : 'pill-pending'}`,
          p.status
        )
      );
      left.appendChild(badges);
      left.appendChild(el('h3', 'plan-title', p.title));
      top.appendChild(left);
      top.appendChild(el('span', 'mono-dim', `/go/${p.slug}`));
      card.appendChild(top);

      card.appendChild(el('p', 'plan-hook', `Hook 1.8s: ${p.hook}`));
      if (p.angle) {
        card.appendChild(el('div', 'source-meta', `Góc khai thác: ${p.angle}`));
      }

      const outline = Array.isArray(p.outline) ? p.outline : [];
      if (outline.length > 0) {
        const ul = el('ul', 'plan-outline');
        for (const item of outline) {
          ul.appendChild(el('li', '', item));
        }
        card.appendChild(ul);
      }

      const drafts = el('div', 'drafts-grid');
      const capBox = el('div', 'draft-box');
      capBox.appendChild(el('span', 'mono-label', 'CAPTION ĐÃ GẮN LINK'));
      capBox.appendChild(el('div', 'draft-text', p.caption_draft || ''));
      const copyCapBtn = el('button', 'btn-secondary', 'Copy Caption');
      copyCapBtn.setAttribute('type', 'button');
      copyCapBtn.addEventListener('click', () => copyText(p.caption_draft || '', copyCapBtn, 'Copy Caption'));
      capBox.appendChild(copyCapBtn);

      const cmtBox = el('div', 'draft-box');
      cmtBox.appendChild(el('span', 'mono-label', 'BÌNH LUẬN GHIM GẮN LINK'));
      cmtBox.appendChild(el('div', 'draft-text', p.comment_draft || ''));
      const copyCmtBtn = el('button', 'btn-secondary', 'Copy Comment');
      copyCmtBtn.setAttribute('type', 'button');
      copyCmtBtn.addEventListener('click', () => copyText(p.comment_draft || '', copyCmtBtn, 'Copy Comment'));
      cmtBox.appendChild(copyCmtBtn);

      drafts.appendChild(capBox);
      drafts.appendChild(cmtBox);
      card.appendChild(drafts);

      const footer = el('div', 'plan-footer');
      const leftAct = el('div', 'actions-left');

      const produceBtn = el('button', 'btn-primary', 'Sản xuất Video 6 kênh');
      produceBtn.setAttribute('type', 'button');
      produceBtn.addEventListener('click', async () => {
        produceBtn.disabled = true;
        produceBtn.textContent = 'Đang gửi n8n...';
        try {
          const data = await apiJson('/api/admin/plans/produce', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ plan_id: p.id }),
          });
          showToast(data.message || 'Đã gửi lệnh render Cinema Pro v2 sang n8n.');
          await reloadAll();
        } catch (err) {
          showToast(err.message, true);
        } finally {
          produceBtn.disabled = false;
          produceBtn.textContent = 'Sản xuất Video 6 kênh';
        }
      });

      const statusSel = el('select', 'select-input status-select');
      for (const st of ['draft', 'rendering', 'queued_postiz', 'published']) {
        const opt = el('option', '', st);
        opt.value = st;
        statusSel.appendChild(opt);
      }
      statusSel.value = p.status || 'draft';
      statusSel.addEventListener('change', async () => {
        try {
          await apiJson('/api/admin/plans/status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: p.id, status: statusSel.value }),
          });
          showToast(`Đã đổi trạng thái ${p.plan_code} -> ${statusSel.value}`);
          await reloadAll();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      leftAct.appendChild(produceBtn);
      leftAct.appendChild(statusSel);

      const delBtn = el('button', 'btn-danger', 'Xóa Plan');
      delBtn.setAttribute('type', 'button');
      delBtn.addEventListener('click', async () => {
        delBtn.disabled = true;
        try {
          await apiJson('/api/admin/plans/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: p.id }),
          });
          showToast(`Đã xóa Plan ${p.plan_code}`);
          await reloadAll();
        } catch (err) {
          showToast(err.message, true);
          delBtn.disabled = false;
        }
      });

      footer.appendChild(leftAct);
      footer.appendChild(delBtn);
      card.appendChild(footer);

      return card;
    });

    els.plansList.replaceChildren(...cards);
  }

  async function reloadAll() {
    const [srcData, resData, planData, candData] = await Promise.all([
      apiJson('/api/admin/sources'),
      apiJson('/api/admin/research'),
      apiJson('/api/admin/plans'),
      apiJson('/api/admin/candidates'),
    ]);
    state.sources = srcData.sources || [];
    state.sourcesLoaded = true;
    state.researchHistory = resData.research || [];
    state.plans = planData.plans || [];
    state.candidates = candData.candidates || [];
    state.candidateCounts = candData.counts || { new: 0, approved: 0, dismissed: 0 };
    state.hunterIntegrations = candData.integrations || { accesstrade: false, impact: false };
    renderKpis();
    renderSourceDropdowns();
    renderSourcesGrid();
    renderResearchView();
    renderPlansList();
    renderHunterView();
  }

  function isSafeHttps(url) {
    return typeof url === 'string' && /^https:\/\/[^\s]+$/i.test(url.trim());
  }

  function renderHunterView() {
    if (!els.candidatesGrid) return;

    if (els.apiStatusPills) {
      const atOn = Boolean(state.hunterIntegrations?.accesstrade);
      const impOn = Boolean(state.hunterIntegrations?.impact);
      const atPill = el('span', `api-pill ${atOn ? 'is-connected' : ''}`, `ACCESSTRADE API: ${atOn ? 'Đã nối' : 'Chưa gắn token'}`);
      const impPill = el('span', `api-pill ${impOn ? 'is-connected' : ''}`, `Impact API: ${impOn ? 'Đã nối' : 'Chưa gắn SID'}`);
      els.apiStatusPills.replaceChildren(atPill, impPill);
    }

    const statusVal = els.candFilterStatus?.value || 'new';
    const filtered = state.candidates.filter((c) => statusVal === 'all' || c.status === statusVal);

    if (filtered.length === 0) {
      els.candidatesGrid.replaceChildren(
        el('div', 'empty-box', 'Không có kèo ứng viên nào ở trạng thái này. Bấm "Chạy săn kèo ngay" để hệ thống tìm kèo mới!')
      );
      return;
    }

    const cards = filtered.map((c) => {
      const card = el('article', `candidate-card ${c.status === 'approved' ? 'is-approved' : ''} ${c.status === 'dismissed' ? 'is-dismissed' : ''}`);

      const top = el('div', 'source-top');
      const titleWrap = el('div', '');
      titleWrap.append(
        el('div', 'mono-label', `${c.category} · /go/${c.slug}`),
        el('h3', '', c.name)
      );
      const badges = el('div', 'cand-badges');
      badges.append(
        el('span', 'score-pill tabular', `Fit ${c.fit_score}/10`),
        el('span', 'network-pill', c.network || 'Direct')
      );
      top.append(titleWrap, badges);

      const meta = el('div', 'source-meta');
      meta.append(
        el('span', 'meta-tag', c.commission || 'Recurring Share'),
        el('span', 'meta-tag', `Cookie: ${c.cookie_window || '30d'}`),
        el('span', 'meta-tag', `Nguồn: ${c.discovery_source || 'hunter'}`)
      );

      const reason = el('p', 'muted-text', c.niche_reason || '');

      const hookUl = el('ul', 'hook-list');
      const hooks = Array.isArray(c.video_hooks) ? c.video_hooks : [];
      for (const h of hooks) {
        hookUl.append(el('li', '', h));
      }

      const actionsTop = el('div', 'action-row');
      if (isSafeHttps(c.signup_url)) {
        const regLink = el('a', 'btn-primary btn-sm', '1. Mở trang đăng ký Aff');
        regLink.href = c.signup_url;
        regLink.target = '_blank';
        regLink.rel = 'noopener noreferrer';
        actionsTop.append(regLink);
      }
      if (isSafeHttps(c.product_url)) {
        const prodLink = el('a', 'btn-ghost btn-sm', 'Xem sản phẩm');
        prodLink.href = c.product_url;
        prodLink.target = '_blank';
        prodLink.rel = 'noopener noreferrer';
        actionsTop.append(prodLink);
      }
      if (c.pitch_en) {
        const copyEnBtn = el('button', 'btn-ghost btn-sm', '2. Copy Pitch EN');
        copyEnBtn.type = 'button';
        copyEnBtn.addEventListener('click', () => copyText(c.pitch_en, copyEnBtn, '2. Copy Pitch EN'));
        actionsTop.append(copyEnBtn);
      }
      if (c.pitch_vi) {
        const copyViBtn = el('button', 'btn-ghost btn-sm', 'Copy Pitch VI');
        copyViBtn.type = 'button';
        copyViBtn.addEventListener('click', () => copyText(c.pitch_vi, copyViBtn, 'Copy Pitch VI'));
        actionsTop.append(copyViBtn);
      }

      card.append(top, meta, reason);
      if (hooks.length > 0) card.append(hookUl);
      card.append(actionsTop);

      if (c.status !== 'approved') {
        const approveRow = el('div', 'approve-row');
        const linkInput = el('input', 'text-input mono-input');
        linkInput.type = 'url';
        linkInput.value = c.auto_aff_url || '';
        linkInput.placeholder = '3. Dán link Aff cá nhân (hoặc để trống nạp trước)...';

        const checkLabel = el('label', 'approve-check');
        const autoResChk = document.createElement('input');
        autoResChk.type = 'checkbox';
        autoResChk.checked = true;
        checkLabel.append(autoResChk, document.createTextNode('Tự quét & sinh 3 Plan AI'));

        const approveBtn = el('button', 'btn-emerald btn-sm', 'Duyệt & Nạp DB');
        approveBtn.type = 'button';
        approveBtn.addEventListener('click', async () => {
          approveBtn.disabled = true;
          approveBtn.textContent = autoResChk.checked ? 'Đang nạp & chạy Qwen4...' : 'Đang nạp...';
          try {
            const res = await apiJson('/api/admin/candidates/approve', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: c.id,
                affiliate_url: linkInput.value.trim(),
                auto_research: autoResChk.checked,
              }),
            });
            await reloadAll();
            const warn = res.research_warning ? ` (${res.research_warning})` : '';
            showToast(`Đã nạp ${c.name} vào /go/${c.slug} & tạo ${res.plans_created || 0} Plan.${warn}`);
          } catch (err) {
            showToast(err.message, true);
            approveBtn.disabled = false;
            approveBtn.textContent = 'Duyệt & Nạp DB';
          }
        });

        const dismissBtn = el('button', c.status === 'dismissed' ? 'btn-ghost btn-sm' : 'btn-danger btn-sm', c.status === 'dismissed' ? 'Khôi phục' : 'Bỏ qua');
        dismissBtn.type = 'button';
        dismissBtn.addEventListener('click', async () => {
          dismissBtn.disabled = true;
          try {
            await apiJson('/api/admin/candidates/dismiss', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: c.id,
                action: c.status === 'dismissed' ? 'restore' : 'dismiss',
              }),
            });
            await reloadAll();
            showToast(c.status === 'dismissed' ? `Đã khôi phục ${c.name}.` : `Đã bỏ qua ${c.name}.`);
          } catch (err) {
            showToast(err.message, true);
            dismissBtn.disabled = false;
          }
        });

        approveRow.append(linkInput, checkLabel, approveBtn, dismissBtn);
        card.append(approveRow);
      } else {
        const doneRow = el('div', 'action-row');
        doneRow.append(el('span', 'status-pill is-linked', `Đã nạp vào Nguồn /go/${c.slug}`));
        card.append(doneRow);
      }

      return card;
    });

    els.candidatesGrid.replaceChildren(...cards);
  }

  function getSafeNextPath() {
    try {
      const next = new URLSearchParams(window.location.search).get('next') || '';
      return next === '/plan' ? '/plan' : '';
    } catch {
      return '';
    }
  }

  async function bootstrap() {
    try {
      const r = await fetch('/api/admin/session');
      const d = await r.json();
      state.authenticated = Boolean(d && d.authenticated);
      if (state.authenticated && getSafeNextPath() === '/plan') {
        window.location.assign('/plan');
        return;
      }
      renderAuthState();
      if (state.authenticated) {
        await reloadAll();
      }
    } catch {
      renderAuthState();
    }
  }

  // Event bindings
  els.tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  });

  els.loginForm.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const apiKey = els.loginKeyInput.value.trim();
    if (!apiKey) return;
    els.loginSubmitBtn.disabled = true;
    els.loginSubmitBtn.textContent = 'Đang xác thực...';
    els.loginError.hidden = true;
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        els.loginError.textContent = json.error || 'Đăng nhập thất bại.';
        els.loginError.hidden = false;
        return;
      }
      state.authenticated = true;
      els.loginKeyInput.value = '';
      if (getSafeNextPath() === '/plan') {
        window.location.assign('/plan');
        return;
      }
      renderAuthState();
      await reloadAll();
      showToast('Đã mở khóa HHTech Admin Console.');
    } catch {
      els.loginError.textContent = 'Không thể kết nối máy chủ xác thực.';
      els.loginError.hidden = false;
    } finally {
      els.loginSubmitBtn.disabled = false;
      els.loginSubmitBtn.textContent = 'Mở khóa Admin Console';
    }
  });

  els.logoutBtn.addEventListener('click', async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } finally {
      window.location.reload();
    }
  });

  els.sourceSearch.addEventListener('input', renderSourcesGrid);
  els.sourceFilterCategory.addEventListener('change', renderSourcesGrid);
  els.sourceFilterLink.addEventListener('change', renderSourcesGrid);
  els.sourceSort.addEventListener('change', () => {
    const [key, dir] = els.sourceSort.value.split(':');
    state.sourceSort = { key, dir };
    renderSourcesGrid();
  });
  document.querySelectorAll('#sources-table th[data-sort] .th-sort').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.parentElement.getAttribute('data-sort');
      const dir = state.sourceSort.key === key && state.sourceSort.dir === 'asc' ? 'desc' : 'asc';
      state.sourceSort = { key, dir };
      renderSourcesGrid();
    });
  });
  els.toggleAddSourceBtn.addEventListener('click', () => {
    els.addSourceWrap.hidden = !els.addSourceWrap.hidden;
    state.slugEditedManually = false;
    els.addSourceError.hidden = true;
  });
  els.cancelAddSourceBtn.addEventListener('click', () => {
    els.addSourceWrap.hidden = true;
  });

  els.srcName.addEventListener('input', () => {
    if (!state.slugEditedManually) {
      els.srcSlug.value = slugify(els.srcName.value);
    }
  });
  els.srcSlug.addEventListener('input', () => {
    state.slugEditedManually = true;
  });

  els.addSourceForm.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    els.addSourceError.hidden = true;
    els.addSourceSubmit.disabled = true;
    els.addSourceSubmit.textContent = 'Đang lưu...';
    try {
      const payload = {
        name: els.srcName.value.trim(),
        slug: els.srcSlug.value.trim().toLowerCase(),
        category: els.srcCategory.value,
        tag: els.srcTag.value.trim() || 'AFF-Custom',
        product_url: els.srcProductUrl.value.trim(),
        affiliate_url: els.srcAffUrl.value.trim(),
        signup_url: els.srcSignupUrl.value.trim(),
        commission: els.srcCommission.value.trim(),
        target_audience: els.srcAudience.value.trim(),
        notes: els.srcNotes.value.trim(),
      };
      const data = await apiJson('/api/admin/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      els.addSourceForm.reset();
      els.addSourceWrap.hidden = true;
      await reloadAll();
      els.resSourceSelect.value = String(data.source.id);
      showToast(`Đã thêm nguồn /go/${data.source.slug} vào SQLite DB.`);
    } catch (err) {
      els.addSourceError.textContent = err.message;
      els.addSourceError.hidden = false;
    } finally {
      els.addSourceSubmit.disabled = false;
      els.addSourceSubmit.textContent = 'Lưu nguồn vào DB';
    }
  });

  els.researchForm.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const sourceId = Number(els.resSourceSelect.value);
    if (!sourceId) return;

    const fmtVal = els.resFormats.value;
    const formats =
      fmtVal === 'both' ? ['video_cinema', 'post_article'] : [fmtVal];

    els.runResearchBtn.disabled = true;
    els.runResearchBtn.textContent = 'Đang quét web & chạy Qwen4...';

    try {
      const data = await apiJson('/api/admin/sources/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_id: sourceId,
          extra_query: els.resExtraQuery.value.trim(),
          focus_angle: els.resFocusAngle.value.trim(),
          plan_count: Number(els.resPlanCount.value || 3),
          formats,
        }),
      });
      state.selectedResearch = data.research;
      await reloadAll();
      state.selectedResearch = data.research;
      renderResearchView();
      showToast(`Đã lưu Context & tạo ${data.plans.length} Plan bài viết/video mới.`);
    } catch (err) {
      showToast(err.message, true);
    } finally {
      els.runResearchBtn.disabled = false;
      els.runResearchBtn.textContent = 'Quét trang + WebSearch + Lập Plan AI';
    }
  });

  els.planFilterSource.addEventListener('change', renderPlansList);
  els.planFilterFormat.addEventListener('change', renderPlansList);
  els.planFilterStatus.addEventListener('change', renderPlansList);
  els.refreshPlansBtn.addEventListener('click', () => reloadAll().catch((e) => showToast(e.message, true)));

  if (els.candFilterStatus) {
    els.candFilterStatus.addEventListener('change', renderHunterView);
  }
  if (els.runHuntBtn) {
    els.runHuntBtn.addEventListener('click', async () => {
      els.runHuntBtn.disabled = true;
      els.runHuntBtn.textContent = 'Đang săn kèo (Affiliate.Watch + HN + Qwen4)...';
      try {
        const data = await apiJson('/api/admin/candidates/hunt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: els.huntTopicSelect?.value || 'all',
            custom_query: els.huntCustomQuery?.value?.trim() || '',
            max_results: 5,
          }),
        });
        await reloadAll();
        showToast(`Đã quét ${data.raw_hits} kết quả và thêm ${data.added_count} kèo mới vào hàng chờ.`);
      } catch (err) {
        showToast(err.message, true);
      } finally {
        els.runHuntBtn.disabled = false;
        els.runHuntBtn.textContent = 'Chạy săn kèo ngay';
      }
    });
  }

  els.editModalClose.addEventListener('click', closeEditModal);
  els.editCancelBtn.addEventListener('click', closeEditModal);
  els.editModal.addEventListener('click', (evt) => {
    if (evt.target === els.editModal) closeEditModal();
  });

  els.editForm.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    els.editError.hidden = true;
    els.editSaveBtn.disabled = true;
    els.editSaveBtn.textContent = 'Đang lưu...';
    try {
      await apiJson('/api/admin/sources/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: Number(els.editId.value),
          name: els.editName.value.trim(),
          category: els.editCategory.value,
          tag: els.editTag.value.trim(),
          commission: els.editCommission.value.trim(),
          product_url: els.editProductUrl.value.trim(),
          signup_url: els.editSignupUrl.value.trim(),
          affiliate_url: els.editAffUrl.value.trim(),
          target_audience: els.editAudience.value.trim(),
          notes: els.editNotes.value.trim(),
        }),
      });
      closeEditModal();
      await reloadAll();
      showToast('Đã cập nhật nguồn Affiliate.');
    } catch (err) {
      els.editError.textContent = err.message;
      els.editError.hidden = false;
    } finally {
      els.editSaveBtn.disabled = false;
      els.editSaveBtn.textContent = 'Lưu thay đổi';
    }
  });

  bootstrap();

  // CodexRUI-style cursor sheen on KPI cards (CSS vars --mx/--my)
  document.querySelectorAll('.kpi-mini').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%');
    });
  });
})();
