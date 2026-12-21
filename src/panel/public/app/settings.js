// Settings screen: every section (tool services, owner assistant, users, sign-in, web access, logging, …). Module of the panel (063).
// ---------- secrets ----------
import { $, S, ago, api, part, ask, can, copyBtn, copyRow, extLink, field, fieldError, gLogo, h, icon, refreshStatus, splitLines, time, toast, toggle, tryApi } from './core.js';
import { browseButton, registrySettingsBox } from './registry.js';
import { channelItems, channelPage } from './channels.js';
import { listDetail } from './listdetail.js';
import { releaseList } from './releases.js';
import { SETTINGS_SECTIONS, SIZE_LABEL, SMALL_MODE_LINK, helpLink, loadModels, modelSelect, openAgent, plural } from './shared.js';
import { behaviourEditor, globRe, markSaved, serverConfig, serverState, toolServiceEditor } from './tool-editor.js';
import { renderUpdates } from './updates.js';
/** Settings → Secrets (062: was its own tab). Redraws itself after a change. */
async function secretsCard() {
  const rows = await api('GET', '/api/secrets');
  const redraw = async () => card.replaceWith(await secretsCard());
  const name = h('input', { placeholder: 'NAME_LIKE_THIS', 'aria-label': 'Secret name' }); const val = h('input', { type: 'password', placeholder: 'value', 'aria-label': 'Secret value' });
  const card = h('div', { class: 'card', style: 'grid-column:1/-1' }, h('h2', {}, 'Secrets'),
    h('p', { class: 'small muted' }, 'Stored encrypted, never shown again. Agents use them as ${NAME}.'),
    rows.length ? h('table', { class: 'stack' }, h('tbody', {}, rows.map((n) => { const v = h('input', { type: 'password', placeholder: 'new value', 'aria-label': `New value for ${n.name}` });
      return h('tr', {}, h('td', { 'data-label': '' }, h('code', {}, n.name), n.usedByAgents ? h('div', { class: 'small muted' }, 'used by an agent') : null),
        h('td', { 'data-label': 'Status' }, h('span', { class: `pill ${n.set ? 'ok' : 'bad'}` }, n.set ? 'set' : 'missing')),
        h('td', { 'data-label': '' }, h('form', { class: 'row nowrap mut', onsubmit: async (e) => { e.preventDefault(); if (await tryApi(() => api('PUT', '/api/secrets', { name: n.name, value: v.value }), v.value ? 'Saved' : 'Removed')) redraw(); } }, v, h('button', { class: 'btn' }, 'Save')))); })))
      : h('p', { class: 'small muted' }, 'No secrets yet. Model keys are added under Models; tool services ask for theirs when you add them.'),
    h('div', { class: 'mut' }, h('label', {}, 'Add a secret'), h('form', { class: 'row', onsubmit: async (e) => { e.preventDefault(); if (await tryApi(() => api('PUT', '/api/secrets', { name: name.value.trim(), value: val.value }), 'Saved')) redraw(); } }, name, val, h('button', { class: 'btn primary' }, 'Add'))));
  return card;
}

/** Redraw only the open section (a change there): never the whole screen, so other edits are kept. */
let reloadPart = () => {};
export const reloadSection = () => reloadPart();
// 2.56: each section loads its own data when it is opened: a slow or failing one never holds up (or hides) the rest
const SECTIONS = {
  'tool-services': () => toolServicesCard(),
  'owner-assistant': () => api('GET', '/api/owner-assistant').then(ownerAssistantCard),
  // 068: chat-wide settings live here, not above the Chats list
  'direct-messages': () => api('GET', '/api/agents').then(directMessagesCard),
  'privacy-notice': () => api('GET', '/api/privacy-notice').then(privacyNoticeCard),
  'photos-voice': () => photosVoiceCard(),
  'sending-pace': () => api('GET', '/api/pace').then(paceCard),
  modules: () => api('GET', '/api/modules').then(modulesCard),
  secrets: () => secretsCard(),
  users: () => Promise.all([api('GET', '/api/users'), api('GET', '/api/invites'), api('GET', '/api/auth/signin').catch(() => null)]).then(([u, i, si]) => usersCard(u, i, si)),
  'sign-in': () => api('GET', '/api/auth/signin').then(signinCard),
  google: () => api('GET', '/api/auth/google').then(googleSetupCard),
  'web-access': () => api('GET', '/api/web').then(webAccessCard),
  assistants: () => api('GET', '/api/assistants').then(assistantsCard),
  password: () => session().then(passwordCard),
  'my-google': () => session().then(myGoogleCard),
  logging: () => api('GET', '/api/logging').then(loggingCard),
  'small-mode': () => smallModeCard(S.status?.server),
  // 073: the whole update story (Overview shows one calm row)
  updates: () => updatesPage(),
  'getting-started': () => (S.checklist ? Promise.resolve(S.checklist) : api('GET', '/api/checklist')).then(checklistCard),
  'whatsapp-helpers': () => h('div', { class: 'card' }, h('h2', {}, 'WhatsApp helpers'), h('p', { class: 'small' }, 'Organizers of any agent can send:'),
    h('ul', { class: 'small' }, h('li', {}, h('code', {}, '!groupid'), ' in a group → replies with its id'), h('li', {}, h('code', {}, '!groups'), ' in a DM → lists all groups'))),
  // 065: what every version brought, newest first (the installed version's own notes)
  // 2.58.1: what media services ask to be credited for (never added to messages)
  credits: () => api('GET', '/api/credits').then((list) => h('div', { class: 'card' }, h('h2', {}, 'Credits'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'GIFs, stickers and pictures agents share come from these services. Messages carry no credit; it is shown here.'),
    list.length ? h('ul', { class: 'small' }, list.map((c) => h('li', {}, h('b', {}, c.service), ` · ${c.credit}`))) : h('p', { class: 'small muted' }, 'No media service has given a credit yet.'))),
  'release-notes': () => api('GET', '/api/releases').then((notes) => h('div', { class: 'card' }, h('h2', {}, 'Release notes'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, `You are running ${notes.running}. What each version brought, newest first.`), releaseList(notes.versions, { open: 1 }))),
};
/** The signed-in user as the server has it now (a link or password change shows at once). */
const session = () => api('GET', '/api/session').then((r) => { if (r?.user) { S.user = r.user; S.google = !!r.google; } return S.user; });
/** Who sees a section (the server checks again). */
const SHOWN = { secrets: () => can('admin'), users: () => can('owner'), 'sign-in': () => can('owner'), google: () => can('owner'), 'web-access': () => can('owner'),
  updates: () => can('owner'), 'getting-started': () => can('admin'), 'my-google': () => !!(S.google || S.user?.google) };

export async function renderSettings() {
  // 064: grouped sections (icon · name · one line) → the section's page; two panes on wide screens, list → page on phones
  const title = Object.fromEntries(SETTINGS_SECTIONS.map(([id, t]) => [id, t]));
  const by = Object.fromEntries(Object.keys(SECTIONS).filter((id) => SHOWN[id]?.() ?? true).map((id) => [id, () => { const p = part(SECTIONS[id], title[id]); reloadPart = p.reload; return p; }]));
  // 075: Channels first — one row per channel this server has, each with its page
  const channels = channelItems(S.status);
  for (const c of channels) by[c.id] = () => channelPage(c.id);
  $('#main').replaceChildren(listDetail({ screen: 'settings', title: 'Settings', page: (id) => by[id]?.(),
    groups: [{ title: 'Channels', items: channels }, ...SETTINGS_GROUPS.map(([g, ids]) => ({ title: g, items: ids.filter((id) => by[id]).map((id) => ({ id, name: title[id], sub: SECTION_SUB[id], mark: h('span', { class: `lmark ${SECTION_ICON[id][1]}`, 'aria-hidden': 'true' }, icon(SECTION_ICON[id][0])) })) }))] }));
}
function directMessagesCard(agents) {
  return h('div', { class: 'card' }, h('h2', {}, 'Chats & direct messages'),
    field('Default agent for direct messages', h('select', { disabled: !can('admin'), onchange: (e) => tryApi(() => api('POST', '/api/settings', { defaultDmAgent: e.target.value }), 'Saved') },
      h('option', { value: '' }, 'The first agent that accepts the sender'), agents.filter((b) => !b.builtin).map((b) => h('option', { value: b.id, selected: S.status?.settings?.defaultDmAgent === b.id }, b.name))), 'For direct messages without a trigger.'),
    field('When a chat is switched on, load its last', h('select', { disabled: !can('admin'), onchange: (e) => tryApi(async () => { await api('POST', '/api/settings', { historyLoadCount: Number(e.target.value) }); refreshStatus(); }, 'Saved') },
      [0, 25, 50, 100, 200].map((n) => h('option', { value: n, selected: Number(S.status?.settings?.historyLoadCount ?? 50) === n }, n ? `${n} messages` : 'Nothing'))), 'Asked from your phone, which must be online.'));
}
function passwordCard(me) {
  const cur = h('input', { type: 'password', placeholder: 'current', autocomplete: 'current-password' });
  const next = h('input', { type: 'password', placeholder: 'new (12+ characters)', autocomplete: 'new-password' });
  return h('div', { class: 'card' }, h('h2', {}, me.hasPassword ? 'Your password' : 'Add a password'),
    me.hasPassword ? [cur, h('div', { style: 'height:8px' })] : h('p', { class: 'small muted', style: 'margin-top:0' }, 'You sign in with Google. A password is a fallback for when Google sign-in is off.'), next,
    h('button', { class: 'btn primary', style: 'margin-top:10px', onclick: () => tryApi(async () => { await api('POST', '/api/password', { current: cur.value, next: next.value }); reloadSection(); }, me.hasPassword ? 'Password changed' : 'Password added') }, me.hasPassword ? 'Change password' : 'Add password'));
}
function checklistCard(checklist) {
  return h('div', { class: 'card' }, h('h2', {}, 'Getting started'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, checklist.complete ? `All ${checklist.total} steps are done.` : checklist.dismissed ? `Hidden from Overview, ${checklist.done} of ${checklist.total} steps done.` : `On Overview, ${checklist.done} of ${checklist.total} steps done.`),
    checklist.dismissed && !checklist.complete ? h('button', { class: 'btn', onclick: () => tryApi(async () => { S.checklist = await api('PUT', '/api/checklist', { dismissed: false }); location.hash = 'overview'; }) }, 'Show on Overview again') : null);
}
const SETTINGS_GROUPS = [['Agents & chats', ['tool-services', 'owner-assistant', 'direct-messages', 'privacy-notice', 'photos-voice', 'sending-pace', 'modules']],
  ['People & sign-in', ['users', 'sign-in', 'google', 'assistants', 'password', 'my-google']], ['Server', ['updates', 'web-access', 'secrets', 'logging', 'small-mode']],
  ['Help', ['getting-started', 'whatsapp-helpers', 'release-notes', 'credits']]];
