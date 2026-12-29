"""File storage. One folder per space; nothing is shared between spaces."""
import hashlib, hmac, json, os, secrets, threading, time, uuid
from pathlib import Path

DATA = Path(os.environ.get("SELF_DATA", "./data")).resolve()
_lock = threading.RLock()


def _read(p, default):
    try:
        return json.loads(Path(p).read_text("utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def _write(p, obj):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=1), "utf-8")
    os.replace(tmp, p)


def hkey(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


DEFAULT_SPACE = {
    "name": "My Subspace",
    "skin": "subspace",
    "round_time": "09:00",
    "tz_offset_hours": 4,
    "agents": [],      # {id, name, role, every_hours, key_hash}
    "sites": [],       # {url, name}
    "deadlines": [],   # {what, date YYYY-MM-DD}
    "recipes": {},     # finding-kind -> {webhook}  (whitelist; only these run on their own)
    "telegram": {},    # {bot_token, chat_id}  optional
}


class Space:
    def __init__(self, sid: str):
        if not sid.replace("-", "").isalnum():
            raise ValueError("bad space id")
        self.id = sid
        self.dir = DATA / "spaces" / sid

    # config
    def config(self):
        c = dict(DEFAULT_SPACE)
        c.update(_read(self.dir / "space.json", {}))
        return c

    def save(self, cfg):
        with _lock:
            _write(self.dir / "space.json", cfg)

    # reports from agents
    def add_report(self, rep):
        with _lock:
            self.dir.mkdir(parents=True, exist_ok=True)
            with open(self.dir / "reports.jsonl", "a", encoding="utf-8") as f:
                f.write(json.dumps(rep, ensure_ascii=False) + "\n")

    def reports(self, since_ts):
        out = []
        try:
            with open(self.dir / "reports.jsonl", encoding="utf-8") as f:
                for line in f:
                    try:
                        r = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    if r.get("ts", 0) >= since_ts:
                        out.append(r)
        except FileNotFoundError:
            pass
        return out

    # journal: every decision, what was done and why
    def log(self, kind, text, **extra):
        rec = {"ts": time.time(), "kind": kind, "text": text, **extra}
        with _lock:
            self.dir.mkdir(parents=True, exist_ok=True)
            with open(self.dir / "journal.jsonl", "a", encoding="utf-8") as f:
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        return rec

    def journal(self, n=60):
        try:
            lines = (self.dir / "journal.jsonl").read_text("utf-8").splitlines()[-n:]
        except FileNotFoundError:
            return []
        return [json.loads(x) for x in lines if x.strip()]

    def get(self, name, default):
        return _read(self.dir / f"{name}.json", default)

    def put(self, name, obj):
        with _lock:
            _write(self.dir / f"{name}.json", obj)


# ---- agents' keys: key -> space (index), only hashes are stored
def index_agent_key(key_hash, sid, agent_id):
    with _lock:
        idx = _read(DATA / "keys.json", {})
        idx[key_hash] = [sid, agent_id]
        _write(DATA / "keys.json", idx)


def space_for_key(key):
    hit = _read(DATA / "keys.json", {}).get(hkey(key))
    return (Space(hit[0]), hit[1]) if hit else (None, None)


def new_agent(space, name, role="", every_hours=24, hero="", url=""):
    key = "sa_" + secrets.token_urlsafe(24)
    cfg = space.config()
    aid = uuid.uuid4().hex[:8]
    cfg["agents"].append({"id": aid, "name": name[:60], "role": role[:60],
                          "every_hours": int(every_hours), "key_hash": hkey(key),
                          "hero": hero[:30], "url": url[:300]})
    space.save(cfg)
    index_agent_key(hkey(key), space.id, aid)
    return aid, key  # the key is shown once and never stored in clear


# ---- users (cloud mode)
def _pw(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 200_000).hex()


def register(email, password):
    email = email.strip().lower()
    if "@" not in email or len(password) < 8:
        raise ValueError("email and a password of 8+ characters are needed")
    with _lock:
        users = _read(DATA / "users.json", {})
        if email in users:
            raise ValueError("this email is already registered")
        salt = secrets.token_hex(16)
        sid = uuid.uuid4().hex
        users[email] = {"salt": salt, "hash": _pw(password, salt), "space": sid, "created": time.time()}
        _write(DATA / "users.json", users)
    Space(sid).save(dict(DEFAULT_SPACE))
    return sid


def login(email, password):
    u = _read(DATA / "users.json", {}).get(email.strip().lower())
    if not u or not hmac.compare_digest(u["hash"], _pw(password, u["salt"])):
        return None
    tok = secrets.token_urlsafe(32)
    with _lock:
        s = _read(DATA / "sessions.json", {})
        s[hkey(tok)] = {"space": u["space"], "ts": time.time()}
        _write(DATA / "sessions.json", s)
    return tok


def space_for_session(tok):
    if not tok:
        return None
    s = _read(DATA / "sessions.json", {}).get(hkey(tok))
    if not s or time.time() - s["ts"] > 30 * 86400:
        return None
    return Space(s["space"])


def all_spaces():
    root = DATA / "spaces"
    return [Space(p.name) for p in root.iterdir() if p.is_dir()] if root.exists() else []
