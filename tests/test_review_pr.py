import unittest
from urllib.error import HTTPError
from pathlib import Path

from scripts.review_pr import issue_notes, overlap_notes, references, review, scoring_notes, scoring_summary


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

    def scoring_pr(self, labels, association="CONTRIBUTOR", user=None):
        return {"number": 9, "title": "Change #5", "body": "",
                "user": user or {"login": "Pat", "type": "User"},
                "author_association": association,
                "labels": [{"name": name} for name in labels]}

    def scoring_fetch(self, labels_by_issue):
        def fetch(n):
            return {"state": "open", "assignees": [],
                    "labels": [{"name": name} for name in labels_by_issue.get(n, [])]}
        return fetch

    def test_scoring_missing_level(self):
        pr = self.scoring_pr(["wocs"])
        notes = scoring_notes(pr, "owner/repo", self.scoring_fetch({5: ["wocs", "level 1"]}))
        self.assertTrue(any("missing a level label" in note for note in notes))

    def test_scoring_valid_labels(self):
        pr = self.scoring_pr(["wocs", "level 2"])
        notes = scoring_notes(pr, "owner/repo", self.scoring_fetch({5: ["wocs", "level 2"]}))
        self.assertEqual(len(notes), 1)
        self.assertIn("look ready", notes[0])

    def test_scoring_conflicting_levels(self):
        pr = self.scoring_pr(["wocs", "level 1", "level 2"])
        notes = scoring_notes(pr, "owner/repo", self.scoring_fetch({5: ["wocs", "level 1"]}))
        self.assertTrue(any("conflicting" in note for note in notes))

    def test_scoring_uppercase_level(self):
        pr = self.scoring_pr(["wocs", "Level 2"])
        notes = scoring_notes(pr, "owner/repo", self.scoring_fetch({5: ["wocs", "level 2"]}))
        self.assertTrue(any("not lowercase" in note for note in notes))

    def test_scoring_mismatch_with_issue_is_advisory(self):
        pr = self.scoring_pr(["wocs", "level 1"])
        notes = scoring_notes(pr, "owner/repo", self.scoring_fetch({5: ["wocs", "level 2"]}))
        self.assertTrue(any("differs from linked issue #5" in note for note in notes))

    def test_scoring_non_applicable(self):
        fetch = self.scoring_fetch({5: ["wocs", "level 1"]})
        bot = self.scoring_pr([], user={"login": "dependabot[bot]", "type": "Bot"})
        self.assertIn("bot author", scoring_notes(bot, "owner/repo", fetch)[0])
        maintainer = self.scoring_pr(["wocs", "level 1"], association="MEMBER")
        self.assertIn("Maintainer PR", scoring_notes(maintainer, "owner/repo", fetch)[0])
        plain = self.scoring_pr([])
        notes = scoring_notes(plain, "owner/repo", self.scoring_fetch({5: []}))
        self.assertIn("Not a WOCS candidate", notes[0])

    def test_scoring_candidate_via_issue_label(self):
        pr = self.scoring_pr([])
        notes = scoring_notes(pr, "owner/repo", self.scoring_fetch({5: ["wocs", "level 3"]}))
        self.assertTrue(any("missing a level label" in note for note in notes))

    def test_scoring_level_only_pr_not_ready_via_issue(self):
        pr = self.scoring_pr(["level 2"])
        notes = scoring_notes(pr, "owner/repo", self.scoring_fetch({5: ["wocs", "level 2"]}))
        self.assertFalse(any("look ready" in note for note in notes))
        self.assertTrue(any("PR itself" in note for note in notes))

    def test_scoring_uppercase_wocs_not_ready(self):
        pr = self.scoring_pr(["WOCS", "level 2"])
        notes = scoring_notes(pr, "owner/repo", self.scoring_fetch({5: ["wocs", "level 2"]}))
        self.assertFalse(any("look ready" in note for note in notes))
        self.assertTrue(any("not lowercase" in note for note in notes))

    def test_scoring_unavailable_issue_not_verified_non_candidate(self):
        def offline(n):
            raise TimeoutError

        notes = scoring_notes(self.scoring_pr([]), "owner/repo", offline)
        self.assertTrue(any("status unclear" in note for note in notes))
        self.assertFalse(any(note.startswith("Not a WOCS candidate") for note in notes))

    def test_scoring_unavailable_issue_blocks_ready(self):
        def offline(n):
            raise TimeoutError

        notes = scoring_notes(self.scoring_pr(["wocs", "level 2"]), "owner/repo", offline)
        self.assertFalse(any("look ready" in note for note in notes))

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

    def test_unchanged_template_does_not_imply_wocs(self):
        template_path = (
            Path(__file__).resolve().parents[1]
            / ".github"
            / "PULL_REQUEST_TEMPLATE.md"
        )
        template = template_path.read_text(encoding="utf-8")

        report = self.notes(self.pr([], body=template))

        self.assertIn("Not a WOCS candidate", report)

    def test_level_label_identifies_missing_wocs(self):
        report = self.notes(
            self.pr(["level 2"], body="Improve catalog validation")
        )

        self.assertIn(
            "missing the exact lowercase 'wocs'",
            report,
        )

    def test_scoring_summary_warns_when_issue_lookup_is_bounded(self):
        pr = self.pr(
            ["wocs", "level 2"],
            body="Refs #1 #2 #3 #4 #5 #6",
        )

        checked = []

        def fetch_issue(number):
            checked.append(number)
            return {
                "labels": [
                    {"name": "wocs"},
                    {"name": "level 2"},
                ]
            }

        report = "\n".join(
            scoring_summary(pr, self.REPO, fetch_issue)
        )

        # Preserve the existing five-issue lookup limit.
        self.assertEqual(checked, [1, 2, 3, 4, 5])

        # Explicitly disclose incomplete scoring comparison.
        self.assertIn(
            "Only the first five linked issues were checked",
            report,
        )
        self.assertIn(
            "candidate detection and level comparisons "
            "may be incomplete",
            report,
        )