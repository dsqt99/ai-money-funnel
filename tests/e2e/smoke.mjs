// Smoke test E2E cho trang chủ + Admin HHTech (HON-89).
// Chạy:  cd tests/e2e && npm i && npx playwright install chromium && npm test
// Không thêm dependency vào server; chỉ dùng thư viện `playwright` ở thư mục này.
// Env: PLAYWRIGHT_MODULE (đường dẫn tới playwright nếu cài ở nơi khác), SHOT_DIR (lưu ảnh chụp).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = process.env.E2E_PORT || '4010';
const BASE = `http://127.0.0.1:${PORT}`;
const KEY = 'e2e-key';
const SHOT = process.env.SHOT_DIR;
if (SHOT) mkdirSync(SHOT, { recursive: true });
const VIEWPORTS = [[1440, 900], [768, 1024], [390, 844]];

let server, browser;

before(async () => {
  if (!process.env.E2E_EXTERNAL_SERVER) {
    const data = mkdtempSync(join(tmpdir(), 'hht-e2e-'));
    server = spawn('node', ['web/server.mjs'], {
      cwd: root, stdio: 'ignore',
      env: { ...process.env, HOST: '127.0.0.1', ADMIN_API_KEY: KEY, DATA_DIR: data, PORT },
    });
  }
  let up = false;
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${BASE}/health`)).ok) { up = true; break; } } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.ok(up, `server did not start on ${BASE}`);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function newPage(w, h, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return { ctx, page, errors };
}
// Tiêu chí: người dùng không cuộn ngang được (scrollX giữ 0). scrollWidth có thể lớn hơn do hiệu ứng glow bị clip (xem báo cáo HON-89, NOTE-01).
const noHScroll = (page) => page.evaluate(() => { scrollTo(200, 0); const ok = window.scrollX === 0; scrollTo(0, 0); return ok; });
const shot = (page, name) => SHOT && page.screenshot({ path: join(SHOT, name + '.png'), fullPage: true });

async function login(page) {
  await page.goto(`${BASE}/admin`);
  await page.fill('#login-key-input', KEY);
  await page.click('#login-submit-btn');
  await page.waitForSelector('#admin-workspace:not([hidden])');
}
async function seed(page) {
  const rows = [
    { name: 'Alpha AI', slug: 'alpha-ai', category: 'AI & Automation', commission: '30%' },
    { name: 'Beta Crypto', slug: 'beta-crypto', category: 'Crypto & Quant', commission: '20%' },
    { name: 'Gamma VPS', slug: 'gamma-vps', category: 'VPS & GPU Cloud', commission: '10%', affiliate_url: 'https://example.com/ref/gamma' },
  ];
  for (const r of rows) {
    const res = await page.request.post(`${BASE}/api/admin/sources`, { data: { product_url: 'https://example.com', ...r } });
    assert.ok(res.ok() || res.status() === 409, 'seed ' + r.name + ' ' + res.status()); // 409 = đã có (idempotent)
  }
}

for (const [w, h] of VIEWPORTS) {
  test(`TC-HOME responsive ${w}px: không tràn ngang, có Pricing/Projects/Footer, 0 lỗi console`, async () => {
    const { ctx, page, errors } = await newPage(w, h);
    await page.goto(BASE + '/');
    await page.waitForLoadState('networkidle');
    assert.ok(await noHScroll(page), 'tràn ngang');
    assert.equal(await page.locator('#pricing .price-card').count(), 4);
    assert.equal(await page.locator('#projects .project-card').count(), 5);
    assert.ok(await page.locator('footer.site-footer').count() === 1);
    await shot(page, `home-${w}`);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`TC-ADMIN responsive ${w}px: login + bảng nguồn không tràn ngang`, async () => {
    const { ctx, page, errors } = await newPage(w, h);
    await page.goto(`${BASE}/admin`);
    assert.ok(await noHScroll(page), 'login tràn ngang');
    await shot(page, `admin-login-${w}`);
    await login(page);
    await seed(page);
    await page.reload();
    await page.waitForSelector('#sources-grid tr:not(.state-row)');
    assert.ok(await noHScroll(page), 'admin tràn ngang');
    await shot(page, `admin-sources-${w}`);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('TC-ADMIN-AUTH sai key báo lỗi, đúng key vào được, đăng xuất', async () => {
  const { ctx, page } = await newPage(1440, 900);
  await page.goto(`${BASE}/admin`);
  await page.fill('#login-key-input', 'sai-key');
  await page.click('#login-submit-btn');
  await page.waitForSelector('#login-error:not([hidden])');
  await login(page);
  await page.click('#logout-btn');
  await page.waitForSelector('#auth-gate:not([hidden])');
  await ctx.close();
});

test('TC-ADMIN-TABS chuyển 4 tab', async () => {
  const { ctx, page, errors } = await newPage(1440, 900);
  await login(page);
  for (const t of ['research', 'plans', 'hunter', 'sources']) {
    await page.click(`.tab-btn[data-tab="${t}"]`);
    assert.equal(await page.getAttribute(`.tab-btn[data-tab="${t}"]`, 'aria-selected'), 'true');
    assert.ok(await page.locator(`#tab-${t}`).isVisible());
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('TC-SRC bảng nguồn: tìm/lọc/sắp xếp/sửa/xóa', async () => {
  const { ctx, page, errors } = await newPage(1440, 900);
  await login(page);
  await seed(page);
  await page.reload();
  const rows = page.locator('#sources-grid tr:not(.state-row)');
  await rows.first().waitFor();
  assert.equal(await rows.count(), 3);
  // lọc link
  await page.selectOption('#source-filter-link', 'missing');
  assert.equal(await rows.count(), 2);
  await page.selectOption('#source-filter-link', 'linked');
  assert.equal(await rows.count(), 1);
  await page.selectOption('#source-filter-link', '');
  // lọc nhóm
  await page.selectOption('#source-filter-category', 'Crypto & Quant');
  assert.equal(await rows.count(), 1);
  await page.selectOption('#source-filter-category', '');
  // tìm kiếm
  await page.fill('#source-search', 'beta');
  assert.equal(await rows.count(), 1);
  await page.fill('#source-search', 'zzzz-khong-co');
  assert.equal(await rows.count(), 0);
  assert.ok(await page.locator('#sources-grid .empty-box').isVisible());
  await page.fill('#source-search', '');
  // sắp xếp Z→A và aria-sort
  await page.selectOption('#source-sort', 'name:desc');
  assert.match(await rows.first().innerText(), /Gamma/);
  await page.click('#sources-table th[data-sort="name"] .th-sort');
  assert.notEqual(await page.getAttribute('#sources-table th[data-sort="name"]', 'aria-sort'), 'none');
  // sửa
  await page.locator('#sources-grid tr', { hasText: 'Alpha AI' }).getByRole('button', { name: 'Sửa' }).click();
  await page.waitForSelector('#edit-modal[open], #edit-modal:not([hidden])');
  assert.equal(await page.inputValue('#edit-name'), 'Alpha AI');
  await shot(page, 'admin-edit-modal-1440');
  await page.fill('#edit-commission', '45%');
  await page.click('#edit-save-btn');
  await page.locator('#sources-grid tr', { hasText: 'Alpha AI' }).getByText('45%').waitFor();
  // modal: Esc đóng
  const editBtn = page.locator('#sources-grid tr', { hasText: 'Alpha AI' }).getByRole('button', { name: 'Sửa' });
  await editBtn.click();
  await page.waitForTimeout(200);
  assert.ok(await page.evaluate(() => !!document.activeElement.closest('#edit-modal')), 'focus không vào modal khi mở');
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => !!document.activeElement.closest('#edit-modal')), 'focus thoát khỏi modal (không có focus trap)');
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#edit-modal').isVisible(), false, 'Esc không đóng modal');
  assert.ok(await editBtn.evaluate((e) => e === document.activeElement), 'focus không trả về nút Sửa');
  // xóa: có confirm; Hủy thì giữ nguyên, OK mới xóa (BUG-02)
  const delBtn = page.locator('#sources-grid tr', { hasText: 'Beta Crypto' }).getByRole('button', { name: 'Xóa' });
  let confirms = 0;
  page.once('dialog', d => { confirms++; d.dismiss(); });
  await delBtn.click();
  await page.waitForTimeout(300);
  assert.equal(confirms, 1, 'Xóa không hiện confirm');
  assert.equal(await page.locator('#sources-grid tr:not(.state-row)').count(), 3, 'Hủy confirm mà vẫn xóa');
  page.once('dialog', d => d.accept());
  await delBtn.click();
  await page.waitForFunction(() => document.querySelectorAll('#sources-grid tr:not(.state-row)').length === 2);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('TC-A11Y bàn phím: Tab tới nút có focus nhìn thấy; modal Liên hệ trả focus', async () => {
  const { ctx, page } = await newPage(1440, 900);
  await page.goto(BASE + '/');
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => {
    const e = document.activeElement; const s = getComputedStyle(e);
    return { tag: e.tagName, ow: s.outlineWidth, os: s.outlineStyle, bs: s.boxShadow };
  });
  assert.ok(outline.os !== 'none' || outline.bs !== 'none', 'focus không nhìn thấy: ' + JSON.stringify(outline));
  const btn = page.locator('#pricing .price-card button, #pricing .price-card a[data-lead-type]').first();
  await btn.scrollIntoViewIfNeeded();
  await btn.focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#contact-dialog[open]');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#contact-dialog[open]'));
  assert.ok(await btn.evaluate((e) => e === document.activeElement), 'focus không trả về nút đã bấm');
  await ctx.close();
});

test('TC-MOTION prefers-reduced-motion: animation/transition gần như tắt', async () => {
  const { ctx, page } = await newPage(1440, 900, { reducedMotion: 'reduce' });
  await page.goto(BASE + '/');
  const slow = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.reveal-item, .price-card, .project-card').forEach((e) => {
      const s = getComputedStyle(e);
      const d = parseFloat(s.animationDuration) || 0, t = parseFloat(s.transitionDuration) || 0;
      if (d > 0.05 || t > 0.05) out.push(e.className + ' ' + d + '/' + t);
    });
    return out.slice(0, 5);
  });
  assert.deepEqual(slow, []);
  await ctx.close();
});

