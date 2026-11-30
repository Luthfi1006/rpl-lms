import { AppError } from '../../utils/errors.js';

/**
 * Validasi filter akademik opsional pada endpoint rekap/progres.
 *
 * Endpoint sudah dibatasi per kelas, sehingga filter hanya berfungsi sebagai
 * penjaga konsistensi: nilai yang tidak cocok dengan kelas ditolak `400`
 * (bukan diabaikan diam-diam) agar frontend tidak menampilkan data kelas lain.
 *
 * @param {{ academic_year: string, semester: string }} classRow baris kelas
 * @param {{ academic_year?: string, semester?: string }} filters filter tervalidasi Zod
 * @throws {AppError} 400 bila filter tidak cocok dengan kelas
 */
export function assertAcademicFilter(classRow, filters = {}) {
  if (filters.academic_year && filters.academic_year !== classRow.academic_year) {
    throw new AppError(
      `Filter tahun akademik (${filters.academic_year}) tidak sesuai dengan kelas (${classRow.academic_year})`,
      400
    );
  }

  if (filters.semester && filters.semester !== classRow.semester) {
    throw new AppError(
      `Filter semester (${filters.semester}) tidak sesuai dengan kelas (${classRow.semester})`,
      400
    );
  }
}
