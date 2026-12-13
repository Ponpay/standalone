# Standalone

Ruang belajar bareng: temukan study partner, jadwalkan sesi mingguan, dan ikut atau buka kelas komunitas lewat voice (Discord) maupun tatap muka.

> *Learning is better together. Find your people. Show up, grow, and keep going.*

**Live:** https://standalone-pi-pied.vercel.app

Aplikasi berupa **SPA** (web) + aplikasi **Expo** (mobile) yang memakai Supabase
untuk auth, kelas, partner, sesi belajar, percakapan, dan katalog kursus.
**Tidak ada data seed maupun mode demo**: database kosong berarti UI menampilkan
empty state. Panduan deploy ada di [`docs/PANDUAN-DEPLOY.md`](./docs/PANDUAN-DEPLOY.md).

## Stack

- Vite 6 + React 19 + TypeScript 5.7
- react-router-dom 7 (route di-*lazy-load*)
- Tailwind CSS v4 (`@tailwindcss/postcss`)
- GSAP + ScrollTrigger + Lenis untuk parallax landing
- lucide-react untuk ikon
- Supabase (auth + Postgres) untuk login dan data kelas
- Deploy: Vercel (Hobby) dengan rewrite SPA

## Menjalankan

Prasyarat: Node 20+ (disarankan 22+) dan npm.

```bash
npm install
npm run dev
```

Script:

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server development Vite |
| `npm run build` | Typecheck (`tsc --noEmit`) + build produksi |
| `npm run preview` | Preview hasil build |
| `npm run lint` | Typecheck saja |

Tidak ada test runner. Verifikasi visual dilakukan manual lewat `dev`/`preview`.

### Konfigurasi Supabase

Semua data berasal dari Supabase. Tanpa konfigurasi, login ditolak dengan pesan
"Backend belum dikonfigurasi" — aplikasi tidak menyimpan data palsu di browser.

```bash
cp .env.example .env.local
# isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY dari Settings -> API
```

Lalu jalankan `supabase/setup-produksi.sql` di SQL Editor project (tabel + RLS +
view partner, tanpa data demo). Katalog kursus ada di tabel `courses` dan sengaja
kosong setelah setup — isi lewat Table Editor bila perlu. Anon key aman di browser
karena RLS; jangan pakai service_role di frontend. Detail di
[`supabase/README.md`](./supabase/README.md).

## Route

| Path | Halaman |
| --- | --- |
| `/` | Landing (parallax hero, lima fondasi, CTA) |
| `/login` | Login dan registrasi (Supabase Auth) |
| `/app` | Dashboard (partners, courses, planner, messages, settings) |
| `*` | Redirect ke `/` |

## Fitur

- **Landing** dengan hero parallax, brand Standalone, dan lima fondasi (Learn, Match, Schedule, Connect, Grow).
- **Auth Supabase** dengan profil, gender, gaya belajar, topik, lokasi, dan penautan Discord.
- **Dashboard** dengan hero carousel (greeting, AI co-pilot, Discord, top-rated class, host class), statistik, chart jam belajar dari sesi nyata, kursus aktif, kelas mendatang.
- **Study partners** dengan pencarian topik/host/lokasi dan **AI matchmaking** rule-based: ranking kelas, alasan kompatibilitas, reminder sesi, dan saran topik.
- **Courses** untuk kelas yang diikuti dan katalog kelas komunitas.
- **Planner** untuk sesi upcoming/completed.
- **Messages** yang hanya berisi peserta dari kelas yang sudah di-join; tanpa kelas = empty state.
- **Community classes**: buka kelas (topik bebas), join sebelum cutoff, weekly membership, decline, restart minggu, detail, review & rating.
- **Settings**: nama, username, bio, avatar, dan gaya belajar.

## Aturan bisnis

- Topik kelas = free text.
- Buka kelas minimal 24 jam sebelum mulai (`CLASS_JOIN_CUTOFF_HOURS = 24`).
- Enrollment ditutup 24 jam sebelum kelas mulai.
- Voice dibuka saat/setelah jam mulai; kelas selesai 2 jam setelah mulai (`CLASS_DURATION_HOURS = 2`).
- Siklus mingguan 7 hari dari `cycleStartedAt`; weekly member dari `weeklyMembers` (fallback `participants`).
- Kuota 2–50 kursi; join ditolak saat penuh.
- Decline menghapus user dari peserta dan weekly member.
- Review hanya setelah kelas selesai; review user yang sama menggantikan yang lama.

## AI co-pilot

