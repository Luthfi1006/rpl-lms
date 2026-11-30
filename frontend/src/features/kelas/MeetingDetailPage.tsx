/**
 * MeetingDetailPage — detail pertemuan (MVP 2 Fase 2/3/4; rute `/classes/:classId/meetings/:meetingId`).
 *
 * Layout 8/4. Kiri: deskripsi & capaian; kartu materi; panel presensi. Kanan: kontrol + ringkasan.
 * - `GET /api/meetings/:id`; mahasiswa tidak melihat pertemuan tak terbit (backend 404).
 * - `PUT /api/meetings/:id` (dosen/admin): judul ≤150, deskripsi ≤2000, publikasi.
 * - Materi: upload/edit/hapus/unduh terproteksi (dosen/admin); mahasiswa hanya unduh.
 * - Presensi: dosen buka/tutup + koreksi; mahasiswa check-in (OPEN) + status pribadi; polling 20s saat OPEN.
 * - Navigasi pertemuan sebelumnya/berikutnya; skeleton/error/empty; notifikasi sukses/kegagalan.
 */

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import AppShell from '../../components/AppShell';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { Input } from '../../components/ui/Input';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useMeeting } from './hooks/useMeeting';
import { useMeetings } from './hooks/useMeetings';
import { useAttendanceRecords, useAttendanceRecap } from './hooks/useAttendance';
import { useUploadPolicy } from './hooks/useMaterials';
import { useKelasToast, NoticeStack } from './hooks/useKelasToast';
import { MeetingNumberBadge, MeetingTypeBadge } from './components/MeetingTypeBadge';
import { SessionStatusPill } from './components/AttendanceStatusBadge';
import { MaterialList } from './components/MaterialList';
import { MaterialUploadDialog } from './components/MaterialUploadDialog';
import { MaterialEditDialog } from './components/MaterialEditDialog';
import { AttendanceSessionPanel } from './components/AttendanceSessionPanel';
import { AttendanceTable } from './components/AttendanceTable';
import { CheckInCard } from './components/CheckInCard';
import { updateMeeting } from '../../services/endpoints/meetings';
import { uploadMaterial, updateMaterial, deleteMaterial } from '../../services/endpoints/materials';
import { openAttendanceSession, closeAttendanceSession, checkIn, updateAttendanceRecord } from '../../services/endpoints/attendance';
import { downloadFile } from '../../services/download';
import { formatDateTime } from '../../lib/format';
import { DEFAULT_UPLOAD_POLICY } from '../../services/endpoints/config';
import type { Material, PresenceStatus } from '../../types/kelas';

