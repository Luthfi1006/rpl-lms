/**
 * features/landing/components/FlowSection.tsx
 *
 * Ringkasan alur penggunaan LMS dalam 4 langkah bernomor
 * (landing_page_design.md §5 Seksi 5). Section memakai
 * id="alur-16-pertemuan" — target anchor nav "Alur Belajar".
 *
 * Responsif: 1 kolom mobile → 2 kolom tablet → 4 kolom desktop.
 */

import { FLOW_STEPS } from '../landingContent';

export function FlowSection() {
  return (
    <section
      id="alur-16-pertemuan"
      aria-label="Alur belajar 16 pertemuan"
      className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24"
    >
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
          • Alur Belajar
        </p>
        <h2 className="mt-3 text-display-section text-on-surface">
          Satu Semester, Empat Langkah
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-on-surface-variant sm:text-base">
          Dari masuk hingga rekap nilai — seluruh siklus perkuliahan berjalan
          dalam 16 pertemuan terstruktur per kelas.
        </p>
      </div>

      {/* <ol> agar urutan langkah tersirat secara semantik. */}
      <ol className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FLOW_STEPS.map((step, index) => (
          <li key={step.title}>
            <article className="flex h-full flex-col gap-3 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-6">
              <div className="flex items-center justify-between">
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-container text-on-primary-container"
                >
                  <span className="material-symbols-outlined text-[22px]">{step.icon}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="text-2xl font-bold tabular-nums text-outline-variant/60"
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <h3 className="text-base font-semibold tracking-tight text-on-surface">
                {step.title}
              </h3>
              <p className="text-sm leading-relaxed text-on-surface-variant">
                {step.description}
              </p>
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}
