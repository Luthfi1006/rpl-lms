/**
 * features/kelas/components/MeetingEditDialog.tsx
 *
 * Dialog sunting metadata pertemuan untuk Dosen pengampu/Admin (Fase 2):
 * judul (wajib, ≤150), deskripsi (opsional, ≤2000), status publikasi.
 * Payload dikirim ke `PUT /meetings/:id`; validasi panjang di sisi klien
 * bersifat UX (validasi final backend, error 400 ditampilkan per field).
 */
import { useEffect, useState } from 'react';

import { Alert, Button, Input, Modal } from '../../../components/ui';
import { useUpdateMeeting } from '../hooks/useMeeting';
import type { Meeting } from '../../../types/kelas';
import type { HttpApiError } from '../../../types/api';

const TITLE_MAX = 150;
const DESCRIPTION_MAX = 2000;

export interface MeetingEditDialogProps {
  meeting: Meeting | null;
  open: boolean;
  onClose: () => void;
}

export default function MeetingEditDialog({ meeting, open, onClose }: MeetingEditDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; description?: string }>({});

  const update = useUpdateMeeting(meeting?.id ?? '');

  // Sinkronkan form setiap kali dialog dibuka untuk pertemuan berbeda.
  useEffect(() => {
    if (open && meeting) {
      setTitle(meeting.title);
      setDescription(meeting.description ?? '');
      setIsPublished(meeting.is_published);
      setFieldErrors({});
    }
  }, [open, meeting]);

  const validate = (): boolean => {
    const errors: { title?: string; description?: string } = {};
    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      errors.title = 'Judul pertemuan tidak boleh kosong';
    } else if (trimmedTitle.length > TITLE_MAX) {
      errors.title = `Judul pertemuan maksimal ${TITLE_MAX} karakter`;
    }
    if (description.trim().length > DESCRIPTION_MAX) {
      errors.description = `Deskripsi maksimal ${DESCRIPTION_MAX} karakter`;
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = () => {
    if (!meeting || !validate()) return;
    update.mutate(
      {
        title: title.trim(),
        description: description.trim().length > 0 ? description.trim() : null,
        is_published: isPublished,
      },
      {
        onSuccess: onClose,
        onError: (error) => {
          // Error 400 per field dari backend → tampilkan pada input terkait.
          const apiError = error as HttpApiError;
          const next: { title?: string; description?: string } = {};
          for (const fieldError of apiError.errors ?? []) {
            if (fieldError.field === 'title') next.title = fieldError.message;
            if (fieldError.field === 'description') next.description = fieldError.message;
          }
          setFieldErrors(next);
        },
      }
    );
  };

  return (
    <Modal
      open={open && meeting !== null}
      onClose={onClose}
      title={`Sunting Pertemuan ${meeting?.meeting_number ?? ''}`}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={update.isPending}>
            Batal
          </Button>
          <Button onClick={handleSubmit} loading={update.isPending}>
            Simpan
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-space-md">
        {update.isError && (
          <Alert variant="error" title="Gagal menyimpan perubahan">
            {update.error instanceof Error ? update.error.message : 'Terjadi kesalahan tak terduga.'}
          </Alert>
        )}

        <div>
          <Input
            label={`Judul pertemuan (maks. ${TITLE_MAX} karakter)`}
            required
            value={title}
            error={fieldErrors.title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={TITLE_MAX + 50}
          />
          <p className="font-caption text-caption text-on-surface-variant text-right mt-1">
            {title.trim().length}/{TITLE_MAX}
          </p>
        </div>

        <div>
          <label
            htmlFor="meeting-description"
            className="font-label-md text-label-md text-on-surface-variant"
          >
            Deskripsi <span className="font-normal">(opsional)</span>
          </label>
          <textarea
            id="meeting-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
            aria-invalid={fieldErrors.description ? true : undefined}
            aria-describedby={fieldErrors.description ? 'meeting-description-error' : undefined}
            className={`mt-1.5 w-full rounded-xl bg-surface-container-low border px-3.5 py-2.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
              fieldErrors.description ? 'border-error' : 'border-outline-variant hover:border-on-surface-variant'
            }`}
          />
          {fieldErrors.description ? (
            <p id="meeting-description-error" role="alert" className="font-body-sm text-body-sm text-error mt-1">
              {fieldErrors.description}
            </p>
          ) : (
            <p className="font-caption text-caption text-on-surface-variant text-right mt-1">
              {description.trim().length}/{DESCRIPTION_MAX}
            </p>
          )}
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(event) => setIsPublished(event.target.checked)}
            className="w-4 h-4 rounded border-outline-variant accent-[rgb(var(--primary))]"
          />
          <span className="font-body-md text-body-md text-on-surface">
            Publikasikan pertemuan ke mahasiswa
          </span>
        </label>
        {!isPublished && (
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Pertemuan yang belum dipublikasikan tidak terlihat oleh mahasiswa.
          </p>
        )}
      </div>
    </Modal>
  );
}
