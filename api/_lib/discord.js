import { config } from './env.js';

const API = 'https://discord.com/api/v10';

// Backend serverless: semua operasi memakai REST Discord (bot token).
// Tidak ada gateway/websocket, jadi tidak butuh proses hidup terus-menerus.
async function discord(path, init = {}) {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bot ${config.token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { raw: text };
    }
  }
  return { status: response.status, body };
}

// Snowflake -> waktu (ms). Dipakai untuk membaca umur pemberian role dari audit log.
export function snowflakeToMs(id) {
  try {
    return Number((BigInt(id) >> 22n) + 1420070400000n);
  } catch {
    return 0;
  }
}

export async function botIdentity() {
  if (!config.token) return { ready: false, reason: 'DISCORD_TOKEN belum diisi' };
  const { status, body } = await discord('/users/@me');
  if (status === 200 && body?.username) {
    return { ready: true, username: `${body.username}${body.discriminator && body.discriminator !== '0' ? `#${body.discriminator}` : ''}`, id: body.id };
  }
  return {
    ready: false,
    reason:
      status === 401
        ? 'DISCORD_TOKEN tidak valid'
        : `Discord menjawab HTTP ${status}`,
  };
}

export async function getMember(discordUserId) {
  const { status, body } = await discord(
    `/guilds/${config.guildId}/members/${discordUserId}`
  );
  if (status === 200) return { ok: true, member: body };
  if (status === 404) return { ok: false, reason: 'User belum bergabung ke server Discord' };
  return { ok: false, reason: `Discord menjawab HTTP ${status}` };
}

export async function addTempRole(discordUserId, reason = 'Standalone: akses voice dibuka lewat web') {
  const { status, body } = await discord(
    `/guilds/${config.guildId}/members/${discordUserId}/roles/${config.tempRoleId}`,
    {
      method: 'PUT',
      headers: { 'X-Audit-Log-Reason': encodeURIComponent(reason) },
    }
  );
  if (status === 204) return { ok: true };
  if (status === 404) {
    return { ok: false, reason: 'User belum bergabung ke server Discord (atau ID Discord salah)' };
  }
  if (status === 403) {
    return { ok: false, reason: 'Bot tidak punya izin Manage Roles, atau role bot berada di bawah role sementara' };
  }
  return { ok: false, reason: body?.message ?? `Discord menjawab HTTP ${status}` };
}

export async function removeTempRole(discordUserId, reason = 'Standalone: sesi selesai') {
  const { status, body } = await discord(
    `/guilds/${config.guildId}/members/${discordUserId}/roles/${config.tempRoleId}`,
    {
      method: 'DELETE',
      headers: { 'X-Audit-Log-Reason': encodeURIComponent(reason) },
    }
  );
  if (status === 204) return { ok: true, revoked: true };
  if (status === 404) return { ok: true, revoked: false };
  return { ok: false, reason: body?.message ?? `Discord menjawab HTTP ${status}` };
}

export function hasTempRole(member) {
  return Array.isArray(member?.roles) && member.roles.includes(config.tempRoleId);
}

// Riwayat pemberian role sementara dari audit log (action_type 25 = MEMBER_ROLE_UPDATE).
// Dipakai untuk tahu kapan akses dibuka tanpa perlu menyimpan state di server.
export async function recentRoleGrants(limit = 100) {
  const { status, body } = await discord(
    `/guilds/${config.guildId}/audit-logs?action_type=25&limit=${limit}`
  );
  if (status !== 200 || !Array.isArray(body?.audit_log_entries)) {
    const reason =
      status === 403
        ? 'Bot tidak punya izin "View Audit Log" di server Discord (Server Settings -> Roles -> role bot -> aktifkan View Audit Log)'
        : `Discord menjawab HTTP ${status}`;
    return { ok: false, grants: new Map(), reason };
  }

  const grants = new Map();
  for (const entry of body.audit_log_entries) {
    const added = (entry.changes ?? []).find((change) => change.key === '$add');
    const ids = (added?.new_value ?? []).map((role) => role.id);
    if (!ids.includes(config.tempRoleId)) continue;
    const at = snowflakeToMs(entry.id);
    const prev = grants.get(entry.target_id);
    if (!prev || at > prev) grants.set(entry.target_id, at);
  }
  return { ok: true, grants };
}
