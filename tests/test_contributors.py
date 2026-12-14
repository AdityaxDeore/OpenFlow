import unittest
from pathlib import Path

from scripts.contributors import START, END, collect, update


def user(name):
    return {"login": name, "type": "User"}


class CreditsTest(unittest.TestCase):
    def test_merged_and_direct_contributors(self):
        def query(endpoint):
            if "/contributors?" in endpoint:
                return [user("Direct"), user("owner"), {"type": "Bot", "login": "robot"}]
            self.assertIn("base=main", endpoint)
            return [{"merged_at": "today", "user": user("Accepted")},
                    {"merged_at": None, "user": user("Closed")},
                    {"merged_at": "today", "user": None}]

        result = update(START + END, collect("owner/repo", "main", query), "owner")
        self.assertEqual(result.count("<a "), 2)
        self.assertLess(result.index("@Accepted"), result.index("@Direct"))

    def test_only_updates_credits_and_is_idempotent(self):
        text = 'Header\n' + START + '<a href="https://github.com/Old">@Old</a>' + END + '\nFooter'
        users = [user("new"), user("New"), user("bad<link"), user("ghost")]
        result = update(text, users, "owner")
        self.assertEqual(result.count("<a "), 2)
        self.assertIn("@Old", result)
        self.assertIn("@New", result)
        self.assertTrue(result.startswith("Header\n" + START))
        self.assertTrue(result.endswith(END + "\nFooter"))
        self.assertEqual(result, update(result, users, "owner"))

    def test_invalid_markers_fail_closed(self):
        for text in ("", END + START, START + START + END, START):
            with self.assertRaises(ValueError):
                update(text, [user("New")], "owner")

    def test_readme_round_trip(self):
        text = (Path(__file__).resolve().parents[1] / "README.md").read_text(encoding="utf-8")
        self.assertEqual(text, update(text, [], "owner"))
