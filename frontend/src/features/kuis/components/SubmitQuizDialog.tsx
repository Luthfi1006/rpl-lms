/**
 * features/kuis/components/SubmitQuizDialog.tsx
 *
 * Dialog konfirmasi pengumpulan kuis (Fase 5, Bab 3.5): menampilkan jumlah
 * soal yang belum dijawab, memperingatkan bahwa pengumpulan tidak dapat
 * dibatalkan, dan menonaktifkan tombol selama proses. Fokus awal berada di
 * dialog (Modal menangani focus trap) dan `Escape` ditutup saat tidak sibuk.
 */
import { Button, Modal } from '../../../components/ui';
import { formatNumber } from '../../../lib/format';

export interface SubmitQuizDialogProps {
  open: boolean;
  unansweredCount: number;
  questionCount: number;
  loading?: boolean;
  error?: string | null;
  /** Label aktivitas ('kuis'/'ujian') agar dialog dipakai ulang modul ujian. */
  assessmentLabel?: 'kuis' | 'ujian';
  onConfirm: () => void;
  onCancel: () => void;
}

export default function SubmitQuizDialog({
  open,
  unansweredCount,
  questionCount,
  loading = false,
  error,
  assessmentLabel = 'kuis',
  onConfirm,
  onCancel,
}: SubmitQuizDialogProps) {
  const allAnswered = unansweredCount === 0;

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={`Kumpulkan ${assessmentLabel}?`}
      dismissable={!loading}
      className="max-w-md"
      footer={
        <>
          <Button variant="text" onClick={onCancel} disabled={loading}>
            Batal
          </Button>
          <Button variant="filled" onClick={onConfirm} loading={loading}>
            Ya, kumpulkan
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        <p>
          Anda akan mengumpulkan {assessmentLabel} ini. Setelah dikumpulkan, jawaban tidak
          dapat diubah lagi dan {assessmentLabel} tidak dapat dikerjakan ulang.
        </p>
        {allAnswered ? (
          <p className="font-label-md text-label-md text-success-ink">
            Seluruh {formatNumber(questionCount)} soal sudah dijawab.
          </p>
        ) : (
          <p className="font-label-md text-label-md text-warning-ink" role="status">
            {formatNumber(unansweredCount)} dari {formatNumber(questionCount)} soal belum
            dijawab. Soal kosong dinilai 0.
          </p>
        )}
        {error && (
          <p className="font-body-sm text-body-sm text-danger-ink" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
