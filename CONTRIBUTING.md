# Contributing

This file tells an outside developer how to propose a change and what happens then. The docs for
end users are on the [docs site](https://b0r1sp.github.io/beancount-plugin/).

## Propose a change

1. Open an issue first. Use the form [Bug report](https://github.com/b0r1sp/beancount-plugin/issues/new?template=bug.yml)
   or [Feature request](https://github.com/b0r1sp/beancount-plugin/issues/new?template=feature.yml).
2. Wait for the triage. The maintainer reads the issue and decides if the change comes into the
   plugin.
3. Open a pull request only for an issue that the maintainer accepted. Name the issue in the pull
   request.

Do not open a pull request without an issue. The maintainer closes it.

A security weakness does not go into an issue. Read [`SECURITY.md`](SECURITY.md).

## What happens after the triage

The maintainer starts the workflow `develop` for the issue.

- The steps of the workflow: [Development workflow](dev/README.md#development-workflow).
- The sections of a pull request: [`.claude/skills/develop/templates/pr.md`](.claude/skills/develop/templates/pr.md).

## Rules for each change

- Never commit real bank data: no names, IBANs, amounts or files from a real book. Use the demo
  data and the anonymized fixtures in `tests/fixtures/`.
- Run `tools/check.sh` before you open a pull request. The CI runs the same command
  ([Tests](dev/README.md#tests)).
- Follow the [design standard](dev/design-standard.md) and the
  [language standard](dev/language-standard.md).

## Conduct

Each person in issues and pull requests follows the [code of conduct](CODE_OF_CONDUCT.md).
