# 102: Alerts that arrive when WhatsApp is down

**Status**: implemented · **Version**: 2.66.0

## Why
Every owner alert was a WhatsApp message, also "WhatsApp has not been connected for 15 minutes", which could therefore never
arrive. On 1 December WhatsApp was down for hours and the owner found out by opening the panel. A number unlinked on the
phone raised no alert at all.

## User story
As the owner I turn on notifications on my phone once, and hear about it when agents cannot answer.

## Requirements
- **FR-1** An owner turns notifications on per device (iPhone from the Home Screen, Android, computers), sees the devices,
  sends a test and turns a device off.
- **FR-2** Every owner alert is also shown on those devices; the weekly summary is not.
- **FR-3** A number unlinked on the phone is reported at once, once, with what to do; the panel says "unlinked: scan again".
- **FR-4** The text is encrypted for the device (RFC 8291) and signed (RFC 8292); no library, no account with a third party.
- **FR-5** The server calls only the push services browsers use; only owners see or change devices.
- **FR-6** A device its browser forgot is removed by itself. The service worker caches nothing.

## Edge cases
- No alert number and no device: Activity says so, as before.
- A database moved to a server with another master key: a new signing key; devices turn on again.
