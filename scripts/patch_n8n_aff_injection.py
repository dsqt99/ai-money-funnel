#!/usr/bin/env python3
"""Patch n8n workflows 3oQ02LoxBMTKcCXr and TS0iIyy11xfB3a5K to dynamically inject active /admin affiliate links:
1. 3oQ02LoxBMTKcCXr: fetch GET http://hhtech-funnel:4010/api/public-products?linked_only=1 and inject tracked /go/<slug> links into comments (FB/IG/Threads/X) & descriptions (YouTube/TikTok).
2. TS0iIyy11xfB3a5K: fetch GET http://hhtech-funnel:4010/api/admin/plans?format=video_cinema, prioritize plans whose source has affiliate_url set, and publish live ('now') instead of leaving as 'draft'.
"""

import json
import subprocess
import uuid
from pathlib import Path

BACKUP_PATH = Path("/home/cahy/dsqt/ai-money-funnel/backups/workflows_pre_aff_inject.json")
WORKFLOW_IDS = ["3oQ02LoxBMTKcCXr", "TS0iIyy11xfB3a5K"]
CRED_NAME = "HHTech Admin API"

SHARED_TRUNCATE_JS = r"""
function isTwitterWeightOne(cp) {
  return (
    (cp >= 0 && cp <= 4351) ||
    (cp >= 8192 && cp <= 8205) ||
    (cp >= 8208 && cp <= 8223) ||
    (cp >= 8242 && cp <= 8247)
  );
}

function xWeightedLength(text) {
  const str = String(text || '');
  const urlRe = /https?:\/\/[^\s]+/g;
  let total = 0;
  let lastIdx = 0;
  let match;
  while ((match = urlRe.exec(str)) !== null) {
    const seg = str.slice(lastIdx, match.index);
    for (const ch of seg) {
      total += isTwitterWeightOne(ch.codePointAt(0)) ? 1 : 2;
    }
    total += 23;
    lastIdx = match.index + match[0].length;
  }
  const tail = str.slice(lastIdx);
  for (const ch of tail) {
    total += isTwitterWeightOne(ch.codePointAt(0)) ? 1 : 2;
  }
  return total;
}

function trimToWeightedPrefix(text, maxW) {
  let out = '';
  let w = 0;
  for (const ch of String(text || '')) {
    const cw = isTwitterWeightOne(ch.codePointAt(0)) ? 1 : 2;
    if (w + cw > maxW) break;
    out += ch;
    w += cw;
  }
  return out.replace(/\s+$/, '');
}

function truncateXWeighted(text, maxW = 268) {
  const str = String(text || '');
  if (xWeightedLength(str) <= maxW) return str;
  const trailingUrlMatch = str.match(/(?:\s*)(https?:\/\/[^\s]+)\s*$/);
  if (trailingUrlMatch) {
    const url = trailingUrlMatch[1];
    const urlIdx = str.lastIndexOf(url);
    const prefix = str.slice(0, urlIdx).replace(/\s+$/, '');
    const suffix = `\n\n${url}`;
    const suffixW = xWeightedLength(suffix);
    if (suffixW + 10 <= maxW) {
      const budget = maxW - suffixW - 1;
      const cutPrefix = trimToWeightedPrefix(prefix, budget);
      return `${cutPrefix}…${suffix}`;
    }
  }
  return `${trimToWeightedPrefix(str, maxW - 1)}…`;
}

const MAX_LEN = {
  x: 268,
  bluesky: 295,
  threads: 490,
  tiktok: 1950,
  'tiktok-business': 1950,
  instagram: 2150,
  'instagram-standalone': 2150,
  youtube: 4900,
  facebook: 60000,
};

function truncateForChannel(text, ident) {
  const str = String(text || '');
  if (ident === 'x') return truncateXWeighted(str, MAX_LEN.x);
  const limit = MAX_LEN[ident];
  if (!limit) return str;
  const chars = [...str];
  if (chars.length <= limit) return str;
  return chars.slice(0, limit - 1).join('') + '…';
}
""".strip()


