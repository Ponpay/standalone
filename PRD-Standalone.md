# STANDALONE

## Product Requirements Document (PRD)

**Ruang belajar bareng: study partner + kelas komunitas mingguan**\
**Versi:** 4.1\
**Update terakhir:** 2026-12-12\
**Status:** Living document\
**Deployment:** SPA + Vercel Functions (satu project Vercel, Hobby) + Supabase (auth, kelas, partner, sesi, pesan, kursus)

> **Aturan dokumen hidup:** Setiap kali kita mengubah arah, tujuan, ruang lingkup,
> aturan bisnis, atau alur utama produk, PRD ini WAJIB langsung diperbarui pada
> sesi yang sama. Jangan menunda sampai sesi berikutnya.

---

## 0. Changelog Arah Produk

- **4.1 — 2026-12-12**
  - **Backend voice pindah ke Vercel Functions.** Railway kini menuntut paket berbayar
    (trial habis) dan Render meminta kartu kredit bahkan untuk tier gratis. Karena itu
    backend dijalankan sebagai fungsi serverless di `api/` pada project Vercel yang sama:
    `/api/health`, `/api/voice/join`, `/api/voice/leave`, `/api/voice/active`,
    `/api/voice/status/:id`, `/api/voice/sweep`.
  - **Tanpa gateway.** Semua operasi memakai Discord **REST** dengan bot token
    (`PUT/DELETE /guilds/{guild}/members/{user}/roles/{role}`), sehingga tidak butuh
    proses websocket yang hidup terus.
  - **State akses dari audit log.** Serverless tidak menyimpan memori, jadi waktu
    pemberian role dibaca dari audit log Discord (action_type 25). Konsekuensi: role bot
    **wajib** punya izin **View Audit Log**; tanpa itu `active`/`sweep` menjawab 403
    dengan pesan yang menjelaskan penyebabnya.
  - **Sweeper diganti dua jalur.** Endpoint `/api/voice/sweep` dipanggil setiap dashboard
    dibuka (pengganti `setInterval`), dan bisa juga dipicu cron.
  - **Rewrite SPA tidak menelan API.** `vercel.json` memakai `/((?!api/).*)`.
  - `server/` (Express + gateway) **tetap disimpan** sebagai alternatif bila nanti ada
    host proses panjang (Railway/Fly/VPS).

- **4.0 — 2026-12-12**
  - **Semua data seed dihapus dari web.** `src/data/study-seed.ts` tidak ada lagi:
    `CURRENT_COURSES`, `COURSES`, `PARTNERS`, `INITIAL_SESSIONS`, `INITIAL_CLASSES`,
    `WEEKLY_HOURS`, `MONTHLY_HOURS`, `COURSE_TOPICS`, `PARTNER_ROOM`, `STANDALONE_DISCORD`,
    dan `MOCK_THREADS` dibuang. Tipe domain pindah ke `src/lib/types.ts`; copy landing
    (`FIVE_FOUNDATIONS`) pindah ke `src/data/landing-content.ts` karena itu konten
    produk, bukan data contoh.
  - **Tidak ada lagi mode demo/lokal.** `DEFAULT_USER` ("Muhe") dihapus, tombol
    "masuk cepat tanpa akun" di `/login` dihapus, dan `auth-service` menolak login
    dengan pesan jelas bila Supabase belum dikonfigurasi. `study_sessions_v1` dan
    `study_classes_v1` berhenti dipakai; satu-satunya kunci yang tersisa adalah
    `standalone_session_v1` (cache profil untuk hydrate UI).
  - **Katalog kursus jadi data nyata.** Tabel `public.courses` dipakai lewat
    `src/lib/course-service.ts`; katalog kosong = empty state.
  - **Kosakata AI dibangun dari data.** `topicVocabulary()` di `ai-agent.ts`
    menggantikan `COURSE_TOPICS`/`PARTNERS` statis; `rankClasses`, `suggestTopics`,
    dan `suggestClassDraft` menerima `vocab` dari kelas + partner + kursus nyata.
  - **Chart jam belajar dihitung dari sesi.** `buildStudyHours()` menjumlahkan
    `study_sessions` per hari/minggu, bukan angka contoh.
  - **Channel Discord dari backend.** `STANDALONE_DISCORD.channels` diganti
    `voiceInfo.channels`; nama server/undangan jadi konstanta produk di
    `src/lib/config.ts`. Buka kelas mode online ditolak bila backend belum
    menyediakan channel.
  - **Siap deploy.** `server/Dockerfile` + `server/.dockerignore`, panduan
    `docs/PANDUAN-DEPLOY.md`, dan SQL produksi tanpa data demo
    (`supabase/setup-produksi.sql`). File demo dipindah ke `supabase/demo/`.
  - **Mobile ikut dibersihkan.** `mobile/src/data/study-seed.ts` dihapus; tipe
    pindah ke `mobile/src/lib/types.ts`, katalog kursus lewat
    `mobile/src/lib/services/course-service.ts`, channel Discord dari
    `voiceInfo.channels`, dan `signInDemo` (mode demo) dihapus dari store, login,
    serta landing screen. `npx tsc --noEmit` di `mobile/` hijau.

- **3.7 — 2026-12-11**
  - **Kontrak backend siap produksi.** Service web + mobile tidak lagi mempertahankan data seed partner saat Supabase aktif; partner kosong menampilkan empty state, bukan data palsu. Sesi/pesan memakai tabel nyata, dan join kelas memakai INSERT (bukan upsert yang butuh izin UPDATE).
  - **Profil menjadi sumber partner.** Settings web + mobile kini mengisi topik belajar, lokasi, dan waktu tersedia; `study_partners` hanya menampilkan user dengan topik dan tidak menampilkan diri sendiri. View memakai `security_invoker` agar RLS profil berlaku.
  - **Registrasi menyimpan gender lewat metadata** trigger `handle_new_user`, jadi tetap tersimpan meski email belum dikonfirmasi.
  - **Dokumentasi setup dirapikan:** `supabase/setup-lengkap.sql` menjadi jalur utama; `schema.sql` memuat kolom/view partner; panduan production tanpa data demo ada di `supabase/README.md`.
  - **Katalog kursus tetap statis di frontend.** Tabel/seed `courses` dihapus dari kontrak backend; progress kursus lokal.

