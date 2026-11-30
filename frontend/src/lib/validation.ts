/**
 * lib/validation.ts
 *
 * Skema Zod frontend — mencerminkan aturan validasi backend
 * untuk form auth, profil, master data admin, dan konfigurasi sistem (OpenAPI v1.4.1).
 */

import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Username, email, NIM, NIDN, atau NIP wajib diisi'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Format email tidak valid. Gunakan email terdaftar kampus.'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const newPasswordSchema = z
  .object({
    new_password: z
      .string()
      .min(8, 'Kata sandi baru minimal 8 karakter'),
    confirm_password: z.string().min(1, 'Konfirmasi kata sandi wajib diisi'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'Konfirmasi kata sandi tidak cocok',
    path: ['confirm_password'],
  });

export type NewPasswordFormValues = z.infer<typeof newPasswordSchema>;

/** Biodata mandiri — mencerminkan updateProfileSchema backend (FR-006). */
export const biodataSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter')
    .max(150, 'Nama lengkap maksimal 150 karakter'),
  phone: z
    .string()
    .trim()
    .max(20, 'Nomor telepon maksimal 20 karakter')
    .optional()
    .or(z.literal('')),
  bio: z
    .string()
    .max(500, 'Bio maksimal 500 karakter')
    .optional()
    .or(z.literal('')),
});

export type BiodataFormValues = z.infer<typeof biodataSchema>;

/** Ganti kata sandi mandiri — mencerminkan changeProfilePasswordSchema backend (FR-008). */
export const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, 'Kata sandi lama wajib diisi'),
    newPassword: z.string().min(8, 'Kata sandi baru minimal 8 karakter'),
    confirmPassword: z.string().min(1, 'Konfirmasi kata sandi wajib diisi'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi kata sandi tidak cocok dengan kata sandi baru',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.oldPassword, {
    message: 'Kata sandi baru harus berbeda dari kata sandi lama',
    path: ['newPassword'],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

/**
 * Skor kekuatan kata sandi (0–4): panjang ≥ 8, huruf besar, angka,
 * karakter non-alfanumerik. Dipakai indikator kekuatan di form sandi.
 */
export function passwordStrength(password: string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: 'Kosong', color: 'bg-outline-variant' };
  let points = 0;
  if (password.length >= 8) points += 1;
  if (/[A-Z]/.test(password)) points += 1;
  if (/[0-9]/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;

  if (points <= 1) return { score: 25, label: 'Lemah', color: 'bg-error' };
  if (points === 2) return { score: 50, label: 'Cukup', color: 'bg-warning-solid' };
  if (points === 3) return { score: 75, label: 'Kuat', color: 'bg-secondary' };
  return { score: 100, label: 'Sangat Kuat', color: 'bg-tertiary' };
}

// ---------------------------------------------------------------------------
// Skema Fase 4: Master Data Admin & Konfigurasi Sistem
// ---------------------------------------------------------------------------

export const adminCreateUserSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Username minimal 3 karakter')
      .max(50, 'Username maksimal 50 karakter'),
    email: z
      .string()
      .trim()
      .email('Format email tidak valid'),
    password: z
      .string()
      .min(8, 'Password minimal 8 karakter'),
    role: z.enum(['admin', 'dosen', 'mahasiswa']),
    full_name: z
      .string()
      .trim()
      .min(2, 'Nama lengkap minimal 2 karakter')
      .max(150, 'Nama lengkap maksimal 150 karakter')
      .optional()
      .or(z.literal('')),
    status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']),
    nim: z.string().trim().optional().or(z.literal('')),
    prodi: z.string().trim().optional().or(z.literal('')),
    angkatan: z.number().int().min(1900).max(9999).optional(),
    nidn: z.string().trim().optional().or(z.literal('')),
    nip: z.string().trim().optional().or(z.literal('')),
    gelar_depan: z.string().trim().optional().or(z.literal('')),
    gelar_belakang: z.string().trim().optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'mahasiswa') {
      if (!data.nim || data.nim.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['nim'],
          message: 'NIM wajib diisi untuk mahasiswa',
        });
      }
      if (!data.prodi || data.prodi.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['prodi'],
          message: 'Program studi wajib diisi untuk mahasiswa',
        });
      }
      if (!data.angkatan || data.angkatan < 1900 || data.angkatan > 9999) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['angkatan'],
          message: 'Tahun angkatan harus 4 digit tahun valid (contoh: 2024)',
        });
      }
    }

    if (data.role === 'dosen') {
      const hasNidn = Boolean(data.nidn && data.nidn.trim().length > 0);
      const hasNip = Boolean(data.nip && data.nip.trim().length > 0);
      if (!hasNidn && !hasNip) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['nidn'],
          message: 'NIDN atau NIP wajib diisi untuk dosen',
        });
      }
    }
  });

