/**
 * features/landing/components/HelpFab.tsx
 *
 * Floating Action Button bantuan di pojok kanan bawah landing page
 * (DESIGN_SYSTEM.md §4.1-E): latar hijau emerald token `success-solid`,
 * ikon support, mengarah ke section FAQ (#faq) — satu-satunya kanal
 * bantuan yang benar-benar ada, tanpa tautan email fiktif.
 */

export function HelpFab() {
  return (
    <a
      href="#faq"
      aria-label="Pusat bantuan (FAQ)"
      title="Pusat bantuan (FAQ)"
      className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-success-solid text-white shadow-xl transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-success-solid"
    >
      <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
        support_agent
      </span>
    </a>
  );
}
