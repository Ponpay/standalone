// Akses data kelas ke Supabase.
//
// Tabel: classes, class_members, class_reviews.
// Bentuk data disesuaikan dengan CommunityClass agar UI tidak perlu berubah.
//
// Catatan identitas: CommunityClass memakai userId berupa slug handle
// (mis. "muhe"), sedangkan tabel memakai uuid. Konversi dilakukan di sini.

import { getSupabase } from '@/lib/supabase';
import type { ClassReview, CommunityClass } from '@/lib/types';

type ClassRow = {
  id: string;
  topic: string;
  host_id: string;
  date: string;
  time: string;
  mode: 'Online' | 'Offline';
  channel: string | null;
  location: string | null;
  seats: number;
  note: string | null;
  cycle_started_at: string | null;
  profiles: { id: string; handle: string; display_name: string } | null;
  class_members: { user_id: string; is_weekly_member: boolean; profiles: { handle: string; display_name: string } | null }[];
  class_reviews: { user_id: string; rating: number; comment: string | null; profiles: { handle: string; display_name: string } | null }[];
};

const CLASS_SELECT = `
  id, topic, host_id, date, time, mode, channel, location, seats, note, cycle_started_at,
  profiles!classes_host_id_fkey ( id, handle, display_name ),
  class_members ( user_id, is_weekly_member, profiles ( handle, display_name ) ),
  class_reviews ( user_id, rating, comment, profiles ( handle, display_name ) )
`;

function normalizeTime(value: string | null | undefined): string {
  if (!value) return '00:00';
  return value.slice(0, 5);
}

function rowToClass(row: ClassRow): CommunityClass {
  const participants: string[] = [];
  const weeklyMembers: string[] = [];
  const nameByHandle = new Map<string, string>();

  for (const member of row.class_members ?? []) {
    const handle = member.profiles?.handle ?? member.user_id.slice(0, 8);
    participants.push(handle);
    if (member.is_weekly_member) weeklyMembers.push(handle);
    if (member.profiles?.display_name) nameByHandle.set(handle, member.profiles.display_name);
  }

  const reviews: ClassReview[] = (row.class_reviews ?? []).map((review) => {
    const handle = review.profiles?.handle ?? review.user_id.slice(0, 8);
    return {
      userId: handle,
      userName: review.profiles?.display_name ?? handle,
      rating: review.rating,
      comment: review.comment ?? undefined,
    };
  });

  return {
    id: row.id,
    topic: row.topic,
    hostId: row.profiles?.handle ?? row.host_id.slice(0, 8),
    hostName: row.profiles?.display_name ?? 'Host',
    hostHandle: row.profiles?.handle ? `@${row.profiles.handle}` : '@host',
    date: row.date,
    time: normalizeTime(row.time),
    mode: row.mode,
    channel: row.channel ?? undefined,
    location: row.location ?? undefined,
    seats: row.seats,
    participants,
    note: row.note ?? undefined,
    reviews,
    cycleStartedAt: row.cycle_started_at ?? undefined,
    weeklyMembers,
  };
}

export async function fetchClasses(): Promise<{ ok: boolean; classes: CommunityClass[]; message?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, classes: [], message: 'Supabase belum dikonfigurasi' };

  const { data, error } = await supabase.from('classes').select(CLASS_SELECT).order('date', { ascending: true });

  if (error) return { ok: false, classes: [], message: error.message };
  return { ok: true, classes: (data as unknown as ClassRow[]).map(rowToClass) };
}

