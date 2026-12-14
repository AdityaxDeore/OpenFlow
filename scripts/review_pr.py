"""Read-only feedback for the proposed merge. Never import exercise code."""
from collections import defaultdict
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def references(text, repo):
    text = re.sub(r"<!--.*?-->|\x60{3}.*?\x60{3}|\x60[^\x60\n]*\x60", "", text, flags=re.S)
    pattern = rf"(?<![\w./#-])(?:https://github\.com/{re.escape(repo)}/issues/|(?:{re.escape(repo)})?#)([1-9]\d{{0,9}})\b"
    return list(dict.fromkeys(int(n) for n in re.findall(pattern, text, re.I)))


def linked(pr, repo):
    return references(pr["title"] + "\n" + (pr.get("body") or ""), repo)


def overlap_notes(pr, repo, pulls):
    numbers = set(linked(pr, repo)[:5])
    notes = []
    for other in pulls:
        if other["number"] == pr["number"]:
            continue
        for n in sorted(numbers.intersection(linked(other, repo))):
            notes.append(f"Issue #{n} also appears in open PR #{other['number']}. Check scope before merging.")
    return notes


def issue_notes(pr, repo, fetch):
    numbers = linked(pr, repo)
    if not numbers:
        return ["No local issue reference. Add a related issue number when applicable."]
    notes = []
    for n in numbers[:5]:
        try:
            issue = fetch(n)
        except HTTPError as error:
            notes.append(f"#{n} was not found." if error.code == 404 else f"#{n} lookup unavailable.")
            continue
        except (URLError, TimeoutError, ValueError, OSError):
            notes.append(f"#{n} lookup unavailable.")
            continue
        if "pull_request" in issue:
            notes.append(f"#{n} is a pull request, not an issue.")
            continue
        assigned = {user["login"].casefold() for user in issue["assignees"]}
        status = "unassigned" if not assigned else (
            "assigned to author" if pr["user"]["login"].casefold() in assigned else "assigned to someone else"
        )
        state = "open" if issue["state"] == "open" else "closed"
        notes.append(f"#{n} is {state}, {status}.")
    if len(numbers) > 5:
        notes.append("Only the first five issue references were checked.")
    return notes


def normalized(value):
    return " ".join(value.casefold().split()) if isinstance(value, str) else ""


def review(records, changed):
    errors, warnings = [], []
    index = defaultdict(list)
    for key, record in records.items():
        for field in ("title", "prompt"):
            value = normalized(record.get(field))
            if value:
                index[field, value].append(key)
    for key in sorted(changed):
        record = records[key]
        prompt = normalized(record.get("prompt"))
        if normalized(record.get("explanation")) in {"todo", "tbd", "fixme", prompt}:
            warnings.append(f"{key}: explain why the answer works.")
        options = record.get("options")
        if isinstance(options, list) and len(set(map(normalized, options))) < len(options):
            warnings.append(f"{key}: check choices differing only by case or spacing.")
        examples = record.get("examples")
        if isinstance(examples, list) and len({json.dumps(e, sort_keys=True) for e in examples}) < 2:
            warnings.append(f"{key}: include two distinct examples, including an edge case.")
        for field in ("prompt", "title"):
            for other in index[field, normalized(record.get(field))]:
                if other == key or (other in changed and other < key):
                    continue
                candidate = records[other]
                if field == "title" and prompt == normalized(candidate.get("prompt")):
                    continue
                same = all(record.get(k) == candidate.get(k) for k in ("options", "answer", "code"))
                label = f"{key} and {other}"
                if field == "prompt" and same and record["prompt"].strip() == candidate["prompt"].strip():
                    errors.append(f"{label}: same prompt and solution. Keep one or distinguish the tasks.")
                else:
                    warnings.append(f"{label}: matching {field}. Check for overlap.")
    return errors, warnings


def catalog(base):
    def paths(*args):
        raw = subprocess.check_output(["git", *args, "--", "content"])
        return {Path(os.fsdecode(p)) for p in raw.split(b"\0") if p}

    changed = paths("diff", "--name-only", "-z", "--no-renames", base, "HEAD")
    files = paths("ls-files", "-z")
    records, errors = {}, []
    for path in sorted(files):
        if path.suffix != ".json":
            continue
        if not re.fullmatch(r"content/[a-z0-9-]+/[a-z0-9-]+/[a-z0-9-]+\.json", path.as_posix()):
            errors.append("Invalid exercise path. See the contributor guide.")
            continue
        try:
            if path.is_symlink():
                raise ValueError
            data = json.loads(path.read_bytes())
            if not isinstance(data, dict):
                raise ValueError
        except (OSError, ValueError):
            errors.append(f"{path}: expected a JSON object.")
            continue
        records[path] = data
    return records, changed & records.keys(), errors, len(changed - files)


def main():
    pr = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes())["pull_request"]
    repo = os.environ["GITHUB_REPOSITORY"]

    def fetch(endpoint):
        request = Request(f"https://api.github.com/repos/{repo}/{endpoint}", headers={
            "Authorization": "Bearer " + os.environ["GH_TOKEN"],
            "Accept": "application/vnd.github+json",
        })
        with urlopen(request, timeout=5) as response:
            return json.load(response)

    records, changed, invalid, removed = catalog(pr["base"]["sha"])
    errors, warnings = review(records, changed)
    errors.extend(invalid)
    lines = ["## Contributor review", f"Exercises added or edited: {len(changed)}. Content paths removed: {removed}.",
             "### Issue references"]
    notes = issue_notes(pr, repo, lambda n: fetch(f"issues/{n}"))
    if linked(pr, repo):
        try:
            pulls = fetch("pulls?state=open&per_page=100")
            notes.extend(overlap_notes(pr, repo, pulls))
            if len(pulls) == 100:
                notes.append("Overlap review limited to the newest 100 open PRs.")
        except (OSError, ValueError):
            notes.append("Open PR comparison unavailable.")
    lines.extend("- " + item for item in notes)
    for heading, items in [("Corrections required", errors), ("Review suggestions", warnings)]:
        lines.append(f"### {heading} ({len(items)})")
        lines.extend("- " + item for item in items[:30])
        if len(items) > 30:
            lines.append("Showing the first 30 findings.")
    lines.append("See verify for test results. Check reasoning, originality and edge cases manually.")
    summary = "\n".join(lines) + "\n"
    print(summary)
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as output:
        output.write(summary)
    return int(bool(errors))


if __name__ == "__main__":
    raise SystemExit(main())
