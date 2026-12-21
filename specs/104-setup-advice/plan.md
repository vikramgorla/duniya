# Plan

- `src/core/setup-advice.js` (new) registers its suggestions with `brief.js`, as commitments do; no timer, no setting.
- `src/core/brief.js`: `briefData` split into one function per section (clean-code baseline lowered); update rule.

| Definition of Done | This change |
|---|---|
| Tests | `test/owner-brief.test.js` |
| Docs | owner-assistant.md |
| Admin MCP | `list_suggested_steps` shows them |
| Small servers | read when Overview asks, at most every 5 minutes |
| Version | 2.68.0 (minor) |
