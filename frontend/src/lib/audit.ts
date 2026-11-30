/**
 * lib/audit.ts
 *
 * Utilitas tampilan Jejak Audit (Fase 5):
 * - Masking data sensitif (`password`, `token`, `secret`, dst.) sebelum diff
 *   ditampilkan/dicopy, sebagai lapisan pertahanan klien meskipun backend
 *   sudah menyimpan payload tersanitasi.
 * - Label ramah untuk aksi & entitas ternormalisasi backend.
 */

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|token|secret|authorization|api[-_]?key|credential|salt)/i;

export const MASKED_VALUE = '[disensor]';

/**
 * Sanitasi rekursif nilai audit. Key sensitif diganti `[disensor]`;
 * kedalaman dibatasi 8 untuk mencegah struktur abnormal membebani render.
 */
export function sanitizeAuditValues(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[kedalaman melebihi batas]';
  if (value === null || value === undefined) return value ?? null;

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditValues(item, depth + 1));
  }

  if (typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      output[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? MASKED_VALUE
        : sanitizeAuditValues(val, depth + 1);
    }
    return output;
  }

  return value;
}

/** JSON pretty untuk panel diff; `null` ditampilkan eksplisit. */
export function formatAuditJson(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  return JSON.stringify(sanitizeAuditValues(value), null, 2);
}

const ENTITY_LABELS: Record<string, string> = {
  users: 'Pengguna',
  mahasiswa: 'Mahasiswa',
  dosen: 'Dosen',
  courses: 'Mata Kuliah',
  classes: 'Kelas',
  enrollments: 'Enrollment',
  system_config: 'Konfigurasi Sistem',
  system_configs: 'Konfigurasi Sistem',
  assignments: 'Tugas',
  assignments_submissions: 'Submission Tugas',
  submissions: 'Submission',
  quizzes: 'Kuis',
  materials: 'Materi',
  meetings: 'Pertemuan',
  attendance: 'Presensi',
  profile: 'Profil',
  auth: 'Autentikasi',
  notifications: 'Notifikasi',
  timeline: 'Timeline',
};

export function formatAuditEntityLabel(entity: string | null | undefined): string {
  if (!entity) return '—';
  return ENTITY_LABELS[entity] ?? entity.replace(/_/g, ' ');
}

/** Label aksi: `ENROLL_STUDENT` → `Enroll Student`. */
export function formatAuditActionLabel(action: string | null | undefined): string {
  if (!action) return '—';
  return action
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export type AuditActionTone = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

export function auditActionTone(action: string): AuditActionTone {
  const upper = action.toUpperCase();
  if (upper.includes('DELETE') || upper.includes('UNENROLL') || upper.includes('SUSPEND')) {
    return 'danger';
  }
  if (upper.includes('CREATE') || upper.includes('ENROLL')) return 'success';
  if (upper.includes('UPDATE') || upper.includes('RESET') || upper.includes('CONFIG')) {
    return 'warning';
  }
  if (upper.includes('LOGIN') || upper.includes('LOGOUT')) return 'info';
  return 'neutral';
}
