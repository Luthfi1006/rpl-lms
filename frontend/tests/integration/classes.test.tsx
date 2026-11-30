/**
 * FASE 1 — Daftar Kelas (Vitest + RTL + MSW). GET /api/classes (mhs/dosen) / GET /api/admin/classes (admin).
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { queryClient } from '@/providers/AppProviders';
import ClassListPage from '@/features/kelas/ClassListPage';
import { renderWithRoutes } from './kelasHelpers';
import { envelope, makeClass, CLASS_ID } from '../mocks/kelas';

const API = '/api';

function renderClasses(role: 'mahasiswa' | 'dosen' | 'admin') {
  return renderWithRoutes([{ path: '/classes', element: <ClassListPage /> }], '/classes', role);
}

beforeEach(() => { queryClient.clear(); });

describe('ClassListPage — render per peran', () => {
  it('mahasiswa: GET /api/classes, label Kelas Perkuliahan Saya, kartu dari API', async () => {
    let seenUrl = '';
    server.use(http.get(`${API}/classes`, ({ request }) => { seenUrl = request.url; return HttpResponse.json(envelope({ items: [makeClass()], meta: { page: 1, limit: 9, total: 1, totalPages: 1 } })); }));
    renderClasses('mahasiswa');

    expect(await screen.findByRole('heading', { name: /kelas perkuliahan saya/i })).toBeInTheDocument();
    expect(await screen.findByText('Rekayasa Perangkat Lunak')).toBeInTheDocument();
    expect(screen.getByText(/Dr\. Budi Santoso, M\.Kom\./)).toBeInTheDocument();
    expect(screen.getByText(/TIF103/)).toBeInTheDocument();
    expect(seenUrl).toContain(`${API}/classes`);
    expect(screen.getByRole('button', { name: /buka ruang kelas/i })).toBeInTheDocument();
  });

  it('dosen: label Kelas Diampu + tombol Kelola Ruang Kelas', async () => {
    server.use(http.get(`${API}/classes`, () => HttpResponse.json(envelope({ items: [makeClass()], meta: { page: 1, limit: 9, total: 1, totalPages: 1 } }))));
    renderClasses('dosen');

    expect(await screen.findByRole('heading', { name: /kelas diampu/i })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /kelola ruang kelas/i })).toBeInTheDocument();
  });

  it('admin: GET /api/admin/classes (bukan /api/classes), label Semua Kelas', async () => {
    let adminCalled = false; let userClassesCalled = false;
    server.use(http.get(`${API}/admin/classes`, () => { adminCalled = true; return HttpResponse.json(envelope({ items: [makeClass({ _count: { enrollments: 12 }, enrolled_count: undefined })], meta: { page: 1, limit: 9, total: 1, totalPages: 1 } })); }));
    server.use(http.get(`${API}/classes`, () => { userClassesCalled = true; return HttpResponse.json(envelope({ items: [], meta: { page: 1, limit: 9, total: 0, totalPages: 0 } })); }));
    renderClasses('admin');

    expect(await screen.findByRole('heading', { name: /semua kelas/i })).toBeInTheDocument();
    expect(await screen.findByText('Rekayasa Perangkat Lunak')).toBeInTheDocument();
    expect(adminCalled).toBe(true);
    expect(userClassesCalled).toBe(false);
  });
});

describe('ClassListPage — filter, pagination, states', () => {
  it('filter pencarian mengirim ?search=', async () => {
    const user = userEvent.setup();
    const seen: string[] = [];
    server.use(http.get(`${API}/classes`, ({ request }) => { seen.push(request.url); return HttpResponse.json(envelope({ items: [], meta: { page: 1, limit: 9, total: 0, totalPages: 0 } })); }));
    renderClasses('mahasiswa');

    await screen.findByRole('heading', { name: /kelas perkuliahan saya/i });
    await user.type(screen.getByLabelText(/cari kelas/i), 'RPL');

    await waitFor(() => expect(seen.some((u) => u.includes('search=RPL'))).toBe(true));
  });

  it('pagination memanggil halaman berikutnya', async () => {
    const user = userEvent.setup();
    const pages: string[] = [];
    server.use(http.get(`${API}/classes`, ({ request }) => { pages.push(new URL(request.url).searchParams.get('page') ?? '1'); return HttpResponse.json(envelope({ items: [makeClass()], meta: { page: 1, limit: 9, total: 18, totalPages: 2 } })); }));
    renderClasses('mahasiswa');

    await screen.findByText('Rekayasa Perangkat Lunak');
    await user.click(await screen.findByRole('button', { name: /halaman berikutnya/i }));
    await waitFor(() => expect(pages).toContain('2'));
  });

  it('EMPTY STATE: belum ada kelas', async () => {
    server.use(http.get(`${API}/classes`, () => HttpResponse.json(envelope({ items: [], meta: { page: 1, limit: 9, total: 0, totalPages: 0 } }))));
    renderClasses('mahasiswa');
    expect(await screen.findByText(/belum ada kelas terdaftar/i)).toBeInTheDocument();
  });

  it('ERROR + retry', async () => {
    const user = userEvent.setup();
    server.use(http.get(`${API}/classes`, () => HttpResponse.json({ success: false, message: 'boom' }, { status: 500 })));
    renderClasses('mahasiswa');

    expect(await screen.findByText(/gagal memuat daftar kelas/i, {}, { timeout: 5000 })).toBeInTheDocument();
    server.use(http.get(`${API}/classes`, () => HttpResponse.json(envelope({ items: [makeClass({ id: CLASS_ID })], meta: { page: 1, limit: 9, total: 1, totalPages: 1 } }))));
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));
    expect(await screen.findByText('Rekayasa Perangkat Lunak')).toBeInTheDocument();
  });
});
