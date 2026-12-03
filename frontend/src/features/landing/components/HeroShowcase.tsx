/**
 * features/landing/components/HeroShowcase.tsx
 *
 * Arc card showcase hero (landing_page_design.md §5 Seksi 2): 6 kartu
 * pratinjau modul nyata LMS di atas latar langit biru.
 *
 * Responsif:
 * - Semua breakpoint: horizontal scroll dengan snap (overflow-x-auto
 *   snap-x) — scrollbar disembunyikan global (index.css), sehingga pola
 *   scroll tetap bersih di 375px maupun 1440px.
 * - Desktop (≥ 1024px): kartu diberi rotasi/offset ringan bergantian
 *   untuk kesan lengkungan (arc) seperti referensi.
 *
 * Kartu bersifat informasional (bukan tautan) dan tetap semantik memakai
 * <ul>/<li> + <article>.
 *
 * Aksesibilitas (audit Fase 4, arah ulang Fase 5): mode light memakai kaca
 * TERANG (bg-white/40) dengan teks gelap `landing-dark` — sesuai referensi
 * glassmorphism cerah dan kontrasnya >= 4.5:1 di atas sky #7CC4FA. Mode
 * dark memakai kaca GELAP dengan teks putih (teks gelap di atas navy akan
 * gagal kontras). Ikon chip dibalik: gelap di light, putih transparan di
 * dark.
 */

import { SHOWCASE_CARDS } from '../landingContent';
import { cn } from '../../../utils/cn';

/** Rotasi/offset per posisi kartu untuk efek arc pada desktop. */
const ARC_CLASSES = [
  'lg:-rotate-6 lg:translate-y-4',
  'lg:-rotate-3 lg:translate-y-2',
  'lg:-rotate-1',
  'lg:rotate-1',
  'lg:rotate-3 lg:translate-y-2',
  'lg:rotate-6 lg:translate-y-4',
] as const;

export function HeroShowcase() {
  return (
    <section aria-label="Pratinjau modul E-Learning Kampus" className="relative">
      {/* Pola scroll aman: wrapper overflow-x-auto + daftar w-max mx-auto.
       * `justify-center` langsung pada container scroll memotong sisi kiri
       * saat konten melebihi lebar (kartu pertama tak terjangkau) — audit
       * responsif Fase 4. mx-auto memusatkan saat muat, dan jatuh ke start
       * saat overflow sehingga seluruh kartu bisa di-scroll. */}
      <div className="overflow-x-auto px-4 pb-10 pt-4 sm:px-6 lg:px-8">
        <ul className="mx-auto flex w-max snap-x snap-mandatory gap-4">
          {SHOWCASE_CARDS.map((card, index) => (
            <li
              key={card.title}
              className={cn(
                'w-56 shrink-0 snap-center sm:w-60 lg:w-52',
                ARC_CLASSES[index % ARC_CLASSES.length]
              )}
            >
              <article className="flex h-full flex-col gap-2 rounded-2xl border border-white/60 bg-white/40 p-4 text-left backdrop-blur-md dark:border-white/15 dark:bg-landing-dark/85">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-landing-dark/85 text-white dark:bg-white/15"
                >
                  <span className="material-symbols-outlined text-[22px]">{card.icon}</span>
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-landing-dark/70 dark:text-white/80">
                  {card.eyebrow}
                </span>
                <span className="text-base font-semibold text-landing-dark dark:text-white">
                  {card.title}
                </span>
                <span className="text-xs leading-relaxed text-landing-dark/80 dark:text-white/85">
                  {card.description}
                </span>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
