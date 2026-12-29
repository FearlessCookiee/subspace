"""Code checks the AI. The AI may only rewrite; every number must survive."""
import re

NUM = re.compile(r"\d+(?:[.,]\d+)?")
SECRET = re.compile(r"(sk-[A-Za-z0-9_-]{16,}|sa_[A-Za-z0-9_-]{20,}|\b\d{8,10}:[A-Za-z0-9_-]{30,}\b|ghp_[A-Za-z0-9]{20,})")


def numbers(text):
    return [n.replace(",", ".") for n in NUM.findall(text)]


def check_rewrite(template: str, ai: str, names: list[str]) -> tuple[bool, str]:
    """True if the AI text keeps every line's numbers in order and adds no new names."""
    t_lines = [l for l in template.splitlines() if l.strip()]
    a_lines = [l for l in ai.splitlines() if l.strip()]
    if len(a_lines) != len(t_lines):
        return False, f"line count {len(a_lines)} != {len(t_lines)}"
    for i, (t, a) in enumerate(zip(t_lines, a_lines)):
        if numbers(t) != numbers(a):
            return False, f"line {i+1}: numbers changed {numbers(t)} -> {numbers(a)}"
        for n in names:
            if n and n.lower() in a.lower() and n.lower() not in t.lower():
                return False, f"line {i+1}: '{n}' was not in this line"
        if t[:2] != a[:2]:
            return False, f"line {i+1}: section mark changed"
    return True, "ok"


def scrub(text: str) -> str:
    return SECRET.sub("[hidden]", text)
