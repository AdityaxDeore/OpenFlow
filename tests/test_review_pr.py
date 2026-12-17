import unittest
from urllib.error import HTTPError
from pathlib import Path

from scripts.review_pr import issue_notes, overlap_notes, references, review, scoring_notes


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
        self.assertIn("No local issue", issue_notes(
            pr, "owner/repo", offline)[0])
        pr["body"] = "Refs #42"
        self.assertIn("unavailable", issue_notes(pr, "owner/repo", offline)[0])

    def test_duplicate_against_base_and_within_pr(self):
        q = {"prompt": "Pick one", "options": [
            "A", "B", "C", "D"], "answer": 0}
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


class ScoringReadinessTest(unittest.TestCase):
    REPO = "owner/repo"

    def pr(self, labels=(), body="WOCS contribution", **updates):
        result = {
            "number": 42,
            "title": "Improve review",
            "body": body,
            "user": {"login": "contributor", "type": "User"},
            "author_association": "CONTRIBUTOR",
            "labels": [{"name": label} for label in labels],
        }
        result.update(updates)
        return result

    def notes(self, pr, issues=None):
        issues = issues or {}
        return "\n".join(
            scoring_notes(pr, self.REPO, lambda n: issues[n])
        )

    def test_valid_labels(self):
        report = self.notes(self.pr(["wocs", "level 2"]))
        self.assertIn("Labels consistent", report)
        self.assertNotIn("Missing", report)

    def test_missing_wocs_label(self):
        issue = {
            "labels": [{"name": "wocs"}, {"name": "level 2"}]
        }
        pr = self.pr(
            ["level 2"], body="Refs #12"
        )
        report = self.notes(pr, {12: issue})
        self.assertIn("Missing exact lowercase `wocs`", report)

    def test_missing_level(self):
        report = self.notes(self.pr(["wocs"]))
        self.assertIn("Missing level label", report)

    def test_conflicting_levels(self):
        report = self.notes(
            self.pr(["wocs", "level 1", "level 2"])
        )
        self.assertIn("Conflicting PR level labels", report)

    def test_noncanonical_level_is_not_accepted(self):
        report = self.notes(self.pr(["wocs", "Level 2"]))
        self.assertIn("Missing level label", report)
        self.assertIn("Noncanonical level labels", report)

    def test_linked_issue_level_mismatch(self):
        issue = {
            "labels": [
                {"name": "wocs"},
                {"name": "level 3"},
            ]
        }
        pr = self.pr(
            ["wocs", "level 2"],
            body="WOCS contribution. Closes #12",
        )
        report = self.notes(pr, {12: issue})
        self.assertIn(
            "PR `level 2` differs from linked issue #12 `level 3`",
            report,
        )

    def test_non_wocs_pr_is_not_applicable(self):
        report = self.notes(self.pr([], body="Update README"))
        self.assertIn("Not identified as a WOCS candidate", report)

    def test_maintainer_pr_is_not_applicable(self):
        pr = self.pr(
            ["wocs", "level 2"],
            author_association="OWNER",
        )
        self.assertIn("maintainer-authored", self.notes(pr))

    def test_dependency_bot_is_not_applicable(self):
        pr = self.pr(
            ["wocs"],
            user={"login": "dependabot[bot]", "type": "Bot"},
        )
        self.assertIn("automated/bot PR", self.notes(pr))

    def test_unavailable_issue_lookup_is_advisory(self):
        pr = self.pr(
            ["wocs", "level 2"],
            body="WOCS contribution. Refs #999",
        )

        def offline(_number):
            raise TimeoutError("GitHub API unavailable")

        report = "\n".join(
            scoring_notes(pr, self.REPO, offline)
        )
        self.assertIn("lookup unavailable", report)
        self.assertIn("Advisory", report)

    def test_unchanged_template_does_not_imply_wocs(self):

        template_path = (
            Path(__file__).resolve().parents[1]
            / ".github"
            / "PULL_REQUEST_TEMPLATE.md"
        )
        template = template_path.read_text(encoding="utf-8")

        report = self.notes(self.pr([], body=template))

        self.assertIn(
            "Not identified as a WOCS candidate",
            report,
        )

    def test_level_label_identifies_missing_wocs(self):
        report = self.notes(
            self.pr(["level 2"], body="Improve catalog validation")
        )
        self.assertIn(
            "Missing exact lowercase `wocs`",
            report,
        )