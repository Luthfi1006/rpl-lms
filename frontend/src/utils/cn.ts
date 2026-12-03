import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge bawaan tidak mengenal token desain sistem kustom proyek ini
 * (`label-sm`, `on-primary`, `body-md`, dst.). Semua utilitas `text-*` yang
 * tidak dikenalnya digolongkan ke SATU grup konflik yang sama, sehingga
 * `text-label-sm` (ukuran) yang muncul belakangan menghapus `text-on-primary`
 * (warna) — akibatnya label tombol `bg-primary` kehilangan warna kontrasnya
 * dan mewarisi warna teks biasa (gelap di mode cerah, terang di mode gelap).
 *
 * Solusi: daftarkan skala ukuran huruf kustom ke grup `font-size` agar
 * tailwind-merge memisahkan "ukuran" dari "warna" dengan benar. Warna kustom
 * (`on-primary` dll.) tidak perlu didaftarkan — sebagai nilai tak dikenal
 * mereka jatuh ke grup warna teks, dan tidak lagi bentrok dengan ukuran.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'display-hero',
            'display-hero-mobile',
            'headline-md',
            'headline-lg',
            'title-md',
            'title-lg',
            'body-sm',
            'body-md',
            'body-lg',
            'label-sm',
            'label-md',
            'caption',
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
