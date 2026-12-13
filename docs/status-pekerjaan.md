# Status Pekerjaan — Naufal

**Branch:** `naufal/web-dashboard` (dibuat dari `frontend-v1`, tidak menyentuh `main`)
**Commit:** 17 commit (3e381ac → c452d5b)
**Tanggal:** 2026-12-07

> Dokumen ini mencatat apa yang sudah dikerjakan, buktinya, dan apa yang belum.
> Bagian "belum" ditulis apa adanya — jangan dianggap selesai.

---

## 1. Ringkasan status

| Area | Status | Bukti |
| --- | --- | --- |
| Auth (login/registrasi) | ✅ Selesai | password salah → 400, benar → 200 |
| Database & RLS | ✅ Selesai | anon ditolak baca `classes` dan `profiles` (401); semua data butuh login |
| Kelas komunitas | ✅ Selesai | buka 201 · join 201 · review 201 · decline 204 |
| Study partner | ✅ Selesai | 8 partner dari view `study_partners` |
| Sesi belajar (Schedule) | ✅ Selesai | buat 201 · hapus 204 |
| Pesan (Messages) | ✅ Selesai | kirim 201 · hapus 204 |
| Voice Discord | ✅ Selesai | bot tersambung, role diberikan/dicabut, deep link |
| OAuth Discord | ✅ Selesai | `auth.identities` berisi provider `discord` |
| AI rule-based | ✅ Jalan | 6 fungsi, sesuai keputusan pemilik produk |
| Analisis PRD | ✅ Selesai | `docs/analisis-prd-dipakai-dibuang.md` |
| Mobile | ⏭️ Dialihkan | dipindahkan ke pemilik produk (bukan lingkup Naufal) |

**Audit API:** 44 lulus, 0 gagal (`node scripts/audit-final.mjs`).
**Audit UI (browser):** login, dashboard, Courses, Partners, Schedule (8 partner dari DB),
Messages, Settings (Discord tertaut), buka kelas dari modal → tersimpan di DB,
klik Join voice → role Discord terpasang + deep link terbuka.

---

## 2. Yang dikerjakan, per commit

| Commit | Isi |
| --- | --- |
| `3e381ac` | Backend Express + bot Discord (`server/`), endpoint voice |
| `5fa3830` | Identitas user memakai `userId`, bukan nama |
| `1e583f3` | Skema Supabase: 7 tabel, RLS, GRANT, trigger profil |
| `bf81b6a` | Login/registrasi lewat Supabase |
| `2ef7604` | PRD 2.9 — Supabase sebagai auth & database |
| `1d1571b` | Kelas pindah ke Postgres |
| `10fea3b` | Tombol Join voice memanggil backend |
| `14bf35b` | Voice gate aktif & teruji; backend baca `.env`, bind `0.0.0.0` |
| `5eedd6a` | Analisis PRD dipakai vs dibuang |
| `2e8f43a` | Tutup celah keluar-voice → role tertinggal; sweeper 30 detik |
| `b4a95e5` | Penautan Discord: OAuth + ID manual |
| `6f5a60a` | Discord ID dibaca dari `auth.identities` |
| `5b41ba3` | Partner dari `profiles` + view `study_partners` |
| `87a6138` | Seed partner mematuhi FK `auth.users` |
| `aaba4ab` | Sesi belajar & pesan ke Supabase; policy host anggota |
| `8b65adf` | Deep link `discord://-/channels/<guild>/<channel>` |
| `c452d5b` | Skrip audit + policy hapus pesan |

---

## 3. Masalah yang ditemukan & diperbaiki

1. Backend tidak memuat `.env` → variabel selalu kosong (`server/src/env.js`).
2. `app.listen(port)` hanya bind IPv6 → browser gagal "Failed to fetch".
3. Server ID kelebihan digit → snowflake tidak valid.
4. Server Members Intent mati → "Used disallowed intents".
5. Role bot di bawah role target → bot tidak bisa memberi role.
6. Policy RLS salah ambang → view `study_partners` tidak terbaca.
7. GRANT tidak ada → semua request ditolak.
8. Trigger profil tidak berjalan untuk user lama → backfill.
9. Seed partner melanggar FK `auth.users`.
10. `ON CONFLICT DO NOTHING` membuat data topik terlewat → ganti UPDATE.
11. Host tidak bisa menambah peserta (403) → policy host.
12. Pesan tidak bisa dihapus (403) → policy delete.
13. Nama kontak "Mayaputri" → memakai data partner dari server.
14. Label kelas berjalan salah tulis "Class ended".
15. OAuth tersimpan di `auth.identities`, bukan `profiles.discord_id`.

---

## 4. File SQL yang dijalankan di Supabase