- **3.6 — 2026-12-10**
  - **Landing/onboarding mobile sebelum login.** Route `/` mobile kini berisi hero brand, kutipan, lima fondasi, CTA masuk, dan mode demo; pengguna yang sudah login langsung diarahkan ke Dashboard, sedangkan pengguna yang logout kembali ke landing.
  - **Route auth mobile dipisah ke `/login`.** Guard tab dan logout memakai alur landing → login → Dashboard; layar login tetap punya tombol Kembali dan akses demo.
  - **Polish web di lebar mobile.** Dashboard memakai padding kiri-kanan yang konsisten, logo top bar diberi badge gelap, filter kursus bisa digeser satu baris, header landing ikut ter-scroll, dan kartu lima fondasi dipadatkan.

- **3.5 — 2026-12-10**
  - **Paritas visual mobile dengan web.** Halaman pra-login mobile memakai latar hitam, logo putih, toggle Login/Daftar, dan CTA demo seperti web; setelah login, mobile memakai top bar (logo, judul, logout), hero sapaan di Dashboard, dan floating dark tab bar dengan pill aktif membulat.
  - **Auth mobile** menambah pendaftaran Supabase (`signUpWithPassword`) dengan fallback demo, dan status bar mengikuti sesi (light pra-login, dark setelah login).
  - Logo web (`logo-full.png`, `logo-mark.png`) dipakai ulang sebagai aset mobile.

- **3.4 — 2026-12-10**
  - **Mobile tersambung ke kontrak backend yang sama.** Service layer di `mobile/src/lib/services/` (auth, class, chat, partner, voice, discord) memanggil Supabase dan voice API memakai `EXPO_PUBLIC_*`; tanpa env, app tetap jatuh ke mode demo AsyncStorage.
  - **Identitas mobile ikut aturan web:** `userId` = handle slug; service mengubah handle↔uuid. `ClassReview`, participants, weekly member, pesan, dan reminder memakai `userId`.
  - **Penautan Discord di Settings mobile:** status, isian user ID (validasi snowflake), lepas tautan, plus catatan mode demo.
  - **Voice gate di mobile:** kartu `VoiceRoomCard` di detail kelas online dan Schedule memanggil `fetchVoiceStatus`/`joinVoice`/`leaveVoice`; bila bot belum siap atau Discord belum ditautkan, UI membuka Discord manual dengan pesan jelas.
  - **Messages mobile** memuat kontak dari peserta kelas dan memakai tabel `messages` saat Supabase aktif.

- **3.3 — 2026-12-07**
  - **Penautan akun Discord** (`src/lib/discord-link.ts`): OAuth lewat Supabase `linkIdentity({ provider: 'discord' })`, plus jalur manual dengan validasi snowflake (17–20 digit, di bawah batas Discord). ID yang sama tidak bisa dipakai dua profil (`discord_id` unik).
  - **UI di Settings**: status "Terhubung · <id>", tombol Lepas, tombol OAuth, dan isian manual. Pesan error menuntun ke setelan Supabase yang kurang.
  - **`discord_id` kini terisi dari aplikasi**, bukan lagi SQL manual.
  - OAuth belum bisa dipakai sampai dashboard Supabase diaktifkan: "Allow manual linking" + provider Discord (Client ID/Secret).

- **3.2 — 2026-12-07**
  - **Celah "keluar lalu rejoin" ditutup.** Bot kini berlangganan `GuildVoiceStates`, sehingga menerima `voiceStateUpdate`. Begitu user keluar dari voice, jendela akses ditutup dan role `Standalone Voice` dicabut; untuk masuk lagi ia harus lewat web.
  - **Penjadwal (sweeper) tiap 30 detik** mencabut role untuk jendela yang kedaluwarsa meski user tidak pernah memanggil `/api/voice/leave`. Sebelumnya role bisa tertinggal sampai backend di-restart.
  - **Endpoint baru** `GET /api/voice/status/:discordUserId` untuk melihat sisa waktu dan status `connected`.

- **3.1 — 2026-12-07**
  - **Voice gate aktif dan teruji.** Bot Discord tersambung ke server; `@everyone` ditolak Connect di Lounge, Study Room 1, dan Study Room 2, sehingga pintu masuk hanya lewat web. API memberi role `Standalone Voice` sebelum membuka Discord dan mencabutnya saat sesi selesai.
  - **`discord_id` dibaca dari profil** saat login, sehingga tombol Join voice mengirim identitas Discord yang benar.
  - **Label status kelas diperbaiki.** Kelas yang sedang berjalan tidak lagi berlabel "Class ended"; statusnya "Sedang berlangsung".
  - **Backend memuat `.env` sendiri** (`server/src/env.js`) — sebelumnya variabel tidak pernah terbaca.
  - **Backend bind `0.0.0.0`** agar browser bisa menghubungi `localhost`.

- **3.0 — 2026-12-07**
  - **Tombol Join voice tersambung ke backend Discord.** `src/lib/voice-service.ts` memanggil `POST /api/voice/join` sebelum membuka Discord. Bila bot belum siap atau akun Discord belum ditautkan, Discord tetap dibuka manual tetapi UI menyatakan terus terang bahwa penguncian belum aktif.
  - **Profil punya `discordId`** (opsional) sebagai tautan ke akun Discord; dipakai voice gate.
  - **Backend mendengarkan di `0.0.0.0`**, bukan hanya IPv6. Sebelumnya browser gagal "Failed to fetch" meski `curl` berhasil, karena `app.listen(port)` mengikat `::` dan browser mencoba IPv4 lebih dulu.
  - Voice gate tetap **belum aktif** sampai `DISCORD_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_TEMP_ROLE_ID`, dan `DISCORD_CHANNELS` diisi.

