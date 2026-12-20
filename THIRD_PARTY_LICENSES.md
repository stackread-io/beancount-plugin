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
| `pydantic` | MIT | <https://github.com/pydantic/pydantic> |
| `uvicorn` | BSD-3-Clause | <https://github.com/Kludex/uvicorn> |
| `starlette` | BSD-3-Clause | <https://github.com/Kludex/starlette> |
| `beancount` | GPL-2.0-only | <https://github.com/beancount/beancount> |
| `beanquery` | GNU General Public License v2 (GPLv2) | <https://github.com/beancount/beanquery> |
| `openpyxl` | MIT | <https://foss.heptapod.net/openpyxl/openpyxl> |
| `beangulp` | GNU General Public License v2 (GPLv2) | <https://github.com/beancount/beangulp> |
| `xlrd` | BSD | <http://www.python-excel.org/> |
| `dulwich` | Apache-2.0 OR GPL-2.0-or-later | <https://github.com/dulwich/dulwich> |

## Packages of plugin/ui

`npm ci` installs these packages from the npm registry into `plugin/ui/node_modules`. The table
lists each entry of `dependencies` in [`plugin/ui/package.json`](plugin/ui/package.json). Each
installed package keeps its licence notice in its folder in `plugin/ui/node_modules`. The notice
of the `@elastic` packages is `LICENSE.txt`: Elastic License 2.0 or Server Side Public License v1,
and Apache License 2.0 for the files whose header states it.

The shipped page is the build of `plugin/ui` in `plugin/mcp/beancount_mcp/webui/`. The files in
its directory `assets/` contain the code of these packages and of the packages that they need. The
file [`LICENSES.txt`](plugin/mcp/beancount_mcp/webui/LICENSES.txt) of the shipped page lists each
package in the bundle with its version, its licence and the text of its licence notice. The build
writes it ([The shipped page](plugin/ui/README.md#the-shipped-page)).

| Package | Licence | Project |
| --- | --- | --- |
| `react`, `react-dom` | MIT | <https://github.com/facebook/react> |
| `@elastic/eui`, `@elastic/eui-theme-borealis` | Elastic License 2.0 or SSPL v1 | <https://github.com/elastic/eui> |
| `@elastic/charts` | Elastic License 2.0 or SSPL v1 | <https://github.com/elastic/elastic-charts> |
| `@elastic/datemath` | Apache-2.0 | <https://www.npmjs.com/package/@elastic/datemath> |
| `@emotion/react`, `@emotion/css` | MIT | <https://github.com/emotion-js/emotion> |
| `moment` | MIT | <https://github.com/moment/moment> |
| `moment-timezone` | MIT | <https://github.com/moment/moment-timezone> |

## Adapted texts

These skill files are part of the copy of the package
[`stackread/agent-dev-workflow`](https://github.com/stackread/agent-dev-workflow) (MIT licence,
`.claude/workflow/VERSION`). They adapt text from the repository
[`github.com/mattpocock/skills`](https://github.com/mattpocock/skills) by Matt Pocock (MIT
licence). The linked section is the home of the source and the licence notice.

| Files | Source | Licence notice |
| --- | --- | --- |
| `.claude/skills/write-docs/`: `end-user.md`, `developer.md`, `review.md`, `templates/` | `.agents/writing-docs.md`, `skills/productivity/writing-for-agents/`, `skills/in-progress/perfect-docs/` | [`write-docs/SKILL.md`, "Sources and licence"](.claude/skills/write-docs/SKILL.md#sources-and-licence) |
| `.claude/skills/grilling/SKILL.md` | `skills/productivity/grilling/SKILL.md` | [`grilling/SKILL.md`, "Licence of the original"](.claude/skills/grilling/SKILL.md#licence-of-the-original) |
| `.claude/skills/feature-design/prototype.md` | the skill `prototype` | [`feature-design/prototype.md`](.claude/skills/feature-design/prototype.md), first paragraph: names the source and the licence. The file has no copy of the licence notice. |

## Sources of the design and language rules

The design standard and the language standard take rules from other products and guides, for
example Elastic UI. The repository contains no code from these sources. The sources,
with their versions and dates, are in [`dev/design/references.md`](dev/design/references.md).