BUILD_POSTIZ_PAYLOAD_JS = SHARED_TRUNCATE_JS + r"""

const post = $('Loop Over Posts').first()?.json || {};
const media = $('Upload Media to Postiz').first()?.json || {};

if (!media.id || !media.path) {
  throw new Error('Upload Media to Postiz không trả về media.id / media.path hợp lệ');
}

const isVideo = /\.(mp4|mov|webm|mkv)(\?|$)/i.test(String(media.path || ''));

let renderedUrl = post.video_url || '';
try {
  const r = $('Pick Video Result').first()?.json;
  if (r && r.video_url) renderedUrl = r.video_url;
} catch (_) {}

let channels = [];
try {
  channels = $('Get Postiz Channels')
    .all()
    .map((i) => i.json)
    .filter((c) => c && c.id && c.identifier && !c.disabled);
} catch (_) {
  channels = $input
    .all()
    .map((i) => i.json)
    .filter((c) => c && c.id && c.identifier && !c.disabled);
}

let linkedProducts = [];
try {
  const affRes = $('Get Active Aff Products').first()?.json || {};
  if (Array.isArray(affRes.products)) {
    linkedProducts = affRes.products.filter((p) => p && p.slug);
  }
} catch (_) {}

const postSeed = Math.abs(Number(post.id || Date.now()) || 0);
const chosenAff = linkedProducts.length > 0 ? linkedProducts[postSeed % linkedProducts.length] : null;
const campaignTag = `ai_news_${String(post.id || 'daily').replace(/[^a-z0-9_-]/gi, '')}`;

const VIDEO_ONLY = new Set(['youtube', 'tiktok', 'tiktok-business']);
const targetChannels = channels.filter((c) => isVideo || !VIDEO_ONLY.has(c.identifier));

if (targetChannels.length === 0) {
  throw new Error(
    `Postiz chưa có kênh phù hợp để đăng (${isVideo ? 'video' : 'ảnh'}). Hãy kết nối kênh tại https://postiz.cahy.io.vn rồi chạy lại.`
  );
}

const rawCaption = String(post.fb_caption || post.title || 'AI & Quant Update').trim();
const rawComment = String(post.comment_text || '').trim();
const cleanTitle = String(post.title || rawCaption || 'AI Update')
  .replace(/\s+/g, ' ')
  .trim();

const COMMENT_CAPABLE = new Set([
  'facebook',
  'youtube',
  'threads',
  'x',
  'instagram',
  'instagram-standalone',
  'linkedin',
  'linkedin-page',
  'bluesky',
]);

function buildSettings(identifier) {
  switch (identifier) {
    case 'facebook':
      return {
        __type: 'facebook',
        post_type: 'post',
        ...(isVideo && cleanTitle ? { title: cleanTitle.slice(0, 100) } : {}),
      };
    case 'threads':
      return { __type: 'threads' };
    case 'youtube':
      return {
        __type: 'youtube',
        title: cleanTitle.slice(0, 100) || 'AI & Quant Update',
        type: 'public',
        selfDeclaredMadeForKids: 'no',
        tags: [],
      };
    case 'tiktok':
    case 'tiktok-business':
      return {
        __type: identifier,
        title: cleanTitle.slice(0, 90) || 'AI & Quant Update',
        privacy_level: 'SELF_ONLY',
        duet: true,
        stitch: true,
        comment: true,
        autoAddMusic: 'no',
        brand_content_toggle: false,
        brand_organic_toggle: false,
        video_made_with_ai: true,
        content_posting_method: 'UPLOAD',
      };
    case 'instagram':
    case 'instagram-standalone':
      return { __type: identifier, post_type: 'post' };
    case 'x':
      return { __type: 'x', who_can_reply_post: 'everyone', post_type: 'post' };
    case 'linkedin':
    case 'linkedin-page':
      return { __type: identifier, post_as_images_carousel: false };
    default:
      return { __type: identifier };
  }
}

function buildAffUrl(ident, medium) {
  if (chosenAff) {
    return `https://hhtech.cahy.io.vn/go/${chosenAff.slug}?utm_source=${ident}&utm_medium=${medium}&utm_campaign=${campaignTag}`;
  }
  return `https://hhtech.cahy.io.vn/?utm_source=${ident}&utm_medium=${medium}&utm_campaign=${campaignTag}`;
}

function buildChannelPost(ch) {
  const id = ch.identifier;
  const affCommentUrl = buildAffUrl(id, 'comment');
  const affDescUrl = buildAffUrl(id, 'desc');

  let captionText = rawCaption;
  if (!COMMENT_CAPABLE.has(id)) {
    const promoLine = chosenAff
      ? `${chosenAff.display_name} (${chosenAff.perk_badge || 'Đề xuất HHTech'}): ${affDescUrl}`
      : `Bộ công cụ AI & Quant HHTech: ${affDescUrl}`;
    captionText = `${rawCaption}\n\n${promoLine}`;
  }

  const value = [
    {
      content: truncateForChannel(captionText, id),
      image: [{ id: String(media.id), path: String(media.path) }],
    },
  ];

  if (COMMENT_CAPABLE.has(id)) {
    let affBlock = '';
    if (chosenAff) {
      if (id === 'x') {
        affBlock = `${chosenAff.display_name}: ${affCommentUrl}`;
      } else {
        affBlock = `Công cụ HHTech khuyên dùng: ${chosenAff.display_name} (${chosenAff.perk_badge || 'Ưu đãi chính thức'}) -> ${affCommentUrl}\nXem thêm tại: https://hhtech.cahy.io.vn`;
      }
    } else {
      affBlock = `Hệ sinh thái công cụ AI & Quant HHTech: ${affCommentUrl}`;
    }

    let fullComment;
    if (!rawComment) {
      fullComment = affBlock;
    } else if (id === 'x') {
      const suffix = `\n\n${affBlock}`;
      const budget = Math.max(40, MAX_LEN.x - xWeightedLength(suffix) - 2);
      const cutHead = xWeightedLength(rawComment) > budget ? `${trimToWeightedPrefix(rawComment, budget)}…` : rawComment;
      fullComment = `${cutHead}${suffix}`;
    } else if (id === 'threads') {
      const suffix = `\n\n${affBlock}`;
      const headBudget = Math.max(80, MAX_LEN.threads - [...suffix].length - 2);
      const chars = [...rawComment];
      const cutHead = chars.length > headBudget ? `${chars.slice(0, headBudget).join('')}…` : rawComment;
      fullComment = `${cutHead}${suffix}`;
    } else {
      fullComment = `${rawComment}\n\n${affBlock}`;
    }

    value.push({
      content: truncateForChannel(fullComment, id),
      image: [],
    });
  }

  return {
    integration: { id: String(ch.id) },
    value,
    settings: buildSettings(id),
  };
}

const nowIso = new Date().toISOString();
return targetChannels.map((ch) => ({
  json: {
    channel: ch.identifier,
    channel_name: ch.name || ch.identifier,
    aff_slug: chosenAff ? chosenAff.slug : 'home',
    payload: {
      type: 'now',
      date: nowIso,
      shortLink: false,
      tags: [],
      posts: [buildChannelPost(ch)],
    },
    video_url: renderedUrl,
    media_id: media.id,
    media_path: media.path,
  },
  pairedItem: { item: 0 },
}));
""".strip()