async function currentProfileId(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function joinClass(classId: string): Promise<{ ok: boolean; message?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Supabase belum dikonfigurasi' };

  const userId = await currentProfileId();
  if (!userId) return { ok: false, message: 'Sesi berakhir, silakan masuk ulang' };

  const { error } = await supabase
    .from('class_members')
    .insert({ class_id: classId, user_id: userId, is_weekly_member: true });

  if (error && error.code !== '23505') return { ok: false, message: error.message };
  return { ok: true };
}

export async function leaveClass(classId: string): Promise<{ ok: boolean; message?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Supabase belum dikonfigurasi' };

  const userId = await currentProfileId();
  if (!userId) return { ok: false, message: 'Sesi berakhir, silakan masuk ulang' };

  const { error } = await supabase.from('class_members').delete().eq('class_id', classId).eq('user_id', userId);

  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function createClass(input: {
  topic: string;
  date: string;
  time: string;
  mode: 'Online' | 'Offline';
  channel?: string;
  location?: string;
  seats: number;
  note?: string;
}): Promise<{ ok: boolean; message?: string; id?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Supabase belum dikonfigurasi' };

  const userId = await currentProfileId();
  if (!userId) return { ok: false, message: 'Sesi berakhir, silakan masuk ulang' };

  const { data, error } = await supabase
    .from('classes')
    .insert({
      topic: input.topic,
      host_id: userId,
      date: input.date,
      time: input.time,
      mode: input.mode,
      channel: input.mode === 'Online' ? input.channel ?? null : null,
      location: input.mode === 'Offline' ? input.location ?? null : null,
      seats: input.seats,
      note: input.note ?? null,
      cycle_started_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (error) return { ok: false, message: error.message };

  const classId = (data as { id: string }).id;
  const { error: joinError } = await supabase
    .from('class_members')
    .insert({ class_id: classId, user_id: userId, is_weekly_member: true });

  if (joinError) {
    await supabase.from('classes').delete().eq('id', classId);
    return { ok: false, message: joinError.message };
  }
  return { ok: true, id: classId };
}

export async function submitReview(
  classId: string,
  rating: number,
  comment?: string
): Promise<{ ok: boolean; message?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Supabase belum dikonfigurasi' };

  const userId = await currentProfileId();
  if (!userId) return { ok: false, message: 'Sesi berakhir, silakan masuk ulang' };

  const { error } = await supabase
    .from('class_reviews')
    .upsert(
      { class_id: classId, user_id: userId, rating, comment: comment ?? null },
      { onConflict: 'class_id,user_id' }
    );

  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

/**
 * Host memulai kelasnya sekarang: geser tanggal & jam mulai ke saat ini.
 * Berguna saat semua peserta sudah siap lebih awal, dan membuat alur
 * "join voice" bisa dicoba tanpa menunggu jadwal terwujud.
 */
export async function startClassNow(classId: string): Promise<{ ok: boolean; message?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Supabase belum dikonfigurasi' };

  const userId = await currentProfileId();
  if (!userId) return { ok: false, message: 'Sesi berakhir, silakan masuk ulang' };

  const { data: hostRow, error: hostError } = await supabase
    .from('classes')
    .select('host_id')
    .eq('id', classId)
    .single();
  if (hostError) return { ok: false, message: hostError.message };
  if ((hostRow as { host_id: string }).host_id !== userId) {
    return { ok: false, message: 'Hanya host yang bisa memulai kelas' };
  }

  // Pakai jam lokal browser (getter Date sudah menghasilkan waktu lokal),
  // JANGAN menambah offset lagi — penambahan 7 jam membuat kelas bergeser
  // ke masa depan dan tombol Join voice tidak pernah muncul.
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  const { error } = await supabase
    .from('classes')
    .update({ date, time, cycle_started_at: new Date().toISOString() })
    .eq('id', classId);
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function restartWeek(classId: string, nextDate: string): Promise<{ ok: boolean; message?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Supabase belum dikonfigurasi' };

  const userId = await currentProfileId();
  if (!userId) return { ok: false, message: 'Sesi berakhir, silakan masuk ulang' };

  const { data: hostRow, error: hostError } = await supabase
    .from('classes')
    .select('host_id')
    .eq('id', classId)
    .single();

  if (hostError) return { ok: false, message: hostError.message };
  const hostId = (hostRow as { host_id: string }).host_id;
  if (hostId !== userId) return { ok: false, message: 'Hanya host yang bisa membuka minggu baru' };

  const { error: classError } = await supabase
    .from('classes')
    .update({ date: nextDate, cycle_started_at: new Date().toISOString() })
    .eq('id', classId);

  if (classError) return { ok: false, message: classError.message };

  // Reset peserta: sisakan host saja.
  const { error: deleteError } = await supabase
    .from('class_members')
    .delete()
    .eq('class_id', classId)
    .neq('user_id', hostId);

  if (deleteError) return { ok: false, message: deleteError.message };
  return { ok: true };
}
