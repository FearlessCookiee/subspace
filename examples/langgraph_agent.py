"""A LangGraph agent that reports to The Self at the end of its graph."""
from selfagent.client import report

def final_node(state):
    sent = len(state.get("emails", []))
    report(f"sent {sent} emails", status="ok" if sent else "warn", numbers={"sent": sent})
    return state
