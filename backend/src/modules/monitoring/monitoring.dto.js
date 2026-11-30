import { z } from 'zod';

/**
 * DTO monitoring Admin (MVP 5 Fase 4, FR-051).
 *
 * Filter akademik bersifat penyaring kelas; parameter paginasi hanya berlaku
 * untuk tabel kelas (ringkasan selalu mencakup seluruh kelas yang cocok).
 */

const academicFilterShape = {
  academic_year: z
    .string()
    .trim()
    .regex(/^\d{4}\/\d{4}$/, 'Format tahun akademik harus YYYY/YYYY (mis. 2026/2027)')
    .optional(),
  semester: z
    .enum(['ganjil', 'genap'], { message: "Semester harus 'ganjil' atau 'genap'" })
    .optional(),
};

export const monitoringQuerySchema = {
  query: z
    .object({
      ...academicFilterShape,
      page: z.coerce
        .number({ invalid_type_error: 'Halaman (page) harus berupa angka' })
        .int({ message: 'Halaman (page) harus bilangan bulat' })
        .positive({ message: 'Halaman (page) harus lebih besar dari 0' })
        .optional()
        .default(1),
      limit: z.coerce
        .number({ invalid_type_error: 'Limit harus berupa angka' })
        .int({ message: 'Limit harus bilangan bulat' })
        .min(1, { message: 'Limit harus bernilai antara 1 hingga 100' })
        .max(100, { message: 'Limit harus bernilai antara 1 hingga 100' })
        .optional()
        .default(20),
    })
    .strict(),
};
