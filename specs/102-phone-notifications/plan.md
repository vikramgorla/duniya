# Plan

- `src/core/push.js` (new): signing key (encrypted kv), devices table, encryption, sending. `src/panel/routes/push.js`.
- `src/core/owner-alerts.js`: both ways at once. `src/core/upkeep.js`: unlinked numbers; `session.js`/`hub.js` pass `unlinked`.
- Panel: `app/push.js` (loaded on Settings → Owner assistant), `sw.js`.

| Definition of Done | This change |
|---|---|
| Tests | `test/push.test.js`: decrypts and verifies what is sent, unlinked alert, forgotten device, roles, addresses |
| Docs | owner-assistant.md, troubleshooting.md, admin-mcp.md, README, website |
| Admin MCP | `list_notification_devices`, `send_test_notification` |
| Small servers | no timer, no dependency, at most 20 devices, 10 s deadline |
| Panel budget | total +1.5 KB, first screen unchanged |
| Version | 2.66.0 (minor) |
