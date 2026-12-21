#!/usr/bin/env python3
"""Backup and upgrade the 3 n8n video workflows to Viral Cinema Pro v2."""

import json
import subprocess
import uuid
from pathlib import Path

BACKUP_PATH = Path("/home/cahy/dsqt/ai-money-funnel/backups/workflows_pre_v2.json")
PLAN_JSON_PATH = Path("/home/cahy/dsqt/ai-money-funnel/affiliate-video-plan.json")
ORG_ID = "bdebcb09-325f-404d-a8de-e18c7b86f4f7"
WORKFLOW_IDS = ["3oQ02LoxBMTKcCXr", "uLnn0o3XfbOHVbDu", "TS0iIyy11xfB3a5K"]

VIRAL_TECH_PROMPT = """Bạn là đạo diễn & biên kịch video ngắn triệu view (YouTube Shorts / Reels / TikTok dài 42–58 giây) cho kênh HHTech AI & Quant tại Việt Nam.
Dựa vào nội dung bài viết, thông số GitHub API và README kỹ thuật được cung cấp, hãy viết kịch bản ĐÚNG 6 CẢNH theo cấu trúc giữ chân cao nhất của Cinema Pro v2:

1. Cảnh 1 (`kind: "hook"`): 1.8s Scroll-Stopper! Câu narration ĐẦU TIÊN tối đa 12 từ, đánh thẳng vào chi phí bị mất, đi ngược đám đông, hoặc con số gây tò mò cực mạnh (TUYỆT ĐỐI KHÔNG mở kiểu "Hôm nay chúng ta tìm hiểu..."). `headline` <= 7 từ có số liệu. `bullets`: 2 ý cực ngắn.
2. Cảnh 2 (`kind: "comparison"`): Đối chiếu CÁCH CŨ vs CÔNG CỤ MỚI (`left_label`, `left_value`, `right_label`, `right_value` ngắn gọn súc tích, không cần bullets dài).
3. Cảnh 3 (`kind: "chart"` hoặc `"stat"`): Nếu là `"chart"`, bắt buộc có `chart_data` (mảng 6–10 con số thực tế), `chart_label` (IN HOA NGẮN), `stat` (vd `"+340%"`, `"14.2k"`), `stat_label`, 2 `bullets`. Nếu là `"stat"`, điền `stat`, `stat_label`, 2 `bullets`.
4. Cảnh 4 (`kind: "point"`, `tag: "CƠ CHẾ LÕI"`): Đi thẳng vào kiến trúc, thuật toán, API hoặc pipeline thật đọc được từ nguồn (2–3 `bullets` kỹ thuật <= 6 từ/ý).
5. Cảnh 5 (`kind: "point"`, `tag: "GIỚI HẠN THỰC TẾ"`): Thẳng thắn nêu đánh đổi, bug, chi phí GPU/RAM hoặc trường hợp không nên dùng (2 `bullets`).
6. Cảnh 6 (`kind: "outro"`, `tag: "LINK & TEMPLATE"`): Seamless Loop — câu chốt nối mượt về vấn đề ở Cảnh 1 + kêu gọi lấy link mã nguồn/template ở bình luận đầu tiên (`headline`: "Link chi tiết dưới bình luận", `bullets`: ["Lưu lại test cho dự án AI tiếp theo"]).

QUY TẮC BẮT BUỘC:
- `headline`: CỰC NGẮN <= 7 từ, ưu tiên có con số/từ khóa mạnh, không dấu chấm cuối.
- Mỗi `bullet`: <= 6 từ, cụm từ khóa súc tích.
- `narration` (tiếng Việt): Nhịp nhanh, sắc bén, tự nhiên như người thật nói. Mỗi cảnh ĐÚNG **16–28 từ** để tổng video ~42–58 giây (tỉ lệ xem hết cao). Chỉ dùng chữ, dấu phẩy, dấu chấm; KHÔNG emoji, KHÔNG markdown.
- `image_prompt` (tiếng Anh, 10–18 từ cho MỖI cảnh): Dark tech editorial photography, moody rim lighting, no text, no watermark.
- `theme`: Chọn 1 trong 4: `"cyber"`, `"emerald"`, `"amber"`, `"crimson"`.

Trả về DUY NHẤT JSON hợp lệ:
{
  "title": "Tiêu đề ngắn gọn",
  "theme": "emerald",
  "scenes": [
    { "kind": "hook", "tag": "SCROLL STOPPER", "headline": "...", "bullets": ["...", "..."], "image_prompt": "...", "narration": "..." },
    { "kind": "comparison", "tag": "SO SÁNH THỰC TẾ", "headline": "...", "left_label": "CÁCH CŨ", "left_value": "...", "right_label": "CÔNG CỤ MỚI", "right_value": "...", "bullets": [], "image_prompt": "...", "narration": "..." },
    { "kind": "chart", "tag": "HIỆU SUẤT THẬT", "headline": "...", "stat": "...", "stat_label": "...", "chart_label": "...", "chart_data": [12, 24, 38, 55, 79, 100], "bullets": ["...", "..."], "image_prompt": "...", "narration": "..." },
    { "kind": "point", "tag": "CƠ CHẾ LÕI", "headline": "...", "bullets": ["...", "...", "..."], "image_prompt": "...", "narration": "..." },
    { "kind": "point", "tag": "GIỚI HẠN THỰC TẾ", "headline": "...", "bullets": ["...", "..."], "image_prompt": "...", "narration": "..." },
    { "kind": "outro", "tag": "LINK & TEMPLATE", "headline": "Link chi tiết dưới bình luận", "bullets": ["Lưu lại test ngay cho hệ thống"], "image_prompt": "...", "narration": "..." }
  ]
}"""

