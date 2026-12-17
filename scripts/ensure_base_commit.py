"""Ensure the exact trusted PR base commit is available for validation."""

import os
import re
import subprocess
import sys


def run_git(*args):
    return subprocess.run(
        ["git", *args],
        text=True,
        capture_output=True,
        check=False,
    )


def base_available(sha):
    """Require both the base commit and its tree to be readable."""
    return all(
        run_git("cat-file", "-e", f"{sha}^{{{kind}}}").returncode == 0
        for kind in ("commit", "tree")
    )


def ensure_base(sha, remote, base_ref):
    """Fetch the exact base SHA, or recover it from bounded branch history."""
    if not re.fullmatch(r"[0-9a-fA-F]{40}", sha):
        raise ValueError("Invalid PR base commit SHA")

    if base_available(sha):
        return

    # First try the exact commit, not an inferred merge base.
    attempts = [
        ["fetch", "--no-tags", "--depth=1", remote, sha],
    ]

    # Some servers disallow fetching an arbitrary SHA directly.
    # Fetch progressively deeper history from the trusted base branch.
    if base_ref:
        for depth in (64, 256, 1024):
            attempts.append([
                "fetch",
                "--no-tags",
                f"--depth={depth}",
                remote,
                f"refs/heads/{base_ref}",
            ])

    failures = []

    for args in attempts:
        result = run_git(*args)

        if base_available(sha):
            return

        if result.returncode != 0:
            failures.append(result.stderr.strip())

    details = next((message for message in reversed(failures) if message), "")
    raise RuntimeError(
        f"Unable to resolve trusted PR base commit {sha}. "
        "Catalog integrity validation cannot continue."
        + (f" Git fetch reported: {details}" if details else "")
    )


def main():
    sha = os.environ.get("BASE_SHA", "")
    repo = os.environ.get("BASE_REPOSITORY", "")
    base_ref = os.environ.get("BASE_REF", "")

    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo):
        raise ValueError("Invalid trusted base repository")

    if not base_ref or run_git(
        "check-ref-format", f"refs/heads/{base_ref}"
    ).returncode != 0:
        raise ValueError("Invalid trusted base branch")

    remote = f"https://github.com/{repo}.git"
    ensure_base(sha, remote, base_ref)
    print(f"Verified PR base commit and tree: {sha}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError) as error:
        print(f"::error::{error}", file=sys.stderr)
        raise SystemExit(1) from None
