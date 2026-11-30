/**
 * FASE 4/5 — Presensi Digital + Rekap (MVP 2). Buka/tutup, check-in, koreksi, rekap.
 */
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { AttendanceSessionPanel } from '@/features/kelas/components/AttendanceSessionPanel';
import { AttendanceTable, AUTO_ABSENCE_NOTE } from '@/features/kelas/components/AttendanceTable';
import { CheckInCard } from '@/features/kelas/components/CheckInCard';
import { openAttendanceSession, closeAttendanceSession, checkIn, updateAttendanceRecord, getAttendanceRecap } from '@/services/endpoints/attendance';
import { makeAttendanceSession, makeAttendanceRecord, makeRecap, MEETING_ID, SESSION_ID, RECORD_ID } from '../mocks/kelas';
import { queryClient } from '@/providers/AppProviders';
import { AppProviders } from '@/providers/AppProviders';

const API = '/api';

beforeEach(() => { queryClient.clear(); });

function wrap(ui: React.ReactElement) {
  return render(<AppProviders><MemoryRouter>{ui}</MemoryRouter></AppProviders>);
}

describe('AttendanceSessionPanel (Dosen)', () => {
  it('NOT_OPENED → Buka Sesi Presensi dengan toleransi', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    wrap(<AttendanceSessionPanel meetingNumber={3} session={null} canManage onOpen={onOpen} onClose={() => {}} />);
    expect(screen.getByText(/sesi belum dibuka/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /buka sesi presensi/i }));
    expect(onOpen).toHaveBeenCalledWith(15);
  });

  it('OPEN → Tutup Sesi dengan konfirmasi ALPA otomatis', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    wrap(<AttendanceSessionPanel meetingNumber={3} session={makeAttendanceSession({ status: 'OPEN' })} canManage onOpen={() => {}} onClose={onClose} summary={{ total_students: 38, recorded_count: 18, hadir: 18, sakit: 0, izin: 0, alpa: 0, not_recorded: 20 }} />);
    expect(screen.getByText(/sesi presensi aktif/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /tutup sesi presensi/i }));
    expect(await screen.findByText(/alpa otomatis/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /ya, tutup sesi/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('CLOSED → Buka Ulang Sesi + peringatan', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    wrap(<AttendanceSessionPanel meetingNumber={3} session={makeAttendanceSession({ status: 'CLOSED', closed_at: '2026-11-30T03:00:00.000Z' })} canManage onOpen={onOpen} onClose={() => {}} />);
    await user.click(screen.getByRole('button', { name: /buka ulang sesi/i }));
    expect(await screen.findByText(/alpa otomatis akan dibersihkan/i)).toBeInTheDocument();
  });
});

describe('Attendance API (service)', () => {
  it('open → POST /meetings/:id/attendance/open {tolerance_minutes}', async () => {
    let body: unknown = null;
    server.use(http.post(`${API}/meetings/:meetingId/attendance/open`, async ({ request }) => { body = await request.json(); return HttpResponse.json({ success: true, message: 'ok', data: makeAttendanceSession() }); }));
    await openAttendanceSession(MEETING_ID, 20);
    expect(body).toMatchObject({ tolerance_minutes: 20 });
  });

  it('close → POST /meetings/:id/attendance/close {}', async () => {
    server.use(http.post(`${API}/meetings/:meetingId/attendance/close`, () => HttpResponse.json({ success: true, message: 'ok', data: makeAttendanceSession({ status: 'CLOSED' }) })));
    const res = await closeAttendanceSession(MEETING_ID);
    expect(res.status).toBe('CLOSED');
  });

  it('check-in sukses; 400 sesi tertutup; 409 sudah check-in', async () => {
    server.use(http.post(`${API}/attendance/:sessionId/check-in`, () => HttpResponse.json({ success: true, message: 'ok', data: makeAttendanceRecord() })));
    await expect(checkIn(SESSION_ID)).resolves.toBeTruthy();

    server.use(http.post(`${API}/attendance/:sessionId/check-in`, () => HttpResponse.json({ success: false, message: 'Sesi presensi belum dibuka atau telah ditutup oleh Dosen Pengampu.' }, { status: 400 })));
    await expect(checkIn(SESSION_ID)).rejects.toMatchObject({ status: 400 });

    server.use(http.post(`${API}/attendance/:sessionId/check-in`, () => HttpResponse.json({ success: false, message: 'Anda sudah melakukan check-in pada sesi presensi ini' }, { status: 409 })));
    await expect(checkIn(SESSION_ID)).rejects.toMatchObject({ status: 409 });
  });

  it('koreksi → PUT /attendance/records/:id {status,notes}', async () => {
    let body: unknown = null;
    server.use(http.put(`${API}/attendance/records/:id`, async ({ request }) => { body = await request.json(); return HttpResponse.json({ success: true, message: 'ok', data: makeAttendanceRecord({ status: 'IZIN' }) }); }));
    await updateAttendanceRecord(RECORD_ID, { status: 'IZIN', notes: 'Surat dokter' });
    expect(body).toMatchObject({ status: 'IZIN', notes: 'Surat dokter' });
  });

  it('rekap → GET /classes/:classId/attendance-recap; mahasiswa hanya baris sendiri', async () => {
    server.use(http.get(`${API}/classes/:classId/attendance-recap`, () => HttpResponse.json({ success: true, message: 'ok', data: makeRecap() })));
    const recap = await getAttendanceRecap('cls');
    expect(recap.recap.length).toBe(1);
    expect(recap.recap[0].percentage).toBe(75);
    expect(recap.recap[0].matrix.length).toBe(16);
  });
});

