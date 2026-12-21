'use strict';

(function () {
  const SAFE_GO_RE = /^\/go\/[a-z0-9-]+$/i;
  const SAFE_HTTPS_RE = /^https:\/\/[^\s]+$/i;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const LEGAL_COPY = {
    privacy: {
      title: 'Chính sách bảo mật',
      paragraphs: [
        'HHTech chỉ tiếp nhận họ tên, kênh liên hệ (Zalo, Telegram hoặc Email) và nội dung trao đổi do bạn chủ động gửi qua biểu mẫu hợp tác.',
        'Dữ liệu liên hệ chỉ phục vụ việc phản hồi tư vấn kỹ thuật và trao đổi đối tác, không chia sẻ cho bên thứ ba.',
      ],
    },
    terms: {
      title: 'Điều khoản sử dụng',
      paragraphs: [
        'Thông tin công cụ, quy trình tự động hóa và dữ liệu kỹ thuật trên trang web do HHTech tổng hợp nhằm mục đích tham khảo triển khai phần mềm.',
        'Các nền tảng đối tác bên ngoài tuân theo điều khoản dịch vụ riêng tại trang chủ của từng nhà cung cấp.',
      ],
    },
  };

  const ECO_LAYERS = [
    {
      img: '/assets/hero-engine.png',
      alt: 'Minh họa hệ thống điều phối dữ liệu và tín hiệu HHTech',
      title: 'Dữ liệu và tín hiệu thời gian thực',
      desc: 'Thu thập dữ liệu thị trường, kịch bản phân tích và luồng Webhook JSON chuẩn hóa.',
    },
    {
      img: '/assets/quant-studio.png',
      alt: 'Minh họa AI Agent và hệ thống giọng đọc HHTech',
      title: 'Mô hình AI và đóng gói Agent',
      desc: 'Đóng gói AI Agent, tổng hợp giọng đọc và tạo nội dung tự động đa ngôn ngữ.',
    },
    {
      img: '/assets/pipeline-core.png',
      alt: 'Minh họa điều phối quy trình tự động hóa đa kênh HHTech',
      title: 'Điều phối quy trình tự động 24/7',
      desc: 'Workflow tự động xử lý hàng đợi, chấm điểm ngữ cảnh và xuất bản đa nền tảng.',
    },
    {
      img: '/assets/hero-engine.png',
      alt: 'Minh họa hạ tầng Cloud và GPU hiệu năng cao HHTech',
      title: 'Hạ tầng Cloud và GPU độ trễ thấp',
      desc: 'Triển khai container, cơ sở dữ liệu và dịch vụ Python ổn định 24/7.',
    },
  ];

  const state = {
    products: [],
    categories: [],
    activeCategory: 'all',
    searchQuery: '',
    publicConfig: {},
  };

  const els = {
    mainNav: document.getElementById('main-nav'),
    navPillLens: document.getElementById('nav-pill-lens'),
    navItems: Array.from(document.querySelectorAll('#main-nav .nav-item')),
    navToggle: document.getElementById('nav-toggle'),
    mobileDrawer: document.getElementById('mobile-drawer'),
    drawerLinks: Array.from(document.querySelectorAll('.drawer-link')),
    stageTabs: Array.from(document.querySelectorAll('.stage-tab')),

    spotlightCount: document.getElementById('spotlight-count'),
    spotlightGrid: document.getElementById('spotlight-grid'),
    categoryFilters: document.getElementById('category-filters'),
    productSearch: document.getElementById('product-search'),
    productsGrid: document.getElementById('products-grid'),

    ecoLayers: Array.from(document.querySelectorAll('#ecosystem-layers .layer-card')),
    ecoPreviewImg: document.getElementById('eco-preview-img'),
    ecoPreviewTitle: document.getElementById('eco-preview-title'),
    ecoPreviewDesc: document.getElementById('eco-preview-desc'),

    contactChannels: document.getElementById('contact-channels'),
    footerBrand: document.getElementById('footer-brand'),
    footerContact: document.getElementById('footer-contact'),

    productDialog: document.getElementById('product-dialog'),
    pdClose: document.getElementById('pd-close'),
    pdBadge: document.getElementById('pd-badge'),
    pdTitle: document.getElementById('pd-title'),
    pdTagline: document.getElementById('pd-tagline'),
    pdDesc: document.getElementById('pd-desc'),
    pdHighlights: document.getElementById('pd-highlights'),
    pdGoLink: document.getElementById('pd-go-link'),
    pdCtaLabel: document.getElementById('pd-cta-label'),

    openContactBtn: document.getElementById('open-contact-btn'),
    contactDialog: document.getElementById('contact-dialog'),
    cdTitle: document.getElementById('cd-title'),
    cdClose: document.getElementById('cd-close'),
    contactForm: document.getElementById('contact-form'),
    contactSubmit: document.getElementById('contact-submit'),
    contactError: document.getElementById('contact-error'),
    contactSuccess: document.getElementById('contact-success'),

    legalDialog: document.getElementById('legal-dialog'),
    legalTitle: document.getElementById('legal-title'),
    legalBody: document.getElementById('legal-body'),
    legalClose: document.getElementById('legal-close'),
    legalBtns: Array.from(document.querySelectorAll('[data-open-dialog]')),
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
  }

  function createArrowBadge() {
    const wrap = el('span', 'btn-badge-circle');
    wrap.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.2');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M7 17L17 7M17 7H8M17 7V16');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    wrap.appendChild(svg);
    return wrap;
  }

  function buildTrackedGoUrl(goUrl, medium, slug) {
    if (!SAFE_GO_RE.test(goUrl || '')) return '#products';
    const params = new URLSearchParams({
      utm_source: 'hhtech_home',
      utm_medium: medium,
      utm_campaign: String(slug || '').slice(0, 32),
    });
    return `${goUrl}?${params.toString()}`;
  }

  function pulseHero3D() {
    window.dispatchEvent(new CustomEvent('hhtech:focus-product'));
  }

  function trackEvent(name, data) {
    try {
      if (window.umami && typeof window.umami.track === 'function') {
        window.umami.track(name, data);
      }
    } catch {
      // ignore analytics errors
    }
  }

  // CodexRUI-inspired Sliding Pill Lens for Top Navigation
  function positionNavLens(target) {
    if (!els.navPillLens || !els.mainNav || !target) return;
    const navRect = els.mainNav.getBoundingClientRect();
    const itemRect = target.getBoundingClientRect();
    const offsetX = itemRect.left - navRect.left;
    els.navPillLens.style.width = `${Math.round(itemRect.width)}px`;
    els.navPillLens.style.transform = `translateX(${Math.round(offsetX)}px)`;
    els.navPillLens.style.opacity = '1';
  }

  if (els.navItems.length > 0) {
    const activeInitial = els.navItems.find((i) => i.classList.contains('is-active')) || els.navItems[0];
    requestAnimationFrame(() => positionNavLens(activeInitial));
    for (const item of els.navItems) {
      item.addEventListener('pointerenter', () => positionNavLens(item));
      item.addEventListener('click', () => {
        for (const n of els.navItems) n.classList.remove('is-active');
        item.classList.add('is-active');
        positionNavLens(item);
      });
    }
    if (els.mainNav) {
      els.mainNav.addEventListener('pointerleave', () => {
        const cur = els.navItems.find((i) => i.classList.contains('is-active')) || els.navItems[0];
        positionNavLens(cur);
      });
    }
  }

  // Hero 3D Mode Dock Switcher
  for (const tab of els.stageTabs) {
    tab.addEventListener('click', () => {
      for (const t of els.stageTabs) {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      window.dispatchEvent(new CustomEvent('hhtech:mode', { detail: { mode: tab.dataset.mode } }));
    });
  }

  // Interactive 4-Layer Architecture Switcher
  for (const btn of els.ecoLayers) {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.layer || 0);
      const spec = ECO_LAYERS[idx];
      if (!spec) return;
      for (const b of els.ecoLayers) {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      if (els.ecoPreviewImg) {
        els.ecoPreviewImg.src = spec.img;
        els.ecoPreviewImg.alt = spec.alt;
      }
      if (els.ecoPreviewTitle) els.ecoPreviewTitle.textContent = spec.title;
      if (els.ecoPreviewDesc) els.ecoPreviewDesc.textContent = spec.desc;
      pulseHero3D();
    });
  }

  // Cursor Specular Sheen & 3D Perspective Tilt
  function attachCardPhysics(card) {
    if (reducedMotion) return;
    let rafId = 0;
    card.addEventListener('pointermove', (evt) => {
      const rect = card.getBoundingClientRect();
      const x = evt.clientX - rect.left;
      const y = evt.clientY - rect.top;
      const px = x / Math.max(1, rect.width) - 0.5;
      const py = y / Math.max(1, rect.height) - 0.5;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        card.style.setProperty('--mx', `${Math.round(x)}px`);
        card.style.setProperty('--my', `${Math.round(y)}px`);
        card.style.transform = `perspective(960px) rotateX(${(-py * 5.2).toFixed(2)}deg) rotateY(${(px * 6.0).toFixed(2)}deg) translateY(-3px)`;
      });
    });
    card.addEventListener('pointerleave', () => {
      if (rafId) cancelAnimationFrame(rafId);
      card.style.transform = '';
    });
    card.addEventListener('pointerenter', pulseHero3D);
  }

  function openProductModal(product) {
    els.pdBadge.textContent = product.perk_badge || 'Đề xuất bởi HHTech';
    els.pdTitle.textContent = product.display_name || product.slug;
    els.pdTagline.textContent = product.tagline || '';
    els.pdDesc.textContent = product.description || '';
    const items = (product.highlights || []).map((txt) => el('li', '', txt));
    els.pdHighlights.replaceChildren(...items);
    els.pdCtaLabel.textContent = product.cta_text || 'Trải nghiệm ngay';
    els.pdGoLink.href = buildTrackedGoUrl(product.go_url, 'quickview', product.slug);
    trackEvent('product_quickview', { slug: String(product.slug || '') });
    if (typeof els.productDialog.showModal === 'function') {
      els.productDialog.showModal();
    }
  }

  function createProductCard(product, isSpotlight) {
    const card = el('article', isSpotlight ? 'spotlight-card' : 'product-card');

    const topBlock = el('div', '');
    const metaRow = el('div', 'card-meta-row');
    metaRow.append(
      el('span', 'badge-chip', product.perk_badge || 'Khuyên dùng bởi HHTech'),
      el('span', 'category-chip', product.use_case || product.category)
    );

    const title = el('h3', 'card-title', product.display_name);
    const tagline = el('p', 'card-tagline', product.tagline);
    topBlock.append(metaRow, title, tagline);

    if (isSpotlight && product.description) {
      topBlock.append(el('p', 'card-desc-inline', product.description));
    }

    const list = el('ul', 'card-highlights');
    for (const h of (product.highlights || []).slice(0, 3)) {
      list.append(el('li', '', h));
    }

    const actions = el('div', 'card-actions');
    const goLink = el('a', 'btn-primary btn-card-primary', '');
    goLink.href = buildTrackedGoUrl(product.go_url, isSpotlight ? 'spotlight' : 'catalog', product.slug);
    goLink.target = '_blank';
    goLink.rel = 'noopener noreferrer';
    goLink.append(el('span', '', product.cta_text || 'Trải nghiệm ngay'), createArrowBadge());

    const infoBtn = el('button', 'btn-card-ghost', 'Chi tiết');
    infoBtn.type = 'button';
    infoBtn.addEventListener('click', () => openProductModal(product));

    actions.append(goLink, infoBtn);
    card.append(topBlock, list, actions);
    attachCardPhysics(card);
    return card;
  }

  function renderSpotlight() {
    const featured = state.products.filter((p) => p.featured).slice(0, 3);
    const list = featured.length >= 3 ? featured : state.products.slice(0, 3);
    els.spotlightCount.textContent = `${state.products.length} đối tác chính thức`;
    els.spotlightGrid.dataset.count = String(list.length);

    if (list.length === 0) {
      els.spotlightGrid.replaceChildren(el('div', 'empty-state', 'Chưa có sản phẩm đối tác nào được gắn link chính thức.'));
      return;
    }
    els.spotlightGrid.replaceChildren(...list.map((p) => createProductCard(p, true)));
  }

  function renderCategoryFilters() {
    const cats = ['all', ...state.categories];
    const buttons = cats.map((cat) => {
      const btn = el(
        'button',
        `filter-pill ${state.activeCategory === cat ? 'is-active' : ''}`,
        cat === 'all' ? 'Tất cả' : cat
      );
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', state.activeCategory === cat ? 'true' : 'false');
      btn.addEventListener('click', () => {
        state.activeCategory = cat;
        pulseHero3D();
        renderCategoryFilters();
        renderProductsGrid();
      });
      return btn;
    });
    els.categoryFilters.replaceChildren(...buttons);
  }

  function renderProductsGrid() {
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.products.filter((p) => {
      if (state.activeCategory !== 'all' && p.category !== state.activeCategory) return false;
      if (!q) return true;
      const hay = `${p.display_name} ${p.category} ${p.tagline} ${p.description} ${p.use_case} ${(p.highlights || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
    els.productsGrid.dataset.count = String(filtered.length);

    if (filtered.length === 0) {
      els.productsGrid.replaceChildren(
        el('div', 'empty-state', 'Không tìm thấy sản phẩm phù hợp với bộ lọc hiện tại.')
      );
      return;
    }
    els.productsGrid.replaceChildren(...filtered.map((p) => createProductCard(p, false)));
  }

  function renderLeadSuccess(json, type) {
    const cfg = state.publicConfig || {};
    const lines = [json.message || `Đã ghi nhận yêu cầu (${json.orderCode}). Đội ngũ HHTech sẽ liên hệ sớm nhất.`];
    if (json.orderCode) lines.push(`Mã đơn: ${json.orderCode}`);
    if (type === 'starter_kit') {
      if (cfg.bankAccount) {
        lines.push(
          `Chuyển khoản: ${cfg.bankName || 'Ngân hàng'} · STK ${cfg.bankAccount}${cfg.bankOwner ? ` · ${cfg.bankOwner}` : ''}`,
          `Nội dung chuyển khoản: ${json.orderCode}`
        );
      } else {
        lines.push('HHTech sẽ liên hệ qua Zalo/Telegram để hướng dẫn thanh toán.');
      }
    }
    els.contactSuccess.replaceChildren(...lines.map((l) => el('span', 'success-line', l)));
    if (type === 'lead_magnet') {
      const url = SAFE_HTTPS_RE.test(cfg.leadMagnetUrl || '') ? cfg.leadMagnetUrl : cfg.telegramGroupUrl;
      if (SAFE_HTTPS_RE.test(url || '')) {
        const a = el('a', 'btn-link', 'Mở link nhận template');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        els.contactSuccess.append(a);
      } else {
        els.contactSuccess.append(el('span', 'success-line', 'HHTech sẽ gửi qua Zalo/Telegram.'));
      }
    }
    els.contactSuccess.hidden = false;
  }

  function renderPublicConfig(cfg) {
    state.publicConfig = cfg || {};
    const brand = cfg.brandName || 'HHTech';
    if (els.footerBrand) {
      els.footerBrand.textContent = `${brand}: AI Automation và Quant Engineering Labs.`;
    }

    const contactNodes = [];
    const footerParts = [];
    if (cfg.zaloContact) {
      contactNodes.push(el('span', 'platform-chip', `Zalo: ${cfg.zaloContact}`));
      footerParts.push(`Zalo ${cfg.zaloContact}`);
    }
    if (SAFE_HTTPS_RE.test(cfg.telegramGroupUrl || '')) {
      const tgLink = el('a', 'btn-link', 'Kênh Telegram HHTech');
      tgLink.href = cfg.telegramGroupUrl;
      tgLink.target = '_blank';
      tgLink.rel = 'noopener noreferrer';
      contactNodes.push(tgLink);
    }
    if (els.contactChannels) els.contactChannels.replaceChildren(...contactNodes);
    if (els.footerContact) els.footerContact.textContent = footerParts.join(' ');
    const priceEl = document.getElementById('price-starter');
    if (priceEl && cfg.starterKitPrice) priceEl.textContent = cfg.starterKitPrice;
  }

  async function bootstrap() {
    try {
      const [prodRes, cfgRes] = await Promise.all([
        fetch('/api/public-products'),
        fetch('/api/public-config'),
      ]);
      const prodJson = await prodRes.json().catch(() => ({}));
      const cfgJson = await cfgRes.json().catch(() => ({}));

      if (prodRes.ok && prodJson.ok) {
        state.products = Array.isArray(prodJson.products) ? prodJson.products : [];
        state.categories = Array.isArray(prodJson.categories) ? prodJson.categories : [];
        renderSpotlight();
        renderCategoryFilters();
        renderProductsGrid();
      } else {
        els.spotlightGrid.replaceChildren(el('div', 'empty-state', 'Không thể tải danh mục đối tác lúc này.'));
        els.productsGrid.replaceChildren(el('div', 'empty-state', 'Vui lòng tải lại trang để thử lại.'));
      }

      if (cfgRes.ok) renderPublicConfig(cfgJson);
    } catch {
      els.spotlightGrid.replaceChildren(el('div', 'empty-state', 'Không thể kết nối máy chủ danh mục đối tác.'));
      els.productsGrid.replaceChildren(el('div', 'empty-state', 'Vui lòng kiểm tra kết nối mạng và tải lại.'));
    }
  }

  if (els.navToggle && els.mobileDrawer) {
    els.navToggle.addEventListener('click', () => {
      const open = !els.mobileDrawer.classList.contains('is-open');
      els.mobileDrawer.classList.toggle('is-open', open);
      els.mobileDrawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      els.navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    for (const link of els.drawerLinks) {
      link.addEventListener('click', () => {
        els.mobileDrawer.classList.remove('is-open');
        els.mobileDrawer.setAttribute('aria-hidden', 'true');
        els.navToggle.setAttribute('aria-expanded', 'false');
      });
    }
  }

  if (els.productSearch) {
    els.productSearch.addEventListener('input', () => {
      state.searchQuery = els.productSearch.value || '';
      renderProductsGrid();
    });
  }

  if (els.pdClose) els.pdClose.addEventListener('click', () => els.productDialog.close());
  if (els.productDialog) {
    els.productDialog.addEventListener('click', (evt) => {
      if (evt.target === els.productDialog) els.productDialog.close();
    });
  }

  const leadCtx = { type: 'b2b_setup', plan: '', niche: '', trigger: null };
  const DEFAULT_CD_TITLE = els.cdTitle ? els.cdTitle.textContent : '';

  function openContact(opts = {}, trigger = null) {
    leadCtx.type = opts.type || 'b2b_setup';
    leadCtx.plan = opts.plan || '';
    leadCtx.niche = opts.niche || '';
    leadCtx.trigger = trigger;
    if (els.cdTitle) {
      els.cdTitle.textContent = leadCtx.plan ? `Đăng ký: ${leadCtx.plan}` : DEFAULT_CD_TITLE;
    }
    if (els.contactForm && leadCtx.niche && els.contactForm.elements.niche) {
      els.contactForm.elements.niche.value = leadCtx.niche.slice(0, 80);
    }
    els.contactError.hidden = true;
    els.contactSuccess.hidden = true;
    trackEvent('contact_open', { type: leadCtx.type, plan: leadCtx.plan || 'general' });
    els.contactDialog.showModal();
  }

  if (els.openContactBtn) {
    els.openContactBtn.addEventListener('click', () => openContact({}, els.openContactBtn));
  }
  for (const btn of document.querySelectorAll('[data-footer-contact]')) {
    btn.addEventListener('click', () => openContact({}, btn));
  }
  for (const btn of document.querySelectorAll('[data-lead-type]')) {
    btn.addEventListener('click', () => {
      openContact(
        { type: btn.dataset.leadType, plan: btn.dataset.leadPlan || '', niche: btn.dataset.leadNiche || '' },
        btn
      );
    });
  }
  if (els.contactDialog) {
    els.contactDialog.addEventListener('close', () => {
      if (leadCtx.trigger && typeof leadCtx.trigger.focus === 'function') leadCtx.trigger.focus();
    });
  }
  if (els.cdClose) els.cdClose.addEventListener('click', () => els.contactDialog.close());
  if (els.contactDialog) {
    els.contactDialog.addEventListener('click', (evt) => {
      if (evt.target === els.contactDialog) els.contactDialog.close();
    });
  }

  if (els.contactForm) {
    els.contactForm.addEventListener('submit', async (evt) => {
      evt.preventDefault();
      els.contactError.hidden = true;
      els.contactSuccess.hidden = true;
      els.contactSubmit.disabled = true;
      els.contactSubmit.textContent = 'Đang gửi...';

      const formData = new FormData(els.contactForm);
      const utm = {};
      const qs = new URLSearchParams(window.location.search);
      for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
        const v = qs.get(k);
        if (v) utm[k.replace('utm_', '')] = v.slice(0, 64);
      }

      try {
        const res = await fetch('/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: leadCtx.type,
            name: String(formData.get('name') || '').trim(),
            contact: String(formData.get('contact') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            niche: String(formData.get('niche') || '').trim(),
            note: leadCtx.plan ? `Gói: ${leadCtx.plan}` : '',
            utm,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          els.contactError.textContent = json.error || 'Không thể gửi thông tin, vui lòng thử lại.';
          els.contactError.hidden = false;
          return;
        }
        renderLeadSuccess(json, leadCtx.type);
        trackEvent('lead_submit', { type: leadCtx.type, plan: leadCtx.plan || 'general' });
        els.contactForm.reset();
      } catch {
        els.contactError.textContent = 'Lỗi kết nối máy chủ, vui lòng thử lại sau.';
        els.contactError.hidden = false;
      } finally {
        els.contactSubmit.disabled = false;
        els.contactSubmit.textContent = 'Gửi thông tin liên hệ';
      }
    });
  }

  for (const btn of els.legalBtns) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.openDialog;
      const info = LEGAL_COPY[key];
      if (!info) return;
      els.legalTitle.textContent = info.title;
      els.legalBody.replaceChildren(...info.paragraphs.map((p) => el('p', '', p)));
      els.legalDialog.showModal();
    });
  }
  if (els.legalClose) els.legalClose.addEventListener('click', () => els.legalDialog.close());
  if (els.legalDialog) {
    els.legalDialog.addEventListener('click', (evt) => {
      if (evt.target === els.legalDialog) els.legalDialog.close();
    });
  }

  const yearEl = document.getElementById('footer-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  bootstrap();
})();
