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
       * Kaca gelap (audit Fase 4): menjaga kontras teks putih >= 4.5:1
       * meski kartu berada di area gradasi yang makin terang. */}
      <dl className="relative mt-12 grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
        {HERO_STATS.map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col items-center gap-1 rounded-2xl border border-white/15 bg-landing-dark/70 px-4 py-4 backdrop-blur-md"
          >
            <dt className="order-2 text-xs font-medium text-white/90">{stat.label}</dt>
            <dd className="order-1 text-2xl font-bold tabular-nums text-white sm:text-3xl">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      {/* Empat pilar arsitektur LMS — kaca gelap, alasan sama dengan statistik. */}
      <ul className="relative mt-10 grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {HERO_PILLARS.map((pillar) => (
          <li
            key={pillar.label}
            className="flex items-start gap-3 rounded-2xl border border-white/15 bg-landing-dark/70 px-4 py-3 text-left backdrop-blur-md"
          >
            <span className="material-symbols-outlined mt-0.5 text-[20px] text-white" aria-hidden="true">
              {pillar.icon}
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-semibold text-white">{pillar.label}</span>
              <span className="text-xs leading-relaxed text-white/90">{pillar.description}</span>
            </span>
          </li>
        ))}
      </ul>

      {/* Kredit kecil dasar hero (landing_page_design.md §2.3) — pill gelap
       * agar teks putih tetap kontras di atas area sky yang terang. */}
      <p className="relative mt-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-landing-dark/70 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-white/90 backdrop-blur-md">
          Sistem Pembelajaran Daring • Team Membangun Negeri
        </span>
      </p>
    </section>
  );
}
