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

  const state = {
    products: [],
    categories: [],
    activeCategory: 'all',
    searchQuery: '',
    publicConfig: {},
  };

  const els = {
    navToggle: document.getElementById('nav-toggle'),
    mobileDrawer: document.getElementById('mobile-drawer'),
    drawerLinks: Array.from(document.querySelectorAll('.drawer-link')),
    spotlightCount: document.getElementById('spotlight-count'),
    spotlightGrid: document.getElementById('spotlight-grid'),
    categoryFilters: document.getElementById('category-filters'),
    productSearch: document.getElementById('product-search'),
    productsGrid: document.getElementById('products-grid'),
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

  function createExternalArrowSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M7 17L17 7M17 7H8M17 7V16');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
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

  function attach3DTilt(card) {
    if (reducedMotion) return;
    let rafId = 0;
    card.addEventListener('pointermove', (evt) => {
      const rect = card.getBoundingClientRect();
      const px = (evt.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const py = (evt.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        card.style.transform = `perspective(950px) rotateX(${(-py * 5.5).toFixed(2)}deg) rotateY(${(px * 6.5).toFixed(2)}deg) translateY(-3px)`;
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
    title.style.marginTop = '12px';

    const tagline = el('p', 'card-tagline', product.tagline);
    tagline.style.marginTop = '8px';

    topBlock.append(metaRow, title, tagline);

    if (isSpotlight && product.description) {
      const desc = el('p', 'muted-copy', product.description);
      desc.style.marginTop = '10px';
      topBlock.append(desc);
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
    goLink.append(el('span', '', product.cta_text || 'Trải nghiệm ngay'), createExternalArrowSvg());

    const infoBtn = el('button', 'btn-card-ghost', 'Chi tiết');
    infoBtn.type = 'button';
    infoBtn.addEventListener('click', () => openProductModal(product));

    actions.append(goLink, infoBtn);
    card.append(topBlock, list, actions);
    attach3DTilt(card);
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

  function renderPublicConfig(cfg) {
    state.publicConfig = cfg || {};
    const brand = cfg.brandName || 'HHTech';
    if (els.footerBrand) {
      els.footerBrand.textContent = `${brand}: AI Automation và Quant Engineering Labs.`;
    }

    const contactNodes = [];
    const footerParts = [];
    if (cfg.zaloContact) {
      const zaloPill = el('span', 'platform-chip', `Zalo: ${cfg.zaloContact}`);
      contactNodes.push(zaloPill);
      footerParts.push(`Zalo ${cfg.zaloContact}`);
    }
    if (SAFE_HTTPS_RE.test(cfg.telegramGroupUrl || '')) {
      const tgLink = el('a', 'btn-secondary', 'Kênh Telegram HHTech');
      tgLink.href = cfg.telegramGroupUrl;
      tgLink.target = '_blank';
      tgLink.rel = 'noopener noreferrer';
      contactNodes.push(tgLink);
    }
    if (els.contactChannels) {
      els.contactChannels.replaceChildren(...contactNodes);
    }
    if (els.footerContact) {
      els.footerContact.textContent = footerParts.join(' ');
    }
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
        els.spotlightGrid.replaceChildren(el('div', 'empty-state', 'Không thể tải danh mục sản phẩm lúc này.'));
        els.productsGrid.replaceChildren(el('div', 'empty-state', 'Vui lòng tải lại trang để thử lại.'));
      }

      if (cfgRes.ok) {
        renderPublicConfig(cfgJson);
      }
    } catch {
      els.spotlightGrid.replaceChildren(el('div', 'empty-state', 'Không thể kết nối máy chủ danh mục sản phẩm.'));
      els.productsGrid.replaceChildren(el('div', 'empty-state', 'Vui lòng kiểm tra kết nối mạng và tải lại.'));
    }
  }

  // Event listeners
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

  if (els.pdClose) {
    els.pdClose.addEventListener('click', () => els.productDialog.close());
  }
  if (els.productDialog) {
    els.productDialog.addEventListener('click', (evt) => {
      if (evt.target === els.productDialog) els.productDialog.close();
    });
  }

  if (els.openContactBtn) {
    els.openContactBtn.addEventListener('click', () => {
      els.contactError.hidden = true;
      els.contactSuccess.hidden = true;
      els.contactDialog.showModal();
    });
  }
  if (els.cdClose) {
    els.cdClose.addEventListener('click', () => els.contactDialog.close());
  }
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
        if (v) utm[k] = v.slice(0, 64);
      }

      try {
        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'b2b_setup',
            name: String(formData.get('name') || '').trim(),
            contact: String(formData.get('contact') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            niche: String(formData.get('niche') || '').trim(),
            utm,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          els.contactError.textContent = json.error || 'Không thể gửi thông tin, vui lòng thử lại.';
          els.contactError.hidden = false;
          return;
        }
        els.contactSuccess.textContent = `Đã ghi nhận yêu cầu (${json.orderCode}). Đội ngũ HHTech sẽ liên hệ sớm nhất.`;
        els.contactSuccess.hidden = false;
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
  if (els.legalClose) {
    els.legalClose.addEventListener('click', () => els.legalDialog.close());
  }
  if (els.legalDialog) {
    els.legalDialog.addEventListener('click', (evt) => {
      if (evt.target === els.legalDialog) els.legalDialog.close();
    });
  }

  bootstrap();
})();
