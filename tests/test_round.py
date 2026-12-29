import importlib, json, os, threading, time, urllib.request


def test_full_round(tmp_path, monkeypatch):
    monkeypatch.setenv("SELF_DATA", str(tmp_path))
    from selfagent import store, graph
    importlib.reload(store); importlib.reload(graph)
    sp = store.Space("t1"); sp.save(dict(store.DEFAULT_SPACE))
    a1, k1 = store.new_agent(sp, "Inbox")
    a2, k2 = store.new_agent(sp, "Writer")          # never reports -> silent
    a3, k3 = store.new_agent(sp, "Guard")
    sp.add_report({"ts": time.time(), "agent_id": a1, "status": "ok", "text": "42 sent"})
    sp.add_report({"ts": time.time(), "agent_id": a3, "status": "error", "text": "backup failed"})
    out = graph.run_round(sp)
    keys = {x["key"] for x in out["abyss"]}
    assert f"silent:{a2}" in keys and f"err:{a3}" in keys
    assert "Agents reported: 2 of 3" in out["text"]
    # second round: no duplicates in the Letter to the Abyss
    out2 = graph.run_round(sp)
    assert len(out2["abyss"]) == len(out["abyss"])
    # spaces are isolated
    other = store.Space("t2"); other.save(dict(store.DEFAULT_SPACE))
    assert graph.run_round(other)["abyss"] == []
    assert store.space_for_key(k1)[0].id == "t1"


def test_scene_format(tmp_path, monkeypatch):
    monkeypatch.setenv("SELF_DATA", str(tmp_path))
    from selfagent import store, graph, server
    importlib.reload(store); importlib.reload(graph); importlib.reload(server)
    sp = store.Space("t3"); sp.save(dict(store.DEFAULT_SPACE))
    aid, _ = store.new_agent(sp, "Inbox")
    sp.add_report({"ts": time.time(), "agent_id": aid, "status": "error", "text": "x"})
    graph.run_round(sp)
    ag = server.scene_agents(sp)
    assert ag[0]["st"] == "lom" and ag[2]["st"] == "lom"
