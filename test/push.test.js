// 102: notifications on the owner's devices (Web Push). The device's side is played here: it decrypts what arrives and
// checks the signature, against a fake push service (globalThis.fetch for its address only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { setup } from './harness.js';

const t = await setup();
const owner = await t.login();
const { sendOwnerAlert } = await import('../src/core/owner-alerts.js');
const { upkeepTick } = await import('../src/core/upkeep.js');

const pushed = []; let status = 201;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (!String(url).startsWith('https://web.push.apple.com/')) return realFetch(url, opts);
  pushed.push({ url: String(url), ...opts }); return new Response(null, { status });
};

function phone(name) {
  const keys = createECDH('prime256v1'); keys.generateKeys(); const auth = randomBytes(16);
  return { keys, auth, subscription: { endpoint: `https://web.push.apple.com/${name}`, keys: { p256dh: keys.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } } };
}
function open(device, body) {
  const derive = (secret, salt, info, size) => Buffer.from(hkdfSync('sha256', secret, salt, info, size));
  const salt = body.subarray(0, 16); const theirs = body.subarray(21, 21 + body[20]); const data = body.subarray(21 + body[20]);
  const shared = derive(device.keys.computeSecret(theirs), device.auth, Buffer.concat([Buffer.from('WebPush: info\0'), device.keys.getPublicKey(), theirs]), 32);
  const d = createDecipheriv('aes-128-gcm', derive(shared, salt, 'Content-Encoding: aes128gcm\0', 16), derive(shared, salt, 'Content-Encoding: nonce\0', 12));
  d.setAuthTag(data.subarray(-16));
  const text = Buffer.concat([d.update(data.subarray(0, -16)), d.final()]);
  assert.equal(text.at(-1), 2);
  return JSON.parse(text.subarray(0, -1).toString());
}
const add = (device, label = 'Phone') => t.api(owner, 'POST', '/api/push/devices', { subscription: device.subscription, label });
const devices = async () => (await t.api(owner, 'GET', '/api/push')).body.devices;

test('an alert arrives on the device, readable only there and signed by this server', async () => {
  const { key } = (await t.api(owner, 'GET', '/api/push')).body;
  const mine = phone('one');
  assert.equal((await add(mine, 'My iPhone')).status, 200);
  const r = await sendOwnerAlert('Duniya: the disk is almost full', { kind: 'disk' });
  assert.equal(r.sent, true, 'no alert number is needed');
  const [p] = pushed;
  assert.deepEqual(open(mine, p.body), { title: 'Duniya', body: 'the disk is almost full', url: '/#overview' });
  const [, head, payload, sig, k] = p.headers.authorization.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/);
  assert.equal(k, key);
  const raw = Buffer.from(key, 'base64url');
  const pub = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } });
  assert.ok(verify('sha256', Buffer.from(`${head}.${payload}`), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')));
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
  assert.equal(claims.aud, 'https://web.push.apple.com');
  assert.match(claims.sub, /^https:/);
});

test('a number unlinked on the phone is reported at once, once; linked again, a later unlink counts anew', async () => {
  const account = { key: 'whatsapp:main', channel: 'whatsapp', app: 'WhatsApp', label: 'Main', lastError: '' };
  let state = { status: 'qr', unlinked: true };
  const ch = { ...t.channel, accounts: async () => [{ ...account, ...state }] };
  const about = () => pushed.map((p) => p.body).length;
  const before = about();
  await upkeepTick(ch); await upkeepTick(ch);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(about(), before + 1);
  state = { status: 'open', unlinked: false }; await upkeepTick(ch);
  state = { status: 'logged_out', unlinked: true }; await upkeepTick(ch);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(about(), before + 2);
});

test('the weekly summary stays on WhatsApp; a device its browser forgot is removed', async () => {
  const before = pushed.length;
  await sendOwnerAlert('Your week', { device: false });
  assert.equal(pushed.length, before);
  status = 410;
  await sendOwnerAlert('hello');
  assert.deepEqual(await devices(), []);
  assert.equal((await t.api(owner, 'POST', '/api/push/test')).status, 409);
  status = 201;
});

test('only owners, only known push services over https, only real keys', async () => {
  await t.api(owner, 'POST', '/api/users', { username: 'helper', password: 'helper-password-1', role: 'admin' });
  const admin = await t.login('helper', 'helper-password-1');
  assert.equal((await t.api(admin, 'GET', '/api/push')).status, 403);
  for (const endpoint of ['https://169.254.169.254/latest', 'http://web.push.apple.com/x', 'https://web.push.apple.com.evil.example/x', 'https://web.push.apple.com:8443/x', 'nonsense']) {
    assert.equal((await add({ subscription: { ...phone('x').subscription, endpoint } })).status, 400, endpoint);
  }
  assert.equal((await add({ subscription: { endpoint: 'https://web.push.apple.com/x', keys: { p256dh: 'AA', auth: 'AA' } } })).status, 400);
  const two = await add(phone('two'), 'Laptop');
  assert.deepEqual((await devices()).map((d) => d.label), ['Laptop']);
  assert.equal((await t.api(owner, 'DELETE', `/api/push/devices/${two.body.id}`)).status, 200);
  assert.deepEqual(await devices(), []);
  const sw = await realFetch(`${t.base}/sw.js`);
  assert.equal(sw.status, 200); assert.match(sw.headers.get('content-type'), /javascript/); assert.equal(sw.headers.get('cache-control'), 'no-cache');
  globalThis.fetch = realFetch; t.close();
});
