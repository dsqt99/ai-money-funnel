import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

let db = null;

function nowIso() {
  return new Date().toISOString();
}

export function initDb(dataDir) {
  if (db) return db;
  const resolvedDir = path.resolve(dataDir);
  const dbPath = path.resolve(resolvedDir, 'hhtech.db');
  if (!dbPath.startsWith(resolvedDir + path.sep)) {
    throw new Error('Invalid SQLite database path');
  }

  db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS aff_sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'AI & Automation',
      tag TEXT NOT NULL DEFAULT 'AFF-Custom',
      color TEXT NOT NULL DEFAULT '#22D3EE',
      tier TEXT NOT NULL DEFAULT 'High-Ticket',
      commission TEXT NOT NULL DEFAULT '',
      payout_model TEXT NOT NULL DEFAULT '',
      cookie_window TEXT NOT NULL DEFAULT '',
      est_monthly_vnd TEXT NOT NULL DEFAULT '',
      why_high_paying TEXT NOT NULL DEFAULT '',
      signup_url TEXT NOT NULL DEFAULT '',
      signup_steps TEXT NOT NULL DEFAULT '',
      product_url TEXT NOT NULL DEFAULT '',
      affiliate_url TEXT NOT NULL DEFAULT '',
      target_audience TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      last_scanned_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aff_research (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER NOT NULL REFERENCES aff_sources(id) ON DELETE CASCADE,
      query TEXT NOT NULL,
      page_url TEXT NOT NULL DEFAULT '',
      page_excerpt TEXT NOT NULL DEFAULT '',
      search_results_json TEXT NOT NULL DEFAULT '[]',
      context_summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aff_content_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER NOT NULL REFERENCES aff_sources(id) ON DELETE CASCADE,
      research_id INTEGER REFERENCES aff_research(id) ON DELETE SET NULL,
      plan_code TEXT UNIQUE NOT NULL,
      format TEXT NOT NULL DEFAULT 'video_cinema',
      title TEXT NOT NULL,
      hook TEXT NOT NULL,
      angle TEXT NOT NULL DEFAULT '',
      scene_mix_json TEXT NOT NULL DEFAULT '[]',
      outline_json TEXT NOT NULL DEFAULT '[]',
      caption_draft TEXT NOT NULL DEFAULT '',
      comment_draft TEXT NOT NULL DEFAULT '',
      cta_label TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aff_candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'AI & Automation',
      tag TEXT NOT NULL DEFAULT 'AFF-Hunter',
      product_url TEXT NOT NULL DEFAULT '',
      signup_url TEXT NOT NULL DEFAULT '',
      network TEXT NOT NULL DEFAULT 'Direct',
      commission TEXT NOT NULL DEFAULT '',
      payout_model TEXT NOT NULL DEFAULT '',
      cookie_window TEXT NOT NULL DEFAULT '',
      fit_score INTEGER NOT NULL DEFAULT 7,
      niche_reason TEXT NOT NULL DEFAULT '',
      video_hooks_json TEXT NOT NULL DEFAULT '[]',
      pitch_en TEXT NOT NULL DEFAULT '',
      pitch_vi TEXT NOT NULL DEFAULT '',
      discovery_source TEXT NOT NULL DEFAULT 'hunter',
      auto_aff_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      promoted_source_id INTEGER REFERENCES aff_sources(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_aff_research_source ON aff_research(source_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_aff_plans_source ON aff_content_plans(source_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_aff_candidates_status ON aff_candidates(status, fit_score DESC, id DESC);
  `);

  return db;
}

function getDb() {
  if (!db) throw new Error('Database not initialized');
  return db;
}

export function seedFromCatalogAndOverrides(catalogData, envLinks = {}, fileOverrides = {}) {
  const database = getDb();
  const ts = nowIso();
  const catalog = Array.isArray(catalogData?.catalog) ? catalogData.catalog : [];
  const plans = Array.isArray(catalogData?.plans) ? catalogData.plans : [];

  const insertSource = database.prepare(`
    INSERT OR IGNORE INTO aff_sources (
      slug, name, category, tag, color, tier, commission, payout_model,
      cookie_window, est_monthly_vnd, why_high_paying, signup_url, signup_steps,
      product_url, affiliate_url, target_audience, notes, status, last_scanned_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', '', ?, ?)
  `);

  for (const item of catalog) {
    const slug = String(item.slug || '').trim().toLowerCase();
    if (!slug) continue;
    const defaultProductUrl = String(item.default_target_url || '').trim();
    const overrideUrl = String(fileOverrides[slug] || '').trim();
    const envUrl = String(envLinks[slug] || '').trim();
    const affiliateUrl = overrideUrl || (envUrl && envUrl !== defaultProductUrl ? envUrl : '');

    insertSource.run(
      slug,
      String(item.name || slug),
      String(item.category || 'AI & Automation'),
      String(item.tag || 'AFF-Custom'),
      String(item.color || '#22D3EE'),
      String(item.tier || 'High-Ticket'),
      String(item.commission || ''),
      String(item.payout_model || ''),
      String(item.cookie_window || ''),
      String(item.est_monthly_vnd || ''),
      String(item.why_high_paying || ''),
      String(item.signup_url || ''),
      String(item.signup_steps || ''),
      defaultProductUrl,
      affiliateUrl,
      '',
      '',
      ts,
      ts
    );
  }

  const getSourceIdBySlug = database.prepare('SELECT id, slug FROM aff_sources WHERE slug = ?');
  const insertPlan = database.prepare(`
    INSERT OR IGNORE INTO aff_content_plans (
      source_id, research_id, plan_code, format, title, hook, angle,
      scene_mix_json, outline_json, caption_draft, comment_draft, cta_label,
      status, created_at, updated_at
    ) VALUES (?, NULL, ?, 'video_cinema', ?, ?, ?, ?, ?, '', '', ?, 'draft', ?, ?)
  `);

  const baseUrl = String(catalogData?.base_funnel_url || 'https://hhtech.cahy.io.vn').replace(/\/$/, '');
  for (const p of plans) {
    const slug = String(p.slug || '').trim().toLowerCase();
    const src = getSourceIdBySlug.get(slug);
    if (!src) continue;
    const planCode = String(p.plan_id || '').trim();
    if (!planCode) continue;
    const outline = Array.isArray(p.scene_mix)
      ? p.scene_mix.map((k, idx) => `Cảnh ${idx + 1} (${k}): ${p.goal || p.title}`)
      : [];
    const tracked = `${baseUrl}/go/${slug}?utm_campaign=${planCode}`;
    const caption = `${p.hook || p.title}\n\nLink chi tiết: ${tracked}`;
    const comment = `Truy cập trang chính thức tại đây: ${tracked}`;

    database.prepare(`
      INSERT OR IGNORE INTO aff_content_plans (
        source_id, research_id, plan_code, format, title, hook, angle,
        scene_mix_json, outline_json, caption_draft, comment_draft, cta_label,
        status, created_at, updated_at
      ) VALUES (?, NULL, ?, 'video_cinema', ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)
    `).run(
      src.id,
      planCode,
      String(p.title || ''),
      String(p.hook || ''),
      String(p.goal || ''),
      JSON.stringify(Array.isArray(p.scene_mix) ? p.scene_mix : ['hook', 'comparison', 'chart', 'stat', 'point', 'outro']),
      JSON.stringify(outline),
      caption,
      comment,
      String(p.cta_label || 'XEM LINK ĐỐI TÁC Ở BÌNH LUẬN'),
      ts,
      ts
    );
  }
}

export function listSources() {
  const database = getDb();
  return database.prepare(`
    SELECT
      s.*,
      (SELECT COUNT(*) FROM aff_research r WHERE r.source_id = s.id) AS research_count,
      (SELECT COUNT(*) FROM aff_content_plans p WHERE p.source_id = s.id) AS plan_count
    FROM aff_sources s
    ORDER BY s.id ASC
  `).all();
}

export function getSourceById(id) {
  return getDb().prepare('SELECT * FROM aff_sources WHERE id = ?').get(Number(id)) || null;
}

export function getSourceBySlug(slug) {
  return getDb().prepare('SELECT * FROM aff_sources WHERE slug = ?').get(String(slug || '').toLowerCase()) || null;
}

export function createSource(data) {
  const database = getDb();
  const ts = nowIso();
  const info = database.prepare(`
    INSERT INTO aff_sources (
      slug, name, category, tag, color, tier, commission, payout_model,
      cookie_window, est_monthly_vnd, why_high_paying, signup_url, signup_steps,
      product_url, affiliate_url, target_audience, notes, status, last_scanned_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)
  `).run(
    data.slug,
    data.name,
    data.category || 'AI & Automation',
    data.tag || 'AFF-Custom',
    data.color || '#22D3EE',
    data.tier || 'High-Ticket',
    data.commission || '',
    data.payout_model || '',
    data.cookie_window || '',
    data.est_monthly_vnd || '',
    data.why_high_paying || '',
    data.signup_url || '',
    data.signup_steps || '',
    data.product_url || '',
    data.affiliate_url || '',
    data.target_audience || '',
    data.notes || '',
    data.status || 'active',
    ts,
    ts
  );
  return getSourceById(info.lastInsertRowid);
}

const UPDATABLE_SOURCE_FIELDS = [
  'name',
  'category',
  'tag',
  'color',
  'tier',
  'commission',
  'payout_model',
  'cookie_window',
  'est_monthly_vnd',
  'why_high_paying',
  'signup_url',
  'signup_steps',
  'product_url',
  'affiliate_url',
  'target_audience',
  'notes',
  'status',
  'last_scanned_at',
];

export function updateSource(id, patch) {
  const database = getDb();
  const existing = getSourceById(id);
  if (!existing) return null;

  const sets = [];
  const values = [];
  for (const field of UPDATABLE_SOURCE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(patch, field) && patch[field] !== undefined) {
      sets.push(`${field} = ?`);
      values.push(String(patch[field]));
    }
  }
  if (sets.length === 0) return existing;

  sets.push('updated_at = ?');
  values.push(nowIso());
  values.push(Number(id));

  database.prepare(`UPDATE aff_sources SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  return getSourceById(id);
}

export function updateSourceAffiliateUrlBySlug(slug, url) {
  const database = getDb();
  const cleanSlug = String(slug || '').trim().toLowerCase();
  const existing = getSourceBySlug(cleanSlug);
  if (!existing) return null;
  database.prepare('UPDATE aff_sources SET affiliate_url = ?, updated_at = ? WHERE id = ?').run(
    String(url || '').trim(),
    nowIso(),
    existing.id
  );
  return getSourceById(existing.id);
}

export function deleteSource(id) {
  const info = getDb().prepare('DELETE FROM aff_sources WHERE id = ?').run(Number(id));
  return info.changes > 0;
}

export function saveResearch(rec) {
  const database = getDb();
  const ts = nowIso();
  const info = database.prepare(`
    INSERT INTO aff_research (
      source_id, query, page_url, page_excerpt, search_results_json, context_summary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(rec.source_id),
    String(rec.query || ''),
    String(rec.page_url || ''),
    String(rec.page_excerpt || ''),
    JSON.stringify(Array.isArray(rec.search_results) ? rec.search_results : []),
    String(rec.context_summary || ''),
    ts
  );

  database.prepare('UPDATE aff_sources SET last_scanned_at = ?, updated_at = ? WHERE id = ?').run(
    ts,
    ts,
    Number(rec.source_id)
  );

  return database.prepare('SELECT * FROM aff_research WHERE id = ?').get(info.lastInsertRowid);
}

export function listResearchBySource(sourceId, limit = 10) {
  const database = getDb();
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10));
  if (sourceId) {
    return database.prepare(`
      SELECT r.*, s.slug, s.name AS source_name
      FROM aff_research r
      JOIN aff_sources s ON s.id = r.source_id
      WHERE r.source_id = ?
      ORDER BY r.id DESC
      LIMIT ?
    `).all(Number(sourceId), safeLimit);
  }
  return database.prepare(`
    SELECT r.*, s.slug, s.name AS source_name
    FROM aff_research r
    JOIN aff_sources s ON s.id = r.source_id
    ORDER BY r.id DESC
    LIMIT ?
  `).all(safeLimit);
}

export function getLatestResearchBySource(sourceId) {
  return getDb().prepare(`
    SELECT * FROM aff_research WHERE source_id = ? ORDER BY id DESC LIMIT 1
  `).get(Number(sourceId)) || null;
}

export function createPlansBatch(sourceId, researchId, plans) {
  const database = getDb();
  const src = getSourceById(sourceId);
  if (!src) throw new Error('Affiliate source not found');

  const ts = nowIso();
  const insertStmt = database.prepare(`
    INSERT INTO aff_content_plans (
      source_id, research_id, plan_code, format, title, hook, angle,
      scene_mix_json, outline_json, caption_draft, comment_draft, cta_label,
      status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)
  `);

  const created = [];
  for (let idx = 0; idx < plans.length; idx += 1) {
    const p = plans[idx];
    const randSuffix = crypto.randomBytes(2).toString('hex');
    const cleanSlug = src.slug.replace(/[^a-z0-9-]/g, '').slice(0, 14) || 'aff';
    const planCode = `plan-${cleanSlug}-${Date.now().toString(36).slice(-4)}-${randSuffix}`;

    const info = insertStmt.run(
      Number(sourceId),
      researchId ? Number(researchId) : null,
      planCode,
      String(p.format || 'video_cinema'),
      String(p.title || src.name).slice(0, 160),
      String(p.hook || '').slice(0, 260),
      String(p.angle || '').slice(0, 260),
      JSON.stringify(Array.isArray(p.scene_mix) ? p.scene_mix : ['hook', 'comparison', 'chart', 'stat', 'point', 'outro']),
      JSON.stringify(Array.isArray(p.outline) ? p.outline : []),
      String(p.caption_draft || ''),
      String(p.comment_draft || ''),
      String(p.cta_label || 'XEM LINK CHÍNH THỨC Ở BÌNH LUẬN'),
      ts,
      ts
    );
    const row = getPlanById(info.lastInsertRowid);
    if (row) created.push(row);
  }
  return created;
}

export function listPlans(filters = {}) {
  const database = getDb();
  const where = [];
  const params = [];

  if (filters.source_id) {
    where.push('p.source_id = ?');
    params.push(Number(filters.source_id));
  }
  if (filters.format) {
    where.push('p.format = ?');
    params.push(String(filters.format));
  }
  if (filters.status) {
    where.push('p.status = ?');
    params.push(String(filters.status));
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  return database.prepare(`
    SELECT
      p.*,
      s.slug,
      s.name AS source_name,
      s.tag,
      s.color,
      s.affiliate_url,
      s.product_url
    FROM aff_content_plans p
    JOIN aff_sources s ON s.id = p.source_id
    ${whereSql}
    ORDER BY p.id DESC
  `).all(...params);
}

export function getPlanById(id) {
  return getDb().prepare(`
    SELECT
      p.*,
      s.slug,
      s.name AS source_name,
      s.tag,
      s.color,
      s.affiliate_url,
      s.product_url,
      s.commission
    FROM aff_content_plans p
    JOIN aff_sources s ON s.id = p.source_id
    WHERE p.id = ?
  `).get(Number(id)) || null;
}

export function updatePlanStatus(id, status) {
  const allowed = new Set(['draft', 'rendering', 'queued_postiz', 'published']);
  if (!allowed.has(status)) return null;
  const database = getDb();
  const info = database.prepare('UPDATE aff_content_plans SET status = ?, updated_at = ? WHERE id = ?').run(
    status,
    nowIso(),
    Number(id)
  );
  if (info.changes === 0) return null;
  return getPlanById(id);
}

export function deletePlan(id) {
  const info = getDb().prepare('DELETE FROM aff_content_plans WHERE id = ?').run(Number(id));
  return info.changes > 0;
}

export function seedInitialCandidates(candidates) {
  if (!Array.isArray(candidates) || candidates.length === 0) return;
  const database = getDb();
  const ts = nowIso();
  const hasSourceStmt = database.prepare('SELECT id FROM aff_sources WHERE slug = ?');
  const insertStmt = database.prepare(`
    INSERT OR IGNORE INTO aff_candidates (
      slug, name, category, tag, product_url, signup_url, network,
      commission, payout_model, cookie_window, fit_score, niche_reason,
      video_hooks_json, pitch_en, pitch_vi, discovery_source, auto_aff_url,
      status, promoted_source_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', NULL, ?, ?)
  `);

  for (const c of candidates) {
    const slug = String(c.slug || '').trim().toLowerCase();
    if (!slug) continue;
    if (hasSourceStmt.get(slug)) continue;
    insertStmt.run(
      slug,
      String(c.name || slug),
      String(c.category || 'AI & Automation'),
      String(c.tag || 'AFF-Hunter'),
      String(c.product_url || ''),
      String(c.signup_url || ''),
      String(c.network || 'Direct'),
      String(c.commission || ''),
      String(c.payout_model || ''),
      String(c.cookie_window || ''),
      Math.max(1, Math.min(10, Number(c.fit_score) || 8)),
      String(c.niche_reason || ''),
      JSON.stringify(Array.isArray(c.video_hooks) ? c.video_hooks : []),
      String(c.pitch_en || ''),
      String(c.pitch_vi || ''),
      String(c.discovery_source || 'curated'),
      String(c.auto_aff_url || ''),
      ts,
      ts
    );
  }
}

export function listCandidates({ status = 'all' } = {}) {
  const database = getDb();
  const allowed = new Set(['new', 'approved', 'dismissed']);
  if (status && status !== 'all' && allowed.has(status)) {
    return database.prepare(`
      SELECT * FROM aff_candidates WHERE status = ? ORDER BY fit_score DESC, id DESC
    `).all(status);
  }
  return database.prepare(`
    SELECT * FROM aff_candidates ORDER BY CASE status WHEN 'new' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, fit_score DESC, id DESC
  `).all();
}

export function getCandidateById(id) {
  return getDb().prepare('SELECT * FROM aff_candidates WHERE id = ?').get(Number(id)) || null;
}

export function getCandidateBySlug(slug) {
  return getDb().prepare('SELECT * FROM aff_candidates WHERE slug = ?').get(String(slug || '').trim().toLowerCase()) || null;
}

export function upsertCandidate(data) {
  const database = getDb();
  const slug = String(data.slug || '').trim().toLowerCase();
  if (!slug) return null;
  const existing = getCandidateBySlug(slug);
  if (existing) return null; // Never overwrite existing/approved/dismissed candidates
  const srcExists = getSourceBySlug(slug);
  if (srcExists) return null;

  const ts = nowIso();
  const info = database.prepare(`
    INSERT OR IGNORE INTO aff_candidates (
      slug, name, category, tag, product_url, signup_url, network,
      commission, payout_model, cookie_window, fit_score, niche_reason,
      video_hooks_json, pitch_en, pitch_vi, discovery_source, auto_aff_url,
      status, promoted_source_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', NULL, ?, ?)
  `).run(
    slug,
    String(data.name || slug).slice(0, 120),
    String(data.category || 'AI & Automation').slice(0, 60),
    String(data.tag || 'AFF-Hunter').slice(0, 32),
    String(data.product_url || ''),
    String(data.signup_url || ''),
    String(data.network || 'Direct').slice(0, 60),
    String(data.commission || '').slice(0, 140),
    String(data.payout_model || '').slice(0, 80),
    String(data.cookie_window || '').slice(0, 60),
    Math.max(1, Math.min(10, Number(data.fit_score) || 7)),
    String(data.niche_reason || '').slice(0, 400),
    JSON.stringify(Array.isArray(data.video_hooks) ? data.video_hooks.slice(0, 4) : []),
    String(data.pitch_en || '').slice(0, 1200),
    String(data.pitch_vi || '').slice(0, 1200),
    String(data.discovery_source || 'hunter').slice(0, 60),
    String(data.auto_aff_url || ''),
    ts,
    ts
  );
  if (info.changes === 0) return null;
  return getCandidateById(info.lastInsertRowid);
}

export function markCandidateStatus(id, status, promotedSourceId = null) {
  const allowed = new Set(['new', 'approved', 'dismissed']);
  if (!allowed.has(status)) return null;
  const info = getDb().prepare(
    'UPDATE aff_candidates SET status = ?, promoted_source_id = ?, updated_at = ? WHERE id = ?'
  ).run(
    status,
    promotedSourceId ? Number(promotedSourceId) : null,
    nowIso(),
    Number(id)
  );
  if (info.changes === 0) return null;
  return getCandidateById(id);
}

export function deleteCandidate(id) {
  const info = getDb().prepare('DELETE FROM aff_candidates WHERE id = ?').run(Number(id));
  return info.changes > 0;
}
