"""Validate JSON keys and refresh only the README's catalog counts."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
BANKS = ("dsa", "aptitude", "cs")


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key {key!r}. Check the object boundary after merging.")
        result[key] = value
    return result


def load_bank(source):
    questions = json.loads(source, object_pairs_hook=unique_keys)
    if not isinstance(questions, list) or not all(isinstance(q, dict) for q in questions):
        raise ValueError("Expected an array of exercise objects")
    return questions


def refresh(text, counts):
    patterns = [(r"(\*\*)\d+(?= exercises\*\*)", sum(counts.values()))]
    for name, count in counts.items():
        patterns.append((rf"(\]\(content/{name}\.json\)\s*\|\s*)\d+(?=\s*\|)", count))
    for pattern, count in patterns:
        text, matches = re.subn(pattern, lambda m: m[1] + str(count), text)
        if matches != 1:
            raise ValueError(f"Expected exactly one README count matching {pattern}")
    return text


if __name__ == "__main__":
    counts = {name: len(load_bank((ROOT / f"content/{name}.json").read_bytes())) for name in BANKS}
    readme = ROOT / "README.md"
    original = readme.read_bytes().decode("utf-8")
    updated = refresh(original, counts)
    if original != updated:
        readme.write_bytes(updated.encode("utf-8"))
    print(counts, "total", sum(counts.values()))