- **2.9 — 2026-12-07**
  - **Supabase dipakai sebagai auth dan database.** Login/registrasi kini lewat Supabase Auth (`src/lib/auth-service.ts`); tanpa `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` aplikasi kembali ke mode lokal. Password akhirnya diverifikasi server.
  - **Kelas pindah ke Postgres.** Tabel `classes`, `class_members`, `class_reviews` menggantikan `study_classes_v1`. `src/lib/class-service.ts` memetakan uuid ke slug handle sehingga tipe `CommunityClass` dan seluruh UI lama tetap jalan. Buka kelas, join, decline, review, dan restart minggu menulis langsung ke database.
  - **RLS + GRANT.** RLS menyaring baris; GRANT membuka akses tabel — keduanya wajib. `class_reviews` boleh dibaca anon; `profiles`, `classes`, `class_members` hanya untuk user login.
  - **Profil dibuat otomatis** lewat trigger `handle_new_user` + backfill untuk user lama (`supabase/fix-profiles.sql`).
  - **Masih di localStorage/AsyncStorage:** sesi belajar (Schedule), Messages, dan seluruh app mobile. Mobile belum tersambung ke Supabase.
  - **Bot Discord belum aktif.** `server/` siap, tetapi token, server ID, role ID, dan peta channel belum diisi.

- **2.8 — 2026-12-07**
  - **Identitas pengguna jadi `userId`.** `participants`, `weeklyMembers`, `reviews`, dan `hostId` tidak lagi memakai nama string. Nama hanya untuk tampilan lewat `displayNameFor(userId)`; `ClassReview` menyimpan `userId` + `userName` (label). Sesi lama di localStorage dimigrasi otomatis dengan menurunkan userId dari handle.
  - **Backend awal di `server/`.** Express API + bot Discord sebagai satu-satunya pintu masuk voice: `/api/voice/join`, `/api/voice/leave`, `/api/voice/active`, `/api/health`. Voice channel terkunci default. Frontend belum memanggil API ini.
  - AI tetap rule-based; tidak ada perubahan lingkup.

- **2.7 — 2026-12-06**
  - **Web dashboard responsive penuh.** Sidebar rail desktop diganti top bar + bottom tab bar saat sempit; konten, greeting, toast, dan chart ikut menyesuaikan. Dashboard tetap dua kolom di `xl`.
  - **Companion app mobile (React Native + Expo) di `mobile/`.** Implementasi paralel seluruh alur inti: login/demo, dashboard, courses, partners, schedule, messages, settings, detail kelas, buka kelas, dan jadwal sesi. Memakai `expo-router` + AsyncStorage dengan kunci data yang sama seperti web.
  - Web tetap acuan produk; mobile adalah companion, bukan pengganti. Avatar di mobile memakai inisial + warna deterministik (aset SVG Micah baru dipakai di web); voice tetap lewat Discord via `Linking`.
- **2.6 — 2026-12-05**
  - **Audit & optimisasi menyeluruh.** Dead code dan file legacy dihapus: tipe/seed journaling lama, alur accept partner yang tak terpakai, modal partner directory, logo lockup, ikon/tipe yang tidak dipakai, konfigurasi shadcn stale, aset referensi `bambang`, token CSS dan `.standalone-mark` yang tak terpakai, serta data `StudyPartner.bio` yang tidak pernah dirender.
  - **Perbaikan bug tanggal lokal.** Ditambahkan `src/lib/date.ts` (`toLocalISODate`) dan mengganti semua `toISOString().slice(0, 10)` agar tanggal kelas tidak mundur satu hari di zona waktu UTC+7 sebelum pukul 07.00.
  - **Aksesibilitas:** modal punya label, fokus awal, dan tutup via Escape; toast diumumkan (`role="status"`); input pencarian/pesan dan select periode punya `aria-label`; tombol notifikasi punya `aria-expanded`/`aria-controls`; carousel berhenti saat hover/fokus dan menghormati `prefers-reduced-motion`, plus `aria-current`.
  - **Performance & SEO:** `lang="id"`, meta Open Graph/Twitter/JSON-LD, preload logo, `fetchPriority` untuk logo LCP, avatar `loading="lazy"` + `decoding="async"` + dimensi eksplisit, CSS turun dari 67,75 kB ke 54,37 kB dan chunk dashboard dari 104,98 kB ke 102,82 kB.
  - **Guardrail:** `noUnusedLocals` diaktifkan di `tsconfig.json`; `README.md` dibuat sebagai dokumentasi repo.
- **2.5 — 2026-12-05**
  - **Avatar dibuat berbeda per pengguna, tetap dalam style `bambang.svg`.** Memakai varian resmi *Avatar Illustration System* / DiceBear `micah` (sumber yang sama dengan `bambang.svg`), sehingga wajah, gaya rambut, warna kulit, pakaian, dan aksesori berbeda tiap orang tanpa keluar dari gaya ilustrasi awal.
  - 9 pengguna seed punya file avatar khusus; nama lain dipetakan deterministik ke pool 40 avatar. Semua permukaan (profil, greeting, partner, pesan, detail kelas, avatar bulat anggota kelas) ikut.
  - Aset disimpan lokal di `public/avatars/` (SVG, latar transparan + backdrop pastel), lisensi CC BY 4.0 dengan metadata di tiap file. Tidak ada dependensi runtime/API.
- **2.4 — 2026-12-05**
  - **Avatar diseragamkan memakai ilustrasi `bambang.svg`** untuk semua pengguna dan semua permukaan: profil, greeting dashboard, kartu partner, pesan, detail kelas, dan avatar bulat kecil pada daftar anggota kelas (`AvatarStack`). Pilihan gender tetap disimpan tetapi tidak lagi mengubah ilustrasi.
