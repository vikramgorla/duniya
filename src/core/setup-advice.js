// @ts-check
// What would make this server safer and only the owner can do (104): one suggestion each on Overview (brief.js), dismissed
// for good with one tap. None while the server is new: first the owner gets to know it.
import { db } from './db.js';
import { registerBriefSection } from './brief.js';
import { getBackupSettings } from './backup/index.js';
import { listDevices } from './push.js';
import { opsStatus } from './system.js';

const SETTLED_MS = 3 * 86400 * 1000; // from the first account on

/** @type {{ key: string, title: string, href: string, applies: () => boolean }[]} */
const ADVICE = [
  { key: 'advice:backup-copy', href: '#backups', title: 'Backups are only on this server. If it is lost, so are they: also keep a copy on GitHub or S3',
    applies: () => { const s = getBackupSettings(); return !s.github.enabled && !s.s3.enabled; } },
  { key: 'advice:notifications', href: '#settings/owner-assistant', title: 'An alert cannot reach you when WhatsApp is down: turn on notifications on your phone',
    applies: () => !listDevices().length },
  { key: 'advice:helper', href: '#server', title: 'The part that installs system updates is old and cannot renew itself: run “sudo duniya update” once on the server',
    applies: () => { const ops = opsStatus(); return ops.available && ops.helperOutdated && !ops.helperSelfUpdate; } },
];

registerBriefSection('setup', (now) => {
  const first = db.prepare('SELECT MIN(created_at) AS at FROM users').get().at;
  if (!first || now - first < SETTLED_MS) return { lines: [] };
  return { lines: [], suggestions: ADVICE.filter((a) => a.applies()).map(({ key, title, href }) => ({ key, title, action: { href } })) };
});
