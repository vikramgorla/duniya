# Implementation Plan: Conversation fixes

**Spec**: [spec.md](spec.md) · **Issue**: #314 · **Version**: 2.65.0 (minor)

## Technical approach
- `group-replies.js`: state in `ttl-store` (kind `followups`, `{ agent, judged, until }`); `[ack]` in `JUDGE_NOTE` and `verdictOf`.
- `scheduler.js`: `agentSpoke` after a group post.
- `router.js`: `acknowledge()` reacts 👍 when `capsOf(chat).reactions`; silence `acknowledged` (`silences.js`).
- `people-tools.js`: `call_me` (sender only, through `applyPeopleAction` op `nickname`); `people-access.js` sender card wording.
- `memory.js` `addOwnerNote`; `routes/chats.js` POST; `chats.js` panel form; admin tools `add_chat_note`, `delete_note`.

## Definition of Done plan
| Item | Plan |
|---|---|
| Tests | `test/conversation-fixes.test.js` (schedule → follow-up, stored state, [ack] 👍, call_me, owner note + admin tools); people-agents updated |
| Checks | test, lint, typecheck, check:panel (+0.2 KB), check:clean, check:responsive (chats-memory), ci-checks |
| Docs | agents.md (In groups), people.md (sender card, call me), chats.md (Memory), admin-mcp.md |
| Website | n/a (no new feature section); card-memory retaken |
| Admin MCP | `add_chat_note`, `delete_note` |
| Small servers | one ttl row per open group conversation; no timers |
| Version | 2.65.0 + releases.json |
