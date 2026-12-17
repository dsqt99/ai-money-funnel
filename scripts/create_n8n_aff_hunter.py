#!/usr/bin/env python3
"""Create and publish daily n8n workflow HHTechAffHunter1 (09:15 VN + Manual + Webhook)."""

import json
import subprocess
import uuid
from pathlib import Path

ENV_PATH = Path("/home/cahy/dsqt/ai-money-funnel/.env")
WF_ID = "HHTechAffHunter1"
WF_NAME = "HHTech Affiliate Hunter (Daily Discovery -> /admin)"
CRED_ID = "hhtechAdminApi01"
CRED_NAME = "HHTech Admin API"


def read_admin_key() -> str:
    for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        if k.strip() == "ADMIN_API_KEY":
            return v.strip()
    raise RuntimeError("ADMIN_API_KEY not found in .env")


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


def ensure_credential(admin_key: str) -> str:
    existing = run_psql(
        f"SELECT id FROM credentials_entity WHERE name = {sql_quote(CRED_NAME)} AND type = 'httpHeaderAuth' LIMIT 1;"
    )
    cred_id = existing or CRED_ID
    payload = [
        {
            "id": cred_id,
            "name": CRED_NAME,
            "type": "httpHeaderAuth",
            "data": {
                "name": "Authorization",
                "value": f"Bearer {admin_key}",
            },
        }
    ]
    tmp_container_path = "/tmp/hhtech_cred_import.json"
    subprocess.run(
        ["docker", "exec", "-i", "n8n-docker-n8n-1", "sh", "-c", f"cat > {tmp_container_path}"],
        input=json.dumps(payload),
        text=True,
        check=True,
    )
    try:
        res = subprocess.run(
            ["docker", "exec", "n8n-docker-n8n-1", "n8n", "import:credentials", f"--input={tmp_container_path}"],
            text=True,
            capture_output=True,
            check=True,
        )
        print("Imported credential:", res.stdout.strip() or "OK")
    finally:
        subprocess.run(
            ["docker", "exec", "n8n-docker-n8n-1", "rm", "-f", tmp_container_path],
            check=False,
        )

    final_id = run_psql(
        f"SELECT id FROM credentials_entity WHERE name = {sql_quote(CRED_NAME)} AND type = 'httpHeaderAuth' LIMIT 1;"
    )
    assert final_id, "Failed to verify credential in credentials_entity"
    return final_id


def build_workflow(cred_id: str) -> tuple[list, dict]:
    pick_js = r"""
const TOPICS = ['ai_agent', 'quant', 'devtools', 'creator_ai'];
const body = ($json.body && typeof $json.body === 'object') ? $json.body : ($json || {});
const reqTopic = String(body.topic || '').trim();
const reqCustom = String(body.custom_query || '').trim();
const maxResults = Math.max(1, Math.min(8, Number(body.max_results) || 5));

let chosenTopic = reqTopic;
if (!chosenTopic) {
  const vnNow = new Date(Date.now() + 7 * 3600 * 1000);
  const dayNum = Math.floor(vnNow.getTime() / 86400000);
  chosenTopic = TOPICS[dayNum % TOPICS.length];
}

return [{
  json: {
    topic: chosenTopic,
    custom_query: reqCustom,
    max_results: maxResults,
  },
}];
""".strip()

    summary_js = r"""
const res = $json || {};
const added = Array.isArray(res.added) ? res.added : [];
return [{
  json: {
    ok: Boolean(res.ok),
    topic: res.topic || '',
    raw_hits: Number(res.raw_hits || 0),
    added_count: Number(res.added_count || 0),
    total_new: Number(res.total_new || 0),
    added_names: added.map((c) => `${c.name} (${c.slug}, ${c.fit_score}/10, ${c.network})`),
    errors: res.errors || [],
  },
}];
""".strip()

    nodes = [
        {
            "parameters": {
                "rule": {
                    "interval": [
                        {"field": "cronExpression", "expression": "0 15 9 * * *"},
                    ]
                }
            },
            "id": str(uuid.uuid4()),
            "name": "Schedule (09:15 VN Daily)",
            "type": "n8n-nodes-base.scheduleTrigger",
            "typeVersion": 1.2,
            "position": [0, -180],
        },
        {
            "parameters": {},
            "id": str(uuid.uuid4()),
            "name": "Manual Trigger (Hunt Now)",
            "type": "n8n-nodes-base.manualTrigger",
            "typeVersion": 1,
            "position": [0, 0],
        },
        {
            "parameters": {
                "httpMethod": "POST",
                "path": "hunt-aff-now",
                "responseMode": "onReceived",
                "options": {},
            },
            "id": str(uuid.uuid4()),
            "name": "Webhook (hunt-aff-now)",
            "type": "n8n-nodes-base.webhook",
            "typeVersion": 2,
            "position": [0, 180],
            "webhookId": str(uuid.uuid4()),
        },
        {
            "parameters": {
                "mode": "runOnceForAllItems",
                "jsCode": pick_js,
            },
            "id": str(uuid.uuid4()),
            "name": "Pick Daily Niche Topic",
            "type": "n8n-nodes-base.code",
            "typeVersion": 2,
            "position": [240, 0],
        },
        {
            "parameters": {
                "method": "POST",
                "url": "http://hhtech-funnel:4010/api/admin/candidates/hunt",
                "authentication": "genericCredentialType",
                "genericAuthType": "httpHeaderAuth",
                "sendBody": True,
                "specifyBody": "json",
                "jsonBody": "={{ JSON.stringify({ topic: $json.topic, custom_query: $json.custom_query, max_results: $json.max_results }) }}",
                "options": {"timeout": 120000},
            },
            "id": str(uuid.uuid4()),
            "name": "Run HHTech Affiliate Hunter API",
            "type": "n8n-nodes-base.httpRequest",
            "typeVersion": 4.2,
            "position": [480, 0],
            "credentials": {
                "httpHeaderAuth": {"id": cred_id, "name": CRED_NAME}
            },
        },
        {
            "parameters": {
                "mode": "runOnceForAllItems",
                "jsCode": summary_js,
            },
            "id": str(uuid.uuid4()),
            "name": "Summarize Hunt Result",
            "type": "n8n-nodes-base.code",
            "typeVersion": 2,
            "position": [720, 0],
        },
    ]

    conns = {
        "Schedule (09:15 VN Daily)": {"main": [[{"node": "Pick Daily Niche Topic", "type": "main", "index": 0}]]},
        "Manual Trigger (Hunt Now)": {"main": [[{"node": "Pick Daily Niche Topic", "type": "main", "index": 0}]]},
        "Webhook (hunt-aff-now)": {"main": [[{"node": "Pick Daily Niche Topic", "type": "main", "index": 0}]]},
        "Pick Daily Niche Topic": {"main": [[{"node": "Run HHTech Affiliate Hunter API", "type": "main", "index": 0}]]},
        "Run HHTech Affiliate Hunter API": {"main": [[{"node": "Summarize Hunt Result", "type": "main", "index": 0}]]},
    }
    return nodes, conns


