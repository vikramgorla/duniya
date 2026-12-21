# Plan

- `src/core/links.js` (new) replaces the link handling in `runner.js`; the owner assistant uses it on WhatsApp.
- `runner.js`: one line in the system prompt for groups.
- Channels report `mentionsOthers`; `group-replies.js` decides.
- `memory.js`: `forgetChanged(chat, messageId)` compares with the summary's boundary and waits three minutes.

| Definition of Done | This change |
|---|---|
| Tests | web-search, group-replies, history-on-enable |
| Docs | agents.md, web-search.md, chats.md |
| Panel, website, admin MCP | n/a: no new setting |
| Small servers | fewer model calls, no timer |
| Version | 2.67.0 (minor) |
