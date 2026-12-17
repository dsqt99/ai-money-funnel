#!/usr/bin/env python3
"""Sync the Affiliate Production Plan into Postiz Calendar UI as color-tagged 2-slot/day drafts."""
import argparse
import datetime
import json
import re
import subprocess
import urllib.error
import urllib.request
import uuid
from pathlib import Path

PLAN_PATH = Path("/home/cahy/dsqt/ai-money-funnel/affiliate-video-plan.json")
ORG_ID = "bdebcb09-325f-404d-a8de-e18c7b86f4f7"


def psql_postiz(sql: str) -> str:
    return subprocess.check_output(
        [
            "docker",
            "exec",
            "postiz-postgres",
            "sh",
            "-c",
            f'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -A -c {json.dumps(sql)}',
        ],
        text=True,
    ).strip()


def ensure_tags(channels: list[dict]) -> dict[str, dict]:
    tag_map: dict[str, dict] = {}
    existing_raw = psql_postiz(
        f'SELECT id || \'|\' || name FROM "Tags" WHERE "orgId" = \'{ORG_ID}\' AND "deletedAt" IS NULL;'
    )
    existing = {}
    for line in existing_raw.splitlines():
        if "|" in line:
            tid, tname = line.split("|", 1)
            existing[tname.strip()] = tid.strip()

    for ch in channels:
        name = ch["tag"]
        color = ch["color"]
        if name in existing:
            tag_map[name] = {"id": existing[name], "name": name}
        else:
            tid = f"tag_{uuid.uuid4().hex[:16]}"
            sql = (
                f'INSERT INTO "Tags" (id, name, color, "orgId", "createdAt", "updatedAt") '
                f"VALUES ('{tid}', '{name}', '{color}', '{ORG_ID}', NOW(), NOW());"
            )
            psql_postiz(sql)
            tag_map[name] = {"id": tid, "name": name}
            print(f"Created Tag: {name} ({color}) -> {tid}")
    return tag_map


def build_tracked_link(plan: dict, identifier: str) -> str:
    slug = plan["slug"]
    pid = plan["plan_id"]
    if slug in {"starter_kit", "b2b_setup"}:
        offer = "b2b_setup" if slug == "b2b_setup" else "starter_kit"
        return f"https://hhtech.cahy.io.vn/?offer={offer}&utm_source={identifier}&utm_medium=video&utm_campaign={pid}"
    return f"https://hhtech.cahy.io.vn/go/{slug}?utm_source={identifier}&utm_medium=video&utm_campaign={pid}"


def build_settings(ident: str, title: str) -> dict:
    clean_title = title.strip()
    if ident == "youtube":
        return {"__type": "youtube", "title": clean_title[:100], "type": "public", "selfDeclaredMadeForKids": "no", "tags": []}
    if ident == "facebook":
        return {"__type": "facebook", "post_type": "post", "title": clean_title[:100]}
    if ident in {"instagram", "instagram-standalone"}:
        return {"__type": ident, "post_type": "post"}
    if ident == "x":
        return {"__type": "x", "who_can_reply_post": "everyone", "post_type": "post"}
    if ident == "threads":
        return {"__type": "threads"}
    if ident in {"tiktok", "tiktok-business"}:
        return {
            "__type": ident,
            "title": clean_title[:90],
            "privacy_level": "SELF_ONLY",
            "duet": True,
            "stitch": True,
            "comment": True,
            "autoAddMusic": "no",
            "brand_content_toggle": False,
            "brand_organic_toggle": False,
            "video_made_with_ai": True,
            "content_posting_method": "UPLOAD",
        }
    return {"__type": ident}


def _is_twitter_weight_one(cp: int) -> bool:
    return (
        (0 <= cp <= 4351)
        or (8192 <= cp <= 8205)
        or (8208 <= cp <= 8223)
        or (8242 <= cp <= 8247)
    )


def x_weighted_len(text: str) -> int:
    url_re = re.compile(r"https?://[^\s]+")
    total = 0
    last_idx = 0
    for match in url_re.finditer(text):
        for ch in text[last_idx:match.start()]:
            total += 1 if _is_twitter_weight_one(ord(ch)) else 2
        total += 23
        last_idx = match.end()
    for ch in text[last_idx:]:
        total += 1 if _is_twitter_weight_one(ord(ch)) else 2
    return total


def _trim_weighted_prefix(text: str, max_w: int) -> str:
    out = []
    w = 0
    for ch in text:
        cw = 1 if _is_twitter_weight_one(ord(ch)) else 2
        if w + cw > max_w:
            break
        out.append(ch)
        w += cw
    return "".join(out).rstrip()


def truncate_x_weighted(text: str, max_w: int = 268) -> str:
    if x_weighted_len(text) <= max_w:
        return text
    m = re.search(r"(?:\s*)(https?://[^\s]+)\s*$", text)
    if m:
        url = m.group(1)
        url_idx = text.rfind(url)
        prefix = text[:url_idx].rstrip()
        suffix = f"\n\n{url}"
        suffix_w = x_weighted_len(suffix)
        if suffix_w + 10 <= max_w:
            cut = _trim_weighted_prefix(prefix, max_w - suffix_w - 1)
            return f"{cut}…{suffix}"
    return f"{_trim_weighted_prefix(text, max_w - 1)}…"


