// Menyiapkan uji jalur web -> backend -> Discord.
// 1) Menautkan discord_id ke profil akun uji.
// 2) Membuat kelas Online yang sedang berjalan (voice terbuka).
// 3) Mendaftarkan akun uji sebagai peserta.

import fs from 'node:fs';
import path from 'node:path';

const env = Object.fromEntries(
  fs
    .readFileSync(path.resolve(process.cwd(), '.env.local'), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const BASE = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_ANON_KEY;
const EMAIL = 'naufal.test.01@gmail.com';
const PASSWORD = 'Standalone#2026';
const DISCORD_ID = process.argv[2];
const CHANNEL = process.argv[3] || 'Lounge';

if (!DISCORD_ID) {
  console.error('pakai: node scripts/setup-web-voice-test.mjs <discordUserId> [channelLabel]');
  process.exit(1);
}

const jsonHeaders = { apikey: KEY, 'Content-Type': 'application/json' };

const tokenRes = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: jsonHeaders,
  body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
});
const session = await tokenRes.json();
if (!session.access_token) {
  console.error('login gagal:', JSON.stringify(session));
  process.exit(1);
}
const auth = { ...jsonHeaders, Authorization: `Bearer ${session.access_token}` };

const user = await (await fetch(`${BASE}/auth/v1/user`, { headers: auth })).json();

// 1) tautkan discord_id
const linkRes = await fetch(`${BASE}/rest/v1/profiles?id=eq.${user.id}`, {
  method: 'PATCH',
  headers: { ...auth, Prefer: 'return=representation' },
  body: JSON.stringify({ discord_id: DISCORD_ID }),
});
const linked = await linkRes.json();
console.log('tautkan discord_id ->', linkRes.status, Array.isArray(linked) ? linked[0]?.discord_id : linked);

// 1b) hapus kelas uji sebelumnya agar tidak menumpuk
await fetch(`${BASE}/rest/v1/classes?host_id=eq.${user.id}&topic=eq.Uji%20Voice%20Web`, {
  method: 'DELETE',
  headers: auth,
});

// 2) kelas yang sedang berjalan
const now = new Date();
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
// Mulai 1 menit lalu: voice terbuka, belum lewat 2 jam.
const started = new Date(now.getTime() - 60 * 1000);
const hhmmss = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
}).format(started);

const classRes = await fetch(`${BASE}/rest/v1/classes?select=id`, {
  method: 'POST',
  headers: { ...auth, Prefer: 'return=representation' },
  body: JSON.stringify({
    topic: 'Uji Voice Web',
    host_id: user.id,
    date: today,
    time: hhmmss,
    mode: 'Online',
    channel: CHANNEL,
    seats: 8,
    note: 'kelas uji untuk tombol Join voice',
    cycle_started_at: `${today}T00:00:00Z`,
  }),
});
const cls = await classRes.json();
if (!Array.isArray(cls)) {
  console.error('gagal buat kelas:', JSON.stringify(cls));
  process.exit(1);
}
const classId = cls[0].id;
console.log('kelas dibuat:', classId, 'jam', hhmmss);

// 3) daftarkan peserta
const joinRes = await fetch(`${BASE}/rest/v1/class_members`, {
  method: 'POST',
  headers: { ...auth, Prefer: 'return=minimal' },
  body: JSON.stringify({ class_id: classId, user_id: user.id, is_weekly_member: true }),
});
console.log('peserta terdaftar ->', joinRes.status);
