/**
 * MaterialUploadDialog — modal unggah materi (MVP 2 Fase 3, Layar 5 desain MVP2).
 *
 * - Drag-and-drop + pilih berkas
 * - Judul wajib (≤150), deskripsi opsional (≤5000 backend; UI ≤300 sesuai desain)
 * - Validasi klien ekstensi & ukuran dari `GET /api/admin/config` (fallback aman)
 * - Progress bar unggah + batalkan (AbortController)
 * - Menangani 400/413/403 dari server; notifikasi sukses/kegagalan di pemanggil
 */

import { useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Input } from '../../../components/ui/Input';
import type { UploadPolicy } from '../../../types/kelas';
import { formatFileSize, fileExtension } from '../lib/formatFileSize';
import { validateMaterialFile } from '../lib/materialValidation';

export interface MaterialUploadDialogProps {
  open: boolean;
  onClose: () => void;
  /** Dipanggil untuk upload; melaporkan progress 0..100; `signal` untuk pembatalan. */
  onSubmit: (payload: {
    title: string;
    description?: string;
    file: File;
    signal: AbortSignal;
    onProgress: (percent: number) => void;
  }) => Promise<void>;
  policy: UploadPolicy;
  /** Label konteks, mis. "Pertemuan 3 • Rekayasa Perangkat Lunak (TI-A)". */
  subtitle?: string;
}

export function MaterialUploadDialog({ open, onClose, onSubmit, policy, subtitle }: MaterialUploadDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const reset = () => {
    setTitle('');
    setDescription('');
    setFile(null);
    setFileError(null);
    setTitleError(null);
    setProgress(0);
    setDragOver(false);
  };

  const handleClose = () => {
    if (uploading) return;
    reset();
    onClose();
  };

  const selectFile = (selected: File | null) => {
    if (!selected) return;
    const validation = validateMaterialFile(selected, policy);
    if (!validation.ok) {
      setFileError(validation.error ?? 'Berkas tidak valid.');
      setFile(null);
      return;
    }
    setFileError(null);
    setFile(selected);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setDragOver(false);
    const dropped = event.dataTransfer.files?.[0] ?? null;
    selectFile(dropped);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTitleError(null);
    if (!title.trim()) {
      setTitleError('Judul materi wajib diisi.');
      return;
    }
    if (title.trim().length > 150) {
      setTitleError('Judul materi maksimal 150 karakter.');
      return;
    }
    if (!file) {
      setFileError('Berkas materi wajib diunggah.');
      return;
    }
    const validation = validateMaterialFile(file, policy);
    if (!validation.ok) {
      setFileError(validation.error ?? 'Berkas tidak valid.');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setUploading(true);
    setProgress(0);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || undefined,
        file,
        signal: controller.signal,
        onProgress: setProgress,
      });
      reset();
      onClose();
    } catch (error) {
      // Pemanggil menampilkan notifikasi kegagalan; dialog tetap terbuka agar bisa coba lagi.
      if (error instanceof DOMException && error.name === 'AbortError') {
        // dibatalkan pengguna
      }
    } finally {
      setUploading(false);
      abortRef.current = null;
    }
  };

  const cancelUpload = () => {
    abortRef.current?.abort();
  };

  const maxMb = policy.max_size_mb ?? 10;
  const allowed = policy.allowed_extensions ?? ['.pdf', '.docx', '.xlsx', '.zip'];

  return (
    <Modal open={open} onClose={handleClose} title="Unggah Materi Baru" dismissable={!uploading} className="max-w-xl">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {subtitle && <p className="text-xs text-on-surface-variant -mt-1">{subtitle}</p>}

        <div>
          <label htmlFor="material-title" className="block text-sm font-semibold text-on-surface mb-1">
            JUDUL MATERI <span className="text-danger-ink" aria-hidden="true">*</span>
          </label>
          <Input
            id="material-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Modul 3 — Analisis Kebutuhan Sistem"
            maxLength={150}
            disabled={uploading}
            aria-invalid={Boolean(titleError)}
            aria-describedby={titleError ? 'material-title-error' : undefined}
          />
          {titleError && (
            <p id="material-title-error" role="alert" className="mt-1 text-xs text-danger-ink flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">error</span>
              {titleError}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="material-description" className="block text-sm font-semibold text-on-surface mb-1">
            DESKRIPSI MATERI <span className="text-on-surface-variant font-normal">(opsional)</span>
          </label>
          <textarea
            id="material-description"
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, 300))}
            rows={3}
            maxLength={300}
            disabled={uploading}
            className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
            placeholder="Ringkasan singkat materi…"
          />
          <p className="mt-1 text-right text-xs text-on-surface-variant">{description.length}/300</p>
        </div>

        {/* DROPZONE */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => !uploading && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          aria-label="Area unggah berkas. Tarik dan lepas berkas di sini atau klik untuk memilih."
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
          className={`rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
            dragOver ? 'border-primary bg-primary-container/30' : 'border-outline-variant bg-surface-container-low'
          } ${fileError ? 'border-danger-border bg-danger-soft' : ''} ${uploading ? 'pointer-events-none opacity-60' : ''}`}
        >
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept={allowed.join(',')}
            disabled={uploading}
            onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
          />
          <span className="material-symbols-outlined text-[40px] text-primary" aria-hidden="true">cloud_upload</span>
          <p className="mt-2 text-sm font-medium text-on-surface">Tarik &amp; lepas berkas di sini, atau klik untuk memilih</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {allowed.map((ext) => (
              <span key={ext} className="rounded-full bg-surface-container-high px-2 py-0.5 text-xs font-mono text-on-surface-variant">{ext}</span>
            ))}
            <span className="text-xs text-on-surface-variant">Maksimal {maxMb}MB per berkas</span>
          </div>
        </div>

        {fileError && (
          <p role="alert" className="text-xs text-danger-ink flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">warning</span>
            {fileError}
          </p>
        )}

        {file && !fileError && (
          <div className="flex items-center gap-2 rounded-lg border border-success-border bg-success-soft p-2 text-sm text-success-ink">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
            <span className="font-mono truncate flex-1">{file.name}</span>
            <span className="text-xs">{formatFileSize(file.size)}</span>
            {!uploading && (
              <button type="button" className="text-xs underline" onClick={() => setFile(null)}>Ganti Berkas</button>
            )}
          </div>
        )}

        {uploading && (
          <div className="flex flex-col gap-1">
            <div className="h-2 w-full rounded-full bg-surface-container-highest overflow-hidden" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progres unggah">
              <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
            </div>
            <div className="flex items-center justify-between text-xs text-on-surface-variant">
              <span>Mengunggah… {progress}%</span>
              <button type="button" onClick={cancelUpload} className="underline text-danger-ink">Batalkan</button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-xs text-on-surface-variant">
            {file ? `${fileExtension(file.name).toUpperCase()}` : ''}
          </span>
          <div className="flex gap-2">
            <Button variant="text" onClick={handleClose} disabled={uploading} type="button">Batal</Button>
            <Button type="submit" loading={uploading} icon={<span className="material-symbols-outlined text-[16px]" aria-hidden="true">cloud_upload</span>}>
              Unggah Materi
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
