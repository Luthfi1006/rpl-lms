import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';

import AppShell from '../../components/AppShell';
import { Alert, Button, ConfirmDialog, Input, Skeleton } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import { DEFAULT_UPLOAD_POLICY } from '../../services/endpoints/config';
import { HttpApiError } from '../../types/api';
import { toIsoOffset } from '../../lib/format';
import { formatFileSize, parseApiDate } from './assignmentMeta';
import { validateMaterialFile } from '../kelas/lib/materialValidation';
import { useUploadPolicy } from '../kelas/hooks/useMaterials';
import { NoticeStack } from '../kelas/hooks/useKelasToast';
import { useAssignment, useCreateAssignment, useUpdateAssignment } from './hooks/useAssignments';
import { useAssignmentNotice } from './hooks/useAssignmentNotice';

const assignmentSchema = z.object({
  title: z.string().trim().min(1, 'Judul tugas wajib diisi').max(150, 'Judul tugas maksimal 150 karakter'),
  instructions: z.string().max(5000, 'Instruksi maksimal 5000 karakter'),
  weight_percentage: z.number({ error: 'Bobot tugas harus berupa angka' })
    .min(0, 'Bobot tugas harus antara 0 hingga 100')
    .max(100, 'Bobot tugas harus antara 0 hingga 100')
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9, 'Bobot tugas maksimal memiliki 2 angka desimal'),
  due_date: z.string().min(1, 'Deadline wajib diisi'),
  allow_late: z.boolean(),
  is_published: z.boolean(),
});

type FieldErrors = Partial<Record<'title' | 'instructions' | 'weight_percentage' | 'due_date' | 'file', string>>;

