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
});

test('101 a drop that heals within a minute leaves no line in Activity; one that lasts is written once, and so is its end', async () => {
  const { createStatusLog } = await import('../src/channels/whatsapp/status-log.js');
  const { db } = await import('../src/core/db.js');
  const note = createStatusLog(' · Test');
  const lines = () => db.prepare("SELECT summary FROM activity WHERE summary LIKE '% · Test' ORDER BY id").all().map((a) => a.summary.replace(' · Test', ''));
  note('open', {}, { now: 0 });
  note('reconnecting', {}, { now: 1000 }); note('open', {}, { now: 4000 });
  assert.deepEqual(lines(), ['Connected']);
  note('reconnecting', {}, { now: 10_000 });
  for (const now of [30_000, 80_000, 140_000]) note('reconnecting', {}, { changed: false, now });
  note('open', {}, { now: 200_000 });
  assert.deepEqual(lines(), ['Connected', 'Reconnecting', 'Connected']);
  t.close();
});