- **2.3 — 2026-12-05**
  - **Ruang lingkup AI Standalone dipersempit:** hanya untuk **reminder**, **saran**, dan **kompatibilitas** — mengumpulkan info partner + kepribadian/gaya belajar pengguna agar cocok belajar bareng. Bukan chatbot atau autopilot.
  - Preferensi **gaya belajar** (Terstruktur, Santai, Pagi, Malam, Fokus dalam, Suka diskusi) disimpan di profil dan dipakai AI untuk ranking.
  - Panel saran AI dibuat **netral** mengikuti style lama (kartu putih, border tipis, aksen hitam/zinc), bukan ungu/indigo.
- **2.2 — 2026-12-05**
  - **AI agent co-pilot (rule-based, tanpa backend).** Fitur bawaan Standalone yang memberi saran cerdas deterministik: matchmaking kelas di Study Partners, draf kelas otomatis di modal Buka kelas, dan slide "AI co-pilot" di hero dashboard. Abstraksi provider di `src/lib/ai-agent.ts`, siap ditingkatkan ke LLM lewat proxy server di fase berikutnya.
- **2.1 — 2026-12-05**
  - **Messages/inbox hanya berisi teman dari kelas yang sudah di-accept.** Jika pengguna belum accept satu kelas pun, inbox kosong (empty state), bukan menampilkan semua partner.
- **2.0 — 2026-12-05**
  - Pivot resmi dari *personal journaling/publishing* ke **study partner + kelas komunitas mingguan**.
  - Landing: label **"The Standalone Way"**, ikon topi wisuda diganti logo Standalone (`/logo-mark.png`), copy paragraf ke English.
  - Semua halaman dashboard memakai pola header seragam: kicker + judul + deskripsi singkat.
  - Hero dashboard memakai glassmorphism gradient slide (greeting, Discord, top-rated class, host class).
  - Avatar diganti model kartun (cowok/cewek) dengan pilihan gender saat register dan di Settings.
  - **Buka kelas: topik kini free text** (tulis sendiri), tidak lagi memilih dari daftar.
- **1.x — arsip** — arah lama sebagai platform journaling & creative publishing (Next.js + Supabase). **Superseded**, tidak lagi menjadi acuan.

---

## 1. Ringkasan Produk

**Standalone** adalah ruang untuk belajar bareng. Pengguna menemukan study partner
sesuai topik dan waktu, menjadwalkan sesi rutin, lalu ikut atau membuka kelas
komunitas mingguan yang berjalan lewat voice (Discord) atau tatap muka.

> *Learning is better together. Find your people. Show up, grow, and keep going.*

### Masalah

Belajar sendiri mudah kehilangan momentum. Tidak ada partner yang menagih
konsistensi, tidak ada jadwal tetap, dan tidak ada ruang komunitas untuk berlatih.

### Tujuan

1. Menemukan study partner yang cocok berdasarkan topik, lokasi, dan waktu.
2. Menjaga konsistensi lewat sesi belajar mingguan.
3. Menyediakan kelas komunitas dengan host dan voice room.
4. Membangun reputasi lewat rating dan review kelas.
5. Melacak progres belajar dari waktu ke waktu.

### Bukan produk ini (saat ini)

- Bukan platform kursus berbayar/marketplace.
- Bukan aplikasi journaling atau publikasi tulisan (arah lama sudah diganti).
- Realtime (Supabase Realtime) dan notifikasi push belum ada; refresh masih manual.

---

## 2. Ruang Lingkup MVP

### Fitur inti (sudah ada di aplikasi)

- Landing page web dengan parallax hero, brand, lima fondasi, dan CTA login; landing mobile menjadi onboarding pra-login dengan mode demo.
- Login/registrasi lokal + mode demo cepat.
- Dashboard: hero carousel, statistik, chart jam belajar, kursus aktif, kelas mendatang, widget jam & cuaca, kartu buka kelas.
- Study partners: pencarian topik, AI matchmaking, kartu kelas komunitas, join/accept kelas, jadwalkan sesi, join voice.
- Courses: daftar kelas yang diikuti dan katalog kelas komunitas.
- Schedule/Planner: sesi belajar dikelompokkan (upcoming & completed).
- Messages: kontak partner dan percakapan demo.
- Settings: profil (nama, username, bio, karakter avatar/gender, gaya belajar).
- Community classes: buka kelas, join, weekly membership, detail, decline, restart minggu, review.
- Review & rating kelas setelah selesai.
- AI co-pilot (rule-based): AI matchmaking, AI class drafter, dan saran aksi di hero dashboard.

### Di luar MVP

- Backend, database, dan autentikasi sungguhan.
- Chat realtime dan notifikasi.
- Voice/video di dalam aplikasi (sementara memakai Discord).
- Pembayaran/premium dan billing.
- Admin & moderasi.
- Distribusi App Store/Play Store dan build EAS (companion mobile masih dijalankan lewat Expo Go/dev build).
- Multi-bahasa penuh.

---

## 3. Peran Pengguna

| Role | Hak akses utama |
| --- | --- |
| Guest | Melihat landing, login/registrasi |
| User | Semua fitur dashboard: cari partner, jadwalkan sesi, join kelas, review, set profil |
| Host | User yang membuka kelas komunitas; menjadi peserta pertama & pemilik siklus mingguan |
| Admin (future) | Moderasi dan pengelolaan platform — belum diimplementasikan |

Host belum berupa role formal terpisah; status host melekat pada `hostId`/`hostName` kelas.

---

## 4. Alur Utama

1. **Onboarding:** Landing → Login/Registrasi (atau demo) → `/app`.
2. **Cari partner:** Dashboard/Partners → cari topik → lihat detail kelas → join/accept kelas atau jadwalkan sesi → join Discord atau sepakati lokasi offline.
3. **Buka kelas:** Kartu "Buka kelas" → isi **topik bebas**, tanggal, jam, mode, channel/lokasi, kuota, catatan → kelas dibuat.
4. **Ikut kelas:** Peserta join sebelum cutoff 24 jam → masuk `weeklyMembers` → voice dibuka saat kelas mulai → setelah 2 jam dianggap selesai → review.
5. **Decline / istirahat:** Peserta keluar kelas (dihapus dari peserta & weekly member) atau host membuka minggu baru.
6. **Navigasi dashboard:** carousel hero berganti otomatis tiap 5 detik.

