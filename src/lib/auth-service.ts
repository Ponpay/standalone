// Sinkronisasi profil dan sesi antara Supabase Auth dan state lokal.
//
// Supabase wajib dikonfigurasi: tidak ada lagi mode lokal/demo. Bila env belum
// diisi, fungsi mengembalikan error yang jelas agar tidak ada data palsu.

import {
  clearSessionUser,
  getSessionUser,
  setSessionUser,
  slugifyUser,
  type StandaloneLearningStyle,
  type StandaloneSessionUser,
} from '@/lib/auth-session';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

export type AuthResult =
  | { ok: true; user: StandaloneSessionUser | null }
  | { ok: false; message: string };

type ProfileRow = {
  id: string;
  handle: string;
  display_name: string;
  bio: string | null;
  gender: string | null;
  learning_styles: string[] | null;
  discord_id: string | null;
  topics: string[] | null;
  location: string | null;
  availability: string | null;
};

const LEARNING_STYLES: StandaloneLearningStyle[] = [
  'structured',
  'casual',
  'morning',
  'evening',
  'deep-focus',
  'discussion',
];

async function profileFromAuth(): Promise<StandaloneSessionUser | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  // getUser() memverifikasi ke server dan menyertakan `identities`, yang dipakai
  // untuk membaca Discord ID hasil OAuth. getSession() hanya membaca cache lokal.
  const { data: userData } = await supabase.auth.getUser();
  let authUser = userData.user ?? null;
  if (!authUser) {
    const { data: sessionData } = await supabase.auth.getSession();
    authUser = sessionData.session?.user ?? null;
  }
  if (!authUser) return null;

  // Discord ID bisa datang dari dua tempat:
  //  1. profiles.discord_id (penautan manual / hasil sinkronisasi)
  //  2. auth.identities (hasil OAuth lewat Supabase)
  const oauthDiscordId = (authUser.identities ?? [])
    .filter((identity) => identity.provider === 'discord')
    .map((identity) => identity.identity_data?.provider_id)
    .find((value): value is string => typeof value === 'string' && value.length > 0);

  const { data: profile, error } = await supabase
    .from('profiles')
    .select(
      'id, handle, display_name, bio, gender, learning_styles, discord_id, topics, location, availability'
    )
    .eq('id', authUser.id)
    .maybeSingle();

  if (error) throw new Error(error.message);

  const row = profile as ProfileRow | null;

  // Sinkronkan sekali: bila OAuth punya Discord ID tetapi kolom profil kosong,
  // isi otomatis supaya backend voice bisa memakainya.
  const resolvedDiscordId = row?.discord_id ?? oauthDiscordId ?? undefined;
  if (!row?.discord_id && oauthDiscordId) {
    await supabase.from('profiles').update({ discord_id: oauthDiscordId }).eq('id', authUser.id);
  }

  const handle = row?.handle ? `@${row.handle}` : `@${slugifyUser(authUser.email ?? authUser.id)}`;

  const user: StandaloneSessionUser = {
    userId: row?.handle ? row.handle : slugifyUser(authUser.email ?? authUser.id),
    name: row?.display_name ?? authUser.email?.split('@')[0] ?? '',
    handle,
    email: authUser.email ?? '',
    bio: row?.bio ?? '',
    gender: row?.gender === 'female' ? 'female' : 'male',
    learningStyles: (row?.learning_styles ?? []).filter((style): style is StandaloneLearningStyle =>
      LEARNING_STYLES.includes(style as StandaloneLearningStyle)
    ),
    discordId: resolvedDiscordId,
    topics: row?.topics ?? [],
    location: row?.location ?? '',
    availability: row?.availability ?? '',
  };

  setSessionUser(user);
  return user;
}

export async function signInWithPassword(email: string, password: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Supabase belum dikonfigurasi' };

  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, message: error.message };

  try {
    return { ok: true, user: await profileFromAuth() };
  } catch (error) {
    return { ok: false, message: (error as Error).message };
  }
}

export async function signUpWithPassword(input: {
  email: string;
  password: string;
  displayName: string;
  handle: string;
  gender: 'male' | 'female';
}): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Supabase belum dikonfigurasi' };

  const handle = slugifyUser(input.handle);

  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: { display_name: input.displayName.trim(), handle, gender: input.gender },
    },
  });

  if (error) {
    // "Database error saving new user" biasanya berarti handle sudah dipakai
    // (profiles.handle unik) — bukan masalah email maupun password.
    const raw = error.message ?? '';
    const message = raw.includes('Database error saving new user')
      ? 'Pendaftaran gagal: username itu kemungkinan sudah dipakai. Coba username lain.'
      : raw;
    return { ok: false, message };
  }

  // Trigger handle_new_user sudah membuat baris profil dari metadata.
  if (data.user && data.session) {
    await supabase
      .from('profiles')
      .update({ gender: input.gender })
      .eq('id', data.user.id);
  }

  if (!data.session) {
    return {
      ok: false,
      message: 'Pendaftaran berhasil. Cek email untuk konfirmasi sebelum masuk.',
    };
  }

  try {
    return { ok: true, user: await profileFromAuth() };
  } catch (error) {
    return { ok: false, message: (error as Error).message };
  }
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  if (supabase) await supabase.auth.signOut();
  clearSessionUser();
}

export async function restoreSession(): Promise<StandaloneSessionUser | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const user = await profileFromAuth();
    if (user) return user;
  } catch {
    // Sesi lokal hanya dipakai untuk hydrate UI; data tetap dari Supabase.
  }
  return getSessionUser();
}

export async function saveProfile(user: StandaloneSessionUser): Promise<AuthResult> {
  const supabase = getSupabase();
  setSessionUser(user);
  if (!supabase) return { ok: false, message: 'Supabase belum dikonfigurasi' };

  const { data: sessionData } = await supabase.auth.getSession();
  const authUser = sessionData.session?.user;
  if (!authUser) return { ok: false, message: 'Sesi berakhir, silakan masuk ulang' };

  const { error } = await supabase
    .from('profiles')
    .update({
      display_name: user.name,
      handle: slugifyUser(user.handle),
      bio: user.bio,
      gender: user.gender ?? 'male',
      learning_styles: user.learningStyles ?? [],
      topics: user.topics ?? [],
      location: user.location ?? '',
      availability: user.availability ?? '',
      updated_at: new Date().toISOString(),
    })
    .eq('id', authUser.id);

  if (error) return { ok: false, message: error.message };
  return { ok: true, user };
}
