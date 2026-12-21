# Chats and direct messages

**Choose where agents may speak: every group and person starts off, one switch turns a chat on.**

**Do it:** panel → **Chats** → tap the switch next to a group (or **Switch on** in Getting started).

**In 30 seconds**
- Chats that are **off** are dropped before storage and before any model ([Privacy](privacy.md)).
- Switching a chat on picks its agent, posts the privacy notice once and loads recent messages from your phone.
- **Add a direct chat** sets up a person before they write. Names come from your phone's contacts and [People](people.md).
- The owner can search what was said in every chat that is on: press **/** and type.
- [Telegram](telegram.md) groups and people are listed the same way, with *Telegram* in their line.

![Chats: one row per chat with its switch; a chat's page beside it](site/img/chats-desktop.webp)

## The Chats screen

- **The list:** one row per chat under *On* and *Off*: avatar, name, one line (*Car pooling · 14 members*, or
  *Off · 12 members*), a short hint when an agent stayed quiet there, and the switch. *All / Groups / People* and a
  search box sit above it; **Add a direct chat** is the last row.
- **A chat's page** (on a computer beside the list, on a phone over it): its agent (**Open <agent>** jumps to the
  agent), why it stayed quiet with a one-tap fix, then rows that open their own page: **Messages**, **Memory**,
  **WhatsApp group** or **Telegram group** (groups) and **Activity**. Below them: model and **Fallback…**
  ([Models](models.md#fallback-and-several-accounts)), activity log level, welcome override, **Private to members**,
  the privacy notice and the [spending cap](spending.md). For a person, **⋯ → Send intro…**.
- Links: `#chats/<chat id>` opens a chat; `#chats/<chat id>/messages`, `/memory` and `/group` open a section;
  `#chats/<chat id>/messages/<message id>` opens the messages at one answer. Find anything lists *Messages · <chat>*
  and *Memory · <chat>*.

![A chat's page: its agent, why it stayed quiet, the Messages, Memory, WhatsApp group and Activity rows, settings](site/img/card-chat-page.webp)

## Messages and memory

**Chats → a chat → Messages** (admins): who said what, newest at the bottom. People are on the left; each answer is on
the right in its agent's colour, with the agent's avatar and name (a link to the agent).

- Under every answer: **👍 / 👎**, and on a 👎 **Teach…** (the AI helper, pre-filled with the question, the answer and
  *Better answer:*). It is the same row as the agent's [Review](agents.md#review-and-teach) and an Activity reply: a
  rating made in one place shows in all three.
- **Photos, stickers, GIFs, videos and voice notes** show in place: photos and stickers as pictures (tap to open
  one full size), GIFs play by themselves while they are on screen, videos and voice notes have a player. A person's
  caption stays under the picture; a document shows its name. The same goes for a GIF an agent shared, a picture it
  made and its voice answers, in [Review](agents.md#review-and-teach) and when you open an Activity entry. See
  [Pictures in messages](#pictures-in-messages) for where they come from.
- Search the chat's stored messages, **Load older**, and **Load earlier from your phone** (see below).
- **In chat ›** in Review and **See in messages** in Activity open the messages at that answer, marked; **Show the
  latest** goes back to the newest.
- Answers in a chat that is **Private to members** are shown here but not rated, as in Review.
- Each look is recorded in Activity (who looked, never the text).
- **Edit an answer:** tap an agent's answer → **Edit**. Everyone in the chat sees the new text, marked edited, and
  the agent remembers the new text (the chat's summary is rebuilt). WhatsApp allows this for **15 minutes** after
  sending (Telegram 48 hours); later the button is **Send a correction**: a new message from the agent that quotes the
  original. Messages people edited themselves show *edited* too. Admin MCP: `edit_chat_message` (asks for
  confirmation; `correction: true` sends a correction).
- **Delete a message:** tap it → **Delete**. It is gone from the stored messages and the agent forgets it (the chat's
  summary is rebuilt without it, within a few minutes). Nothing changes in WhatsApp. A message deleted *for everyone* in WhatsApp is removed
  here by itself. Admin MCP: `delete_chat_message`.

**Chats → a chat → Memory**: the running summary (when it was updated, from how many messages), the notes people asked
the agent to keep (**Delete** per note), **Add note** for facts you want the agent to keep yourself ("Lea drives on
Thursdays", up to 500 characters), **Rebuild summary** and **Erase memory** (asks first; it cannot be undone).
Admin MCP: `get_chat_memory`, `add_chat_note`, `delete_note` (asks for confirmation).
An agent's *Memory* section links to the memory of each of its chats.

**Chats → a chat → Activity** opens Activity for that chat only (**✕ All chats** shows everything again).

### Pictures in messages

The server keeps what a message's media is and where WhatsApp or Telegram has it, never the file. When a picture
scrolls into view the panel asks the server, and the server gets it from the chat app at that moment:

- Nothing to set up and nothing stored on the server's disk; your browser keeps a picture for a day.
- A few at a time, each within 30 seconds; files larger than the server shows (4 MB on a small server, 16 MB on a
  large one) show their kind and size instead, as do documents.
- WhatsApp keeps media for a limited time. What it no longer has says **no longer available** in place of the picture.
- Only admins and owners see them, as the messages; chats that are off store nothing.

## WhatsApp group tools

**Chats → a group → WhatsApp group** (admins): rename the group, change its description, *Only admins send*, *Only
admins edit info*, *Approve new members*, show or reset the invite link, and the members with their admin badges and
tags. Changes happen in WhatsApp at once; most need the agents' number to be a group admin.

> [!TIP]
> **Private to members** hides a chat from the owner assistant, Ask and message search; its agent still answers there.

## Search messages (owner)

1. Press **/** (or ⌘K, or the search button on a phone) and type two or more characters.
2. Pick the last row, **Search messages for "…"**.
3. Tap a result to open that chat's **Messages** with the search filled in.

