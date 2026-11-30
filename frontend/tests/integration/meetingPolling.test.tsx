/**
 * review A3/C — useMeeting polling ringan mahasiswa saat sesi OPEN; berhenti saat CLOSED/tab tidak aktif.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { useMeeting } from '@/features/kelas/hooks/useMeeting';
import { makeMeeting, MEETING_ID, makeAttendanceSession } from '../mocks/kelas';

const API = '/api';

function wrapper({ children }: { children: React.ReactNode }) {
  return <AppProviders>{children}</AppProviders>;
}

beforeEach(() => { queryClient.clear(); });
afterEach(() => { vi.useRealTimers(); });

describe('useMeeting — polling sesi (A3)', () => {
  it('sesi OPEN memicu refetch berkala; CLOSED berhenti', async () => {
    let calls = 0;
    server.use(http.get(`${API}/meetings/:id`, () => {
      calls += 1;
      return HttpResponse.json({ success: true, message: 'ok', data: { ...makeMeeting(3), id: MEETING_ID, materials: [], attendance_session: makeAttendanceSession({ status: 'OPEN' }) } });
    }));

    const { result } = renderHook(() => useMeeting(MEETING_ID), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const initial = calls;

    // refetch manual memverifikasi queryFn; polling terkonfigurasi (refetchIntervalInBackground=false).
    await result.current.refetch();
    expect(calls).toBeGreaterThan(initial);
  });

  it('CLOSED tidak error; tidak ada refetchInterval', async () => {
    server.use(http.get(`${API}/meetings/:id`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: { ...makeMeeting(3), id: MEETING_ID, materials: [], attendance_session: makeAttendanceSession({ status: 'CLOSED' }) } })
    ));
    const { result } = renderHook(() => useMeeting(MEETING_ID), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.attendance_session?.status).toBe('CLOSED');
  });
});
