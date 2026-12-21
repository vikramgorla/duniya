# 103: Answers that read like chat, and fewer needless ones

**Status**: implemented · **Version**: 2.67.0

## Why (from three weeks of real chats)
- Answers from the web carried "(support.example.com (https://…?utm_source=openai))" inside sentences.
- One answer in a carpool group was longer than the rest of the day's conversation.
- "@Prasad 8:20?" was read as a follow-up to the agent, which posted a change nobody asked for.
- Each deleted or edited message rebuilt the chat's whole summary, also when the summary did not contain it.

## Requirements
- **FR-1** Source marks leave the sentences; at most two pages go under the answer, without tracking. Links that are part of
  the text stay.
- **FR-2** In groups an agent aims for about 80 words unless people ask for more.
- **FR-3** A message that @mentions somebody else and not the agent is not a follow-up. Wake words, replies to the agent and
  the "answers when useful" mode are unchanged.
- **FR-4** A summary is rebuilt only when the message is part of it, once for several changes within three minutes.