Ruang lingkup AI dibatasi pada **reminder**, **saran**, dan **kompatibilitas** — bukan chatbot/autopilot.

- `rankClasses`, `recommendClasses`, `nextReminder`, `suggestTopics` untuk matchmaking.
- `suggestClassDraft` untuk draf kelas di modal buka kelas.
- `suggestDashboardAction` untuk saran aksi di hero dashboard.
- Semua deterministik dan lokal (tanpa API/API key), di `src/lib/ai-agent.ts`.

## Data & persistensi

Semua data aplikasi dibaca dan ditulis ke Supabase lewat `src/lib/*-service.ts`:
`class-service`, `chat-service`, `partner-service`, `course-service`, `auth-service`.

Satu-satunya kunci `localStorage` adalah `standalone_session_v1` — cache profil
untuk hydrate UI sebelum sesi Supabase selesai dipulihkan. Menghapusnya hanya
mengeluarkan user dari tampilan; data di server tidak terpengaruh.

## Struktur source

```text
src/
├── App.tsx                      # routes
├── main.tsx
├── index.css
├── components/
│   ├── standalone-site.tsx      # landing
│   ├── standalone-logo.tsx      # brand
│   ├── avatar-illustration.tsx  # avatar Micah (peta nama + pool deterministik)
│   ├── study-dashboard.tsx      # seluruh UI dashboard
│   └── ui/parallax-scrolling.tsx
├── data/
│   └── landing-content.ts       # FIVE_FOUNDATIONS (copy landing, bukan data seed)
├── lib/
│   ├── types.ts                 # tipe domain (Course, Partner, Session, Class)
│   ├── config.ts                # identitas Discord (bukan data pengguna)
│   ├── ai-agent.ts              # saran AI rule-based + kosakata topik dinamis
│   ├── auth-service.ts          # login/registrasi Supabase
│   ├── auth-session.ts          # cache sesi + gender + gaya belajar
│   ├── class-service.ts         # kelas, anggota, review
│   ├── chat-service.ts          # sesi belajar + pesan
│   ├── course-service.ts        # katalog kursus dari tabel `courses`
│   ├── partner-service.ts       # study partner dari view `study_partners`
│   ├── voice-service.ts         # voice gate backend Discord
│   ├── date.ts                  # helper tanggal lokal
│   └── utils.ts
└── pages/login.tsx

public/
├── avatars/                     # 9 avatar seed + pool 40 (Micah, CC BY 4.0)
├── logo-mark.png
└── logo-full.png
```

## Mobile (Expo)

```bash
cd mobile
npm ci                       # sekali saja
npx expo start               # scan QR dengan Expo Go (Android/iOS)
```

Butuh `mobile/.env` (tidak di-commit):

```bash
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
EXPO_PUBLIC_VOICE_API_URL=https://standalone-pi-pied.vercel.app
```

Verifikasi build tanpa perangkat:

```bash
npx tsc --noEmit                                  # tipe
npx eslint src                                    # lint
npx expo export --platform android --output-dir dist-android   # bundle
```

## Avatar

Ilustrasi memakai *Avatar Illustration System* karya **Micah Lanier** (via DiceBear `micah`), lisensi **CC BY 4.0**. Setiap SVG menyimpan metadata atribusi. Aset di-*generate* sekali ke `public/avatars/` — tidak ada panggilan API saat runtime.

## Deployment

`vercel.json` mengarahkan semua path ke `index.html` agar SPA route tetap bekerja. Build command `npm run build`, output `dist/`.

## Audit 2.6

- Dead code dan file legacy dihapus (tipe/seed journaling, alur accept partner, modal partner directory, logo lockup, `StudyPartner.bio`, `components.json`).
- Bug tanggal UTC diperbaiki lewat `src/lib/date.ts` (`toLocalISODate`).
- A11y: modal berlabel + Escape + fokus awal, toast live region, `aria-label` input/select, status notifikasi, carousel pause + `prefers-reduced-motion`.
- SEO: `lang="id"`, Open Graph, Twitter Card, JSON-LD, preload logo, `fetchPriority` LCP.
- Gambar: `loading="lazy"`, `decoding="async"`, dimensi eksplisit.
- `noUnusedLocals` diaktifkan.
- Hasil: CSS 67,75 kB → **54,37 kB** (gzip 9,75 kB); chunk dashboard 104,98 kB → **102,82 kB** (gzip 24,66 kB). Build + lint hijau.

Detail lengkap ada di [`PRD-Standalone.md`](./PRD-Standalone.md).
