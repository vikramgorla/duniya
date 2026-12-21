// @ts-check
// Notifications to the owner's own devices (102): the way an alert arrives when WhatsApp itself is what is down. A device
// where the panel is installed (or a computer's browser) subscribes with the Web Push standard: the browser gives an
// address at its maker's push service and a key. The text is encrypted for that device (RFC 8291), so the push service
// cannot read it, and signed with this server's own key (VAPID, RFC 8292). Node's crypto does both; no library.
import { createCipheriv, createECDH, createPrivateKey, createPublicKey, generateKeyPairSync, hkdfSync, randomBytes, sign } from 'node:crypto';
import { db, kvGet, kvSet } from './db.js';
import { decrypt, encrypt, sha256 } from './crypto.js';
import { REPO, fail } from './config.js';

db.exec(`CREATE TABLE IF NOT EXISTS push_devices (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, label TEXT NOT NULL, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at INTEGER NOT NULL
);`);

const KEY = 'push:key'; // kv: this server's signing key, encrypted like the other secrets
const DEVICES_MAX = 20;
const LABEL_MAX = 60; // characters
const TEXT_MAX = 600; // characters: a notification shows a few lines, and push services accept 4 KB
const TOKEN_LIFE = 12 * 3600; // s: at most 24 h by the standard
const KEEP_FOR = 24 * 3600; // s: how long the push service keeps it for a device that is off
const SEND_WAIT = 10 * 1000; // ms
const RECORD_SIZE = 4096;
const POINT_BYTES = 65; const AUTH_BYTES = 16; // an uncompressed P-256 point; the device's shared secret
// The push services browsers use. The address comes from a browser, so the server only ever calls these.
const SERVICES = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

const b64 = (/** @type {any} */ x) => Buffer.from(x).toString('base64url');

/** This server's signing key; made the first time a device asks for it. */
function signingKey() {
  const stored = kvGet(KEY);
  // a database moved to a server with another master key: its devices were subscribed to the old key, so they start again
  if (stored) try { return createPrivateKey(decrypt(stored)); } catch { db.prepare('DELETE FROM push_devices').run(); }
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  kvSet(KEY, encrypt(String(privateKey.export({ type: 'pkcs8', format: 'pem' }))));
  return privateKey;
}
/** The public half as the browser wants it (applicationServerKey). */
export function publicKey() {
  const { x, y } = createPublicKey(signingKey()).export({ format: 'jwk' });
  return b64(Buffer.concat([Buffer.from([4]), Buffer.from(String(x), 'base64url'), Buffer.from(String(y), 'base64url')]));
}

/** Says who sends: a short-lived signed token for this push service (RFC 8292). */
function vapidHeader(endpoint, now) {
  const part = (o) => b64(JSON.stringify(o));
  const head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + TOKEN_LIFE, sub: process.env.PUBLIC_URL || REPO.url })}`;
  const signature = sign('sha256', Buffer.from(head), { key: signingKey(), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${head}.${b64(signature)}, k=${publicKey()}`;
}

/** The text encrypted for one device (RFC 8291, aes128gcm, one record). */
function encryptFor(device, text) {
  const theirs = Buffer.from(device.p256dh, 'base64url');
  const once = createECDH('prime256v1'); const mine = once.generateKeys();
  const salt = randomBytes(16);
  const derive = (secret, saltBytes, info, size) => Buffer.from(hkdfSync('sha256', secret, saltBytes, info, size));
  const shared = derive(once.computeSecret(theirs), Buffer.from(device.auth, 'base64url'), Buffer.concat([Buffer.from('WebPush: info\0'), theirs, mine]), 32);
  const cipher = createCipheriv('aes-128-gcm', derive(shared, salt, 'Content-Encoding: aes128gcm\0', 16), derive(shared, salt, 'Content-Encoding: nonce\0', 12));
  const LAST_RECORD = Buffer.from([2]);
  const body = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(text), LAST_RECORD])), cipher.final(), cipher.getAuthTag()]);
  const size = Buffer.alloc(4); size.writeUInt32BE(RECORD_SIZE);
  return Buffer.concat([salt, size, Buffer.from([mine.length]), mine, body]);
}

/** Devices of people who are still owners: { id, label, created_at, … }. */
const ownerDevices = () => db.prepare("SELECT d.* FROM push_devices d JOIN users u ON u.id = d.user_id WHERE u.role = 'owner' AND u.disabled = 0 ORDER BY d.created_at").all();
export const listDevices = () => ownerDevices().map(({ id, label, created_at: since }) => ({ id, label, since }));

/** Add this browser. `subscription` is what PushManager.subscribe() returned. */
export function addDevice(user, /** @type {any} */ { subscription, label } = {}) {
  let url; try { url = new URL(String(subscription?.endpoint)); } catch { throw fail('This browser gave no address for notifications'); }
  if (url.protocol !== 'https:' || url.port || !SERVICES.some((s) => s.test(url.hostname))) throw fail('This browser uses a notification service Duniya does not know');
  const { p256dh = '', auth = '' } = subscription.keys || {};
  if (Buffer.from(String(p256dh), 'base64url').length !== POINT_BYTES || Buffer.from(String(auth), 'base64url').length !== AUTH_BYTES) throw fail('This browser gave no key for notifications');
  const id = sha256(url.href).slice(0, 16);
  if (listDevices().length >= DEVICES_MAX && !listDevices().some((d) => d.id === id)) throw fail(`At most ${DEVICES_MAX} devices: remove one first`);
  db.prepare('INSERT OR REPLACE INTO push_devices (id, user_id, label, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, user.id, String(label || 'A device').slice(0, LABEL_MAX), url.href, String(p256dh), String(auth), Date.now());
  return { id };
}
export const removeDevice = (id) => db.prepare('DELETE FROM push_devices WHERE id = ?').run(String(id)).changes > 0;

async function sendTo(device, text) {
  const res = await fetch(device.endpoint, { method: 'POST', signal: AbortSignal.timeout(SEND_WAIT), redirect: 'error', body: encryptFor(device, text),
    headers: { authorization: vapidHeader(device.endpoint, Date.now()), 'content-type': 'application/octet-stream', 'content-encoding': 'aes128gcm', ttl: String(KEEP_FOR), urgency: 'high' } });
  if (res.status === 404 || res.status === 410) removeDevice(device.id); // the browser forgot this server: gone for good
  if (!res.ok) throw new Error(`the push service answered ${res.status}`);
}

/** Send a notification to every owner device. Never throws. Returns how many took it, and why others did not. */
export async function notifyOwners(text, { url = '/#overview' } = {}) {
  const payload = JSON.stringify({ title: 'Duniya', body: String(text).replace(/^Duniya: /, '').slice(0, TEXT_MAX), url });
  const results = await Promise.allSettled(ownerDevices().map((d) => sendTo(d, payload)));
  const failed = results.flatMap((r) => (r.status === 'rejected' ? [String(r.reason?.message || r.reason)] : []));
  return { sent: results.length - failed.length, failed };
}
