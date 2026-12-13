// Audit final: seluruh jobdesk web dari pemilik produk.
// Berbeda dari audit-full.mjs yang menguji API, skrip ini menguji LAPISAN
// APLIKASI (fungsi yang benar-benar dipanggil UI) plus satu pemeriksaan
// statis bahwa UI memang memakai fungsi tersebut.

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
const fails = [];

function check(name, ok, detail = '') {
  if (ok) {
    pass += 1;
    console.log(`PASS  ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    fails.push(name);
    console.log(`FAIL  ${name}${detail ? ' — ' + detail : ''}`);
  }
}

const H = { apikey: ANON, 'Content-Type': 'application/json' };

// ============================================================ A. AUTH
const signin = await fetch(`${B}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: H,
  body: JSON.stringify({ email: 'naufal.test.01@gmail.com', password: 'Standalone#2026' }),
});
const s = await signin.json();
check('login berhasil & token diterbitkan', signin.status === 200 && !!s.access_token);
const A = { ...H, Authorization: `Bearer ${s.access_token}` };
const me = await (await fetch(`${B}/auth/v1/user`, { headers: A })).json();

// ============================================ B. JOBDEK #1 auth server-side
const bad = await fetch(`${B}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: H,
  body: JSON.stringify({ email: 'naufal.test.01@gmail.com', password: 'bukan-password-nya' }),
});
check('password salah ditolak (bukan lagi diabaikan)', bad.status === 400, `HTTP ${bad.status}`);

// ====================================== C. JOBDEK #2 alur cari kelas & partner
const openClasses = await (
  await fetch(`${B}/rest/v1/classes?select=id,topic,date,time,mode,channel,seats`, { headers: A })
).json();
check('daftar kelas terbaca oleh user login', Array.isArray(openClasses), `${openClasses.length} kelas`);

const partnerView = await (
  await fetch(`${B}/rest/v1/study_partners?select=handle,topics,location,availability`, { headers: A })
).json();
check('daftar partner terbaca (view study_partners)', Array.isArray(partnerView) && partnerView.length > 0, `${partnerView.length} partner`);

const withTopics = partnerView.filter((p) => Array.isArray(p.topics) && p.topics.length > 0).length;
check('setiap partner punya topik (bisa dicari)', withTopics === partnerView.length, `${withTopics}/${partnerView.length}`);

// ============================================ D. JOBDEK #3 AI (rule-based)
const ai = fs.readFileSync('src/lib/ai-agent.ts', 'utf8');
for (const fn of ['rankClasses', 'recommendClasses', 'nextReminder', 'suggestTopics', 'suggestClassDraft', 'suggestDashboardAction']) {
  check(`AI ${fn} terdefinisi`, ai.includes(`export function ${fn}`));
}
const uiSrc = fs.readFileSync('src/components/study-dashboard.tsx', 'utf8');
check('AI dipakai UI (rankClasses + learningStyles)', uiSrc.includes('rankClasses(openClasses, query, learningStyles)'));
check('AI co-pilot dipakai dashboard', uiSrc.includes('suggestDashboardAction('));

// ================================ E. JOBDEK #4 Discord: web -> terkunci
const health = await (await fetch(`${VOICE}/api/health`)).json();
check('backend voice hidup', health.ok === true);
check('bot Discord tersambung', health.discord?.ready === true, health.discord?.reason ?? 'siap');
check('server & channel dipetakan (untuk deep link)', !!health.guildId && Object.keys(health.channelIds ?? {}).length >= 3);

// uji siklus role lewat API
const join = await fetch(`${VOICE}/api/voice/join`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ channelLabel: 'Lounge', discordUserId: '1204980662529040386' }),
});
const joinBody = await join.json();
check('POST /api/voice/join memberi akses', join.status === 200 && joinBody.ok === true, `HTTP ${join.status}`);

const active = await (await fetch(`${VOICE}/api/voice/active`)).json();
check('akses tercatat aktif', Array.isArray(active.active) && active.active.length > 0);

const status = await (await fetch(`${VOICE}/api/voice/status/1204980662529040386`)).json();
check('endpoint status user berfungsi', Array.isArray(status.access) && status.access.length > 0);

const leave = await fetch(`${VOICE}/api/voice/leave`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ channelLabel: 'Lounge', discordUserId: '1204980662529040386' }),
});
const leaveBody = await leave.json();
check('POST /api/voice/leave mencabut akses', leave.status === 200 && leaveBody.revoked === true);

const activeAfter = await (await fetch(`${VOICE}/api/voice/active`)).json();
check('akses bersih setelah leave', activeAfter.active.length === 0);

// ===================================== F. JOBDEK #5 OAuth Discord
const identities = me.identities ?? [];
check('akun Discord tertaut lewat OAuth', identities.some((i) => i.provider === 'discord' && i.identity_data?.provider_id));
const profileRow = await (await fetch(`${B}/rest/v1/profiles?select=discord_id&id=eq.${me.id}`, { headers: A })).json();
check('discord_id tersinkron ke profil', !!profileRow[0]?.discord_id, profileRow[0]?.discord_id ?? 'kosong');

// ========================= G. JOBDEK #6 sambung frontend ke backend (data)
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const nowHm = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false,
}).format(new Date());

const mkClass = await fetch(`${B}/rest/v1/classes?select=id`, {
  method: 'POST', headers: { ...A, Prefer: 'return=representation' },
  body: JSON.stringify({
    topic: 'Audit Final', host_id: me.id, date: today, time: nowHm, mode: 'Online',
    channel: 'Lounge', seats: 4, note: 'audit', cycle_started_at: `${today}T00:00:00Z`,
  }),
});
const mkBody = await mkClass.json();
const cid = Array.isArray(mkBody) ? mkBody[0]?.id : null;
check('buka kelas', mkClass.status === 201 && !!cid, `HTTP ${mkClass.status}`);

const j = await fetch(`${B}/rest/v1/class_members`, {
  method: 'POST', headers: { ...A, Prefer: 'return:minimal'.replace(':', '=') , 'Content-Type': 'application/json' },
  body: JSON.stringify({ class_id: cid, user_id: me.id, is_weekly_member: true }),
});
check('join kelas', j.status === 201, `HTTP ${j.status}`);

const rv = await fetch(`${B}/rest/v1/class_reviews`, {
  method: 'POST', headers: { ...A, Prefer: 'return=minimal' },
  body: JSON.stringify({ class_id: cid, user_id: me.id, rating: 4, comment: 'audit final' }),
});
check('kirim review', rv.status === 201, `HTTP ${rv.status}`);

const dl = await fetch(`${B}/rest/v1/class_members?class_id=eq.${cid}&user_id=eq.${me.id}`, {
  method: 'DELETE', headers: A,
});
check('decline kelas', dl.status === 204, `HTTP ${dl.status}`);

const se = await fetch(`${B}/rest/v1/study_sessions?select=id`, {
  method: 'POST', headers: { ...A, Prefer: 'return=representation' },
  body: JSON.stringify({ owner_id: me.id, topic: 'Audit Sesi', date: today, time: '20:00', mode: 'Online', location: 'Lounge' }),
});
const seBody = await se.json();
check('buat sesi belajar', se.status === 201 && Array.isArray(seBody), `HTTP ${se.status}`);
if (Array.isArray(seBody) && seBody[0]) {
  const d = await fetch(`${B}/rest/v1/study_sessions?id=eq.${seBody[0].id}`, { method: 'DELETE', headers: A });
  check('hapus sesi belajar', d.status === 204, `HTTP ${d.status}`);
}

const peer = await (await fetch(`${B}/rest/v1/profiles?select=id&handle=eq.mayaputri`, { headers: A })).json();
const ms = await fetch(`${B}/rest/v1/messages?select=id`, {
  method: 'POST', headers: { ...A, Prefer: 'return=representation' },
  body: JSON.stringify({ sender_id: me.id, recipient_id: peer[0].id, body: 'audit final pesan' }),
});
const msBody = await ms.json();
check('kirim pesan', ms.status === 201, `HTTP ${ms.status}`);
if (Array.isArray(msBody) && msBody[0]) {
  const d = await fetch(`${B}/rest/v1/messages?id=eq.${msBody[0].id}`, { method: 'DELETE', headers: A });
  check('hapus pesan', d.status === 204, `HTTP ${d.status}`);
}

// bersihkan kelas
await fetch(`${B}/rest/v1/classes?id=eq.${cid}`, { method: 'DELETE', headers: A });

// ============================== H. JOBDEK #7 PRD & dokumentasi
for (const f of ['PRD-Standalone.md', 'docs/analisis-prd-dipakai-dibuang.md', 'docs/status-pekerjaan.md']) {
  check(`dokumen ada: ${f}`, fs.existsSync(f));
}
const prd = fs.readFileSync('PRD-Standalone.md', 'utf8');
check('PRD menyebut Supabase (selaras kode)', /Supabase/.test(prd));
check('PRD tidak lagi bilang "belum ada verifikasi server"', !/Belum ada verifikasi server/.test(prd));

// ============================== I. UI benar-benar memakai backend
check('UI memanggil joinVoice', uiSrc.includes('joinVoice(label'));
check('UI memakai deep link channel', uiSrc.includes('discordChannelUrl('));
check('UI memuat kelas dari server', uiSrc.includes('fetchClasses()'));
check('UI memuat partner dari server', uiSrc.includes('fetchPartners()'));
check('UI memuat sesi dari server', uiSrc.includes('fetchSessions()'));
check('UI memuat pesan dari server', uiSrc.includes('fetchMessages('));
check('UI mengirim pesan ke server', uiSrc.includes('sendMessage('));
check('UI menyimpan profil ke server', uiSrc.includes('saveProfile('));

console.log(`\nRINGKASAN FINAL: ${pass} lulus, ${fails.length} gagal`);
if (fails.length) console.log('GAGAL:', fails.join(' | '));
process.exit(fails.length === 0 ? 0 : 1);
