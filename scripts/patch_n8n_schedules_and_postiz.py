#!/usr/bin/env python3
"""Patch n8n workflows 3oQ02LoxBMTKcCXr and TS0iIyy11xfB3a5K:
1. Fix X weighted-length truncation for Vietnamese Unicode + accurate per-channel limits.
2. Isolate Postiz publishing per channel (1 item/channel + continueRegularOutput) so 1 error doesn't block other channels.
3. Expand 3oQ02LoxBMTKcCXr schedule to 4 VN prime slots/day (08:00, 12:00, 17:30, 20:30).
4. Add 2-slot VN schedule trigger (11:30, 19:30) to TS0iIyy11xfB3a5K with slot-aware plan selection & publish_mode support.
"""

import json
import subprocess
import uuid
from pathlib import Path

BACKUP_PATH = Path("/home/cahy/dsqt/ai-money-funnel/backups/workflows_pre_schedule_fix.json")
WORKFLOW_IDS = ["3oQ02LoxBMTKcCXr", "TS0iIyy11xfB3a5K"]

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

const channels = $input
  .all()
  .map((i) => i.json)
  .filter((c) => c && c.id && c.identifier && !c.disabled);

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

function buildChannelPost(ch) {
  const id = ch.identifier;
  const value = [
    {
      content: truncateForChannel(rawCaption, id),
      image: [{ id: String(media.id), path: String(media.path) }],
    },
  ];
  if (rawComment && COMMENT_CAPABLE.has(id)) {
    value.push({
      content: truncateForChannel(rawComment, id),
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


NORMALIZE_POSTIZ_RESULT_JS = r"""
const items = $input.all();
const ids = [];
const errors = [];

for (const item of items) {
  const j = item.json || {};
  if (item.error || j.error) {
    const errObj = item.error || j.error;
    errors.push(typeof errObj === 'string' ? errObj : JSON.stringify(errObj));
    continue;
  }
  if (Array.isArray(j)) {
    for (const el of j) {
      if (el && (el.postId || el.id)) {
        ids.push(String(el.postId || el.id));
      }
    }
  } else if (j.postId || j.id) {
    ids.push(String(j.postId || j.id));
  }
}

if (ids.length === 0) {
  throw new Error('Postiz publish failed on all channels: ' + JSON.stringify(errors));
}

let videoUrl = '';
try {
  videoUrl = $('Build Postiz Payload').first()?.json?.video_url || '';
} catch (_) {}

return [
  {
    json: {
      fb_post_id: `postiz:${ids.join(',')}`,
      video_url: videoUrl,
      published_count: ids.length,
      failed_channels: errors,
    },
    pairedItem: { item: 0 },
  },
];
""".strip()


BUILD_POSTIZ_VIDEO_DRAFT_HEADER = r"""
const TAG_MAP = {"AFF-VPS": "tag_dcb1e1f87d9544fa", "AFF-TradingView": "tag_797139caeb3a40a4", "AFF-Exchange": "tag_8c5f75476e524ede", "AFF-AITools": "tag_4a2e71f19e934ad1", "HHTech-Funnel": "tag_1ffe8642787d41b1", "AFF-Exness": "tag_0b744ca33dd64785", "AFF-PropFirm": "tag_a9e0619f56f24e95", "AFF-Make-n8n": "tag_3f6d6b41c59042e2", "AFF-GPUCloud": "tag_97ea8fcd225c4b3e"};
""".strip()


BUILD_POSTIZ_VIDEO_DRAFT_BODY = SHARED_TRUNCATE_JS + r"""

const planInput = $('Pick Affiliate Video Plan').first()?.json || {};
const script = $('Parse Cinema Script').first()?.json || {};
const media = $('Upload Video to Postiz').first()?.json || {};
if (!media.id || !media.path) {
  throw new Error('Upload Video to Postiz không trả về media.id / media.path');
}

const channels = $input
  .all()
  .map((i) => i.json)
  .filter((c) => c && c.id && c.identifier && !c.disabled);

if (channels.length === 0) {
  throw new Error('Postiz chưa có kênh kết nối nào đang hoạt động');
}

function buildLink(slug, pid, ident) {
  if (slug === 'starter_kit' || slug === 'b2b_setup') {
    const offer = slug === 'b2b_setup' ? 'b2b_setup' : 'starter_kit';
    return `https://hhtech.cahy.io.vn/?offer=${offer}&utm_source=${ident}&utm_medium=video&utm_campaign=${pid}`;
  }
  return `https://hhtech.cahy.io.vn/go/${slug}?utm_source=${ident}&utm_medium=video&utm_campaign=${pid}`;
}

const rawMode = String(planInput.publish_mode || 'draft').trim().toLowerCase();
const publishMode = ['draft', 'schedule', 'now'].includes(rawMode) ? rawMode : 'draft';

function nextSlotIso() {
  if (publishMode === 'now') return new Date().toISOString();
  const vnNow = new Date(Date.now() + 7 * 3600 * 1000);
  const y = vnNow.getUTCFullYear();
  const m = vnNow.getUTCMonth();
  const d = vnNow.getUTCDate();
  const h = vnNow.getUTCHours();
  const min = vnNow.getUTCMinutes();
  const curMins = h * 60 + min;
  // VN slots: 11:30 (04:30 UTC) and 19:30 (12:30 UTC)
  if (curMins < 11 * 60 + 20) {
    return new Date(Date.UTC(y, m, d, 4, 30, 0)).toISOString();
  }
  if (curMins < 19 * 60 + 20) {
    return new Date(Date.UTC(y, m, d, 12, 30, 0)).toISOString();
  }
  return new Date(Date.UTC(y, m, d + 1, 4, 30, 0)).toISOString();
}

const schedIso = nextSlotIso();
const cleanTitle = String(script.title || 'HHTech Quant Video').replace(/\s+/g, ' ').trim();
const COMMENT_CAPABLE = new Set(['facebook', 'youtube', 'threads', 'x', 'instagram', 'instagram-standalone', 'linkedin', 'linkedin-page', 'bluesky']);

const tagName = String(script.tag || '').trim();
const tagId = TAG_MAP[tagName];
const tags = tagId ? [{ value: tagId, label: tagName }] : [];

function buildPostForChannel(ch) {
  const ident = ch.identifier;
  const affLink = buildLink(script.slug || 'vps', script.plan_id || 'aff', ident);
  const baseCaption = (ident === 'x' || ident === 'threads')
    ? `[${script.plan_id}] ${cleanTitle}\n\n${affLink}`
    : `[${script.plan_id}] ${script.caption}\n\nLink chi tiết: ${affLink}`;
  const fullCaption = truncateForChannel(baseCaption, ident);
  const value = [{ content: fullCaption, image: [{ id: String(media.id), path: String(media.path) }] }];
  if (COMMENT_CAPABLE.has(ident)) {
    const commentBody = `${script.comment_text ? script.comment_text + '\n\n' : ''}Truy cập tại đây: ${affLink}`;
    value.push({
      content: truncateForChannel(commentBody, ident),
      image: [],
    });
  }

  let settings = { __type: ident };
  if (ident === 'youtube') {
    settings = { __type: 'youtube', title: cleanTitle.slice(0, 100), type: 'public', selfDeclaredMadeForKids: 'no', tags: [] };
  } else if (ident === 'facebook') {
    settings = { __type: 'facebook', post_type: 'post', title: cleanTitle.slice(0, 100) };
  } else if (ident === 'x') {
    settings = { __type: 'x', who_can_reply_post: 'everyone', post_type: 'post' };
  } else if (ident === 'threads') {
    settings = { __type: 'threads' };
  } else if (ident === 'tiktok' || ident === 'tiktok-business') {
    settings = {
      __type: ident,
      title: cleanTitle.slice(0, 90),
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
  } else if (ident === 'instagram' || ident === 'instagram-standalone') {
    settings = { __type: ident, post_type: 'post' };
  }
  return { integration: { id: String(ch.id) }, value, settings };
}

return channels.map((ch) => ({
  json: {
    channel: ch.identifier,
    channel_name: ch.name || ch.identifier,
    payload: {
      type: publishMode,
      date: schedIso,
      shortLink: false,
      tags,
      posts: [buildPostForChannel(ch)],
    },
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
    old_sched_name = None

    for n in nodes:
        if n["type"] == "n8n-nodes-base.scheduleTrigger":
            old_sched_name = n["name"]
            new_sched_name = "Schedule (08:00, 12:00, 17:30, 20:30)"
            n["name"] = new_sched_name
            n["parameters"] = {
                "rule": {
                    "interval": [
                        {"field": "cronExpression", "expression": "0 0 8,12 * * *"},
                        {"field": "cronExpression", "expression": "0 30 17,20 * * *"},
                    ]
                }
            }
            if old_sched_name in conns and old_sched_name != new_sched_name:
                conns[new_sched_name] = conns.pop(old_sched_name)
        elif n["name"] == "Build Postiz Payload":
            n["parameters"]["jsCode"] = BUILD_POSTIZ_PAYLOAD_JS
        elif n["name"] == "Publish via Postiz":
            n["onError"] = "continueRegularOutput"
        elif n["name"] == "Normalize Postiz Result":
            n["parameters"]["jsCode"] = NORMALIZE_POSTIZ_RESULT_JS

    return nodes, conns


def patch_TS0i(wf: dict) -> tuple[list, dict]:
    nodes = wf["nodes"]
    conns = wf["connections"]

    has_schedule = any(n["type"] == "n8n-nodes-base.scheduleTrigger" for n in nodes)
    sched_name = "Schedule (11:30, 19:30)"
    sched_rule = {
        "rule": {
            "interval": [
                {"field": "cronExpression", "expression": "0 30 11,19 * * *"},
            ]
        }
    }
    if not has_schedule:
        nodes.insert(0, {
            "parameters": sched_rule,
            "id": str(uuid.uuid4()),
            "name": sched_name,
            "type": "n8n-nodes-base.scheduleTrigger",
            "typeVersion": 1.2,
            "position": [0, -200],
        })
    else:
        for n in nodes:
            if n["type"] == "n8n-nodes-base.scheduleTrigger":
                old_name = n["name"]
                n["name"] = sched_name
                n["parameters"] = sched_rule
                if old_name != sched_name and old_name in conns:
                    conns[sched_name] = conns.pop(old_name)

    conns[sched_name] = {
        "main": [[{"node": "Pick Affiliate Video Plan", "type": "main", "index": 0}]]
    }

    for n in nodes:
        if n["name"] == "Pick Affiliate Video Plan":
            old_code = n["parameters"]["jsCode"]
            # Preserve PLANS constant array at top, replace tail logic
            tail_marker = "const body = ($json.body && typeof $json.body === 'object') ? $json.body : $json;"
            idx = old_code.find(tail_marker)
            assert idx != -1, "Could not find body marker in Pick Affiliate Video Plan"
            prefix = old_code[:idx]
            new_tail = r"""const body = ($json.body && typeof $json.body === 'object') ? $json.body : $json;
const reqPublishMode = String(body.publish_mode || 'draft').trim().toLowerCase();
const publish_mode = ['draft', 'schedule', 'now'].includes(reqPublishMode) ? reqPublishMode : 'draft';

if (body.title && body.slug) {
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
      publish_mode,
    },
  }];
}

const reqId = String(body.plan_id || '').trim();
let chosen = reqId ? PLANS.find((p) => p.plan_id === reqId) : null;
if (!chosen) {
  const vnNow = new Date(Date.now() + 7 * 3600 * 1000);
  const daysSinceEpoch = Math.floor(vnNow.getTime() / 86400000);
  const halfSlot = vnNow.getUTCHours() >= 15 ? 1 : 0; // 0 = 11:30 VN, 1 = 19:30 VN
  chosen = PLANS[(daysSinceEpoch * 2 + halfSlot) % PLANS.length];
}
return [{ json: { ...chosen, publish_mode } }];"""
            n["parameters"]["jsCode"] = prefix + new_tail
        elif n["name"] == "Build Postiz Video Draft":
            old_code = n["parameters"]["jsCode"]
            tag_line = next((l for l in old_code.splitlines() if l.startswith("const TAG_MAP")), BUILD_POSTIZ_VIDEO_DRAFT_HEADER)
            n["parameters"]["jsCode"] = tag_line + "\n" + BUILD_POSTIZ_VIDEO_DRAFT_BODY
        elif n["name"] == "Save Video Draft to Postiz":
            n["onError"] = "continueRegularOutput"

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
    BACKUP_PATH.parent.mkdir(parents=True, exist_ok=True)
    workflows = fetch_workflows()
    assert len(workflows) == 2, f"Expected 2 workflows, got {list(workflows.keys())}"
    if not BACKUP_PATH.exists():
        BACKUP_PATH.write_text(json.dumps(workflows, ensure_ascii=False, indent=2), encoding="utf-8")
        print("Backed up workflows to", BACKUP_PATH)

    nodes_3oQ, conns_3oQ = patch_3oQ(workflows["3oQ02LoxBMTKcCXr"])
    vid_3oQ = update_workflow_db("3oQ02LoxBMTKcCXr", nodes_3oQ, conns_3oQ)

    nodes_TS0i, conns_TS0i = patch_TS0i(workflows["TS0iIyy11xfB3a5K"])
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