const SECTION_ICON = { 'tool-services': ['models', 'c4'], 'owner-assistant': ['agents', 'c5'], 'direct-messages': ['chats', 'c3'], 'privacy-notice': ['shield', 'c3'], 'photos-voice': ['image', 'c2'], 'sending-pace': ['pending', 'c1'], modules: ['people', 'c2'],
  users: ['people', 'c4'], 'sign-in': ['lock', 'c0'], google: ['globe', 'c4'], assistants: ['agents', 'c1'], password: ['secrets', 'c0'], 'my-google': ['people', 'c0'],
  'web-access': ['globe', 'c3'], secrets: ['secrets', 'c1'], logging: ['activity', 'c0'], 'small-mode': ['server', 'c0'], updates: ['refresh', 'c5'], 'getting-started': ['overview', 'c5'], 'whatsapp-helpers': ['chats', 'c0'], 'release-notes': ['notes', 'c2'], credits: ['image', 'c2'] };
const SECTION_SUB = { 'tool-services': 'Tools every agent can use', 'owner-assistant': 'Your own chat, morning brief, alerts, weekly summary', 'direct-messages': 'Direct messages, earlier messages',
  'privacy-notice': 'What groups are told', 'photos-voice': 'Pictures, voice notes, speech', 'sending-pace': 'Read receipts, typing, new chats a day', modules: 'Events, orders and payments', users: 'Who can use this panel', 'sign-in': 'Passwords or Google only',
  google: 'Google sign-in client', assistants: 'ChatGPT, Claude and other MCP clients', password: 'Change your password', 'my-google': 'Link your Google account',
  'web-access': 'Domain, HTTPS, who may open the panel', secrets: 'Keys and tokens', logging: 'What is recorded, for how long', 'small-mode': 'Heavier features on a small server', updates: 'Version, automatic updates, last update',
  'getting-started': 'The first-run guide', 'whatsapp-helpers': 'Commands in WhatsApp', 'release-notes': "What's new in each version", credits: 'Who made the GIFs and pictures agents share' };

/** Settings → Updates (073): the status line and actions come from updates.js (which also draws Overview's one row);
 *  the last update with its backup, the settings and Restart service are only here. */
function updatesPage() { const box = h('div', {}); renderUpdates(box, { page: updatesCard }); return box; }
function updatesCard(u, { line, check, reviewBtn, updateBtn, docker }) {
  const st = u.status || {}; const d = u.decision; const lr = st.lastResult; const rb = u.rolledBack;
  const mode = h('select', {}, ['auto', 'notify', 'off'].map((m) => h('option', { value: m, selected: u.settings.mode === m }, { auto: 'Install automatically (default)', notify: 'Notify me', off: 'Off' }[m])));
  const channel = h('select', {}, ['stable', 'main'].map((m) => h('option', { value: m, selected: u.settings.channel === m }, m === 'stable' ? 'Stable releases' : 'Latest (main)')));
  const at = h('input', { type: 'time', value: u.settings.at, step: 60 });
  const keep = h('input', { type: 'number', min: 1, max: 20, value: u.settings.keepPreUpdate ?? 3 });
  // 085: each setting saves at once (one save model), with labels instead of a sentence with a field inside it
  const saveSettings = () => tryApi(() => api('PUT', '/api/updates/settings', { mode: mode.value, channel: channel.value, at: at.value, keepPreUpdate: Number(keep.value) }), 'Saved');
  for (const x of [mode, channel, at, keep]) x.addEventListener('change', saveSettings);
  const notes = d ? h('div', { class: 'small', style: 'margin-top:4px' }, d.steps.map((x) => `v${x.version}: ${x.title}`).join(' · '),
    d.snoozedUntil ? h('div', { class: 'muted' }, `Reminder snoozed until ${time(d.snoozedUntil)}`) : d.dismissed ? h('div', { class: 'muted' }, 'Dismissed: no more reminders for this release') : null)
    : st.available && st.notes?.length ? h('div', { class: 'small', style: 'margin-top:4px' }, `${plural(st.notes.length, 'release')} · newest: ${st.notes[0].title}`) : null;
  return h('div', { class: 'card' }, h('h2', {}, 'Updates'),
    docker ? h('div', { class: 'note' }, 'Docker install: update with  docker compose pull && docker compose up -d') : null,
    h('div', { class: 'upd-main' }, line, notes),
    rb ? h('div', { class: 'note bad' }, h('b', {}, rb.ok ? 'Rolled back. ' : 'Not rolled back. '), rb.text, ` (${time(rb.at)})`) // 095: instead of "Last update", which it undid
      : lr ? h('p', { class: 'small muted' }, lr.ok ? `Last update: ${lr.from ? `${lr.from} → ` : ''}${lr.target} on ${time(lr.at)}${lr.backup ? ` · backup ${lr.backup}` : ''}` : `Last update failed on ${time(lr.at)}; the previous version kept running.${lr.why ? ` ${lr.why}` : ''}`) : null,
    h('div', { class: 'row', style: 'margin-top:8px' }, reviewBtn, updateBtn, h('button', { class: 'btn small', onclick: check }, 'Check now'), h('a', { class: 'btn small ghost', href: '#settings/release-notes' }, 'Release notes')),
    h('div', { class: 'sblock' }, h('h3', {}, 'Settings'),
      h('div', { class: 'grid2' }, field('New versions', mode, 'Breaking releases always wait for your OK.'), field('Releases', channel), field('Install at', at), field('Backups before an update, keep', keep)),
      u.backup ? null : h('p', { class: 'small muted' }, 'No backup is made before an update until a backup passphrase is set. ', h('a', { href: '#backups' }, 'Backups'))),
    sourceBlock(u.source),
    h('div', { class: 'sblock' }, h('button', { class: 'btn small', onclick: async () => (await ask({ title: 'Restart the service?', text: 'Agents pause for a few seconds; the page reloads by itself.', ok: 'Restart service', danger: true })) && api('POST', '/api/system/restart').catch(() => {}).then(() => { toast('Restarting…'); setTimeout(() => location.reload(), 6000); }) }, 'Restart service')));
}

/** 084: where updates come from (the checkout's git source): the project, a fork or another repository; changeable. */
function sourceBlock(src) {
  if (!src) return null;
  const input = h('input', { value: src.repo || '', placeholder: 'owner/name', 'aria-label': 'Update source (owner/name or GitHub address)', style: 'max-width:340px', autocomplete: 'off', spellcheck: 'false' });
  const where = src.repo ? extLink(`https://github.com/${src.repo}`, src.repo, '') : h('code', {}, src.url || 'unknown');
  const save = async (repo) => {
    if (!repo || repo === src.repo) return;
    if (!await ask({ title: `Update from ${repo}?`, text: `Future updates install the releases of ${repo} instead of ${src.repo || src.url}. Its releases are read first; nothing changes if that fails.`, ok: 'Change source' })) return;
    if (await tryApi(() => api('PUT', '/api/updates/source', { repo }), `Updates now come from ${repo}`)) reloadSection();
  };
  return h('div', { class: 'sblock' }, h('h3', {}, 'Update source'),
    h('p', { class: 'small' }, 'Updates come from ', where, src.official ? ' (the project).' : ` · not the project (${src.project}).`),
    h('div', { class: 'row', style: 'margin-top:8px' }, input, h('button', { class: 'btn', onclick: () => save(input.value.trim()) }, 'Change'),
      src.official ? null : h('button', { class: 'btn ghost', onclick: () => save(src.project) }, 'Use the project')),
    h('p', { class: 'small muted' }, 'A fork or another repository, as owner/name. ', helpLink('backups-and-updates.md#updates', 'Help: update source')));
}

// ---------- Settings → Server: Small server mode (055), one switch for heavier features on a small server ----------
function smallModeCard(sv) {
  if (!sv) return null;
  const on = !!sv.smallMode;
  const small = sv.size === 'small';
  const ram = sv.effectiveMb >= 1024 ? `${(sv.effectiveMb / 1024).toFixed(1)} GB` : `${sv.effectiveMb} MB`;
  const flip = (v) => tryApi(async () => { await api('PUT', '/api/server/small-mode', { enabled: v }); S.status = await api('GET', '/api/status'); reloadSection(); }, v ? 'Small server mode on' : 'Small server mode off');
  return h('div', { class: 'card', id: 'small-mode' }, h('h2', {}, 'Server size'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, `${SIZE_LABEL[sv.size]}: ${ram} memory, ${sv.cpus} CPU${sv.cpus > 1 ? 's' : ''}.`),
    h('label', { class: 'inline' }, toggle(on, flip, !can('owner')), h('b', {}, 'Small server mode: allow heavier features on this server')),
    h('div', { class: 'small', style: 'margin-top:6px' }, 'On a small server (under 2 GB or 1 CPU), allows on-server speech, local tool services and agent apps (Claude Code, Codex, GitHub Copilot) anyway. Caveats: slower; one job at a time, at most 2 local tool services and one agent app at a time; they start only when enough memory is free and are stopped when memory gets tight (the agent then answers without them, or with the next model).'),
    !small ? h('div', { class: 'small muted', style: 'margin-top:6px' }, 'This server is not small: everything is available, the switch changes nothing here.') : null,
    !can('owner') ? h('div', { class: 'small muted', style: 'margin-top:6px' }, 'Only the owner can change this.') : null);
}

