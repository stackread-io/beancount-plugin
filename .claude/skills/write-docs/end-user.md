# Documentation for end users

Branch file of [`write-docs`](SKILL.md) for each text that the end user reads: `README.md`,
`plugin/README.md`, `docs/`, the issue forms in `.github/ISSUE_TEMPLATE/` and the `description`
of a command. The end user installs the plugin
and keeps a book with it. The end user does not read the code.

The sources of this file are in [`SKILL.md`](SKILL.md#sources-and-licence).

## Structure of `docs/`

The end-user docs have five parts. Each part owns one kind of fact.

| Part | Path | Owns | Links to |
| --- | --- | --- | --- |
| Quick start | `docs/quick-start/claude-desktop.md` | The shortest path from install to a first result, for the mode. | Learn for each concept, Reference for each command |
| Learn | `docs/learn.md` | What each concept is, why it exists, the order to learn it. | Reference for each command, MCP tool and variable |
| Guides | `docs/guides/<task>.md` | The steps and the choices of one task. | Learn for each concept, Reference for each item |
| Reference | `docs/reference/` | What each command, MCP tool and environment variable does. | Learn for the concept behind the item |
| Changelog | `docs/changelog.md` | What changed for the end user, for each release. A release writes it from the fragments in `changelog.d/` ([format](../../../changelog.d/README.md)). | The entry or the guide of the change |

`README.md` is a short landing page: an intro of at most 5 sentences, the architecture image,
"For users" and "For developers". "For users" links to the docs site and the quick start.
"For developers" links to the files for developers. The README has no install step and no
section for the licence. Facts live in `docs/`, not in the README.

The end-user docs have one mode: the Claude desktop app (Cowork, the new Claude experience, the
**Code** tab), also from the phone through Dispatch. The mode has one quick start. The quick start
is first in the index of `docs/`, before Learn. Do not write a quick start for Claude Code in a
terminal: its install is for developers and lives in `dev/README.md`, section "Install for
development". Docs for other MCP clients are a later spec.

The index of `docs/` and the `nav` of `mkdocs.yml` have the same order: Quick start, Learn,
Guides, Reference (the commands only), "Advanced: how the plugin works", Changelog. A guide that
needs a terminal goes into a section "Advanced (needs a terminal)" after Reference. Today no guide
needs a terminal, so the section does not exist (spec #395). The Reference pages for the MCP tools
and the environment variables go into "Advanced: how the plugin works".

The quick start, Learn and Reference are complete: the mode has a quick start, each concept has
a home in Learn, and each command, MCP tool and `BEANCOUNT_*` variable has an entry. Guides are
extra. A guide is never necessary for completeness.

## One home for each fact

A fact lives in exactly one home. Each other page that needs the fact links to the home, with at
most one line of summary. Then a change of a behaviour is a change in one place, and the docs
cannot contradict each other.

| Kind of fact | Home |
| --- | --- |
| What a concept is and why it exists | Its heading in Learn |
| What a command, MCP tool or variable does | Its entry in Reference |
| How to do one task | Its guide |
| How to install and get a first result | The quick start |
| What changed in a release | `docs/changelog.md` |
| How to develop the plugin | `dev/README.md` ([`developer.md`](developer.md)) |

## Learn

Learn turns the concepts into one line of reading.

1. Make a list of the concepts in your working notes. For each concept, write the concepts that
   the reader must know first. Do not commit this list.
2. Order the sections so that the home of each concept comes before its first use. A mention of a
   concept before its home is a **forward mention**. If a forward mention stays in each order,
   give only the name and a link.
3. Group concepts that solve the same problem or that the reader uses together.
4. Go broad first: the first sections show several concepts at a low depth. Go deep later.
5. Teach a concept that unlocks most of the others in depth early.

The first section names the problems that the plugin solves. It is the only place in the docs
that sells. Each other page tells what is true.

### Problem-first arc

Each section of Learn follows this arc. The headings are free.

1. **The problem.** Something that the end user wants to do, in the words of the end user. Show
   what goes wrong without the concept.
2. **The concept.** Give it as the solution, with its term. Link to the concepts that it needs.
3. **The concept at work.** A short example that solves the problem. Use the demo data.
4. **What it unlocks.** One line that points to the sections that build on it.

Put depth that a first reader can skip into a collapsible block (`<details>`), closed by default.

## Guides

A guide is one task. Its title is the words that the end user searches for: "Import a Bank Austria
statement", "Use a book in a different directory".

Take the topics of guides from real questions: the [question hunt](#question-hunt). A topic that
you find when you go through the commands belongs in Reference.

Write each guide with [`templates/guide.md`](templates/guide.md). A guide explains no concept. It
links each concept to its home in Learn and each command to its entry in Reference.

The quick start has the shape of a guide. Its result is the first working result in the mode. It
needs no section of Learn.

## Reference

Reference tells what each item does, for a reader who knows the concepts. Write it by hand. Do not
generate it from docstrings.

Each item has exactly one entry: a heading whose anchor is the name of the item.

| Item | Source of truth | Entry |
| --- | --- | --- |
| Command `/beancount:<name>` | `plugin/commands/<name>.md` | A command page with [`templates/command-page.md`](templates/command-page.md) |
| MCP tool | The tools in `plugin/mcp/beancount_mcp/server.py` | [`templates/reference-entry.md`](templates/reference-entry.md) |
| Environment variable `BEANCOUNT_*` | The code that reads the variable | [`templates/reference-entry.md`](templates/reference-entry.md) |

Each entry links to at least one heading in Learn. An entry describes. The reason and the teaching
live in Learn, behind a link.

The coverage check `tests/test_docs.py` fails when an item has no entry, or when an entry names an
item that does not exist.

## Command description

The `description` in the front matter of a file in `plugin/commands/` is UI text of class K1. The
end user sees it in the list of commands. It stays English until the spec for a multilanguage UI
decides (spec #5, Q5). Its rules are in the
[table of audiences](../../../dev/language-standard.md#audiences). Write one sentence: what the
command does, with a verb first. The command page in Reference is the home of the details.

## Command page

Each command has a page with [`templates/command-page.md`](templates/command-page.md). The page
does not copy the body of the command file: the end user selects a command, the end user does not
need its runbook.

The page helps the end user to remember that the command exists and when to use it. Four sections
make the page useful: "What it does", "When to reach for it", "Common questions" and "It's working
if". A page without the last two is not finished.

- **What it does.** One sentence for the job of the command. Then the one fact that makes the
  command different from what the end user expects. Write it as a plain sentence, not as a label
  such as "Important:".
- **When to reach for it.** Who starts the command (the end user types it, or the agent starts it
  when a task fits) and the boundary: "Use this when …". If a different command is similar, add
  "For … use `/beancount:<other>`."
- **Prerequisites.** Only if the command needs something first: a book (`/beancount:onboarding`), an
  export file, a tool. Omit the heading if not.
- **Free-form middle.** One to three short sections in the words of the command: the loop it runs,
  the result it makes, the choice it makes. Name its leading word, the word that the end user
  remembers.
- **Common questions.** Only questions from the [question hunt](#question-hunt). Each question in
  bold, the answer in the lines below. The most frequent question first. Omit the heading if the
  hunt found nothing.
- **It's working if.** What the end user sees when the command works. The end user can check each
  item without the code: a line in the book, a number in the report, a message. Omit the heading
  if the signs are not clear.
- **Where it fits.** The role of the command (a step of a chain, a setup that runs once, a check
  that runs often, a command for any time) and the one or two commands next to it, each with the
  reason.

## Question hunt

Find the questions of real end users before you write "Common questions" or select a guide:

1. Search the issues: `gh api -X GET search/issues -f q='repo:b0r1sp/beancount-plugin <name>'`.
   A question that comes twice is a question that the page must answer.
2. Read `docs/changelog.md` and the fragments in `changelog.d/`. Each item that was renamed,
   moved or changed causes the question "where is it now?".
3. Read the release commits: `git log --oneline --grep='release' -i`, and the tags:
   `git tag --list`.

Write only the questions that the hunt finds. A command with much discussion gets more questions.
A command with little discussion gets one, two or none. Do not invent questions to fill the
section.

## Rules for end-user text

- Write in English, with the [developer text](../../../dev/language-standard.md#developer-text)
  rules 1 to 4 (table of audiences). Write steps as a numbered list.
- Give each command, file, path and variable exactly, in code format.
- In `docs/`, write relative links only to files of `docs/`. Each link and each anchor must resolve.
- For a file outside `docs/`, write its GitHub URL, for example
  `https://github.com/b0r1sp/beancount-plugin#readme`. The docs site publishes only `docs/`.
- When you add a page to `docs/`, add it to `nav` in `mkdocs.yml`.
- Use one word for one thing: the terms of [`SKILL.md`](SKILL.md#terms) and of the plugin.
- Put a choice into a table or a list, not into a paragraph. The reader looks for the one row that
  fits.
- Do not name a person. State the fact.
- Do not show real book data. Use the demo data and the synthetic fixtures.
