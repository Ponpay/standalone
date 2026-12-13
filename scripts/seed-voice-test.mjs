#!/bin/node
// Skrip bantu untuk membuat kelas uji agar tombol "Join voice" muncul.
// Tidak dipakai aplikasi; hanya untuk verifikasi manual.

import fs from 'node:fs';
import path from 'node:path';

const envPath = path.resolve(process.cwd(), '.env.local');
const env = Object.fromEntries(
  fs
    .readFileSync(envPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const i = line.indexOf('=');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    })
);

const BASE = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_ANON_KEY;
const EMAIL = process.argv[2];
const PASSWORD = process.argv[3];

const headers = { apikey: KEY, 'Content-Type': 'application/json' };

const tokenRes = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
});
const session = await tokenRes.json();
if (!session.access_token) {
  console.error('Gagal login:', JSON.stringify(session));
  process.exit(1);
}

const auth = { ...headers, Authorization: `Bearer ${session.access_token}` };
const userRes = await fetch(`${BASE}/auth/v1/user`, { headers: auth });
const user = await userRes.json();

const now = new Date();
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
// Mulai 1 menit lalu supaya kelas dianggap berjalan (voice terbuka, belum selesai).
const started = new Date(now.getTime() - 60 * 1000);
const hhmm = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}).format(started);

const classRes = await fetch(`${BASE}/rest/v1/classes?select=id`, {
  method: 'POST',
  headers: { ...auth, Prefer: 'return=representation' },
  body: JSON.stringify({
    topic: 'Voice Uji',
    host_id: user.id,
    date: today,
    time: hhmm,
    mode: 'Online',
    channel: 'Study Room 1',
    seats: 8,
    note: 'kelas untuk uji tombol voice',
    cycle_started_at: `${today}T00:00:00Z`,
  }),
});
const cls = await classRes.json();
if (!Array.isArray(cls)) {
  console.error('Gagal buat kelas:', JSON.stringify(cls));
  process.exit(1);
}
const classId = cls[0].id;

const joinRes = await fetch(`${BASE}/rest/v1/class_members`, {
  method: 'POST',
  headers: { ...auth, Prefer: 'return=minimal' },
  body: JSON.stringify({ class_id: classId, user_id: user.id, is_weekly_member: true }),
});
console.log('join status:', joinRes.status);
console.log('CLASS_ID=' + classId);
