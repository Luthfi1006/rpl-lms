/**
 * features/landing/components/FaqSection.tsx
 *
 * FAQ ringkas halaman publik (Fase 3). Memakai elemen native
 * <details>/<summary> — aksesibel dan berfungsi tanpa state tambahan.
 * Section memakai id="faq" — target anchor nav "FAQ" dan FAB bantuan.
 */

import { FAQ_ITEMS } from '../landingContent';

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-label="Pertanyaan umum"
      className="mx-auto w-full max-w-3xl px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28"
    >
      <div className="text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
          • FAQ
        </p>
        <h2 className="mt-3 text-display-section text-on-surface">Pertanyaan Umum</h2>
      </div>

      <div className="mt-8 flex flex-col gap-3">
        {FAQ_ITEMS.map((item) => (
          <details
            key={item.question}
            className="group rounded-2xl border border-outline-variant/30 bg-surface-container-low"
          >
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-5 py-3 text-sm font-semibold text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
              {item.question}
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[20px] text-on-surface-variant transition-transform group-open:rotate-180"
              >
                expand_more
              </span>
            </summary>
            <p className="px-5 pb-4 text-sm leading-relaxed text-on-surface-variant">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
