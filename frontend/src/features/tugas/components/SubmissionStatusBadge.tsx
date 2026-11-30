/**
 * features/tugas/components/SubmissionStatusBadge.tsx
 *
 * Badge status pengumpulan tugas mahasiswa (Bab 3.3): label & warna
 * bersumber dari `STUDENT_STATUS_META` agar konsisten antar halaman.
 */
import { Badge } from '../../../components/ui';
import { STUDENT_STATUS_META, type StudentSubmissionStatus } from '../assignmentMeta';

export default function SubmissionStatusBadge({ status }: { status: StudentSubmissionStatus }) {
  const meta = STUDENT_STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
