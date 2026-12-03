/**
 * features/landing/components/LandingFooter.tsx
 *
 * Footer landing page (Fase 3, landing_page_design.md §5 Seksi 5):
 * - Kolom brand + tagline.
 * - Navigasi footer: Masuk (/login) + anchor section.
 * - Informasi tim.
 * - Baris hak cipta.
 *
 * Tidak menautkan /dashboard karena footer hanya dilihat pengguna anonim.
 */

import { Link } from 'react-router-dom';

const FOOTER_LINK_CLASSES =
  'inline-flex min-h-[44px] items-center gap-1.5 text-sm text-on-surface-variant transition-colors hover:text-on-surface hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-0';

export function LandingFooter() {
  return (
    <footer className="border-t border-outline-variant/30 bg-surface">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {/* Brand + tagline */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-container text-on-primary-container"
              >
                <span className="material-symbols-outlined text-[24px]">school</span>
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-[15px] font-bold tracking-tight text-on-surface">
                  E-Learning Kampus
                </span>
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-on-surface-variant">
                  RPL 2026
                </span>
              </span>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-on-surface-variant">
              Sistem pembelajaran daring untuk perkuliahan dan blended learning
              dengan 16 pertemuan terstruktur, presensi digital, dan
              gatekeeping UTS/UAS.
            </p>
          </div>

          {/* Navigasi footer */}
          <nav aria-label="Tautan footer">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
              Navigasi
            </h2>
            <ul className="mt-2 flex flex-col">
              <li>
                <Link to="/login" className={FOOTER_LINK_CLASSES}>
                  Masuk ke LMS
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </li>
              <li>
                <a href="#fitur" className={FOOTER_LINK_CLASSES}>
                  Fitur Utama
                </a>
              </li>
              <li>
                <a href="#alur-16-pertemuan" className={FOOTER_LINK_CLASSES}>
                  Alur Belajar
                </a>
              </li>
              <li>
                <a href="#faq" className={FOOTER_LINK_CLASSES}>
                  FAQ
                </a>
              </li>
            </ul>
          </nav>

          {/* Informasi tim */}
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
              Informasi
            </h2>
            <ul className="mt-2 flex flex-col gap-1 text-sm text-on-surface-variant">
              <li>Team Membangun Negeri — RPL 2026</li>
              <li>Sistem Pembelajaran Daring (LMS) Kampus</li>
              <li>3 peran: Admin, Dosen, Mahasiswa</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-outline-variant/30 pt-4">
          <p className="text-center text-xs text-on-surface-variant sm:text-left">
            © 2026 Team Membangun Negeri — RPL 2026. Seluruh hak cipta.
          </p>
        </div>
      </div>
    </footer>
  );
}
