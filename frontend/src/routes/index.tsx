/**
 * routes/index.tsx
 *
 * Pohon rute React Router 6 path-based (Bab 3.1 IMPLEMENTATION_PLAN_MVP1_FRONTEND).
 *
 * - Rute resmi MVP 1: /login, /forgot-password, /reset-password, /dashboard,
 *   /profile, /admin/*, /403, /404.
 * - Bookmark lama `?page=...` diarahkan (replace) ke path baru agar tetap hidup.
 * - Rute MVP 2–5 dipasang sementara pada slug legacy di bawah RequireAuth.
 */

import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { RequireAuth } from './RequireAuth';
import { RequireRole } from './RequireRole';
import {
  LEGACY_PAGES,
  LegacyPageAdapter,
  isKnownLegacySlug,
  useLegacyNavigate,
} from './legacy';

import LoginPage from '../features/auth/LoginPage';
import ResetPasswordPage from '../features/auth/ResetPasswordPage';
import ForgotPasswordPage from '../pages/ForgotPassword';
import ProfilePage from '../features/profile/ProfilePage';
import ManajemenPenggunaPage from '../pages/ManajemenPengguna';
import MasterMataKuliahPage from '../pages/MasterMataKuliah';
import PembukaanKelasPage from '../pages/PembukaanKelas';
import DirectEnrollmentPage from '../pages/DirectEnrollment';
import JejakAuditPage from '../pages/JejakAudit';
import KonfigurasiSistemPage from '../pages/KonfigurasiSistem';
import MahasiswaDashboard from '../features/dashboard/MahasiswaDashboard';
import DosenDashboard from '../features/dashboard/DosenDashboard';
import AdminDashboard from '../features/dashboard/AdminDashboard';
import ClassListPage from '../features/kelas/ClassListPage';
import ClassDetailPage from '../features/kelas/ClassDetailPage';
import MeetingDetailPage from '../features/kelas/MeetingDetailPage';
import AttendanceRecapPage from '../features/kelas/AttendanceRecapPage';
import MyAttendancePage from '../features/kelas/MyAttendancePage';
import AssignmentListPage from '../features/tugas/AssignmentListPage';
import AssignmentDetailPage from '../features/tugas/AssignmentDetailPage';
import SubmissionRosterPage from '../features/tugas/SubmissionRosterPage';
import TimelinePage from '../features/timeline/TimelinePage';
import NotificationsPage from '../features/notifications/NotificationsPage';
import QuizListPage from '../features/kuis/QuizListPage';
import QuizDetailPage from '../features/kuis/QuizDetailPage';
import QuizEditorPage from '../features/kuis/QuizEditorPage';
import QuizRoutePending from '../features/kuis/QuizRoutePending';
import AssignmentFormPage from '../features/tugas/AssignmentFormPage';
import { useAuthStore } from '../stores/authStore';

// ---------------------------------------------------------------------------
// Redirect bookmark lama `?page=...&role=...` → path baru
// ---------------------------------------------------------------------------

function LegacyQueryParamRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const page = params.get('page');

  // Hanya nilai slug legacy yang dikenal diarahkan; nilai lain (mis. `?page=2`
  // pada pagination /classes MVP 2) dibiarkan agar tidak salah redirect.
  if (!page || !isKnownLegacySlug(page)) {
    return <Outlet />;
  }

  const course = params.get('course');
  const base =
    page === 'dasbor-mahasiswa' || page === 'dasbor-dosen' || page === 'dasbor-admin'
      ? '/dashboard'
      : `/${page}`;
  const target = course ? `${base}?course=${encodeURIComponent(course)}` : base;
  return <Navigate to={target} replace />;
}

// ---------------------------------------------------------------------------
// Halaman error
// ---------------------------------------------------------------------------

export function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-gutter">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-error-container flex items-center justify-center">
          <span className="material-symbols-outlined text-3xl text-on-error-container">lock</span>
        </div>
        <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold">403 — Akses Ditolak</h1>
        <p className="font-body-md text-body-md text-on-surface-variant mt-2">
          Anda tidak memiliki izin untuk membuka halaman ini.
        </p>
        <BackToDashboardLink />
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-gutter">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-surface-container-high flex items-center justify-center">
          <span className="material-symbols-outlined text-3xl text-on-surface-variant">explore_off</span>
        </div>
        <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold">404 — Halaman Tidak Ditemukan</h1>
        <p className="font-body-md text-body-md text-on-surface-variant mt-2">
          Alamat yang Anda tuju tidak tersedia atau telah dipindahkan.
        </p>
        <BackToDashboardLink />
      </div>
    </div>
  );
}

