# 101: A steady WhatsApp connection and dependency updates that arrive

**Status**: implemented · **Version**: 2.65.2

## Why
On the owner's server every WhatsApp session ended after 50 minutes ("Stream Errored (ack) (500)"), 90 of the last 100
drops. WhatsApp now sends contacts' status updates as their own kind of stanza; Baileys 7.0.0-rc14 never acknowledged it,
so WhatsApp closed the stream and could hold back messages meanwhile. The fix (Baileys 7.0.1+) waited in a Dependabot
pull request that nobody merged: the auto-merge workflow failed to start on every run.

## Requirements
- **FR-1** Baileys acknowledges the status stanza (7.2.4); no 50-minute cycle.
- **FR-2** A connection that is back within a minute leaves no line in Activity; one that lasts is written once, and so is
  its return.
- **FR-3** Dependabot's patch, minor and GitHub Actions updates merge by themselves after all required checks passed on an
  up-to-date branch (one behind main is refreshed by Dependabot first); a major library update waits for a person with one comment.
- **FR-4** The merge workflow uses only GitHub's own actions and runs only code from main.

## Success criteria
- **SC-1** After the update the live server shows no `Stream Errored (ack)` for a day.
- **SC-2** The next weekly Dependabot pull request merges without a person.
