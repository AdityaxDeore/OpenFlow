"""Validate the published practice bank using the Python standard library."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import shutil
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content"
BANKS = {"dsa": "dsa", "aptitude": "aptitude", "cs": "cs-fundamentals"}


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key {key!r}. Check the object boundary after merging.")
        result[key] = value
    return result


def load_bank(name):
    return json.loads((ROOT / "generated" / f"{name}.json").read_bytes(), object_pairs_hook=unique_keys)


def generate():
    subprocess.run(["node", "scripts/build-catalog.mjs"], cwd=ROOT, check=True)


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
    @classmethod
    def setUpClass(cls):
        generate()

    def test_source_parity_and_order(self):
        original = json.loads((ROOT / "scripts/original-order.json").read_bytes(), object_pairs_hook=unique_keys)
        for name, folder in BANKS.items():
            records = {}
            for path in (CONTENT / folder).glob("*/*.json"):
                with self.subTest(path=path):
                    record = json.loads(path.read_bytes(), object_pairs_hook=unique_keys)
                    self.assertEqual(path.stem, record["id"])
                    self.assertNotIn(path.stem, records)
                    records[path.stem] = record
            ids = original[name] + sorted(set(records) - set(original[name]))
            self.assertEqual(load_bank(name), [records[key] for key in ids])

    def test_deterministic_output(self):
        files = [ROOT / "generated" / f"{name}.json" for name in BANKS]
        before = [path.read_bytes() for path in files]
        generate()
        self.assertEqual(before, [path.read_bytes() for path in files])

    def test_two_independent_additions(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            shutil.copytree(CONTENT, root / "content")
            (root / "scripts").mkdir()
            for script in ("build-catalog.mjs", "original-order.json"):
                shutil.copy(ROOT / "scripts" / script, root / "scripts")
            sample = next((root / "content/dsa").glob("*/*.json"))
            record = json.loads(sample.read_bytes())
            added = ["zz-test-beta", "zz-test-alpha"]
            for key in added:
                sample.with_name(key + ".json").write_text(json.dumps(dict(record, id=key)))
            subprocess.run(["node", "scripts/build-catalog.mjs"], cwd=root, check=True)
            ids = [q["id"] for q in json.loads((root / "generated/dsa.json").read_bytes())]
            self.assertEqual([key for key in ids if key in added], sorted(added))
            self.assertEqual([key for key in ids if key not in added], [q["id"] for q in load_bank("dsa")])

    def test_content_contract(self):
        ids = set()
        for name, track in [("dsa", "DSA"), ("aptitude", "Aptitude"), ("cs", "CS fundamentals")]:
            questions = load_bank(name)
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
        for q in load_bank("dsa"):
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
            json.loads('{"id":"first","id":"second"}', object_pairs_hook=unique_keys)

    def test_replacement_cannot_hide_lost_id(self):
        with self.assertRaisesRegex(ValueError, "first"):
            check_retained(["first", "second"], ["second", "new"])

    @unittest.skipUnless(os.getenv("CATALOG_BASE_SHA"), "Set CATALOG_BASE_SHA to compare with base")
    def test_preserve_existing_ids(self):
        base = os.environ["CATALOG_BASE_SHA"]
        paths = subprocess.check_output(
            ["git", "ls-tree", "-r", "--name-only", base, "content"], cwd=ROOT, text=True
        ).splitlines()
        for name, folder in BANKS.items():
            current = load_bank(name)
            old = f"content/{name}.json"
            with self.subTest(bank=name):
                if old in paths:
                    # During the transition even a reordered or edited answer must fail.
                    raw = subprocess.check_output(["git", "show", f"{base}:{old}"], cwd=ROOT)
                    self.assertEqual(current, json.loads(raw, object_pairs_hook=unique_keys))
                else:
                    previous = [Path(path).stem for path in paths
                                if path.startswith(f"content/{folder}/") and path.endswith(".json")]
                    self.assertTrue(previous, f"Missing base catalog for {folder}")
                    check_retained(previous, [q["id"] for q in current])

    def test_readme_points_to_live_counts(self):
        text = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn("(https://open-flow-sable.vercel.app/tracks)", text)
        self.assertNotRegex(text, r"\*\*\d+ exercises\*\*")
        for folder in BANKS.values():
            self.assertIn(f"](content/{folder}/)", text)