function BackToDashboardLink() {
  const navigate = useLegacyNavigate();
  const status = useAuthStore((s) => s.status);
  return (
    <button
      type="button"
      onClick={() => navigate(status === 'authenticated' ? '/dashboard' : '/login')}
      className="mt-space-lg inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary px-4 py-2 font-label-md text-label-md hover:bg-primary-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="material-symbols-outlined text-[18px]">arrow_back</span>
      Kembali
    </button>
  );
}

// ---------------------------------------------------------------------------
// Dasbor per peran — FASE 3: Dasbor Kontekstual 3 Peran.
// Semua komponen memakai GET /api/dashboard (tidak ada fixture/mock produksi).
// Peran bersumber dari sesi (authStore), bukan query string (RBAC).
// Komponen legacy tidak dihapus; hanya tidak lagi dirender pada /dashboard.
// ---------------------------------------------------------------------------

function DashboardRouter() {
  const role = useAuthStore((s) => s.getCurrentRole());

  if (role === 'admin') {
    return <AdminDashboard />;
  }
  if (role === 'dosen') {
    return <DosenDashboard />;
  }
  return <MahasiswaDashboard />;
}

// ---------------------------------------------------------------------------
// Adapter halaman auth
// ---------------------------------------------------------------------------

function ForgotPasswordPageAdapter() {
  const navigate = useLegacyNavigate();
  return <ForgotPasswordPage onNavigate={navigate} onBack={() => navigate('/login')} />;
}