---

## 5. Modul & Kebutuhan Fungsional

### 5.1 Landing (`/`)

- Hero parallax + brand logo di web; landing mobile memakai hero ringkas dengan logo, judul, dan dua CTA.
- Blok **"The Standalone Way"** (English) + kutipan.
- Lima fondasi: Learn, Match, Schedule, Connect, Grow.
- CTA login/workspace di web; CTA **Masuk** dan **Coba mode demo** di mobile.
- Pengguna mobile yang sudah punya sesi langsung diarahkan ke Dashboard; pengguna anonim melihat onboarding.
- Footer brand.

### 5.2 Authentication & Session (`/login`)

- Login/registrasi lokal (nama, username/handle, email, password, gender).
- Mobile memakai route `/login` terpisah dari landing; tombol **Kembali** kembali ke onboarding.
- Mode register menyertakan pilihan **Cowok/Cewek** dan pratinjau avatar ilustrasi Micah yang berbeda per nama pengguna.
- "Quick demo" memakai `DEFAULT_USER` (Muhe).
- Sesi diverifikasi server lewat Supabase Auth (sejak 2.9); `standalone_session_v1` hanya cache profil untuk tampilan.

### 5.3 Dashboard

- Greeting personal + tanggal + avatar ilustrasi Micah milik pengguna.
- Hero auto-carousel: greeting → **AI co-pilot** (saran aksi kontekstual) → Discord ad → top-rated class bulan ini → host-class ad.
- Statistik belajar & chart jam belajar (weekly/monthly).
- Kursus aktif dengan progress.
- Kelas mendatang + tombol buka kelas.
- Widget jam dan cuaca (data demo statis).

### 5.4 Study Partners

- Pencarian berdasarkan topik, host, atau lokasi.
- **AI matchmaking:** panel saran di atas hasil — memahami intent (topik, online/offline, pagi/siang/sore/malam), memakai **gaya belajar** profil untuk skor kompatibilitas, memberi ranking kelas + alasan, menampilkan **reminder** sesi terdekat, dan menyarankan topik yang belum punya kelas.
- Hasil berupa kartu kelas komunitas (host, topik, waktu, mode, sisa kursi, rating) yang dikelompokkan per lokasi/channel.
- Join/accept kelas, lihat detail, decline.
- Jadwalkan sesi (modal), lalu join voice room atau sesi offline.
- Partner tanpa voice diarahkan ke Discord.

### 5.5 Courses

- Daftar kelas yang diikuti user.
- Katalog kelas komunitas dengan filter/pencarian topik, host, atau lokasi.
- Detail kelas, join/decline, review setelah selesai.
- **Katalog kursus dibaca dari tabel `courses`** lewat `src/lib/course-service.ts`.
  Tabel sengaja kosong setelah setup; UI menampilkan empty state sampai admin
  mengisi baris kursus. Tidak ada lagi daftar kursus di kode frontend.

### 5.6 Schedule / Planner

- Daftar sesi upcoming dan completed.
- Hapus sesi.
- Header acuan pola seragam: kicker "Planner" + judul + deskripsi singkat.

### 5.7 Messages

- Daftar kontak **hanya peserta dari kelas yang sudah di-accept** (user ada di `participants` kelas). Tanpa kelas yang di-accept, inbox menampilkan empty state.
- Partner tanpa data publik tetap tampil dengan nama + handle yang diturunkan dari nama.
- Thread percakapan demo + kirim pesan lokal.
- Header seragam: kicker "Inbox" + judul + deskripsi.

### 5.8 Community Classes (inti)

- **Buka kelas** dengan topik **free text** (tanpa pilihan), plus tanggal, jam, mode, channel Discord/lokasi, kuota, catatan.
- Join kelas selama masih open dan kuota tersedia.
- Weekly membership (siklus 7 hari).
- Detail kelas, decline, restart minggu baru.
- Voice room hanya dibuka saat/setelah jam mulai.
- Review & rating setelah kelas selesai (satu review per user, bisa diperbarui).

### 5.9 Settings

- Lihat/ubah nama, username, bio, karakter avatar (Cowok/Cewek; pratinjau avatar Micah berbeda per nama), dan **gaya belajar**.
- **Topik belajar, lokasi, dan waktu tersedia** (dipisah koma untuk topik) menjadikan profil sumber data `study_partners`; minimal satu topik agar muncul sebagai partner.
- Gaya belajar: Terstruktur, Santai, Pagi, Malam, Fokus dalam, Suka diskusi (multi-pilih).
- Simpan ke sesi & localStorage; saat Supabase aktif, simpan ke `profiles` (termasuk `topics`, `location`, `availability`).
- Header seragam dengan deskripsi singkat.

### 5.10 AI Agent (rule-based co-pilot)

**Tujuan AI Standalone dibatasi pada tiga hal:**
1. **Reminder** — mengingatkan sesi/kelas terdekat yang diikuti pengguna.
2. **Saran** — merekomendasikan kelas/partner dan aksi berikutnya.
3. **Kompatibilitas** — mengumpulkan info partner + **kepribadian/gaya belajar** pengguna agar cocok belajar bareng.

- **AI matchmaking** (`PartnersView`): `rankClasses` memberi skor kelas berdasarkan topik, mode (online/offline), waktu, dan kecocokan gaya belajar; `recommendClasses` menampilkan partner paling cocok saat pencarian kosong; `nextReminder` menampilkan reminder sesi terdekat. `suggestTopics` mengusulkan topik yang belum terwakili.
- **Saran kelas** (`OpenClassModal`): tombol *Suggest* mengisi topik, catatan, tanggal (±2 hari), jam 19:00, mode Online, channel, dan kuota; menampilkan alasan. Ini tetap berupa saran, bukan pembuatan otomatis.
- **AI co-pilot slide** (`DashboardView`): `suggestDashboardAction` memilih prioritas aksi — review kelas selesai → siapkan kelas mendatang → cari partner/kelas terbuka → buka kelas.
- **Style:** panel AI netral mengikuti bahasa desain lama (kartu putih, border tipis `black/[0.06]`, aksen hitam/zinc, chip abu). Tidak memakai warna ungu/indigo.
- Semua saran **deterministik dan lokal** (tanpa API); agent hanya menyarankan, pengguna tetap memutuskan. Abstraksi di `src/lib/ai-agent.ts` agar bisa diganti provider LLM (via proxy server) tanpa mengubah UI.

