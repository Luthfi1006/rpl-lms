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
 * Fase 2:
 * - Logo strip mata kuliah & ekosistem (Seksi 3).
 * - Editorial statement + bento grid keunggulan (Seksi 4) — mengaktifkan
 *   anchor nav `#fitur` dan `#peran`.
 *
 * Fase 3:
 * - Alur belajar 4 langkah (id `#alur-16-pertemuan`).
 * - FAQ native <details> (id `#faq`) + FAB bantuan mengarah ke FAQ.
 * - Footer lengkap (brand, navigasi, informasi tim, hak cipta).
 *
 * Seluruh anchor nav kini memiliki target section nyata.
 *
 * Rute `/` dibungkus `PublicRootRoute` (routes/index.tsx): halaman ini hanya
 * pernah dilihat pengguna anonim — sesi `authenticated` dialihkan langsung ke
 * /dashboard, sehingga seluruh CTA di sini statis menuju /login.
 *
 * Gaya mengikuti token landing (`--landing-*` di index.css) dan design system
 * aplikasi (spacing, radius, fokus 2px, target sentuh 44px, WCAG 2.1 AA).
 */

import { LandingNavbar } from './components/LandingNavbar';
import { HeroSection } from './components/HeroSection';
import { HeroShowcase } from './components/HeroShowcase';
import { LogoStrip } from './components/LogoStrip';
import { EditorialBento } from './components/EditorialBento';
import { FlowSection } from './components/FlowSection';
import { FaqSection } from './components/FaqSection';
import { LandingFooter } from './components/LandingFooter';
import { HelpFab } from './components/HelpFab';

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

          {/* Section di bawah lipatan — latar surface menutup gradasi hero. */}
          <div className="bg-surface">
            <LogoStrip />
            <EditorialBento />
            <FlowSection />
            <FaqSection />
          </div>
        </main>
      </div>

      <LandingFooter />

      {/* FAB bantuan — mengarah ke section FAQ. */}
      <HelpFab />
    </div>
  );
}