def run_psql(sql: str) -> str:
    res = subprocess.run(
        ["docker", "exec", "-i", "n8n-docker-postgres-1", "psql", "-v", "ON_ERROR_STOP=1", "-U", "dsqt", "-d", "n8n-dsqt", "-t", "-A"],
        input=sql,
        text=True,
        capture_output=True,
        check=True,
    )
    return res.stdout.strip()


def sql_quote(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def fetch_workflows() -> dict[str, dict]:
    ids_sql = ", ".join(sql_quote(w) for w in WORKFLOW_IDS)
    raw = run_psql(
        f"SELECT json_build_object('id', id, 'name', name, 'active', active, 'nodes', nodes::json, 'connections', connections::json)::text FROM workflow_entity WHERE id IN ({ids_sql});"
    )
    result = {}
    for line in raw.splitlines():
        line = line.strip()
        if line:
            obj = json.loads(line)
            result[obj["id"]] = obj
    return result


def patch_3oQ(wf: dict) -> tuple[list, dict]:
    nodes = wf["nodes"]
    conns = wf["connections"]

    aff_node_name = "Get Active Aff Products"
    existing_aff = next((n for n in nodes if n["name"] == aff_node_name), None)
    aff_node = {
        "parameters": {
            "method": "GET",
            "url": "http://hhtech-funnel:4010/api/public-products?linked_only=1",
            "options": {"timeout": 8000},
        },
        "id": existing_aff["id"] if existing_aff else str(uuid.uuid4()),
        "name": aff_node_name,
        "type": "n8n-nodes-base.httpRequest",
        "typeVersion": 4.2,
        "position": [3810, -208],
        "executeOnce": True,
        "onError": "continueRegularOutput",
    }

    if existing_aff:
        nodes = [aff_node if n["name"] == aff_node_name else n for n in nodes]
    else:
        nodes.append(aff_node)

    for n in nodes:
        if n["name"] == "Build Postiz Payload":
            n["parameters"]["jsCode"] = BUILD_POSTIZ_PAYLOAD_JS

    conns["Get Postiz Channels"] = {
        "main": [[{"node": aff_node_name, "type": "main", "index": 0}]]
    }
    conns[aff_node_name] = {
        "main": [[{"node": "Build Postiz Payload", "type": "main", "index": 0}]]
    }
    return nodes, conns


def patch_TS0i(wf: dict, cred_id: str) -> tuple[list, dict]:
    nodes = wf["nodes"]
    conns = wf["connections"]

    fetch_node_name = "Fetch DB Aff Plans"
    existing_fetch = next((n for n in nodes if n["name"] == fetch_node_name), None)
    fetch_node = {
        "parameters": {
            "method": "GET",
            "url": "http://hhtech-funnel:4010/api/admin/plans?format=video_cinema",
            "authentication": "genericCredentialType",
            "genericAuthType": "httpHeaderAuth",
            "options": {"timeout": 10000},
        },
        "id": existing_fetch["id"] if existing_fetch else str(uuid.uuid4()),
        "name": fetch_node_name,
        "type": "n8n-nodes-base.httpRequest",
        "typeVersion": 4.2,
        "position": [130, 100],
        "executeOnce": True,
        "onError": "continueRegularOutput",
        "credentials": {
            "httpHeaderAuth": {"id": cred_id, "name": CRED_NAME}
        },
    }

    if existing_fetch:
        nodes = [fetch_node if n["name"] == fetch_node_name else n for n in nodes]
    else:
        nodes.append(fetch_node)

    for n in nodes:
        if n["name"] == "Pick Affiliate Video Plan":
            old_code = n["parameters"]["jsCode"]
            idx = old_code.find("const body =")
            if idx == -1:
                idx = old_code.find("let body =")
            assert idx != -1, "Could not find body marker in Pick Affiliate Video Plan"
            prefix = old_code[:idx]
            new_tail = r"""let body = {};
try {
  const wb = $('Webhook (produce-aff-video)').first()?.json;
  if (wb && typeof wb === 'object') {
    body = (wb.body && typeof wb.body === 'object') ? wb.body : wb;
  }
} catch (_) {}

if (!body || (!body.title && !body.plan_id)) {
  const cur = $json || {};
  if (cur.body && typeof cur.body === 'object') {
    body = cur.body;
  } else if (cur.title || cur.plan_id) {
    body = cur;
  }
}

const dbPlansRaw = Array.isArray($json?.plans) ? $json.plans : [];
const linkedDbPlans = dbPlansRaw.filter(
  (p) => p && p.slug && p.affiliate_url && String(p.affiliate_url).trim().length > 0
);

const reqPublishMode = String(body.publish_mode || '').trim().toLowerCase();

if (body.title && body.slug) {
  const matchedLinked = linkedDbPlans.some((p) => p.slug === body.slug);
  const mode = ['draft', 'schedule', 'now'].includes(reqPublishMode)
    ? reqPublishMode
    : (matchedLinked ? 'now' : 'draft');
  return [{
    json: {
      plan_id: String(body.plan_id || `dyn-${body.slug}`),
      tag: String(body.tag || 'AFF-Custom'),
      slug: String(body.slug),
      theme: String(body.theme || 'cyber'),
      badge: String(body.badge || body.tag || 'HHTECH AFF').toUpperCase(),
      title: String(body.title),
      hook: String(body.hook || body.title),
      scene_mix: Array.isArray(body.scene_mix) && body.scene_mix.length >= 3
        ? body.scene_mix
        : ['hook', 'comparison', 'chart', 'stat', 'point', 'outro'],
      goal: String(body.goal || `Chốt chuyển đổi qua /go/${body.slug}`),
      cta_url: String(body.cta_url || `hhtech.cahy.io.vn/go/${body.slug}`),
      cta_label: String(body.cta_label || 'XEM LINK ĐỐI TÁC Ở BÌNH LUẬN'),
      context_summary: String(body.context_summary || ''),
      publish_mode: mode,
    },
  }];
}

const reqId = String(body.plan_id || '').trim();
if (reqId) {
  const fromDb = dbPlansRaw.find((p) => p.plan_code === reqId);
  if (fromDb) {
    const hasAff = Boolean(fromDb.affiliate_url && String(fromDb.affiliate_url).trim());
    const mode = ['draft', 'schedule', 'now'].includes(reqPublishMode)
      ? reqPublishMode
      : (hasAff ? 'now' : 'draft');
    return [{
      json: {
        plan_id: fromDb.plan_code,
        tag: fromDb.tag || 'AFF-Custom',
        slug: fromDb.slug,
        theme: 'cyber',
        badge: String(fromDb.tag || 'HHTECH AFF').toUpperCase(),
        title: fromDb.title,
        hook: fromDb.hook || fromDb.title,
        scene_mix: Array.isArray(fromDb.scene_mix) && fromDb.scene_mix.length >= 3
          ? fromDb.scene_mix
          : ['hook', 'comparison', 'chart', 'stat', 'point', 'outro'],
        goal: fromDb.angle || `Chốt chuyển đổi ${fromDb.source_name || fromDb.slug} qua /go/${fromDb.slug}`,
        cta_url: `hhtech.cahy.io.vn/go/${fromDb.slug}`,
        cta_label: fromDb.cta_label || 'XEM LINK ĐỐI TÁC Ở BÌNH LUẬN',
        context_summary: '',
        publish_mode: mode,
      },
    }];
  }
}

if (linkedDbPlans.length > 0) {
  const vnNow = new Date(Date.now() + 7 * 3600 * 1000);
  const daysSinceEpoch = Math.floor(vnNow.getTime() / 86400000);
  const halfSlot = vnNow.getUTCHours() >= 15 ? 1 : 0;
  const chosenDb = linkedDbPlans[(daysSinceEpoch * 2 + halfSlot) % linkedDbPlans.length];
  const mode = ['draft', 'schedule', 'now'].includes(reqPublishMode) ? reqPublishMode : 'now';
  return [{
    json: {
      plan_id: chosenDb.plan_code,
      tag: chosenDb.tag || 'AFF-Custom',
      slug: chosenDb.slug,
      theme: 'cyber',
      badge: String(chosenDb.tag || 'HHTECH AFF').toUpperCase(),
      title: chosenDb.title,
      hook: chosenDb.hook || chosenDb.title,
      scene_mix: Array.isArray(chosenDb.scene_mix) && chosenDb.scene_mix.length >= 3
        ? chosenDb.scene_mix
        : ['hook', 'comparison', 'chart', 'stat', 'point', 'outro'],
      goal: chosenDb.angle || `Chốt chuyển đổi ${chosenDb.source_name || chosenDb.slug} qua /go/${chosenDb.slug}`,
      cta_url: `hhtech.cahy.io.vn/go/${chosenDb.slug}`,
      cta_label: chosenDb.cta_label || 'XEM LINK ĐỐI TÁC Ở BÌNH LUẬN',
      context_summary: '',
      publish_mode: mode,
    },
  }];
}

let chosen = reqId ? PLANS.find((p) => p.plan_id === reqId) : null;
if (!chosen) {
  const vnNow = new Date(Date.now() + 7 * 3600 * 1000);
  const daysSinceEpoch = Math.floor(vnNow.getTime() / 86400000);
  const halfSlot = vnNow.getUTCHours() >= 15 ? 1 : 0;
  chosen = PLANS[(daysSinceEpoch * 2 + halfSlot) % PLANS.length];
}
const fallbackMode = ['draft', 'schedule', 'now'].includes(reqPublishMode) ? reqPublishMode : 'draft';
return [{ json: { ...chosen, publish_mode: fallbackMode } }];"""
            n["parameters"]["jsCode"] = prefix + new_tail

    for trigger_name in [
        "Schedule (11:30, 19:30)",
        "Manual Trigger (Produce Affiliate Video)",
        "Webhook (produce-aff-video)",
    ]:
        if trigger_name in conns or any(n["name"] == trigger_name for n in nodes):
            conns[trigger_name] = {
                "main": [[{"node": fetch_node_name, "type": "main", "index": 0}]]
            }

    conns[fetch_node_name] = {
        "main": [[{"node": "Pick Affiliate Video Plan", "type": "main", "index": 0}]]
    }
    return nodes, conns


def update_workflow_db(wf_id: str, nodes: list, conns: dict) -> str:
    new_vid = str(uuid.uuid4())
    nodes_json = json.dumps(nodes, ensure_ascii=False)
    conns_json = json.dumps(conns, ensure_ascii=False)
    sql = (
        f"UPDATE workflow_entity SET "
        f"nodes = {sql_quote(nodes_json)}::json, "
        f"connections = {sql_quote(conns_json)}::json, "
        f'"versionId" = {sql_quote(new_vid)}, '
        f'"versionCounter" = COALESCE("versionCounter", 1) + 1, '
        f'"updatedAt" = NOW(), '
        f"active = TRUE "
        f"WHERE id = {sql_quote(wf_id)}; "
        f'INSERT INTO workflow_history ("versionId", "workflowId", authors, "createdAt", "updatedAt", nodes, connections, autosaved) '
        f"SELECT {sql_quote(new_vid)}, {sql_quote(wf_id)}, 'Hai DM', NOW(), NOW(), "
        f"{sql_quote(nodes_json)}::json, {sql_quote(conns_json)}::json, FALSE;"
    )
    run_psql(sql)
    return new_vid


def main() -> None:
    cred_id = run_psql(
        f"SELECT id FROM credentials_entity WHERE name = {sql_quote(CRED_NAME)} AND type = 'httpHeaderAuth' LIMIT 1;"
    )
    assert cred_id, f"Credential {CRED_NAME} not found"

    BACKUP_PATH.parent.mkdir(parents=True, exist_ok=True)
    workflows = fetch_workflows()
    assert len(workflows) == 2, f"Expected 2 workflows, got {list(workflows.keys())}"
    if not BACKUP_PATH.exists():
        BACKUP_PATH.write_text(json.dumps(workflows, ensure_ascii=False, indent=2), encoding="utf-8")
        print("Backed up workflows to", BACKUP_PATH)

    nodes_3oQ, conns_3oQ = patch_3oQ(workflows["3oQ02LoxBMTKcCXr"])
    vid_3oQ = update_workflow_db("3oQ02LoxBMTKcCXr", nodes_3oQ, conns_3oQ)

    nodes_TS0i, conns_TS0i = patch_TS0i(workflows["TS0iIyy11xfB3a5K"], cred_id)
    vid_TS0i = update_workflow_db("TS0iIyy11xfB3a5K", nodes_TS0i, conns_TS0i)

    for wf_id, vid in [("3oQ02LoxBMTKcCXr", vid_3oQ), ("TS0iIyy11xfB3a5K", vid_TS0i)]:
        res = subprocess.run(
            ["docker", "exec", "n8n-docker-n8n-1", "n8n", "publish:workflow", f"--id={wf_id}", f"--versionId={vid}"],
            text=True,
            capture_output=True,
            check=True,
        )
        print(f"Published {wf_id} @ {vid}:", res.stdout.strip() or "OK")


if __name__ == "__main__":
    main()