---

## 6. Aturan Bisnis

- **Topik kelas = free text.** Pengguna menulis topik sendiri; tidak ada daftar pilihan.
- **Minimal buka kelas:** ≥ 24 jam sebelum jam mulai (`CLASS_JOIN_CUTOFF_HOURS = 24`).
- **Enrollment ditutup:** 24 jam sebelum kelas mulai.
- **Voice dibuka:** saat atau setelah jam mulai.
- **Kelas selesai:** 2 jam setelah jam mulai (`CLASS_DURATION_HOURS = 2`).
- **Siklus mingguan:** 7 hari dari `cycleStartedAt` (fallback jam mulai kelas); ≥ 7 hari dianggap satu minggu selesai.
- **Weekly member:** dari `weeklyMembers` (fallback `participants`).
- **Kuota:** dibatasi 2–50 saat pembuatan; join ditolak jika penuh.
- **Decline:** menghapus user dari `participants` dan `weeklyMembers`.
- **Inbox:** kontak hanya muncul dari peserta kelas yang sudah di-accept; belum accept kelas = inbox kosong.
- **Restart minggu:** tanggal +7 hari, peserta direset ke host, `weeklyMembers` dikosongkan, `cycleStartedAt` direset.
- **Review:** setelah kelas selesai; review user yang sama menggantikan review lama.
- **Voice gate:** pintu masuk voice hanya lewat web. Role `Standalone Voice` diberikan saat `/api/voice/join` dan dicabut saat (a) user keluar dari voice, (b) `/api/voice/leave`, atau (c) jendela akses habis (sweeper 30 detik). `@everyone` ditolak Connect di setiap channel voice.
- **AI agent:** saran bersifat *advisory* — tidak pernah mengubah data otomatis. Ruang lingkup hanya reminder, saran, dan kompatibilitas (partner + gaya belajar). Tidak ada panggilan jaringan; tidak ada API key di client. Jika nanti memakai LLM, panggilan wajib lewat proxy server.
- **Gaya belajar:** opsional, multi-pilih, disimpan di profil (`learningStyles`); dipakai untuk skor kompatibilitas, tidak membatasi akses fitur.

---

## 7. Arsitektur Teknologi

| Bagian | Teknologi | Tanggung jawab |
| --- | --- | --- |
| Frontend | Vite 6 + React 19 + TypeScript 5.7 | SPA |
| Routing | react-router-dom 7 | `/`, `/login`, `/app` |
| Mobile | Expo SDK 58 + React Native 0.88 + expo-router 58 (TypeScript) | Companion app di `mobile/` |
| Styling | Tailwind CSS v4 (`@tailwindcss/postcss`) | UI web |
| Ikon | lucide-react 0.475 (web), `@expo/vector-icons` (mobile) | Ikon UI |
| Animasi landing | GSAP + ScrollTrigger, Lenis | Parallax hero |
| State | React state + Supabase (sumber tunggal data) + cache sesi di localStorage | Tidak ada data seed/demo; DB kosong = empty state |
| Auth | Supabase Auth (email + password) | Verifikasi password di server |
| Database | Supabase Postgres (Singapore) + RLS | `profiles`, `study_partners`, `classes`, `class_members`, `class_reviews`, `study_sessions`, `messages`, `courses` |
| Bot Discord | Vercel Functions (`api/`) + Discord REST; `server/` disimpan sebagai alternatif proses panjang | Voice gate lewat role sementara |
| Deploy | Satu project Vercel (SPA + Functions) + Supabase | Web, data, dan bot dalam satu platform |

**Catatan:** properti utama ada di server. Yang masih lokal di web: sesi
belajar (Schedule) dan cache profil. Mobile memakai service Supabase yang sama
(auth, kelas, review, pesan, partner) dan tetap punya mode demo AsyncStorage.

**Konfigurasi web:** salin `.env.example` ke `.env.local` dan isi `VITE_SUPABASE_URL`
serta `VITE_SUPABASE_ANON_KEY`. Anon key aman di browser karena RLS; service_role
tidak boleh dipakai di frontend.

