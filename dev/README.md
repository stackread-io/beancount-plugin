# Developer docs

This is the entry for developers of the Beancount plugin and for the agents that work for them.
The docs for end users are in [`docs/`](../docs/README.md).

## Development workflow

Each change goes through the workflow `develop`
([`.claude/skills/develop/SKILL.md`](../.claude/skills/develop/SKILL.md)). It follows the AFK
pattern ("away from keyboard"): the developer works with the agent before and after a run, and the
agent builds each ticket alone in between.

![Workflow develop: phases with the developer before and after, an AFK run in between](workflow.png)

The source of the diagram is [`workflow.html`](workflow.html).

### Skills and standards

| Item | Use it for |
| --- | --- |
| Skill [`develop`](../.claude/skills/develop/SKILL.md) | Each change, from the request to the draft PR. |
| Skill [`feature-design`](../.claude/skills/feature-design/SKILL.md) | The design phase of `develop` for a visible change (UI class K1 to K3). |
| Skill [`write-docs`](../.claude/skills/write-docs/SKILL.md) | Each change of documentation, for end users and for developers. |
| [`design-standard.md`](design-standard.md) | Design rules. |
| [`language-standard.md`](language-standard.md) | Rules for all text, with the language for each audience. |
| [`CLAUDE.md`](../CLAUDE.md) | Working rules for agents in this repository. |

To call a skill, type its slash command in the chat: `/develop`, `/feature-design` or
`/write-docs`. Write the request after the command. The steps of each phase are in
[`develop`](../.claude/skills/develop/SKILL.md).

| Situation | Call |
| --- | --- |
| Start a new change (phase A) | `/develop <request>`, for example `/develop Demobuch als Testdaten` |
| Start the design phase directly when you know the class (K1 to K3) | `/feature-design <request>` |
| Build a released ticket (phase B) | `/develop setze Ticket <n> um`, for example `/develop setze Ticket 12 um` |
| Work in the review comments (phase C) | `/develop Arbeite die Review-Kommentare von PR #<n> ein` |
| Write, change or review docs | `/write-docs <request>`, for example `/write-docs prüfe docs/learn.md` |

Claude also starts each skill without the slash command when the request matches the
`description` of the skill. Usually, `feature-design` starts from step 2 of `develop`.

## Start the server

Use these commands in the `plugin` directory.

To start the stdio server:

```bash
uv run beancount-mcp
```

To start the server with a test book:

```bash
BEANCOUNT_BOOK=/tmp/testbook uv run beancount-mcp
```

## Tests

Use this command in the root directory of the repository:

```bash
uv run --project plugin --group test pytest tests
```

To run all checks (tests, UI standards checker, build of the report UI, build of the docs site),
use:

```bash
tools/check.sh
```

GitHub Actions runs `tools/check.sh` on Linux and macOS for each push.

`tests/test_docs.py` checks the documentation:

Coverage, both ways:

- Each file in `plugin/commands/` has a page in `docs/reference/commands/`. The page starts with
  `# /beancount:<name>`.
- Each MCP tool in `plugin/mcp/beancount_mcp/server.py` has an entry in
  `docs/reference/mcp-tools.md`.
- Each `BEANCOUNT_*` variable that the code reads or sets has an entry in
  `docs/reference/environment.md`. Write each name as one string literal in the code.
- Each page names a command that exists. Each entry names a tool or a variable of the code.
- Each dependency of `plugin/pyproject.toml` has a row in `THIRD_PARTY_LICENSES.md`, and each row
  names a dependency. The licence of each row agrees with the installed metadata. Each `OFL-*.txt`
  in `plugin/mcp/beancount_mcp/fonts/` has a row.

Links:

- Each relative link and each anchor in `README.md`, `THIRD_PARTY_LICENSES.md`, `docs/**/*.md` and
  `dev/README.md` resolves.
