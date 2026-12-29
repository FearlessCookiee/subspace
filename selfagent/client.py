"""Two-line SDK for any Python agent (LangGraph, OpenAI Agents, a cron script):

    from selfagent.client import report
    report("sent 42 emails, 3 replies", status="ok")

Env: SELF_URL (e.g. http://127.0.0.1:8077) and SELF_AGENT_KEY.
"""
import json, os, urllib.request


def report(text, status="ok", numbers=None, url=None, key=None):
    url = (url or os.environ.get("SELF_URL", "http://127.0.0.1:8077")).rstrip("/")
    key = key or os.environ["SELF_AGENT_KEY"]
    body = json.dumps({"status": status, "text": text, "numbers": numbers or {}}).encode()
    req = urllib.request.Request(url + "/api/report", data=body,
                                 headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return r.status == 200