export type AdminCreateUserFormValues = z.infer<typeof adminCreateUserSchema>;

export const adminUpdateUserSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').optional().or(z.literal('')),
  role: z.enum(['admin', 'dosen', 'mahasiswa']).optional(),
});

export type AdminUpdateUserFormValues = z.infer<typeof adminUpdateUserSchema>;

export const adminResetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password minimal 8 karakter')
      // Mencerminkan `validatePasswordComplexity` backend (SRS Bab 35) agar
      // tidak ada 400 yang baru muncul setelah submit.
      .regex(/[A-Z]/, 'Password harus memuat minimal 1 huruf besar (A-Z)')
      .regex(/[a-z]/, 'Password harus memuat minimal 1 huruf kecil (a-z)')
      .regex(/\d/, 'Password harus memuat minimal 1 angka (0-9)')
      .regex(
        /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/,
        'Password harus memuat minimal 1 simbol khusus (!@#$%^&* dll.)'
      ),
    confirmPassword: z.string().min(1, 'Konfirmasi password wajib diisi'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi password tidak cocok',
    path: ['confirmPassword'],
  });

export type AdminResetPasswordFormValues = z.infer<typeof adminResetPasswordSchema>;

export const courseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Kode mata kuliah wajib diisi')
    .max(20, 'Kode mata kuliah maksimal 20 karakter'),
  name: z
    .string()
    .trim()
    .min(2, 'Nama mata kuliah minimal 2 karakter')
    .max(150, 'Nama mata kuliah maksimal 150 karakter'),
  credits: z.number().int('SKS harus bilangan bulat').min(1, 'SKS minimal 1').max(6, 'SKS maksimal 6'),
  description: z.string().trim().max(10000).optional().or(z.literal('')),
});

export type CourseFormValues = z.infer<typeof courseSchema>;

export const classSchema = z.object({
  course_id: z.string().min(1, 'Pilih mata kuliah yang valid'),
  lecturer_id: z.string().min(1, 'Pilih dosen yang valid'),
  academic_year: z
    .string()
    .trim()
    .regex(/^\d{4}\/\d{4}$/, 'Format tahun akademik harus YYYY/YYYY (contoh: 2026/2027)'),
  semester: z.enum(['ganjil', 'genap']),
  name: z
    .string()
    .trim()
    .min(1, 'Nama kelas wajib diisi')
    .max(50, 'Nama kelas maksimal 50 karakter'),
  capacity: z.number().int('Kapasitas harus bilangan bulat').min(1, 'Kapasitas minimal 1'),
});

export type ClassFormValues = z.infer<typeof classSchema>;

export const systemConfigSchema = z.object({
  allowed_extensions: z
    .array(z.string())
    .min(1, 'Pilih minimal satu ekstensi berkas yang diizinkan'),
  max_size_mb: z.number().int().min(5, 'Ukuran berkas minimal 5 MB').max(10, 'Ukuran berkas maksimal 10 MB'),
  threshold_percentage: z.number().int().min(0, 'Ambang kehadiran minimal 0%').max(100, 'Ambang kehadiran maksimal 100%'),
});

export type SystemConfigFormValues = z.infer<typeof systemConfigSchema>;

/**
 * MVP 5 Fase 1 — kebijakan berkas dipisah dari ambang kehadiran agar kartu
 * ambang dapat menyimpan `PUT /admin/config` parsial tanpa menimpa kebijakan
 * berkas (dan sebaliknya). Mencerminkan `updateConfigSchema` backend.
 */
export const filePolicySchema = z.object({
  allowed_extensions: z
    .array(z.string())
    .min(1, 'Pilih minimal satu ekstensi berkas yang diizinkan'),
  max_size_mb: z.number().int().min(5, 'Ukuran berkas minimal 5 MB').max(10, 'Ukuran berkas maksimal 10 MB'),
});

export type FilePolicyFormValues = z.infer<typeof filePolicySchema>;

/**
 * Ambang kehadiran untuk gatekeeping UTS/UAS (FR-050, BR-003).
 * Rentang 0–100 inklusif; bilangan bulat agar konsisten dengan backend.
 */
export const attendanceThresholdSchema = z.object({
  threshold_percentage: z
    .number({ message: 'Ambang kehadiran harus berupa angka' })
    .int('Ambang kehadiran harus berupa bilangan bulat')
    .min(0, 'Ambang kehadiran minimal 0%')
    .max(100, 'Ambang kehadiran maksimal 100%'),
});

export type AttendanceThresholdFormValues = z.infer<typeof attendanceThresholdSchema>;
