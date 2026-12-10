#!/usr/bin/env python3
"""Publish gate: every public claim line must be allowed by the facts file.

Checks the hero (h1 and .lede), the meta, og and twitter descriptions, and the
llms.txt summary line. Each sentence must be listed in claims.txt, and each
listed facts phrase must still appear in the facts file. Exit 1 on any miss.
Run before every push to main:  python3 -I scripts/claims_check.py
"""
import html, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FACTS = os.environ.get("FACTS_FILE", os.path.expanduser("~/.claude/skills/nate-speak/references/facts.md"))


def norm(text):
    text = html.unescape(re.sub(r"<[^>]+>", "", text))
    return re.sub(r"\s+", " ", text.replace("’", "'")).strip().lower()


def sentences(text):
    return [s for s in re.split(r"(?<=[.!?])\s+", norm(text)) if s]


def public_lines():
    page = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    found = []
    for pattern in (r'<h1[^>]*>(.*?)</h1>', r'<p class="lede">(.*?)</p>'):
        found += [("hero", m) for m in re.findall(pattern, page, re.S)]
    for name in ("description", "og:description", "twitter:description"):
        found += [(name, m) for m in re.findall(r'<meta (?:name|property)="%s" content="([^"]*)"' % re.escape(name), page)]
    llms = open(os.path.join(ROOT, "llms.txt"), encoding="utf-8").read()
    found += [("llms.txt", m) for m in re.findall(r"^> (.*)$", llms, re.M)]
    return found


def main():
    allowed = {}
    for line in open(os.path.join(ROOT, "claims.txt"), encoding="utf-8"):
        if line.strip() and not line.startswith("#"):
            sentence, phrase = line.split("||", 1)
            allowed[norm(sentence)] = norm(phrase).strip('"')
    if not os.path.exists(FACTS):
        print(f"FAIL facts file not found: {FACTS}")
        return 1
    facts = norm(open(FACTS, encoding="utf-8").read())
    misses = []
    for where, text in public_lines():
        for s in sentences(text):
            if s not in allowed:
                misses.append(f"{where}: not in claims.txt: {s!r}")
            elif allowed[s] not in facts:
                misses.append(f"{where}: facts file no longer allows: {s!r} (phrase {allowed[s]!r})")
    for m in misses:
        print("FAIL", m)
    print("claims check:", "FAIL" if misses else "PASS")
    return 1 if misses else 0


if __name__ == "__main__":
    sys.exit(main())
