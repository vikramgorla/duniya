// 2.65.1: the WhatsApp Web version a session connects with comes from WhatsApp's live web client; Baileys' published
// version is only the fallback (on 2026-12-01 it was below WhatsApp's minimum and every connect failed with 405).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setup } from './harness.js';

const t = await setup();
const { createWhatsAppSession } = await import('../src/channels/whatsapp/session.js');

async function connectWith(deps) {
  const versions = [];
  const makeSocket = (cfg) => { versions.push(cfg.version); const ev = new EventEmitter(); return { ev, user: null, end: () => {}, logout: async () => {}, ws: { close: () => {} } }; };
  const ch = createWhatsAppSession({ authDir: mkdtempSync(join(tmpdir(), 'wa-auth-')), deps: { makeSocket, ...deps } });
  await ch.start(async () => {}, {});
  await new Promise((r) => setTimeout(r, 50));
  await ch.stop?.();
  return versions[0];
}

test('2.65.1 the live web version wins; the published one is the fallback when the live lookup fails or is not current', async () => {
  const published = async () => ({ version: [2, 3000, 1043857760] });
  assert.deepEqual(await connectWith({ liveVersion: async () => ({ version: [2, 3000, 1056616254], isLatest: true }), publishedVersion: published }), [2, 3000, 1056616254]);
  assert.deepEqual(await connectWith({ liveVersion: async () => { throw new Error('offline'); }, publishedVersion: published }), [2, 3000, 1043857760]);
  assert.deepEqual(await connectWith({ liveVersion: async () => ({ version: [2, 3000, 1], isLatest: false }), publishedVersion: published }), [2, 3000, 1043857760]);
  t.close();
});
