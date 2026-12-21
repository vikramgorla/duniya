# Plan

- `package.json`: baileys 7.2.4 (pinned), Anthropic SDK, development tools, minimatch advisory.
- `src/channels/whatsapp/status-log.js` (new): when a connection state is worth a line; `session.js` calls it.
- `.github/workflows/dependabot-merge.yml` + `scripts/dependabot-merge.mjs` replace `dependabot-auto-merge.yml`; `ci.yml`
  and `codeql.yml` can be started by hand (for a branch the script updated).

| Definition of Done | This change |
|---|---|
| Tests | `test/whatsapp-version.test.js` (short and lasting drops), `test/dependabot-merge.test.js` |
| Docs | troubleshooting §3, AGENTS.md (dependencies) |
| Website, panel, admin MCP | n/a: nothing new to see |
| Small servers | no new timer; memory of the library measured |
| Version | 2.65.2 (patch) |