VIRAL_AFFILIATE_PROMPT = """Bạn là đạo diễn & biên kịch video ngắn triệu view (YouTube Shorts / Reels / TikTok 40–55 giây) cho kênh HHTech AI & Quant.
Hãy viết kịch bản ĐÚNG 6 CẢNH theo đúng thứ tự `scene_mix` được cung cấp để đạt Retention cao nhất và click tự nhiên (không sặc mùi quảng cáo):

1. `hook`: 1.8s Scroll-Stopper! Câu `narration` đầu tiên <= 12 từ đánh thẳng vào nỗi đau mất tiền/tốn công. `headline` <= 7 từ BẮT BUỘC có con số nổi bật (vd: "3.5 triệu SaaS vs 1 VPS 150k"). 2 `bullets` cực ngắn.
2. `comparison`: Đối chiếu sắc nét 2 cột (`left_label`, `left_value`, `right_label`, `right_value` ngắn gọn, con số rõ ràng).
3. `chart`: BẮT BUỘC có `chart_data` (mảng 6–10 số tăng/giảm hợp lý), `chart_label` (IN HOA NGẮN), `stat` (vd `"+340%"` hoặc `"-95%"`), `stat_label`, 2 `bullets`.
4. `stat`: `stat` gây bất ngờ, `stat_label` <= 4 từ, 2 `bullets` chứng minh thực tế.
5. `point`: 2–3 `bullets` kỹ thuật <= 6 từ/ý (kiến trúc Docker/Webhook/Bot thật).
6. `outro`: Seamless Loop — câu cuối nối mượt lại ý Hook mở đầu + mời người xem lấy link/template hữu ích ở bình luận đầu tiên.

QUY TẮC BẮT BUỘC:
- `narration` tiếng Việt tự nhiên, sắc gọn, **16–26 từ/cảnh** (tổng video ~40–55 giây). Không emoji, không markdown, không ký tự lạ.
- `image_prompt` tiếng Anh chân thực (10–18 từ/cảnh): cinematic dark tech server/trading/automation editorial photography, dramatic moody lighting, no text, no watermark.
- `caption` hấp dẫn dưới video (2–3 câu ngắn, không nhồi hashtag rác).
- `comment_text` tự nhiên hữu ích để ghim bình luận kèm link.

Trả về DUY NHẤT JSON hợp lệ:
{"title":"...","caption":"...","comment_text":"...","scenes":[{"kind":"...","tag":"...","headline":"...","bullets":["..."],"stat":"","stat_label":"","chart_data":[],"chart_label":"","left_label":"","left_value":"","right_label":"","right_value":"","image_prompt":"...","narration":"..."}]}"""


