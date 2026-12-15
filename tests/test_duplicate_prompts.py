import json
import tempfile
import unittest
from pathlib import Path

from scripts.check_duplicate_prompts import check_duplicates, normalize_prompt


def write_exercise(root: Path, track: str, topic: str, exercise_id: str, prompt: str) -> None:
    target = root / track / topic / f"{exercise_id}.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps({"id": exercise_id, "prompt": prompt}), encoding="utf-8")


class DuplicatePromptCheckerTests(unittest.TestCase):
    def test_normalize_preserves_case_and_internal_spacing(self) -> None:
        self.assertEqual(normalize_prompt("  def Foo():\r\n    return 1  "), "def Foo():\n    return 1")

    def test_new_duplicate_fails_with_paths_and_ids(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_exercise(root, "dsa", "arrays", "first-id", "Find the max\r\n")
            write_exercise(root, "dsa", "strings", "second-id", "  Find the max  ")
            code, lines = check_duplicates(root)
            self.assertEqual(code, 1)
            output = "\n".join(lines)
            self.assertIn("NEW DUPLICATE:", output)
            self.assertIn("first-id (dsa/arrays/first-id.json)", output)
            self.assertIn("second-id (dsa/strings/second-id.json)", output)

    def test_existing_baseline_pair_passes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_exercise(root, "aptitude", "ratios", "a-id", "Same prompt")
            write_exercise(root, "aptitude", "ratios", "b-id", "Same prompt")
            baseline = root / "baseline.json"
            baseline.write_text(json.dumps([["a-id", "b-id"]]), encoding="utf-8")
            code, lines = check_duplicates(root, baseline)
            self.assertEqual(code, 0)
            self.assertIn("BASELINE DUPLICATE:", "\n".join(lines))

    def test_shared_passage_different_question_passes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_exercise(root, "aptitude", "data-interpretation", "q1", "Passage A.\nQuestion 1?")
            write_exercise(root, "aptitude", "data-interpretation", "q2", "Passage A.\nQuestion 2?")
            code, _ = check_duplicates(root)
            self.assertEqual(code, 0)

    def test_case_sensitive_code_passes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_exercise(root, "cs-fundamentals", "oop", "c1", "What does `Foo()` return?")
            write_exercise(root, "cs-fundamentals", "oop", "c2", "What does `foo()` return?")
            code, _ = check_duplicates(root)
            self.assertEqual(code, 0)

    def test_clean_repo_content_passes(self) -> None:
        code, _ = check_duplicates(Path("content"))
        self.assertEqual(code, 0)


if __name__ == "__main__":
    unittest.main()
