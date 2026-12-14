import unittest
from urllib.error import HTTPError

from scripts.review_pr import issue_notes, overlap_notes, references, review


class ReviewTest(unittest.TestCase):
    def test_local_issue_syntax(self):
        body = ("Fixes #12, owner/repo#13 and https://github.com/owner/repo/issues/14. "
                "Also #12, foreign/repo#15, https://github.com/foreign/repo/issues/16 "
                "and <!-- #17 --> or `#18`.")
        self.assertEqual(references(body, "owner/repo"), [12, 13, 14])

    def test_concurrent_issue_references(self):
        pr = {"number": 42, "title": "Fix #7"}
        others = [pr, {"number": 43, "title": "Different #8"},
                  {"number": 44, "title": "Another", "body": "Refs #7"}]
        notes = overlap_notes(pr, "owner/repo", others)
        self.assertEqual(len(notes), 1)
        self.assertIn("open PR #44", notes[0])

    def test_issue_status_and_assignment(self):
        pr = {"title": "Fix #1", "body": "#2 #3 #4 #5", "user": {"login": "Pat"}}

        def fetch(n):
            if n == 4:
                return {"pull_request": {}}
            if n == 5:
                raise HTTPError("", 404, "", {}, None)
            return {"state": "closed" if n == 3 else "open",
                    "assignees": [] if n == 2 else [{"login": "pat" if n == 1 else "other"}]}

        notes = issue_notes(pr, "owner/repo", fetch)
        for note, expected in zip(notes, ["assigned to author", "unassigned", "closed, assigned to someone else",
                                          "pull request", "not found"], strict=True):
            self.assertIn(expected, note)

    def test_lookup_failure_is_advisory(self):
        def offline(n):
            raise TimeoutError

        pr = {"title": "Docs", "body": None}
        self.assertIn("No local issue", issue_notes(pr, "owner/repo", offline)[0])
        pr["body"] = "Refs #42"
        self.assertIn("unavailable", issue_notes(pr, "owner/repo", offline)[0])

    def test_duplicate_against_base_and_within_pr(self):
        q = {"prompt": "Pick one", "options": ["A", "B", "C", "D"], "answer": 0}
        records = {"one": q, "two": dict(q, title="Renamed")}
        for changed in [{"one"}, {"one", "two"}]:
            self.assertEqual(len(review(records, changed)[0]), 1)
        self.assertEqual(review(records, set()), ([], []))

    def test_similar_exercises_are_advisory(self):
        first = {"prompt": "Print A", "code": "print('A')"}
        for second in [dict(first, prompt="Print a"), dict(first, code="print('B')")]:
            errors, warnings = review({"one": first, "two": second}, {"two"})
            self.assertFalse(errors)
            self.assertEqual(len(warnings), 1)

    def test_quality_suggestions(self):
        records = {"one": {"examples": [[[], 1], [[], 1]], "explanation": "TODO"},
                   "two": {"options": ["a", " A ", "b", "c"], "explanation": "Reason"}}
        errors, warnings = review(records, set(records))
        self.assertFalse(errors)
        self.assertEqual(len(warnings), 3)
