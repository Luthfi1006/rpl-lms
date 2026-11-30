/**
 * MaterialList — daftar materi per pertemuan (MVP 2 Fase 3).
 *
 * Menampilkan nama berkas, ukuran, tipe, waktu unggah, tombol unduh terproteksi.
 * Kolom pengunggah ditampilkan HANYA bila API menyertakannya (kontrak backend
 * saat ini tidak mengirim `uploader_name`; tidak diarang).
 * Peran mahasiswa: hanya unduh. Dosen/Admin (canManage): edit + hapus + konfirmasi.
 */

import { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { EmptyState } from '../../../components/ui/EmptyState';
import type { Material } from '../../../types/kelas';
import { formatDateTime } from '../../../lib/format';
import { formatFileSize, fileExtension } from '../lib/formatFileSize';

const FILE_ICON: Record<string, string> = {
  pdf: 'picture_as_pdf',
  docx: 'description',
  xlsx: 'table_chart',
  zip: 'folder_zip',
};

export interface MaterialListProps {
  materials: Material[];
  canManage: boolean;
  onDownload: (material: Material) => void | Promise<void>;
  onEdit?: (material: Material) => void;
  onDelete?: (material: Material) => void | Promise<void>;
  downloadingId?: string | null;
  deletingId?: string | null;
}

export function MaterialList({ materials, canManage, onDownload, onEdit, onDelete, downloadingId, deletingId }: MaterialListProps) {
  const [confirmDelete, setConfirmDelete] = useState<Material | null>(null);

  if (materials.length === 0) {
    return (
      <EmptyState
        icon="attach_file"
        title="Belum ada materi untuk pertemuan ini"
        description={canManage ? 'Unggah materi untuk membagikannya kepada mahasiswa.' : 'Dosen Pengampu belum mengunggah materi.'}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {materials.map((material) => {
        const ext = fileExtension(material.file.original_name);
        const icon = FILE_ICON[ext] ?? 'draft';
        return (
          <div
            key={material.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-outline-variant/30 bg-surface p-3 hover:bg-surface-container-low transition-colors"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-10 h-10 shrink-0 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center" aria-hidden="true">
                <span className="material-symbols-outlined text-[20px]">{icon}</span>
              </span>
              <div className="min-w-0">
                <p className="font-title-md text-sm font-semibold text-on-surface truncate">{material.title}</p>
                {material.description && (
                  <p className="text-xs text-on-surface-variant line-clamp-2">{material.description}</p>
                )}
                <p className="text-xs text-on-surface-variant mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="font-mono truncate max-w-[200px]">{material.file.original_name}</span>
                  <span aria-hidden="true">•</span>
                  <span>{formatFileSize(material.file.size_bytes)}</span>
                  <span aria-hidden="true">•</span>
                  <span className="uppercase">{ext || material.file.mime_type}</span>
                  <span aria-hidden="true">•</span>
                  <span>{formatDateTime(material.created_at)}</span>
                  {material.uploader_name && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span>{material.uploader_name}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <Button
                variant="outlined"
                size="sm"
                loading={downloadingId === material.id}
                onClick={() => void onDownload(material)}
                icon={<span className="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">shield</span>
                Unduh Berkas
              </Button>
              {canManage && (
                <>
                  <Button
                    variant="text"
                    size="sm"
                    aria-label={`Edit materi ${material.title}`}
                    onClick={() => onEdit?.(material)}
                    icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>}
                  />
                  <Button
                    variant="text"
                    size="sm"
                    aria-label={`Hapus materi ${material.title}`}
                    onClick={() => setConfirmDelete(material)}
                    icon={<span className="material-symbols-outlined text-[18px] text-danger-ink" aria-hidden="true">delete</span>}
                  />
                </>
              )}
            </div>
          </div>
        );
      })}

      <ConfirmDialog
        open={confirmDelete !== null}
        title="Hapus Materi Pembelajaran?"
        description={
          confirmDelete
            ? `Materi "${confirmDelete.title}" akan dihapus permanen dan tidak dapat diakses lagi oleh mahasiswa yang terdaftar. Tindakan ini tidak dapat dibatalkan.`
            : ''
        }
        confirmLabel="Ya, Hapus Materi"
        loading={deletingId !== null && confirmDelete !== null && deletingId === confirmDelete.id}
        onConfirm={() => {
          if (confirmDelete) void onDelete?.(confirmDelete);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
