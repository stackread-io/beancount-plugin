# Changelog fragments

Each spec writes its changelog entries into `changelog.d/<spec-n>.md`, not into `docs/changelog.md`.
A change without a spec uses the number of its issue or its PR. A spec without a change that the end
user can see writes no fragment. The release moves the fragments into `docs/changelog.md`.

Use only the groups `### Added`, `### Changed`, `### Removed`, `### Fixed`, in this order, each at
most once. Each entry is a bullet line. A long entry continues on lines with two leading spaces.
Do not write `## Unreleased` or a version heading. `tests/test_changelog_fragments.py` checks the
format. The template is [`changelog-entry.md`](../.claude/skills/write-docs/templates/changelog-entry.md). An example:

```
### Fixed
- The page "Jahresbericht" shows the month "Jänner" again.
```
