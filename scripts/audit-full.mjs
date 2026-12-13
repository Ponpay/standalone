// Audit menyeluruh: memeriksa setiap klaim fungsional terhadap database nyata.
// Setiap baris melaporkan PASS/FAIL beserta buktinya.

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
const ANON = env.VITE_SUPABASE_ANON_KEY;
const VOICE = env.VITE_VOICE_API_URL || 'http://localhost:8787';

let pass = 0;
let fail = 0;
const results = [];

function record(name, ok, detail) {
  if (ok) pass += 1;
  else fail += 1;
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const H = { apikey: ANON, 'Content-Type': 'application/json' };

// ---- 1. Auth
const bad = await fetch(`${B}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: H,
  body: JSON.stringify({ email: 'naufal.test.01@gmail.com', password: 'salah-sekali' }),
});
record('auth menolak password salah', bad.status === 400, `HTTP ${bad.status}`);

const tokRes = await fetch(`${B}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: H,
  body: JSON.stringify({ email: 'naufal.test.01@gmail.com', password: 'Standalone#2026' }),
});
const tok = await tokRes.json();
record('auth menerima password benar', tokRes.status === 200 && !!tok.access_token, `HTTP ${tokRes.status}`);

const A = { ...H, Authorization: `Bearer ${tok.access_token}` };
const user = await (await fetch(`${B}/auth/v1/user`, { headers: A })).json();
record('profil otomatis dibuat saat signup', !!user.id, user.id ?? 'tidak ada');

// ---- 2. RLS
const anonClasses = await fetch(`${B}/rest/v1/classes?select=id&limit=1`, { headers: H });
record('anon ditolak membaca classes', anonClasses.status === 401, `HTTP ${anonClasses.status}`);

const anonCourses = await fetch(`${B}/rest/v1/courses?select=id&limit=10`, { headers: H });
const courses = await anonCourses.json();
record('katalog kursus terbaca tanpa login', anonCourses.status === 200 && courses.length > 0, `${courses.length} baris`);

const anonPartner = await fetch(`${B}/rest/v1/study_partners?select=handle&limit=10`, { headers: H });
const partners = await anonPartner.json();
record('partner terbaca dari view', anonPartner.status === 200 && partners.length >= 8, `${partners.length} partner`);

// ---- 3. Identitas Discord
record('discord_id tertaut di profil', typeof user.identities?.find((i) => i.provider === 'discord')?.identity_data?.provider_id === 'string', user.identities?.map((i) => i.provider).join(','));

// ---- 4. Kelas: buat, join, review, hapus
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const now = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false,
}).format(new Date());

const madeClass = await fetch(`${B}/rest/v1/classes?select=id`, {
  method: 'POST',
  headers: { ...A, Prefer: 'return=representation' },
  body: JSON.stringify({
    topic: 'Audit Kelas', host_id: user.id, date: today, time: now,
    mode: 'Online', channel: 'Lounge', seats: 4, note: 'audit',
    cycle_started_at: `${today}T00:00:00Z`,
  }),
});
const madeBody = await madeClass.json();
const classId = Array.isArray(madeBody) ? madeBody[0]?.id : null;
record('buka kelas', madeClass.status === 201 && !!classId, `HTTP ${madeClass.status}`);

const joinRes = await fetch(`${B}/rest/v1/class_members`, {
  method: 'POST', headers: { ...A, Prefer: 'return=minimal' },
  body: JSON.stringify({ class_id: classId, user_id: user.id, is_weekly_member: true }),
});
record('join kelas', joinRes.status === 201, `HTTP ${joinRes.status}`);

const revRes = await fetch(`${B}/rest/v1/class_reviews`, {
  method: 'POST', headers: { ...A, Prefer: 'return=minimal' },
  body: JSON.stringify({ class_id: classId, user_id: user.id, rating: 5, comment: 'audit' }),
});
record('kirim review', revRes.status === 201, `HTTP ${revRes.status}`);

const leaveRes = await fetch(`${B}/rest/v1/class_members?class_id=eq.${classId}&user_id=eq.${user.id}`, {
  method: 'DELETE', headers: A,
});
record('decline (hapus keanggotaan)', leaveRes.status === 204, `HTTP ${leaveRes.status}`);

// ---- 5. Sesi belajar
const sessRes = await fetch(`${B}/rest/v1/study_sessions?select=id`, {
  method: 'POST', headers: { ...A, Prefer: 'return=representation' },
  body: JSON.stringify({
    owner_id: user.id, topic: 'Audit Sesi', date: today, time: '19:00',
    mode: 'Online', location: 'Lounge',
  }),
});
const sessBody = await sessRes.json();
const sessId = Array.isArray(sessBody) ? sessBody[0]?.id : null;
record('buat sesi belajar', sessRes.status === 201 && !!sessId, `HTTP ${sessRes.status}`);

const sessDel = await fetch(`${B}/rest/v1/study_sessions?id=eq.${sessId}`, { method: 'DELETE', headers: A });
record('hapus sesi belajar', sessDel.status === 204, `HTTP ${sessDel.status}`);

// ---- 6. Pesan
const peer = await (await fetch(`${B}/rest/v1/profiles?select=id&handle=eq.mayaputri`, { headers: A })).json();
const msgRes = await fetch(`${B}/rest/v1/messages?select=id`, {
  method: 'POST', headers: { ...A, Prefer: 'return=representation' },
  body: JSON.stringify({ sender_id: user.id, recipient_id: peer[0].id, body: 'audit pesan' }),
});
const msgBody = await msgRes.json();
const msgId = Array.isArray(msgBody) ? msgBody[0]?.id : null;
record('kirim pesan', msgRes.status === 201 && !!msgId, `HTTP ${msgRes.status}`);

const msgDel = await fetch(`${B}/rest/v1/messages?id=eq.${msgId}`, { method: 'DELETE', headers: A });
record('hapus pesan sendiri', msgDel.status === 204, `HTTP ${msgDel.status} (butuh fix-messages-delete.sql)`);

// ---- 7. Voice backend
try {
  const health = await (await fetch(`${VOICE}/api/health`)).json();
  record('backend voice hidup', health.ok === true, `discord ready: ${health.discord?.ready}`);
  record('bot Discord tersambung', health.discord?.ready === true, health.discord?.reason ?? 'ok');
  record(
    'channel dipetakan untuk deep link',
    !!health.guildId && Object.keys(health.channelIds ?? {}).length >= 3,
    `${Object.keys(health.channelIds ?? {}).length} channel`
  );
} catch (error) {
  record('backend voice hidup', false, error.message);
}

// ---- 8. Bersihkan
await fetch(`${B}/rest/v1/classes?id=eq.${classId}`, { method: 'DELETE', headers: A });

console.log(results.join('\n'));
console.log(`\nRINGKASAN: ${pass} lulus, ${fail} gagal`);
process.exit(fail === 0 ? 0 : 1);
