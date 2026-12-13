import { isConfigured } from '../_lib/env.js';
import { handlePreflight, readBody, sendJson } from '../_lib/http.js';
import { removeTempRole } from '../_lib/discord.js';

export default async function handler(req, res) {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Gunakan POST' });
    return;
  }

  const { discordUserId, channelLabel } = await readBody(req);
  if (!discordUserId || !channelLabel) {
    sendJson(res, 400, { error: 'discordUserId dan channelLabel wajib diisi' });
    return;
  }

  if (!isConfigured()) {
    sendJson(res, 200, { ok: true, revoked: false, note: 'backend Discord belum dikonfigurasi' });
    return;
  }

  const result = await removeTempRole(discordUserId);
  if (!result.ok) {
    sendJson(res, 502, { error: 'Gagal mencabut role', detail: result.reason });
    return;
  }

  sendJson(res, 200, { ok: true, revoked: Boolean(result.revoked), reason: null });
}
