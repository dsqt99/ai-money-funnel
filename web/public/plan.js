'use strict';

(function () {
  const CHANNEL_LABELS = {
    facebook: 'Facebook · Ai Code AI',
    tiktok: 'TikTok · Ai kể chuyện',
    threads: 'Threads · ai.code.ai',
    youtube: 'YouTube · AI Code AI',
    x: 'X · AI Code AI',
    instagram: 'Instagram · Ai Code AI',
  };

  const state = {
    catalogData: null,
    authenticated: false,
    adminLinks: {},
    adminOverrides: {},
    clicksBySlug: {},
    totalClicks: 0,
    activeCategory: 'Tất cả',
    activeTag: 'Tất cả',
    searchQuery: '',
    utmChannel: 'youtube',
  };

  const els = {
    channelPills: document.getElementById('channel-pills'),
    channelsCount: document.getElementById('channels-count'),
    adminModeHint: document.getElementById('admin-mode-hint'),
    adminAuthBtn: document.getElementById('admin-auth-btn'),
    adminAuthLabel: document.getElementById('admin-auth-label'),
    kpiPartners: document.getElementById('kpi-partners'),
    kpiVideos: document.getElementById('kpi-videos'),
    kpiConfigured: document.getElementById('kpi-configured'),
    kpiClicks: document.getElementById('kpi-clicks'),
    kpiClicksSub: document.getElementById('kpi-clicks-sub'),
    categoryFilters: document.getElementById('category-filters'),
    catalogNotes: document.getElementById('catalog-notes'),
    catalogGrid: document.getElementById('catalog-grid'),
    tagFilters: document.getElementById('tag-filters'),
    searchInput: document.getElementById('search-input'),
    utmSelect: document.getElementById('utm-channel-select'),
    roadmapList: document.getElementById('roadmap-list'),
    adminModal: document.getElementById('admin-modal'),
    adminModalClose: document.getElementById('admin-modal-close'),
    adminCancelBtn: document.getElementById('admin-cancel-btn'),
    adminLoginForm: document.getElementById('admin-login-form'),
    adminKeyInput: document.getElementById('admin-key-input'),
    adminLoginError: document.getElementById('admin-login-error'),
    adminSubmitBtn: document.getElementById('admin-submit-btn'),
    toastRegion: document.getElementById('toast-region'),
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
  }

  function showToast(message, isError = false) {
    const toast = el('div', `toast ${isError ? 'is-err' : 'is-ok'}`, message);
    els.toastRegion.appendChild(toast);
    window.setTimeout(() => {
      toast.remove();
    }, 4200);
  }

  async function copyText(text, triggerBtn, originalText) {
    try {
      await navigator.clipboard.writeText(text);
      if (triggerBtn) {
        triggerBtn.textContent = 'Đã copy';
        window.setTimeout(() => {
          triggerBtn.textContent = originalText;
        }, 1600);
      }
      showToast(`Đã sao chép: ${text}`);
    } catch {
      showToast('Không thể truy cập clipboard trình duyệt.', true);
    }
  }

  function buildTrackedLink(plan, channelIdent) {
    const base = (state.catalogData && state.catalogData.base_funnel_url) || 'https://hhtech.cahy.io.vn';
    const slug = plan.slug;
    const pid = plan.plan_id;
    if (slug === 'starter_kit' || slug === 'b2b_setup') {
      const offer = slug === 'b2b_setup' ? 'b2b_setup' : 'starter_kit';
      return `${base}/?offer=${encodeURIComponent(offer)}&utm_source=${encodeURIComponent(channelIdent)}&utm_medium=video&utm_campaign=${encodeURIComponent(pid)}`;
    }
    return `${base}/go/${encodeURIComponent(slug)}?utm_source=${encodeURIComponent(channelIdent)}&utm_medium=video&utm_campaign=${encodeURIComponent(pid)}`;
  }

  function openAdminModal() {
    els.adminLoginError.hidden = true;
    els.adminLoginError.textContent = '';
    els.adminKeyInput.value = '';
    els.adminModal.hidden = false;
    els.adminModal.setAttribute('aria-hidden', 'false');
    els.adminKeyInput.focus();
  }

  function closeAdminModal() {
    els.adminModal.hidden = true;
    els.adminModal.setAttribute('aria-hidden', 'true');
  }

  function renderHeaderState() {
    if (state.authenticated) {
      els.adminAuthBtn.classList.add('is-unlocked');
      els.adminAuthLabel.textContent = 'Đã mở Admin · Đăng xuất';
      els.adminModeHint.textContent =
        'Admin đã mở khóa: bạn có thể dán trực tiếp link Affiliate từng đối tác, xem thống kê click và bấm Sản xuất Video sang 6 kênh Postiz.';
    } else {
      els.adminAuthBtn.classList.remove('is-unlocked');
      els.adminAuthLabel.textContent = 'Mở khóa Admin';
      els.adminModeHint.textContent =
        'Chế độ xem công khai. Bấm Mở khóa Admin bằng ADMIN_API_KEY để dán link Aff trực tiếp, xem lượt click và bấm sản xuất video.';
    }
  }

  function renderChannelsAndKpis() {
    const data = state.catalogData;
    if (!data) return;

    const channels = Array.isArray(data.connected_channels) ? data.connected_channels : [];
    els.channelsCount.textContent = `${channels.length} / 6 LIVE`;
    const pillNodes = channels.map((ch) => {
      const pill = el('span', 'channel-pill');
      const dot = el('span', 'channel-pill-dot');
      const label = el('span', '', CHANNEL_LABELS[ch] || ch);
      pill.appendChild(dot);
      pill.appendChild(label);
      return pill;
    });
    els.channelPills.replaceChildren(...pillNodes);

    const catalog = Array.isArray(data.catalog) ? data.catalog : [];
    const plans = Array.isArray(data.plans) ? data.plans : [];
    const configuredCount = catalog.filter((item) => item.configured).length;

    els.kpiPartners.textContent = String(catalog.length);
    els.kpiVideos.textContent = String(plans.length);
    els.kpiConfigured.textContent = `${configuredCount} / ${catalog.length}`;

    if (state.authenticated) {
      els.kpiClicks.textContent = String(state.totalClicks);
      els.kpiClicksSub.textContent = 'Tổng click /go/* đo được trên hệ thống';
    } else {
      els.kpiClicks.textContent = '--';
      els.kpiClicksSub.textContent = 'Mở khóa Admin để xem thống kê real-time';
    }
  }

  function renderCatalogNotes() {
    const notes = (state.catalogData && state.catalogData.notes) || [];
    const items = notes.map((txt) => el('div', '', txt));
    els.catalogNotes.replaceChildren(...items);
  }

  function renderCategoryFilters() {
    const catalog = (state.catalogData && state.catalogData.catalog) || [];
    const cats = ['Tất cả'];
    for (const item of catalog) {
      if (item.category && !cats.includes(item.category)) {
        cats.push(item.category);
      }
    }

    const buttons = cats.map((cat) => {
      const btn = el(
        'button',
        `filter-pill ${state.activeCategory === cat ? 'is-active' : ''}`,
        cat
      );
      btn.setAttribute('type', 'button');
      btn.addEventListener('click', () => {
        state.activeCategory = cat;
        renderCategoryFilters();
        renderCatalogGrid();
      });
      return btn;
    });
    els.categoryFilters.replaceChildren(...buttons);
  }

  async function saveAffiliateLink(slug, urlValue, inputEl, saveBtn, isReset) {
    const targetUrl = isReset ? '' : urlValue.trim();
    saveBtn.disabled = true;
    const prevText = saveBtn.textContent;
    saveBtn.textContent = 'Đang lưu...';
    try {
      const res = await fetch('/api/admin/aff-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, url: targetUrl }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (res.status === 401) {
          state.authenticated = false;
          renderHeaderState();
          openAdminModal();
        }
        showToast(json.error || 'Không thể lưu link Affiliate.', true);
        return;
      }
      state.adminLinks[slug] = json.url;
      if (json.overridden) {
        state.adminOverrides[slug] = json.url;
      } else {
        delete state.adminOverrides[slug];
      }
      const catalogItem = state.catalogData.catalog.find((c) => c.slug === slug);
      if (catalogItem) {
        catalogItem.configured = Boolean(json.overridden) || (json.url && json.url !== catalogItem.default_target_url);
      }
      if (inputEl && !isReset) inputEl.value = json.url;
      renderChannelsAndKpis();
      renderCatalogGrid();
      showToast(isReset ? `Đã đặt lại link mặc định cho /go/${slug}` : `Đã cập nhật link đích cho /go/${slug}`);
    } catch {
      showToast('Lỗi kết nối tới máy chủ khi lưu link.', true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = prevText;
    }
  }

  function mapCategoryKey(category) {
    const c = String(category || '').toLowerCase();
    if (c.includes('forex') || c.includes('prop')) return 'forex';
    if (c.includes('crypto') || c.includes('quant')) return 'crypto';
    if (c.includes('ai') || c.includes('automation')) return 'ai';
    return 'infra';
  }

  function renderCatalogGrid() {
    const catalog = (state.catalogData && state.catalogData.catalog) || [];
    const filtered = catalog.filter(
      (item) => state.activeCategory === 'Tất cả' || item.category === state.activeCategory
    );

    if (filtered.length === 0) {
      els.catalogGrid.replaceChildren(el('div', 'empty-state', 'Không có đối tác nào trong nhóm này.'));
      return;
    }

    const base = (state.catalogData && state.catalogData.base_funnel_url) || 'https://hhtech.cahy.io.vn';
    const cards = filtered.map((item) => {
      const card = el('article', 'partner-card');
      card.setAttribute('data-category', mapCategoryKey(item.category));

      // Top header
      const top = el('div', 'partner-top');
      const left = el('div');
      const badges = el('div', 'partner-badges');
      badges.appendChild(el('span', 'badge-pill badge-tier', item.tier));
      badges.appendChild(el('span', 'badge-pill', item.tag));
      badges.appendChild(
        el(
          'span',
          `badge-pill ${item.configured ? 'badge-status-ok' : 'badge-status-pending'}`,
          item.configured ? 'Đã gắn link thật' : 'Cần gắn link Aff'
        )
      );
      left.appendChild(badges);
      left.appendChild(el('h3', 'partner-name', item.name));

      const clicksCount = state.authenticated ? String(state.clicksBySlug[item.slug] || 0) : '--';
      const clickBadge = el('span', 'partner-clicks tabular', `${clicksCount} clicks`);
      top.appendChild(left);
      top.appendChild(clickBadge);
      card.appendChild(top);

      // Commission summary
      const comm = el('div', 'commission-box');
      comm.appendChild(el('div', 'commission-main', item.commission));
      comm.appendChild(
        el(
          'div',
          'commission-meta',
          `${item.payout_model} · Cookie: ${item.cookie_window} · Tiềm năng: ${item.est_monthly_vnd}`
        )
      );
      card.appendChild(comm);

      // Why high paying
      card.appendChild(el('p', 'partner-why', item.why_high_paying));

      // Where to get affiliate link
      const signupBox = el('div', 'signup-box');
      const signupRow = el('div', 'signup-row');
      signupRow.appendChild(el('span', 'mono-label', 'NƠI LẤY LINK AFF CHÍNH THỨC'));
      const signupLink = el('a', 'btn-signup', 'Mở trang lấy link Aff');
      signupLink.setAttribute('href', item.signup_url);
      signupLink.setAttribute('target', '_blank');
      signupLink.setAttribute('rel', 'noopener noreferrer');
      signupRow.appendChild(signupLink);
      signupBox.appendChild(signupRow);
      signupBox.appendChild(el('p', 'signup-steps', item.signup_steps));

      if (Array.isArray(item.alt_signup_urls) && item.alt_signup_urls.length > 0) {
        const altWrap = el('div', 'alt-links');
        for (const alt of item.alt_signup_urls) {
          const a = el('a', 'alt-link', `+ ${alt.label}`);
          a.setAttribute('href', alt.url);
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
          altWrap.appendChild(a);
        }
        signupBox.appendChild(altWrap);
      }
      card.appendChild(signupBox);

      // Redirect URL + Copy
      const shortUrl = `${base}/go/${item.slug}`;
      const redirectBar = el('div', 'redirect-bar');
      redirectBar.appendChild(el('span', 'redirect-code', shortUrl));
      const copyBtn = el('button', 'btn-secondary', 'Copy link /go');
      copyBtn.setAttribute('type', 'button');
      copyBtn.addEventListener('click', () => copyText(shortUrl, copyBtn, 'Copy link /go'));
      redirectBar.appendChild(copyBtn);
      card.appendChild(redirectBar);

      // Admin inline link editor (only when unlocked)
      if (state.authenticated) {
        const editor = el('div', 'admin-link-editor');
        const input = el('input', 'text-input');
        input.setAttribute('type', 'url');
        input.setAttribute('placeholder', `Dán link Affiliate ${item.slug} (https://...)`);
        input.setAttribute('aria-label', `Link Affiliate cho ${item.name}`);
        input.value = state.adminOverrides[item.slug] || state.adminLinks[item.slug] || '';

        const saveBtn = el('button', 'btn-primary', 'Lưu link');
        saveBtn.setAttribute('type', 'button');
        saveBtn.addEventListener('click', () =>
          saveAffiliateLink(item.slug, input.value, input, saveBtn, false)
        );

        editor.appendChild(input);
        editor.appendChild(saveBtn);

        if (state.adminOverrides[item.slug]) {
          const resetBtn = el('button', 'btn-ghost', 'Mặc định');
          resetBtn.setAttribute('type', 'button');
          resetBtn.addEventListener('click', () =>
            saveAffiliateLink(item.slug, '', input, resetBtn, true)
          );
          editor.appendChild(resetBtn);
        }

        card.appendChild(editor);
      }

      return card;
    });

    els.catalogGrid.replaceChildren(...cards);
  }

  function renderTagFilters() {
    const channels = (state.catalogData && state.catalogData.channels) || [];
    const tags = ['Tất cả', ...channels.map((c) => c.tag)];
    const btns = tags.map((tag) => {
      const btn = el('button', `filter-pill ${state.activeTag === tag ? 'is-active' : ''}`, tag);
      btn.setAttribute('type', 'button');
      btn.addEventListener('click', () => {
        state.activeTag = tag;
        renderTagFilters();
        renderRoadmapList();
      });
      return btn;
    });
    els.tagFilters.replaceChildren(...btns);
  }

  async function triggerVideoProduction(planId, btn) {
    if (!state.authenticated) {
      openAdminModal();
      showToast('Vui lòng mở khóa Admin trước khi kích hoạt render video.', true);
      return;
    }

    btn.disabled = true;
    const prevText = btn.textContent;
    btn.textContent = 'Đang gửi n8n...';
    try {
      const res = await fetch('/api/admin/trigger-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_id: planId }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (res.status === 401) {
          state.authenticated = false;
          renderHeaderState();
          openAdminModal();
        }
        showToast(json.error || 'Không thể gửi lệnh sản xuất video.', true);
        return;
      }
      showToast(json.message || `Đã kích hoạt sản xuất video ${planId}.`);
    } catch {
      showToast('Mất kết nối máy chủ khi gửi lệnh render.', true);
    } finally {
      btn.disabled = false;
      btn.textContent = prevText;
    }
  }

  function renderRoadmapList() {
    const plans = (state.catalogData && state.catalogData.plans) || [];
    const q = state.searchQuery.trim().toLowerCase();

    const filtered = plans.filter((p) => {
      if (state.activeTag !== 'Tất cả' && p.tag !== state.activeTag) return false;
      if (!q) return true;
      const haystack = `${p.plan_id} ${p.title} ${p.hook} ${p.tag} ${p.slug} ${p.goal}`.toLowerCase();
      return haystack.includes(q);
    });

    if (filtered.length === 0) {
      els.roadmapList.replaceChildren(el('div', 'empty-state', 'Không tìm thấy kịch bản video phù hợp bộ lọc.'));
      return;
    }

    const rows = filtered.map((p) => {
      const row = el('article', 'video-row');

      // Day + Plan ID
      const dayCol = el('div', 'video-day');
      dayCol.appendChild(el('span', 'day-num tabular', `Ngày ${p.day_offset}`));
      dayCol.appendChild(el('span', 'plan-id-code', p.plan_id));
      row.appendChild(dayCol);

      // Main title, hook & scene mix
      const mainCol = el('div', 'video-main');
      const meta = el('div', 'video-meta-row');
      meta.appendChild(el('span', 'badge-pill badge-tier', p.tag));
      meta.appendChild(el('span', 'badge-pill', p.badge));
      mainCol.appendChild(meta);
      mainCol.appendChild(el('h3', 'video-title', p.title));
      mainCol.appendChild(el('p', 'video-hook', `Hook 1.8s: ${p.hook}`));

      const chips = el('div', 'scene-chips');
      for (const sc of p.scene_mix || []) {
        chips.appendChild(el('span', 'scene-chip', sc));
      }
      mainCol.appendChild(chips);
      row.appendChild(mainCol);

      // UTM link + Goal
      const utmCol = el('div', 'video-utm');
      const utmLink = buildTrackedLink(p, state.utmChannel);
      utmCol.appendChild(el('div', 'utm-url', utmLink));
      utmCol.appendChild(el('div', 'video-goal', `Mục tiêu: ${p.goal}`));
      row.appendChild(utmCol);

      // Actions
      const actionsCol = el('div', 'video-actions');
      const copyUtmBtn = el('button', 'btn-secondary', 'Copy link UTM');
      copyUtmBtn.setAttribute('type', 'button');
      copyUtmBtn.addEventListener('click', () => copyText(utmLink, copyUtmBtn, 'Copy link UTM'));

      const produceBtn = el('button', 'btn-primary', 'Sản xuất Video');
      produceBtn.setAttribute('type', 'button');
      produceBtn.addEventListener('click', () => triggerVideoProduction(p.plan_id, produceBtn));

      actionsCol.appendChild(produceBtn);
      actionsCol.appendChild(copyUtmBtn);
      row.appendChild(actionsCol);

      return row;
    });

    els.roadmapList.replaceChildren(...rows);
  }

  async function loadAdminLinks() {
    if (!state.authenticated) return;
    try {
      const res = await fetch('/api/admin/aff-links');
      if (res.status === 401) {
        state.authenticated = false;
        renderHeaderState();
        return;
      }
      const json = await res.json();
      if (json.ok) {
        state.adminLinks = json.links || {};
        state.adminOverrides = json.overrides || {};
        state.clicksBySlug = json.clicksBySlug || {};
        state.totalClicks = Number(json.totalClicks || 0);
      }
    } catch {
      // keep existing state cleanly
    }
  }

  async function bootstrap() {
    try {
      const [catRes, sessRes] = await Promise.all([
        fetch('/api/plan-catalog'),
        fetch('/api/admin/session'),
      ]);
      if (catRes.status === 401) {
        window.location.assign('/admin?next=/plan');
        return;
      }
      const catJson = await catRes.json();
      const sessJson = await sessRes.json();

      if (catJson.ok) state.catalogData = catJson;
      state.authenticated = Boolean(sessJson && sessJson.authenticated);

      if (state.authenticated) {
        await loadAdminLinks();
      }

      renderHeaderState();
      renderChannelsAndKpis();
      renderCatalogNotes();
      renderCategoryFilters();
      renderCatalogGrid();
      renderTagFilters();
      renderRoadmapList();
    } catch {
      els.catalogGrid.replaceChildren(
        el('div', 'empty-state', 'Không thể tải dữ liệu kế hoạch Affiliate. Vui lòng tải lại trang.')
      );
    }
  }

  // Event listeners
  els.adminAuthBtn.addEventListener('click', async () => {
    if (!state.authenticated) {
      openAdminModal();
      return;
    }
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } finally {
      window.location.reload();
    }
  });

  els.adminModalClose.addEventListener('click', closeAdminModal);
  els.adminCancelBtn.addEventListener('click', closeAdminModal);
  els.adminModal.addEventListener('click', (evt) => {
    if (evt.target === els.adminModal) closeAdminModal();
  });

  els.adminLoginForm.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    const apiKey = els.adminKeyInput.value.trim();
    if (!apiKey) return;

    els.adminSubmitBtn.disabled = true;
    els.adminSubmitBtn.textContent = 'Đang xác thực...';
    els.adminLoginError.hidden = true;

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        els.adminLoginError.textContent = json.error || 'Đăng nhập thất bại.';
        els.adminLoginError.hidden = false;
        return;
      }
      state.authenticated = true;
      closeAdminModal();
      await loadAdminLinks();
      renderHeaderState();
      renderChannelsAndKpis();
      renderCatalogGrid();
      showToast('Đã mở khóa quyền Admin (HttpOnly Session 4 giờ).');
    } catch {
      els.adminLoginError.textContent = 'Không thể kết nối máy chủ xác thực.';
      els.adminLoginError.hidden = false;
    } finally {
      els.adminSubmitBtn.disabled = false;
      els.adminSubmitBtn.textContent = 'Xác nhận mở khóa';
    }
  });

  els.searchInput.addEventListener('input', (evt) => {
    state.searchQuery = evt.target.value || '';
    renderRoadmapList();
  });

  els.utmSelect.addEventListener('change', (evt) => {
    state.utmChannel = evt.target.value || 'youtube';
    renderRoadmapList();
  });

  bootstrap();
})();
