/**
 * routes/index.tsx
 *
 * Pohon rute React Router 6 path-based (Bab 3.1 IMPLEMENTATION_PLAN_MVP1_FRONTEND).
 *
 * - Rute resmi MVP 1: /login, /forgot-password, /reset-password, /dashboard,
 *   /profile, /admin/*, /401, /403, /404, /500.
 * - `/` adalah landing page publik (Fase 0): anonim melihat LandingPage,
 *   sesi aktif langsung dialihkan ke /dashboard (PublicRootRoute).
 * - Bookmark lama `?page=...` diarahkan (replace) ke path baru agar tetap hidup.
 * - Rute MVP 2–5 dipasang sementara pada slug legacy di bawah RequireAuth.
 * - Layout admin memakai AppShell terpusat (`AdminShell`) sehingga halaman
 *   fitur tidak lagi dibungkus wrapper `pages/` (dihapus pada Fase 6).
 */

import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import type { ComponentType } from 'react';
import { RequireAuth } from './RequireAuth';
import { RequireRole } from './RequireRole';
import { ForbiddenPage, NotFoundPage, ServerErrorPage, UnauthorizedPage } from './ErrorPages';
import {
  LEGACY_PAGES,
  LEGACY_PATH_MAP,
  LegacyPageAdapter,
  isKnownLegacySlug,
  useLegacyNavigate,
} from './legacy';
import AppShell from '../components/AppShell';

import LoginPage from '../features/auth/LoginPage';
import ResetPasswordPage from '../features/auth/ResetPasswordPage';
import ForgotPasswordPage from '../pages/ForgotPassword';
import ProfilePage from '../features/profile/ProfilePage';
import ManajemenPenggunaPage from '../features/admin/ManajemenPengguna';
import MasterMataKuliahPage from '../features/admin/MasterMataKuliah';
import PembukaanKelasPage from '../features/admin/PembukaanKelas';
import DirectEnrollmentPage from '../features/admin/DirectEnrollment';
import JejakAuditPage from '../features/admin/JejakAudit';
import KonfigurasiSistemPage from '../features/admin/KonfigurasiSistem';
import MonitoringPage from '../features/admin/monitoring/MonitoringPage';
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
import QuizAttemptPage from '../features/kuis/QuizAttemptPage';
import QuizRosterPage from '../features/kuis/QuizRosterPage';
import ExamListPage from '../features/ujian/ExamListPage';
import ExamDetailPage from '../features/ujian/ExamDetailPage';
import ExamAttemptPage from '../features/ujian/ExamAttemptPage';
import ExamMonitorPage from '../features/ujian/ExamMonitorPage';
import ExamEligibilityPage from '../features/ujian/ExamEligibilityPage';
import ExamEditorPage from '../features/ujian/ExamEditorPage';
import GradeRecapPage from '../features/nilai/GradeRecapPage';
import RecapLandingPage from '../features/nilai/RecapLandingPage';
import AssignmentFormPage from '../features/tugas/AssignmentFormPage';
import LandingPage from '../features/landing/LandingPage';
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

  // Slug yang sudah punya path resmi dipetakan langsung (mis. `kelas-saya`
  // → /classes) agar bookmark lama tidak mendarat di 404.
  const mapped = LEGACY_PATH_MAP[page];
  const base = mapped ?? (page.startsWith('dasbor-') ? '/dashboard' : `/${page}`);
  const course = params.get('course');
  const target = course ? `${base}?course=${encodeURIComponent(course)}` : base;
  return <Navigate to={target} replace />;
}

/** Fallback path tak dikenal: slug legacy yang sudah dipensiunkan (mis.
 * `/rekap-nilai-dan-presensi`, `/status-presensi`, `/kelas-saya`) dialihkan
 * ke path resminya lewat `LEGACY_PATH_MAP`; sisanya 404. */
function LegacyPathRedirect() {
  const { pathname } = useLocation();
  const key = pathname.replace(/^\/+/, '').replace(/\/+$/, '');
  const target = LEGACY_PATH_MAP[key];
  if (target) {
    return <Navigate to={target} replace />;
  }
  return <NotFoundPage />;
}

// ---------------------------------------------------------------------------
// Dasbor per peran — FASE 3: Dasbor Kontekstual 3 Peran.
// Semua komponen memakai GET /api/dashboard (tidak ada fixture/mock produksi).
// Peran bersumber dari sesi (authStore), bukan query string (RBAC).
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

/**
 * Rute akar `/` — landing page publik (Fase 0).
 *
 * - `anonymous`: merender LandingPage (pintu masuk sebelum form login).
 * - `authenticated`: pengguna yang berhasil login langsung masuk ke dasbor
 *   LMS — landing tidak ditampilkan lagi.
 * - `booting`: splash singkat agar sesi yang sedang dipulihkan (refresh
 *   token) tidak salah dialihkan sebelum status sesi pasti.
 */
function PublicRootRoute() {
  const status = useAuthStore((s) => s.status);

  if (status === 'booting') {
    return (
      <div role="status" className="min-h-screen flex items-center justify-center bg-background">
        <p className="font-label-md text-label-md text-on-surface-variant">Memeriksa sesi…</p>
      </div>
    );
  }

  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />;
  }

  return <LandingPage />;
}

// ---------------------------------------------------------------------------
// Layout admin — AppShell terpusat (Fase 6 menggantikan wrapper `pages/`)
// ---------------------------------------------------------------------------

