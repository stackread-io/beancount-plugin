"""Check the issue forms in .github/ISSUE_TEMPLATE/ (spec #19, Q11; ticket #23).

These tests need PyYAML. The dependency group "docs" brings it with mkdocs. Step 1 of
tools/check.sh skips this file if PyYAML is not installed. The step "Docs site" of tools/check.sh
runs it with the group "docs".

Rules:

- each file is valid YAML;
- each form sets exactly one label, `bug` or `enhancement`, never `spec`, `ticket` or
  `ready-for-agent` (the labels of the workflow develop);
- the first element of each form is the privacy notice: the repository is public;
- config.yml turns off blank issues and links to the private security report.

The adversarial tests at the end run each check on made-up forms.
"""

from __future__ import annotations

from pathlib import Path

import pytest

yaml = pytest.importorskip("yaml", reason="needs PyYAML (dependency group docs): tools/check.sh, step Docs site")

ROOT = Path(__file__).resolve().parent.parent
FORMS = ROOT / ".github" / "ISSUE_TEMPLATE"
FORM_LABELS = {"bug.yml": "bug", "feature.yml": "enhancement"}
SECURITY_REPORT = "https://github.com/b0r1sp/beancount-plugin/security/advisories/new"


def form_gaps(form: dict, label: str) -> list[str]:
    """Findings for one issue form: its labels and its privacy notice first."""
    gaps = []
    if form.get("labels") != [label]:
        gaps.append(f"labels must be exactly [{label!r}], not {form.get('labels')!r}")
    body = form.get("body") or []
    first = body[0] if body else {}
    notice = (first.get("attributes") or {}).get("value", "") if first.get("type") == "markdown" else ""
    if "repository is public" not in notice:
        gaps.append("the first element must be a markdown notice that says 'This repository is public'")
    return gaps


def config_gaps(config: dict) -> list[str]:
    """Findings for config.yml: no blank issues, a link to the private security report."""
    gaps = []
    if config.get("blank_issues_enabled") is not False:
        gaps.append("blank_issues_enabled must be false")
    if SECURITY_REPORT not in {link.get("url") for link in config.get("contact_links") or []}:
        gaps.append(f"contact_links must link to {SECURITY_REPORT}")
    return gaps


def _load(path: Path) -> dict:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def test_the_folder_has_exactly_the_three_files() -> None:
    names = sorted(p.name for p in FORMS.iterdir())
    assert names == ["bug.yml", "config.yml", "feature.yml"], f"Unexpected files in {FORMS}: {names}"


@pytest.mark.parametrize("name", sorted(FORM_LABELS))
def test_each_form_sets_its_label_and_starts_with_the_privacy_notice(name: str) -> None:
    gaps = form_gaps(_load(FORMS / name), FORM_LABELS[name])
    assert not gaps, f".github/ISSUE_TEMPLATE/{name}: {gaps}"


def test_config_turns_off_blank_issues_and_links_the_security_report() -> None:
    gaps = config_gaps(_load(FORMS / "config.yml"))
    assert not gaps, f".github/ISSUE_TEMPLATE/config.yml: {gaps}"


# --- Adversarial cases: each check must fail on a gap and pass without one -----------------------

NOTICE = {"type": "markdown", "attributes": {"value": "**This repository is public.**"}}
FIELD = {"type": "textarea", "id": "x", "attributes": {"label": "What did you do?"}}


def test_form_passes_with_its_label_and_the_notice_first() -> None:
    assert form_gaps({"labels": ["bug"], "body": [NOTICE, FIELD]}, "bug") == []


@pytest.mark.parametrize("labels", [["bug", "ticket"], ["ready-for-agent"], ["spec"], [], None])
def test_form_fails_for_a_workflow_label_or_no_label(labels: list[str] | None) -> None:
    assert form_gaps({"labels": labels, "body": [NOTICE]}, "bug")


def test_form_fails_when_the_notice_is_not_first() -> None:
    assert form_gaps({"labels": ["bug"], "body": [FIELD, NOTICE]}, "bug")


def test_config_fails_for_blank_issues_or_no_security_link() -> None:
    link = {"name": "Security", "url": SECURITY_REPORT, "about": "x"}
    assert config_gaps({"blank_issues_enabled": False, "contact_links": [link]}) == []
    assert config_gaps({"blank_issues_enabled": True, "contact_links": [link]})
    assert config_gaps({"blank_issues_enabled": False, "contact_links": []})