def upsert_workflow(nodes: list, conns: dict) -> str:
    new_vid = str(uuid.uuid4())
    nodes_json = json.dumps(nodes, ensure_ascii=False)
    conns_json = json.dumps(conns, ensure_ascii=False)
    settings_json = json.dumps({"executionOrder": "v1"})

    exists = run_psql(f"SELECT id FROM workflow_entity WHERE id = {sql_quote(WF_ID)} LIMIT 1;")
    if exists:
        sql = (
            f"UPDATE workflow_entity SET "
            f"name = {sql_quote(WF_NAME)}, "
            f"nodes = {sql_quote(nodes_json)}::json, "
            f"connections = {sql_quote(conns_json)}::json, "
            f'"versionId" = {sql_quote(new_vid)}, '
            f'"versionCounter" = COALESCE("versionCounter", 1) + 1, '
            f'"updatedAt" = NOW(), '
            f"active = TRUE "
            f"WHERE id = {sql_quote(WF_ID)};"
        )
    else:
        project_id = run_psql("SELECT id FROM project WHERE type = 'personal' LIMIT 1;")
        sql = (
            f"INSERT INTO workflow_entity (id, name, active, nodes, connections, settings, \"versionId\", \"versionCounter\", \"triggerCount\", \"createdAt\", \"updatedAt\") "
            f"VALUES ({sql_quote(WF_ID)}, {sql_quote(WF_NAME)}, TRUE, {sql_quote(nodes_json)}::json, {sql_quote(conns_json)}::json, {sql_quote(settings_json)}::json, {sql_quote(new_vid)}, 1, 1, NOW(), NOW());"
        )
        if project_id:
            sql += (
                f" INSERT INTO shared_workflow (\"workflowId\", \"projectId\", role, \"createdAt\", \"updatedAt\") "
                f"VALUES ({sql_quote(WF_ID)}, {sql_quote(project_id)}, 'workflow:owner', NOW(), NOW()) ON CONFLICT DO NOTHING;"
            )

    sql += (
        f' INSERT INTO workflow_history ("versionId", "workflowId", authors, "createdAt", "updatedAt", nodes, connections, autosaved) '
        f"VALUES ({sql_quote(new_vid)}, {sql_quote(WF_ID)}, 'Hai DM', NOW(), NOW(), {sql_quote(nodes_json)}::json, {sql_quote(conns_json)}::json, FALSE);"
    )
    run_psql(sql)
    return new_vid


def main() -> None:
    admin_key = read_admin_key()
    cred_id = ensure_credential(admin_key)
    nodes, conns = build_workflow(cred_id)
    vid = upsert_workflow(nodes, conns)
    res = subprocess.run(
        ["docker", "exec", "n8n-docker-n8n-1", "n8n", "publish:workflow", f"--id={WF_ID}", f"--versionId={vid}"],
        text=True,
        capture_output=True,
        check=True,
    )
    print(f"Published {WF_ID} @ {vid}:", res.stdout.strip() or "OK")


if __name__ == "__main__":
    main()
