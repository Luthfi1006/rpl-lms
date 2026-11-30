/**
 * FASE 3 — Materi Pembelajaran (MVP 2). Upload/edit/hapus/unduh + validasi klien + 413/400.
 */
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { MaterialUploadDialog } from '@/features/kelas/components/MaterialUploadDialog';
import { MaterialList } from '@/features/kelas/components/MaterialList';
import { uploadMaterial } from '@/services/endpoints/materials';
import { DEFAULT_UPLOAD_POLICY } from '@/services/endpoints/config';
import { mockMaterial, MEETING_ID } from '../mocks/kelas';
import { queryClient } from '@/providers/AppProviders';
import { AppProviders } from '@/providers/AppProviders';

const API = '/api';

beforeEach(() => { queryClient.clear(); });

describe('MaterialUploadDialog — validasi klien', () => {
  function renderDialog(onSubmit = vi.fn(async () => {})) {
    render(
      <AppProviders><MemoryRouter>
        <MaterialUploadDialog open onClose={() => {}} onSubmit={onSubmit} policy={DEFAULT_UPLOAD_POLICY} />
      </MemoryRouter></AppProviders>
    );
    return onSubmit;
  }

  it('judul wajib', async () => {
    const user = userEvent.setup();
    const onSubmit = renderDialog();
    await user.click(screen.getByRole('button', { name: /unggah materi/i }));
    expect(await screen.findByText(/judul materi wajib diisi/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('format tidak didukung ditolak', async () => {
    const user = userEvent.setup();
    renderDialog();
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [new File(['x'], 'virus.exe', { type: 'application/octet-stream' })] } });
    expect(await screen.findByText(/format berkas tidak didukung/i)).toBeInTheDocument();
  });

  it('ukuran melebihi batas ditolak', async () => {
    const user = userEvent.setup();
    renderDialog();
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const big = new File(['x'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    await user.upload(fileInput, big);
    expect(await screen.findByText(/ukuran berkas melebihi batas/i)).toBeInTheDocument();
  });

  it('upload valid memanggil onSubmit', async () => {
    const user = userEvent.setup();
    const onSubmit = renderDialog();
    await user.type(screen.getByLabelText(/judul materi/i), 'Modul 3');
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(fileInput, new File(['%PDF-1.4'], 'modul.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByRole('button', { name: /unggah materi/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });
});

describe('uploadMaterial — multipart + server errors', () => {
  it('membangun multipart & menangani sukses', async () => {
    let contentType = '';
    server.use(http.post(`${API}/meetings/:meetingId/materials`, async ({ request }) => {
      contentType = request.headers.get('content-type') ?? '';
      await request.text();
      return HttpResponse.json({ success: true, message: 'ok', data: mockMaterial }, { status: 201 });
    }));
    const result = await uploadMaterial(MEETING_ID, { title: 'X', file: new File(['%PDF'], 'x.pdf', { type: 'application/pdf' }) });
    expect(contentType).toContain('multipart/form-data; boundary=');
    expect(result.id).toBe(mockMaterial.id);
  });

  it('413/400 dari server dinormalisasi', async () => {
    server.use(http.post(`${API}/meetings/:meetingId/materials`, () => HttpResponse.json({ success: false, message: 'Ukuran berkas melebihi batas maksimal (maksimal 10MB)' }, { status: 413 })));
    await expect(uploadMaterial(MEETING_ID, { title: 'X', file: new File(['x'], 'x.pdf') })).rejects.toMatchObject({ status: 413 });
  });
});

describe('MaterialList', () => {
  it('mahasiswa hanya unduh; dosen edit+hapus', async () => {
    const onDelete = vi.fn();
    const { rerender } = render(<MemoryRouter><MaterialList materials={[mockMaterial]} canManage={false} onDownload={() => {}} /></MemoryRouter>);
    expect(screen.queryByLabelText(/edit materi/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /unduh berkas/i })).toBeInTheDocument();

    rerender(<MemoryRouter><MaterialList materials={[mockMaterial]} canManage onDownload={() => {}} onDelete={onDelete} onEdit={() => {}} /></MemoryRouter>);
    expect(screen.getByLabelText(/edit materi/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/hapus materi/i)).toBeInTheDocument();
  });

  it('review C — alur hapus materi dengan konfirmasi destruktif', async () => {
    const onDelete = vi.fn();
    const user = userEvent.setup();
    render(<MemoryRouter><MaterialList materials={[mockMaterial]} canManage onDownload={() => {}} onDelete={onDelete} /></MemoryRouter>);
    await user.click(screen.getByLabelText(/hapus materi/i));
    expect(await screen.findByText(/hapus materi pembelajaran\?/i)).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /ya, hapus materi/i }));
    expect(onDelete).toHaveBeenCalledWith(mockMaterial);
  });

  it('unduhan materi memakai endpoint terproteksi blob', async () => {
    const onDownload = vi.fn();
    render(<MemoryRouter><MaterialList materials={[mockMaterial]} canManage={false} onDownload={onDownload} /></MemoryRouter>);
    await userEvent.setup().click(screen.getByRole('button', { name: /unduh berkas/i }));
    expect(onDownload).toHaveBeenCalledWith(mockMaterial);
  });
});
