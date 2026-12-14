"""Maintain linked community credits without touching the rest of the README."""
import json
from pathlib import Path
import re
import subprocess

START = "<!-- contributors:start -->"
END = "<!-- contributors:end -->"
LOGIN = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9-]{0,38}")


def pages(endpoint):
    data = subprocess.check_output(["gh", "api", "--paginate", "--slurp", endpoint])
    for page in json.loads(data):
        yield from page


def collect(repository, branch, query=pages):
    root = f"repos/{repository}"
    yield from query(f"{root}/contributors?per_page=100")
    for pr in query(f"{root}/pulls?state=closed&base={branch}&per_page=100"):
        if pr.get("merged_at") and pr.get("user"):
            yield pr["user"]


def update(text, users, owner):
    if text.count(START) != 1 or text.count(END) != 1 or text.index(START) >= text.index(END):
        raise ValueError("Expected a single ordered contributor marker pair")
    before, rest = text.split(START)
    block, after = rest.split(END)
    # Retain previously credited handles even if GitHub attribution changes.
    names = {s.lower(): s for s in re.findall(r'>@([A-Za-z0-9-]+)</a>', block)}
    for user in users:
        login = user.get("login", "")
        if user.get("type") != "User" or not LOGIN.fullmatch(login):
            continue
        if login.lower() not in {owner.lower(), "ghost"}:
            names[login.lower()] = login
    if not names:
        raise ValueError("Refusing to publish an empty list")
    links = [f'  <a href="https://github.com/{names[k]}">@{names[k]}</a>' for k in sorted(names)]
    return before + START + '\n<p align="center">\n' + " ·\n".join(links) + "\n</p>\n" + END + after


if __name__ == "__main__":
    import os
    repo = os.environ["GITHUB_REPOSITORY"]
    path = Path("README.md")
    original = path.read_bytes().decode("utf-8")
    result = update(original, collect(repo, "main"), repo.split("/")[0])
    if result != original:
        path.write_bytes(result.encode("utf-8"))
