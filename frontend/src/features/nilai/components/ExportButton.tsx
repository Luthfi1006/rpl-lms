/**
 * ExportButton — unduh rekap nilai `.csv`/`.xlsx` via blob terautentikasi
 * (MVP 5 Fase 4, Bab 6 Fase 4: "Ekspor `.xlsx`/`.csv` via blob; tampilkan
 * progres & error").
 *
 * - Progres: tombol `loading` + `aria-busy` selama unduhan berjalan.
 * - Error: pesan backend (mis. 400 `format=xlsx` belum didukung selama
 *   dependensi `exceljs` belum disetujui, atau 403 bukan dosen pengampu)
 *   ditampilkan pada Alert di bawah tombol.
 * - Nama berkas diambil dari `Content-Disposition` (fallback disiapkan
 *   `services/endpoints/gradeRecap.ts`).
 */

import { useState } from 'react';
import { Alert, Button } from '../../../components/ui';
import { triggerBrowserDownload } from '../../../services/download';
import { fetchGradeRecapExport } from '../../../services/endpoints/gradeRecap';
import type { GradeRecapExportFormat, GradeRecapFilters } from '../../../types/nilai';

export interface ExportButtonProps {
  classId: string;
  filters?: GradeRecapFilters;
  /** Mahasiswa tidak diizinkan ekspor (403 backend); tombol disembunyikan. */
  canExport: boolean;
}

export default function ExportButton({ classId, filters, canExport }: ExportButtonProps) {
  const [exporting, setExporting] = useState<GradeRecapExportFormat | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  if (!canExport) return null;

  const handleExport = async (format: GradeRecapExportFormat) => {
    setExportError(null);
    setExporting(format);
    try {
      const { blob, filename } = await fetchGradeRecapExport(classId, format, filters);
      triggerBrowserDownload(blob, filename);
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : 'Rekap nilai gagal diunduh.'
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outlined"
          size="sm"
          loading={exporting === 'csv'}
          disabled={exporting !== null}
          onClick={() => void handleExport('csv')}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            download
          </span>
          Ekspor CSV
        </Button>
        <Button
          variant="outlined"
          size="sm"
          loading={exporting === 'xlsx'}
          disabled={exporting !== null}
          onClick={() => void handleExport('xlsx')}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            download
          </span>
          Ekspor XLSX
        </Button>
      </div>
      {exportError && (
        <Alert variant="error" title="Ekspor gagal">
          <p>{exportError}</p>
        </Alert>
      )}
    </div>
  );
}
