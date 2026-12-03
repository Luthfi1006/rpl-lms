/**
 * features/landing/components/EditorialBento.tsx
 *
 * Editorial statement + bento grid keunggulan LMS
 * (landing_page_design.md §5 Seksi 4):
 * - Eyebrow "• TENTANG SISTEM" + display statement besar dengan inline
 *   badge/ikon di tengah kalimat (pola referensi).
 * - Bento 3 kolom: kiri kartu biru (Dosen), tengah kartu abu terang
 *   (Mahasiswa), kanan dua kartu bertumpuk (lime + gelap).
 * - Seluruh metrik faktual produk: 0–100, 70%, 16, 3.
 *
 * Section memakai id="fitur" (target anchor nav "Fitur Utama") dan grid
 * bento memakai id="peran" (target anchor nav "Peran").
 *
 * Responsif: 1 kolom mobile → 2 kolom tablet (kartu bertumpuk melebar
 * menjadi 2 kolom) → 3 kolom desktop.
 */

import type { BentoCard, BentoTone } from '../landingContent';
import { BENTO_MAIN_CARDS, BENTO_STACK_CARDS } from '../landingContent';
import { cn } from '../../../utils/cn';

/** Peta warna per tone kartu — seluruhnya dari token, tanpa hex literal. */
const TONE_CLASSES: Record<
  BentoTone,
  { card: string; badge: string; stat: string; title: string; body: string }
> = {
  blue: {
    card: 'border-transparent bg-landing-card-blue text-white',
    badge: 'bg-white/15 text-white',
    stat: 'text-white',
    title: 'text-white',
    body: 'text-white/85',
  },
  muted: {
    card: 'border-outline-variant/30 bg-landing-card-muted text-on-surface',
    badge: 'bg-surface-container-high text-on-surface-variant',
    stat: 'text-on-surface',
    title: 'text-on-surface',
    body: 'text-on-surface-variant',
  },
  lime: {
    card: 'border-transparent bg-landing-lime text-landing-dark',
    badge: 'bg-landing-dark/10 text-landing-dark',
    stat: 'text-landing-dark',
    title: 'text-landing-dark',
    body: 'text-landing-dark/80',
  },
  dark: {
    card: 'border-transparent bg-landing-dark text-white',
    badge: 'bg-white/10 text-white',
    stat: 'text-white',
    title: 'text-white',
    body: 'text-white/80',
  },
};

function BentoCardItem({ card }: { card: BentoCard }) {
  const tone = TONE_CLASSES[card.tone];

  return (
    <article className={cn('flex h-full flex-col gap-3 rounded-3xl border p-6', tone.card)}>
      <span
        className={cn(
          'inline-flex w-fit items-center rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em]',
          tone.badge
        )}
      >
        {card.badge}
      </span>

      <div className="flex items-baseline gap-2">
        <span className={cn('text-stat-landing tabular-nums', tone.stat)}>{card.stat}</span>
        <span className={cn('text-xs font-medium', tone.body)}>{card.statLabel}</span>
      </div>

      <h3 className={cn('text-lg font-semibold tracking-tight', tone.title)}>{card.title}</h3>
      <p className={cn('text-sm leading-relaxed', tone.body)}>{card.description}</p>

      {card.points && (
        <ul className="mt-auto flex flex-col gap-2 pt-2">
          {card.points.map((point) => (
            <li key={point} className={cn('flex items-start gap-2 text-sm', tone.body)}>
              <span className="material-symbols-outlined mt-0.5 text-[16px]" aria-hidden="true">
                check_circle
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function EditorialBento() {
  return (
    <section
      id="fitur"
      aria-label="Fitur utama E-Learning Kampus"
      className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24"
    >
      {/* Editorial statement dengan inline badge di tengah kalimat. */}
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
          • Tentang Sistem
        </p>
        <h2 className="mt-3 text-display-section text-on-surface">
          Dirancang untuk mendukung{' '}
          <span className="mx-0.5 inline-flex items-center gap-1 rounded-full bg-primary-container px-3 py-0.5 align-middle text-xs font-semibold text-on-primary-container">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              cast_for_education
            </span>
            perkuliahan daring
          </span>{' '}
          dan{' '}
          <span className="mx-0.5 inline-flex items-center gap-1 rounded-full bg-secondary-container px-3 py-0.5 align-middle text-xs font-semibold text-on-secondary-container">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              devices
            </span>
            blended learning
          </span>{' '}
          dengan alur yang jelas bagi Dosen, Mahasiswa, dan Admin.
        </h2>
      </div>

      {/* Bento grid — id="peran" menjadi target anchor nav "Peran". */}
      <div
        id="peran"
        className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
      >
        {BENTO_MAIN_CARDS.map((card) => (
          <BentoCardItem key={card.badge} card={card} />
        ))}

        {/* Kolom kanan: dua kartu bertumpuk; di tablet melebar 2 kolom. */}
        <div className="flex flex-col gap-4 md:col-span-2 md:grid md:grid-cols-2 lg:col-span-1 lg:flex">
          {BENTO_STACK_CARDS.map((card) => (
            <BentoCardItem key={card.badge} card={card} />
          ))}
        </div>
      </div>
    </section>
  );
}
