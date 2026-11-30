/**
 * FASE 2 — Timeline 16 pertemuan.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MeetingTimeline } from '@/features/kelas/components/MeetingTimeline';
import { makeMeetings, CLASS_ID } from '../mocks/kelas';

function renderTl(meetings = makeMeetings(16), canManage = false, synthesizeMissing = false) {
  return render(<MemoryRouter><MeetingTimeline meetings={meetings} classId={CLASS_ID} canManage={canManage} synthesizeMissing={synthesizeMissing} /></MemoryRouter>);
}

describe('MeetingTimeline', () => {
  it('16 pertemuan dirender', () => {
    renderTl();
    expect(screen.getAllByRole('listitem').length).toBe(16);
  });

  it('P8 badge UTS, P16 badge UAS', () => {
    renderTl();
    expect(screen.getByText(/ujian tengah semester \(uts\)/i)).toBeInTheDocument();
    expect(screen.getByText(/ujian akhir semester \(uas\)/i)).toBeInTheDocument();
  });

  it('menampilkan jumlah materi + status presensi', () => {
    renderTl(makeMeetings(16, { material_count: 2, attendance_session: { id: 's', status: 'OPEN', tolerance_minutes: 15 } }));
    expect(screen.getAllByText(/2 materi/i).length).toBe(16);
    expect(screen.getAllByText(/sesi presensi aktif/i).length).toBe(16);
  });

  it('dosen melihat chip Terbit/Draf', () => {
    renderTl(makeMeetings(16, { is_published: false }), true);
    expect(screen.getAllByText(/draf/i).length).toBe(16);
  });

  it('mahasiswa: pertemuan tak terbit + nomor hilang ditandai Belum dibuka (placeholder)', () => {
    const partial = makeMeetings(3); // hanya P1-3 dikirim
    renderTl(partial, false, true);
    expect(screen.getAllByRole('listitem').length).toBe(16);
    expect(screen.getAllByText(/belum dibuka/i).length).toBeGreaterThan(0);
  });
});
