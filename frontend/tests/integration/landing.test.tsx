/**
 * tests/integration/landing.test.tsx
 *
 * Landing page publik (Fase 1): navbar + drawer mobile, hero, CTA, dan
 * showcase kartu modul. Landing adalah halaman statis tanpa fetch API,
 * sehingga test merender komponen langsung dengan MemoryRouter.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LandingPage from '@/features/landing/LandingPage';
import { useThemeStore } from '@/stores/themeStore';

function renderLanding() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <LandingPage />
    </MemoryRouter>
  );
}

describe('LandingPage (Fase 1)', () => {
  beforeEach(() => {
    // Reset tema ke light agar class `dark` pada <html> tidak bocor antar-test.
    useThemeStore.getState().setTheme('light');
  });

  it('merender hero dengan headline dan CTA Mulai Belajar ke /login', () => {
    renderLanding();
    expect(
      screen.getByRole('heading', { level: 1, name: /pembelajaran kampus terstruktur/i })
    ).toBeInTheDocument();

    const cta = screen.getByRole('link', { name: /mulai belajar/i });
    expect(cta).toHaveAttribute('href', '/login');
  });

  it('menampilkan seluruh tautan navigasi anchor', () => {
    renderLanding();
    for (const label of ['Fitur Utama', 'Alur Belajar', 'Peran', 'FAQ']) {
      const links = screen.getAllByRole('link', { name: label });
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        expect(link).toHaveAttribute('href', expect.stringMatching(/^#/));
      }
    }
  });

  it('drawer mobile terbuka dan tertutup via Escape', async () => {
    const user = userEvent.setup();
    renderLanding();

    const toggle = screen.getByRole('button', { name: /buka menu navigasi/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);
    expect(screen.getByRole('button', { name: /tutup menu navigasi/i })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    // Drawer memuat tautan navigasi + CTA Masuk.
    expect(screen.getAllByRole('link', { name: 'Fitur Utama' }).length).toBeGreaterThan(0);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: /tutup menu navigasi/i })).not.toBeInTheDocument();
  });

  it('menampilkan 6 kartu showcase modul LMS', () => {
    renderLanding();
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(6);
    expect(screen.getByText('Gatekeeping UTS/UAS')).toBeInTheDocument();
  });

  it('menampilkan statistik dan empat pilar LMS', () => {
    renderLanding();
    expect(screen.getByText('16')).toBeInTheDocument();
    expect(screen.getByText('0–100')).toBeInTheDocument();
    expect(screen.getByText('Validasi Berkas')).toBeInTheDocument();
    expect(screen.getByText('Direct Enrollment')).toBeInTheDocument();
  });

  it('pengalih tema hero mengubah class dark pada <html>', async () => {
    const user = userEvent.setup();
    renderLanding();

    expect(document.documentElement).not.toHaveClass('dark');
    await user.click(screen.getByRole('button', { name: /aktifkan mode gelap/i }));
    expect(document.documentElement).toHaveClass('dark');
  });
});
