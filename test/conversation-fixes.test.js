// 100: answers to a scheduled post reach the agent, follow-ups survive a restart, [ack] becomes a 👍, the name someone
// asks to be called sticks for every agent, and the owner can add a note to a chat's memory. Fakes only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './harness.js';

let t; let owner;
const G = 'g2@g.us'; // the harness's helper agent
const ANU = '41790000402';
before(async () => {
  t = await setup({ env: { RATE_LIMIT_PER_MIN: '1000' } }); owner = await t.login();
  await t.agents.updateAgent('helper', { groupReplies: 'followups', peopleAccess: 'own' });
});
after(() => t.close());

const say = async (text, model, phone = ANU) => {
  const n = t.sent.length; const m = t.claudeReqs.length;
  if (model !== undefined) t.script.push(...[].concat(model).map((x) => (typeof x === 'string' ? [{ type: 'text', text: x }] : x)));
  await t.route(t.msg({ chat: G, text, phone, senderJid: `${phone}@s.whatsapp.net`, senderName: 'Anya' }));
  return { reply: t.sent.length > n ? t.sent.at(-1).text : null, asked: t.claudeReqs.length > m };
};

test('100 an answer to a scheduled post (a roll call) reaches the agent without its wake word', async () => {
  const { closeFollowups } = await import('../src/core/group-replies.js');
  closeFollowups(G);
  assert.equal((await say('I am in for tomorrow')).asked, false, 'nothing open yet: the wake word is needed');
  const { runSchedule } = await import('../src/core/scheduler.js');
  await t.agents.updateAgent('helper', { schedules: [{ id: 'roll-call', at: '19:00', days: 'daily', prompt: 'Roll call for tomorrow', enabled: true }] });
  const agent = t.agents.getAgent('helper');
  t.script.push([{ type: 'text', text: 'Roll call: who is in tomorrow?' }]);
  await runSchedule(agent, agent.schedules[0], t.channel, { force: true });
  const r = await say('Both legs for me', 'Noted, Anya is in.');
  assert.equal(r.asked, true);
  assert.match(t.userTurn(t.claudeReqs.length - 1), /did not use your wake word/);
});

test('100 follow-ups are kept in the database, so a restart (a nightly update) keeps them', async () => {
  const { agentSpoke, closeFollowups } = await import('../src/core/group-replies.js');
  agentSpoke(G, 'helper');
  const row = () => t.db.db.prepare("SELECT COUNT(*) n FROM ttl_state WHERE kind = 'followups' AND key = ?").get(G).n;
  assert.equal(row(), 1);
  closeFollowups(G);
  assert.equal(row(), 0);
});

test('100 [ack]: an answer that needs no reply gets a 👍 on the message, no text, and Why quiet says so', async () => {
  const { agentSpoke } = await import('../src/core/group-replies.js');
  agentSpoke(G, 'helper');
  const n = t.waCalls.length;
  const r = await say('ok, in', '[ack]');
  assert.equal(r.asked, true); assert.equal(r.reply, null, 'nothing written');
  const react = t.waCalls.slice(n).find((c) => c.fn === 'react');
  assert.ok(react, 'a reaction'); assert.equal(react.chat, G); assert.equal(react.args[1], '👍');
  assert.match(t.userTurn(t.claudeReqs.length - 1), /\[ack\]/, 'the judge note offers it');
  const s = t.db.db.prepare("SELECT count FROM silences WHERE chat = ? AND reason = 'acknowledged'").get(G);
  assert.equal(s?.count, 1);
});

test('100 call_me: the name someone asks for is saved on them and every agent is told to use it', async () => {
  await say('hello', undefined, '41790000403'); // the sender becomes a person in People
  t.script.push([{ type: 'tool_use', id: 'cm1', name: 'people__call_me', input: { name: 'Anna' } }], [{ type: 'text', text: 'Sorry! Anna it is.' }]);
  await t.route(t.msg({ chat: G, text: '!help je suis Anna, pas Anya', phone: '41790000403', senderJid: '41790000403@s.whatsapp.net', senderName: 'vedinya' }));
  assert.ok(t.claudeReqs.at(-2).tools.some((x) => x.name === 'people__call_me'), 'members have it by default');
  assert.match(t.claudeReqs.at(-1).messages.at(-1).content[0].content, /agents call them Anna/);
  const p = (await t.api(owner, 'GET', '/api/people?q=41790000403')).body[0];
  assert.equal(p.nickname, 'Anna');
  t.script.push([{ type: 'text', text: 'Coucou Anna!' }]);
  await t.route(t.msg({ chat: G, text: '!help coucou', phone: '41790000403', senderJid: '41790000403@s.whatsapp.net', senderName: 'vedinya' }));
  assert.match(t.userTurn(t.claudeReqs.length - 1), /call them "Anna"/);
});

test('100 the owner adds a note to a chat\'s memory (panel and admin MCP); empty or too long is refused', async () => {
  const r = await t.api(owner, 'POST', `/api/chats/${encodeURIComponent(G)}/memory/notes`, { text: 'Phani drives the Tesla on Thursdays' });
  assert.equal(r.status, 200); assert.ok(r.body.id);
  const m = (await t.api(owner, 'GET', `/api/chats/${encodeURIComponent(G)}/memory`)).body;
  const note = m.notes.find((n) => n.id === r.body.id);
  assert.equal(note.text, 'Phani drives the Tesla on Thursdays'); assert.equal(note.role, 'owner');
  assert.equal((await t.api(owner, 'POST', `/api/chats/${encodeURIComponent(G)}/memory/notes`, { text: ' ' })).status, 400);
  assert.equal((await t.api(owner, 'POST', `/api/chats/${encodeURIComponent(G)}/memory/notes`, { text: 'x'.repeat(501) })).status, 400);
  const { TOOLS } = await import('../src/panel/admin-tools.js');
  const add = TOOLS.find((x) => x.name === 'add_chat_note'); const del = TOOLS.find((x) => x.name === 'delete_note');
  const calls = []; const x = { call: async (...a) => { calls.push(a); return {}; } };
  await add.run({ chat: G, text: 'Meet at Rochepuram' }, x);
  assert.deepEqual(calls[0], ['POST', `/api/chats/${encodeURIComponent(G)}/memory/notes`, { text: 'Meet at Rochepuram' }]);
  assert.equal(del.risky, true);
  t.script.push([{ type: 'text', text: 'Thursday: Phani.' }]);
  await say('!help who drives thursday?');
  assert.match(t.userTurn(t.claudeReqs.length - 1) + JSON.stringify(t.claudeReqs.at(-1).system || ''), /Phani drives the Tesla on Thursdays/, 'the agent sees the note');
});
