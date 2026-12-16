#!/usr/bin/env python3
"""Deterministic offline checker for duplicate exercise prompts across content/.

Normalizes line endings (CRLF/CR -> LF) and outer whitespace only, preserving
case, punctuation, indentation, and internal spacing.

Usage:
  python scripts/check_duplicate_prompts.py [--content-dir content] [--baseline path/to/baseline.json]
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

TRACK_DIRS = ("dsa", "aptitude", "cs-fundamentals")


def normalize_prompt(prompt: str) -> str:
    """Normalize line endings to LF and strip outer whitespace."""
    return prompt.replace("\r\n", "\n").replace("\r", "\n").strip()


def scan_content(content_dir: Path) -> list[tuple[str, str, str]]:
    """Return sorted (relative_path, id, normalized_prompt) tuples for all exercises."""
    records: list[tuple[str, str, str]] = []
    for track in TRACK_DIRS:
        track_dir = content_dir / track
        if not track_dir.is_dir():
            continue
        for json_path in sorted(track_dir.rglob("*.json")):
            data = json.loads(json_path.read_text(encoding="utf-8"))
            exercise_id = str(data.get("id", json_path.stem))
            prompt = str(data.get("prompt", ""))
            rel_path = json_path.relative_to(content_dir).as_posix()
            records.append((rel_path, exercise_id, normalize_prompt(prompt)))
    records.sort(key=lambda item: item[0])
    return records


def find_exact_duplicates(
    records: list[tuple[str, str, str]],
) -> list[list[tuple[str, str]]]:
    """Group records by exact normalized prompt and return groups with >= 2 entries."""
    by_prompt: dict[str, list[tuple[str, str]]] = defaultdict(list)
    for rel_path, exercise_id, norm_prompt in records:
        if norm_prompt:
            by_prompt[norm_prompt].append((rel_path, exercise_id))
    groups = [
        sorted(entries, key=lambda item: item[0])
        for entries in by_prompt.values()
        if len(entries) > 1
    ]
    groups.sort(key=lambda group: group[0][0])
    return groups


def load_baseline(baseline_path: Path | None) -> set[tuple[str, ...]]:
    """Load baseline duplicate ID tuples from JSON if provided."""
    if baseline_path is None or not baseline_path.exists():
        return set()
    raw = json.loads(baseline_path.read_text(encoding="utf-8"))
    if not isinstance(raw, list):
        return set()
    return {tuple(sorted(str(x) for x in group)) for group in raw if isinstance(group, list)}


def check_duplicates(
    content_dir: Path,
    baseline_path: Path | None = None,
) -> tuple[int, list[str]]:
    """Run duplicate prompt check and return (exit_code, output_lines)."""
    records = scan_content(content_dir)
    groups = find_exact_duplicates(records)
    baseline = load_baseline(baseline_path)

    new_groups: list[list[tuple[str, str]]] = []
    existing_groups: list[list[tuple[str, str]]] = []
    for group in groups:
        key = tuple(sorted(exercise_id for _, exercise_id in group))
        if key in baseline:
            existing_groups.append(group)
        else:
            new_groups.append(group)

    lines: list[str] = []
    for group in existing_groups:
        formatted = ", ".join(f"{id_} ({path})" for path, id_ in group)
        lines.append(f"BASELINE DUPLICATE: {formatted}")

    for group in new_groups:
        formatted = ", ".join(f"{id_} ({path})" for path, id_ in group)
        lines.append(f"NEW DUPLICATE: {formatted}")

    if new_groups:
        lines.append(f"Found {len(new_groups)} new exact duplicate prompt group(s).")
        return 1, lines

    lines.append(f"OK: 0 new exact duplicate prompts ({len(records)} exercises scanned).")
    return 0, lines


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Check for duplicate exercise prompts.")
    parser.add_argument("--content-dir", type=Path, default=Path("content"))
    parser.add_argument("--baseline", type=Path, default=None)
    args = parser.parse_args(argv)

    code, lines = check_duplicates(args.content_dir, args.baseline)
    for line in lines:
        print(line)
    return code


if __name__ == "__main__":
    sys.exit(main())
