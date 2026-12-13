// Klien untuk backend Discord di server/ (Express + discord.js).
//
// Alur yang diminta produk:
//   1. User klik "Join voice" di web.
//   2. Web meminta backend memberi role sementara + membuka jendela akses.
//   3. User masuk voice channel; bot mengeluarkan siapa pun tanpa role.
//   4. Saat sesi berakhir, role dicabut.
//
// Kalau backend atau bot belum siap, fungsi ini mengembalikan pesan yang jelas
// supaya UI bisa menampilkan alasan, bukan gagal diam-diam.

import { getSupabase } from '@/lib/supabase';

const BASE_URL = (import.meta.env.VITE_VOICE_API_URL as string | undefined)?.trim() ?? '';

// Token Supabase dipakai backend untuk memastikan pemanggil benar-benar user
// yang punya kelas berjalan (bukan sekadar menebak endpoint).
async function authHeaders(): Promise<Record<string, string>> {
  const supabase = getSupabase();
  if (!supabase) return {};
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export type VoiceStatus = {
  ok: boolean;
  ready: boolean;
  reason?: string;
  channels?: string[];
  // Untuk deep link: server & channel ID hasil pemetaan nama -> ID.
  guildId?: string;
  channelIds?: Record<string, string>;
};

export type VoiceJoinResult = {
  ok: boolean;
  channelLabel?: string;
  member?: string;
  expiresAt?: string;
  message?: string;
  // true bila pemanggil sebaiknya membuka Discord secara manual
  fallbackToDiscord?: boolean;
};

export function isVoiceApiConfigured(): boolean {
  return Boolean(BASE_URL);
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: response.status, body } as T;
}

export async function fetchVoiceStatus(): Promise<VoiceStatus> {
  if (!isVoiceApiConfigured()) {
    return { ok: false, ready: false, reason: 'VITE_VOICE_API_URL belum diisi' };
  }
  try {
    const { status, body } = await call<{
      status: number;
      body: {
        ok?: boolean;
        discord?: { ready?: boolean; reason?: string };
        channels?: string[];
        guildId?: string;
        channelIds?: Record<string, string>;
      };
    }>('/api/health');
    if (status !== 200) {
      return { ok: false, ready: false, reason: `backend menjawab HTTP ${status}` };
    }
    return {
      ok: true,
      ready: Boolean(body?.discord?.ready),
      reason: body?.discord?.reason ?? undefined,
      channels: body?.channels ?? [],
      guildId: body?.guildId,
      channelIds: body?.channelIds,
    };
  } catch (error) {
    return { ok: false, ready: false, reason: (error as Error).message };
  }
}

// Deep link Discord: membuka aplikasi Discord langsung di voice channel.
// Format resmi Discord: discord://-/channels/<guild>/<channel>
export function discordChannelUrl(guildId: string, channelId: string): string {
  return `discord://-/channels/${guildId}/${channelId}`;
}

export function discordWebChannelUrl(guildId: string, channelId: string): string {
  return `https://discord.com/channels/${guildId}/${channelId}`;
}

export async function joinVoice(
  channelLabel: string,
  discordUserId: string
): Promise<VoiceJoinResult> {
  if (!isVoiceApiConfigured()) {
    return { ok: false, fallbackToDiscord: true, message: 'Backend voice belum dikonfigurasi' };
  }

  // Tanpa discordId kita tidak bisa memberi role. Tetap tanya backend supaya
  // pengguna mendapat alasan yang akurat (bot belum siap / channel belum dipetakan).
  if (!discordUserId) {
    const health = await fetchVoiceStatus();
    return {
      ok: false,
      fallbackToDiscord: true,
      message: health.ready
        ? 'Akun Discord belum ditautkan ke profil, jadi akses voice belum bisa dibuka otomatis.'
        : `Bot Discord belum aktif: ${health.reason ?? 'tidak diketahui'}`,
    };
  }

  try {
    const { status, body } = await call<{ status: number; body: Record<string, unknown> }>(
      '/api/voice/join',
      {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ channelLabel, discordUserId }),
      }
    );

    if (status === 200 && body?.ok) {
      return {
        ok: true,
        channelLabel: body.channelLabel as string,
        member: body.member as string,
        expiresAt: body.expiresAt as string,
      };
    }

    // Bot belum siap (503) atau channel belum dipetakan (404): tetap beri jalan
    // masuk manual, tapi UI wajib memberi tahu bahwa akses belum terkunci.
    return {
      ok: false,
      fallbackToDiscord: true,
      message:
        (body?.error as string) ??
        (body?.detail as string) ??
        `backend menjawab HTTP ${status}`,
    };
  } catch (error) {
    return { ok: false, fallbackToDiscord: true, message: (error as Error).message };
  }
}

// Pencabut akses kedaluwarsa. Di Vercel Hobby cron hanya 1x/hari, jadi ini
// dipanggil setiap dashboard dibuka supaya role tidak nyangkut.
export async function sweepVoiceAccess(): Promise<void> {
  if (!isVoiceApiConfigured()) return;
  try {
    await fetch(`${BASE_URL}/api/voice/sweep`, { method: 'GET' });
  } catch {
    // Diamkan: ini pekerjaan latar, bukan aksi user.
  }
}

export async function leaveVoice(
  channelLabel: string,
  discordUserId: string
): Promise<VoiceJoinResult> {
  if (!isVoiceApiConfigured() || !discordUserId) {
    return { ok: true, message: 'tidak ada akses yang perlu dicabut' };
  }
  try {
    const { status, body } = await call<{ status: number; body: Record<string, unknown> }>(
      '/api/voice/leave',
      {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ channelLabel, discordUserId }),
      }
    );
    if (status === 200) {
      return { ok: true, message: body?.reason ? String(body.reason) : undefined };
    }
    return { ok: false, message: `backend menjawab HTTP ${status}` };
  } catch (error) {
    return { ok: false, message: (error as Error).message };
  }
}
