"""Check the CI workflows in .github/workflows/ (spec #425, ticket #427).

These tests need PyYAML. The dependency group "docs" brings it with mkdocs. Step 1 (Tests) of
tools/check.sh leaves this file out with --ignore. Step 2 (Docs site) of tools/check.sh runs it
with the group "docs".

Rule: in a job without a `git push` step, each actions/checkout step sets
`persist-credentials: false`. So the checkout does not keep the GitHub token in .git/config.
Only a job with a `git push` step may keep the token (the tag step of release.yml). Its checkout
step must set `persist-credentials: true`.

The adversarial tests at the end run the check on made-up workflows.
"""

from __future__ import annotations

from pathlib import Path

import pytest

yaml = pytest.importorskip("yaml", reason="needs PyYAML (dependency group docs): tools/check.sh, step Docs site")

ROOT = Path(__file__).resolve().parent.parent
WORKFLOWS = ROOT / ".github" / "workflows"


def checkout_gaps(workflow: dict) -> list[str]:
    """Findings for one workflow: each checkout step that keeps the token without a git push."""
    gaps = []
    for job_name, job in (workflow.get("jobs") or {}).items():
        steps = job.get("steps") or []
        pushes = any("git push" in str(step.get("run", "")) for step in steps)
        for index, step in enumerate(steps):
            if not str(step.get("uses", "")).startswith("actions/checkout@"):
                continue
            value = (step.get("with") or {}).get("persist-credentials")
            if value is False:
                continue
            if pushes and value is True:
                continue
            want = "'persist-credentials: true' (the job runs git push)" if pushes else "'persist-credentials: false'"
            gaps.append(f"job {job_name!r}, step {index + 1}: set {want}")
    return gaps


def _workflow_files() -> list[Path]:
    return sorted([*WORKFLOWS.glob("*.yml"), *WORKFLOWS.glob("*.yaml")])


def test_the_folder_has_workflows() -> None:
    assert _workflow_files(), f"No workflow files in {WORKFLOWS}"


@pytest.mark.parametrize("path", _workflow_files(), ids=lambda p: p.name)
def test_each_checkout_step_does_not_keep_the_token(path: Path) -> None:
    gaps = checkout_gaps(yaml.safe_load(path.read_text(encoding="utf-8")))
    assert not gaps, f".github/workflows/{path.name}: {gaps}"


# --- Adversarial cases: the check must fail on a gap and pass without one -------------------------


def _workflow(*steps: dict) -> dict:
    return {"jobs": {"test": {"steps": list(steps)}}}


def test_check_passes_with_persist_credentials_false() -> None:
    step = {"uses": "actions/checkout@v4", "with": {"persist-credentials": False}}
    assert checkout_gaps(_workflow(step, {"run": "pytest"})) == []


@pytest.mark.parametrize(
    "step",
    [
        {"uses": "actions/checkout@v4"},
        {"uses": "actions/checkout@v4", "with": {"fetch-depth": 0}},
        {"uses": "actions/checkout@v4", "with": {"persist-credentials": True}},
        {"uses": "actions/checkout@v4", "with": {"persist-credentials": "false"}},
    ],
)
def test_check_fails_when_the_checkout_keeps_the_token(step: dict) -> None:
    assert checkout_gaps(_workflow({"run": "echo"}, step))


def test_check_lets_a_job_with_git_push_keep_the_token_only_explicitly() -> None:
    push = {"run": 'git tag -a v1.0.0 -m x\ngit push origin "refs/tags/v1.0.0"'}
    keep = {"uses": "actions/checkout@v4", "with": {"persist-credentials": True}}
    assert checkout_gaps(_workflow(keep, push)) == []
    assert checkout_gaps(_workflow({"uses": "actions/checkout@v4"}, push))


def test_check_does_not_let_a_job_without_git_push_keep_the_token() -> None:
    keep = {"uses": "actions/checkout@v4", "with": {"persist-credentials": True}}
    assert checkout_gaps(_workflow(keep, {"run": "git ls-remote origin"}))


def test_check_ignores_other_actions() -> None:
    assert checkout_gaps(_workflow({"uses": "actions/setup-node@v4"})) == []
