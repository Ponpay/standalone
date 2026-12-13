// Menyiapkan kelas uji beserta pesertanya, dengan pemeriksaan status.
import fs from 'node:fs';

const env = Object.fromEntries(
  fs
    .readFileSync('.env.local', 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const B = env.VITE_SUPABASE_URL;
const H = { apikey: env.VITE_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };

const tok = await (
  await fetch(`${B}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: H,
    body: JSON.stringify({ email: 'naufal.test.01@gmail.com', password: 'Standalone#2026' }),
  })
).json();
const A = { ...H, Authorization: `Bearer ${tok.access_token}` };

const me = (await (await fetch(`${B}/auth/v1/user`, { headers: A })).json()).id;

const peerRes = await fetch(`${B}/rest/v1/profiles?select=id,handle&handle=eq.mayaputri`, {
  headers: A,
});
const peer = await peerRes.json();
if (!peer[0]) {
  console.error('partner mayaputri tidak ditemukan — jalankan partners-seed-update.sql dulu');
  process.exit(1);
}
const peerId = peer[0].id;

// Bersihkan kelas lama milik user ini.
await fetch(`${B}/rest/v1/classes?host_id=eq.${me}`, { method: 'DELETE', headers: A });

const started = new Date(Date.now() - 60_000);
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(started);
const time = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}).format(started);

const classRes = await fetch(`${B}/rest/v1/classes?select=id`, {
  method: 'POST',
  headers: { ...A, Prefer: 'return=representation' },
  body: JSON.stringify({
    topic: 'Kelas Uji Pesan',
    host_id: me,
    date,
    time,
    mode: 'Online',
    channel: 'Lounge',
    seats: 8,
    note: 'uji messages',
    cycle_started_at: `${date}T00:00:00Z`,
  }),
});
const classBody = await classRes.json();
if (!Array.isArray(classBody)) {
  console.error('gagal buat kelas:', classRes.status, JSON.stringify(classBody));
  process.exit(1);
}
const classId = classBody[0].id;
console.log('kelas:', classId);

// Daftarkan dua anggota satu per satu agar status jelas.
for (const userId of [me, peerId]) {
  const res = await fetch(`${B}/rest/v1/class_members`, {
    method: 'POST',
    headers: { ...A, Prefer: 'return=minimal' },
    body: JSON.stringify({ class_id: classId, user_id: userId, is_weekly_member: true }),
  });
  console.log(`  anggota ${userId === me ? 'saya' : 'Maya'}: HTTP ${res.status}`);
}

// Verifikasi.
const check = await (
  await fetch(
    `${B}/rest/v1/class_members?select=user_id,profiles(handle,display_name)&class_id=eq.${classId}`,
    { headers: A }
  )
).json();
console.log('anggota terdaftar:', JSON.stringify(check));
