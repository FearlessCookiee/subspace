# Subspace — nothing gets lost

**The Self** is a supervisor agent for a solo founder's AI agents. Every morning it collects what every agent did, **The Shadow** looks for what is broken or silent, safe problems are fixed from a whitelist, and everything else goes to one place — the **Letter to the Abyss** — where nothing happens until you press a button.

Built by a clinical psychologist who runs 4 AI products and 8 agents alone, after losing more than half of her business signals: reports that came or didn't, emails sent or not, pages unindexed for months, forgotten subscriptions.

![The room](docs/room.png)

## What it does

```
09:00 ─┬─ reports    what each agent said in the last 24 h
       ├─ silence    who did not report (The Shadow: silence is a signal)
       ├─ sites      is each site up, when does its certificate end
       └─ deadlines  what is due this week
            ↓
        The Shadow   red / yellow, is there a whitelisted recipe?
            ↓
        fix          red + recipe → your webhook runs it (once per problem per 7 days)
            ↓
        abyss        everything else → Letter to the Abyss, no duplicates
            ↓
        summary      template by code → AI may rewrite → code checks every number
            ↓
        send         the room + optional Telegram
```

A [LangGraph](https://github.com/langchain-ai/langgraph) graph; collectors run in parallel and only read.

## Safety by design
- **AI only rewrites.** The summary is built by code. If an AI key is set, the AI may rewrite it in plain words, and code checks every line: same numbers in the same order, no new names, same sections. Any mismatch → the template is sent.
- **Fixes only from your whitelist** (a webhook per problem kind), at most once per problem per week. No recipe → it only tells you.
- **Nothing goes out without your press.** The Self never sends mail, posts or pays.
- **Keys are hashed.** Agent keys and passwords are stored only as hashes; secrets are scrubbed from every summary.
- **Spaces are isolated** in cloud mode: one folder per founder.

## Install (one command)

```sh
git clone <this repo> && cd <repo>
docker compose up -d
# open http://127.0.0.1:8077
```

Without Docker: `pip install -r requirements.txt && python -m selfagent`.

| Variable | Default | |
|---|---|---|
| `SELF_MODE` | `box` | `box` = one space for you; `cloud` = sign-up, one space per founder |
| `SELF_PORT` | `8077` | |
| `OPENAI_API_KEY` | – | optional; any OpenAI-compatible API via `OPENAI_BASE_URL` |
| `SELF_MODEL` | `gpt-4o-mini` | |
| `SELF_MAX_AGENTS` | `30` | |

## Connect an agent — 1 or 20, without rebuilding it
Press **Connect an agent** in the room. You get a key once; the agent takes a free seat by itself.

**Any language, Zapier, Make, n8n** — one POST after each run:
```sh
curl -X POST http://127.0.0.1:8077/api/report \
  -H "Authorization: Bearer sa_..." -H "Content-Type: application/json" \
  -d '{"status":"ok","text":"sent 42 emails"}'
```
`status` is `ok`, `warn` or `error`.

**Python / LangGraph / OpenAI Agents** — two lines:
```python
from selfagent.client import report
report("sent 42 emails", status="ok")      # SELF_URL and SELF_AGENT_KEY from env
```
Add sites and deadlines in the room; The Shadow watches them too.

## Skins
The look is a folder, the logic stays the same — like WordPress themes. The box ships with **Subspace** (The Self's cabinet and the agents' workshop), **Light** (a plain room drawn in code) and **List** (no pictures). Switch in the ⋯ menu. Draw your own: see [SKINS.md](SKINS.md). Want it done for you? See **Made to order** below.

## Made to order
Don't want to set it up yourself? We build Subspace for you: draw your own room and move in every agent you have, 3 or 30, then look after it monthly (hosting, The Self's daily round, fixes, new agents). Finished rooms become ready-made skins.

## Cloud
The same code with `SELF_MODE=cloud`: sign up, get an empty space, connect agents. Free beta.
Deeper Shadow: **Shaheen** (site security scan, attack feed) plugs in as an optional add-on.

## Tests
```sh
pip install pytest && pytest -q
```

## License
MIT. Room art © Yuliya Orlyanska.