All words must appear, in any order; word beginnings match (*ride* finds *rides*); case and accents don't matter.
Only chats that are on and not private are searched, newest first (**Show older matches** for more). Each search is
in Activity with its words and the number found, never message text. Admin MCP: `search_messages`.

![Search messages: three results with the word marked](site/img/card-search.webp)

## Earlier messages when a chat is switched on

Chats start off, so the history WhatsApp sends when you link a number is not stored (only the id and time of each
chat's newest message). When you switch a chat **on**, the server asks your phone for its last 50 messages
(**Settings → Chats & direct messages**, 0–200) and builds the running summary from them.

- The phone must be **online**. No answer within a minute → *Will retry automatically…*: after 2 min, 15 min and 1 h,
  each time from another stored message (in case the oldest was deleted on the phone), and right away when your phone
  shows up online. Then it stops: there may be nothing earlier. Nothing to click.
- **Messages → Load earlier from your phone** (optional) asks for messages before the oldest stored one. Admin MCP:
  `load_chat_history`.
- The agent is told what it has ("12 stored messages since 3 Nov") and says so instead of guessing.

## Set up a direct chat before the person writes

1. **Chats → Add a direct chat** (or **People → the person → Set up a direct chat**).
2. Enter the number with country code (`+41 79 123 45 67`) or pick someone in People; pick the WhatsApp number if you have
   several.
3. Choose the agent, **On** and, if you like, **Private to members** → **Set up chat**.

The chat shows **Waiting for the first message** until the person writes; that message goes straight to the agent.
**One chat per person.** WhatsApp often writes from a private id (`…@lid`) instead of the phone number. When it
does, a chat set up under the number (here, or switched on from its chat page) joins the chat WhatsApp uses: the
agent, on/off, *Private to members* (kept if either had it), model, spending cap and everything kept for the chat
(memory, promises, who is in it, what it cost this month, its lines in Activity) move with it, and the number keeps
pointing to it. That happens within a minute of the server knowing both, also when the person has
not written since: you never see the same person twice in Chats for long, and *Private to members* set on one
holds for the chat with the messages. If both had a summary, the agent keeps both. Nothing stays stored under the
old id. Nothing to switch on twice; Activity
notes the move.

> [!NOTE]
> Nothing is sent to the person. **Send intro…** lets the agent write first: you see the exact text (with the privacy
> line the first time) and it goes out only when you press **Send intro now**. Owner assistant and admin MCP:
> `prepare_direct_chat`, `send_chat_intro` (confirmed). Intros count toward the [new chats a day](sending-pace.md#new-chats-a-day).

People who write to an agent number privately get the agent chosen for that number
([Connect WhatsApp](whatsapp.md#settings--channels--whatsapp)); a person can be given another agent on their chat's page.

## Names and people

Everyone who writes in a chat that is on is in [People](people.md): their page, family and ties, households, notes,
tags and lists. A direct chat's page links there with **Person page ›**, and names in a chat's *Messages* and in group
member lists open the person too.

### Which name is shown

A group is shown by its WhatsApp name (remembered, so it shows while WhatsApp is offline; *Unnamed group* until it is
known; a rename on WhatsApp shows at once), never by its id. Everywhere in the panel, the admin MCP tools, the owner assistant and for agents, one rule
picks a person's name:

<p align="center"><img src="diagrams/contact-names.svg" alt="Which name is shown: for a hidden id (LID) the number WhatsApp shared is looked up first; then the first known of: the name you set in Duniya, the phone contact name from your address book, the business name, the profile name the person chose, else +number or Unknown (hidden number). Member tags come per group from each message the person sends, tag changes and loaded history" width="483"></p>

<details><summary>Diagram as text</summary>

1. If WhatsApp shows the person only by a hidden id (LID), look up the number WhatsApp shared for it (the pair can
   arrive later; names are matched up then).
2. Use the first name known: the name you set in People, then the phone contact name (your address book), then a
   WhatsApp Business name, then the profile name the person chose.
3. Otherwise show `+number`, or *Unknown (hidden number)* when WhatsApp hides it.
4. Member tags are kept per group (chats that are on only), from each message the person sends, tag changes and
   loaded history.

</details>

### Group member tags

Members can carry a tag in a group ("Driver", "Treasurer"). For chats that are on, Duniya shows it next to the name
and tells the agent who is speaking (*New message from Priya (tag: Driver)*). A tag appears once the person writes,
changes it, or shows up in loaded history; WhatsApp has no way to ask for every member's tag. Erasing a chat's memory
erases its tags.

---
**Next:** [Owner assistant](owner-assistant.md) · [Everyday use](everyday.md) · [Privacy](privacy.md) ·
[Docs index](README.md)
