/**
 * tests/unit/App.smoke.test.tsx
 *
 * Smoke test Fase 0: aplikasi berjalan di router baru.
 * - Landing page publik dirender pada `/` untuk pengguna anonim.
 * - Pengguna dengan sesi aktif di `/` dialihkan langsung ke /dashboard.
 * - Halaman /login dirender.
 * - Guard aktif: pengguna anonim di /dashboard diarahkan ke /login.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';

function renderRoute(initialPath: string) {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('Smoke test router baru', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      accessToken: null,
      token: null,
      status: 'anonymous',
      isAuthenticated: false,
    });
  });

  it('merender landing page publik pada / untuk pengguna anonim', () => {
    renderRoute('/');
    expect(
      screen.getByRole('heading', { name: /pembelajaran kampus terstruktur/i })
    ).toBeInTheDocument();
    // CTA utama menuju form login.
    expect(screen.getAllByRole('link', { name: /masuk/i }).length).toBeGreaterThan(0);
  });

  it('pengguna dengan sesi aktif di / dialihkan langsung ke /dashboard', async () => {
    // Seed refresh token agar AuthProvider memulihkan sesi via MSW
    // (POST /auth/refresh + GET /profile, lihat tests/mocks/handlers.ts).
    window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
    renderRoute('/');
    expect(await screen.findByText(/selamat datang/i)).toBeInTheDocument();
  });

  it('merender halaman login pada /login', () => {
    renderRoute('/login');
    expect(screen.getByRole('heading', { name: /masuk ke e-learning kampus/i })).toBeInTheDocument();
  });

  it('merender halaman lupa password pada /forgot-password', () => {
    renderRoute('/forgot-password');
    expect(screen.getByRole('heading', { name: /pemulihan kata sandi/i })).toBeInTheDocument();
  });

  it('guard: pengguna anonim di /dashboard diarahkan ke /login', () => {
    renderRoute('/dashboard');
    expect(screen.getByRole('heading', { name: /masuk ke e-learning kampus/i })).toBeInTheDocument();
  });

  it('rute tidak dikenal menampilkan 404', () => {
    renderRoute('/halaman-tidak-ada');
    expect(screen.getByRole('heading', { name: /404/i })).toBeInTheDocument();
  });
});
