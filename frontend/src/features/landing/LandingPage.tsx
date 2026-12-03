/**
 * features/landing/LandingPage.tsx
 *
 * Landing page publik E-Learning Kampus — pintu masuk sebelum form login.
 *
 * Fase 0 (fondasi):
 * - Navbar overlay di atas hero: brand + pengalih tema + CTA "Masuk".
 * - Hero biru cerah bergradasi (landing_page_design.md §2–4): headline,
 *   sub-headline, CTA primer ke /login, dan tiga statistik faktual produk.
 * - Footer ringkas dengan identitas tim.
 *
 * Rute `/` dibungkus `PublicRootRoute` (routes/index.tsx): halaman ini hanya
 * pernah dilihat pengguna anonim — sesi `authenticated` dialihkan langsung ke
 * /dashboard, sehingga seluruh CTA di sini statis menuju /login.
 *
 * Showcase kartu melengkung, logo strip, editorial bento, alur, dan FAQ
 * ditambahkan pada Fase 1–3 (lihat landing_page_design.md §5).
 *
 * Gaya mengikuti token landing (`--landing-*` di index.css) dan design system
 * aplikasi (spacing, radius, fokus 2px, target sentuh 44px, WCAG 2.1 AA).
 */

import { Link } from 'react-router-dom';
import { useThemeStore } from '../../stores/themeStore';

/** Statistik faktual produk — tidak ada metrik fiktif (tanpa sumber data). */
const HERO_STATS = [
  { value: '16', label: 'Pertemuan terstruktur per kelas' },
  { value: '0–100', label: 'Skala penilaian transparan' },
  { value: '24/7', label: 'Akses materi & timeline' },
] as const;

/** Tombol pengalih tema bergaya hero (teks putih di atas gradasi biru). */
function HeroThemeToggle() {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';
  const label = isDark ? 'Aktifkan mode cerah' : 'Aktifkan mode gelap';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/40 text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
        {isDark ? 'light_mode' : 'dark_mode'}
      </span>
    </button>
  );
}

export default function LandingPage() {
  return (
    <div className="font-landing flex min-h-screen flex-col bg-surface text-on-surface">
      {/* Skip link: lompat langsung ke konten utama via keyboard. */}
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-label-md focus:text-landing-dark"
      >
        Lewati ke konten utama
      </a>

      {/* Hero + navbar overlay bergradasi biru cerah (light) / navy (dark). */}
      <div className="relative bg-gradient-to-b from-landing-hero-start via-landing-hero-mid to-landing-hero-sky">
        <header>
          <nav
            aria-label="Navigasi utama"
            className="mx-auto flex w-full max-w-7xl items-center justify-between gap-space-sm px-4 py-4 sm:px-6 lg:px-8"
          >
            {/* Brand */}
            <Link to="/" className="flex min-h-[44px] items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white"
              >
                <span className="material-symbols-outlined text-[24px]">school</span>
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-[15px] font-bold tracking-tight text-white">
                  E-Learning Kampus
                </span>
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/70">
                  RPL 2026
                </span>
              </span>
            </Link>

            <div className="flex items-center gap-space-sm">
              <HeroThemeToggle />
              {/* CTA utama navbar: pill kontras tinggi (landing_page_design.md §2.1). */}
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-landing-dark shadow-sm transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Masuk
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </nav>
        </header>

        <main id="konten-utama" tabIndex={-1} className="focus:outline-none">
          <section
            aria-labelledby="landing-hero-title"
            className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 pb-16 pt-10 text-center sm:px-6 sm:pt-14 lg:px-8 lg:pb-24 lg:pt-16"
          >
            <div className="animate-landing-fade-up flex max-w-3xl flex-col items-center">
              <h1
                id="landing-hero-title"
                className="text-display-landing text-white"
              >
                Pembelajaran Kampus Terstruktur dalam 16 Pertemuan
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
                Platform e-learning terpadu untuk materi terproteksi, presensi digital,
                tugas, kuis ber-timer, serta gatekeeping UTS/UAS berbasis kehadiran.
              </p>

              {/* CTA primer: menuju form login (Fase 0). CTA sekunder "Pelajari
                  Fitur" menyusul bersama section #fitur pada Fase 1–2. */}
              <div className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-landing-dark shadow-lg transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto"
                >
                  Mulai Belajar
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </div>
            </div>

            {/* Statistik ringkas — angka faktual produk, bukan metrik fiktif. */}
            <dl className="mt-12 grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
              {HERO_STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="flex flex-col items-center gap-1 rounded-2xl border border-white/20 bg-white/10 px-4 py-4 backdrop-blur-sm"
                >
                  <dt className="order-2 text-xs font-medium text-white/80">{stat.label}</dt>
                  <dd className="order-1 text-2xl font-bold tabular-nums text-white sm:text-3xl">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </main>
      </div>

      {/* Footer ringkas Fase 0 — identitas tim & tautan masuk. */}
      <footer className="border-t border-outline-variant/30 bg-surface">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 py-8 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <p className="text-sm text-on-surface-variant">
            Sistem Pembelajaran Daring • Team Membangun Negeri — RPL 2026
          </p>
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Masuk ke LMS
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