- No relative link in `docs/` leaves `docs/`. The docs site publishes only `docs/`. The rule is in
  [`end-user.md`](../.claude/skills/write-docs/end-user.md#rules-for-end-user-text).
- The check ignores links in code blocks and code spans. These links are examples.

`tests/test_design_docs.py` checks the relative links of the workflow files, without anchors.

The tests use only made-up data and anonymized data. Never put real bank data in the repository.

## Docs site

The end-user docs in `docs/` are a website on GitHub Pages:
<https://b0r1sp.github.io/beancount-plugin/>. MkDocs Material builds the site from `mkdocs.yml`.
The dependency group `docs` in `plugin/pyproject.toml` installs MkDocs Material. Users do not get
this group.

To preview the site, use this command in the root directory of the repository:

```bash
uv run --project plugin --group docs mkdocs serve
```

Then open <http://127.0.0.1:8000/beancount-plugin/>. The preview updates when you save a page.

The strict build fails for a page that is not in `nav` of `mkdocs.yml`
([rules for end-user text](../.claude/skills/write-docs/end-user.md#rules-for-end-user-text)).

The anchors of the site are the anchors of GitHub. A link with an anchor works on GitHub and on
the site:

- `mkdocs.yml` sets the slug function `pymdownx.slugs.slugify` (lower case).
- `tools/mkdocs_hooks.py` gives a repeated heading the GitHub anchor (`added-1`, not `added_1`).

Checks:

- `tools/check.sh`, step "Docs site", runs `mkdocs build --strict` into `site/` and
  `tests/test_docs_site.py`. A broken link, a broken anchor or a page outside `nav` fails the step.
  Git ignores `site/`.
- The workflow `.github/workflows/pages.yml` builds the site for each pull request and each push.

Deployment: on each push to `main`, `.github/workflows/pages.yml` deploys the site to GitHub
Pages. The Pages source of the repository must be "GitHub Actions" (Settings, Pages).

## Test data from real exports

`tools/anonymize_bank_austria.py` makes test data from real Bank Austria exports. Run it on your
own computer. It writes to `tmp/anonymized/`. Git ignores this directory.

```bash
uv run --project plugin --group test python tools/anonymize_bank_austria.py ~/path/to/*.xls
```

The tool replaces people, IBANs, account numbers and long numbers. It multiplies all amounts by
one factor and moves all dates by one offset. Read `review.txt` before you use the result. It
shows the names that the tool kept and the free texts of transfers. To replace more names, use
`--names tmp/names.json`. Do not commit `review.txt` or `preview.csv`: they contain real names.

## Acceptance test

`tools/acceptance_bank_austria.py` imports real exports into a separate test book and compares
the result with your expected numbers. It does not change your book. Put the expected numbers in
a local file. `tools/acceptance_bank_austria.example.json` shows the format.

```bash
uv run --project plugin --group test python tools/acceptance_bank_austria.py \
  --expected tmp/acceptance.json --book-dir ~/beancount-acceptance-book ~/path/to/*.xls
```

Use a `--book-dir` that is not in a synchronized folder (Dropbox, iCloud, OneDrive). The test book
contains a copy of each export.

## Structure of the repository

```
.claude-plugin/marketplace.json   marketplace entry
THIRD_PARTY_LICENSES.md           licences of the runtime packages, fonts and adapted texts
plugin/.claude-plugin/plugin.json plugin manifest
plugin/.mcp.json                  starts the server with `uv run`
plugin/pyproject.toml             Python package (beancount-mcp)
plugin/mcp/beancount_mcp/         the MCP server
plugin/mcp/beancount_importers/   bank importers (Bank Austria), also as beangulp importers
plugin/commands/                  slash commands
plugin/skills/                    the beancount-accounting skill
tests/                            tests and anonymized test data (tests/fixtures/)
tools/                            anonymizer, acceptance test for real exports, UI standard checks,
                                  check.sh (all checks of the CI), mkdocs_hooks.py (docs site)
mkdocs.yml                        configuration of the docs site (docs/ on GitHub Pages)
.github/workflows/                CI: tests.yml (tools/check.sh), pages.yml (docs site)
dev/                              documentation for developers
dev/README.md                     entry for developers (this file)
dev/design-standard.md            design standard (core rules), modules in dev/design-standard/
dev/language-standard.md          language standard for all text, modules in dev/language-standard/
dev/design/                       pattern catalog and research references of the design workflow
dev/adr/                          architecture decision records
dev/architecture.html             source of the architecture diagram (dev/architecture-v4.png)
dev/workflow.html                 source of the workflow diagram (dev/workflow.png)
.claude/skills/develop/           development workflow for each change (AFK pattern)
.claude/skills/feature-design/    design phase of develop for visible changes
.claude/skills/write-docs/        documentation workflow for end users and developers
```
