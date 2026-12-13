// Menjalankan fungsi /api secara lokal (meniru Vercel Functions) untuk uji cepat.
//
// Pakai: node scripts/dev-api.mjs
// Membaca variabel dari server/.env lalu melayani /api/* di PORT (default 8788).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

// server/.env menyediakan DISCORD_*; .env.local menyediakan VITE_SUPABASE_*
// (di Vercel keduanya ada sekaligus di environment).
loadEnvFile(path.join(root, 'server', '.env'));
loadEnvFile(path.join(root, '.env.local'));

const routes = [
  { method: 'GET', pattern: /^\/api\/health$/, file: 'api/health.js' },
  { method: 'POST', pattern: /^\/api\/voice\/join$/, file: 'api/voice/join.js' },
  { method: 'POST', pattern: /^\/api\/voice\/leave$/, file: 'api/voice/leave.js' },
  { method: 'GET', pattern: /^\/api\/voice\/active$/, file: 'api/voice/active.js' },
  { method: 'GET', pattern: /^\/api\/voice\/sweep$/, file: 'api/voice/sweep.js' },
  { method: 'GET', pattern: /^\/api\/voice\/status\/([^/]+)$/, file: 'api/voice/status/[discordUserId].js', param: 'discordUserId' },
];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost`);
  const method = req.method === 'OPTIONS' ? 'GET' : req.method;

  for (const route of routes) {
    const match = route.pattern.exec(url.pathname);
    if (!match) continue;
    if (method !== route.method) continue;

    const query = Object.fromEntries(url.searchParams.entries());
    if (route.param) query[route.param] = decodeURIComponent(match[1]);

    // Shim gaya Express/Vercel: req.query, req.body, res.status().send().
    req.query = query;
    req.body = undefined;
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.send = (payload) => {
      res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
      return res;
    };
    res.json = (payload) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(payload));
      return res;
    };

    const mod = await import(pathToFileURL(path.join(root, route.file)).href);
    try {
      await mod.default(req, res);
    } catch (error) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: error.message }));
    }
    return;
  }

  res.statusCode = 404;
  res.end(JSON.stringify({ error: 'endpoint tidak ada' }));
});

const port = Number(process.env.DEV_API_PORT ?? 8788);
server.listen(port, '127.0.0.1', () => {
  console.log(`[dev-api] http://127.0.0.1:${port}`);
});
