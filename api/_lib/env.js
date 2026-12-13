// Konfigurasi backend dari environment variable Vercel.
// Tidak ada nilai rahasia di repo: semuanya diisi di dashboard Vercel.

function parseChannels(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return Object.fromEntries(
        Object.entries(parsed).filter(([, id]) => typeof id === 'string' && id.length > 0)
      );
    }
  } catch {
    // Format tidak valid: diperlakukan sebagai kosong supaya /api/health jelas.
  }
  return {};
}

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

export const config = {
  token: (process.env.DISCORD_TOKEN ?? '').trim(),
  guildId: (process.env.DISCORD_GUILD_ID ?? '').trim(),
  tempRoleId: (process.env.DISCORD_TEMP_ROLE_ID ?? '').trim(),
  channels: parseChannels(process.env.DISCORD_CHANNELS),
  accessWindowMinutes: Number(process.env.ACCESS_WINDOW_MINUTES ?? 120) || 120,
  allowedOrigins,
};

export function channelIdFor(label) {
  return config.channels[label];
}

export function isConfigured() {
  return Boolean(config.token && config.guildId && config.tempRoleId);
}
