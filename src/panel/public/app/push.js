// Settings → Owner assistant → Notifications (102): alerts on this phone or computer, also when WhatsApp is down.
import { api, h, toast, tryApi } from './core.js';
import { helpLink } from './shared.js';

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isApple = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const deviceName = () => {
  const ua = navigator.userAgent;
  const on = isApple() ? 'iPhone or iPad' : /Android/.test(ua) ? 'Android phone' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows PC' : 'Computer';
  const by = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : 'Safari';
  return `${on} · ${by}`;
};
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const current = async () => (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();
const idOf = async (sub) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sub.endpoint)))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);

async function switchOn(key) {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications are blocked for this site: allow them in the browser’s settings, then try again.');
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;
  const subscription = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  await api('POST', '/api/push/devices', { subscription, label: deviceName() });
}

/** The block; draws itself again after a change. */
export async function pushBlock() {
  const box = h('div', { class: 'sblock', id: 'push-devices' });
  const change = (fn, done) => async () => { await tryApi(fn, done); await draw(); };
  const remove = async (d, mine) => { if (mine) await (await current())?.unsubscribe(); await api('DELETE', `/api/push/devices/${d.id}`); };
  async function draw() {
    const { key, devices } = await api('GET', '/api/push');
    const sub = supported() ? await current().catch(() => null) : null;
    const here = sub ? await idOf(sub) : '';
    const on = devices.some((d) => d.id === here);
    box.replaceChildren(h('h3', {}, 'Notifications ', helpLink('owner-assistant.md#notifications-on-your-phone')),
      h('p', { class: 'small muted' }, 'Alerts on your phone or computer, also when WhatsApp is down.'),
      supported() ? null : h('p', { class: 'small' }, isApple() ? 'On iPhone, first add Duniya to the Home Screen (Share → Add to Home Screen) and open it from there.' : 'This browser cannot show notifications.'),
      h('div', { class: 'row' }, supported() && !on ? h('button', { class: 'btn primary small', type: 'button', onclick: change(() => switchOn(key), 'Notifications are on') }, 'Turn on for this device') : null,
        devices.length ? h('button', { class: 'btn small', type: 'button', onclick: () => tryApi(async () => { const r = await api('POST', '/api/push/test'); toast(`Sent to ${r.sent} of ${devices.length}`); }) }, 'Send a test') : null),
      devices.length ? h('ul', { class: 'ctl-list' }, devices.map((d) => h('li', {}, h('div', {}, h('b', {}, d.label), d.id === here ? h('div', { class: 'small muted' }, 'This device') : null),
        h('button', { class: 'btn small', type: 'button', 'aria-label': `Turn off for ${d.label}`, onclick: change(() => remove(d, d.id === here), 'Off') }, 'Turn off')))) : null);
  }
  await draw();
  return box;
}