export default function MeetingDetailPage() {
  const { classId = '', meetingId = '' } = useParams<{ classId: string; meetingId: string }>();
  const legacyNavigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const canManage = role !== 'mahasiswa';
  const queryClient = useQueryClient();
  const { notices, notifySuccess, notifyError, dismiss } = useKelasToast();

  const meetingQuery = useMeeting(meetingId);
  const meetingsQuery = useMeetings(classId);
  const policyQuery = useUploadPolicy();
  const policy = policyQuery.data ?? DEFAULT_UPLOAD_POLICY;

  const meeting = meetingQuery.data;
  const materials = meeting?.materials ?? [];
  const session = meeting?.attendance_session ?? null;
  const sessionId = session?.id ?? null;
  const meetingNumber = meeting?.meeting_number ?? 0;
  const effectiveClassId = meeting?.class_id ?? classId;

  // Presensi
  const recordsQuery = useAttendanceRecords(canManage ? sessionId : null);
  const recapQuery = useAttendanceRecap(effectiveClassId, !canManage);
  const ownStatus: PresenceStatus | null = useMemo(() => {
    if (canManage || !meeting) return null;
    const own = recapQuery.data?.recap?.[0];
    const cell = own?.matrix?.find((c) => c.meeting_number === meeting.meeting_number);
    return cell?.status ?? null;
  }, [canManage, meeting, recapQuery.data]);

  // Prev/next
  const ordered = useMemo(
    () => [...(meetingsQuery.data ?? [])].sort((a, b) => a.meeting_number - b.meeting_number),
    [meetingsQuery.data]
  );
  const currentIndex = ordered.findIndex((m) => m.id === meetingId);
  const prevMeeting = currentIndex > 0 ? ordered[currentIndex - 1] : null;
  const nextMeeting = currentIndex >= 0 && currentIndex < ordered.length - 1 ? ordered[currentIndex + 1] : null;

  // Materi state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editing, setEditing] = useState<Material | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const invalidateMeeting = () => {
    void queryClient.invalidateQueries({ queryKey: ['meeting', meetingId] });
    void queryClient.invalidateQueries({ queryKey: ['meetings', effectiveClassId] });
  };

  // --- Meeting edit ---
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaPublished, setMetaPublished] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const startEditMeta = () => {
    setMetaTitle(meeting?.title ?? '');
    setMetaDescription(meeting?.description ?? '');
    setMetaPublished(meeting?.is_published ?? true);
    setMetaError(null);
    setEditingMeta(true);
  };

  const updateMetaMutation = useMutation({
    mutationFn: (payload: { title: string; description?: string | null; is_published?: boolean }) => updateMeeting(meetingId, payload),
    onSuccess: () => { notifySuccess('Pertemuan berhasil diperbarui.'); invalidateMeeting(); setEditingMeta(false); },
    onError: (e: Error) => notifyError(`Gagal memperbarui pertemuan: ${e.message}`),
  });

  const saveMeta = () => {
    if (!metaTitle.trim()) { setMetaError('Judul pertemuan wajib diisi.'); return; }
    if (metaTitle.trim().length > 150) { setMetaError('Judul maksimal 150 karakter.'); return; }
    if ((metaDescription ?? '').length > 2000) { setMetaError('Deskripsi maksimal 2000 karakter.'); return; }
    updateMetaMutation.mutate({ title: metaTitle.trim(), description: metaDescription.trim() || null, is_published: metaPublished });
  };

  // Publikasi cepat
  const publishMutation = useMutation({
    mutationFn: (is_published: boolean) => updateMeeting(meetingId, { is_published }),
    onSuccess: () => { notifySuccess('Status publikasi diperbarui.'); invalidateMeeting(); },
    onError: (e: Error) => notifyError(`Gagal mengubah publikasi: ${e.message}`),
  });

  // --- Material mutations ---
  const uploadMutation = useMutation({
    mutationFn: (payload: { title: string; description?: string; file: File; signal: AbortSignal; onProgress: (p: number) => void }) =>
      uploadMaterial(meetingId, payload),
    onSuccess: () => { notifySuccess('Materi berhasil diunggah.'); invalidateMeeting(); },
    onError: (e: Error) => { notifyError(`Gagal mengunggah materi: ${e.message}`); throw e; },
  });

  const editMaterialMutation = useMutation({
    mutationFn: (payload: { id: string; title: string; description?: string | null }) => updateMaterial(payload.id, { title: payload.title, description: payload.description }),
    onSuccess: () => { notifySuccess('Materi berhasil diperbarui.'); invalidateMeeting(); setEditing(null); },
    onError: (e: Error) => notifyError(`Gagal memperbarui materi: ${e.message}`),
  });

  const deleteMaterialMutation = useMutation({
    mutationFn: (id: string) => deleteMaterial(id),
    onSuccess: () => { notifySuccess('Materi berhasil dihapus.'); invalidateMeeting(); },
    onError: (e: Error) => notifyError(`Gagal menghapus materi: ${e.message}`),
  });

  const handleDownload = async (material: Material) => {
    setDownloadingId(material.id);
    try {
      await downloadFile(`/materials/${material.id}/download`, material.file.original_name || material.title);
      notifySuccess(`Mengunduh "${material.file.original_name}".`);
    } catch (e) {
      notifyError(`Gagal mengunduh materi: ${(e as Error).message}`);
    } finally {
      setDownloadingId(null);
    }
  };

  // --- Attendance mutations ---
  const invalidateAttendance = () => {
    void queryClient.invalidateQueries({ queryKey: ['attendance-session', sessionId] });
    void queryClient.invalidateQueries({ queryKey: ['attendance-recap', effectiveClassId] });
    invalidateMeeting();
  };

  const openMutation = useMutation({
    mutationFn: (tolerance: number) => openAttendanceSession(meetingId, tolerance),
    onSuccess: () => { notifySuccess('Sesi presensi dibuka.'); invalidateAttendance(); },
    onError: (e: Error) => notifyError(`Gagal membuka sesi: ${e.message}`),
  });

  const closeMutation = useMutation({
    mutationFn: () => closeAttendanceSession(meetingId),
    onSuccess: () => { notifySuccess('Sesi presensi ditutup. Mahasiswa yang belum check-in dicatat ALPA.'); invalidateAttendance(); },
    onError: (e: Error) => notifyError(`Gagal menutup sesi: ${e.message}`),
  });

  const checkInMutation = useMutation({
    mutationFn: () => checkIn(sessionId as string),
    onSuccess: () => { notifySuccess('Kehadiran Anda tercatat HADIR.'); invalidateAttendance(); },
    onError: (e: Error) => notifyError(e.message || 'Gagal check-in.'),
  });

  const correctMutation = useMutation({
    mutationFn: (payload: { id: string; status: PresenceStatus; notes?: string | null }) => updateAttendanceRecord(payload.id, { status: payload.status, notes: payload.notes }),
    onSuccess: () => { notifySuccess('Koreksi kehadiran disimpan.'); invalidateAttendance(); },
    onError: (e: Error) => notifyError(`Gagal mengoreksi kehadiran: ${e.message}`),
  });

  const sessionStatus = session?.status === 'OPEN' ? 'OPEN' : session ? 'CLOSED' : 'NOT_OPENED';

  return (
    <AppShell activeNavPath="/classes" onNavChange={legacyNavigate}>
      <div className="flex flex-col w-full pb-16">
        {/* Breadcrumb + back */}
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-on-surface-variant">
          <Link to="/dashboard" className="hover:text-primary">Dasbor</Link><span aria-hidden="true"> / </span>
          <Link to="/classes" className="hover:text-primary">{canManage ? 'Kelas Diampu' : 'Kelas Saya'}</Link><span aria-hidden="true"> / </span>
          <Link to={`/classes/${effectiveClassId}`} className="hover:text-primary">{meeting?.class?.course?.name ?? 'Kelas'}</Link><span aria-hidden="true"> / </span>
          <span className="text-on-surface font-medium">Pertemuan {meetingNumber}</span>
        </nav>
        <Link to={`/classes/${effectiveClassId}`} className="mb-4 inline-flex items-center gap-1 text-sm text-primary hover:underline">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>Kembali ke Ruang Kelas
        </Link>

        {meetingQuery.isLoading ? (
          <div className="grid gap-4"><SkeletonCard className="h-32" /><SkeletonCard className="h-48" /></div>
        ) : meetingQuery.isError ? (
          <div className="rounded-2xl border border-danger-border bg-danger-soft p-6 text-center" role="alert">
            <p className="font-semibold text-danger-ink">Gagal memuat pertemuan</p>
            <p className="text-sm text-danger-ink/80 mt-1">{(meetingQuery.error as Error)?.message ?? 'Terjadi kesalahan.'}</p>
            <Button className="mt-4" onClick={() => void meetingQuery.refetch()}>Coba Lagi</Button>
          </div>
        ) : !meeting ? (
          <EmptyState icon="event_note" title="Pertemuan tidak ditemukan" description="Pertemuan tidak tersedia atau belum dibuka." />
        ) : (
          <>
            {/* Header */}
            <section className="rounded-2xl border border-outline-variant/30 bg-surface p-6 mb-6">
              <div className="flex items-start gap-3 flex-wrap">
                <MeetingNumberBadge number={meeting.meeting_number} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="font-headline-md text-headline-md text-on-surface font-bold">{meeting.title}</h1>
                    <MeetingTypeBadge meeting={meeting} />
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${meeting.is_published ? 'bg-success-soft text-success-ink' : 'bg-surface-container-high text-on-surface-variant'}`}>
                      {meeting.is_published ? 'Terbit' : 'Draf'}
                    </span>
                    <SessionStatusPill status={sessionStatus} />
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1">
                    {meeting.updated_at ? `Diperbarui ${formatDateTime(meeting.updated_at)}` : ''}
                    {meeting.scheduled_at ? ` • Dijadwalkan ${formatDateTime(meeting.scheduled_at)}` : ''}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-on-surface-variant mt-2">
                    <Link
                      to={`/classes/${effectiveClassId}/assignments`}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">assignment</span>
                      Daftar Tugas
                    </Link>
                    <Link
                      to={`/classes/${effectiveClassId}/quizzes`}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">quiz</span>
                      Daftar Kuis
                    </Link>
                    {canManage && (
                      <Link
                        to={`/classes/${effectiveClassId}/meetings/${meetingId}/assignments/new`}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add_task</span>
                        Buat Tugas
                      </Link>
                    )}
                    {canManage && !meeting.is_exam && (
                      <Link
                        to={`/classes/${effectiveClassId}/meetings/${meetingId}/quizzes/new`}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
                        Buat Kuis
                      </Link>
                    )}
                    <Link
                      to={`/classes/${effectiveClassId}/exams`}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">school</span>
                      Daftar Ujian
                    </Link>
                    {canManage && meeting.is_exam && (
                      <Link
                        to={`/classes/${effectiveClassId}/meetings/${meetingId}/exams/new`}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
                        Buat Ujian
                      </Link>
                    )}
                    {meeting.is_exam && meeting.attendance_required_percentage != null && (
                      <span className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">fact_check</span>
                        Prasyarat kehadiran {meeting.attendance_required_percentage}%
                      </span>
                    )}
                    {canManage && (
                      <Link
                        to={`/classes/${effectiveClassId}/attendance`}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">fact_check</span>
                        Rekap Kehadiran
                      </Link>
                    )}
                  </div>
                </div>
                {canManage && !editingMeta && (
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button variant="outlined" size="sm" onClick={startEditMeta} icon={<span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>}>Kelola Pertemuan</Button>
                    <Button
                      variant="tonal"
                      size="sm"
                      loading={publishMutation.isPending}
                      onClick={() => publishMutation.mutate(!meeting.is_published)}
                    >
                      {meeting.is_published ? 'Cabut Publikasi' : 'Publikasikan'}
                    </Button>
                  </div>
                )}
              </div>

              {/* Mode kelola dosen */}
              {canManage && editingMeta && (
                <div className="mt-4 flex flex-col gap-3 rounded-xl border border-outline-variant/30 bg-surface-container-low p-4">
                  <Input label="Judul Topik Pertemuan" required value={metaTitle} maxLength={150} onChange={(e) => setMetaTitle(e.target.value)} error={metaError ?? undefined} />
                  <div>
                    <label htmlFor="meeting-desc" className="font-label-md text-label-md text-on-surface-variant block mb-1.5">Deskripsi / Capaian Pembelajaran</label>
                    <textarea id="meeting-desc" value={metaDescription} maxLength={2000} onChange={(e) => setMetaDescription(e.target.value)} rows={4} className="w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-sm text-on-surface focus-visible:outline-2 focus-visible:outline-primary" />
                    <p className="text-right text-xs text-on-surface-variant">{metaDescription.length}/2000</p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm text-on-surface">
                    <input type="checkbox" checked={metaPublished} onChange={(e) => setMetaPublished(e.target.checked)} />
                    Publikasikan pertemuan ke mahasiswa
                  </label>
                  <div className="flex justify-end gap-2">
                    <Button variant="text" onClick={() => setEditingMeta(false)} disabled={updateMetaMutation.isPending}>Batal</Button>
                    <Button onClick={saveMeta} loading={updateMetaMutation.isPending}>Simpan Perubahan</Button>
                  </div>
                </div>
              )}

              {meeting.is_exam && !editingMeta && (
                <p className="mt-3 text-xs text-on-surface-variant italic">Pertemuan ujian — lembar ujian tersedia pada tahap evaluasi. Tidak ada penguncian akses di MVP 2.</p>
              )}
            </section>

            {/* Layout 8/4 */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 flex flex-col gap-6">
                {/* Deskripsi */}
                <section className="rounded-2xl border border-outline-variant/30 bg-surface p-5">
                  <h2 className="font-title-md text-sm font-semibold text-on-surface mb-2">Deskripsi & Capaian Pembelajaran</h2>
                  <p className="text-sm text-on-surface-variant whitespace-pre-line">{meeting.description?.trim() || 'Belum ada deskripsi.'}</p>
                </section>

                {/* Materi */}
                <section className="rounded-2xl border border-outline-variant/30 bg-surface p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="font-title-md text-sm font-semibold text-on-surface">Materi Pembelajaran <span className="text-on-surface-variant font-normal">({materials.length})</span></h2>
                    {canManage && (
                      <Button size="sm" onClick={() => setUploadOpen(true)} icon={<span className="material-symbols-outlined text-[16px]" aria-hidden="true">cloud_upload</span>}>Unggah Materi</Button>
                    )}
                  </div>
                  <MaterialList
                    materials={materials}
                    canManage={canManage}
                    onDownload={handleDownload}
                    onEdit={(m) => setEditing(m)}
                    onDelete={(m) => deleteMaterialMutation.mutateAsync(m.id)}
                    downloadingId={downloadingId}
                    deletingId={deleteMaterialMutation.isPending ? deleteMaterialMutation.variables ?? null : null}
                  />
                </section>
              </div>

              {/* Sidebar */}
              <aside className="flex flex-col gap-4 lg:sticky lg:top-20 self-start">
                {canManage ? (
                  <>
                    <AttendanceSessionPanel
                      meetingNumber={meeting.meeting_number}
                      session={session}
                      canManage={canManage}
                      summary={recordsQuery.data?.summary ?? null}
                      busy={openMutation.isPending || closeMutation.isPending}
                      onOpen={(tol) => openMutation.mutate(tol)}
                      onClose={() => closeMutation.mutate()}
                    />
                    {session && (
                      <section className="rounded-2xl border border-outline-variant/30 bg-surface p-4">
                        <h3 className="font-title-md text-sm font-semibold text-on-surface mb-3">Daftar Kehadiran</h3>
                        {recordsQuery.isLoading ? (
                          <SkeletonCard className="h-24" />
                        ) : recordsQuery.isError ? (
                          <div className="text-xs text-danger-ink">Gagal memuat kehadiran. <button className="underline" onClick={() => void recordsQuery.refetch()}>Coba lagi</button></div>
                        ) : (
                          <AttendanceTable
                            records={recordsQuery.data?.records ?? []}
                            summary={recordsQuery.data?.summary ?? null}
                            canManage={canManage}
                            saving={correctMutation.isPending}
                            onCorrect={(record, payload) => {
                              if (!record.id) { notifyError('Mahasiswa ini belum memiliki rekaman kehadiran untuk dikoreksi.'); return; }
                              correctMutation.mutate({ id: record.id, status: payload.status, notes: payload.notes });
                            }}
                          />
                        )}
                      </section>
                    )}
                  </>
                ) : (
                  <CheckInCard
                    meetingNumber={meeting.meeting_number}
                    session={session}
                    ownStatus={ownStatus}
                    busy={checkInMutation.isPending}
                    onCheckIn={() => checkInMutation.mutate()}
                    errorMessage={checkInMutation.isError ? (checkInMutation.error as Error).message : null}
                  />
                )}

                {/* Ringkasan pertemuan */}
                <section className="rounded-2xl border border-outline-variant/30 bg-surface p-4">
                  <h3 className="font-title-md text-sm font-semibold text-on-surface mb-2">Ringkasan Pertemuan</h3>
                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div><dt className="text-on-surface-variant">Total Materi</dt><dd className="font-mono font-semibold text-on-surface">{materials.length}</dd></div>
                    <div><dt className="text-on-surface-variant">Status Presensi</dt><dd className="font-semibold text-on-surface">{sessionStatus}</dd></div>
                    <div><dt className="text-on-surface-variant">Jumlah Hadir</dt><dd className="font-mono font-semibold text-on-surface">{canManage ? (recordsQuery.data?.summary?.hadir ?? '—') : '—'}</dd></div>
                    <div><dt className="text-on-surface-variant">Tanggal</dt><dd className="text-on-surface">{meeting.scheduled_at ? formatDateTime(meeting.scheduled_at) : '—'}</dd></div>
                  </dl>
                </section>

                {/* Dosen: pertemuan tidak dapat dihapus */}
                {canManage && (
                  <p className="text-xs text-on-surface-variant rounded-xl border border-outline-variant/30 p-3">
                    <span className="material-symbols-outlined text-[14px] align-middle" aria-hidden="true">lock</span>{' '}
                    Pertemuan terstruktur 1–16 tidak dapat dihapus.
                  </p>
                )}
              </aside>
            </div>

            {/* Navigasi prev/next */}
            <div className="mt-6 flex items-center justify-between gap-4">
              {prevMeeting ? (
                <Link to={`/classes/${effectiveClassId}/meetings/${prevMeeting.id}`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">chevron_left</span>Pertemuan sebelumnya
                </Link>
              ) : <span />}
              {nextMeeting ? (
                <Link to={`/classes/${effectiveClassId}/meetings/${nextMeeting.id}`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                  Pertemuan berikutnya<span className="material-symbols-outlined text-[16px]" aria-hidden="true">chevron_right</span>
                </Link>
              ) : <span />}
            </div>
          </>
        )}

        {/* Dialogs */}
        <MaterialUploadDialog
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          policy={policy}
          subtitle={meeting ? `Pertemuan ${meeting.meeting_number} • ${meeting.class?.course?.name ?? ''}` : undefined}
          onSubmit={async (payload) => { await uploadMutation.mutateAsync(payload); }}
        />
        <MaterialEditDialog
          open={editing !== null}
          material={editing}
          saving={editMaterialMutation.isPending}
          onClose={() => setEditing(null)}
          onSubmit={(payload) => { if (editing) editMaterialMutation.mutate({ id: editing.id, ...payload }); }}
        />
      </div>

      <NoticeStack notices={notices} onDismiss={dismiss} />
    </AppShell>
  );
}
