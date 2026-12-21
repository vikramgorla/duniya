// 076: group replies without a wake word. An agent in a group answers when woken (wake word, @mention, reply to it)
// and, depending on agent.groupReplies:
//   wake      — only then;
//   followups — also messages right after it spoke, until the group moves to another topic (the default);
//   auto      — any message it judges to be for it.
// A message that is only a candidate runs a normal turn with JUDGE_NOTE: the agent acts and replies when the message is
// for it, answers [quiet] when not, [done] when the conversation moved on (that closes its follow-ups), and (100)
// [ack] when the message answers it and needs no reply: the router reacts 👍 instead of writing.
// A message that @mentions somebody else is for them, not a follow-up (103).
// Follow-ups are bounded so a busy group cannot run up costs: closed after FOLLOW_MS without the agent speaking or after
// MAX_JUDGED candidates. 100: they open on anything the agent posts (a scheduled roll call too) and are kept in the
// ttl store, so a restart (a nightly update) keeps them.
import { deleteTtl, getTtl, putTtl } from './ttl-store.js';

const FOLLOW_MS = 30 * 60000;
const MAX_JUDGED = 15;
const KIND = 'followups';
export const GROUP_REPLIES = ['wake', 'followups', 'auto'];

/** The agent posted in a group chat: messages after it may be follow-ups. */
export function agentSpoke(chat, agentId, now = Date.now()) { putTtl(KIND, chat, { agent: agentId, judged: 0, until: now + FOLLOW_MS }, now + FOLLOW_MS); }

/** Should this group message (not addressed to the agent) still go to the agent, to judge? */
export function shouldJudge(agent, msg, now = Date.now()) {
  if (!msg.isGroup) return false;
  const mode = agent.groupReplies || 'followups';
  if (mode === 'auto') return true;
  if (mode !== 'followups') return false;
  if (msg.mentionsOthers) return false; // 103: "@Prasad 8:20?" asks Prasad; the agent still reads it as part of the chat
  const o = getTtl(KIND, msg.chat, now);
  if (!o || o.agent !== agent.id) return false;
  if (o.judged >= MAX_JUDGED) { deleteTtl(KIND, msg.chat); return false; }
  putTtl(KIND, msg.chat, { ...o, judged: o.judged + 1 }, o.until);
  return true;
}

export const JUDGE_NOTE = 'This message did not use your wake word, mention or reply to you. Answer or act only if it is meant for you or continues your conversation and needs you. If it is not for you, answer exactly [quiet]. If it only answers your question or confirms what you asked and needs no reply ("I\'m in", "ok"), answer exactly [ack]: it gets a 👍. If the group has moved on to another topic, answer exactly [done].';

/** 'quiet' | 'done' | 'ack' when the agent decided not to write, else null. */
export function verdictOf(out) {
  const m = /^\W*\[(quiet|done|ack)\]\W*$/i.exec(String(out || '').trim());
  return m ? m[1].toLowerCase() : null;
}

/** The agent said the conversation moved on: stop treating messages as its follow-ups. */
export function closeFollowups(chat) { deleteTtl(KIND, chat); }
