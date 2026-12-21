# 104: Say what only the owner can fix

**Status**: implemented · **Version**: 2.68.0

## Why
On the owner's server, for weeks: backups only on the server itself, a maintenance helper too old to renew itself, and no
way for an alert to arrive while WhatsApp is down. Each was visible on its own page only. And the morning brief said
"update is ready" although updates install by themselves at night.

## Requirements
- **FR-1** Overview's Suggested card shows one suggestion each for: no backup copy off the server, no device with
  notifications, a maintenance helper that cannot renew itself. It links to the page or names the one command.
- **FR-2** None in the first three days; dismissed ones stay away; done ones go by themselves.
- **FR-3** An update is mentioned only when it needs the owner: a breaking one, or updates that do not install by themselves.
