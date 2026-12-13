// Uji tulis study_sessions dan messages terhadap database nyata.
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

const peer = await (
  await fetch(`${B}/rest/v1/profiles?select=id,handle&handle=eq.mayaputri`, { headers: A })
).json();
if (!peer[0]) {
  console.error('partner mayaputri tidak ada');
  process.exit(1);
}
const peerId = peer[0].id;
console.log('me:', me, '| partner:', peer[0].handle, peerId);

// 1) study_sessions
const today = new Date().toISOString().slice(0, 10);
const sRes = await fetch(`${B}/rest/v1/study_sessions?select=id`, {
  method: 'POST',
  headers: { ...A, Prefer: 'return=representation' },
  body: JSON.stringify({
    owner_id: me,
    partner_id: peerId,
    topic: 'Uji Sesi',
    date: today,
    time: '19:00',
    mode: 'Online',
    location: 'Study Room 1',
  }),
});
const sBody = await sRes.json();
console.log('insert session:', sRes.status, JSON.stringify(sBody).slice(0, 120));
const sessId = Array.isArray(sBody) ? sBody[0]?.id : null;

// 2) messages
const mRes = await fetch(`${B}/rest/v1/messages?select=id`, {
  method: 'POST',
  headers: { ...A, Prefer: 'return=representation' },
  body: JSON.stringify({ sender_id: me, recipient_id: peerId, body: 'Halo dari uji otomatis' }),
});
const mBody = await mRes.json();
console.log('insert message:', mRes.status, JSON.stringify(mBody).slice(0, 120));

// 3) baca ulang dengan relasi
const read = await fetch(
  `${B}/rest/v1/study_sessions?select=topic,date,time,profiles!study_sessions_partner_id_fkey(handle,display_name)&id=eq.${sessId}`,
  { headers: A }
);
console.log('session relasi:', await read.text());

const msgs = await fetch(
  `${B}/rest/v1/messages?select=body,sender_id&or=(sender_id.eq.${me},recipient_id.eq.${me})&order=created_at.desc&limit=3`,
  { headers: A }
);
console.log('messages saya:', await msgs.text());

// 4) bersihkan data uji
await fetch(`${B}/rest/v1/study_sessions?id=eq.${sessId}`, { method: 'DELETE', headers: A });
await fetch(`${B}/rest/v1/messages?body=eq.${encodeURIComponent('Halo dari uji otomatis')}`, {
  method: 'DELETE',
  headers: A,
});
console.log('data uji dibersihkan');