// ---------------------------------------------------------------------------
// Pohon rute
// ---------------------------------------------------------------------------

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<LegacyQueryParamRedirect />}>
        {/* Rute publik */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPageAdapter />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Halaman error */}
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="/404" element={<NotFoundPage />} />

        {/* Rute privat */}
        <Route element={<RequireAuth />}>
          <Route path="/dashboard" element={<DashboardRouter />} />
          <Route path="/profile" element={<ProfilePage />} />

          {/* Rute MVP 4 — Central Timeline (Bab 3.1 IMPLEMENTATION_PLAN_MVP4_FRONTEND).
              Seluruh item dari GET /timeline; slug legacy /central-timeline
              diarahkan ke sini. Deep-link item cocok dengan `link` backend. */}
          <Route path="/timeline" element={<TimelinePage />} />
          <Route path="/central-timeline" element={<Navigate to="/timeline" replace />} />

          {/* Rute MVP 4 — Notifikasi Internal (Bab 3.6): filter is_read/type,
              pagination, read-all; klik item → tandai dibaca → deep-link. */}
          <Route path="/notifications" element={<NotificationsPage />} />

          {/* Rute MVP 2 — Ruang Kelas 16 Pertemuan, Materi & Presensi Digital */}
          <Route path="/classes" element={<ClassListPage />} />
          <Route path="/classes/:classId" element={<ClassDetailPage />} />
          <Route path="/classes/:classId/meetings/:meetingId" element={<MeetingDetailPage />} />
          {/* Rekap kehadiran kelas — dosen/admin (guard peran); mahasiswa pakai /my-attendance */}
          <Route element={<RequireRole roles={['dosen', 'admin']} />}>
            <Route path="/classes/:classId/attendance" element={<AttendanceRecapPage />} />
            <Route path="/classes/:classId/attendance-recap" element={<AttendanceRecapPage />} />
          </Route>
          <Route path="/classes/:classId/my-attendance" element={<MyAttendancePage />} />

          {/* Rute admin — guard peran */}
          <Route path="/admin" element={<RequireRole roles={['admin']} />}>
            <Route index element={<Navigate to="/admin/users" replace />} />
            <Route
              path="users"
              element={<LegacyPageAdapter routeKey="manajemen-pengguna" component={ManajemenPenggunaPage} />}
            />
            <Route
              path="courses"
              element={<LegacyPageAdapter routeKey="master-mata-kuliah" component={MasterMataKuliahPage} />}
            />
            <Route
              path="classes"
              element={<LegacyPageAdapter routeKey="pembukaan-kelas" component={PembukaanKelasPage} />}
            />
            <Route
              path="enrollments"
              element={<LegacyPageAdapter routeKey="direct-enrollment" component={DirectEnrollmentPage} />}
            />
            <Route
              path="audit-logs"
              element={<LegacyPageAdapter routeKey="jejak-audit" component={JejakAuditPage} />}
            />
            <Route
              path="config"
              element={<LegacyPageAdapter routeKey="konfigurasi-sistem" component={KonfigurasiSistemPage} />}
            />
          </Route>

          {/* Rute MVP 2 — Kelas. Semua rute privat; pembatasan data per peran
              ditegakkan backend (Bab 3.1). Rekap kehadiran dibatasi dosen/admin
              (guard peran); mahasiswa memakai halaman presensi pribadi. */}
          <Route path="/classes" element={<ClassListPage />} />
          <Route path="/classes/:classId" element={<ClassDetailPage />} />
          <Route
            path="/classes/:classId/meetings/:meetingId"
            element={<MeetingDetailPage />}
          />
          <Route element={<RequireRole roles={['dosen', 'admin']} />}>
            <Route path="/classes/:classId/attendance" element={<AttendanceRecapPage />} />
            <Route path="/classes/:classId/attendance-recap" element={<AttendanceRecapPage />} />
          </Route>
          <Route path="/classes/:classId/my-attendance" element={<MyAttendancePage />} />

          {/* Rute MVP 3 — Tugas (Bab 3.1 IMPLEMENTATION_PLAN_MVP3_FRONTEND).
              Daftar & detail aktif sejak Fase 1; roster submission (Fase 4)
              dibatasi dosen pengampu/Admin via guard peran (403 backend
              tetap ditegakkan); rute form (Fase 2) juga dibatasi dosen/Admin.
              Rute detail wajib cocok dengan `link` notifikasi backend:
              /classes/:classId/assignments/:assignmentId. */}
          <Route path="/classes/:classId/assignments" element={<AssignmentListPage />} />
          <Route
            path="/classes/:classId/assignments/:assignmentId"
            element={<AssignmentDetailPage />}
          />
          <Route element={<RequireRole roles={['dosen', 'admin']} />}>
            <Route
              path="/classes/:classId/assignments/:assignmentId/edit"
              element={<AssignmentFormPage />}
            />
            <Route
              path="/classes/:classId/meetings/:meetingId/assignments/new"
              element={<AssignmentFormPage />}
            />
            <Route
              path="/classes/:classId/assignments/:assignmentId/submissions"
              element={<SubmissionRosterPage />}
            />
          </Route>

          {/* Rute MVP 4 — Kuis (Bab 3.1 IMPLEMENTATION_PLAN_MVP4_FRONTEND).
              Daftar & detail aktif sejak Fase 3; editor & bank soal (Fase 4)
              dan pembuatan kuis dari pertemuan aktif sejak Fase 4 dengan
              guard dosen/Admin (403 backend tetap ditegakkan). Pengerjaan
              (Fase 5) dan roster penilaian (Fase 6) sementara halaman
              pending agar deep-link notifikasi/timeline tidak mati. Rute
              detail wajib cocok dengan `link` notifikasi backend:
              /classes/:classId/quizzes/:quizId. */}
          <Route path="/classes/:classId/quizzes" element={<QuizListPage />} />
          <Route
            path="/classes/:classId/quizzes/:quizId"
            element={<QuizDetailPage />}
          />
          <Route element={<RequireRole roles={['dosen', 'admin']} />}>
            <Route
              path="/classes/:classId/quizzes/:quizId/edit"
              element={<QuizEditorPage mode="edit" />}
            />
            <Route
              path="/classes/:classId/meetings/:meetingId/quizzes/new"
              element={<QuizEditorPage mode="create" />}
            />
            <Route
              path="/classes/:classId/quizzes/:quizId/attempts"
              element={<QuizRoutePending section="roster" />}
            />
          </Route>
          <Route
            path="/quiz-attempts/:attemptId"
            element={<QuizRoutePending section="attempt" />}
          />

          {/* Rute legacy MVP 2–5 (sementara, dihapus saat migrasi) */}
          {LEGACY_PAGES.map(({ key, component }) => (
            <Route key={key} path={`/${key}`} element={<LegacyPageAdapter routeKey={key} component={component} />} />
          ))}
        </Route>

        {/* Root & fallback */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

