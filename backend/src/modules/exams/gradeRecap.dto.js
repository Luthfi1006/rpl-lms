import { z } from 'zod';

const uuid = (label) => z.string().uuid({ message: `Format ${label} harus UUID valid` });

const academicFilterShape = {
  academic_year: z
    .string()
    .trim()
    .regex(/^\d{4}\/\d{4}$/, 'Format tahun akademik harus YYYY/YYYY (mis. 2026/2027)')
    .optional(),
  semester: z.enum(['ganjil', 'genap'], {
    message: "Semester harus 'ganjil' atau 'genap'",
  }).optional(),
};

export const gradeRecapParamSchema = {
  params: z.object({ classId: uuid('ID kelas') }),
};

export const gradeRecapQuerySchema = {
  ...gradeRecapParamSchema,
  query: z.object(academicFilterShape).strict(),
};

export const gradeRecapExportQuerySchema = {
  ...gradeRecapParamSchema,
  query: z
    .object({
      ...academicFilterShape,
      format: z.enum(['csv', 'xlsx'], {
        message: "Format ekspor harus 'csv' atau 'xlsx'",
      }).optional(),
    })
    .strict(),
};
