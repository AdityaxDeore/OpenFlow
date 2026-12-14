"""Validate the published practice bank using the Python standard library."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import unittest

from scripts.catalog_counts import BANKS, load_bank, refresh

CONTENT = Path(__file__).resolve().parents[1] / "content"


def validate_id(value, seen):
    # Match practice_answers.exercise_id and avoid inherited keys in JS answer maps.
    if not isinstance(value, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", value):
        raise ValueError(f"Invalid exercise ID: {value!r}")
    if len(value) > 160 or value == "constructor":
        raise ValueError(f"Exercise ID cannot be used for saved progress: {value!r}")
    if value in seen:
        raise ValueError(f"Duplicate exercise ID: {value}")
    seen.add(value)


def check_retained(previous, current):
    removed = set(previous) - set(current)
    if removed:
        raise ValueError(f"Missing exercise IDs after merge: {sorted(removed)}")


class CatalogTest(unittest.TestCase):
    def test_content_contract(self):
        ids = set()
        for name, track in [("dsa", "DSA"), ("aptitude", "Aptitude"), ("cs", "CS fundamentals")]:
            questions = load_bank((CONTENT / f"{name}.json").read_bytes())
            self.assertGreaterEqual(len(questions), 3)
            for q in questions:
                with self.subTest(id=q["id"]):
                    validate_id(q["id"], ids)
                    self.assertEqual(q["track"], track)
                    for field in ["title", "topic", "prompt", "explanation"]:
                        self.assertTrue(q[field].strip())
                    if name == "dsa":
                        self.assertIn(q["level"], ["Easy", "Medium", "Hard"])
                        for field in ["code", "hint", "complexity"]:
                            self.assertTrue(q[field].strip())
                        self.assertIsInstance(q["examples"], list)
                        self.assertGreaterEqual(len(q["examples"]), 2)
                        for example in q["examples"]:
                            self.assertIsInstance(example, list)
                            self.assertEqual(len(example), 2)
                            self.assertIsInstance(example[0], list)
                    else:
                        self.assertNotIn("code", q, "The UI treats entries with code as DSA drills")
                        self.assertIsInstance(q["options"], list)
                        self.assertEqual(len(q["options"]), 4)
                        self.assertEqual(len({option.strip() for option in q["options"]}), 4)
                        self.assertTrue(all(option.strip() for option in q["options"]))
                        self.assertIs(type(q["answer"]), int)
                        self.assertIn(q["answer"], range(4))

    def test_reference_solutions(self):
        harness = """
import json, sys
for args, expected in json.load(sys.stdin):
    actual = solve(*args)
    if actual != expected or type(actual) is not type(expected):
        raise AssertionError(f"{args!r}: expected {expected!r}, got {actual!r}")
"""
        for q in load_bank((CONTENT / "dsa.json").read_bytes()):
            with self.subTest(id=q["id"]):
                cases = list(q["examples"])
                if q["id"] == "team-combinations-backtracking":
                    pool = list(range(32))
                    cases.extend([[[pool[::-1], 32], [pool]], [[pool, 33], []]])
                subprocess.run([sys.executable, "-I", "-c", q["code"] + "\n" + harness],
                               input=json.dumps(cases), text=True, check=True, timeout=5)

    def test_progress_ids(self):
        seen = set()
        validate_id("a" * 160, seen)
        for invalid in ["a" * 161, "constructor", "a" * 160, "bad--id"]:
            with self.subTest(id=invalid), self.assertRaises(ValueError):
                validate_id(invalid, seen)

    def test_duplicate_fields_rejected(self):
        with self.assertRaisesRegex(ValueError, "Duplicate JSON key"):
            load_bank('[{"id":"first","id":"second"}]')

    def test_replacement_cannot_hide_lost_id(self):
        with self.assertRaisesRegex(ValueError, "first"):
            check_retained(["first", "second"], ["second", "new"])

    @unittest.skipUnless(os.getenv("CATALOG_BASE_SHA"), "Set CATALOG_BASE_SHA to compare with base")
    def test_preserve_existing_ids(self):
        for name in BANKS:
            path = f"content/{name}.json"
            base = subprocess.check_output(
                ["git", "show", f"{os.environ['CATALOG_BASE_SHA']}:{path}"], cwd=CONTENT.parent
            )
            current = load_bank((CONTENT.parent / path).read_bytes())
            with self.subTest(bank=name):
                check_retained([q["id"] for q in load_bank(base)], [q["id"] for q in current])

    def test_refresh_counts(self):
        original = (CONTENT.parent / "README.md").read_text(encoding="utf-8")
        counts = {"dsa": 101, "aptitude": 102, "cs": 103}
        updated = refresh(original, counts)
        self.assertEqual(self.get_readme_counts(updated), (counts, 306))
        self.assertEqual(refresh(updated, counts), updated)
        with self.assertRaises(ValueError):
            refresh(original.replace("content/cs.json", "missing.json"), counts)

    def count_exercises(self):
        names = ["aptitude", "cs", "dsa"] 
        counts = {}
        
        for name in names:
            json_content = json.loads(
                (CONTENT / f"{name}.json").read_text(encoding="utf-8")
            )
            number_exercises = len(json_content)
            counts[name] = number_exercises

        total = sum(counts.values())
        return counts, total

    def get_readme_counts(self, readme_content=None):
        if readme_content is None:
            README = CONTENT.parent / "README.md"
            readme_content = README.read_text(encoding="utf-8")

        counts = {}

        pattern = r"\[[^\]]+\]\(content/(\w+)\.json\)\s*\|\s*(\d+)\s*\|"

        for name, count in re.findall(pattern, readme_content):
            counts[name] = int(count)

        # find first matching pattern
        total_match = re.search(
            r"\*\*(\d+)\s+exercises\*\*",
            readme_content
        )

        if total_match is None:
            raise ValueError("Total exercise count not found in README")

        total = int(total_match.group(1))

        return counts, total

    def test_incorrect_readme_counts(self):
        actual_counts, actual_total = self.count_exercises()

        fixture = f"""
        **{actual_total} exercises**

        | Track | Exercises |
        | --- | --- |
        | [DSA](content/dsa.json) | {actual_counts["dsa"] + 1} |
        | [Aptitude](content/aptitude.json) | {actual_counts["aptitude"]} |
        | [CS fundamentals](content/cs.json) | {actual_counts["cs"]} |
        """

        readme_counts, _ = self.get_readme_counts(fixture)

        with self.assertRaises(AssertionError):
            self.assertEqual(actual_counts, readme_counts)


    def test_incorrect_readme_total(self):
        actual_counts, actual_total = self.count_exercises()

        fixture = f"""
        **{actual_total + 1} exercises**

        | Track | Exercises |
        | --- | --- |
        | [DSA](content/dsa.json) | {actual_counts["dsa"]} |
        | [Aptitude](content/aptitude.json) | {actual_counts["aptitude"]} |
        | [CS fundamentals](content/cs.json) | {actual_counts["cs"]} |
        """

        _, readme_total = self.get_readme_counts(fixture)

        with self.assertRaises(AssertionError):
            self.assertEqual(actual_total, readme_total)

    def test_readme_counts(self):
        self.assertEqual(
            self.count_exercises(),
            self.get_readme_counts(),
            "README counts do not match the catalogs. Run python scripts/catalog_counts.py"
        )
