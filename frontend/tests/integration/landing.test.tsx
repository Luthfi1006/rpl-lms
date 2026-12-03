/**
 * tests/integration/landing.test.tsx
 *
 * Landing page publik (Fase 1): navbar + drawer mobile, hero, CTA, dan
 * showcase kartu modul. Landing adalah halaman statis tanpa fetch API,
 * sehingga test merender komponen langsung dengan MemoryRouter.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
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
    const showcase = screen.getByRole('region', { name: /pratinjau modul/i });
    const cards = within(showcase).getAllByRole('article');
    expect(cards).toHaveLength(6);
    expect(within(showcase).getByText('Gatekeeping UTS/UAS')).toBeInTheDocument();
  });

  it('menampilkan statistik dan empat pilar LMS', () => {
    renderLanding();
    // Scope ke region hero: angka yang sama juga dipakai kartu bento (Fase 2).
    const hero = screen.getByRole('region', { name: /pembelajaran kampus terstruktur/i });
    expect(within(hero).getByText('16')).toBeInTheDocument();
    expect(within(hero).getByText('0–100')).toBeInTheDocument();
    expect(within(hero).getByText('24/7')).toBeInTheDocument();
    expect(within(hero).getByText('Validasi Berkas')).toBeInTheDocument();
    expect(within(hero).getByText('Direct Enrollment')).toBeInTheDocument();
  });

  it('pengalih tema hero mengubah class dark pada <html>', async () => {
    const user = userEvent.setup();
    renderLanding();

    expect(document.documentElement).not.toHaveClass('dark');
    await user.click(screen.getByRole('button', { name: /aktifkan mode gelap/i }));
    expect(document.documentElement).toHaveClass('dark');
  });
});

describe('LandingPage (Fase 2)', () => {
  beforeEach(() => {
    useThemeStore.getState().setTheme('light');
  });

  it('logo strip menampilkan 6 mata kuliah/ekosistem', () => {
    renderLanding();
    const strip = screen.getByRole('region', { name: /mata kuliah dan ekosistem/i });
    expect(within(strip).getAllByRole('listitem')).toHaveLength(6);
    expect(within(strip).getByText('Pemrograman Web')).toBeInTheDocument();
    expect(within(strip).getByText('SPADA LMS')).toBeInTheDocument();
  });

  it('editorial statement dengan eyebrow "Tentang Sistem" dirender', () => {
    renderLanding();
    expect(screen.getByText(/• tentang sistem/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /dirancang untuk mendukung/i })
    ).toBeInTheDocument();
  });

  it('bento grid menampilkan 4 kartu dengan metrik faktual', () => {
    renderLanding();
    const fitur = screen.getByRole('region', { name: /fitur utama/i });
    expect(within(fitur).getAllByRole('article')).toHaveLength(4);
    expect(within(fitur).getByText('0–100')).toBeInTheDocument();
    expect(within(fitur).getByText('70%')).toBeInTheDocument();
    expect(within(fitur).getByText('3')).toBeInTheDocument();
    expect(within(fitur).getByText('Peran & Audit Trail')).toBeInTheDocument();
  });

  it('anchor nav #fitur dan #peran kini memiliki target id', () => {
    const { container } = renderLanding();
    expect(container.querySelector('#fitur')).not.toBeNull();
    expect(container.querySelector('#peran')).not.toBeNull();
  });
});

describe('LandingPage (Fase 3)', () => {
  beforeEach(() => {
    useThemeStore.getState().setTheme('light');
  });

  it('alur belajar menampilkan 4 langkah bernomor', () => {
    renderLanding();
    const alur = screen.getByRole('region', { name: /alur belajar 16 pertemuan/i });
    expect(within(alur).getAllByRole('listitem')).toHaveLength(4);
    expect(within(alur).getByText('Masuk Multi-Kredensial')).toBeInTheDocument();
    expect(within(alur).getByText('Rekap Nilai & Kehadiran')).toBeInTheDocument();
  });

  it('FAQ menampilkan 4 pertanyaan', () => {
    renderLanding();
    const faq = screen.getByRole('region', { name: /pertanyaan umum/i });
    expect(
      within(faq).getByText('Kredensial apa yang bisa dipakai untuk masuk?')
    ).toBeInTheDocument();
    expect(
      within(faq).getByText('Bagaimana syarat mengikuti UTS/UAS?')
    ).toBeInTheDocument();
  });

  it('FAB bantuan mengarah ke section FAQ', () => {
    renderLanding();
    const fab = screen.getByRole('link', { name: /pusat bantuan/i });
    expect(fab).toHaveAttribute('href', '#faq');
  });

  it('footer memuat navigasi dan identitas tim', () => {
    renderLanding();
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: /masuk ke lms/i })).toHaveAttribute(
      'href',
      '/login'
    );
    // Teks tim muncul di kolom informasi dan baris hak cipta.
    expect(within(footer).getAllByText(/team membangun negeri/i).length).toBeGreaterThan(0);
  });

  it('seluruh anchor nav kini memiliki target id di halaman', () => {
    const { container } = renderLanding();
    for (const id of ['fitur', 'alur-16-pertemuan', 'peran', 'faq']) {
      expect(container.querySelector(`#${id}`)).not.toBeNull();
    }
  });
});

describe('LandingPage (Fase 4 — a11y & responsif)', () => {
  beforeEach(() => {
    useThemeStore.getState().setTheme('light');
  });

  it('drawer memindahkan fokus ke tautan pertama saat dibuka, kembali ke hamburger saat ditutup', async () => {
    const user = userEvent.setup();
    renderLanding();

    const toggle = screen.getByRole('button', { name: /buka menu navigasi/i });
    await user.click(toggle);

    // Fokus pindah ke tautan pertama drawer ("Fitur Utama").
    expect(document.activeElement?.textContent).toBe('Fitur Utama');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: /tutup menu navigasi/i })).not.toBeInTheDocument();
    // Fokus kembali ke tombol hamburger agar navigasi keyboard tidak "hilang".
    expect(document.getElementById('landing-menu-toggle')).toHaveFocus();
  });
});

describe('LandingPage (Fase 5 — hardening)', () => {
  beforeEach(() => {
    useThemeStore.getState().setTheme('light');
  });

  it('FAQ <details> membuka dan menutup jawaban', async () => {
    const user = userEvent.setup();
    renderLanding();

    const question = screen.getByText('Kredensial apa yang bisa dipakai untuk masuk?');
    const details = question.closest('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);

    await user.click(question);
    expect(details.open).toBe(true);
    // Scope ke details: frasa serupa juga dipakai langkah alur belajar.
    expect(within(details).getByText(/Satu kolom identifier menerima username/i)).toBeVisible();

    await user.click(question);
    expect(details.open).toBe(false);
  });

  it('skip link menunjuk konten utama yang menerima fokus (tabIndex -1)', () => {
    renderLanding();

    const skipLink = screen.getByRole('link', { name: /lewati ke konten utama/i });
    expect(skipLink).toHaveAttribute('href', '#konten-utama');

    const main = document.getElementById('konten-utama');
    expect(main).not.toBeNull();
    expect(main).toHaveAttribute('tabindex', '-1');
  });

  it('seluruh tautan internal menuju /login (tidak menautkan area terproteksi)', () => {
    renderLanding();
    const loginLinks = screen.getAllByRole('link', { name: /masuk/i });
    expect(loginLinks.length).toBeGreaterThan(0);
    for (const link of loginLinks) {
      expect(link.getAttribute('href')).toBe('/login');
    }
    // Tidak ada tautan ke /dashboard dari halaman publik.
    expect(screen.queryByRole('link', { name: /dashboard/i })).not.toBeInTheDocument();
  });
});
