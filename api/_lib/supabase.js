// Klien Supabase untuk verifikasi identitas pemanggil API.
//
// Fungsi serverless tidak punya sesi sendiri: token akses Supabase dikirim
// frontend lewat header Authorization, lalu diverifikasi ke Supabase.

const URL = (process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '').trim();
const KEY = (process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export function isSupabaseConfigured() {
  return Boolean(URL && KEY);
}

function authHeaders(token) {
  return { apikey: KEY, Authorization: `Bearer ${token}` };
}

export async function userFromToken(token) {
  if (!token) return { ok: false, reason: 'Header Authorization kosong' };
  if (!isSupabaseConfigured()) return { ok: false, reason: 'Supabase belum dikonfigurasi di server' };

  const response = await fetch(`${URL}/auth/v1/user`, { headers: authHeaders(token) });
  if (response.status !== 200) {
    return { ok: false, reason: 'Sesi Supabase tidak valid atau kedaluwarsa' };
  }
  const user = await response.json();
  if (!user?.id) return { ok: false, reason: 'Token tidak memuat user' };
  return { ok: true, user };
}

// Discord ID milik pemanggil (dari profilnya sendiri).
export async function discordIdFor(token, userId) {
  const response = await fetch(
    `${URL}/rest/v1/profiles?id=eq.${userId}&select=discord_id`,
    { headers: authHeaders(token) }
  );
  if (response.status !== 200) return { ok: false, reason: `Supabase menjawab HTTP ${response.status}` };
  const rows = await response.json();
  const discordId = Array.isArray(rows) && rows[0] ? rows[0].discord_id : null;
  return { ok: true, discordId: discordId ?? null };
}

// Kelas milik pemanggil yang jendelanya sedang berjalan.
export async function activeClassFor(token, windowMinutes) {
  const response = await fetch(
    `${URL}/rest/v1/class_members?select=class_id,classes(id,topic,date,time)&limit=100`,
    { headers: authHeaders(token) }
  );
  if (response.status !== 200) {
    return { ok: false, reason: `Supabase menjawab HTTP ${response.status}` };
  }
  const rows = await response.json();
  const now = Date.now();
  const grace = 15 * 60 * 1000;

  for (const row of Array.isArray(rows) ? rows : []) {
    const cls = row?.classes;
    if (!cls?.date) continue;
    const time = (cls.time ?? '00:00').slice(0, 5);
    const start = new Date(`${cls.date}T${time}:00`).getTime();
    if (Number.isNaN(start)) continue;
    if (now >= start - grace && now <= start + windowMinutes * 60 * 1000) {
      return { ok: true, cls };
    }
  }
  return { ok: false, reason: 'Kamu tidak punya kelas yang sedang berjalan' };
}
