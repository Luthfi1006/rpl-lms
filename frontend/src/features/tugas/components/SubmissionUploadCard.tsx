/**
 * features/tugas/components/SubmissionUploadCard.tsx
 *
 * Panel pengumpulan tugas mahasiswa (Fase 3 MVP 3, Bab 3.3/3.5):
 * - Dropzone berkas jawaban dengan validasi klien (whitelist ekstensi &
 *   ukuran dari `GET /admin/config` — MIME tidak dipercaya sepenuhnya),
 *   progress unggah, dan tombol batal (AbortController).
 * - Aturan tampil eksplisit: satu submission per tugas; unggah ulang menimpa
 *   berkas sebelumnya (konfirmasi eksplisit, G3-04); `allow_late=false` +
 *   deadline lewat → unggah dinonaktifkan dengan penjelasan.
 * - Submission saat ini: status (tepat waktu/terlambat/dinilai),
 *   `submitted_at` zona lokal, unduh berkas sendiri (G3-06 pola blob).
 * - Error 400/403/409/413 dipetakan menjadi pesan yang dapat ditindaklanjuti
 *   (`describeSubmissionError`). Validasi final tetap di server.
 *
 * Status keterlambatan memakai waktu server (header `Date` API, G3-02),
 * bukan jam perangkat.
 */
import { useRef, useState } from 'react';

import { Alert, Button, ConfirmDialog, Skeleton } from '../../../components/ui';
import { formatDateTimeWithZone, formatNumber } from '../../../lib/format';
import { useUploadPolicy } from '../../kelas/hooks/useMaterials';
import { validateMaterialFile } from '../../kelas/lib/materialValidation';
import { downloadSubmissionFile } from '../../../services/endpoints/submissions';
import type { Submission } from '../../../types/tugas';
import { parseApiDate, describeSubmissionError } from '../assignmentMeta';
import { useMySubmission, useUploadSubmission } from '../hooks/useSubmission';
import SubmissionStatusBadge from './SubmissionStatusBadge';

/** Simpan blob unduhan ke perangkat pengguna (pola yang sama dengan detail tugas). */
function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

interface SubmissionUploadCardProps {
  assignmentId: string;
  classId?: string;
  /** ISO deadline dari API. */
  dueDate: string;
  allowLate: boolean;
  /** ISO waktu server (header `Date` respons API); null → fallback jam perangkat. */
  serverTime: string | null;
}

