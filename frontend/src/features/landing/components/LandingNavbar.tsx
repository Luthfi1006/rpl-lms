/**
 * features/landing/components/LandingNavbar.tsx
 *
 * Navbar overlay landing page (landing_page_design.md §5 Seksi 1):
 * - Kiri: brand E-Learning Kampus + label RPL 2026.
 * - Tengah (desktop ≥ 768px): tautan anchor ke section landing.
 * - Kanan: pengalih tema bergaya hero + CTA pill "Masuk" → /login.
 *
 * Mobile (< 768px): navigasi diringkas menjadi drawer — dibuka tombol
 * hamburger 44×44px, ditutup via Escape, klik backdrop, atau setelah
 * memilih tautan. Scroll body dikunci selama drawer terbuka.
 *
 * Seluruh CTA statis menuju /login karena landing hanya dilihat pengguna
 * anonim (sesi aktif dialihkan PublicRootRoute ke /dashboard).
 */

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useThemeStore } from '../../../stores/themeStore';
import { LANDING_NAV_LINKS } from '../landingContent';
import { LandingLinkButton } from './LandingLinkButton';

/** Tombol pengalih tema bergaya hero (teks putih di atas gradasi biru). */
function HeroThemeToggle() {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';
  const label = isDark ? 'Aktifkan mode cerah' : 'Aktifkan mode gelap';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/40 text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
        {isDark ? 'light_mode' : 'dark_mode'}
      </span>
    </button>
  );
}

/** Kelas bersama tautan navbar desktop & drawer mobile. */
const NAV_LINK_CLASSES =
  'inline-flex min-h-[44px] items-center rounded-lg px-3 text-[13px] font-semibold uppercase tracking-[0.06em] text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

export function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const firstDrawerLinkRef = useRef<HTMLAnchorElement>(null);
  const everOpenedRef = useRef(false);

  // Escape menutup drawer mobile (navigasi keyboard).
  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  // Fokus pindah ke tautan pertama drawer saat terbuka (navigasi keyboard),
  // dan dikembalikan ke tombol hamburger saat drawer ditutup — hanya setelah
  // drawer pernah dibuka (bukan saat mount awal).
  useEffect(() => {
    if (menuOpen) {
      everOpenedRef.current = true;
      firstDrawerLinkRef.current?.focus();
      return;
    }
    if (everOpenedRef.current) {
      document.getElementById('landing-menu-toggle')?.focus();
    }
  }, [menuOpen]);

  // Kunci scroll body selama drawer terbuka agar latar tidak ikut menggulir.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="relative z-40">
      <nav
        aria-label="Navigasi utama"
        className="mx-auto flex w-full max-w-7xl items-center justify-between gap-space-sm px-4 py-4 sm:px-6 lg:px-8"
      >
        {/* Brand */}
        <Link
          to="/"
          onClick={closeMenu}
          className="flex min-h-[44px] items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white"
          >
            <span className="material-symbols-outlined text-[24px]">school</span>
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-[15px] font-bold tracking-tight text-white">
              E-Learning Kampus
            </span>
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/85">
              RPL 2026
            </span>
          </span>
        </Link>

        {/* Tautan anchor — tampil mulai breakpoint md (768px). */}
        <ul className="hidden items-center gap-1 md:flex">
          {LANDING_NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href} className={NAV_LINK_CLASSES}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-space-sm">
          <HeroThemeToggle />
          <LandingLinkButton
            to="/login"
            icon={
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            }
            className="px-5"
          >
            Masuk
          </LandingLinkButton>

          {/* Hamburger drawer — hanya di bawah md (375px). */}
          <button
            type="button"
            id="landing-menu-toggle"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:hidden"
          >
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              {menuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </nav>

      {/* Drawer mobile: backdrop + panel di bawah navbar. */}
      {menuOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={closeMenu}
            className="fixed inset-0 z-30 bg-overlay backdrop-blur-sm md:hidden"
          />
          <div
            id="landing-mobile-menu"
            className="absolute inset-x-0 top-full z-40 border-t border-white/15 bg-landing-hero-start/95 px-4 pb-4 pt-2 backdrop-blur-md md:hidden"
          >
            <ul className="flex flex-col">
              {LANDING_NAV_LINKS.map((link, index) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={closeMenu}
                    ref={index === 0 ? firstDrawerLinkRef : undefined}
                    className={NAV_LINK_CLASSES}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <LandingLinkButton
              to="/login"
              onClick={closeMenu}
              icon={
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              }
              className="mt-3 w-full"
            >
              Masuk
            </LandingLinkButton>
          </div>
        </>
      )}
    </header>
  );
}
