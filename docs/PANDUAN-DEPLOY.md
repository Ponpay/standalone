# Panduan Deploy — Standalone

Satu jalur saja: **Vercel** (frontend + backend serverless) + **Supabase** (database & auth).
Tidak ada data seed: database kosong berarti UI menampilkan empty state, bukan data contoh.

---

## 0. Status deploy

| Bagian | Status | Bukti |
| --- | --- | --- |
| Frontend (SPA) | Live | https://standalone-pi-pied.vercel.app — `/`, `/login`, `/app` -> 200 |
| Backend voice (Vercel Functions) | Live | `/api/health` -> `ok:true`, bot `Standalone#8214`, 3 channel |
| Auto-deploy | Aktif | push ke `fork` -> deployment `source: git` |
| Auto-cabut role | Terbukti | `/api/voice/sweep` -> `revoked:["1204980662529040386"]` |

---

## 1. Arsitektur

```text
Browser -> Vercel (SPA React)  -> Supabase (Postgres + Auth, RLS)
                 |
                 +-> Vercel Functions (api/) -> Discord REST (role voice)
```

- **Tidak ada proses Express yang hidup terus.** Backend ada di `api/` dan memanggil
  Discord **REST** dengan bot token, jadi cocok untuk serverless.
- `server/` (Express + gateway discord.js) tetap disimpan sebagai alternatif bila nanti
  ada host proses panjang (Fly/VPS). **Bukan** jalur deploy yang dipakai sekarang.

---

## 2. Prasyarat

- Repo di GitHub. Project Vercel tertaut ke fork `Ponpay/standalone`.
- Akun Supabase (Free cukup) dan server Discord + bot.
- Node 20+ untuk build lokal; Vercel menyediakan sendiri.

---

## 3. Supabase (database + auth)

1. Buat project di <https://supabase.com/dashboard>.
2. **SQL Editor** -> tempel isi `supabase/setup-produksi.sql` -> **Run**.
   Berisi tabel + RLS + GRANT + trigger profil + view `study_partners`, **tanpa data demo**.
3. **Project Settings -> API** -> catat `Project URL` dan `anon public key`.
4. **Authentication -> URL Configuration**:
   - `Site URL`: `https://standalone-pi-pied.vercel.app`
   - `Redirect URLs`: `https://standalone-pi-pied.vercel.app/**`
   - Ini **wajib** untuk OAuth Discord dan konfirmasi email.
5. **Authentication -> Providers -> Discord**: aktifkan bila memakai penautan OAuth.

> Butuh data demo untuk uji lokal? Jalankan `supabase/demo/setup-lengkap.sql` di project
> **terpisah**, jangan di project produksi.

---

## 4. Vercel (frontend + backend)

### 4.1 Build

| Setting | Nilai |
| --- | --- |
| Framework preset | Vite |
| Root directory | `.` (root repo) |
| Build command | `npm run build` |
| Output directory | `dist` |

`vercel.json` memakai rewrite `/((?!api/).*)` -> `/index.html`, sehingga route SPA
(`/app`, `/login`) tidak 404 **dan** `/api/*` tidak tertelan.

### 4.2 Environment variables

| Name | Tipe | Keterangan |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | config | URL project Supabase |
| `VITE_SUPABASE_ANON_KEY` | config | anon key (aman dipublikasikan karena RLS) |
| `VITE_VOICE_API_URL` | config | domain Vercel itu sendiri, mis. `https://standalone-pi-pied.vercel.app` |
| `DISCORD_TOKEN` | secret | token bot (Developer Portal -> Bot) |
| `DISCORD_GUILD_ID` | config | ID server Discord |
| `DISCORD_TEMP_ROLE_ID` | config | ID role sementara untuk peserta voice |
| `DISCORD_CHANNELS` | config | JSON satu baris: `{"General Study":"<id>",...}` |
| `ACCESS_WINDOW_MINUTES` | config | `120` |
| `ALLOWED_ORIGINS` | config | domain frontend, dipisah koma |
| `CLASS_TZ_OFFSET_MINUTES` | config | `420` (WIB). Vercel Functions berjalan di UTC, sedangkan `date`/`time` kelas disimpan sebagai jam lokal — tanpa offset ini jendela akses meleset 7 jam |

Tambah lewat CLI (nilai tidak masuk repo):

```bash
npx vercel env add DISCORD_TOKEN --environment production --type secret --value "$TOKEN" --yes
npx vercel env add DISCORD_GUILD_ID --environment production --type config --value "$GUILD" --yes
```

> `vercel env add` versi 69 **menolak** stdin; wajib pakai `--value`. Nama berawalan `VITE_`
> juga ditolak tanpa `--type config` karena nilainya memang publik.

### 4.3 Endpoint backend

