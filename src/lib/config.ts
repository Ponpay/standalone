// Konfigurasi statis yang bukan data pengguna.
// Nama server dan undangan Discord adalah identitas produk, bukan seed demo.

export const DISCORD_SERVER = {
  name: 'STANDALONE',
  // Undangan permanen (tanpa kedaluwarsa, tanpa batas pakai).
  inviteUrl:
    (import.meta.env.VITE_DISCORD_INVITE_URL as string | undefined)?.trim() ||
    'https://discord.gg/xCBdxv69kj',
} as const;