function toDatetimeLocal(value: string | undefined): string {
  if (!value) return '';
  const date = parseApiDate(value);
  if (!date) return '';
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

export default function AssignmentFormPage() {
  const { classId = '', meetingId = '', assignmentId = '' } = useParams();
  const isEdit = Boolean(assignmentId);
  const navigate = useNavigate();
  const legacyNavigate = useLegacyNavigate();
  const detailQuery = useAssignment(isEdit ? assignmentId : undefined);
  const policyQuery = useUploadPolicy();
  const policy = policyQuery.data ?? DEFAULT_UPLOAD_POLICY;
  const createMutation = useCreateAssignment(classId);
  const updateMutation = useUpdateAssignment(classId);
  const notices = useAssignmentNotice();

  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [weight, setWeight] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [allowLate, setAllowLate] = useState(false);
  const [assignmentIsPublished, setAssignmentIsPublished] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [existingFileName, setExistingFileName] = useState('');
  const [replaceFile, setReplaceFile] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [confirmEditOpen, setConfirmEditOpen] = useState(false);
  const [pendingPublish, setPendingPublish] = useState<boolean | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isEdit || !detailQuery.data?.assignment) return;
    const data = detailQuery.data.assignment;
    setTitle(data.title);
    setInstructions(data.instructions ?? '');
    setWeight(String(data.weight_percentage));
    setDueDate(toDatetimeLocal(data.due_date));
    setAllowLate(data.allow_late);
    setAssignmentIsPublished(data.is_published);
    setExistingFileName(data.soal?.original_name ?? '');
  }, [isEdit, detailQuery.data?.assignment]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const selectFile = (selected: File | null) => {
    setFieldErrors((current) => ({ ...current, file: undefined }));
    if (!selected) return;
    const validation = validateMaterialFile(selected, policy);
    if (!validation.ok) {
      setFile(null);
      setFieldErrors((current) => ({ ...current, file: validation.error }));
      return;
    }
    setFile(selected);
  };

  const submit = (isPublished: boolean) => {
    setFormError(null);
    setFieldErrors({});

    const weightNumber = weight.trim() === '' ? Number.NaN : Number(weight);
    const parsed = assignmentSchema.safeParse({
      title,
      instructions,
      weight_percentage: weightNumber,
      due_date: dueDate,
      allow_late: allowLate,
      is_published: isPublished,
    });
    const nextErrors: FieldErrors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FieldErrors;
        if (!nextErrors[field]) nextErrors[field] = issue.message;
      }
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const currentAssignment = detailQuery.data?.assignment;
    const hasSubmissions = (currentAssignment?.roster_summary?.submitted ?? 0) > 0;
    const publishingDraft = Boolean(currentAssignment && !currentAssignment.is_published && isPublished);
    if (isEdit && (hasSubmissions || publishingDraft)) {
      setPendingPublish(isPublished);
      setConfirmEditOpen(true);
      return;
    }

    performSubmit(isPublished);
  };

  const performSubmit = (isPublished: boolean) => {
    const enteredDueDate = new Date(dueDate);
    const originalDueDate = parseApiDate(detailQuery.data?.assignment.due_date);
    const dueDateChanged =
      !isEdit || !originalDueDate || enteredDueDate.getTime() !== originalDueDate.getTime();
    const wasDraft = Boolean(isEdit && detailQuery.data?.assignment.is_published === false);
    const successNotice = isPublished
      ? wasDraft
        ? 'Tugas berhasil diterbitkan.'
        : 'Tugas berhasil disimpan.'
      : 'Tugas berhasil disimpan sebagai draft.';
    const payload = {
      title: title.trim(),
      instructions: instructions.trim() || null,
      weight_percentage: Number(weight),
      ...(dueDateChanged ? { due_date: toIsoOffset(enteredDueDate) } : {}),
      allow_late: allowLate,
      is_published: isPublished,
      file: file ?? undefined,
      onProgress: setProgress,
      signal: abortRef.current?.signal,
    };
    abortRef.current = new AbortController();
    payload.signal = abortRef.current.signal;

    if (isEdit) {
      updateMutation.mutate(
        { assignmentId, payload },
        {
          onSuccess: () => navigate(`/classes/${classId}/assignments/${assignmentId}`, {
            replace: true,
            state: { assignmentNotice: successNotice },
          }),
          onError: handleMutationError,
        }
      );
    } else {
      if (!meetingId) {
        setFormError('ID pertemuan tidak tersedia.');
        return;
      }
      createMutation.mutate(
        { meetingId, payload },
        {
          onSuccess: (created) => navigate(`/classes/${classId}/assignments/${created.id}`, {
            replace: true,
            state: { assignmentNotice: isPublished ? 'Tugas berhasil diterbitkan.' : 'Tugas berhasil disimpan sebagai draft.' },
          }),
          onError: handleMutationError,
        }
      );
    }
  };

  const handleMutationError = (error: Error) => {
    if (error instanceof HttpApiError && error.code === 'ERR_CANCELED') {
      setProgress(0);
      return;
    }
    const nextErrors: FieldErrors = {};
    if (error instanceof HttpApiError) {
      for (const item of error.errors ?? []) {
        if (item.field in { title: true, instructions: true, weight_percentage: true, due_date: true, file: true }) {
          nextErrors[item.field as keyof FieldErrors] = item.message;
        }
      }
      if (error.status === 413) setFormError('Ukuran berkas melebihi batas maksimal yang diizinkan.');
      else if (error.status === 403) setFormError('Anda tidak memiliki akses untuk mengelola tugas pada kelas ini.');
      else if (error.status === 400 && Object.keys(nextErrors).length === 0) setFormError(error.message);
      else if (Object.keys(nextErrors).length === 0) setFormError(error.message);
    } else {
      setFormError(error.message || 'Tugas gagal disimpan.');
    }
    if (Object.keys(nextErrors).length > 0) setFieldErrors(nextErrors);
  };

  const cancelUpload = () => abortRef.current?.abort();
  const maxMb = policy.max_size_mb ?? 10;
  const allowed = policy.allowed_extensions ?? ['.pdf', '.docx', '.xlsx', '.zip'];
  const pending = createMutation.isPending || updateMutation.isPending;

  return (
    <AppShell onNavChange={legacyNavigate}>
      <div className="w-full max-w-3xl mx-auto py-space-md flex flex-col gap-space-md">
        <NoticeStack notices={notices.notices} onDismiss={notices.dismiss} />
        <nav aria-label="Navigasi tugas">
          <button type="button" onClick={() => navigate(isEdit ? `/classes/${classId}/assignments/${assignmentId}` : `/classes/${classId}/assignments`)} className="inline-flex items-center gap-1.5 text-primary hover:underline">
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            {isEdit ? 'Kembali ke Detail Tugas' : 'Kembali ke Daftar Tugas'}
          </button>
        </nav>

        {isEdit && detailQuery.isLoading ? (
          <div
            className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg space-y-3"
            role="status"
            aria-label="Memuat form tugas"
          >
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : isEdit && detailQuery.isError ? (
          <Alert variant="error" title="Tugas tidak dapat dimuat">
            <p>
              {detailQuery.error instanceof Error
                ? detailQuery.error.message
                : 'Terjadi kesalahan tak terduga.'}
            </p>
            <div className="flex flex-wrap gap-2 mt-space-sm">
              <Button
                variant="outlined"
                size="sm"
                loading={detailQuery.isFetching}
                onClick={() => void detailQuery.refetch()}
              >
                Coba Lagi
              </Button>
              <Button
                variant="text"
                size="sm"
                onClick={() =>
                  navigate(`/classes/${classId}/assignments/${assignmentId}`)
                }
              >
                Kembali ke Detail Tugas
              </Button>
            </div>
          </Alert>
        ) : (
          <form
            className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg flex flex-col gap-4"
            onSubmit={(event: FormEvent) => { event.preventDefault(); submit(isEdit ? assignmentIsPublished : true); }}
          >
            <header>
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold">{isEdit ? 'Sunting Tugas' : 'Buat Tugas Baru'}</h1>
                {isEdit && <span className={`rounded-full px-2.5 py-1 font-label-sm ${assignmentIsPublished ? 'bg-success-soft text-success-ink' : 'bg-surface-container-high text-on-surface-variant'}`}>{assignmentIsPublished ? 'Terbit' : 'Draft'}</span>}
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">Deadline menggunakan zona waktu perangkat dan dikirim dalam format ISO ber-offset.</p>
            </header>

            {formError && <Alert variant="error">{formError}</Alert>}

            <Input
              label="Judul tugas"
              required
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
              maxLength={150}
              error={fieldErrors.title}
              helperText={`${title.length}/150`}
              disabled={pending}
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="assignment-instructions" className="font-label-md text-label-md text-on-surface-variant">Instruksi</label>
              <textarea
                id="assignment-instructions"
                value={instructions}
                onChange={(event) => setInstructions(event.target.value.slice(0, 5000))}
                rows={7}
                maxLength={5000}
                disabled={pending}
                aria-invalid={Boolean(fieldErrors.instructions)}
                aria-describedby={fieldErrors.instructions ? 'assignment-instructions-error' : 'assignment-instructions-count'}
                className={`w-full rounded-xl bg-surface-container-low border px-3.5 py-3 font-body-md text-body-md text-on-surface resize-y focus:outline-2 focus:outline-primary ${fieldErrors.instructions ? 'border-error' : 'border-outline-variant'}`}
              />
              {fieldErrors.instructions ? <p id="assignment-instructions-error" role="alert" className="text-error font-body-sm">{fieldErrors.instructions}</p> : <p id="assignment-instructions-count" className="text-right font-body-sm text-on-surface-variant">{instructions.length}/5000</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Bobot tugas (%)"
                required
                type="number"
                min={0}
                max={100}
                step={0.01}
                value={weight}
                onChange={(event) => setWeight(event.target.value)}
                error={fieldErrors.weight_percentage}
                disabled={pending}
              />
              <Input
                label="Deadline"
                required
                type="datetime-local"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                error={fieldErrors.due_date}
                disabled={pending}
              />
            </div>
            {dueDate && Number.isFinite(new Date(dueDate).getTime()) && new Date(dueDate).getTime() <= (parseApiDate(detailQuery.data?.serverTime ?? null)?.getTime() ?? Date.now()) && (
              <Alert variant="warning">
                Deadline yang dipilih sudah lewat. Peringatan ini memakai waktu server bila tersedia; API tetap memvalidasi deadline saat menyimpan.
              </Alert>
            )}

            <label className="flex items-start gap-3 rounded-xl border border-outline-variant/40 p-3">
              <input type="checkbox" checked={allowLate} onChange={(event) => setAllowLate(event.target.checked)} disabled={pending} className="mt-0.5 accent-primary" />
              <span><span className="block font-label-md text-on-surface font-semibold">Izinkan pengumpulan terlambat</span><span className="block font-body-sm text-on-surface-variant">Jawaban terlambat tetap dapat dikumpulkan dan ditandai.</span></span>
            </label>

            <section aria-label="Berkas soal" className="flex flex-col gap-2">
              <p className="font-label-md text-label-md text-on-surface-variant">Berkas soal <span className="font-normal">(opsional)</span></p>
              {isEdit && existingFileName && !replaceFile && (
                <div className="flex items-center gap-2 rounded-xl bg-surface-container-low border border-outline-variant/40 p-3">
                  <span className="material-symbols-outlined text-primary">description</span>
                  <span className="flex-1 truncate font-body-sm">{existingFileName}</span>
                  <Button variant="outlined" size="sm" onClick={() => { setReplaceFile(true); setFile(null); }}>Ganti Berkas</Button>
                </div>
              )}
              {(!isEdit || replaceFile || !existingFileName) && (
                <>
                  {replaceFile && (
                    <Button variant="text" size="sm" disabled={pending} onClick={() => { setReplaceFile(false); setFile(null); }}>
                      Batalkan ganti berkas
                    </Button>
                  )}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label="Pilih atau tarik berkas soal"
                    aria-describedby={fieldErrors.file ? 'assignment-file-error' : undefined}
                    onClick={() => !pending && inputRef.current?.click()}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); inputRef.current?.click(); } }}
                    onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(event) => { event.preventDefault(); setDragOver(false); selectFile(event.dataTransfer.files?.[0] ?? null); }}
                    className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors focus:outline-2 focus:outline-offset-2 focus:outline-primary ${dragOver ? 'border-primary bg-primary/8' : 'border-outline-variant'} ${fieldErrors.file ? 'border-error' : ''}`}
                  >
                    <input ref={inputRef} type="file" accept={allowed.join(',')} className="hidden" onChange={(event: ChangeEvent<HTMLInputElement>) => selectFile(event.target.files?.[0] ?? null)} disabled={pending} />
                    <span className="material-symbols-outlined text-[36px] text-primary">cloud_upload</span>
                    <p className="mt-1 font-body-md text-on-surface">Klik atau tarik berkas di sini</p>
                    <p className="font-body-sm text-on-surface-variant">{allowed.join(', ')} • Maks. {maxMb} MB</p>
                    {file && <p className="mt-2 font-label-md text-primary">{file.name} • {formatFileSize(file.size)}</p>}
                  </div>
                </>
              )}
              {fieldErrors.file && <p id="assignment-file-error" role="alert" className="text-error font-body-sm">{fieldErrors.file}</p>}
            </section>

            {pending && (
              <div className="flex flex-col gap-1" aria-label="Progress unggah">
                <div className="h-2 rounded-full bg-surface-container-high overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} /></div>
                <div className="flex justify-between font-body-sm text-on-surface-variant"><span>Mengunggah…</span><button type="button" className="text-primary" onClick={cancelUpload}>Batalkan</button></div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              {isEdit ? (
                <>
                  <Button variant="outlined" disabled={pending} onClick={() => submit(!assignmentIsPublished)}>
                    {assignmentIsPublished ? 'Simpan sebagai draft' : 'Terbitkan'}
                  </Button>
                  <Button loading={pending} onClick={() => submit(assignmentIsPublished)}>
                    {assignmentIsPublished ? 'Simpan perubahan' : 'Simpan draft'}
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="outlined" disabled={pending} onClick={() => submit(false)}>Simpan sebagai draft</Button>
                  <Button type="submit" loading={pending}>Terbitkan tugas</Button>
                </>
              )}
            </div>
            {!isEdit && <p className="font-body-sm text-on-surface-variant">Menerbitkan tugas akan memicu notifikasi ke mahasiswa (MVP 4). Draft tidak akan tampil kepada mahasiswa.</p>}
            {isEdit && !assignmentIsPublished && <p className="font-body-sm text-on-surface-variant">Draft tidak ditampilkan kepada mahasiswa. Pilih Terbitkan untuk mengirim notifikasi ke mahasiswa.</p>}
          </form>
        )}

        <ConfirmDialog
          open={confirmEditOpen}
          title="Ubah tugas yang sudah memiliki submission?"
          description={
            pendingPublish && !detailQuery.data?.assignment.is_published
              ? 'Tugas ini akan diterbitkan dan mahasiswa akan menerima notifikasi. Lanjutkan?'
              : `Tugas ini sudah memiliki ${(detailQuery.data?.assignment.roster_summary?.submitted ?? 0)} submission. Perubahan instruksi, deadline, atau berkas dapat memengaruhi jawaban mahasiswa.`
          }
          confirmLabel={pendingPublish && !detailQuery.data?.assignment.is_published ? 'Ya, terbitkan tugas' : 'Ya, simpan perubahan'}
          loading={pending}
          onConfirm={() => { setConfirmEditOpen(false); if (pendingPublish !== null) performSubmit(pendingPublish); }}
          onCancel={() => { setConfirmEditOpen(false); setPendingPublish(null); }}
        />
      </div>
    </AppShell>
  );
}
