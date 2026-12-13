# Panduan Setup — untuk rekan pengembang

**Repo:** `muharriel06/standalone` · **Branch:** `naufal/web-dashboard`

Semua kode ada di repo. Yang **tidak** ada di repo: kredensial dan isi database.
Dokumen ini menjelaskan cara menyiapkan keduanya.

---

## 1. Yang perlu disiapkan

| Kebutuhan | Gratis? | Wajib? |
| --- | --- | --- |
| Project Supabase | ya (Free) | ya |
| Akun Discord + server | ya | hanya untuk fitur voice |
| Bot Discord | ya | hanya untuk fitur voice |
| Node.js 20+ | ya | ya |

---

## 2. Supabase — satu file, sekali jalan

1. Buat project di https://supabase.com (region Singapore).
2. Buka **SQL Editor** → New query.
3. Tempel seluruh isi **`supabase/setup-produksi.sql`** → **Run**.
4. Database akan kosong dari data contoh: tabel `profiles`, `classes`, `courses`,
   dan lainnya dibuat tanpa baris. Katalog kursus diisi manual lewat Table Editor
   bila diperlukan. Butuh data demo untuk uji lokal? Pakai project terpisah dan
   jalankan `supabase/demo/setup-lengkap.sql`.

File itu sudah menggabungkan seluruh migrasi sebelumnya, jadi **tidak perlu**
menjalankan `schema.sql` atau `fix-*.sql` satu per satu.

5. Buka **Settings → API**, salin **Project URL** dan **anon key**.

```bash
cp .env.example .env.local
# isi:
# VITE_SUPABASE_URL=https://<project>.supabase.co
# VITE_SUPABASE_ANON_KEY=<anon key>
```

> Jangan pernah menaruh **service_role key** di frontend. Anon key aman karena
> dilindungi RLS.

6. **Authentication → Sign In / Providers**:
   - "Allow new users to sign up" → ON
   - "Confirm email" → OFF (agar bisa langsung login saat demo)

### Mobile (`mobile/`)

```bash
cp mobile/.env.example mobile/.env
# isi:
# EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
# EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
# EXPO_PUBLIC_VOICE_API_URL=http://<host>:<port>   (opsional, untuk voice gate)
```

Tanpa env ini mobile berjalan dalam mode demo lokal (profil + data seed di
AsyncStorage). Dengan env Supabase, login memakai email/password dan kelas,
review, serta pesan memakai tabel server. `EXPO_PUBLIC_VOICE_API_URL` hanya
dibutuhkan untuk membuka akses voice otomatis; tanpa itu tombol Join voice
membuka undangan Discord manual.

---

## 3. Opsional: login Discord (OAuth)

1. Discord Developer Portal → aplikasi → **OAuth2** → salin **Client ID** dan
   **Client Secret**.
2. Supabase → **Sign In / Providers** → **Discord** → aktifkan, isi keduanya,
   **Save**.
3. Nyalakan **Allow manual linking** di halaman yang sama.
4. Salin **Callback URL** dari Supabase, lalu tambahkan di Discord → OAuth2 →
   **Redirects** → Add Redirect.

Tanpa langkah ini, aplikasi tetap jalan; penautan Discord bisa dilakukan manual
dengan menempel Discord User ID di halaman Settings.

---

## 4. Opsional: bot Discord (fitur voice)

Syarat: bot harus bisa memberi role, dan `@everyone` tidak boleh Connect.

1. Developer Portal → **Bot** → Reset Token → salin.
2. Aktifkan **Server Members Intent** (tanpa ini bot gagal tersambung:
   "Used disallowed intents").
3. **OAuth2 → URL Generator** → scope `bot`, permission Manage Roles +
   Move Members + View Channels → buka URL → pilih server → Authorize.
4. Di server: buat role **Standalone Voice** dengan izin **Connect**, lalu taruh
   posisinya **di atas** role bot.
5. Klik kanan server → Copy Server ID; klik kanan role → Copy Role ID; klik
   kanan tiap voice channel → Copy Channel ID.
6. Isi `server/.env`:

```bash
cd server
cp .env.example .env
# DISCORD_TOKEN=...
# DISCORD_GUILD_ID=...
# DISCORD_TEMP_ROLE_ID=...        (role Standalone Voice)
# DISCORD_CHANNELS={"Lounge":"...","Study Room 1":"...","Study Room 2":"..."}
```

7. Tambahkan ke `.env.local` di root:

```
VITE_VOICE_API_URL=http://localhost:8787
```

8. Jalankan: `cd server && npm install && npm run dev`

Tanpa bot, tombol Join voice tetap muncul tetapi membuka halaman undangan
Discord biasa (bukan penguncian otomatis).

---

## 5. Menjalankan aplikasi

```bash
npm install
npm run dev          # web  → http://localhost:5173
cd server && npm run dev   # backend voice (opsional)

cd mobile && npm install
npx expo start       # mobile → Expo Go / dev build
```

---

## 6. Memeriksa semuanya berjalan

```bash
npx tsc --noEmit              # harus 0 error
npm run build                 # harus sukses
node scripts/audit-final.mjs  # harus "44 lulus, 0 gagal"
```

`audit-final.mjs` memerlukan `.env.local` dan akun uji. Sesuaikan email/password
di file itu bila memakai project Supabase sendiri.

---

## 7. Yang belum dikerjakan

- **Mobile** (`mobile/`): sudah memakai service Supabase yang sama dan voice gate, tetapi sesi Schedule masih lokal dan konfigurasi Discord OAuth mobile belum diaktifkan.
- **Rating partner**: masih 0, belum ada tabel review partner.

Detail lengkap ada di `docs/status-pekerjaan.md`.
