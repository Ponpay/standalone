import { config, isConfigured } from '../_lib/env.js';
import { handlePreflight, sendJson } from '../_lib/http.js';
import { recentRoleGrants } from '../_lib/discord.js';

// Daftar akses voice yang masih dalam jendela waktu, dibaca dari audit log Discord
// (serverless tidak menyimpan state di memori).
export default async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  if (!isConfigured()) {
    sendJson(res, 200, { active: [], note: 'backend Discord belum dikonfigurasi' });
    return;
  }

  const { ok, grants, reason } = await recentRoleGrants(100);
  if (!ok) {
    sendJson(res, 502, { active: [], error: reason });
    return;
  }

  const windowMs = config.accessWindowMinutes * 60 * 1000;
  const now = Date.now();
  const active = [...grants.entries()]
    .map(([discordUserId, grantedAt]) => ({
      discordUserId,
      grantedAt: new Date(grantedAt).toISOString(),
      expiresAt: new Date(grantedAt + windowMs).toISOString(),
      remainingMs: grantedAt + windowMs - now,
    }))
    .filter((entry) => entry.remainingMs > 0);

  sendJson(res, 200, { active });
}
