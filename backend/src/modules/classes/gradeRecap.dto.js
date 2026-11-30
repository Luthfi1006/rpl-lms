import { z } from "zod";

const academicYearSchema = z.string().trim().regex(/^\d{4}\/\d{4}$/, {
  message: "Tahun akademik harus berformat YYYY/YYYY",
});

export const gradeRecapParamSchema = {
  params: z.object({
    classId: z.string().uuid({ message: "Format ID kelas harus UUID valid" }),
  }),
};

export const gradeRecapQuerySchema = {
  query: z.object({
    academic_year: academicYearSchema.optional(),
    semester: z.enum(["ganjil", "genap"]).optional(),
    format: z.enum(["csv", "xlsx"]).optional(),
  }),
};