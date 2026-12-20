# Security policy

This file tells you how to report a security weakness of the plugin without making it public.

## Report a weakness

1. Open a [private security report](https://github.com/b0r1sp/beancount-plugin/security/advisories/new)
   on GitHub.
2. Write what you did, what happened and which version of the plugin you used.
3. Write no names, IBANs, amounts or files from a real book. Use made-up values.

Do not report a weakness in a public issue, in a pull request or in a discussion. Only the
maintainer of the repository and you can read the private report.

## Supported versions

Only the newest release of the plugin gets security fixes.

## Scope

These parts of the plugin are in scope:

| Part | Why it matters |
| --- | --- |
| The MCP server | It reads files by their path, writes the book and runs `git` in the directory of the book. |
| The importers | They read bank exports and receipts from outside the book. |
| The page "Haushaltsbuch" and its HTTP endpoint | The MCP server serves the page and its read tools to the browser on `127.0.0.1`. An address with a token for one use, a session cookie and the checks of `Host` and `Origin` protect it. `Content-Security-Policy` and `X-Frame-Options` stop a different site from showing the page in a frame. `X-Content-Type-Options` stops the browser from guessing the type of a file ([ADR 0011](dev/adr/0011-browser-ui-on-the-mcp-server.md), [`dev/README.md`](dev/README.md)). |

Claude, the Claude desktop app and the packages in
[`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md) are not in scope. Report a weakness there to
their projects.
