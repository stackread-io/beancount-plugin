# Third-party licences

This file lists the work of other projects that the plugin uses or adapts. The plugin itself has
the MIT licence in [`LICENSE`](LICENSE). Each row gives the licence and the file or link that
holds the licence notice. This file states facts only. It is not legal advice.

`tests/test_docs.py` checks this file ([rules of the check](dev/README.md#tests)).

## Runtime packages

The repository does not contain these packages. On the first start, uv installs them from PyPI
into `plugin/.venv`. The table lists each entry of `dependencies` in
[`plugin/pyproject.toml`](plugin/pyproject.toml). uv also installs the dependencies of these
packages. Each installed package keeps its licence in its metadata in `plugin/.venv`.

The licence and the project link come from the installed metadata. The licence column is the
field `License-Expression`, else the field `License` if it has one line of at most 80 characters,
else the licence classifier. The project link is the source repository, else `Home-page`.

| Package | Licence | Project |
| --- | --- | --- |
| `mcp` | MIT | <https://github.com/modelcontextprotocol/python-sdk> |
| `beancount` | GPL-2.0-only | <https://github.com/beancount/beancount> |
| `beanquery` | GNU General Public License v2 (GPLv2) | <https://github.com/beancount/beanquery> |
| `openpyxl` | MIT | <https://foss.heptapod.net/openpyxl/openpyxl> |
| `beangulp` | GNU General Public License v2 (GPLv2) | <https://github.com/beancount/beangulp> |
| `xlrd` | BSD | <http://www.python-excel.org/> |

## Fonts

The report embeds these fonts. The fonts and their licence files are in
`plugin/mcp/beancount_mcp/fonts/`.

| Font | Licence | Licence file |
| --- | --- | --- |
| IBM Plex Mono | SIL Open Font License 1.1 | [`OFL-ibmplexmono.txt`](plugin/mcp/beancount_mcp/fonts/OFL-ibmplexmono.txt) |
| Inter | SIL Open Font License 1.1 | [`OFL-inter.txt`](plugin/mcp/beancount_mcp/fonts/OFL-inter.txt) |
| Work Sans | SIL Open Font License 1.1 | [`OFL-worksans.txt`](plugin/mcp/beancount_mcp/fonts/OFL-worksans.txt) |

## Adapted texts

These skill files adapt text from the repository
[`github.com/mattpocock/skills`](https://github.com/mattpocock/skills) by Matt Pocock (MIT
licence). The linked section is the home of the source and the licence notice.

| Files | Source | Licence notice |
| --- | --- | --- |
| `.claude/skills/write-docs/`: `end-user.md`, `developer.md`, `review.md`, `templates/` | `.agents/writing-docs.md`, `skills/productivity/writing-for-agents/`, `skills/in-progress/perfect-docs/` | [`write-docs/SKILL.md`, "Sources and licence"](.claude/skills/write-docs/SKILL.md#sources-and-licence) |
| `.claude/skills/develop/grilling.md` | `skills/productivity/grilling/SKILL.md` | [`develop/grilling.md`, "Licence of the original"](.claude/skills/develop/grilling.md#licence-of-the-original) |
| `.claude/skills/feature-design/prototype.md` | the skill `prototype` | [`feature-design/prototype.md`](.claude/skills/feature-design/prototype.md), first paragraph: names the source and the licence. The file has no copy of the licence notice. |

## Sources of the design and language rules

The design standard and the language standard take rules from other products and guides, for
example Elastic UI. The repository contains no code from these sources. The sources,
with their versions and dates, are in [`dev/design/references.md`](dev/design/references.md).