| File | Fungsi |
| --- | --- |
| `setup-produksi.sql` | **Jalur deploy**: tabel + RLS + GRANT + trigger + view partner, tanpa data demo |
| `schema.sql` | rujukan skema (tabel + RLS + GRANT + trigger) |
| `demo/seed.sql` | tidak dipakai (katalog kursus ada di tabel `courses`) |
| `fix-policies.sql` | koreksi policy SELECT |
| `fix-grants.sql` | GRANT untuk anon/authenticated |
| `fix-profiles.sql` | backfill profil |
| `demo/partners.sql` | kolom partner + view `study_partners` |
| `demo/partners-seed-fixed.sql` | 8 user demo di `auth.users` |
| `demo/partners-seed-update.sql` | isi topik/lokasi/waktu |
| `fix-host-members.sql` | host boleh kelola anggota |
| `fix-messages-delete.sql` | pengirim boleh hapus pesan |

---

## 5. Yang belum dikerjakan

1. **Rating partner** masih 0 — belum ada tabel review partner (di luar lingkup jobdesk).
2. **Deep link di mode demo** (tanpa backend) tetap memakai invite.
3. **Dokumen laporan UAS** belum disusun.
4. **Mobile** dipindahkan ke pemilik produk, bukan bagian dari pekerjaan ini.

---

## 6. Cara memverifikasi ulang

```bash
cd C:\Users\Naufal\standalone
npx tsc --noEmit          # web: harus 0 error
node scripts/audit-full.mjs             # 18 PASS (audit API dasar)
npm run build             # harus sukses
cd server && npm run check
cd ../ && node scripts/audit-final.mjs  # 44 PASS, 0 FAIL (jobdesk web)
```

---

## 8. Jobdesk frontend-v2 — hapus data seed & siap deploy

**Branch:** `naufal/frontend-v2` (dari `origin/frontend-v2`, tidak menimpa branch Muhe)
**Commit:** `3af9709`

| Item | Status | Bukti |
| --- | --- | --- |
| Hapus data seed web | ✅ | `src/data/study-seed.ts` dihapus; `grep -rn seed src/` hanya menyisakan hash avatar |
| Hapus mode demo | ✅ | `DEFAULT_USER`, tombol masuk cepat, fallback `localStorage` dihapus |
| Katalog kursus dari DB | ✅ | `src/lib/course-service.ts` + tabel `courses` (6 baris terbaca dari Supabase) |
| AI tanpa daftar statis | ✅ | `topicVocabulary()` di `src/lib/ai-agent.ts` |
| Chart jam dari sesi nyata | ✅ | `buildStudyHours()` di `study-dashboard.tsx` |
| Channel Discord dari backend | ✅ | `voiceInfo.channels`; identitas server di `src/lib/config.ts` |
| Build hijau | ✅ | `npm run build` (tsc + vite) lulus |
| Smoke test UI | ✅ | Login, Dashboard, Partners, Messages, Schedule, Settings, Courses render tanpa crash |
| SQL produksi tanpa demo | ✅ | `supabase/setup-produksi.sql`; file demo di `supabase/demo/` |
| File deploy backend | ✅ | `server/Dockerfile`, `server/.dockerignore`, `docs/PANDUAN-DEPLOY.md` |
| Backend diuji lokal | ✅ | `/api/health` → `ok:true`, bot Discord tersambung, 3 channel terbaca |
| Uji build produksi vs backend | ✅ | Modal buka kelas menampilkan tepat 3 channel backend (`General Study`, `Figma Lab`, `Language Exchange`), bukan 6 channel seed |
| Deploy frontend Vercel | ✅ | https://standalone-pi-pied.vercel.app — `/`, `/login` 200; `/app` redirect ke `/login`; login dummy → `Invalid login credentials` (Supabase aktif) |
| Auto-deploy saat push | ✅ | Deployment `source: git`, branch `naufal/frontend-v2`, commit `4f1707b` — dipicu push ke fork `Ponpay/standalone` |
| Backend voice (Vercel) | ✅ | `https://standalone-pi-pied.vercel.app/api/health` → `ok:true`, bot `Standalone#8214`, 3 channel |
| Auto-cabut role | ✅ | `/api/voice/sweep` → `{"ok":true,"checked":1,"revoked":["1204980662529040386"]}` — role basi benar-benar dicabut |
| Authz `/api/voice/join` | ✅ | tanpa token → 401; token palsu → 401; Discord belum ditautkan → 403; ID tidak cocok → 403; tanpa kelas aktif → 403; kelas aktif → lolos ke Discord |
| Daftar akun (uji nyata) | ✅ | signup HTTP 200 + token; trigger `handle_new_user` membuat profil otomatis |
| Mobile build | ✅ | `npx expo export --platform android` → bundle Hermes 4,9 MB; web export juga sukses |
| Mobile runtime | ⏳ | Belum diuji di perangkat (butuh Expo Go / HP) |
| Seed mobile | ✅ | `mobile/src/data/study-seed.ts` dihapus; `npx tsc --noEmit` mobile hijau, eslint 0 warning |

### Catatan CORS saat uji lokal

`server/.env` → `ALLOWED_ORIGINS` hanya memuat `localhost:5173–5176`. Saat build produksi
disajikan di port lain (mis. `4173`), browser gagal memanggil `/api/health` karena CORS —
bukan bug frontend. Untuk uji lokal, jalankan `npm run preview -- --port 5173`.
Di produksi, `ALLOWED_ORIGINS` **wajib** memuat domain Vercel.
