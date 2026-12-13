import { config, isConfigured } from '../_lib/env.js';
import { handlePreflight, sendJson } from '../_lib/http.js';
import { recentRoleGrants, removeTempRole } from '../_lib/discord.js';

// Pencabut akses voice yang jendelanya sudah habis.
//
// Di Vercel Hobby, cron hanya boleh 1x/hari. Karena itu endpoint ini juga
// dipanggil dari frontend setiap dashboard dibuka, sehingga pencabutan terjadi
// jauh lebih sering tanpa perlu proses latar.
export default async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  if (!isConfigured()) {
    sendJson(res, 200, { ok: true, revoked: [], note: 'backend Discord belum dikonfigurasi' });
    return;
  }

  const { ok, grants, reason } = await recentRoleGrants(100);
  if (!ok) {
    sendJson(res, 502, { ok: false, error: reason });
    return;
  }

  const windowMs = config.accessWindowMinutes * 60 * 1000;
  const now = Date.now();
  const revoked = [];
  const failed = [];

  for (const [discordUserId, grantedAt] of grants.entries()) {
    if (now - grantedAt < windowMs) continue;
    const result = await removeTempRole(discordUserId, 'Standalone: jendela akses habis');
    if (result.ok && result.revoked) revoked.push(discordUserId);
    else if (!result.ok) failed.push({ discordUserId, reason: result.reason });
  }

  sendJson(res, 200, {
    ok: true,
    checked: grants.size,
    windowMinutes: config.accessWindowMinutes,
    revoked,
    failed,
  });
}