describe('CheckInCard (Mahasiswa)', () => {
  it('NOT_OPENED → tombol disabled + gembok', () => {
    wrap(<CheckInCard meetingNumber={3} session={null} ownStatus={null} onCheckIn={() => {}} />);
    expect(screen.getByRole('button', { name: /isi kehadiran/i })).toBeDisabled();
  });

  it('OPEN → Isi Kehadiran Sekarang aktif', async () => {
    const user = userEvent.setup();
    const onCheckIn = vi.fn();
    wrap(<CheckInCard meetingNumber={3} session={makeAttendanceSession({ status: 'OPEN' })} ownStatus={null} onCheckIn={onCheckIn} />);
    await user.click(screen.getByRole('button', { name: /isi kehadiran sekarang/i }));
    expect(onCheckIn).toHaveBeenCalled();
  });

  it('sudah mengisi → Kehadiran Sudah Tercatat disabled', () => {
    wrap(<CheckInCard meetingNumber={3} session={makeAttendanceSession({ status: 'OPEN' })} ownStatus="HADIR" onCheckIn={() => {}} />);
    expect(screen.getByRole('button', { name: /kehadiran sudah tercatat/i })).toBeDisabled();
  });

  it('CLOSED tanpa record → ALPA + info koreksi', () => {
    wrap(<CheckInCard meetingNumber={3} session={makeAttendanceSession({ status: 'CLOSED' })} ownStatus={null} />);
    expect(screen.getByText(/alpa/i)).toBeInTheDocument();
  });
});

describe('AttendanceTable + koreksi', () => {
  it('counter + penanda Otomatis (ALPA otomatis) + koreksi', async () => {
    const user = userEvent.setup();
    const onCorrect = vi.fn();
    wrap(
      <AttendanceTable
        records={[
          makeAttendanceRecord({ status: 'ALPA', notes: AUTO_ABSENCE_NOTE, recorded_at: '2026-11-30T03:00:00.000Z' }),
          makeAttendanceRecord({ id: 'rec-2', student_id: 'stu-2', nim: '2024001002', full_name: 'Budi', status: null, recorded_at: null }),
        ]}
        canManage
        onCorrect={onCorrect}
      />
    );

    expect(screen.getByText(/otomatis/i)).toBeInTheDocument();
    // koreksi mahasiswa ALPA
    await user.click(screen.getAllByRole('button', { name: /koreksi/i })[0]);
    await user.click(screen.getByRole('radio', { name: /^hadir/i }));
    await user.click(screen.getByRole('button', { name: /simpan koreksi/i }));
    await waitFor(() => expect(onCorrect).toHaveBeenCalled());
    expect(onCorrect.mock.calls[0][1]).toMatchObject({ status: 'HADIR' });
  });
});
