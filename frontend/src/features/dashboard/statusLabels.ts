/**
 * features/dashboard/statusLabels.ts
 *
 * Pemetaan label status di frontend HANYA untuk nilai yang benar-benar dikirim
 * API backend. Tidak membuat status/data sendiri; bila nilai tidak dikenali
 * dikembalikan apa adanya; bila tidak tersedia → `null` / `'—'`.
 *
 * - `profile.status` (mahasiswa) = `User.status` backend: ACTIVE|INACTIVE|SUSPENDED.
 * - Backend `GET /api/dashboard` TIDAK mengirim `status` pada kelas
 *   (`Class`/`Enrollment` tanpa field status). `classStatusLabel` mengembalikan
 *   `null` bila tidak ada field; pemanggil menampilkan keterangan yang sesuai
 *   tanpa mengarang status kelas.
 */

import type { BadgeVariant } from '../../components/ui';

/** `User.status` backend (Prisma `UserStatus`). */
const USER_STATUS_LABELS: Record<string, string> = {
  active: 'Aktif',
  inactive: 'Nonaktif',
  suspended: 'Ditangguhkan',
};

const USER_STATUS_VARIANTS: Record<string, BadgeVariant> = {
  active: 'success',
  inactive: 'warning',
  suspended: 'danger',
};

export function userStatusLabel(raw: string | null | undefined): string {
  if (!raw) return '—';
  return USER_STATUS_LABELS[raw.toLowerCase()] ?? raw;
}

export function userStatusVariant(raw: string | null | undefined): BadgeVariant {
  if (!raw) return 'neutral';
  return USER_STATUS_VARIANTS[raw.toLowerCase()] ?? 'neutral';
}

/**
 * Label status kelas/enrollment. HANYA memetakan nilai yang benar-benar
 * dikirim API; tidak ada default "Aktif"/"Ditutup". `null` bila tidak tersedia.
 */
const CLASS_STATUS_LABELS: Record<string, string> = {
  active: 'Aktif',
  aktif: 'Aktif',
  open: 'Dibuka',
  dibuka: 'Dibuka',
  closed: 'Ditutup',
  ditutup: 'Ditutup',
  inactive: 'Nonaktif',
  nonaktif: 'Nonaktif',
  enrolled: 'Terdaftar',
  terdaftar: 'Terdaftar',
  published: 'Diterbitkan',
  diterbitkan: 'Diterbitkan',
  draft: 'Draf',
};

export function classStatusLabel(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const key = raw.toLowerCase();
  return CLASS_STATUS_LABELS[key] ?? raw;
}

export function classStatusVariant(label: string): BadgeVariant {
  const key = label.toLowerCase();
  if (key === 'aktif' || key === 'dibuka' || key === 'terdaftar' || key === 'diterbitkan') return 'success';
  if (key === 'nonaktif' || key === 'ditutup' || key === 'draf') return 'warning';
  return 'neutral';
}