// ---------- Settings → Owner assistant (044): link your WhatsApp number; 059: the rest is its agent editor ----------
function ownerAssistantCard(o) {
  const l = o.link;
  const box = h('div', {});
  const reload = () => reloadSection();
  const sendTo = o.sendTo.length ? o.sendTo.map((n) => `+${n.phone}`).join(' or ') : 'an agent number';
  let state;
  if (l.status === 'linked') {
    state = [h('div', { class: 'note ok' }, `✓ Linked +${l.phone}. Message ${sendTo} from this phone to ask about your chats.`),
      h('button', { class: 'btn small danger', onclick: async () => (await ask({ title: `Unlink +${l.phone}?`, text: 'The owner assistant stops answering this number.', ok: 'Unlink', danger: true })) && tryApi(async () => { await api('DELETE', '/api/owner-assistant/link'); reload(); }, 'Unlinked') }, 'Unlink')];
  } else if (l.status === 'pending') {
    state = [h('div', { class: 'note warn' }, `Linked +${l.phone}? Confirm only if this is your phone.`),
      h('div', { class: 'row', style: 'gap:8px' },
        h('button', { class: 'btn primary', onclick: () => tryApi(async () => { await api('POST', '/api/owner-assistant/link/confirm'); reload(); }, 'Linked') }, `Yes, link +${l.phone}`),
        h('button', { class: 'btn danger', onclick: () => tryApi(async () => { await api('DELETE', '/api/owner-assistant/link'); reload(); }, 'Cancelled') }, 'Not me'))];
  } else if (l.status === 'code') {
    state = [h('div', { class: 'note' }, `A code is waiting (valid until ${new Date(l.expiresAt).toLocaleTimeString()}). Send it from WhatsApp, then press Check.`),
      h('div', { class: 'row', style: 'gap:8px' }, h('button', { class: 'btn', onclick: reload }, 'Check'), h('button', { class: 'btn', onclick: () => newCode() }, 'New code'))];
  } else {
    state = [h('p', { class: 'small' }, 'Not linked yet.'), h('button', { class: 'btn primary', onclick: () => newCode() }, 'Link my WhatsApp')];
  }
  async function newCode() {
    const r = await tryApi(() => api('POST', '/api/owner-assistant/link'));
    if (!r) return;
    box.replaceChildren(h('div', { class: 'note' }, h('div', {}, `From your own phone, send this message to ${sendTo} on WhatsApp (valid 10 minutes):`), copyRow(r.message)),
      h('button', { class: 'btn', onclick: reload }, 'I sent it — check'));
  }
  return h('div', { class: 'card' }, h('h2', {}, 'Owner assistant'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Your own agent in your WhatsApp chat and in Ask. Changes always need your confirm.'),
    h('p', { class: 'small muted' }, o.role === 'viewer' ? 'Your account is read-only: the assistant can look things up for you but not change anything or read messages.' : o.role === 'admin' ? 'As an admin, the assistant can do what you can do in the panel, except owner-only settings.' : 'As an owner, the assistant can do everything you can do here; tools that need keys or passwords stay in the panel.'),
    state, box,
    h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn', onclick: () => openAgent(o.agent) }, 'Character, tools, voice, schedules & alerts →')),
    o.role === 'owner' ? lazySlot(() => import('./push.js').then((m) => m.pushBlock())) : null,
    o.role !== 'viewer' ? lazySlot(() => import('./owner-brief.js').then((m) => m.briefBlock())) : null,
    o.links?.length ? h('details', { style: 'margin-top:10px' }, h('summary', { class: 'small', style: 'cursor:pointer' }, `Linked people (${o.links.length})`),
      h('ul', { class: 'small' }, o.links.map((x) => h('li', {}, `${x.username} · +${x.phone} `, h('button', { class: 'btn small danger', onclick: async () => (await ask({ title: `Unlink ${x.username} (+${x.phone})?`, text: 'The owner assistant stops answering this number.', ok: 'Unlink', danger: true })) && tryApi(async () => { await api('DELETE', `/api/owner-assistant/links/${x.userId}`); reload(); }, 'Unlinked') }, 'Unlink'))))) : null);
}
/** A block with its own module, loaded with it: Notifications (102), Morning brief (090). */
function lazySlot(load) {
  const slot = h('div', {});
  load().then((el) => slot.replaceChildren(el)).catch(() => {});
  return slot;
}
// ---------- Settings → Privacy notice (044) ----------
function privacyNoticeCard(n) {
  const text = h('textarea', { value: n.text, maxlength: 500, style: 'min-height:70px', 'aria-label': 'Group notice', disabled: !can('admin') });
  const dmText = h('textarea', { value: n.dmText, maxlength: 500, style: 'min-height:56px', 'aria-label': 'Direct message notice', disabled: !can('admin') });
  const save = (body, msg) => tryApi(() => api('PUT', '/api/privacy-notice', body), msg); // a switch or the texts: nothing else redraws
  return h('div', { class: 'card' }, h('h2', {}, 'Privacy notice'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Posted once when a group is switched on. A group can opt out on its chat page.'),
    h('div', { class: 'row', style: 'gap:10px' }, h('label', { class: 'inline' }, toggle(n.enabled, (v) => save({ enabled: v }, v ? 'Notice on' : 'Notice off')), 'Post in groups when switched on')),
    field('Group notice', text),
    h('div', { class: 'row', style: 'gap:10px;margin-top:10px' }, h('label', { class: 'inline' }, toggle(n.dmFirstReply, (v) => save({ dmFirstReply: v }, 'Saved')), 'Direct messages: add a line to the agent’s first reply, once per person')),
    field('Direct-message line', dmText),
    can('admin') ? h('button', { class: 'btn primary', style: 'margin-top:10px', onclick: () => save({ text: text.value, dmText: dmText.value }, 'Notice saved') }, 'Save texts') : null);
}

// ---------- Settings → Photos & voice (043): fallback model, pictures, voice, on-server speech engines ----------
let mediaTimer = null;
async function photosVoiceCard() {
  const [m, models] = await Promise.all([api('GET', '/api/media'), loadModels().catch(() => ({ models: [] }))]);
  const card = h('div', { class: 'card', id: 'photos-voice' });
  const st = m.settings;
  const save = (patch, ok = 'Saved') => tryApi(async () => { await api('PUT', '/api/media/settings', patch); redraw(); }, ok);
  async function redraw() { const next = await photosVoiceCard().catch(() => null); if (next && card.isConnected) card.replaceWith(next); }
  const fb = modelSelect(models, st.visionFallback || '', { autoLabel: 'None — say “I can’t see photos”', disabled: !can('admin') });
  fb.querySelector('option[value="auto"]').value = '';
  const imgChoices = m.providers.filter((r) => r.creates && r.imageModel).map((r) => [`${r.id}:${r.imageModel}`, `${r.name} · ${r.imageModel}`]);
  const img = h('select', { disabled: !can('admin'), 'aria-label': 'Image model' }, h('option', { value: '' }, 'Automatic'), imgChoices.map(([v, l]) => h('option', { value: v, selected: st.imageModel === v }, l)),
    st.imageModel && !imgChoices.some(([v]) => v === st.imageModel) ? h('option', { value: st.imageModel, selected: true }, `${st.imageModel} (not available)`) : null);
  const priceRef = st.imageModel || imgChoices[0]?.[0] || '';
  const price = h('input', { type: 'number', 'aria-label': 'Price per picture (USD)', min: '0', step: '0.001', placeholder: 'USD per picture', value: priceRef && st.imagePrices[priceRef] != null ? st.imagePrices[priceRef] : '', style: 'max-width:160px', disabled: !can('admin') || !priceRef });
  const voice = h('select', { 'aria-label': 'Voice', disabled: !can('admin') }, m.voices.map((v) => h('option', { value: v, selected: st.voice === v }, v)));
  const maxMin = h('input', { type: 'number', 'aria-label': 'Longest voice note (minutes)', min: '1', max: '30', value: Math.round(st.maxVoiceSeconds / 60), style: 'max-width:90px', disabled: !can('admin') });
  // On-server engines
  const allowed = m.localAllowed?.ok;
  const engines = Object.entries(m.local.engines);
  const installing = engines.some(([, e]) => e.installing);
  clearTimeout(mediaTimer);
  if (installing) mediaTimer = setTimeout(() => { if (S.tab === 'settings') redraw(); }, 3000);
  const useKey = { stt: 'listen', tts: 'speak' };
  const engineRow = ([kind, e]) => {
    const on = !!st.local[useKey[kind]];
    const state = e.installing ? h('span', { class: 'small' }, h('span', { class: 'spinner' }), ` ${e.installing.step}… started ${ago(e.installing.startedAt)} ago`)
      : e.error ? h('span', { class: 'pill bad' }, 'Install failed') : e.installed ? h('span', { class: `pill ${on ? 'ok' : ''}` }, on ? '✓ In use' : 'Installed, not in use') : h('span', { class: 'pill' }, 'Not installed');
    return h('div', { class: 'number-card' },
      h('div', { class: 'row spread' }, h('b', {}, e.label), state),
      h('div', { class: 'small muted', style: 'margin-top:4px' }, `Download about ${e.downloadMb} MB · ${e.diskMb} MB of disk · about ${e.ramMb} MB of memory while it works (only then).`),
      e.error ? h('div', { class: 'note bad' }, e.error) : null,
      kind === 'tts' && !m.local.ffmpeg ? h('div', { class: 'note warn' }, 'Needs ffmpeg on the server to make WhatsApp voice notes. Update the app with the installer (it adds ffmpeg), or run: sudo apt install ffmpeg') : null,
      can('owner') ? h('div', { class: 'row', style: 'margin-top:8px' },
        !e.installed && !e.installing ? h('button', { class: 'btn small', disabled: !allowed || !m.local.supported, onclick: () => tryApi(async () => { await api('POST', `/api/media/local/${kind}/install`); redraw(); }, 'Download started') }, e.error ? 'Try again' : 'Download') : null,
        e.installed ? h('label', { class: 'inline' }, toggle(on, (v) => save({ local: { [useKey[kind]]: v } }, v ? 'On' : 'Off'), !allowed), 'Use it') : null,
        e.installed ? h('button', { class: 'btn small danger mut', onclick: async () => (await ask({ title: `Remove ${e.label}?`, text: 'Agents stop using it; you can download it again later.', ok: 'Remove', danger: true })) && tryApi(async () => { await api('DELETE', `/api/media/local/${kind}`); redraw(); }, 'Removed') }, 'Remove') : null) : null);
  };
  card.append(h('h2', {}, 'Photos & voice'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Server-wide; each agent chooses on its own page. What providers can do: ', h('a', { href: '#models' }, 'Models'), '.'),
    field('When an agent’s model can’t see photos, use', fb, 'A model that sees images (Claude, GPT, many OpenRouter models). Without one, the agent says kindly that it can’t look at photos.'),
    imgChoices.length ? [field('Pictures are made with', img), field(`Price per picture${priceRef ? ` (${priceRef})` : ''}`, price, 'Optional, for Usage and spending caps when the provider does not report a cost (OpenRouter does).')] : h('p', { class: 'small muted' }, 'No connected provider can create pictures (an OpenAI key with image models, or OpenRouter).'),
    h('div', { class: 'row' }, field('Voice for spoken replies (OpenAI)', voice), field('Longest voice note (minutes)', maxMin)),
    can('admin') ? h('button', { class: 'btn primary', style: 'margin-top:10px', onclick: () => {
      const patch = { visionFallback: fb.value, imageModel: img.value, voice: voice.value, maxVoiceSeconds: Math.max(10, Math.round(Number(maxMin.value || 5) * 60)) };
      if (priceRef) patch.imagePrices = { ...st.imagePrices, [img.value || priceRef]: price.value };
      save(patch);
    } }, 'Save') : null,
    h('h3', { style: 'margin:18px 0 6px' }, 'On-server speech'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Free, private, slower: listening and speaking on this server, without a provider.'),
    !m.local.supported ? h('div', { class: 'note warn' }, `On-server speech runs on Linux (x64 or arm64); this server is ${m.local.platform}.`) : null,
    m.server?.effectiveMb < 2048 && m.local.supported ? h('div', { class: 'note' },
      h('b', {}, `Small server mode is ${S.status?.server?.smallMode ? 'on' : 'off'}. `), 'On a server with about 1 GB of memory, on-server speech runs only with ', SMALL_MODE_LINK(),
      ': one voice note at a time, slow, only the smallest models. A provider (OpenAI or OpenRouter) is faster and safer on small servers.') : null,
    !allowed ? h('div', { class: 'note warn' }, m.localAllowed.reason) : m.server?.size !== 'large' ? h('div', { class: 'note' }, `Each engine needs about 300–400 MB of free memory while it works; this server has ${m.server.availableMb} MB free now. If memory is short at that moment, the provider is used or the agent asks for text.`) : null,
    engines.map(engineRow));
  return card;
}

// ---------- Settings → Tool services (035): MCP servers every agent can use ----------
async function toolServicesCard() {
  const [list, conns, locals, reg] = await Promise.all([api('GET', '/api/tool-services'), api('GET', '/api/tool-services/connections').catch(() => []), api('GET', '/api/tool-services/local').catch(() => []),
    api('GET', '/api/tool-services/registry/settings').catch(() => null)]);
  const isOwner = S.user?.role === 'owner';
  const items = list.map((g) => ({ s: serverState(g.name, g.config), g }));
  // 094: what each service can share comes later (it asks the services): only the How it uses it cards update then
  const media = {};
  const bhSlot = (it) => {
    const box = h('div', {});
    it.fillBh = () => box.replaceChildren(behaviourEditor(it.s.behaviour, { media: media[it.s.key] || '', open: !!it.open, onToggle: (o) => { it.open = o; } }));
    it.fillBh();
    return box;
  };
  api('GET', '/api/tool-services/media').then((m) => { Object.assign(media, m); for (const it of items) if (media[it.s.key]) it.fillBh?.(); }).catch(() => {});
  const box = h('div', {});
  const card = h('div', { class: 'card', style: 'grid-column:1/-1' }, h('h2', {}, 'Tool services for all agents'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Every agent can use these; each agent can switch one off. Ticks are the defaults per role.'),
    box);
  const defaultsRules = (s) => ({
    has: (role, name) => (s.defaults[role] || []).some((x) => globRe(x).test(name)),
    write: (role, names, tools) => { s.defaults[role] = names.length === tools.length ? ['*'] : names; },
  });
  const sum = (s, role) => { const d = s.defaults[role] || []; return !d.length ? 'none' : d.includes('*') ? 'all tools' : d.join(', '); };
  async function saveOne(it) {
    if (!it.s.key) { toast('Give the tool service a name first'); return false; }
    try {
      const r = await api('PUT', `/api/tool-services/${encodeURIComponent(it.s.key)}`, { ...serverConfig(it.s), defaults: it.s.defaults });
      it.g = r; markSaved(it.s); toast(`Saved ${it.s.key}`); draw(); return true;
    } catch (e) { return fieldError(e); }
  }
  async function removeOne(it) {
    if (it.s.isNew) { items.splice(items.indexOf(it), 1); return draw(); }
    const n = it.g?.agents?.using?.length || 0;
    if (!await ask({ title: `Remove ${it.s.key} from all agents?`, text: `${n} agent${n === 1 ? '' : 's'} lose its tools right away and its sign-ins are deleted.`, ok: 'Remove tool service', danger: true })) return;
    if (await tryApi(() => api('DELETE', `/api/tool-services/${encodeURIComponent(it.s.key)}`), 'Removed')) { items.splice(items.indexOf(it), 1); draw(); }
  }
  function draw() {
    box.replaceChildren(
      items.length ? null : h('p', { class: 'small muted' }, 'No tool services for all agents yet.'),
      ...items.map((it) => {
        const g = it.g;
        const status = g ? h('div', { class: 'row small', style: 'margin:6px 0' },
          h('span', { class: 'pill ok' }, `used by ${g.agents.using.length} agent${g.agents.using.length === 1 ? '' : 's'}`),
          g.agents.optedOut.length ? h('span', { class: 'pill' }, `switched off in ${g.agents.optedOut.join(', ')}`) : null,
          g.agents.replacedBy.length ? h('span', { class: 'pill warn' }, `replaced by own service in ${g.agents.replacedBy.join(', ')}`) : null,
          g.needs?.length ? h('span', { class: 'pill warn' }, `set in Settings → Secrets: ${g.needs.join(', ')}`) : null,
          g.credit ? h('span', { class: 'pill' }, `Credit: ${g.credit}`) : null) : null; // 2.58.1: shown here, never in messages
        const canEdit = can('admin') && (isOwner || it.s.savedType !== 'local');
        const extra = h('div', {}, status,
          h('div', { class: 'small muted' }, `Defaults: organizers ${sum(it.s, 'organizer')}; participants ${sum(it.s, 'participant')}. Discover tools to change them.`),
          canEdit ? h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn small primary', onclick: () => saveOne(it) }, it.s.isNew ? 'Add for all agents' : 'Save')) : null);
        const risk = { get: (n) => it.s.behaviour.tools?.[n], set: (n, v) => { const t = { ...(it.s.behaviour.tools || {}) }; if (v === 'auto') delete t[n]; else t[n] = v; it.s.behaviour.tools = t; } };
        return toolServiceEditor(it.s, { base: '/api/tool-services', conns, locals, isOwner, save: () => saveOne(it), saveHint: 'Save to connect', rules: defaultsRules(it.s), risk,
          redraw: draw, remove: () => removeOne(it), keyLocked: !it.s.isNew, extra,
          top: bhSlot(it) }); // 094: how every agent uses it unless an agent says otherwise
      }),
      can('admin') ? h('div', { class: 'row', style: 'margin-top:8px' }, browseButton({ target: 'all', targetName: 'all agents', onAdded: () => reloadSection() }, reg),
        h('button', { class: 'btn small mut', onclick: () => { items.push({ s: serverState('', {}), g: null }); draw(); } }, '+ Add tool service for all agents')) : null,
      reg ? registrySettingsBox(reg) : null);
  }
  draw();
  return card;
}

// ---------- Connected AI assistants (017) ----------
function copyButton(text) {
  return h('button', { class: 'btn', type: 'button', onclick: async (e) => {
    try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied ✓'; setTimeout(() => { e.target.textContent = 'Copy'; }, 1500); } catch { toast('Select the address and copy it'); }
  } }, 'Copy');
}
function assistantsCard(a) {
  const url = h('input', { value: a.mcpUrl, readonly: true, 'aria-label': 'Address for AI assistants', onfocus: (e) => e.target.select() });
  const steps = (title, items) => h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:600;margin:10px 0 4px' }, title), h('ol', { class: 'small', style: 'margin:6px 0 0;padding-left:20px' }, items.map((x) => h('li', { style: 'margin:3px 0' }, x))));
  const others = a.grants.some((g) => g.userId !== a.you);
  const revoke = async (g) => (await ask({ title: `Disconnect ${g.clientName}${g.userId !== a.you ? ` (${g.username})` : ''}?`, text: 'It stops working right away. You can connect it again later.', ok: 'Disconnect', danger: true }))
    && tryApi(async () => { await api('DELETE', `/api/assistants/${g.userId}/${encodeURIComponent(g.clientId)}`); reloadSection(); }, 'Disconnected');
  return h('div', { class: 'card', style: 'grid-column:1/-1' }, h('h2', {}, 'Connected AI assistants'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Manage this app by chatting with ChatGPT or Claude. They sign in as you.'),
    a.https ? null : h('div', { class: 'note warn' }, 'This address only works on this network. ChatGPT and Claude need the public https address of this app: set up internet access first (Caddy or Cloudflare, see the install guide), then open the panel at that address and come back here.'),
    h('label', {}, 'Address to paste in your assistant'), h('div', { class: 'row nowrap' }, url, copyButton(a.mcpUrl)),
    steps('ChatGPT', ['In ChatGPT open Settings → Apps & Connectors → Advanced settings and turn on Developer mode.', 'Go back to Apps & Connectors and click Create. Name it “Duniya”, paste the address above as the MCP server URL, choose OAuth, and click Create.', 'A Duniya page opens: sign in if asked, check what it may do, and click Approve.', 'In a new chat, turn on the Duniya connector (+ → Developer mode) and ask away.']),
    steps('Claude', ['In Claude open Settings → Connectors and click Add custom connector.', 'Name it “Duniya”, paste the address above as the remote MCP server URL, and click Add.', 'Click Connect. A Duniya page opens: sign in if asked, check what it may do, and click Approve.']),
    h('div', { class: 'note' }, h('b', {}, `With your ${S.user.role} account an assistant can: `), a.abilities.join('. '), '. ',
      S.user.role === 'viewer' ? '' : 'Risky actions (deleting an agent, erasing memory, changing secrets or users, restoring a backup, updates, restarts) always ask for a second confirmation.'),
    h('h3', {}, 'Connected'),
    a.grants.length ? h('table', { class: 'stack' }, h('tbody', {}, a.grants.map((g) => h('tr', {},
      h('td', { 'data-label': '' }, h('b', {}, g.clientName), g.redirectHost ? h('div', { class: 'small muted' }, g.redirectHost) : null),
      others ? h('td', { 'data-label': 'User' }, g.username, ' ', h('span', { class: 'pill' }, g.role)) : null,
      h('td', { class: 'small muted', 'data-label': '' }, `connected ${ago(g.connectedAt)} ago`, h('br'), g.lastUsedAt ? `last used ${ago(g.lastUsedAt)} ago` : 'not used yet'),
      h('td', { style: 'text-align:right', 'data-label': '' }, h('button', { class: 'btn small danger', onclick: () => revoke(g) }, 'Disconnect'))))))
      : h('p', { class: 'small muted' }, 'No AI assistants connected yet. Follow the steps above; it takes about a minute.'));
}

function myGoogleCard(me) {
  return h('div', { class: 'card' }, h('div', { class: 'row spread' }, h('h2', {}, 'Your Google account'), h('span', { class: `pill ${me.google ? 'ok' : ''}` }, me.google ? 'linked' : 'not linked')),
    me.google
      ? [h('p', { class: 'small muted', style: 'margin-top:0' }, 'You can use “Sign in with Google” on the sign-in page.'),
        me.hasPassword ? h('button', { class: 'btn small danger', onclick: async () => (await ask({ title: 'Unlink your Google account?', text: 'You then sign in with your password only.', ok: 'Unlink Google', danger: true })) && tryApi(async () => { await api('DELETE', '/api/me/google'); reloadSection(); }, 'Unlinked') }, 'Unlink')
          : h('p', { class: 'small muted' }, 'To unlink Google, add a password first.')]
      : [h('p', { class: 'small muted', style: 'margin-top:0' }, 'Link your Google account to sign in with one click instead of your password.'),
        h('a', { class: 'btn google', href: '/auth/google/start?mode=link' }, gLogo(), 'Link my Google account')]);
}

function inviteMessage(i, panelUrl) {
  const until = new Date(i.expiresAt).toLocaleDateString([], { day: 'numeric', month: 'long' });
  return `Hi! You're invited to the Duniya admin panel as ${i.role}.\n\nOpen ${panelUrl} and choose “Sign in with Google” with ${i.email}.\nThe invite is valid until ${until}.`;
}

/** 028: owner switch "Only allow Sign in with Google". */
function signinCard(st) {
  const busy = h('span', { class: 'small muted' });
  const set = async (v) => {
    if (v && !await ask({ title: 'Switch off password sign-in?', text: `Everyone must use Sign in with Google from now on.${st.withoutGoogle.length ? `\n\nThese accounts have no Google link and can no longer sign in: ${st.withoutGoogle.join(', ')}.` : ''}\n\nIf Google ever stops working, run “sudo duniya enable-password-login” on the server.`, ok: 'Switch off passwords', danger: true })) return reloadSection();
    await tryApi(() => api('PUT', '/api/auth/signin', { googleOnly: v }), v ? 'Only Google sign-in from now on' : 'Password sign-in is back on');
    reloadSection();
  };
  const sw = toggle(st.on, set, !st.on && !st.canEnable);
  return h('div', { class: 'card' }, h('div', { class: 'row spread' }, h('h2', { style: 'margin:0' }, 'Sign-in'),
    h('span', { class: `pill ${st.active ? 'ok' : ''}` }, st.active ? 'Google only' : 'Google and password')),
    h('p', { class: 'small muted' }, 'Turn off passwords so the panel can only be opened with a Google account you approved. Invites keep working.'),
    h('label', { class: 'inline' }, sw, 'Only allow Sign in with Google'), busy,
    !st.on && !st.canEnable ? h('div', { class: 'note', style: 'margin-top:8px' }, st.reason) : null,
    st.on && !st.active ? h('div', { class: 'note warn', style: 'margin-top:8px' }, 'Sign in with Google is not working right now, so passwords are allowed until it is set up again.') : null,
    st.withoutGoogle.length ? h('p', { class: 'small muted', style: 'margin-bottom:0' }, `${st.active ? 'Cannot sign in now' : 'Would lose access'} (no Google link): ${st.withoutGoogle.join(', ')}.`) : null,
    h('p', { class: 'small muted', style: 'margin-bottom:0' }, 'Locked out? On the server: ', h('code', {}, 'sudo duniya enable-password-login')));
}

function usersCard(users, inv, signin) {
  const un = h('input', { placeholder: 'username' }); const ue = h('input', { placeholder: 'email (optional, lets them use Google)' });
  const roleSel = (val) => h('select', { 'aria-label': 'Role' }, h('option', { value: 'admin', selected: val === 'admin' }, 'Admin'), h('option', { value: 'viewer', selected: val === 'viewer' }, 'Viewer (read-only)'), h('option', { value: 'owner', selected: val === 'owner' }, 'Owner'));
  const ur = roleSel('admin'); const up = h('input', { type: 'password', placeholder: 'password (12+), or empty for a sign-up link', autocomplete: 'new-password' });
  const signup = (r) => { S.signupLink = r; reloadSection(); };
  const ie = h('input', { type: 'email', placeholder: 'their.name@gmail.com', autocomplete: 'off' }); const ir = roleSel('admin');
  const mail = (i) => `mailto:${encodeURIComponent(i.email)}?subject=${encodeURIComponent('Your invite to the Duniya admin panel')}&body=${encodeURIComponent(inviteMessage(i, inv.panelUrl))}`;
  const days = (ts) => Math.max(0, Math.ceil((ts - Date.now()) / 86400000));
  const sl = S.signupLink;
  return h('div', { class: 'card', style: 'grid-column:1/-1' }, h('h2', {}, 'Users'),
    h('p', { class: 'small muted' }, 'Owners: everything. Admins: agents, chats, models, memory. Viewers: look only.'),
    sl ? h('div', { class: 'note' }, `Send this to ${sl.username} only: they set their own password (works once, 48 hours). `, h('code', { class: 'small', style: 'word-break:break-all' }, sl.link), ' ', copyBtn(sl.link), ' ', h('button', { class: 'btn small', onclick: () => { S.signupLink = null; reloadSection(); } }, 'Done')) : null,
    h('div', { class: 'tscroll' }, h('table', { class: 'stack' }, h('tbody', {}, users.map((u) => h('tr', {},
      h('td', { 'data-label': '' }, h('b', {}, u.username), ' ', u.google ? h('span', { class: 'pill info', title: 'Signs in with Google' }, gLogo(), 'Google') : null,
        h('div', { class: 'small muted' }, [u.email, !u.hasPassword ? (u.google ? 'no password' : 'waiting for sign-up') : ''].filter(Boolean).join(' · '))),
      h('td', { 'data-label': 'Role' }, h('select', { style: 'min-width:110px', 'aria-label': `Role of ${u.username}`, onchange: (e) => tryApi(() => api('PUT', `/api/users/${u.id}`, { role: e.target.value }), 'Role changed').then((r) => r || reloadSection()) },
        ['owner', 'admin', 'viewer'].map((r) => h('option', { value: r, selected: u.role === r }, r)))),
      h('td', { style: 'white-space:nowrap;text-align:right', 'data-label': '' }, u.id === S.user.id ? h('span', { class: 'small muted' }, 'you') : [
        u.google && u.hasPassword ? h('button', { class: 'btn small', onclick: async () => (await ask({ title: `Unlink Google from ${u.username}?`, text: 'They then sign in with their password.', ok: 'Unlink Google', danger: true })) && tryApi(async () => { await api('DELETE', `/api/users/${u.id}/google`); reloadSection(); }, 'Unlinked') }, 'Unlink Google') : null, ' ',
        signin?.active ? null : h('button', { class: 'btn small', title: 'A one-time link (48 h) where they set their own password', onclick: async () => (u.hasPassword ? await ask({ title: `Make a password link for ${u.username}?`, text: 'A one-time link (48 h) where they set a new password. Send it to them only.', ok: 'Make link' }) : true) && tryApi(() => api('POST', `/api/users/${u.id}/signup-link`)).then((r) => r && signup(r)) }, u.hasPassword ? 'Password link' : 'Sign-up link'), ' ',
        h('button', { class: 'btn small danger', onclick: async () => (await ask({ title: `Remove ${u.username}?`, text: 'They can no longer sign in.', ok: 'Remove user', danger: true })) && tryApi(async () => { await api('DELETE', `/api/users/${u.id}`); reloadSection(); }, 'Removed') }, 'Remove')])))))),
    h('h3', {}, 'Invite someone with Google'),
    inv.googleReady
      ? h('p', { class: 'small muted', style: 'margin-top:0' }, 'They sign in with their Google account the first time — no password to share. Send them the invite by email or copy it into WhatsApp.')
      : h('div', { class: 'note' }, 'Set up ', h('a', { href: '#settings/google' }, 'Sign in with Google'), ' first. Invites only work once Google sign-in is ready.'),
    h('form', { class: 'row', onsubmit: async (e) => { e.preventDefault(); const i = await tryApi(() => api('POST', '/api/invites', { email: ie.value, role: ir.value }), 'Invite created — now send it'); if (i) reloadSection(); } },
      ie, ir, h('button', { class: 'btn primary', disabled: !inv.googleReady }, 'Invite')),
    inv.invites.length ? h('div', { style: 'margin-top:6px' }, inv.invites.map((i) => h('div', { class: 'list-row' },
      h('div', { class: 'grow' }, h('b', {}, i.email), h('div', { class: 'small muted' }, `${i.role} · invited by ${i.invitedBy || '?'}`)),
      h('span', { class: `pill ${i.expired ? 'bad' : 'warn'}` }, i.expired ? 'invite expired' : `invite pending · ${days(i.expiresAt)} days left`),
      h('div', { class: 'row', style: 'flex:0 0 auto' },
        h('a', { class: 'btn small', href: mail(i), onclick: () => api('POST', `/api/invites/${i.id}/renew`).then(() => setTimeout(reloadSection, 500)).catch(() => {}) }, i.expired ? 'Renew & email' : 'Email'),
        copyBtn(() => inviteMessage(i, inv.panelUrl), 'Copy message'),
        h('button', { class: 'btn small', title: 'Give them 14 more days', onclick: () => tryApi(async () => { await api('POST', `/api/invites/${i.id}/renew`); reloadSection(); }, 'Invite renewed for 14 days') }, 'Resend'),
        h('button', { class: 'btn small danger', onclick: async () => (await ask({ title: `Revoke the invite for ${i.email}?`, text: 'They can no longer sign in with it.', ok: 'Revoke invite', danger: true })) && tryApi(async () => { await api('DELETE', `/api/invites/${i.id}`); reloadSection(); }, 'Invite revoked') }, 'Revoke'))))) : null,
    signin?.active ? null : h('details', { style: 'margin-top:12px' }, h('summary', { class: 'small muted' }, 'Add a user with a password or a sign-up link instead'),
      h('form', { class: 'row', style: 'margin-top:10px', onsubmit: async (e) => { e.preventDefault(); const r = await tryApi(() => api('POST', '/api/users', { username: un.value, email: ue.value, role: ur.value, password: up.value }), 'User added'); if (r) signup(r.signup || null); } },
        un, ue, ur, up, h('button', { class: 'btn primary' }, 'Add user'))));
}

function googleSetupCard(g) {
  const cid = h('input', { value: g.clientId, placeholder: '1234567890-abc….apps.googleusercontent.com', autocomplete: 'off', spellcheck: 'false' });
  const sec = h('input', { type: 'password', placeholder: g.secretSet ? '•••• saved — paste a new one to replace' : 'GOCSPX-…', autocomplete: 'off' });
  const result = h('div', {});
  const showTest = (r) => result.replaceChildren(!r ? null : h('div', { class: `note ${r.ok ? 'ok' : 'bad'}` },
    h('b', {}, r.ok ? '✓ Google accepted the setup. ' : 'Not working yet. '), r.ok ? (S.user.google ? 'Your own account is linked.' : 'Try it: “Link my Google account” under Your Google account.') : null,
    h('ul', { style: 'margin:6px 0 0;padding-left:4px;list-style:none' }, r.checks.map((c) => h('li', {}, `${c.ok ? '✓' : '✗'} ${c.name}${c.detail ? ` — ${c.detail}` : ''}`)))));
  showTest(g.lastTest);
  const runTest = async (btn) => { btn.disabled = true; btn.replaceChildren(h('span', { class: 'spinner' }), ' Testing…'); const r = await tryApi(() => api('POST', '/api/auth/google/test')); btn.disabled = false; btn.textContent = 'Test'; if (r) showTest(r); };
  const step = (cls, title, ...body) => h('li', { class: cls }, h('b', { class: 't' }, title), ...body);
  const addrs = g.addresses?.length ? g.addresses : [{ origin: g.origin, redirectUri: g.redirectUri }];
  const saved = g.clientId && g.secretSet;
  const steps = h('ol', { class: 'steps' },
    step(saved ? 'done' : 'now', 'Create a Google Cloud project',
      h('p', { class: 'small muted', style: 'margin:0 0 6px' }, 'Sign in with the Google account that should own this setup. Name the project e.g. “Duniya” and click Create. Already have a project? Select it at the top of the page instead.'),
      extLink('https://console.cloud.google.com/projectcreate', 'Open Google Cloud')),
    step(saved ? 'done' : '', 'Describe your app',
      h('p', { class: 'small muted', style: 'margin:0 0 6px' }, 'Branding: app name “Duniya”, your email as support and contact email → Save. Audience: choose External. “Testing” is fine — signing in with name and email needs no review by Google.'),
      h('div', { class: 'row', style: 'flex-wrap:wrap' }, extLink('https://console.cloud.google.com/auth/branding', 'Open Branding'), extLink('https://console.cloud.google.com/auth/audience', 'Open Audience'))),
    step(saved ? 'done' : '', 'Create the sign-in client',
      h('p', { class: 'small muted', style: 'margin:0 0 6px' }, addrs.length > 1 ? `Application type: Web application. Name: “Duniya panel”. This panel has ${addrs.length} addresses: add each value exactly, then click Create (or Save):` : 'Application type: Web application. Name: “Duniya panel”. Add these two addresses exactly, then click Create:'),
      g.warnings.map((w) => h('div', { class: 'note warn' }, w.text)),
      h('div', { class: 'small' }, 'Authorized JavaScript origins ', h('span', { class: 'muted' }, '(no slash at the end)')), addrs.map((a) => copyRow(a.origin)),
      h('div', { class: 'small' }, 'Authorized redirect URIs'), addrs.map((a) => copyRow(a.redirectUri)),
      extLink('https://console.cloud.google.com/auth/clients/create', 'Open Create client')),
    step(saved ? 'done' : '', 'Paste the Client ID and secret',
      h('p', { class: 'small muted', style: 'margin:0 0 6px' }, 'Google shows the client secret only once, right after you click Create — copy it now (or download the JSON).'),
      field('Client ID', cid), field('Client secret', sec),
      h('div', { class: 'row', style: 'margin-top:10px' },
        h('button', { class: 'btn primary', onclick: async (e) => {
          const r = await tryApi(() => api('PUT', '/api/auth/google', { clientId: cid.value.trim(), ...(sec.value ? { clientSecret: sec.value.trim() } : {}) }), 'Saved');
          if (r?.ready) { const t = await tryApi(() => api('POST', '/api/auth/google/test')); if (t) g.lastTest = t; reloadSection(); }
        } }, 'Save and test'))));
  return h('div', { class: 'card', style: 'grid-column:1/-1' },
    h('div', { class: 'row spread' }, h('h2', {}, 'Sign in with Google'),
      h('span', { class: `pill ${g.ready ? (g.lastTest?.ok === false ? 'bad' : 'ok') : g.clientId && g.secretSet && !g.enabled ? 'warn' : ''}` }, g.ready ? (g.lastTest?.ok === false ? 'test failed' : 'on') : saved && !g.enabled ? 'off' : 'not set up')),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Sign in with Google and invite people by email. Four short steps in Google Cloud, about 5 minutes.'),
    saved ? [
      h('div', { class: 'row', style: 'margin-bottom:6px' },
        h('button', { class: 'btn', onclick: (e) => runTest(e.currentTarget) }, 'Test'),
        h('label', { class: 'inline', style: 'margin-left:auto' }, toggle(g.enabled, (v) => tryApi(async () => { await api('PUT', '/api/auth/google', { enabled: v }); reloadSection(); }, v ? 'Google sign-in on' : 'Google sign-in off')), 'Show on the sign-in page')),
      result,
      h('details', {}, h('summary', { class: 'small muted' }, 'Setup steps and addresses'), steps,
        h('button', { class: 'btn small danger', onclick: async () => (await ask({ title: 'Remove Google sign-in?', text: 'People who only use Google cannot sign in until you set it up again. Accounts and links are kept.', ok: 'Remove Google sign-in', danger: true })) && tryApi(async () => { await api('DELETE', '/api/auth/google'); reloadSection(); }, 'Removed') }, 'Remove Google sign-in'))]
      : [steps, result]);
}

/** 031 + 036: web addresses (safe two-step switch), HTTPS state per address (direct or behind a proxy/CDN), and who may
 *  open the panel (proxy/CDN address list, own list) as a trial that is undone unless confirmed. Root helper applies. */
function webAccessCard(initial) {
  const card = h('div', { class: 'card', style: 'grid-column:1/-1' });
  let timer = null; let tick = null;
  const reload = async () => { if (!card.isConnected) return; try { draw(await api('GET', '/api/web')); } catch {} };
  const draw = (w) => {
    clearTimeout(timer); clearInterval(tick);
    const av = w.availability; const busy = !!w.pending;
    const sw = w.switch; const trial = w.trial;
    const prov = (id) => w.providers.find((p) => p.id === id);
    const accessLabel = !w.applied || !w.restricted ? 'open to everyone'
      : [w.applied.proxy ? `only ${prov(w.applied.proxy)?.name || w.applied.proxy}` : '', w.applied.allow.length ? `${w.applied.allow.length} own addresses` : ''].filter(Boolean).join(' + ');

    // ----- addresses and their HTTPS state -----
    const httpsLine = (x) => {
      const c = x.cert || {};
      if (x.health?.flexible) return h('div', { class: 'note bad', style: 'margin:4px 0 0' }, h('b', {}, 'Unencrypted proxy. '), x.health.error);
      if (c.state === 'valid') return h('span', {}, `✓ ${c.issuer || 'Valid'} certificate`, c.daysLeft != null ? ` · ${c.daysLeft} days left (renews by itself)` : '', x.proxied ? h('span', { class: 'muted' }, ' · behind a proxy: you can set its SSL/TLS mode to “Full (strict)”') : '');
      if (c.state === 'temporary') {
        return h('div', {}, h('span', {}, '🔒 Encrypted to the proxy with a temporary certificate — set the proxy’s SSL/TLS mode to “Full”. A real certificate is requested automatically (retried about every 80 minutes); then “Full (strict)” works.'),
          x.acme ? h('div', { class: 'note warn', style: 'margin:6px 0 0' }, h('b', {}, 'Why the real certificate is not there yet: '), x.acme.fix, h('div', { class: 'small muted', style: 'margin-top:4px;word-break:break-word' }, `Web server: ${x.acme.error}${x.acme.at ? ` (${ago(x.acme.at)} ago)` : ''}`)) : null);
      }
      if (c.state === 'invalid') return h('span', { style: 'color:var(--bad)' }, `✗ Certificate problem${c.error ? `: ${c.error}` : ''}`);
      return h('span', { class: 'muted' }, 'No certificate yet (getting one can take a minute)');
    };
    const role = (x) => (x.main ? 'main' : sw?.newHost === x.host ? 'new' : sw?.oldHost === x.host ? 'old' : 'also');
    const rows = w.hosts.map((x) => h('tr', {}, h('td', { class: 'muted small' }, role(x) === 'main' ? 'Address' : role(x) === 'new' ? 'New address' : 'Also'),
      h('td', {}, h('a', { href: `https://${x.host}`, target: '_blank', rel: 'noopener', style: 'word-break:break-all' }, `https://${x.host}`), x.proxied ? h('span', { class: 'pill info', style: 'margin-left:6px' }, 'behind a proxy') : null,
        h('div', { class: 'small', style: 'margin-top:2px' }, httpsLine(x)))));
    if (!w.hosts.length) rows.push(h('tr', {}, h('td', { class: 'muted small' }, 'Address'), h('td', {}, h('span', { class: 'muted' }, 'none (only on the server)'))));
    if (w.redirectHosts?.length) rows.push(h('tr', {}, h('td', { class: 'muted small' }, 'Forwarding'), h('td', { class: 'small' }, w.redirectHosts.join(', '), h('span', { class: 'muted' }, ' → main address'))));
    rows.push(h('tr', {}, h('td', { class: 'muted small' }, 'Access'), h('td', {}, w.restricted ? `Restricted: ${accessLabel}` : 'Open to everyone')));
    rows.push(h('tr', {}, h('td', { class: 'muted small' }, 'You'), h('td', {}, `${w.you.ip || 'unknown'}${w.you.via ? ` · through ${w.you.via}` : ''}`)));

    const statusBox = busy ? h('div', { class: 'note' }, h('span', { class: 'spinner' }), h('b', {}, w.pending === 'waiting' ? ` ${w.last?.message || 'Starting HTTPS'}…` : ' Applying the new settings…'),
      w.last?.startedAt ? ` started ${ago(w.last.startedAt)} ago. ` : ' ', 'If HTTPS does not come up within 4 minutes, the previous settings come back by themselves.')
      : w.last && ['failed', 'rolled-back'].includes(w.last.state) && Date.now() - (w.last.endedAt || 0) < 86400000 ? h('div', { class: 'note bad' }, h('b', {}, w.last.state === 'rolled-back' ? 'Rolled back. ' : 'Not applied. '), w.last.message, ` (${ago(w.last.endedAt)} ago)`)
        : w.last?.state === 'done' && Date.now() - (w.last.endedAt || 0) < 3600000 ? h('div', { class: 'note ok' }, h('b', {}, '✓ '), w.last.message) : null;

    // ----- #77: Google sign-in must know a new address -----
    const gs = w.google?.on ? w.google : null;
    const gVals = (host) => ({ origin: `https://${host}`, redirectUri: `https://${host}${gs.callbackPath}` });
    const googleBox = (host, phase) => {
      if (!gs || !host) return null;
      const v = gVals(host);
      const old = sw?.oldHost || w.current.host;
      return h('div', { class: 'note warn' }, h('b', {}, 'Google sign-in: add these in Google Cloud Console → APIs & Services → Credentials → your OAuth client'),
        h('div', { class: 'small', style: 'margin-top:6px' }, 'Authorized JavaScript origins (no slash at the end)'), copyRow(v.origin),
        h('div', { class: 'small' }, 'Authorized redirect URIs'), copyRow(v.redirectUri),
        h('p', { class: 'small', style: 'margin:6px 0' }, phase === 'confirmed'
          ? `https://${host} is the main address now: until it is added there, Google sign-in from it shows “redirect_uri_mismatch”${sw?.oldHost ? `; https://${sw.oldHost} keeps working while it is on` : ''}${gs.only ? ' (only Google is allowed: run “sudo duniya enable-password-login” on the server if you are locked out)' : ' (passwords still work)'}.`
          : `Until then, Google sign-in started at https://${host} stops with Google’s “redirect_uri_mismatch” error: sign in from ${old ? `https://${old}` : 'the old address'} meanwhile. Add them before you confirm: after confirming, the new address is the main one.`),
        extLink(gs.consoleUrl, 'Open Google Cloud credentials'));
    };

    // ----- two-step domain switch -----
    const post = (path, okMsg) => tryApi(async () => { const r = await api('POST', path); await reload(); return r; }, okMsg);
    let switchBox = null;
    if (sw?.applying) {
      switchBox = h('div', { class: 'note' }, h('span', { class: 'spinner' }), ` ${{ add: `Adding ${sw.newHost}`, confirm: `Making ${sw.newHost} the main address`, finish: `Turning off ${sw.oldHost}`, cancel: 'Going back to the previous address' }[sw.applying]}…`);
    }
    else if (sw?.phase === 'added') {
      const here = w.you.host === sw.newHost;
      switchBox = h('div', { class: 'note info' }, h('b', {}, `Step 2 of 3 · ${sw.newHost} added. `), `Both addresses work now. ${here ? 'You are using the new address, so it works:' : 'Open the panel at the new address and confirm there (that proves it works):'}`,
        h('div', { class: 'row', style: 'margin-top:8px;flex-wrap:wrap' },
          here ? h('button', { class: 'btn primary', onclick: async () => (!gs || await ask({ title: `Make ${sw.newHost} the main address?`, text: `Google sign-in: did you add https://${sw.newHost} in Google Cloud (origin and redirect URI shown below)? If not, Google sign-in from it fails until you do; turning off ${sw.oldHost} later leaves no working address for Google sign-in${gs.only ? ', and only Google is allowed on this panel' : ''}.`, ok: 'Make it the main address' })) && post('/api/web/domain/confirm', 'Confirmed') }, 'Confirm — new address works')
            : h('a', { class: 'btn primary', href: `https://${sw.newHost}`, target: '_blank', rel: 'noopener' }, `Open https://${sw.newHost} ↗`),
          h('button', { class: 'btn', onclick: async () => (await ask({ title: `Remove ${sw.newHost} again?`, text: `${sw.oldHost} stays the address.`, ok: 'Remove address', danger: true })) && post('/api/web/domain/cancel', 'Cancelled') }, 'Cancel')));
    } else if (sw?.phase === 'confirmed') {
      switchBox = h('div', { class: 'note ok' }, h('b', {}, `Step 3 of 3 · ${sw.newHost} is the main address. `), `${sw.oldHost} still works too. When nobody needs it any more (bookmarks, Google sign-in, AI assistants updated), turn it off: it then only forwards to the new address.`,
        h('div', { class: 'row', style: 'margin-top:8px;flex-wrap:wrap' },
          h('button', { class: 'btn danger', onclick: async () => (await ask({ title: `Turn off ${sw.oldHost}?`, text: `The panel stops answering there; visits are forwarded to https://${sw.newHost}.`, ok: `Turn off ${sw.oldHost}`, danger: true })) && post('/api/web/domain/finish', 'Old address turned off') }, `Turn off ${sw.oldHost}`),
          h('button', { class: 'btn', onclick: async () => (await ask({ title: `Go back to ${sw.oldHost}?`, text: `${sw.oldHost} is the main address again and ${sw.newHost} is removed.`, ok: 'Go back', danger: true })) && post('/api/web/domain/cancel', 'Back to the previous address') }, 'Go back')));
    }

    // #77: next to the switch (adding, added, confirming, confirmed): what to register for Google sign-in
    const gPhase = sw && !['finish', 'cancel'].includes(sw.applying) ? (sw.phase === 'confirmed' || sw.applying === 'confirm' ? 'confirmed' : 'added') : null;
    const gBox = gPhase ? googleBox(sw.newHost, gPhase) : null;

    // ----- access trial (dead-man switch) -----
    let trialBox = null;
    if (trial) {
      const left = h('b', {});
      const until = trial.secondsLeft != null ? Date.now() + trial.secondsLeft * 1000 : null;
      const upd = () => { if (!until) return; const s = Math.max(0, Math.round((until - Date.now()) / 1000)); left.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (!s) { clearInterval(tick); setTimeout(reload, 3000); } };
      trialBox = until ? h('div', { class: 'note warn' }, h('b', {}, 'Trying the new access rules. '), 'If you can read this after reloading the page through the public address, they work. Confirm within ', left, ' or they are undone automatically.',
        h('div', { class: 'row', style: 'margin-top:8px;flex-wrap:wrap' },
          h('button', { class: 'btn primary', disabled: !w.you.throughWebServer, onclick: () => post('/api/web/access/confirm', 'Kept') }, 'Confirm — I can still open the panel'),
          h('button', { class: 'btn', onclick: () => post('/api/web/access/undo', 'Undone') }, 'Undo now')),
        w.you.throughWebServer ? null : h('div', { class: 'small', style: 'margin-top:6px' }, 'Confirm from the public address of the panel, not through an SSH tunnel.'))
        : h('div', { class: 'note' }, h('span', { class: 'spinner' }), ' Applying the new access rules…');
      if (until) { upd(); tick = setInterval(upd, 1000); }
    } else if (w.lastRevert && Date.now() - w.lastRevert.at < 3600000) {
      trialBox = h('div', { class: 'note warn' }, h('b', {}, 'Access rules undone. '), `The last change was not confirmed in time (or was undone), so the previous rules are back (${ago(w.lastRevert.at)} ago).`);
    }

    // ----- add a domain -----
    const dom = h('input', { placeholder: 'agents.example.com', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none' });
    const dnsBox = h('div', {});
    const addBtn = h('button', { class: 'btn primary', disabled: true }, 'Add this domain');
    const showCheck = (r) => {
      addBtn.disabled = !r.ok || !!sw || busy;
      dnsBox.replaceChildren(h('div', { class: `note ${r.ok ? 'ok' : r.state === 'flexible' ? 'bad' : 'warn'}`, style: 'margin-top:8px' }, r.ok ? h('b', {}, '✓ ') : null, r.text),
        r.ok || r.state === 'flexible' ? null : h('div', { class: 'tscroll', style: 'margin-top:6px' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Type'), h('th', {}, 'Name'), h('th', {}, 'Value'))),
          h('tbody', {}, h('tr', {}, h('td', {}, h('code', {}, r.record.type)), h('td', {}, h('code', {}, r.record.name), ' ', copyBtn(r.record.name)), h('td', {}, h('code', {}, r.record.value), ' ', r.serverIp ? copyBtn(r.record.value) : null))))),
        r.ok || r.state === 'flexible' ? null : h('p', { class: 'small muted' }, 'At your DNS provider: add the record (or, with a proxy/CDN, point its origin to this server’s address), wait a minute, then check again.'));
    };
    const check = async (btn) => {
      btn.disabled = true; btn.replaceChildren(h('span', { class: 'spinner' }), ' Checking…');
      const r = await tryApi(() => api('POST', '/api/web/check', { domain: dom.value }));
      btn.disabled = false; btn.textContent = 'Check';
      if (r) showCheck(r);
    };
    addBtn.onclick = async () => {
      const d = dom.value.trim().toLowerCase();
      if (!await ask({ title: `Add https://${d}?`, text: `It is added next to the current address: both work, nothing is switched off. Then you open the panel at the new address and confirm it there.${gs ? `\n\nGoogle sign-in is set up: add https://${d} (origin) and https://${d}${gs.callbackPath} (redirect URI) to your OAuth client in Google Cloud Console → APIs & Services → Credentials. The panel shows both with copy buttons next.` : ''}`, ok: 'Add address' })) return;
      if (await tryApi(() => api('POST', '/api/web/domain', { domain: d }), 'Adding…')) reload();
    };

    // ----- who can open the panel -----
    const st = { mode: w.settings.proxy ? 'proxy' : w.settings.allow.length ? 'list' : 'open' };
    const provSel = h('select', { style: 'max-width:320px', 'aria-label': 'Provider' }, w.providers.slice().sort((a, b) => (a.id === 'custom') - (b.id === 'custom') || a.name.localeCompare(b.name))
      .map((p) => h('option', { value: p.id, selected: (w.settings.proxy || '') === p.id }, p.id === 'custom' ? 'Other proxy (my own ranges)' : p.name)));
    const custom = h('textarea', { rows: 3, placeholder: '198.51.100.0/24\n2001:db8::/32', spellcheck: 'false' }); custom.value = (w.settings.customRanges || []).join('\n');
    const provInfo = h('div', { class: 'small muted', style: 'margin-top:6px' });
    const placeProv = () => {
      const p = prov(provSel.value);
      custom.parentNode?.classList.toggle('hide', provSel.value !== 'custom');
      provInfo.replaceChildren(p.published ? `${p.name} publishes its addresses: ${p.ranges ? `${p.ranges} ranges${p.updatedAt ? `, updated ${ago(p.updatedAt)} ago` : ' (built in)'}` : 'not downloaded yet'}; refreshed daily. ` : 'Only your proxy’s addresses may connect. ',
        p.published ? h('button', { class: 'btn small', type: 'button', onclick: () => tryApi(async () => { await api('POST', '/api/web/ranges/refresh', { provider: p.id }); await reload(); }, 'List updated') }, 'Update list') : null);
    };
    provSel.onchange = placeProv;
    const list = h('textarea', { rows: 4, placeholder: '203.0.113.7\n198.51.100.0/24\n2001:db8::/32', spellcheck: 'false' }); list.value = w.settings.allow.join('\n');
    const mine = h('input', { type: 'checkbox', checked: w.settings.alwaysAllowMine !== false });
    const listBox = h('div', {}, field('Allowed addresses (one per line: an IP or a range like 203.0.113.0/24)', list),
      h('label', { class: 'inline', style: 'margin-top:6px' }, mine, `Always allow my current address (${w.you.ip || 'unknown'})`));
    const proxyBox = h('div', {}, field('Proxy / CDN in front of this server', provSel), h('div', {}, field('Its address ranges (one per line)', custom)), provInfo);
    const extra = h('details', {}, h('summary', { class: 'small muted', style: 'cursor:pointer' }, 'Also limit to my own addresses (advanced)'));
    const modeHint = h('p', { class: 'small muted', style: 'margin:6px 0' });
    const HINT = {
      open: 'Anyone who knows the address can see the sign-in page (passwords and Google sign-in still protect it).',
      proxy: 'Only your proxy/CDN may connect, so nobody can bypass it by using this server’s IP address. Visitors must use the proxied domain.',
      list: 'Only the addresses below may open the panel. Good for a fixed office or home connection.',
    };
    const modeBody = h('div', {});
    const placeMode = () => {
      modeHint.textContent = HINT[st.mode];
      if (st.mode === 'proxy') { extra.replaceChildren(extra.firstChild, listBox); modeBody.replaceChildren(proxyBox, extra); placeProv(); } else if (st.mode === 'list') modeBody.replaceChildren(listBox); else modeBody.replaceChildren();
    };
    const seg = h('div', { class: 'seg' }, [['open', 'Everyone'], ['proxy', 'Only a proxy / CDN'], ['list', 'Only my list']].map(([v, l]) => h('button', { type: 'button', class: st.mode === v ? 'on' : '',
      onclick: (e) => { st.mode = v; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === e.currentTarget)); placeMode(); } }, l)));
    const accessBody = () => ({
      proxy: st.mode === 'proxy' ? provSel.value : null, customRanges: splitLines(custom.value),
      allow: st.mode === 'list' || (st.mode === 'proxy' && extra.open) ? splitLines(list.value) : [], alwaysAllowMine: mine.checked,
    });
    const applyAccess = async (confirmLockout = false) => {
      try {
        const r = await api('PUT', '/api/web/access', { ...accessBody(), confirmLockout });
        toast(r.trial ? 'Trying the new rules: confirm them within 10 minutes' : 'Applying…'); reload();
      } catch (e) {
        if (e.data?.needsConfirm && await ask({ title: 'Apply this access change anyway?', text: `${e.message}\n\nThe change is a trial: if you do not confirm it within 10 minutes it is undone automatically. Locked out for longer? On the server run: sudo duniya open-access`, ok: 'Apply anyway', danger: true })) return applyAccess(true);
        if (!e.data?.needsConfirm) toast(e.message, { bad: true });
      }
    };
    const pre = h('pre', { style: 'max-height:320px' });

    card.replaceChildren(
      h('div', { class: 'row spread' }, h('h2', { style: 'margin:0' }, 'Web address & access'), h('span', { class: `pill ${w.restricted ? 'info' : ''}` }, accessLabel)),
      h('p', { class: 'small muted' }, 'The address people use to open this panel, its HTTPS certificate, and who may open it at all.'),
      h('div', { class: 'tscroll' }, h('table', {}, h('tbody', {}, ...rows))),
      statusBox, switchBox, gBox, trialBox,
      av.ok ? [
        h('h3', {}, 'Your own domain'),
        h('p', { class: 'small muted', style: 'margin-top:0' }, `Point a name you own to this server${w.serverIp ? ` (${w.serverIp})` : ''} — directly, or through a proxy/CDN — then check it. HTTPS is automatic either way: a free Let’s Encrypt certificate, and behind a proxy a temporary one until then, so the proxy always talks to this server encrypted. Proxies that talk to the server without encryption (“Flexible”) are not supported.`),
        h('div', { class: 'row' }, dom, h('button', { class: 'btn', disabled: busy, onclick: (e) => check(e.currentTarget) }, 'Check'), addBtn), dnsBox,
        h('h3', {}, 'Who can open the panel'),
        h('div', { style: 'overflow-x:auto' }, seg), modeHint, modeBody,
        h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn primary', disabled: busy || !!trial, onclick: () => applyAccess() }, 'Apply access')),
        h('p', { class: 'small muted' }, 'Stricter rules are tried first: you confirm them from the panel within 10 minutes, otherwise the previous rules come back by themselves.'),
        h('details', { style: 'margin-top:10px' }, h('summary', { class: 'small muted', style: 'cursor:pointer' }, 'Show the web server configuration this creates'),
          h('button', { class: 'btn small', style: 'margin:8px 0', onclick: async () => { const r = await tryApi(() => api('POST', '/api/web/preview', accessBody())); if (r) pre.textContent = r.caddyfile; } }, 'Preview'), pre),
        h('details', { style: 'margin-top:6px' }, h('summary', { class: 'small muted', style: 'cursor:pointer' }, 'Without open ports'),
          h('p', { class: 'small muted' }, 'Re-run the installer with a tunnel instead of ports 80/443: ', h('code', {}, '--cloudflare-token'), ' (Cloudflare Tunnel) or ', h('code', {}, '--tailscale-authkey'),
            ' (Tailscale: only your devices; Tailscale Funnel can make it public). Other tunnels such as frp, ngrok, Pangolin or zrok work too: install with ', h('code', {}, '--local-only'), ' and point them at http://127.0.0.1:8080.')),
        h('p', { class: 'small muted', style: 'margin-bottom:0' }, 'Locked out? On the server run ', h('code', {}, 'sudo duniya open-access'), ' to allow everyone again.'),
      ] : h('div', { class: 'note', style: 'margin-top:10px' }, av.text));
    if (av.ok) { placeMode(); if (busy) card.querySelectorAll('input,textarea,select,.seg button').forEach((x) => { x.disabled = true; }); }
    if (w.pending || sw?.applying || (trial && !trial.until)) timer = setTimeout(reload, 4000);
  };
  draw(initial);
  return card;
}

// ---------- Settings → Sending pace (080): read receipts, typing, gaps, new chats a day, sending hours ----------
const secs = (n) => (n >= 60 ? `${Math.round(n / 6) / 10} min` : `${n} s`);
const paceLine = (p) => `Reads after ${p.readMin}–${secs(p.readMax)} · types ${p.cps} characters a second · ${secs(p.gapMin)}–${secs(p.gapMax)} between messages to a list, a ${p.pauseMinutes}-minute pause every ${p.pauseEvery || '∞'} · ${p.dailyNew} new chats a day, ${p.hoursFrom}–${p.hoursTo}`;
function paceCard(st) {
  const pick = { preset: st.preset };
  const F = [['readMin', 'Read after at least (s)'], ['readMax', 'Read after at most (s)'], ['cps', 'Typing speed (characters/s)'], ['jitter', 'Typing jitter (%)'], ['gapMin', 'Shortest gap (s)'], ['gapMax', 'Longest gap (s)'],
    ['dailyNew', 'New chats a day'], ['hoursFrom', 'Send from'], ['hoursTo', 'Send until'], ['pauseEvery', 'Pause every (messages)'], ['pauseMinutes', 'Pause for (minutes)']];
  const inputs = Object.fromEntries(F.map(([k, l]) => [k, h('input', { type: k.startsWith('hours') ? 'time' : 'number', value: st[k], step: k === 'cps' ? 0.5 : k.startsWith('hours') ? 60 : 1, 'aria-label': l, disabled: !can('admin') })]));
  const custom = h('div', { class: `pace-grid${st.preset === 'custom' ? '' : ' hide'}` }, F.map(([k, l]) => h('div', {}, h('label', {}, l), inputs[k])));
  const line = h('p', { class: 'small', style: 'margin:8px 0 0' }, st.preset === 'custom' ? '' : paceLine(st));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Pace' }, [['careful', 'Careful'], ['normal', 'Normal'], ['faster', 'Faster'], ['custom', 'Custom']].map(([v, l]) => h('button', { type: 'button', class: st.preset === v ? 'on' : '', 'aria-pressed': String(st.preset === v), disabled: !can('admin'),
    onclick: (e) => { pick.preset = v; seg.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === e.target); x.setAttribute('aria-pressed', String(x === e.target)); }); custom.classList.toggle('hide', v !== 'custom'); saveBtn.classList.toggle('hide', v !== 'custom'); line.textContent = v === 'custom' ? '' : paceLine(st.presets[v]); if (v !== 'custom') save(); } }, l)));
  const save = async () => {
    const body = pick.preset === 'custom' ? { preset: 'custom', custom: Object.fromEntries(F.map(([k]) => [k, k.startsWith('hours') ? inputs[k].value : Number(inputs[k].value)])) } : { preset: pick.preset };
    try { card.replaceWith(paceCard(await api('PUT', '/api/pace', body))); toast(body.preset === 'custom' ? 'Saved' : `Pace: ${body.preset[0].toUpperCase()}${body.preset.slice(1)}`); } catch (e) { fieldError(e, inputs); }
  };
  // 085: a preset saves at once (one tap); only Custom has fields and a Save
  const saveBtn = h('button', { class: `btn primary${st.preset === 'custom' ? '' : ' hide'}`, style: 'margin-top:12px', onclick: save }, 'Save');
  const t = st.today;
  const card = h('div', { class: 'card' }, h('h2', {}, 'Sending pace'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Duniya reads, types and sends at a person\'s pace. ', helpLink('sending-pace.md')),
    h('label', { class: 'inline' }, toggle(st.readReceipts, (v) => tryApi(() => api('PUT', '/api/pace', { readReceipts: v }), v ? 'Read receipts on' : 'Read receipts off'), !can('admin'), 'Read receipts'),
      h('b', {}, 'Read receipts: mark messages in chats that are on as read')),
    h('div', { class: 'small muted', style: 'margin:4px 0 12px' }, 'Chats that are off are never marked as read.'),
    seg, line, custom,
    can('admin') ? saveBtn : null,
    h('p', { class: 'small muted', style: 'margin-bottom:0' }, `Today: ${t.used} of ${t.cap} new chats${t.warmup ? ' (a new number starts lower for a week)' : ''} · ${st.example.count} people take about ${st.example.days > 1 ? `${st.example.days} days` : `${Math.round(st.example.minutes / 6) / 10} hours`} · hours in ${st.timezone}`));
  return card;
}

// ---------- Settings → Modules (081): built-in features on People, each on or off; Orders' payment methods ----------
function modulesCard(st) {
  const flip = (m, on) => tryApi(async () => { const r = await api('PUT', `/api/modules/${m.id}`, { on }); S.status = await api('GET', '/api/status'); card.replaceWith(modulesCard({ ...st, modules: r.modules, methods: on && m.id === 'orders' ? (await api('GET', '/api/modules')).methods : st.methods })); },
    on ? `${m.label} on` : `${m.label} off · data kept`);
  const methods = h('textarea', { rows: 3, value: (st.methods || []).join('\n'), 'aria-label': 'Ways to pay, one per line', disabled: !can('admin') });
  const card = h('div', { class: 'card' }, h('h2', {}, 'Modules'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Features on top of People. Off hides them; their data stays. ', helpLink('modules.md')),
    h('ul', { class: 'people-list' }, st.modules.map((m) => h('li', { class: 'has-end' }, h(m.on ? 'a' : 'div', { class: 'lrow', href: m.on ? `#people/${m.id}` : null },
      h('span', { class: 'lrow-main' }, h('span', { class: 'lrow-name' }, m.label), h('span', { class: 'lrow-sub' }, `${m.line}${m.on && m.memoryMb ? ` · about ${m.memoryMb} MB` : ''}`))),
    h('span', { class: 'row-end' }, toggle(m.on, (v) => flip(m, v), !can('admin'), m.label))))),
    st.methods ? h('div', { class: 'sblock' }, h('h3', {}, 'Ways to pay'), field('One per line', methods, 'Duniya records payments; it never takes money.'),
      can('admin') ? h('button', { class: 'btn', style: 'margin-top:8px', onclick: () => tryApi(() => api('PUT', '/api/orders/methods', { methods: methods.value.split('\n') }), 'Saved') }, 'Save ways to pay') : null) : null);
  return card;
}

function loggingCard({ settings, categories }) {
  const cfg = structuredClone(settings);
  const levelSeg = h('div', { class: 'seg' }, [['minimal', 'Minimal'], ['normal', 'Normal'], ['verbose', 'Verbose']].map(([v, l]) => h('button', { class: cfg.level === v ? 'on' : '', disabled: !can('admin'),
    onclick: (e) => { cfg.level = v; levelSeg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === e.target)); hint.textContent = HINTS[v]; cats.classList.toggle('hide', v === 'minimal'); } }, l)));
  const HINTS = { minimal: 'Only errors, confirmations, configuration changes and connection status.', normal: 'The categories ticked below, with short details.', verbose: 'The categories ticked below, with full details (bigger log).' };
  const hint = h('div', { class: 'small muted', style: 'margin-top:6px' }, HINTS[cfg.level]);
  const cats = h('div', { class: cfg.level === 'minimal' ? 'hide' : '', style: 'margin-top:8px' }, Object.entries(categories).map(([k, label]) => h('label', { class: 'inline' },
    h('input', { type: 'checkbox', checked: cfg.categories[k] !== false, disabled: !can('admin'), onchange: (e) => (cfg.categories[k] = e.target.checked) }), label)));
  const days = h('input', { type: 'number', 'aria-label': 'Keep for (days)', value: cfg.retentionDays, min: 1, max: 365, style: 'max-width:100px' });
  const max = h('input', { type: 'number', 'aria-label': 'At most (entries)', value: cfg.maxEntries, min: 500, step: 500, style: 'max-width:120px' });
  return h('div', { class: 'card' }, h('h2', {}, 'Activity log'),
    h('p', { class: 'small muted', style: 'margin-top:0' }, 'Errors, confirmations and changes are always kept. A chat can override this.'),
    levelSeg, hint, cats,
    h('div', { class: 'row', style: 'margin-top:10px' }, h('div', {}, h('label', {}, 'Keep for (days)'), days), h('div', {}, h('label', {}, 'At most (entries)'), max)),
    can('admin') ? h('button', { class: 'btn primary', style: 'margin-top:12px', onclick: () => tryApi(() => api('PUT', '/api/logging', { ...cfg, retentionDays: Number(days.value), maxEntries: Number(max.value) }), 'Saved') }, 'Save') : null);
}

