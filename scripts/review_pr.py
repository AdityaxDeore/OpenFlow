"""Read-only feedback for the proposed merge. Never import exercise code."""
from collections import defaultdict
import json
import os
import sys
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


LEVEL_LABELS = ("level 1", "level 2", "level 3")


def label_names(labels):
    return [label["name"] for label in labels or [] if isinstance(label, dict) and "name" in label]


def scoring_notes(pr, repo, fetch):
    # Advisory only: reports label readiness for the maintainer. Never infers
    # contributor registration and never awards points.
    author = pr.get("user") or {}
    if author.get("type") == "Bot" or str(author.get("login", "")).endswith("[bot]"):
        return ["Not a WOCS candidate (bot author); scoring labels not applicable."]
    if pr.get("author_association") in {"OWNER", "MEMBER", "COLLABORATOR"}:
        return ["Maintainer PR; not a WOCS candidate, scoring labels not applicable."]
    names = label_names(pr.get("labels"))
    issues = []
    unavailable = []
    for n in linked(pr, repo)[:5]:
        try:
            issue = fetch(n)
        except Exception:
            unavailable.append(n)
            continue
        if "pull_request" in issue:
            continue
        issues.append((n, label_names(issue.get("labels"))))
    folded = {name.casefold() for name in names}
    pr_wocs = "wocs" in folded
    issue_wocs = any(
        "wocs" in {name.casefold() for name in labels} for _, labels in issues
    )
    candidate = (
        pr_wocs
        or issue_wocs
        or any(name.casefold() in LEVEL_LABELS for name in names)
    )
    if not candidate:
        if unavailable:
            return ["WOCS status unclear: the PR has no wocs label and linked issue lookup was "
                    "unavailable for " + ", ".join(f"#{n}" for n in unavailable) +
                    ", so non-candidate status can't be verified."]
        return ["Not a WOCS candidate (no wocs label on the PR or its linked issue)."]
    notes = []
    if "wocs" not in names:
        if pr_wocs:
            bad = next(name for name in names if name.casefold() == "wocs")
            notes.append(f"WOCS candidate PR label '{bad}' is not lowercase; use exactly 'wocs'.")
        else:
            notes.append("WOCS candidate is missing the exact lowercase 'wocs' label on the PR itself "
                         "(a linked issue label is not enough).")
    levels = [name for name in names if name.casefold() in LEVEL_LABELS]
    exact = levels[0] if len(levels) == 1 and levels[0] in LEVEL_LABELS else None
    if not levels:
        notes.append("WOCS candidate is missing a level label (level 1, level 2 or level 3).")
    elif len(levels) > 1:
        notes.append("WOCS candidate has conflicting level labels: " + ", ".join(sorted(levels)) + ". Exactly one is expected.")
    elif exact is None:
        notes.append(f"WOCS candidate level label '{levels[0]}' is not lowercase; use exactly '{levels[0].casefold()}'.")
    if exact is not None:
        for n, labels in issues:
            issue_levels = [name for name in labels if name.casefold() in LEVEL_LABELS]
            if issue_levels and set(issue_levels) != {exact}:
                notes.append(f"PR level label '{exact}' differs from linked issue #{n} level label(s): {', '.join(sorted(issue_levels))}. Advisory only.")
            elif not issue_levels and "wocs" in {name.casefold() for name in labels}:
                notes.append(f"Linked issue #{n} has no level label to match against the PR's '{exact}'. Advisory only.")
    if unavailable:
        notes.append("Level comparison unavailable for issue(s) " + ", ".join(f"#{n}" for n in unavailable) + ".")
    if not notes:
        notes.append("WOCS scoring labels look ready: wocs plus exactly one lowercase level label. The maintainer still confirms scope and labels before merging.")
    return notes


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

def scoring_summary(pr, repo, fetch_issue):
    """Format the standalone, read-only scoring report."""
    lines = [
        "## WOCS scoring readiness",
        "Label-change event: advisory only.",
        *("- " + note for note in scoring_notes(pr, repo, fetch_issue)),
    ]

    if len(linked(pr, repo)) > 5:
        lines.append(
            "- Only the first five linked issues were checked; "
            "WOCS candidate detection and level comparisons "
            "may be incomplete."
        )

    return lines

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

    def fetch_issue(number):
        return fetch(f"issues/{number}")

    if sys.argv[1:] == ["--scoring-only"]:
        lines = scoring_summary(pr, repo, fetch_issue)
        summary = "\n".join(lines) + "\n"
        print(summary)
        with open(
            os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8"
        ) as output:
            output.write(summary)
        return 0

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
    lines.append("### WOCS scoring readiness")
    lines.extend("- " + item for item in scoring_notes(pr, repo, lambda n: fetch(f"issues/{n}")))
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
