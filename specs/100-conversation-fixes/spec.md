# Feature Specification: Conversation fixes from the live groups

**Feature Branch**: `feat/314-conversation-fixes` · **Issue**: #314 · **Status**: Implemented (2.65.0)

## User Scenarios & Testing

### User Story 1 — Answers to a roll call reach the agent (P1)
An agent posts a scheduled roll call; members answer without its wake word ("I'm in", "return at 18:30"). The agent
reads those answers as follow-ups, for 30 minutes or 15 messages, and a restart in between keeps that.

**Acceptance**: 1. After a scheduled post in a group, a message without the wake word reaches the agent to judge.
2. The follow-up state is stored (survives a restart).

### User Story 2 — "Noted" without a message (P1)
An answer that only confirms what the agent asked gets a 👍 on the message instead of a reply.

**Acceptance**: 1. The agent answers [ack]; nothing is written; the message gets 👍 where the channel has reactions.
2. *Why quiet* counts it as "noted with 👍".

### User Story 3 — The name someone asks for sticks (P2)
"Je suis Anna, pas Anya": the agent saves "Anna" as the sender's nickname in People and every agent is told to use it.

**Acceptance**: 1. Every agent that can see People has `call_me` (members too); it changes only the sender. 2. The sender
card says *call them "Anna"*.

### User Story 4 — The owner adds a chat note (P2)
In **Chats → a chat → Memory** (and the admin MCP), the owner adds a note the agent keeps.

**Acceptance**: 1. The note is stored with role owner and shown with the others. 2. Empty or over 500 characters is
refused. 3. `add_chat_note`, `delete_note` (confirmed) in the admin MCP.

## Requirements
- **FR-001**: Scheduled group posts call `agentSpoke`. **FR-002**: follow-up state lives in the ttl store.
- **FR-003**: `[ack]` verdict → reaction 👍 by channel capability; silence reason `acknowledged`.
- **FR-004**: people tool `call_me` (self only), default for participants and organizers.
- **FR-005**: `POST /api/chats/:chat/memory/notes` (admin), panel field, admin MCP tools.

## Success Criteria
- **SC-001**: Roll-call answers on a server that restarted in between still reach the agent.
