"""The morning round as a LangGraph graph.

collectors (parallel, read-only) -> shadow -> fix -> abyss -> summary -> send
"""
import json, os, socket, ssl, time, urllib.request
from datetime import datetime, timedelta, timezone
from operator import add
from typing import Annotated, TypedDict
from urllib.parse import urlparse

from langgraph.graph import END, START, StateGraph

from .checks import check_rewrite, scrub
from .store import Space


def merge(a: dict, b: dict) -> dict:
    return {**a, **b}


class Round(TypedDict, total=False):
    space_id: str
    facts: Annotated[dict, merge]
    findings: Annotated[list, add]
    fixed: list
    abyss: list
    template: str
    text: str
    used_ai: bool


def _sp(state):
    return Space(state["space_id"])


# ---------- collectors (read only) ----------
def c_reports(state):
    sp = _sp(state)
    cfg = sp.config()
    now = time.time()
    reps = sp.reports(now - 86400)
    per = {}
    for r in reps:
        per.setdefault(r["agent_id"], []).append(r)
    rows, findings = [], []
    for a in cfg["agents"]:
        mine = per.get(a["id"], [])
        last = max(mine, key=lambda r: r["ts"]) if mine else None
        rows.append({"agent": a["name"], "count": len(mine), "last": last})
        if last and last.get("status") == "error":
            findings.append({"kind": "agent_error", "level": "red", "who": a["name"], "key": f"err:{a['id']}",
                             "text": f"{a['name']} reported an error: {last.get('text','')[:120]}"})
        elif last and last.get("status") == "warn":
            findings.append({"kind": "agent_warn", "level": "yellow", "who": a["name"], "key": f"warn:{a['id']}",
                             "text": f"{a['name']}: {last.get('text','')[:120]}"})
    return {"facts": {"reports": rows}, "findings": findings}


def c_silence(state):
    """The Shadow's first rule: silence is a signal. An agent that did not report is asked about."""
    sp = _sp(state)
    cfg = sp.config()
    now = time.time()
    reps = sp.reports(now - 30 * 86400)
    last = {}
    for r in reps:
        last[r["agent_id"]] = max(last.get(r["agent_id"], 0), r["ts"])
    findings = []
    for a in cfg["agents"]:
        hours = (now - last[a["id"]]) / 3600 if a["id"] in last else None
        if hours is None or hours > a.get("every_hours", 24) * 1.5:
            h = "never" if hours is None else f"{int(hours)} h"
            findings.append({"kind": "agent_silent", "level": "yellow", "who": a["name"], "key": f"silent:{a['id']}",
                             "text": f"{a['name']} is silent (last report: {h})"})
    return {"findings": findings}


def _ssl_days(host):
    ctx = ssl.create_default_context()
    with socket.create_connection((host, 443), timeout=8) as s, ctx.wrap_socket(s, server_hostname=host) as t:
        exp = ssl.cert_time_to_seconds(t.getpeercert()["notAfter"])
    return int((exp - time.time()) / 86400)


def c_sites(state):
    cfg = _sp(state).config()
    rows, findings = [], []
    for s in cfg["sites"]:
        url, name = s["url"], s.get("name") or urlparse(s["url"]).hostname
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "self-agent/0.1"})
            with urllib.request.urlopen(req, timeout=10) as r:
                code = r.status
        except urllib.error.HTTPError as e:
            code = e.code
        except Exception:
            code = 0
        days = None
        if url.startswith("https://"):
            try:
                days = _ssl_days(urlparse(url).hostname)
            except Exception:
                days = None
        rows.append({"site": name, "code": code, "ssl_days": days})
        if code == 0 or code >= 500:
            findings.append({"kind": "site_down", "level": "red", "who": name, "key": f"down:{url}",
                             "text": f"{name} does not answer (code {code})"})
        elif code >= 400:
            findings.append({"kind": "site_error", "level": "yellow", "who": name, "key": f"4xx:{url}",
                             "text": f"{name} answers {code}"})
        if days is not None and days < 14:
            findings.append({"kind": "ssl_expiring", "level": "red" if days < 3 else "yellow", "who": name,
                             "key": f"ssl:{url}", "text": f"{name}: certificate ends in {days} days"})
    return {"facts": {"sites": rows}, "findings": findings}


def c_deadlines(state):
    cfg = _sp(state).config()
    tz = timezone(timedelta(hours=cfg.get("tz_offset_hours", 0)))
    today = datetime.now(tz).date()
    rows = []
    for d in cfg["deadlines"]:
        try:
            left = (datetime.strptime(d["date"], "%Y-%m-%d").date() - today).days
        except (KeyError, ValueError):
            continue
        if left <= 7:
            rows.append({"what": d["what"], "days": left})
    return {"facts": {"deadlines": sorted(rows, key=lambda r: r["days"])}}


# ---------- The Shadow, the fix and the Letter to the Abyss ----------
def shadow(state):
    """Sorts what the collectors found. Red with a whitelisted recipe may be fixed; the rest waits."""
    cfg = _sp(state).config()
    out = []
    for f in state.get("findings", []):
        f = dict(f)
        f["recipe"] = f["kind"] in cfg.get("recipes", {})
        out.append(f)
    return {"facts": {"shadow": out}}


