import { config } from './_lib/env.js';
import { handlePreflight, sendJson } from './_lib/http.js';
import { botIdentity } from './_lib/discord.js';

export default async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  const identity = await botIdentity();

  sendJson(res, 200, {
    ok: true,
    discord: identity,
    channels: Object.keys(config.channels),
    guildId: config.guildId || null,
    channelIds: config.channels,
    mode: 'serverless',
  });
}
