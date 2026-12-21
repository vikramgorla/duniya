// @ts-check
// Owner alerts (040/041, issues #35 and #38), on two ways: a WhatsApp message, and a notification on the owner's devices
// (102, push.js), which also arrives when WhatsApp is what is down. The app has no phone number for panel users, so the
// owner enters one in the owner assistant's editor (Agents → Owner assistant → Alerts, 059: alerts are messages of the
// built-in owner assistant). With neither, alerts are only recorded in Activity. Alerts stay event-driven.
import { digits } from './config.js';
import { phoneChat } from '../channels/index.js';
import { getAgent, OWNER_AGENT_ID } from './agents.js';
import { activity } from './events.js';
import { chatChannel } from './chat-tools.js';
import { notifyOwners } from './push.js';

/** The owner's alert number (digits with country code) or ''. */
export const ownerNumber = () => digits(getAgent(OWNER_AGENT_ID)?.alerts?.to || '');
/** The chat id alerts go to (always the first WhatsApp number's session). */
const ownerChat = () => (ownerNumber() ? phoneChat(ownerNumber()) : '');

/** The notification on the owner's devices: how many showed it. */
async function notify(text, kind) {
  const { sent, failed } = await notifyOwners(text);
  if (sent) activity('system', { summary: `Owner alert (${kind}) shown on ${sent} ${sent === 1 ? 'device' : 'devices'}`, detail: { kind } });
  if (failed.length) activity('error', { summary: `Owner alert (${kind}) did not reach ${failed.length} ${failed.length === 1 ? 'device' : 'devices'}: ${failed[0]}` });
  return sent;
}

/**
 * Send one alert to the owner. Never throws. Returns { sent, to, reason? }: sent when it went out on either way.
 * `device: false` for what is reading matter, not an alert (the weekly summary): WhatsApp only.
 */
export async function sendOwnerAlert(text, { kind = 'alert', device = true } = {}) {
  const [notified, message] = await Promise.all([device ? notify(text, kind) : 0, sendMessage(text, kind)]);
  if (!notified && !message.to) activity('system', { summary: `Owner alert not sent (no number under Agents → Owner assistant → Alerts, no device with notifications): ${text}`, detail: { kind } });
  return notified ? { ...message, sent: true } : message;
}

async function sendMessage(text, kind) {
  const to = ownerChat();
  if (!to) return { sent: false, to: '', reason: 'No alert number set' };
  const ch = chatChannel();
  if (!ch) return { sent: false, to, reason: 'WhatsApp is not available' };
  try {
    await ch.send(to, text);
    activity('system', { summary: `Owner alert sent (${kind}) to +${ownerNumber()}`, detail: { kind } });
    return { sent: true, to };
  } catch (e) {
    activity('error', { summary: `Owner alert (${kind}) failed: ${e.message}` });
    return { sent: false, to, reason: e.message };
  }
}
