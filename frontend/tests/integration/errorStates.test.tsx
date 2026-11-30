/**
 * tests/integration/errorStates.test.tsx
 *
 * Fase 6 — halaman status (401/403/404/500) dan ErrorBoundary global.
 * Memastikan seluruh kondisi galat punya tampilan yang dapat dioperasikan,
 * bukan layar kosong.
 */

import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  ForbiddenPage,
  NotFoundPage,
  ServerErrorPage,
  UnauthorizedPage,
} from '@/routes/ErrorPages';

function renderAt(element: React.ReactElement) {
  return render(<MemoryRouter>{element}</MemoryRouter>);
}

describe('Halaman status Fase 6', () => {
  it('401 menampilkan ajakan masuk kembali', () => {
    renderAt(<UnauthorizedPage />);
    expect(screen.getByRole('heading', { name: /401 — autentikasi diperlukan/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^masuk$/i })).toBeInTheDocument();
  });

  it('403 menampilkan akses ditolak + aksi kembali', () => {
    renderAt(<ForbiddenPage />);
    expect(screen.getByRole('heading', { name: /403 — akses ditolak/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /kembali/i })).toBeInTheDocument();
  });

  it('404 menampilkan halaman tidak ditemukan', () => {
    renderAt(<NotFoundPage />);
    expect(screen.getByRole('heading', { name: /404 — halaman tidak ditemukan/i })).toBeInTheDocument();
  });

  it('500 menampilkan kesalahan server', () => {
    renderAt(<ServerErrorPage />);
    expect(screen.getByRole('heading', { name: /500 — kesalahan server/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /masuk kembali/i })).toBeInTheDocument();
  });
});

describe('ErrorBoundary', () => {
  it('menampilkan fallback dan detail teknis saat komponen melempar error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Boom(): JSX.Element {
      throw new Error('komponen meledak');
    }

    render(
      <MemoryRouter>
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /terjadi kesalahan tak terduga/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /coba lagi/i })).toBeInTheDocument();
    expect(screen.getByText('komponen meledak')).toBeInTheDocument();
    spy.mockRestore();
  });
});
