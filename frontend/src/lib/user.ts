/**
 * lib/user.ts
 *
 * Normalisasi user backend → AuthUser untuk UI.
 * `name` diisi dari `profile.full_name` (fallback username) dan `identifier`
 * dari NIM (mahasiswa) atau NIDN/NIP (dosen) agar komponen shell lama yang
 * membaca `user.name` / `user.identifier` tetap berfungsi.
 */

import type { AuthUser, BackendUser } from '../types/auth';

export function normalizeBackendUser(raw: BackendUser): AuthUser {
  return {
    id: raw.id,
    username: raw.username,
    email: raw.email,
    role: raw.role,
    name: raw.profile?.full_name?.trim() || raw.username,
    identifier:
      raw.mahasiswa?.nim ??
      raw.dosen?.nidn ??
      raw.dosen?.nip ??
      undefined,
    avatarFileId: raw.profile?.avatar_file?.id ?? null,
  };
}

/**
 * Susun nama dosen bergelar dari `gelar_depan` + nama + `gelar_belakang`
 * (cermin `backend/src/utils/format.js#formatLecturerName`). Dipakai untuk
 * menormalkan respons `GET /admin/classes` yang tidak menyertakan
 * `formatted_name` sehingga UI memakai satu bentuk data untuk semua peran.
 */
export function formatLecturerName(lecturer: {
  gelar_depan?: string | null;
  gelar_belakang?: string | null;
  user?: { profile?: { full_name?: string | null } | null } | null;
} | null | undefined): string | null {
  if (!lecturer) return null;

  let baseName = lecturer.user?.profile?.full_name?.trim() || '';
  const gelarDepan = lecturer.gelar_depan?.trim() || '';
  const gelarBelakang = lecturer.gelar_belakang?.trim() || '';

  // Jika nama dasar sudah memuat gelar, jangan tambahkan duplikat.
  if (gelarDepan && baseName.startsWith(gelarDepan)) {
    baseName = baseName.slice(gelarDepan.length).trim();
  }
  if (gelarBelakang && baseName.endsWith(gelarBelakang)) {
    baseName = baseName.slice(0, -gelarBelakang.length).trim().replace(/,\s*$/, '').trim();
  }

  const parts = [gelarDepan, baseName].filter(Boolean);
  let result = parts.join(' ').trim();
  if (gelarBelakang) {
    result = result ? `${result}, ${gelarBelakang}` : gelarBelakang;
  }
  return result || null;
}
