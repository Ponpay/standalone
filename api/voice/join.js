import { config, channelIdFor, isConfigured } from '../_lib/env.js';
import { handlePreflight, readBody, sendJson } from '../_lib/http.js';
import { addTempRole, botIdentity } from '../_lib/discord.js';
import { activeClassFor, discordIdFor, isSupabaseConfigured, userFromToken } from '../_lib/supabase.js';

function bearer(req) {
  const header = req.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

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

  // --- Verifikasi pemanggil: harus user Supabase yang punya kelas sedang berjalan ---
  if (isSupabaseConfigured()) {
    const token = bearer(req);
    const auth = await userFromToken(token);
    if (!auth.ok) {
      sendJson(res, 401, { error: 'Harus login untuk membuka akses voice', detail: auth.reason });
      return;
    }

    const profile = await discordIdFor(token, auth.user.id);
    if (!profile.ok) {
      sendJson(res, 502, { error: 'Gagal membaca profil', detail: profile.reason });
      return;
    }
    if (!profile.discordId) {
      sendJson(res, 403, {
        error: 'Akun Discord belum ditautkan ke profil',
        detail: 'Tautkan Discord di halaman Settings lebih dulu',
      });
      return;
    }
    if (profile.discordId !== discordUserId) {
      sendJson(res, 403, {
        error: 'Discord ID tidak cocok dengan profil',
        detail: 'Akses voice hanya bisa dibuka untuk akun Discord milik sendiri',
      });
      return;
    }

    const active = await activeClassFor(token, config.accessWindowMinutes);
    if (!active.ok) {
      sendJson(res, 403, { error: active.reason });
      return;
    }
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
