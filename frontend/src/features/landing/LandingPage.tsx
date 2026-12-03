/**
 * features/landing/LandingPage.tsx
 *
 * Landing page publik E-Learning Kampus — pintu masuk sebelum form login.
 *
 * Fase 1:
 * - Navbar overlay dengan tautan anchor (desktop) + drawer mobile.
 * - Hero biru cerah bergradasi: badge portal, headline, sub-headline,
 *   CTA group, statistik faktual, empat pilar LMS, kredit tim.
 * - Arc card showcase: 6 kartu pratinjau modul nyata LMS.
 *
 * Footer ringkas Fase 0 dipertahankan; logo strip, editorial bento, alur,
 * dan FAQ menyusul pada Fase 2–3 (lihat landing_page_design.md §5).
 *
 * Rute `/` dibungkus `PublicRootRoute` (routes/index.tsx): halaman ini hanya
 * pernah dilihat pengguna anonim — sesi `authenticated` dialihkan langsung ke
 * /dashboard, sehingga seluruh CTA di sini statis menuju /login.
 *
 * Gaya mengikuti token landing (`--landing-*` di index.css) dan design system
 * aplikasi (spacing, radius, fokus 2px, target sentuh 44px, WCAG 2.1 AA).
 */

import { Link } from 'react-router-dom';
import { LandingNavbar } from './components/LandingNavbar';
import { HeroSection } from './components/HeroSection';
import { HeroShowcase } from './components/HeroShowcase';

export default function LandingPage() {
  return (
    // overflow-x-clip: menjaga rotasi kartu arc desktop tidak memicu
    // scroll horizontal pada body (scroll internal tetap di showcase).
    <div className="font-landing flex min-h-screen flex-col overflow-x-clip bg-surface text-on-surface">
      {/* Skip link: lompat langsung ke konten utama via keyboard. */}
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-label-md focus:text-landing-dark"
      >
        Lewati ke konten utama
      </a>

      {/* Hero + navbar overlay bergradasi biru cerah (light) / navy (dark). */}
      <div className="relative bg-gradient-to-b from-landing-hero-start via-landing-hero-mid to-landing-hero-sky">
        <LandingNavbar />

        <main id="konten-utama" tabIndex={-1} className="focus:outline-none">
          <HeroSection />
          <HeroShowcase />
        </main>
      </div>

      {/* Footer ringkas — identitas tim & tautan masuk. */}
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
