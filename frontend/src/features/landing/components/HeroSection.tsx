/**
 * features/landing/components/HeroSection.tsx
 *
 * Hero landing page (landing_page_design.md §5 Seksi 2):
 * - Badge "Portal Resmi", headline, sub-headline.
 * - CTA group: "Pelajari Fitur" (ghost, anchor #fitur — section disusul
 *   Fase 2) dan "Mulai Belajar" (primary pill, ke /login).
 * - Tiga statistik faktual produk.
 * - Empat pilar arsitektur LMS (§4.1-D DESIGN_SYSTEM.md).
 * - Ornamen awan lembut di dasar hero (dekoratif, aria-hidden).
 *
 * Latar gradasi biru disediakan oleh pembungkus di LandingPage.
 */

import { HERO_PILLARS, HERO_STATS } from '../landingContent';
import { LandingLinkButton } from './LandingLinkButton';

export function HeroSection() {
  return (
    <section
      aria-labelledby="landing-hero-title"
      className="relative mx-auto flex w-full max-w-7xl flex-col items-center px-4 pt-10 text-center sm:px-6 sm:pt-14 lg:px-8 lg:pt-16"
    >
      {/* Ornamen awan/langit lembut — dekoratif, memakai blur putih token. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-48 overflow-hidden">
        <div className="absolute bottom-0 left-[8%] h-28 w-72 rounded-full bg-white/20 blur-3xl" />
        <div className="absolute bottom-6 left-[35%] h-24 w-96 rounded-full bg-white/25 blur-3xl" />
        <div className="absolute bottom-0 right-[6%] h-32 w-80 rounded-full bg-white/20 blur-3xl" />
      </div>

      <div className="animate-landing-fade-up relative flex max-w-3xl flex-col items-center">
        <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            verified
          </span>
          Portal Resmi E-Learning Kampus
        </span>

        <h1 id="landing-hero-title" className="text-display-landing text-white">
          Pembelajaran Kampus Terstruktur dalam 16 Pertemuan
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
          Platform e-learning terpadu untuk materi terproteksi, presensi digital,
          tugas, kuis ber-timer, serta gatekeeping UTS/UAS berbasis kehadiran.
        </p>

        {/* CTA group: ghost di kiri, solid pill di kanan (landing_page_design.md §2.2). */}
        <div className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
          <LandingLinkButton href="#fitur" variant="ghost" className="w-full sm:w-auto">
            Pelajari Fitur
          </LandingLinkButton>
          <LandingLinkButton
            to="/login"
            variant="primary"
            icon={
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                arrow_forward
              </span>
            }
            className="w-full sm:w-auto"
          >
            Mulai Belajar
          </LandingLinkButton>
        </div>
      </div>

      {/* Statistik ringkas — angka faktual produk, bukan metrik fiktif.
       * Kaca terang + teks gelap di mode light (glassmorphism referensi)
       * dan kaca gelap + teks putih di mode dark — keduanya >= 4.5:1 di
       * semua posisi gradasi (audit kontras Fase 4, arah ulang Fase 5). */}
      <dl className="relative mt-12 grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
        {HERO_STATS.map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col items-center gap-1 rounded-2xl border border-white/60 bg-white/40 px-4 py-4 backdrop-blur-md dark:border-white/15 dark:bg-landing-dark/70"
          >
            <dt className="order-2 text-xs font-medium text-landing-dark/80 dark:text-white/90">
              {stat.label}
            </dt>
            <dd className="order-1 text-2xl font-bold tabular-nums text-landing-dark dark:text-white sm:text-3xl">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      {/* Empat pilar arsitektur LMS — perlakuan kaca sama dengan statistik. */}
      <ul className="relative mt-10 grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {HERO_PILLARS.map((pillar) => (
          <li
            key={pillar.label}
            className="flex items-start gap-3 rounded-2xl border border-white/60 bg-white/40 px-4 py-3 text-left backdrop-blur-md dark:border-white/15 dark:bg-landing-dark/70"
          >
            <span
              className="material-symbols-outlined mt-0.5 text-[20px] text-landing-dark dark:text-white"
              aria-hidden="true"
            >
              {pillar.icon}
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-semibold text-landing-dark dark:text-white">
                {pillar.label}
              </span>
              <span className="text-xs leading-relaxed text-landing-dark/80 dark:text-white/90">
                {pillar.description}
              </span>
            </span>
          </li>
        ))}
      </ul>

      {/* Kredit kecil dasar hero (landing_page_design.md §2.3) — pill kaca
       * dengan teks gelap agar tetap kontras di atas area sky terang. */}
      <p className="relative mt-10">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/40 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-landing-dark/90 backdrop-blur-md dark:border-white/15 dark:bg-landing-dark/70 dark:text-white/90">
          Sistem Pembelajaran Daring • Team Membangun Negeri
        </span>
      </p>
    </section>
  );
}
