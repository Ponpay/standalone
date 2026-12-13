import { config, isConfigured } from '../../_lib/env.js';
import { handlePreflight, sendJson } from '../../_lib/http.js';
import { getMember, hasTempRole, recentRoleGrants } from '../../_lib/discord.js';

export default async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  const { discordUserId } = req.query ?? {};
  if (!discordUserId) {
    sendJson(res, 400, { error: 'discordUserId wajib diisi' });
    return;
  }

  if (!isConfigured()) {
    sendJson(res, 200, { access: [], note: 'backend Discord belum dikonfigurasi' });
    return;
  }

  const member = await getMember(discordUserId);
  if (!member.ok) {
    sendJson(res, 200, { access: [], note: member.reason });
    return;
  }

  if (!hasTempRole(member.member)) {
    sendJson(res, 200, { access: [] });
    return;
  }

  const { grants } = await recentRoleGrants(100);
  const grantedAt = grants.get(discordUserId) ?? null;
  const windowMs = config.accessWindowMinutes * 60 * 1000;

  sendJson(res, 200, {
    access: [
      {
        grantedAt: grantedAt ? new Date(grantedAt).toISOString() : null,
        expiresAt: grantedAt ? new Date(grantedAt + windowMs).toISOString() : null,
        remainingMs: grantedAt ? Math.max(0, grantedAt + windowMs - Date.now()) : null,
        connected: false,
      },
    ],
  });
}