/** Path admin → key navigasi legacy untuk penanda menu aktif di Sidebar. */
const ADMIN_NAV_KEYS: Record<string, string> = {
  '/admin/users': 'manajemen-pengguna',
  '/admin/courses': 'master-mata-kuliah',
  '/admin/classes': 'pembukaan-kelas',
  '/admin/enrollments': 'direct-enrollment',
  '/admin/audit-logs': 'jejak-audit',
  '/admin/config': 'konfigurasi-sistem',
  '/admin/monitoring': 'monitoring',
};

function AdminShell() {
  const location = useLocation();
  const navigate = useLegacyNavigate();
  const activeNavPath = ADMIN_NAV_KEYS[location.pathname] ?? 'manajemen-pengguna';

  return (
    <AppShell activeNavPath={activeNavPath} onNavChange={navigate}>
      <Outlet />
    </AppShell>
  );
}

/**
 * Adapter rute admin: meneruskan `onNavigate` (format legacy) ke halaman fitur
 * agar breadcrumb "Beranda" tetap berfungsi tanpa wrapper `pages/`.
 */
function AdminRoute({
  component: Page,
}: {
  component: ComponentType<{ onNavigate?: (path: string) => void }>;
}) {
  const navigate = useLegacyNavigate();
  return <Page onNavigate={navigate} />;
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
        <Route path="/401" element={<UnauthorizedPage />} />
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="/500" element={<ServerErrorPage />} />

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

          {/* Rute admin — guard peran + layout AppShell terpusat */}
          <Route path="/admin" element={<RequireRole roles={['admin']} />}>
            <Route element={<AdminShell />}>
              <Route index element={<Navigate to="/admin/users" replace />} />
              <Route path="users" element={<AdminRoute component={ManajemenPenggunaPage} />} />
              <Route path="courses" element={<AdminRoute component={MasterMataKuliahPage} />} />
              <Route path="classes" element={<AdminRoute component={PembukaanKelasPage} />} />
              <Route path="enrollments" element={<AdminRoute component={DirectEnrollmentPage} />} />
              <Route path="audit-logs" element={<AdminRoute component={JejakAuditPage} />} />
              <Route path="config" element={<AdminRoute component={KonfigurasiSistemPage} />} />
              <Route path="monitoring" element={<AdminRoute component={MonitoringPage} />} />
            </Route>
          </Route>

          {/* Rute MVP 2 — Ruang Kelas 16 Pertemuan, Materi & Presensi Digital.
              Semua rute privat; pembatasan data per peran ditegakkan backend.
              Rekap kehadiran dibatasi dosen/admin (guard peran); mahasiswa
              memakai halaman presensi pribadi. */}
          <Route path="/classes" element={<ClassListPage />} />
          {/* Landing "Rekap Nilai & Presensi" (pemilih kelas, role-aware). */}
          <Route path="/recap" element={<RecapLandingPage />} />
          <Route path="/classes/:classId" element={<ClassDetailPage />} />
          <Route path="/classes/:classId/meetings/:meetingId" element={<MeetingDetailPage />} />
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
              kuis (Fase 5) aktif; roster & penilaian esai (Fase 6) memakai
              QuizRosterPage dengan guard dosen/Admin.
              Rute detail wajib cocok dengan `link` notifikasi backend:
              /classes/:classId/quizzes/:quizId. */}
          <Route path="/classes/:classId/quizzes" element={<QuizListPage />} />
          <Route path="/classes/:classId/quizzes/:quizId" element={<QuizDetailPage />} />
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
              element={<QuizRosterPage />}
            />
          </Route>
          <Route path="/quiz-attempts/:attemptId" element={<QuizAttemptPage />} />

          {/* Rute MVP 5 — Ujian UTS/UAS & Gatekeeping (Fase 3).
              Daftar/detail/kelayakan untuk semua peran (pembatasan data
              ditegakkan backend, mahasiswa hanya melihat dirinya). Setup
              ujian, monitoring & penilaian dibatasi dosen pengampu/Admin.
              Pengerjaan memakai ulang komponen attempt kuis MVP 4. */}
          <Route path="/classes/:classId/exams" element={<ExamListPage />} />
          <Route path="/classes/:classId/eligibility" element={<ExamEligibilityPage />} />
          <Route path="/classes/:classId/exams/:examId" element={<ExamDetailPage />} />
          <Route path="/exam-attempts/:attemptId" element={<ExamAttemptPage />} />
          <Route element={<RequireRole roles={['dosen', 'admin']} />}>
            <Route
              path="/classes/:classId/exams/:examId/edit"
              element={<ExamEditorPage mode="edit" />}
            />
            <Route
              path="/classes/:classId/meetings/:meetingId/exams/new"
              element={<ExamEditorPage mode="create" />}
            />
            <Route
              path="/classes/:classId/exams/:examId/monitor"
              element={<ExamMonitorPage />}
            />
          </Route>

          {/* Rute MVP 5 — Rekap Nilai & Kehadiran (Fase 4).
              Semua peran; mahasiswa hanya menerima barisnya sendiri
              (BR-003, ditegakkan backend). Ekspor dibatasi dosen/Admin. */}
          <Route path="/classes/:classId/grade-recap" element={<GradeRecapPage />} />

          {/* Rute legacy MVP 2–5 (sementara, dihapus saat migrasi) */}
          {LEGACY_PAGES.map(({ key, component }) => (
            <Route key={key} path={`/${key}`} element={<LegacyPageAdapter routeKey={key} component={component} />} />
          ))}
        </Route>

        {/* Root & fallback */}
        <Route path="/" element={<PublicRootRoute />} />
        <Route path="*" element={<LegacyPathRedirect />} />
      </Route>
    </Routes>
  );
}
