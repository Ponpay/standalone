# Panduan Deploy — Standalone

Target: frontend di **Vercel**, database/auth di **Supabase**, backend voice di **Railway**.
Tidak ada data seed: database kosong berarti UI menampilkan empty state, bukan data contoh.

---

## 0. Status deploy saat ini

| Bagian | Status | URL |
| --- | --- | --- |
| Frontend (Vercel) | ✅ Live | https://standalone-pi-pied.vercel.app |
| Backend voice (Vercel Functions) | ✅ Live | https://standalone-pi-pied.vercel.app/api/health |

**Backend berjalan sebagai Vercel Functions** (`api/`), bukan proses Express terpisah.
Alasannya: Railway kini butuh paket berbayar (trial habis) dan Render meminta kartu
kredit untuk verifikasi. Vercel Functions gratis tanpa kartu.

Endpoint: `/api/health`, `/api/voice/join`, `/api/voice/leave`, `/api/voice/active`,
`/api/voice/status/:discordUserId`, `/api/voice/sweep`.

Karena serverless tidak menyimpan state di memori, waktu pemberian role dibaca dari
**audit log Discord**. Konsekuensinya role bot **wajib** punya izin
**View Audit Log** (Server Settings → Roles → role bot → aktifkan View Audit Log),
kalau tidak `active`/`sweep` menjawab 403 dengan pesan yang jelas.

Role bot juga wajib punya **Manage Roles** dan posisinya **di atas** role sementara
(`Standalone` di atas `Standalone Voice`), kalau tidak pemberian/pencabutan role gagal.

Bukti terakhir di produksi: `/api/voice/sweep` menjawab
`{"ok":true,"checked":1,"revoked":["1204980662529040386"]}` — role kedaluwarsa
benar-benar dicabut lewat REST Discord.

`server/` (Express + gateway) tetap disimpan sebagai alternatif bila nanti ada host
proses panjang (Railway/Fly/VPS).

Yang sudah dipasang di project Vercel: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
(Production, Preview, Development). `VITE_VOICE_API_URL` sengaja belum diisi karena
backend belum di-deploy; tombol voice jatuh ke link undangan Discord.

**Langkah lanjutan di Supabase** (wajib untuk konfirmasi email & OAuth Discord):
**Authentication → URL Configuration** → `Site URL` = `https://standalone-pi-pied.vercel.app`,
`Redirect URLs` = `https://standalone-pi-pied.vercel.app/**`.

Deploy ulang setelah mengubah env: `npx vercel --prod`.

### Auto-deploy saat push

`vercel git connect` **tidak bisa** dipakai selama repo `muharriel06/standalone` dimiliki akun
lain: Vercel butuh **GitHub App** terpasang di akun pemilik repo (login connection GitHub saja
tidak cukup). Buktinya: `GET /v1/integrations/git-namespaces` mengembalikan daftar kosong.

Dua pilihan:

**Status: aktif.** Repo `muharriel06/standalone` dimiliki akun lain sehingga Vercel tidak bisa
mengaksesnya (GitHub App hanya terpasang di akun `Ponpay`). Solusi yang dipakai: **fork**.

| Remote | Repo | Fungsi |
| --- | --- | --- |
| `origin` | `muharriel06/standalone` | kolaborasi tim, PR ke Muhe |
| `fork` | `Ponpay/standalone` | **sumber auto-deploy Vercel** |

- Production Branch Vercel: **`naufal/frontend-v2`** (bukan `main` — `main` masih versi lama).
- Setiap push ke `naufal/frontend-v2` di remote `fork` → Vercel build & deploy otomatis.

Alur harian:

```bash
git push origin HEAD:naufal/frontend-v2   # kirim ke repo tim (PR ke Muhe)
git push fork  HEAD:naufal/frontend-v2    # memicu auto-deploy Vercel
```

Atau sekali jalan + verifikasi:

```bash
bash scripts/push-deploy.sh "pesan commit"
```

Kalau nanti Muhe memasang GitHub App Vercel di akunnya, repo tim bisa disambungkan langsung
(`npx vercel git connect`) dan fork tidak diperlukan lagi.

---

## 0a. Cara cepat (dua perintah)

Semua berkas deploy sudah tersedia. Setelah `railway login` dan `npx vercel login`
dilakukan **sekali** di mesin ini:

```bash
bash scripts/deploy-backend.sh    # backend Discord → Railway (Dockerfile + railway.json)
bash scripts/deploy-frontend.sh   # web → Vercel (build + deploy produksi)
```

Skrip backend otomatis: cek login → pastikan `Dockerfile`/`railway.json` → buat project
→ kirim variabel dari `server/.env` → `railway up` → tampilkan domain.
Skrip frontend: build lokal dulu (gagal di sini = gagal di Vercel) → `vercel --prod`.

Kalau ingin manual, lanjut ke langkah di bawah.

---

