"""Regression tests for shallow PR base commit resolution."""

import subprocess
import tempfile
import unittest
from pathlib import Path

from scripts.ensure_base_commit import base_available, ensure_base


def git(cwd, *args, check=True):
    return subprocess.run(
        ["git", *args],
        cwd=cwd,
        text=True,
        capture_output=True,
        check=check,
    )


class BaseCommitTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)

        root = Path(self.temp.name)
        self.source = root / "source"
        self.clone = root / "shallow"

        self.source.mkdir()
        git(self.source, "init")
        git(self.source, "config", "user.name", "Test User")
        git(self.source, "config", "user.email", "test@example.com")

        git(self.source, "checkout", "-b", "main")

        (self.source / "catalog.txt").write_text("original\n")
        git(self.source, "add", ".")
        git(self.source, "commit", "-m", "initial")
        initial = git(self.source, "rev-parse", "HEAD").stdout.strip()

        # Advance main independently of the contributor's feature branch.
        (self.source / "catalog.txt").write_text("base update\n")
        git(self.source, "commit", "-am", "update base")
        self.base_sha = git(
            self.source, "rev-parse", "HEAD"
        ).stdout.strip()

        git(self.source, "switch", "-c", "feature", initial)
        (self.source / "feature.txt").write_text("feature update\n")
        git(self.source, "add", ".")
        git(self.source, "commit", "-m", "feature")

        # file:// ensures --depth really creates a shallow clone.
        git(
            root,
            "clone",
            "--depth=1",
            "--branch=feature",
            self.source.as_uri(),
            str(self.clone),
        )

        self.remote = self.source.as_uri()
        self.previous_cwd = Path.cwd()

        import os
        os.chdir(self.clone)
        self.addCleanup(os.chdir, self.previous_cwd)

    def test_missing_base_is_recovered(self):
        self.assertFalse(base_available(self.base_sha))

        ensure_base(self.base_sha, self.remote, "main")

        self.assertTrue(base_available(self.base_sha))

    def test_diverged_branch_comparison(self):
        ensure_base(self.base_sha, self.remote, "main")

        changed = git(
            self.clone,
            "diff",
            "--name-only",
            self.base_sha,
            "HEAD",
        ).stdout.splitlines()

        self.assertEqual(
            set(changed),
            {"catalog.txt", "feature.txt"},
        )

    def test_unavailable_base_fails_clearly(self):
        missing_sha = "a" * 40

        with self.assertRaisesRegex(
            RuntimeError,
            "Unable to resolve trusted PR base commit",
        ):
            ensure_base(missing_sha, self.remote, "main")

    def test_existing_commit_needs_no_fetch(self):
        head = git(self.clone, "rev-parse", "HEAD").stdout.strip()

        self.assertTrue(base_available(head))

        # An invalid remote proves an already-present commit
        # does not require network access.
        ensure_base(head, "file:///nonexistent/repository", "main")

        self.assertTrue(base_available(head))


if __name__ == "__main__":
    unittest.main()
