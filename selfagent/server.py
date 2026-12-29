"""HTTP server: the room (web), the agents' report address, buttons, and the 09:00 timer.

SELF_MODE=box   one space, for your own computer or server (default)
SELF_MODE=cloud many founders: sign up, each gets an own empty space
"""
import json, mimetypes, os, threading, time
from datetime import datetime, timedelta, timezone
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from . import store
from .graph import run_round

MODE = os.environ.get("SELF_MODE", "box")
ROOT = Path(__file__).resolve().parent.parent
WEB, SKINS = ROOT / "web", ROOT / "skins"
BOX_SPACE = "home"
MAX_BODY = 64 * 1024
_reg_hits: dict = {}


def box_space():
    sp = store.Space(BOX_SPACE)
    if not (sp.dir / "space.json").exists():
        sp.save(dict(store.DEFAULT_SPACE))
    return sp


def public_state(sp):
    cfg = sp.config()
    agents = [{k: a.get(k, "") for k in ("id", "name", "role", "every_hours", "hero", "url")} for a in cfg["agents"]]
    rep = {}
    for r in sp.reports(time.time() - 86400):
        rep[r["agent_id"]] = r
    for a in agents:
        r = rep.get(a["id"])
        a["status"] = r["status"] if r else "silent"
        a["last"] = r["text"][:140] if r else ""
    return {"mode": MODE, "name": cfg["name"], "skin": cfg["skin"], "round_time": cfg["round_time"],
            "agents": agents, "sites": cfg["sites"], "deadlines": cfg["deadlines"],
            "recipes": list(cfg["recipes"].keys()), "telegram": bool(cfg.get("telegram", {}).get("bot_token")),
            "last": sp.get("last", None), "abyss": [x for x in sp.get("abyss", []) if not x.get("done")],
            "journal": sp.journal(40)}


ST = {"ok": "rab", "warn": "zhd", "silent": "tih", "error": "lom"}


def scene_agents(sp):
    """Agents in the format the animated scene reads (agents.js): Self and Shadow first, then residents."""
    s = public_state(sp)
    last = s["last"] or {}
    reds = sum(1 for x in s["abyss"] if x["level"] == "red")
    t = lambda x: {"ru": x, "en": x, "ar": x}
    out = [
        {"id": "samost", "boss": True, "st": "lom" if reds else "rab",
         "now": {"ru": "Слушает отчёты", "en": "Listening to reports", "ar": "يستمع إلى التقارير"},
         "today": t((last.get("text") or "No round yet").splitlines()[0])},
        {"id": "ten", "st": "zhd" if s["abyss"] else "rab",
         "now": {"ru": "Ищет, что сломано или молчит", "en": "Looking for what is broken or silent", "ar": "يبحث عمّا تعطّل أو صمت"}, "today": t(f"{len(s['abyss'])} in the Letter to the Abyss")},
    ]
    for a in s["agents"]:
        item = {"id": a.get("hero") or a["id"], "agent_id": a["id"], "st": ST.get(a["status"], "tih")}
        if not a.get("hero"):                 # a drawn hero keeps its own name in 3 languages
            item["name"] = t(a["name"])
            item["role"] = t(a["role"] or "agent")
        if a["last"]:
            item["now"] = item["today"] = t(a["last"])
        if a.get("url"):
            item["url"] = a["url"]
        out.append(item)
    return out


