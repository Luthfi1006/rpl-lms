/**
 * FASE 5 + review A4/B/C — AttendanceRecapPage / MyAttendancePage (dosen vs mahasiswa, totals, filter, ambang).
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { queryClient } from '@/providers/AppProviders';
import AttendanceRecapPage from '@/features/kelas/AttendanceRecapPage';
import MyAttendancePage from '@/features/kelas/MyAttendancePage';
import { renderWithRoutes } from './kelasHelpers';
import { CLASS_ID } from '../mocks/kelas';

const API = '/api';

const recap = {
  total_sessions: 4,
  total_meetings: 16,
  recap: [
    { student_id: 's1', nim: '2024001001', full_name: 'Dimas', total_hadir: 3, percentage: 75, matrix: [
      { meeting_number: 1, status: 'HADIR' }, { meeting_number: 2, status: 'SAKIT' }, { meeting_number: 3, status: 'IZIN' }, { meeting_number: 4, status: 'ALPA' },
      ...Array.from({ length: 12 }, (_, i) => ({ meeting_number: i + 5, status: null })),
    ] },
    { student_id: 's2', nim: '2024001002', full_name: 'Budi', total_hadir: 1, percentage: 25, matrix: Array.from({ length: 16 }, (_, i) => ({ meeting_number: i + 1, status: i === 0 ? 'HADIR' : null })) },
  ],
};

function renderRecap(role: 'dosen' | 'mahasiswa' | 'admin', path: string, comp: React.ReactElement, extra?: () => void) {
  server.use(
    http.get(`${API}/classes/:classId/attendance-recap`, () => HttpResponse.json({ success: true, message: 'ok', data: recap })),
    http.get(`${API}/admin/config`, () => HttpResponse.json({ success: true, message: 'ok', data: { file: { allowed_extensions: ['.pdf'], max_size_mb: 10 }, attendance: { threshold_percentage: 70 } } })),
  );
  extra?.();
  return renderWithRoutes([{ path: '/classes/:classId/*', element: comp }], path, role);
}

beforeEach(() => { queryClient.clear(); });

describe('AttendanceRecapPage (A4/B/C)', () => {
  it('dosen: matriks + total HADIR/SAKIT/IZIN/ALPA + % + KPI + filter', async () => {
    const user = userEvent.setup();
    renderRecap('dosen', `/classes/${CLASS_ID}/attendance`, <AttendanceRecapPage />);

    expect(await screen.findByRole('heading', { name: /rekapitulasi kehadiran kelas/i })).toBeInTheDocument();
    expect(await screen.findByText('Dimas')).toBeInTheDocument();
    // total SAKIT/IZIN/ALPA tidak lagi hilang
    expect(screen.getByRole('columnheader', { name: /sakit/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /izin/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /alpa/i })).toBeInTheDocument();
    expect(screen.getAllByText('75%').length).toBeGreaterThan(0);
    expect(screen.getAllByText('25%').length).toBeGreaterThan(0);
    // ambang dari attendance.threshold_percentage
    expect(screen.getAllByText(/70%/).length).toBeGreaterThan(0);
    // filter pencarian
    await user.type(screen.getByLabelText(/cari mahasiswa/i), 'Budi');
    await waitFor(() => expect(screen.queryByText('Dimas')).not.toBeInTheDocument());
    expect(screen.getByText('Budi')).toBeInTheDocument();
  });

  it('mahasiswa varian mengarahkan ke rekap pribadi (tidak melempar)', async () => {
    renderRecap('mahasiswa', `/classes/${CLASS_ID}/attendance`, <AttendanceRecapPage />);
    expect(await screen.findByRole('heading', { name: /rekapitulasi kehadiran saya/i })).toBeInTheDocument();
  });
});

describe('MyAttendancePage (C)', () => {
  it('menampilkan progress ring + breakdown + riwayat; mahasiswa hanya data sendiri', async () => {
    renderRecap('mahasiswa', `/classes/${CLASS_ID}/my-attendance`, <MyAttendancePage />, () => {
      server.use(http.get(`${API}/classes/:classId/attendance-recap`, () => HttpResponse.json({ success: true, message: 'ok', data: { total_sessions: 4, total_meetings: 16, recap: [recap.recap[0]] } })));
    });
    expect(await screen.findByRole('heading', { name: /rekap kehadiran saya/i })).toBeInTheDocument();
    expect(await screen.findByText(/75%/)).toBeInTheDocument();
    expect(await screen.findByText('Riwayat Pertemuan')).toBeInTheDocument();
  });
});