def truncate_text(text: str, ident: str) -> str:
    if ident == "x":
        return truncate_x_weighted(text, 268)
    limits = {
        "bluesky": 295,
        "threads": 490,
        "tiktok": 1950,
        "tiktok-business": 1950,
        "instagram": 2150,
        "instagram-standalone": 2150,
        "youtube": 4900,
        "facebook": 60000,
    }
    limit = limits.get(ident)
    if not limit or len(text) <= limit:
        return text
    return text[: limit - 1] + "…"


def main():
    parser = argparse.ArgumentParser(description="Sync Affiliate Plan drafts to Postiz Calendar.")
    parser.add_argument(
        "--resync",
        action="store_true",
        help="Soft-delete existing text-only [PLAN: ...] drafts before recreating with 2 slots/day.",
    )
    args = parser.parse_args()

    data = json.loads(PLAN_PATH.read_text(encoding="utf-8"))
    tag_map = ensure_tags(data["channels"])

    if args.resync:
        deleted = psql_postiz(
            f'WITH upd AS (UPDATE "Post" SET "deletedAt" = NOW() '
            f'WHERE "organizationId" = \'{ORG_ID}\' AND "deletedAt" IS NULL '
            f'AND state = \'DRAFT\' AND content LIKE \'%[PLAN:%\' '
            f'AND (image IS NULL OR image = \'\' OR image = \'[]\') RETURNING id) '
            f'SELECT count(*) FROM upd;'
        )
        print(f"RESYNC_SOFT_DELETED: {deleted} text-only plan drafts")

    api_key = psql_postiz(
        f'SELECT "apiKey" FROM "Organization" WHERE id = \'{ORG_ID}\' AND "deletedAt" IS NULL LIMIT 1;'
    )
    assert api_key, "Postiz apiKey not found"

    req = urllib.request.Request(
        "http://localhost:4007/api/public/v1/integrations",
        headers={"Authorization": api_key},
    )
    with urllib.request.urlopen(req) as resp:
        integrations = json.loads(resp.read().decode("utf-8"))

    active_channels = [i for i in integrations if not i.get("disabled")]
    assert active_channels, "No connected active channel found in Postiz"

    existing_markers = psql_postiz(
        f'SELECT content FROM "Post" WHERE "organizationId" = \'{ORG_ID}\' AND "deletedAt" IS NULL AND (content LIKE \'%[PLAN:%\' OR content LIKE \'%[aff-%\');'
    )

    # 2 slots/day starting tomorrow VN time: 11:30 VN (04:30 UTC) and 19:30 VN (12:30 UTC)
    today_vn = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)).date()

    created_count = 0
    skipped_count = 0

    for idx, p in enumerate(data["plans"]):
        pid = p["plan_id"]
        if f"[PLAN: {pid}]" in existing_markers or f"[{pid}]" in existing_markers:
            skipped_count += 1
            continue

        day_offset = (idx // 2) + 1
        slot_time = "04:30:00.000Z" if (idx % 2 == 0) else "12:30:00.000Z"
        sched_date = today_vn + datetime.timedelta(days=day_offset)
        iso_date = f"{sched_date.isoformat()}T{slot_time}"
        tag_info = tag_map[p["tag"]]

        posts_list = []
        for ch in active_channels:
            ident = ch["identifier"]
            tracked_link = build_tracked_link(p, ident)
            scenes_str = " -> ".join(p["scene_mix"])
            if ident in {"x", "threads"}:
                content = f"[PLAN: {pid}] {p['title']}\n\n{p['hook']}\nLink: {tracked_link}"
            else:
                content = (
                    f"[PLAN: {pid}] {p['title']}\n\n"
                    f"Hook: {p['hook']}\n"
                    f"Cảnh CinemaQuant: {scenes_str}\n"
                    f"Mục tiêu: {p['goal']}\n\n"
                    f"Link Affiliate gắn UTM:\n{tracked_link}\n\n"
                    f"Sản xuất video thật: bấm nút trên https://hhtech.cahy.io.vn/plan hoặc gọi webhook n8n với {{\"plan_id\": \"{pid}\"}}"
                )
            content = truncate_text(content, ident)
            settings = build_settings(ident, p["title"])

            posts_list.append({
                "integration": {"id": ch["id"]},
                "value": [{"content": content, "image": []}],
                "settings": settings,
            })

        payload = {
            "type": "draft",
            "date": iso_date,
            "shortLink": False,
            "tags": [{"value": tag_info["id"], "label": tag_info["name"]}],
            "posts": posts_list,
        }

        preq = urllib.request.Request(
            "http://localhost:4007/api/public/v1/posts",
            data=json.dumps(payload).encode("utf-8"),
            method="POST",
            headers={
                "Authorization": api_key,
                "Content-Type": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(preq) as presp:
                presp.read()
                created_count += 1
        except urllib.error.HTTPError as e:
            print(f"ERROR creating draft {pid}: HTTP {e.code} {e.read().decode('utf-8')}")
            raise

    print(f"SYNC_POSTIZ_OK: created={created_count}, skipped={skipped_count}, total_tags={len(tag_map)}")


if __name__ == "__main__":
    main()
