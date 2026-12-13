import { config, channelIdFor, isConfigured } from '../_lib/env.js';
import { handlePreflight, readBody, sendJson } from '../_lib/http.js';
import { addTempRole, botIdentity } from '../_lib/discord.js';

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

  if (!channelIdFor(channelLabel)) {
    sendJson(res, 404, { error: `channel "${channelLabel}" belum dipetakan ke voice Discord` });
    return;
  }

  if (!isConfigured()) {
    sendJson(res, 503, {
      error: 'Backend Discord belum dikonfigurasi',
      detail: 'Isi DISCORD_TOKEN, DISCORD_GUILD_ID, DISCORD_TEMP_ROLE_ID di Vercel',
    });
    return;
  }

  const identity = await botIdentity();
  if (!identity.ready) {
    sendJson(res, 503, { error: 'Bot Discord belum siap', detail: identity.reason });
    return;
  }

  const granted = await addTempRole(discordUserId);
  if (!granted.ok) {
    sendJson(res, 502, { error: 'Gagal memberi role voice', detail: granted.reason });
    return;
  }

  const expiresAt = new Date(Date.now() + config.accessWindowMinutes * 60 * 1000).toISOString();

  sendJson(res, 200, {
    ok: true,
    channelLabel,
    member: identity.username ?? 'bot',
    expiresAt,
  });
}