class H(BaseHTTPRequestHandler):
    server_version = "self-agent"

    def log_message(self, *a):
        pass

    # helpers
    def _json(self, code, obj, cookie=None):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("X-Content-Type-Options", "nosniff")
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(b)

    def _file(self, p: Path):
        if not p.is_file():
            return self._json(404, {"error": "not found"})
        b = p.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(p.name)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "public, max-age=3600" if p.suffix in (".jpg", ".png", ".webp") else "no-cache")
        self.end_headers()
        self.wfile.write(b)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            raise ValueError("too big")
        return json.loads(self.rfile.read(n) or b"{}")

    def _session(self):
        if MODE == "box":
            return box_space()
        c = SimpleCookie(self.headers.get("Cookie", ""))
        return store.space_for_session(c["s"].value if "s" in c else None)

    # routes
    def do_GET(self):
        path = self.path.split("?")[0]
        if path in ("/", "/index.html"):
            return self._file(WEB / "app.html")
        if path == "/scene":
            self.send_response(301); self.send_header("Location", "/scene/"); self.end_headers(); return
        if path.startswith("/scene/"):
            sub = path[len("/scene/"):] or "index.html"
            base = (WEB / "scene").resolve()
            p = (base / sub).resolve()
            if base not in p.parents:
                return self._json(404, {"error": "not found"})
            return self._file(p)
        if path.startswith("/skins/"):
            p = (SKINS / path[len("/skins/"):]).resolve()
            if SKINS not in p.parents:
                return self._json(404, {"error": "not found"})
            return self._file(p)
        if path == "/api/skins":
            return self._json(200, sorted(d.name for d in SKINS.iterdir() if (d / "skin.json").exists()))
        if path == "/api/state":
            sp = self._session()
            return self._json(200, public_state(sp)) if sp else self._json(401, {"error": "login", "mode": MODE})
        if path == "/api/agents.json":   # the scene's format (window.AGENTS_URL): one list for all skins
            sp = self._session()
            if not sp:
                return self._json(401, {"error": "login", "mode": MODE})
            return self._json(200, scene_agents(sp))
        if path == "/health":
            return self._json(200, {"ok": True})
        return self._json(404, {"error": "not found"})

    def do_POST(self):
        path = self.path.split("?")[0]
        try:
            data = self._body()
        except Exception:
            return self._json(400, {"error": "bad body"})

        # 1. an agent reports "what I did" — by its own key, no login
        if path == "/api/report":
            key = (self.headers.get("Authorization", "")[7:] or data.get("key", "")).strip()
            sp, aid = store.space_for_key(key) if key else (None, None)
            if not sp:
                return self._json(401, {"error": "unknown agent key"})
            status = data.get("status", "ok")
            status = status if status in ("ok", "warn", "error") else "ok"
            sp.add_report({"ts": time.time(), "agent_id": aid, "status": status,
                           "text": str(data.get("text", ""))[:2000], "numbers": data.get("numbers", {})})
            return self._json(200, {"ok": True})

        if path == "/api/register" and MODE == "cloud":
            ip = self.client_address[0]
            hits = [t for t in _reg_hits.get(ip, []) if time.time() - t < 3600]
            if len(hits) >= 5:
                return self._json(429, {"error": "too many sign-ups, try later"})
            _reg_hits[ip] = hits + [time.time()]
            try:
                store.register(data.get("email", ""), data.get("password", ""))
            except ValueError as e:
                return self._json(400, {"error": str(e)})
            path = "/api/login"
        if path == "/api/login" and MODE == "cloud":
            tok = store.login(data.get("email", ""), data.get("password", ""))
            if not tok:
                return self._json(401, {"error": "wrong email or password"})
            secure = "; Secure" if os.environ.get("SELF_HTTPS", "1") == "1" else ""
            return self._json(200, {"ok": True}, cookie=f"s={tok}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000{secure}")
        if path == "/api/logout":
            return self._json(200, {"ok": True}, cookie="s=; Path=/; Max-Age=0")

        sp = self._session()
        if not sp:
            return self._json(401, {"error": "login"})
        cfg = sp.config()

        if path == "/api/agents":          # connect an agent -> its key, shown once
            if len(cfg["agents"]) >= int(os.environ.get("SELF_MAX_AGENTS", "30")):
                return self._json(400, {"error": "agent limit reached"})
            name = str(data.get("name", "")).strip()
            if not name:
                return self._json(400, {"error": "name is needed"})
            aid, key = store.new_agent(sp, name, str(data.get("role", "")), int(data.get("every_hours", 24)),
                                       str(data.get("hero", "")), str(data.get("url", "")))
            sp.log("agent", f"agent connected: {name}")
            return self._json(200, {"id": aid, "key": key})
        if path == "/api/sites":
            url = str(data.get("url", "")).strip()
            if not url.startswith(("http://", "https://")):
                return self._json(400, {"error": "url must start with http"})
            cfg["sites"].append({"url": url[:300], "name": str(data.get("name", ""))[:60]})
            sp.save(cfg)
            return self._json(200, {"ok": True})
        if path == "/api/deadlines":
            cfg["deadlines"].append({"what": str(data.get("what", ""))[:120], "date": str(data.get("date", ""))[:10]})
            sp.save(cfg)
            return self._json(200, {"ok": True})
        if path == "/api/settings":
            for k in ("name", "skin", "round_time"):
                if k in data:
                    cfg[k] = str(data[k])[:60]
            if "tz_offset_hours" in data:
                cfg["tz_offset_hours"] = float(data["tz_offset_hours"])
            if "telegram" in data and isinstance(data["telegram"], dict):
                cfg["telegram"] = {k: str(v)[:120] for k, v in data["telegram"].items() if k in ("bot_token", "chat_id")}
            if "recipes" in data and isinstance(data["recipes"], dict):
                cfg["recipes"] = {k: {"webhook": str(v.get("webhook", ""))[:300]} for k, v in data["recipes"].items()
                                  if str(v.get("webhook", "")).startswith("https://")}
            sp.save(cfg)
            return self._json(200, {"ok": True})
        if path == "/api/round":           # "run the morning round now"
            run_round(sp)
            return self._json(200, public_state(sp))
        if path == "/api/press":           # the founder's buttons: done / hand over
            key, action = data.get("key"), data.get("action")
            box = sp.get("abyss", [])
            for x in box:
                if x["key"] == key and not x.get("done"):
                    x["done"] = True
                    x["action"] = action
                    sp.log("press", f"{action}: {x['text']}", key=key)
            sp.put("abyss", box)
            return self._json(200, public_state(sp))
        return self._json(404, {"error": "not found"})


def timer():
    """Runs each space's round at its own local time, once a day."""
    while True:
        spaces = [box_space()] if MODE == "box" else store.all_spaces()
        for sp in spaces:
            cfg = sp.config()
            now = datetime.now(timezone(timedelta(hours=cfg.get("tz_offset_hours", 0))))
            if now.strftime("%H:%M") >= cfg.get("round_time", "09:00"):
                if sp.get("timer", {}).get("day") != now.strftime("%Y-%m-%d"):
                    sp.put("timer", {"day": now.strftime("%Y-%m-%d")})
                    try:
                        run_round(sp)
                    except Exception as e:
                        sp.log("round", f"round failed: {type(e).__name__}")
        time.sleep(30)


def main():
    host = os.environ.get("SELF_HOST", "127.0.0.1")
    port = int(os.environ.get("SELF_PORT", "8077"))
    if MODE == "box":
        box_space()
    threading.Thread(target=timer, daemon=True).start()
    print(f"The Self is listening on http://{host}:{port} ({MODE} mode)")
    ThreadingHTTPServer((host, port), H).serve_forever()


if __name__ == "__main__":
    main()
