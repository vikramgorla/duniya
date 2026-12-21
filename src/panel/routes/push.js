// @ts-check
// Settings → Owner assistant → Notifications (102): the owner's devices that get alerts (push.js).
import { addDevice, listDevices, notifyOwners, publicKey, removeDevice } from '../../core/push.js';
import { activity } from '../../core/events.js';
import { fail } from '../../core/config.js';

export function pushRoutes(route) {
  const role = 'owner'; // alerts carry spending, errors and people's names
  route('GET', '/api/push', async () => ({ key: publicKey(), devices: listDevices() }), { role });
  route('POST', '/api/push/devices', async ({ body, user }) => {
    const added = addDevice(user, body);
    activity('config', { summary: `Notifications on for a device (${user.username})` });
    return added;
  }, { role });
  route('DELETE', '/api/push/devices/:id', async ({ params, user }) => {
    if (!removeDevice(params.id)) return [404, { error: 'That device is not on the list' }];
    activity('config', { summary: `Notifications off for a device (${user.username})` });
    return { ok: true };
  }, { role });
  route('POST', '/api/push/test', async () => {
    const r = await notifyOwners('This is a test. Alerts reach you here, also when WhatsApp is down.');
    if (!r.sent) throw fail(r.failed.length ? `Not delivered: ${r.failed[0]}` : 'No device has notifications on yet', 409);
    return r;
  }, { role });
}
