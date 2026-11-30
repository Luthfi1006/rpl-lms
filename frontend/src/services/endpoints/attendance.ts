/**
 * services/endpoints/attendance.ts
 *
 * Presensi Digital (MVP 2):
 * - `POST /api/meetings/:meetingId/attendance/open`   { tolerance_minutes? 1..180 }; Dosen/Admin; 409 bila sudah OPEN
 * - `POST /api/meetings/:meetingId/attendance/close`  {}; Dosen/Admin; ALPA otomatis; 409 bila tidak OPEN
 * - `POST /api/attendance/:sessionId/check-in`        tanpa body; Mahasiswa; 400 bila tidak OPEN; 409 bila sudah check-in
 * - `GET  /api/attendance/:sessionId/records`         daftar mahasiswa + status; Dosen/Admin
 * - `PUT  /api/attendance/records/:id`                { status, notes? ≤1000 }; Dosen/Admin
 * - `GET  /api/classes/:classId/attendance-recap`     matriks 16 + persentase; semua peran (mahasiswa hanya baris sendiri)
 */

import { requestData } from '../http';
import type { AttendanceRecap, AttendanceRecordsResult, AttendanceSession, PresenceStatus } from '../../types/kelas';

export async function openAttendanceSession(meetingId: string, toleranceMinutes?: number): Promise<AttendanceSession> {
  const body = toleranceMinutes !== undefined ? { tolerance_minutes: toleranceMinutes } : {};
  const { data } = await requestData<AttendanceSession>({
    method: 'POST',
    url: `/meetings/${meetingId}/attendance/open`,
    data: body,
  });
  return data;
}

export async function closeAttendanceSession(meetingId: string): Promise<AttendanceSession> {
  const { data } = await requestData<AttendanceSession>({
    method: 'POST',
    url: `/meetings/${meetingId}/attendance/close`,
    data: {},
  });
  return data;
}

export async function checkIn(sessionId: string): Promise<unknown> {
  const { data } = await requestData<unknown>({ method: 'POST', url: `/attendance/${sessionId}/check-in` });
  return data;
}

export async function getAttendanceRecords(sessionId: string): Promise<AttendanceRecordsResult> {
  const { data } = await requestData<AttendanceRecordsResult>({ method: 'GET', url: `/attendance/${sessionId}/records` });
  return data;
}

export interface UpdateAttendanceRecordPayload {
  status: PresenceStatus;
  notes?: string | null;
}

export async function updateAttendanceRecord(recordId: string, payload: UpdateAttendanceRecordPayload): Promise<unknown> {
  const { data } = await requestData<unknown>({ method: 'PUT', url: `/attendance/records/${recordId}`, data: payload });
  return data;
}

export async function getAttendanceRecap(classId: string): Promise<AttendanceRecap> {
  const { data } = await requestData<AttendanceRecap>({ method: 'GET', url: `/classes/${classId}/attendance-recap` });
  return data;
}