export default function SubmissionUploadCard({
  assignmentId,
  classId,
  dueDate,
  allowLate,
  serverTime,
}: SubmissionUploadCardProps) {
  const policyQuery = useUploadPolicy();
  const mySubmissionQuery = useMySubmission(assignmentId);
  const uploadMutation = useUploadSubmission(assignmentId, classId);

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const mySubmission = mySubmissionQuery.data ?? null;
  const graded = mySubmission?.status === 'GRADED';

  const now = parseApiDate(serverTime) ?? new Date();
  const due = parseApiDate(dueDate);
  const deadlinePassed = due !== null && now.getTime() >= due.getTime();
  const lateBlocked = deadlinePassed && !allowLate;
  const canUpload = !graded && !lateBlocked;

  const disabledReason = graded
    ? 'Jawaban sudah dinilai dosen dan tidak dapat diganti lagi.'
    : 'Deadline telah berakhir dan pengumpulan terlambat tidak diizinkan untuk tugas ini.';

  const statusOf = (submission: Submission) =>
    submission.status === 'GRADED' ? 'graded' : submission.is_late ? 'submitted_late' : 'submitted';

  const chooseFile = (file: File | null | undefined) => {
    setUploadError(null);
    setUploadSuccess(false);
    if (!file) return;
    const check = validateMaterialFile(file, policyQuery.data);
    if (!check.ok) {
      setValidationError(check.error ?? 'Berkas tidak valid.');
      setSelectedFile(null);
      return;
    }
    setValidationError(null);
    setSelectedFile(file);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    chooseFile(event.target.files?.[0]);
    // Izinkan memilih berkas yang sama lagi pada percobaan berikutnya.
    event.target.value = '';
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    if (!canUpload) return;
    chooseFile(event.dataTransfer.files?.[0]);
  };

  const startUpload = () => {
    if (!selectedFile) return;
    setUploadError(null);
    setUploadSuccess(false);
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;
    uploadMutation.mutate(
      {
        file: selectedFile,
        onProgress: (percent) => setProgress(percent),
        signal: controller.signal,
      },
      {
        onSuccess: () => {
          setSelectedFile(null);
          setProgress(null);
          setUploadSuccess(true);
        },
        onError: (error) => {
          setProgress(null);
          // Pembatalan sadar pengguna bukan kegagalan — jangan tampilkan error.
          const canceled =
            (error as { code?: string })?.code === 'ERR_CANCELED' ||
            /canceled|aborted/i.test(error.message ?? '');
          if (!canceled) {
            setUploadError(describeSubmissionError(error));
          }
        },
      }
    );
  };

  const cancelUpload = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setProgress(null);
    uploadMutation.reset();
  };

  const clearSelection = () => {
    setSelectedFile(null);
    setValidationError(null);
    setUploadError(null);
  };

  const handleDownload = async () => {
    if (!mySubmission) return;
    setDownloadError(null);
    setDownloading(true);
    try {
      const { blob, filename } = await downloadSubmissionFile(mySubmission.id);
      saveBlob(blob, filename);
    } catch (error) {
      setDownloadError(
        error instanceof Error ? error.message : 'Berkas jawaban gagal diunduh.'
      );
    } finally {
      setDownloading(false);
    }
  };

  const confirmAndUpload = () => {
    setConfirmOpen(false);
    startUpload();
  };

  return (
    <section
      aria-label="Pengumpulan saya"
      className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
    >
      <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-2">
        Pengumpulan Saya
      </h2>

      {mySubmissionQuery.isLoading ? (
        <div className="space-y-2" role="status" aria-label="Memuat submission">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : (
        <>
          {/* --------------------------------- submission saat ini */}
          {mySubmission && (
            <div className="mb-space-md rounded-xl bg-surface-container-low p-3">
              <div className="flex flex-wrap items-center gap-2">
                <SubmissionStatusBadge status={statusOf(mySubmission)} />
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Dikumpulkan: {formatDateTimeWithZone(mySubmission.submitted_at)}
                  {mySubmission.is_late ? ' (terlambat)' : ' (tepat waktu)'}
                </span>
              </div>
              {mySubmission.score != null && (
                <p className="font-label-lg text-label-lg font-semibold text-on-surface mt-1">
                  Skor: {formatNumber(mySubmission.score)}
                </p>
              )}
              {mySubmission.feedback && (
                <div className="mt-2">
                  <p className="font-label-md text-label-md text-on-surface-variant mb-1">
                    Feedback dosen:
                  </p>
                  <p className="font-body-md text-body-md text-on-surface whitespace-pre-line rounded-xl bg-surface-container p-3">
                    {mySubmission.feedback}
                  </p>
                </div>
              )}
              <div className="mt-2">
                <Button
                  variant="outlined"
                  size="sm"
                  loading={downloading}
                  onClick={() => void handleDownload()}
                  icon={
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      download
                    </span>
                  }
                >
                  Unduh Jawaban Saya
                </Button>
              </div>
              {downloadError && (
                <Alert variant="error" className="mt-2">
                  <p>{downloadError}</p>
                </Alert>
              )}
            </div>
          )}

          {/* --------------------------------- belum mengumpulkan */}
          {!mySubmission && (
            <p className="font-body-md text-body-md text-on-surface-variant mb-space-md">
              Anda belum mengumpulkan jawaban untuk tugas ini.
            </p>
          )}

          {/* --------------------------------- aturan pengumpulan */}
          <ul className="list-disc pl-5 space-y-1 font-body-sm text-body-sm text-on-surface-variant mb-space-md">
            <li>Satu jawaban per tugas.</li>
            <li>
              Mengunggah ulang sebelum dinilai akan <strong>menimpa</strong> berkas
              sebelumnya — waktu kumpul diperbarui ke waktu unggah terakhir.
            </li>
            <li>
              {allowLate
                ? 'Pengumpulan setelah deadline diperbolehkan dan ditandai terlambat.'
                : 'Pengumpulan setelah deadline ditolak.'}
            </li>
          </ul>

          {/* --------------------------------- status terblokir */}
          {!canUpload ? (
            <Alert variant={graded ? 'info' : 'warning'} title={graded ? 'Sudah dinilai' : 'Pengumpulan ditutup'}>
              <p>{disabledReason}</p>
            </Alert>
          ) : (
            <>
              {uploadSuccess && (
                <Alert variant="success" className="mb-3">
                  <p>Jawaban berhasil dikumpulkan.</p>
                </Alert>
              )}
              {uploadError && (
                <Alert variant="error" className="mb-3">
                  <p>{uploadError}</p>
                </Alert>
              )}

              {progress === null ? (
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Area unggah berkas"
                  onClick={() => inputRef.current?.click()}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      inputRef.current?.click();
                    }
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/60 ${
                    dragOver
                      ? 'border-primary bg-primary/8'
                      : 'border-outline-variant hover:bg-surface-container-low'
                  }`}
                >
                  <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">
                    upload_file
                  </span>
                  <p className="font-label-lg text-label-lg text-on-surface mt-1">
                    Seret berkas ke sini atau pilih berkas
                  </p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                    Format: {(policyQuery.data?.allowed_extensions ?? ['.pdf', '.docx', '.xlsx', '.zip']).join(', ')}
                    {' • '}Maks. {policyQuery.data?.max_size_mb ?? 10} MB
                  </p>
                  <input
                    ref={inputRef}
                    type="file"
                    className="sr-only"
                    aria-label="Pilih berkas jawaban"
                    onChange={handleInputChange}
                  />
                </div>
              ) : (
                /* --------------------------------- progress unggah */
                <div
                  role="status"
                  aria-label="Progress unggah"
                  className="rounded-xl border border-outline-variant/40 p-4"
                >
                  <div className="flex items-center justify-between font-label-sm text-label-sm text-on-surface mb-2">
                    <span>Mengunggah {selectedFile?.name}…</span>
                    <span>{progress}%</span>
                  </div>
                  <div
                    className="h-2 w-full rounded-full bg-surface-container-high overflow-hidden"
                    role="progressbar"
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full bg-primary rounded-full transition-[width]"
                      style={{ width: `${progress ?? 0}%` }}
                    />
                  </div>
                  <div className="mt-3">
                    <Button variant="text" size="sm" onClick={cancelUpload}>
                      Batal
                    </Button>
                  </div>
                </div>
              )}

              {validationError && (
                <Alert variant="error" className="mt-3">
                  <p>{validationError}</p>
                </Alert>
              )}

              {selectedFile && progress === null && (
                <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        description
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-label-lg text-label-lg text-on-surface font-medium truncate">
                        {selectedFile.name}
                      </p>
                      <p className="font-body-sm text-body-sm text-on-surface-variant">
                        {new Intl.NumberFormat('id-ID').format(selectedFile.size)} byte
                        {mySubmission ? ' • akan menimpa jawaban sebelumnya' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="filled"
                      size="sm"
                      loading={uploadMutation.isPending}
                      onClick={() => {
                        if (mySubmission) {
                          setConfirmOpen(true);
                        } else {
                          startUpload();
                        }
                      }}
                      icon={
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          cloud_upload
                        </span>
                      }
                    >
                      Unggah Jawaban
                    </Button>
                    <Button variant="text" size="sm" onClick={clearSelection}>
                      Batal
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Timpa jawaban sebelumnya?"
        description={
          uploadMutation.isError
            ? describeSubmissionError(uploadMutation.error)
            : 'Tugas ini menerima satu jawaban per mahasiswa. Mengunggah berkas baru akan MENIMPA berkas dan waktu kumpul sebelumnya. Lanjutkan?'
        }
        confirmLabel="Ya, timpa jawaban"
        loading={uploadMutation.isPending}
        onConfirm={confirmAndUpload}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  );
}