| Endpoint | Fungsi |
| --- | --- |
| `GET /api/health` | status bot + daftar channel + `guildId`/`channelIds` |
| `POST /api/voice/join` | beri role sementara |
| `POST /api/voice/leave` | cabut role |
| `GET /api/voice/active` | daftar akses yang masih dalam jendela waktu |
| `GET /api/voice/status/:discordUserId` | status satu user |
| `GET /api/voice/sweep` | cabut akses kedaluwarsa |

State tidak disimpan di memori (serverless): waktu pemberian role dibaca dari
**audit log Discord**.

`POST /api/voice/join` **memverifikasi pemanggil**: header `Authorization: Bearer <token Supabase>`
wajib ada, token diverifikasi ke Supabase, `discord_id` di profil harus sama dengan
`discordUserId` yang dikirim, dan user harus punya kelas yang jendelanya sedang berjalan.
Tanpa itu: 401 (belum login) / 403 (Discord belum ditautkan, ID tidak cocok, atau tidak ada
kelas aktif).

---

## 5. Prasyarat di Discord

1. Role bot (**`Standalone`**) harus punya: **Manage Roles** dan **View Audit Log**.
2. Posisi role bot harus **di atas** role sementara (**`Standalone Voice`**).
3. `DISCORD_CHANNELS` harus memetakan nama channel di UI -> ID channel voice.

Kalau salah satu tidak terpenuhi:

| Gejala | Penyebab |
| --- | --- |
| `active`/`sweep` -> 403 | role bot belum punya **View Audit Log** |
| join -> 403 | bot belum punya **Manage Roles** atau posisi role terlalu bawah |
| join -> 404 | user belum bergabung ke server Discord (atau ID salah) |

---

## 6. Auto-deploy saat push

Repo tim `muharriel06/standalone` dimiliki akun lain, dan GitHub App Vercel hanya terpasang
di akun `Ponpay`. Karena itu Vercel ditautkan ke **fork**:

| Remote | Repo | Fungsi |
| --- | --- | --- |
| `origin` | `muharriel06/standalone` | kolaborasi tim, PR ke Muhe |
| `fork` | `Ponpay/standalone` | **sumber auto-deploy** |

Production Branch Vercel: **`naufal/frontend-v2`** (bukan `main` — `main` masih versi lama).

```bash
git push origin HEAD:naufal/frontend-v2   # kirim ke repo tim
git push fork  HEAD:naufal/frontend-v2    # memicu auto-deploy
```

Atau sekali jalan + verifikasi:

```bash
bash scripts/push-deploy.sh "pesan commit"
```

Bila nanti pemilik repo memasang GitHub App Vercel, repo tim bisa ditautkan langsung
(`npx vercel git connect`) dan fork tidak diperlukan lagi.

---

## 7. Checklist verifikasi

```bash
B=https://standalone-pi-pied.vercel.app
curl -s $B/api/health            # ok:true + discord.ready:true + channels
for p in / /login /app; do curl -s -o /dev/null -w "$p %{http_code}\n" $B$p; done
curl -s $B/api/voice/sweep       # ok:true
```

- [ ] `/api/health` -> `ok:true` dan `discord.ready:true`
- [ ] `/`, `/login`, `/app` -> 200; `/app` tanpa sesi redirect ke `/login`
- [ ] Login dengan kredensial salah -> `Invalid login credentials` (bukti Supabase tersambung)
- [ ] Daftar akun baru -> langsung bisa masuk (konfirmasi email dimatikan di project ini)
- [ ] Dashboard menampilkan empty state, bukan kelas contoh
- [ ] Form buka kelas menampilkan channel dari `/api/health` (bukan daftar statis)
- [ ] Join voice -> role `Standalone Voice` muncul; setelah 120 menit hilang otomatis

---

## 8. Uji lokal

```bash
npm run dev                  # frontend (Vite)
node scripts/dev-api.mjs     # backend serverless tiruan di DEV_API_PORT (default 8788)
```

`scripts/dev-api.mjs` memasang handler `api/` yang sama seperti di Vercel. Catatan:
jangan memakai `PORT` dari `server/.env` (bentrok dengan server Express) — pakai
`DEV_API_PORT`.

---

## 9. Catatan operasional

- **Tidak ada fallback lokal.** Bila env Supabase kosong, login menolak dengan pesan
  "Backend belum dikonfigurasi" — bukan diam-diam memakai data browser.
- `localStorage` hanya menyimpan `standalone_session_v1` (cache profil untuk hydrate UI).
- Reset isi database:
  `truncate public.class_reviews, public.messages, public.class_members, public.classes, public.study_sessions;`
  (jangan hapus `profiles` bila masih butuh akun).
- Railway dan Render **tidak dipakai**: Railway kini menuntut paket berbayar (trial habis),
  Render meminta kartu kredit untuk verifikasi.