test('TC-LEAD gửi form liên hệ -> 201 + mã đơn (BUG-01 /api/lead)', async () => {
  const { ctx, page } = await newPage(1440, 900);
  await page.goto(BASE + '/');
  await page.locator('#pricing [data-plan="starter_kit"] button, #pricing [data-plan="starter_kit"] a[data-lead-type]').first().click();
  await page.waitForSelector('#contact-dialog[open]');
  const dlg = page.locator('#contact-dialog');
  const resp = page.waitForResponse((r) => r.url().includes('/api/lead'));
  await dlg.locator('input[name="name"], #lead-name').first().fill('QA Test');
  await dlg.locator('input[name="contact"], #lead-contact, input[type="email"], input[type="tel"]').first().fill('qa@example.com');
  await dlg.locator('button[type="submit"]').click();
  const r = await resp;
  assert.equal(r.status(), 201, 'status ' + r.status());
  await ctx.close();
});

test('TC-ANALYTICS-AUTH unauthenticated GET /api/admin/analytics returns 401', async () => {
  const res = await fetch(`${BASE}/api/admin/analytics?days=7`);
  assert.equal(res.status, 401, 'expected 401, got ' + res.status);
});

test('TC-CLICK-BOT-FILTER lọc bot click & không lưu raw IP', async () => {
  const { ctx, page } = await newPage(1440, 900);
  await login(page);
  await seed(page);

  const humanUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';
  const rHuman = await fetch(`${BASE}/go/gamma-vps?utm_source=tiktok&utm_campaign=test1`, {
    redirect: 'manual',
    headers: { 'User-Agent': humanUa },
  });
  assert.equal(rHuman.status, 302);

  const rBot1 = await fetch(`${BASE}/go/gamma-vps?utm_source=tiktok&utm_campaign=test1`, {
    redirect: 'manual',
    headers: { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' },
  });
  assert.equal(rBot1.status, 302);

  const rBot2 = await fetch(`${BASE}/go/gamma-vps?utm_source=tiktok&utm_campaign=test1`, {
    redirect: 'manual',
    headers: { 'User-Agent': 'curl/8.0.1' },
  });
  assert.equal(rBot2.status, 302);

  const anRes = await page.request.get(`${BASE}/api/admin/analytics?days=7`);
  assert.ok(anRes.ok(), 'analytics status ' + anRes.status());
  const data = await anRes.json();
  assert.equal(data.clicks.humanClicks, 1, 'humanClicks mismatch: ' + JSON.stringify(data.clicks));
  assert.equal(data.clicks.botClicks, 2, 'botClicks mismatch: ' + JSON.stringify(data.clicks));
  const gamma = data.clicks.bySlug.find((x) => x.slug === 'gamma-vps');
  assert.ok(gamma, 'gamma-vps missing in bySlug');
  assert.equal(gamma.humanClicks, 1);
  assert.equal(gamma.botClicks, 2);
  for (const row of data.clicks.recentClicks) {
    assert.ok(!('ip' in row), 'raw ip must not be exposed');
    assert.ok(!('ip_hash' in row), 'ip_hash must not be exposed in feed');
  }
  await ctx.close();
});

test('TC-ADMIN-ANALYTICS responsive 1440/768/390: tab Traffic & Clicks không tràn ngang, đổi range OK', async () => {
  const { ctx, page, errors } = await newPage(1440, 900);
  await login(page);
  await page.click('.tab-btn[data-tab="analytics"]');
  assert.equal(await page.getAttribute('.tab-btn[data-tab="analytics"]', 'aria-selected'), 'true');
  assert.ok(await page.locator('#tab-analytics').isVisible());
  for (const days of ['1', '30', '7']) {
    const waitAn = page.waitForResponse((r) => r.url().includes(`/api/admin/analytics?days=${days}`));
    await page.selectOption('#analytics-range', days);
    const resp = await waitAn;
    assert.equal(resp.status(), 200);
  }
  for (const [w, h] of VIEWPORTS) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(150);
    assert.ok(await noHScroll(page), `analytics tab tràn ngang ở ${w}px`);
    await shot(page, `admin-analytics-${w}`);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});
