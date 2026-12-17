#!/usr/bin/env python3
"""Export and sanitize n8n workflows into the HHTech Starter Kit ZIP bundle."""
import json
import os
import re
import subprocess
import uuid
import zipfile
from pathlib import Path

ROOT = Path("/home/cahy/dsqt/ai-money-funnel")
KIT_DIR = ROOT / "starter-kit"
WF_DIR = KIT_DIR / "workflows"
DIST_ZIP = ROOT / "dist" / "hhtech-ai-media-starter-kit.zip"

FORBIDDEN_PATTERNS = [
    "anm05",
    "cahy.io.vn",
    "haimanhdo1999",
    "Domanhhai",
    "f7f3ab99",
    "sk-",
    "9XOcGBwzm438KNkN",
    "lKqPNCPu6LrZJEVT",
    "s1A2dDAGgWA9qUHb",
    "eBtRJQ8H0oKnHIKC",
    "LJ5HqyE3oQLnKbji",
]

STRIP_TOP_KEYS = {
    "id",
    "versionId",
    "activeVersionId",
    "shared",
    "meta",
    "pinData",
    "staticData",
    "createdAt",
    "updatedAt",
    "versionCounter",
    "sourceWorkflowId",
    "triggerCount",
    "activeVersion",
    "parentFolder",
    "isArchived",
}


def fetch_workflow(wf_id: str) -> dict:
    raw = subprocess.check_output(
        [
            "docker",
            "exec",
            "n8n-docker-postgres-1",
            "psql",
            "-U",
            "dsqt",
            "-d",
            "n8n-dsqt",
            "-t",
            "-A",
            "-c",
            f"SELECT json_build_object('name', name, 'nodes', nodes, 'connections', connections, 'settings', settings)::text FROM workflow_entity WHERE id = '{wf_id}';",
        ],
        text=True,
    ).strip()
    return json.loads(raw)


def sanitize_value(obj):
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if k in STRIP_TOP_KEYS:
                continue
            if k == "webhookId":
                out[k] = str(uuid.uuid4())
            elif k == "dataTableId" and isinstance(v, dict):
                nv = dict(v)
                nv["value"] = "REPLACE_WITH_YOUR_DATA_TABLE_ID"
                out[k] = nv
            else:
                out[k] = sanitize_value(v)
        return out
    if isinstance(obj, list):
        return [sanitize_value(item) for item in obj]
    if isinstance(obj, str):
        s = obj
        s = s.replace("https://postiz.cahy.io.vn", "https://postiz.yourdomain.com")
        s = s.replace("postiz.cahy.io.vn", "postiz.yourdomain.com")
        s = re.sub(r"https?://[^\s\"']*anm05\.com", "https://yourdomain.com", s)
        s = s.replace("anm05.com", "yourdomain.com")
        s = s.replace("haimanhdo1999@gmail.com", "you@example.com")
        s = s.replace("haimanhdo1999", "yourname")
        s = s.replace("lKqPNCPu6LrZJEVT", "REPLACE_WITH_YOUR_DATA_TABLE_ID")
        return s
    return obj


def sanitize_workflow(wf: dict, new_name: str) -> dict:
    cleaned = sanitize_value(wf)
    cleaned["name"] = new_name
    cleaned["active"] = False
    for node in cleaned.get("nodes", []):
        node["id"] = str(uuid.uuid4())
        if "webhookId" in node:
            node["webhookId"] = str(uuid.uuid4())
        if isinstance(node.get("credentials"), dict):
            new_creds = {}
            for ctype, cval in node["credentials"].items():
                if isinstance(cval, dict):
                    new_creds[ctype] = {
                        "id": "REPLACE_WITH_YOUR_CREDENTIAL_ID",
                        "name": cval.get("name", ctype),
                    }
                else:
                    new_creds[ctype] = cval
            node["credentials"] = new_creds
        # Normalize internal OpenAI model placeholder if needed
        params = node.get("parameters", {})
        if isinstance(params, dict) and isinstance(params.get("modelId"), dict):
            if params["modelId"].get("value") in {"qwen-4-35b-a3b", "Tongyi-MAI/Z-Image-Turbo"}:
                pass  # keep model hint or allow user override
    return cleaned


def main():
    WF_DIR.mkdir(parents=True, exist_ok=True)
    DIST_ZIP.parent.mkdir(parents=True, exist_ok=True)

    wf_ingest = fetch_workflow("QuantAITechIngst")
    wf_publish = fetch_workflow("3oQ02LoxBMTKcCXr")

    clean_ingest = sanitize_workflow(wf_ingest, "01. Quant AI Tech -> Ingest to Queue")
    clean_publish = sanitize_workflow(wf_publish, "02. Multi-Platform Publisher (Postiz)")

    ingest_path = WF_DIR / "01-quant-ai-ingest-template.json"
    publish_path = WF_DIR / "02-postiz-multi-platform-publisher.json"

    ingest_path.write_text(json.dumps(clean_ingest, indent=2, ensure_ascii=False), encoding="utf-8")
    publish_path.write_text(json.dumps(clean_publish, indent=2, ensure_ascii=False), encoding="utf-8")

    # Package ZIP
    with zipfile.ZipFile(DIST_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file_path in sorted(KIT_DIR.rglob("*")):
            if file_path.is_file():
                rel = file_path.relative_to(KIT_DIR)
                zf.write(file_path, arcname=str(rel))

    # Leak scan every file inside ZIP
    leaks = []
    with zipfile.ZipFile(DIST_ZIP, "r") as zf:
        names = zf.namelist()
        for name in names:
            content = zf.read(name).decode("utf-8", errors="ignore")
            for pat in FORBIDDEN_PATTERNS:
                if pat.lower() in content.lower():
                    leaks.append((name, pat))

    if leaks:
        DIST_ZIP.unlink(missing_ok=True)
        raise SystemExit(f"SECURITY LEAK DETECTED IN STARTER KIT: {leaks}")

    print(f"BUILT_STARTER_KIT_OK: {DIST_ZIP} ({DIST_ZIP.stat().st_size} bytes, {len(names)} files, 0 leaks)")


if __name__ == "__main__":
    main()