**Konfigurasi mobile:** salin `mobile/.env.example` ke `mobile/.env` dan isi
`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, dan opsional
`EXPO_PUBLIC_VOICE_API_URL`. Tanpa env tersebut mobile berjalan dalam mode demo
lokal; fitur Discord tetap bisa dibuka manual lewat undangan.

**Backend voice (serverless):** folder `api/` berisi Vercel Functions.
`api/_lib/env.js` membaca konfigurasi dari environment (`DISCORD_TOKEN`,
`DISCORD_GUILD_ID`, `DISCORD_TEMP_ROLE_ID`, `DISCORD_CHANNELS`,
`ACCESS_WINDOW_MINUTES`, `ALLOWED_ORIGINS`), `api/_lib/discord.js` membungkus REST
Discord, dan `api/_lib/http.js` menangani CORS + body. Untuk uji lokal jalankan
`node scripts/dev-api.mjs` (port `DEV_API_PORT`, default 8788) — harness ini memasang
handler yang sama seperti di Vercel.

**Skema database:** `supabase/setup-produksi.sql` (tabel + RLS + GRANT + trigger
profil + view partner, **tanpa data demo**) adalah jalur deploy utama;
`supabase/schema.sql` menjadi rujukan skema, dan patch `fix-policies.sql`,
`fix-grants.sql`, `fix-profiles.sql` untuk project lama. Data demo untuk uji lokal
dipisah di `supabase/demo/` dan tidak boleh dijalankan di project produksi.
Katalog kursus memakai tabel `courses` yang diisi manual, bukan seed.

**Aset avatar:** mengikuti *Avatar Illustration System* karya Micah Lanier
(via DiceBear `micah`), lisensi **CC BY 4.0**. Setiap SVG menyimpan metadata
atribusi. File di-*generate* sekali ke `public/avatars/`, bukan panggilan API
saat runtime.

### Kunci data (localStorage web / AsyncStorage mobile)

- `standalone_session_v1` — **satu-satunya kunci web.** Cache profil untuk hydrate
  UI sebelum sesi Supabase selesai dipulihkan; sumber utama tetap Supabase Auth.
- `study_sessions_v1`, `study_classes_v1` — **dihapus.** Sesi belajar dan kelas
  dibaca/ditulis ke `study_sessions` dan `classes`.

### Struktur source

```text
src/
├── App.tsx                      # routes
├── components/
│   ├── standalone-site.tsx      # landing
│   ├── standalone-logo.tsx      # brand & mark
│   ├── avatar-illustration.tsx  # avatar Micah (peta nama + pool deterministik)
│   ├── study-dashboard.tsx      # seluruh UI dashboard
│   └── ui/parallax-scrolling.tsx
├── data/
│   └── landing-content.ts       # FIVE_FOUNDATIONS (copy landing, bukan seed)
├── lib/
│   ├── types.ts                 # tipe domain (Course, Partner, Session, Class)
│   ├── config.ts                # identitas Discord (server + undangan)
│   ├── ai-agent.ts              # saran AI rule-based + topicVocabulary()
│   ├── auth-service.ts          # login/registrasi Supabase
│   ├── auth-session.ts          # cache sesi + gender + gaya belajar
│   ├── class-service.ts         # kelas, anggota, review
│   ├── chat-service.ts          # sesi belajar + pesan
│   ├── course-service.ts        # katalog kursus (tabel courses)
│   ├── partner-service.ts       # study partner (view study_partners)
│   ├── voice-service.ts         # voice gate backend Discord
│   ├── date.ts                  # helper tanggal lokal (hindari bug UTC)
│   └── utils.ts
└── pages/login.tsx

mobile/                          # companion app (Expo)
├── app.json                     # typedRoutes, splash, web output
└── src/
    ├── app/                     # file-based routes (expo-router)
    │   ├── _layout.tsx          # StoreProvider + Stack + toast
    │   ├── index.tsx            # landing / onboarding
    │   ├── login.tsx            # login / daftar / demo
    │   ├── (tabs)/              # dashboard, courses, partners, schedule, messages, settings
    │   ├── class/[id].tsx       # detail kelas
    │   ├── open-class.tsx       # buka kelas
    │   └── schedule-session.tsx # jadwal sesi
    ├── components/              # ui.tsx, screen.tsx, class-card.tsx
    ├── lib/types.ts             # tipe domain (sama dengan web)
    ├── lib/services/course-service.ts  # katalog kursus (tabel courses)
    └── lib/                     # models, helpers, storage, theme, store