def run_psql(container: str, user_env_or_val: str, db_env_or_val: str, sql: str, is_env: bool = False) -> str:
    if is_env:
        cmd = [
            "docker", "exec", "-i", container,
            "sh", "-c", f'psql -v ON_ERROR_STOP=1 -U "${user_env_or_val}" -d "${db_env_or_val}" -t -A',
        ]
    else:
        cmd = [
            "docker", "exec", "-i", container,
            "psql", "-v", "ON_ERROR_STOP=1", "-U", user_env_or_val, "-d", db_env_or_val, "-t", "-A",
        ]
    res = subprocess.run(cmd, input=sql, text=True, capture_output=True, check=True)
    return res.stdout.strip()


def sql_quote(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def fetch_postiz_tags() -> dict[str, str]:
    raw = run_psql(
        "postiz-postgres",
        "POSTGRES_USER",
        "POSTGRES_DB",
        f'SELECT name || \'|\' || id FROM "Tags" WHERE "orgId" = {sql_quote(ORG_ID)} AND "deletedAt" IS NULL;',
        is_env=True,
    )
    tag_map: dict[str, str] = {}
    for line in raw.splitlines():
        if "|" in line:
            name, tid = line.split("|", 1)
            tag_map[name.strip()] = tid.strip()
    return tag_map


def fetch_workflows() -> dict[str, dict]:
    ids_sql = ", ".join(sql_quote(w) for w in WORKFLOW_IDS)
    raw = run_psql(
        "n8n-docker-postgres-1",
        "dsqt",
        "n8n-dsqt",
        f"SELECT json_build_object('id', id, 'name', name, 'active', active, 'nodes', nodes::json, 'connections', connections::json)::text FROM workflow_entity WHERE id IN ({ids_sql});",
    )
    result: dict[str, dict] = {}
    for line in raw.splitlines():
        line = line.strip()
        if not line:
            continue
        obj = json.loads(line)
        result[obj["id"]] = obj
    return result


def patch_3oQ(wf: dict) -> tuple[list, dict]:
    nodes = wf["nodes"]
    conns = wf["connections"]
    for n in nodes:
        if n["name"] == "Write Video Script (OpenAI)":
            n["parameters"]["responses"]["values"][0]["content"] = VIRAL_TECH_PROMPT
        elif n["name"] == "Parse Video Script":
            code = n["parameters"]["jsCode"]
            code = code.replace("channelName: 'AI & Tech Daily'", "channelName: 'HHTECH QUANT'")
            n["parameters"]["jsCode"] = code
        elif n["name"] == "Render Motion Video (Remotion)":
            jb = n["parameters"].get("jsonBody", "")
            n["parameters"]["jsonBody"] = jb.replace("go.cahy.io.vn", "hhtech.cahy.io.vn")
    return nodes, conns


def patch_uLnn(wf: dict) -> tuple[list, dict]:
    nodes = wf["nodes"]
    conns = wf["connections"]
    for n in nodes:
        if n["name"] == "Write Video Script (OpenAI)":
            n["parameters"]["responses"]["values"][0]["content"] = VIRAL_TECH_PROMPT
        elif n["name"] == "Parse Video Script":
            code = n["parameters"]["jsCode"]
            code = code.replace("channelName: 'AI & Tech Daily'", "channelName: 'HHTECH QUANT'")
            n["parameters"]["jsCode"] = code
        elif n["name"] == "Render Motion Video (Remotion)":
            n["onError"] = "continueErrorOutput"
            n["parameters"]["jsonBody"] = (
                "={{ JSON.stringify({\n"
                "  title: $('Parse Video Script').first().json.title,\n"
                "  badge: $('Parse Video Script').first().json.badge,\n"
                "  channelName: $('Parse Video Script').first().json.channelName,\n"
                "  voice: $('Parse Video Script').first().json.voice,\n"
                "  theme: $('Parse Video Script').first().json.theme,\n"
                "  style: 'cinema',\n"
                "  cta_url: 'hhtech.cahy.io.vn',\n"
                "  cta_label: 'NHẬN TEMPLATE & LINK MÃ NGUỒN Ở BÌNH LUẬN',\n"
                "  image_url: $('Parse Video Script').first().json.image_url,\n"
                "  auto_generate_images: true,\n"
                "  scenes: $('Parse Video Script').first().json.scenes\n"
                "}) }}"
            )
        elif n["name"] == "Render bang-motion":
            n.pop("onError", None)

    conns["Parse Video Script"] = {
        "main": [[{"node": "Render Motion Video (Remotion)", "type": "main", "index": 0}]]
    }
    conns["Render Motion Video (Remotion)"] = {
        "main": [
            [{"node": "Pick Video Result", "type": "main", "index": 0}],
            [{"node": "Render bang-motion", "type": "main", "index": 0}],
        ]
    }
    conns["Render bang-motion"] = {
        "main": [[{"node": "Pick Video Result", "type": "main", "index": 0}]]
    }
    return nodes, conns


def patch_TS0i(wf: dict, tag_map: dict[str, str]) -> tuple[list, dict]:
    nodes = wf["nodes"]
    conns = wf["connections"]
    tag_map_js = json.dumps(tag_map, ensure_ascii=False)
    plans_data = json.loads(PLAN_JSON_PATH.read_text(encoding="utf-8"))
    plans_js = json.dumps(plans_data["plans"], ensure_ascii=False)
    new_pick_code = f"""const PLANS = {plans_js};
const body = ($json.body && typeof $json.body === 'object') ? $json.body : $json;
if (body.title && body.slug) {{
  return [{{
    json: {{
      plan_id: String(body.plan_id || `dyn-${{body.slug}}`),
      tag: String(body.tag || 'AFF-Custom'),
      slug: String(body.slug),
      theme: String(body.theme || 'cyber'),
      badge: String(body.badge || body.tag || 'HHTECH AFF').toUpperCase(),
      title: String(body.title),
      hook: String(body.hook || body.title),
      scene_mix: Array.isArray(body.scene_mix) && body.scene_mix.length >= 3
        ? body.scene_mix
        : ['hook', 'comparison', 'chart', 'stat', 'point', 'outro'],
      goal: String(body.goal || `Chốt chuyển đổi qua /go/${{body.slug}}`),
      cta_url: String(body.cta_url || `hhtech.cahy.io.vn/go/${{body.slug}}`),
      cta_label: String(body.cta_label || 'XEM LINK ĐỐI TÁC Ở BÌNH LUẬN'),
      context_summary: String(body.context_summary || ''),
    }},
  }}];
}}
const reqId = String(body.plan_id || '').trim();
let chosen = reqId ? PLANS.find((p) => p.plan_id === reqId) : null;
if (!chosen) {{
  const day = new Date().getDate();
  chosen = PLANS[day % PLANS.length];
}}
return [{{ json: chosen }}];"""

    new_build_code = f"""const TAG_MAP = {tag_map_js};
const script = $('Parse Cinema Script').first()?.json || {{}};
const media = $('Upload Video to Postiz').first()?.json || {{}};
if (!media.id || !media.path) {{
  throw new Error('Upload Video to Postiz không trả về media.id / media.path');
}}

const channels = $input
  .all()
  .map((i) => i.json)
  .filter((c) => c && c.id && c.identifier && !c.disabled);

if (channels.length === 0) {{
  throw new Error('Postiz chưa có kênh kết nối nào đang hoạt động');
}}

function buildLink(slug, pid, ident) {{
  if (slug === 'starter_kit' || slug === 'b2b_setup') {{
    const offer = slug === 'b2b_setup' ? 'b2b_setup' : 'starter_kit';
    return `https://hhtech.cahy.io.vn/?offer=${{offer}}&utm_source=${{ident}}&utm_medium=video&utm_campaign=${{pid}}`;
  }}
  return `https://hhtech.cahy.io.vn/go/${{slug}}?utm_source=${{ident}}&utm_medium=video&utm_campaign=${{pid}}`;
}}

const tomorrow = new Date(Date.now() + 86400000);
const schedIso = `${{tomorrow.toISOString().slice(0, 10)}}T12:30:00.000Z`;
const cleanTitle = String(script.title || 'HHTech Quant Video').replace(/\\s+/g, ' ').trim();
const COMMENT_CAPABLE = new Set(['facebook', 'youtube', 'threads', 'x', 'instagram', 'instagram-standalone', 'linkedin', 'linkedin-page', 'bluesky']);

const tagName = String(script.tag || '').trim();
const tagId = TAG_MAP[tagName];
const tags = tagId ? [{{ value: tagId, label: tagName }}] : [];

const MAX_LEN = {{ x: 275, bluesky: 295, threads: 495, tiktok: 2150, 'tiktok-business': 2150, youtube: 4900 }};
function truncateForChannel(text, limit) {{
  if (!limit || text.length <= limit) return text;
  return text.slice(0, limit - 1) + '…';
}}

const posts = channels.map((ch) => {{
  const ident = ch.identifier;
  const maxLen = MAX_LEN[ident];
  const affLink = buildLink(script.slug || 'vps', script.plan_id || 'aff', ident);
  const baseCaption = (ident === 'x' || ident === 'threads')
    ? `[${{script.plan_id}}] ${{cleanTitle}}\\n\\n${{affLink}}`
    : `[${{script.plan_id}}] ${{script.caption}}\\n\\nLink chi tiết: ${{affLink}}`;
  const fullCaption = truncateForChannel(baseCaption, maxLen);
  const value = [{{ content: fullCaption, image: [{{ id: String(media.id), path: String(media.path) }}] }}];
  if (COMMENT_CAPABLE.has(ident)) {{
    const commentBody = `${{script.comment_text ? script.comment_text + '\\n\\n' : ''}}Truy cập tại đây: ${{affLink}}`;
    value.push({{
      content: truncateForChannel(commentBody, maxLen),
      image: [],
    }});
  }}

  let settings = {{ __type: ident }};
  if (ident === 'youtube') {{
    settings = {{ __type: 'youtube', title: cleanTitle.slice(0, 100), type: 'public', selfDeclaredMadeForKids: 'no', tags: [] }};
  }} else if (ident === 'facebook') {{
    settings = {{ __type: 'facebook', post_type: 'post', title: cleanTitle.slice(0, 100) }};
  }} else if (ident === 'x') {{
    settings = {{ __type: 'x', who_can_reply_post: 'everyone', post_type: 'post' }};
  }} else if (ident === 'threads') {{
    settings = {{ __type: 'threads' }};
  }} else if (ident === 'tiktok' || ident === 'tiktok-business') {{
    settings = {{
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
    }};
  }} else if (ident === 'instagram' || ident === 'instagram-standalone') {{
    settings = {{ __type: ident, post_type: 'post' }};
  }}
  return {{ integration: {{ id: String(ch.id) }}, value, settings }};
}});

return [{{
  json: {{
    payload: {{
      type: 'draft',
      date: schedIso,
      shortLink: false,
      tags,
      posts,
    }},
  }},
}}];"""

    for n in nodes:
        if n["name"] == "Pick Affiliate Video Plan":
            n["parameters"]["jsCode"] = new_pick_code
        elif n["name"] == "Write Cinema Video Script (vLLM)":
            n["parameters"]["responses"]["values"][0]["content"] = VIRAL_AFFILIATE_PROMPT
            n["parameters"]["responses"]["values"][1]["content"] = (
                "={{ 'plan_id: ' + $json.plan_id + '\\ntitle: ' + $json.title + '\\nhook: ' + $json.hook + "
                "'\\nscene_mix: ' + JSON.stringify($json.scene_mix) + '\\ngoal: ' + $json.goal + '\\ncta_url: ' + $json.cta_url + "
                "($json.context_summary ? '\\ncontext_summary: ' + $json.context_summary : '') }}"
            )
        elif n["name"] == "Parse Cinema Script":
            n["parameters"]["jsCode"] = n["parameters"]["jsCode"].replace("go.cahy.io.vn", "hhtech.cahy.io.vn")
        elif n["name"] == "Build Postiz Video Draft":
            n["parameters"]["jsCode"] = new_build_code
    return nodes, conns


def update_workflow_db(wf_id: str, nodes: list, conns: dict, set_active: bool | None = None) -> str:
    nodes_json = json.dumps(nodes, ensure_ascii=False)
    conns_json = json.dumps(conns, ensure_ascii=False)
    new_vid = str(uuid.uuid4())
    active_clause = f", active = {'TRUE' if set_active else 'FALSE'}" if set_active is not None else ""
    sql = (
        f"UPDATE workflow_entity SET "
        f"nodes = {sql_quote(nodes_json)}::json, "
        f"connections = {sql_quote(conns_json)}::json, "
        f'"versionId" = {sql_quote(new_vid)}, '
        f'"versionCounter" = COALESCE("versionCounter", 1) + 1, '
        f'"updatedAt" = NOW()'
        f"{active_clause} "
        f"WHERE id = {sql_quote(wf_id)}; "
        f'INSERT INTO workflow_history ("versionId", "workflowId", authors, "createdAt", "updatedAt", nodes, connections, autosaved) '
        f"SELECT {sql_quote(new_vid)}, {sql_quote(wf_id)}, 'Hai DM', NOW(), NOW(), "
        f"{sql_quote(nodes_json)}::json, {sql_quote(conns_json)}::json, FALSE;"
    )
    run_psql("n8n-docker-postgres-1", "dsqt", "n8n-dsqt", sql)
    return new_vid


def main() -> None:
    BACKUP_PATH.parent.mkdir(parents=True, exist_ok=True)
    workflows = fetch_workflows()
    assert len(workflows) == 3, f"Expected 3 workflows, got {list(workflows.keys())}"
    if not BACKUP_PATH.exists():
        BACKUP_PATH.write_text(json.dumps(workflows, ensure_ascii=False, indent=2), encoding="utf-8")
        print("Backed up workflows to", BACKUP_PATH)
    else:
        print("Preserving existing pre-v2 backup at", BACKUP_PATH)

    tag_map = fetch_postiz_tags()
    print("Postiz TAG_MAP:", tag_map)
    assert tag_map, "Failed to fetch Postiz tags"

    nodes_3oQ, conns_3oQ = patch_3oQ(workflows["3oQ02LoxBMTKcCXr"])
    vid_3oQ = update_workflow_db("3oQ02LoxBMTKcCXr", nodes_3oQ, conns_3oQ)

    nodes_uLnn, conns_uLnn = patch_uLnn(workflows["uLnn0o3XfbOHVbDu"])
    vid_uLnn = update_workflow_db("uLnn0o3XfbOHVbDu", nodes_uLnn, conns_uLnn)

    nodes_TS0i, conns_TS0i = patch_TS0i(workflows["TS0iIyy11xfB3a5K"], tag_map)
    vid_TS0i = update_workflow_db("TS0iIyy11xfB3a5K", nodes_TS0i, conns_TS0i, set_active=True)

    for wf_id, vid in [("3oQ02LoxBMTKcCXr", vid_3oQ), ("uLnn0o3XfbOHVbDu", vid_uLnn), ("TS0iIyy11xfB3a5K", vid_TS0i)]:
        res = subprocess.run(
            ["docker", "exec", "n8n-docker-n8n-1", "n8n", "publish:workflow", f"--id={wf_id}", f"--versionId={vid}"],
            text=True,
            capture_output=True,
            check=True,
        )
        print(f"Published {wf_id} @ {vid}:", res.stdout.strip() or "OK")

    print("Patched & published all 3 workflows.")


if __name__ == "__main__":
    main()
