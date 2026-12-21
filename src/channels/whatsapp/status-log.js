// @ts-check
// What Activity says about a number's connection (101). WhatsApp closes a linked device's connection now and then and it is
// back within seconds: that is normal, nothing is lost (WhatsApp delivers what waited), and a line per drop buries what
// matters. So a drop is written down only when it lasts, and coming back only when the drop was.
import { activity } from '../../core/events.js';

const SHORT_DROP_MS = 60 * 1000; // a connection that is back within this time is not worth a line

/** 066: a number's state in plain words (the pill already says WhatsApp). */
const STATUS_WORDS = { open: 'Connected', qr: 'Waiting for the QR scan', reconnecting: 'Reconnecting', starting: 'Starting', logged_out: 'Unlinked from the phone', closed: 'Disconnected', stopped: 'Stopped' };
const wordsFor = (status) => STATUS_WORDS[status] || status.replace(/_/g, ' ');

/** The log of one number. `suffix` names the number when there are several. */
export function createStatusLog(suffix = '') {
  let droppedAt = 0; // 0: not in a drop
  let dropLogged = false;
  const write = (status, detail) => activity('channel.status', { summary: `${wordsFor(status)}${suffix}`, detail });

  /** Call on every state (also when it stays "reconnecting": each retry is a chance to see that the drop lasts). */
  return function note(status, detail, { changed = true, now = Date.now() } = {}) {
    if (status === 'reconnecting') {
      droppedAt ||= now;
      if (dropLogged || now - droppedAt < SHORT_DROP_MS) return;
      dropLogged = true;
      write(status, detail);
      return;
    }
    const shortDrop = status === 'open' && droppedAt > 0 && !dropLogged;
    droppedAt = 0; dropLogged = false;
    if (changed && !shortDrop) write(status, detail);
  };
}