def fix(state):
    sp = _sp(state)
    cfg = sp.config()
    tried = sp.get("fix_history", {})
    fixed = []
    now = time.time()
    for f in state["facts"].get("shadow", []):
        if f["level"] != "red" or not f["recipe"]:
            continue
        if now - tried.get(f["key"], 0) < 7 * 86400:   # at most once a week per problem
            continue
        hook = cfg["recipes"][f["kind"]].get("webhook", "")
        ok = False
        try:
            body = json.dumps({"finding": f}).encode()
            req = urllib.request.Request(hook, data=body, headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=20) as r:
                ok = 200 <= r.status < 300
        except Exception:
            ok = False
        tried[f["key"]] = now
        sp.log("fix", f"{'fixed' if ok else 'fix failed'}: {f['text']}", key=f["key"], ok=ok)
        if ok:
            fixed.append(f)
    sp.put("fix_history", tried)
    return {"fixed": fixed}


def abyss(state):
    """What could not be fixed goes to the founder, once, without duplicates."""
    sp = _sp(state)
    fixed = {f["key"] for f in state.get("fixed", [])}
    box = sp.get("abyss", [])
    open_keys = {x["key"] for x in box if not x.get("done")}
    new = []
    for f in state["facts"].get("shadow", []):
        if f["key"] in fixed or f["key"] in open_keys:
            continue
        item = {"key": f["key"], "level": f["level"], "text": f["text"], "ts": time.time(), "done": False}
        box.append(item)
        new.append(item)
    sp.put("abyss", box[-200:])
    for n in new:
        sp.log("abyss", n["text"], key=n["key"])
    return {"abyss": [x for x in box if not x.get("done")]}


# ---------- summary: template by code, AI may rewrite, code checks ----------
def build_template(state):
    facts = state["facts"]
    reds = [x for x in state.get("abyss", []) if x["level"] == "red"]
    yel = [x for x in state.get("abyss", []) if x["level"] == "yellow"]
    rep = facts.get("reports", [])
    talked = sum(1 for r in rep if r["count"])
    sites = facts.get("sites", [])
    up = sum(1 for s in sites if 200 <= s["code"] < 400)
    dl = facts.get("deadlines", [])
    lines = [
        f"🔴 Needs you: {len(reds)} red, {len(yel)} yellow in the Letter to the Abyss",
        f"✅ Fixed by itself: {len(state.get('fixed', []))}",
        f"🏠 Agents reported: {talked} of {len(rep)}",
        f"🌐 Sites up: {up} of {len(sites)}",
        f"⏰ Deadlines this week: {len(dl)}" + (f", nearest in {dl[0]['days']} days: {dl[0]['what']}" if dl else ""),
    ]
    return "\n".join(lines)


def _ai_rewrite(template):
    key = os.environ.get("OPENAI_API_KEY")
    if not key:
        return None
    base = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1")
    model = os.environ.get("SELF_MODEL", "gpt-4o-mini")
    prompt = ("Rewrite each line in warm, plain words for a busy founder. Keep EXACTLY the same number of lines, "
              "the same first emoji of each line and every number in the same order. Add nothing.\n\n" + template)
    body = json.dumps({"model": model, "messages": [{"role": "user", "content": prompt}], "max_tokens": 400}).encode()
    req = urllib.request.Request(base + "/chat/completions", data=body,
                                 headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            return json.loads(r.read())["choices"][0]["message"]["content"].strip()
    except Exception:
        return None


def summary(state):
    sp = _sp(state)
    tpl = build_template(state)
    names = [a["name"] for a in sp.config()["agents"]] + [s.get("site", "") for s in state["facts"].get("sites", [])]
    ai = _ai_rewrite(tpl)
    if ai:
        ok, why = check_rewrite(tpl, ai, names)
        if ok:
            return {"template": tpl, "text": scrub(ai), "used_ai": True}
        sp.log("check", f"AI text rejected ({why}); template sent")
    return {"template": tpl, "text": scrub(tpl), "used_ai": False}


def send(state):
    sp = _sp(state)
    cfg = sp.config()
    out = {"ts": time.time(), "text": state["text"], "used_ai": state.get("used_ai", False),
           "abyss": state.get("abyss", []), "facts": state["facts"]}
    sp.put("last", out)
    tg = cfg.get("telegram") or {}
    if tg.get("bot_token") and tg.get("chat_id"):
        body = json.dumps({"chat_id": tg["chat_id"], "text": state["text"]}).encode()
        try:
            urllib.request.urlopen(urllib.request.Request(
                f"https://api.telegram.org/bot{tg['bot_token']}/sendMessage", data=body,
                headers={"Content-Type": "application/json"}), timeout=15)
        except Exception:
            sp.log("send", "Telegram did not accept the message")
    sp.log("round", "morning round done", used_ai=out["used_ai"])
    return {}


def build():
    g = StateGraph(Round)
    for name, fn in [("reports", c_reports), ("silence", c_silence), ("sites", c_sites), ("deadlines", c_deadlines)]:
        g.add_node(name, fn)
        g.add_edge(START, name)
        g.add_edge(name, "shadow")
    g.add_node("shadow", shadow)
    g.add_node("fix", fix)
    g.add_node("abyss", abyss)
    g.add_node("summary", summary)
    g.add_node("send", send)
    g.add_edge("shadow", "fix")
    g.add_edge("fix", "abyss")
    g.add_edge("abyss", "summary")
    g.add_edge("summary", "send")
    g.add_edge("send", END)
    return g.compile()


GRAPH = build()


def run_round(space: Space):
    return GRAPH.invoke({"space_id": space.id, "facts": {}, "findings": []})
