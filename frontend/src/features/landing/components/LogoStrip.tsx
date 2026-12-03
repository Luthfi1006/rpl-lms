/**
 * features/landing/components/LogoStrip.tsx
 *
 * Logo strip di bawah hero (landing_page_design.md §5 Seksi 3): identitas
 * mata kuliah & ekosistem pembelajaran dalam ikon monokrom/netral di atas
 * latar surface bersih — selaras data seeder, bukan logo mitra eksternal.
 *
 * Mobile: item wrap rapi (tanpa overflow); desktop: satu baris terpusat.
 */

import { LOGO_STRIP_ITEMS } from '../landingContent';

export function LogoStrip() {
  return (
    <section
      aria-label="Mata kuliah dan ekosistem pembelajaran"
      className="border-y border-outline-variant/30 bg-surface"
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:gap-x-12">
          {LOGO_STRIP_ITEMS.map((item) => (
            <li
              key={item.label}
              /* Warna penuh (bukan /70): teks-sm butuh kontras 4.5:1 —
               * on-surface-variant penuh = 7.5:1 di atas surface (audit Fase 4). */
              className="flex items-center gap-2 text-on-surface-variant"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {item.icon}
              </span>
              <span className="text-sm font-semibold tracking-tight">{item.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