public/
├── avatars/                     # 9 avatar seed + pool 40 (Micah, CC BY 4.0)
├── logo-mark.png
└── logo-full.png
```

---

## 8. Data Model (ringkas)

- `StudyCourse`: id, title, author, topic, icon, duration, rating, students, progress?
- `StudyPartner`: id, name, handle, location, topics[], availability, rating, distanceKm.
- `StudySession`: id, topic, partnerId, partnerName, date, time, mode, location.
- `CommunityClass`: id, topic, hostId, hostName, hostHandle, date, time, mode, channel?, location?, seats, participants[] (userId), note?, reviews?, cycleStartedAt?, weeklyMembers? (userId).
- `ClassReview`: userId, userName, rating, comment?.
- `StandaloneSessionUser`: userId, name, handle, email, bio, gender? (`male` | `female`), learningStyles? (`structured` | `casual` | `morning` | `evening` | `deep-focus` | `discussion`), topics? (`string[]`), location?, availability?.

**Identitas pengguna memakai `userId`, bukan nama.** `participants`, `weeklyMembers`, `reviews[].userId`, dan `hostId` menyimpan userId (slug dari handle, mis. `maya-putri`, `muhe`). Nama hanya untuk tampilan, diselesaikan lewat `displayNameFor(userId)`; `userName` tetap disimpan di review sebagai label agar tidak berubah saat profil di-rename. Ini menyiapkan migrasi ke database: foreign key cukup memakai userId.

Tidak ada data seed di web: seluruh daftar berasal dari Supabase. `WEEK_MS = 7 hari` untuk siklus mingguan kelas.

---

## 9. Non-Functional Requirements

- **Build & lint:** `npm run build` (`tsc --noEmit && vite build`) dan `npm run lint` harus hijau.
- **Responsive:** mobile, tablet, desktop (dashboard dua kolom di `xl`). Web di lebar ponsel memakai padding tepi konsisten dan filter kursus satu baris yang bisa digeser; mobile companion memakai landing pra-login, top bar, dan bottom tab bar dengan safe-area.
- **Mobile build:** typecheck `npx tsc --noEmit` di `mobile/` harus hijau; dependency Expo dipasang lewat `npx expo install`.
- **Aksesibilitas:** target WCAG 2.2 AA. Modal punya `aria-label`, fokus awal, dan Escape; toast `role="status"`; input/select punya label; notifikasi punya `aria-expanded`/`aria-controls`; carousel pause saat hover/fokus dan menghormati `prefers-reduced-motion`.
- **Performance:** route di-*lazy-load*; chunk vendor dipisah; gambar diberi dimensi + `loading`/`decoding`; total CSS 54,37 kB (gzip 9,75 kB).
- **SEO:** `lang="id"`, title/description, Open Graph, Twitter Card, JSON-LD, favicon/apple-touch-icon, preload logo LCP.
- **Reliability:** data di server (Supabase); UI tidak pernah menampilkan data contoh. Tanggal memakai helper lokal agar tidak bergeser di zona waktu UTC+.
- **Maintainability:** `noUnusedLocals` aktif; tidak ada file/export legacy; ikuti pola yang ada.
- **Bahasa:** landing & label navigasi English; aksi/modal memakai Indonesian. Selaraskan saat bagian disentuh.

---

## 10. Roadmap

### Phase 1 — Prototype (sekarang)

- Landing, auth lokal, dashboard, partner matching, courses, schedule, messages, settings.
- Kelas komunitas + weekly membership + review.
- AI co-pilot rule-based (matchmaking, draf kelas, saran dashboard).
- Persistensi Supabase (tanpa data seed).

### Phase 2 — Backend & Akun Nyata

- Auth server, database user/partner/kelas/review.
- Sinkronisasi lintas perangkat.
- Notifikasi dasar.

### Phase 3 — Komunitas Realtime

- Chat realtime.
- Voice/video in-app (atau integrasi yang lebih mulus dari Discord).
- Reminder & kalender.

### Phase 4 — Skala & Monetisasi

- Premium/billing jika dibutuhkan.
- Admin & moderasi.
- PWA/mobile.
- AI agent berbasis LLM (via proxy server) untuk rekomendasi partner/kelas, draft, dan ringkasan.

---

## 11. Kriteria Selesai MVP (prototype)

- Pengguna bisa login/registrasi/demo dan masuk `/app`.
- Pengguna bisa mencari partner, accept, dan menjadwalkan sesi.
- Pengguna bisa membuka kelas dengan **topik bebas** dan melihatnya di Courses/Schedule.
- Pengguna bisa join kelas sebelum cutoff, melakukan decline, dan memberi review setelah selesai.
- Weekly membership dan restart minggu berjalan sesuai aturan bisnis.
- Profil + preferensi gender tersimpan; avatar ilustrasi Micah yang berbeda per pengguna tampil konsisten di profil, partner, pesan, dan anggota kelas.
- AI memberi reminder sesi, saran matchmaking/kelas/aksi, dan memakai gaya belajar profil — semua tanpa backend.
- Klik **Join voice** di web membuka akses voice Discord lewat role sementara; role dicabut saat sesi selesai, dan `@everyone` tidak bisa masuk voice langsung.
- Build hijau dan tampilan rapi di mobile & desktop.

---

## 12. Prinsip Produk

Lima fondasi Standalone:

1. **Learn** — menjelajahi topik dan skill yang ingin dikuasai.
2. **Match** — menemukan study partner dengan minat dan waktu yang cocok.
3. **Schedule** — mengatur sesi belajar bareng secara rutin.
4. **Connect** — berdiskusi dan saling menjaga semangat.
5. **Grow** — melacak progres dan merayakan kemajuan.

> Standalone bukan soal belajar sendirian lebih cepat, tapi tentang siapa yang
> menemani perjalanan belajarmu tetap konsisten.

---

## 13. Audit & Optimisasi (2.6)

Audit read-only dilakukan pada seluruh repo (source, aset, dependensi, konfigurasi), lalu perbaikan diterapkan dan diverifikasi dengan build + smoke test.

### Yang dihapus (dead code / legacy)

| Item | Lokasi | Alasan |
| --- | --- | --- |
| Tipe & seed journaling | `src/types/standalone.ts`, isi legacy `src/data/standalone-seed.ts` | Sisa arah produk lama; hanya `FIVE_FOUNDATIONS` yang dipakai |
| Alur accept partner | `ACCEPTED_KEY`, `acceptedIds`, `persistAccepted`, `handleAcceptPartner` | Fitur tidak punya UI aktif; data tidak pernah tampil |
| Modal partner directory | `PartnerCard`, `PartnerDetailModal`, `CoursePartnersModal`, `topicMatches`, `partnerRoomMembers` | Tidak dirender; duplikasi kartu kelas |
| Logo & ikon lama | `StandaloneLogoIcon`, `StandaloneLogoLockup`, `bambang-6nK-Et7m.svg` | Tidak diimpor |
| Data tak terpakai | `LEARNING_STATS`, `parseSearchIntent`, `StudyPartner.bio` | Tidak dikonsumsi UI |
| Konfigurasi stale | `components.json` | Scaffold shadcn; tak ada komponen shadcn |
| CSS mati | token `:root` berlebih, `.standalone-mark` + media query | Tak direferensikan |

### Yang diperbaiki

- **Tanggal lokal:** `toISOString().slice(0,10)` diganti `toLocalISODate()` di dashboard dan AI agent.
- **A11y:** `ModalShell` (label, fokus awal, Escape), toast live region, `aria-label` input/select, status notifikasi, carousel pause + `aria-current`, `lang="id"`, hapus `class="dark"` yang tidak berpengaruh.
- **SEO:** Open Graph + Twitter Card lengkap, JSON-LD `WebSite`, `theme-color`, `robots`, apple-touch-icon, preload logo.
- **Gambar:** `fetchPriority` logo LCP; avatar/dashboard `loading="lazy"`, `decoding="async"`, `width`/`height` eksplisit.
- **Guardrail:** `noUnusedLocals: true` di `tsconfig.json`.

### Hasil build

| Metrik | Sebelum | Sesudah |
| --- | --- | --- |
| CSS | 67,75 kB | 54,37 kB (gzip 9,75 kB) |
| Chunk dashboard | 104,98 kB | 102,82 kB (gzip 24,66 kB) |
| Modul | 1623 | 1623 |
| Build/lint | hijau | hijau |

Smoke test `npm run preview`: `/`, `/login`, `/app`, dan `/avatars/avatar-muhe.svg` merespons `200`.

### Catatan lanjutan

- `@studio-freight/lenis` sudah deprecated (pengganti: `lenis`). Dipertahankan agar migrasi tidak menambah risiko; jadwalkan upgrade terpisah.
- Web dan mobile sama-sama tidak lagi memakai seed/localStorage; keduanya membaca Supabase.
- Panduan setup, struktur, dan deployment ada di `README.md`.
