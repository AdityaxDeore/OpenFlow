"""Validate the published practice bank using the Python standard library."""
import json
from pathlib import Path
import re
import subprocess
import sys
import unittest

CONTENT = Path(__file__).resolve().parents[1] / "content"

catalog_a = [
    {"id": "exercise-01"},
    {"id": "exercise-02"},
]

catalog_b = [
    {"id": "exercise-03"},
    {"id": "exercise-01"},
]

catalog_c = [
    {"id": "exercise-04"},
]

catalogs = [catalog_a, catalog_b, catalog_c]

def validate_global_ids(catalogs):
    ids = set()

    for catalog in catalogs:
        for exercise in catalog:
            exercise_id = exercise["id"]

            if exercise_id in ids:
                raise ValueError(f"id:{exercise_id} already exist in another exercise [ID VALIDATION]")

            ids.add(exercise_id)
    

class CatalogTest(unittest.TestCase):
    def test_content_contract(self):
        ids = set()
        for name, track in [("dsa", "DSA"), ("aptitude", "Aptitude"), ("cs", "CS fundamentals")]:
            questions = json.loads((CONTENT / f"{name}.json").read_text(encoding="utf-8"))
            self.assertGreaterEqual(len(questions), 3)
            for q in questions:
                with self.subTest(id=q["id"]):
                    self.assertTrue(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", q["id"]))
                    self.assertNotIn(q["id"], ids)
                    ids.add(q["id"])
                    self.assertEqual(q["track"], track)
                    for field in ["title", "topic", "prompt", "explanation"]:
                        self.assertTrue(q[field].strip())
                    if name == "dsa":
                        self.assertIn(q["level"], ["Easy", "Medium", "Hard"])
                        for field in ["code", "hint", "complexity"]:
                            self.assertTrue(q[field].strip())
                        self.assertGreaterEqual(len(q["examples"]), 2)
                    else:
                        self.assertEqual(len(q["options"]), 4)
                        self.assertEqual(len(set(q["options"])), 4)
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
        for q in json.loads((CONTENT / "dsa.json").read_text(encoding="utf-8")):
            with self.subTest(id=q["id"]):
                subprocess.run([sys.executable, "-I", "-c", q["code"] + "\n" + harness],
                               input=json.dumps(q["examples"]), text=True, check=True, timeout=5)

    def test_duplicate_ids(self):
        with self.assertRaises(ValueError):
            validate_global_ids(catalogs)

    def test_unique_ids(self):
        names = ["aptitude", "cs", "dsa"]
        loaded_catalog = []

        for name in names:
            json_content = json.loads(
                (CONTENT / f"{name}.json").read_text(encoding="utf-8")
            )
            loaded_catalog.append(json_content)

        validate_global_ids(loaded_catalog)    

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
            "README counts do not match the catalogs"
        )