## 0. Prasyarat

- Repo sudah di GitHub: `muharriel06/standalone`.
- Akun Vercel, Supabase, dan Railway (semua tier gratis cukup).
- Node 20+ hanya untuk build lokal; Vercel menyediakan sendiri.

---

## 1. Supabase (database + auth)

1. Buat project baru di <https://supabase.com/dashboard>.
2. Buka **SQL Editor**, tempel isi `supabase/setup-produksi.sql`, lalu **Run**.
   File ini berisi tabel + RLS + GRANT + trigger profil + view `study_partners`,
   **tanpa** akun atau kelas contoh.
3. Buka **Project Settings → API**, catat:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public key` → `VITE_SUPABASE_ANON_KEY`
4. **Authentication → URL Configuration**:
   - `Site URL`: `https://<domain-vercel-kamu>`
   - `Redirect URLs`: tambahkan `https://<domain-vercel-kamu>/**`
     (dipakai OAuth Discord dan konfirmasi email).
5. (Opsional) **Authentication → Providers → Discord** bila ingin penautan akun
   Discord lewat OAuth.

> Butuh data demo untuk uji lokal? Jalankan `supabase/demo/setup-lengkap.sql`
> di project **terpisah**, jangan di project produksi.

---

## 2. Vercel (frontend)

1. **Add New → Project**, pilih repo `standalone`.
2. Pengaturan build:
   - Framework preset: **Vite**
   - Root directory: `.` (root repo)
   - Build command: `npm run build`
   - Output directory: `dist`
3. **Environment Variables** (Production + Preview):

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | URL project Supabase |
   | `VITE_SUPABASE_ANON_KEY` | anon key Supabase |
   | `VITE_VOICE_API_URL` | URL backend Railway (isi setelah langkah 3) |

4. **Deploy**. `vercel.json` sudah mengarahkan semua route ke `index.html`
   sehingga SPA (`/app`, `/login`) tidak 404.

> Anon key aman dipublikasikan karena RLS aktif. **Jangan** pernah memakai
> `service_role` key di frontend.

---

## 3. Railway (backend voice Discord)

1. **New Project → Deploy from GitHub repo** → pilih repo yang sama.
2. Pada service, buka **Settings**:
   - Root Directory: `server`
   - Builder: **Dockerfile** (sudah tersedia di `server/Dockerfile`)
   - `server/railway.json` sudah menetapkan builder Dockerfile, healthcheck
     `/api/health`, dan restart `ON_FAILURE` — biasanya tidak perlu diatur manual.
3. **Variables** (salin dari `server/.env.example`):

   | Name | Nilai |
   | --- | --- |
   | `DISCORD_TOKEN` | token bot (Developer Portal → Bot) |
   | `DISCORD_GUILD_ID` | ID server Discord |
   | `DISCORD_TEMP_ROLE_ID` | ID role sementara untuk peserta voice |
   | `DISCORD_CHANNELS` | JSON satu baris, lihat `server/discord-channels.example.json` |
   | `ACCESS_WINDOW_MINUTES` | `120` |
   | `ALLOWED_ORIGINS` | `https://<domain-vercel-kamu>` |
   | `PORT` | biarkan kosong — Railway mengisi otomatis |

4. Deploy, lalu cek `https://<domain-railway>/api/health`.
   Respons `ok: true` dan daftar `channels` menandakan bot tersambung.

---

## 4. Menyatukan keduanya

1. Salin domain Railway ke `VITE_VOICE_API_URL` di Vercel (tanpa `/` di akhir).
2. **Redeploy** frontend di Vercel agar env baru terbaca.
3. Pastikan `ALLOWED_ORIGINS` di Railway memuat domain Vercel (CORS).
4. Bila domain Vercel berubah, perbarui juga `Site URL` Supabase.

---

## 5. Checklist verifikasi

- [ ] `GET /api/health` backend → `ok: true`
- [ ] Halaman `/` tampil, tidak ada error console
- [ ] Daftar akun baru → email konfirmasi masuk (atau langsung masuk bila konfirmasi dimatikan)
- [ ] Login berhasil → dashboard menampilkan empty state (bukan kelas contoh)
- [ ] Buka kelas → muncul di katalog
- [ ] Join kelas → peserta bertambah
- [ ] Tombol voice memberi role Discord (bila backend aktif)

---

## 6. Catatan operasional

- **Tidak ada fallback lokal.** Bila env Supabase kosong, login menolak dengan pesan
  "Backend belum dikonfigurasi" — bukan diam-diam memakai data browser.
- Data yang dulu ada di `localStorage` (`study_sessions_v1`, `study_classes_v1`)
  sudah dihapus dari kode. Sesi auth tetap disimpan Supabase di browser.
- Reset isi database: `truncate public.class_reviews, public.messages, public.class_members, public.classes, public.study_sessions;`
  (jangan hapus `profiles` bila masih butuh akun).
