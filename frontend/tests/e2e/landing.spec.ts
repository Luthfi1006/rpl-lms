/**
 * tests/e2e/landing.spec.ts
 *
 * E2E landing page publik (Fase 5 — IMPLEMENTATION_PLAN landing §5):
 * - Struktur halaman & CTA menuju /login.
 * - Anchor nav berfungsi (#fitur, #alur-16-pertemuan, #peran, #faq).
 * - FAQ native <details> membuka/menutup.
 * - Responsif 375px: tanpa overflow horizontal, drawer mobile berfungsi.
 * - Showcase kartu dapat digulir horizontal.
 * - Dark mode toggle mengubah class <html>.
 * - Pengguna dengan sesi aktif di / dialihkan ke /dashboard (butuh backend
 *   + seed — pola sama dengan spec lain).
 *
 * Skenario anonim tidak memanggil API (landing statis); skenario sesi aktif
 * mengikuti prasyarat helpers/api.ts (backend :5000 + db:seed).
 */

import { test, expect } from '@playwright/test';
import { loginViaUi, MAHASISWA_IDENTIFIER } from './helpers/api';

test.describe('Landing page — pengguna anonim', () => {
  test('menampilkan hero, CTA Masuk, dan mengarahkan CTA Mulai Belajar ke /login', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { level: 1, name: /pembelajaran kampus terstruktur/i })
    ).toBeVisible();

    const cta = page.getByRole('link', { name: /mulai belajar/i });
    await expect(cta).toBeVisible();
    await cta.click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('seluruh tautan anchor nav melompat ke section target', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const anchors = [
      { label: 'Fitur Utama', hash: '#fitur' },
      { label: 'Alur Belajar', hash: '#alur-16-pertemuan' },
      { label: 'Peran', hash: '#peran' },
      { label: 'FAQ', hash: '#faq' },
    ];

    for (const { label, hash } of anchors) {
      await page.getByRole('link', { name: label, exact: true }).first().click();
      await expect(page).toHaveURL(new RegExp(`${hash}$`));
      const target = page.locator(hash);
      await expect(target).toBeInViewport();
    }
  });

  test('FAQ membuka dan menutup jawaban', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'FAQ', exact: true }).first().click();

    // Scope ke <details> spesifik: frasa serupa juga dipakai langkah alur belajar.
    const details = page
      .locator('details')
      .filter({ hasText: 'Kredensial apa yang bisa dipakai untuk masuk?' });
    const answer = details.locator('p');

    await expect(answer).toBeHidden();
    await details.locator('summary').click();
    await expect(answer).toBeVisible();
    await details.locator('summary').click();
    await expect(answer).toBeHidden();
  });

  test('showcase kartu dapat digulir horizontal hingga kartu terakhir', async ({ page }) => {
    await page.goto('/');

    const showcase = page.getByRole('region', { name: /pratinjau modul/i });
    await expect(showcase.getByText('Audit Trail')).toBeVisible();

    // Gulir container showcase hingga kartu terakhir terlihat penuh.
    await showcase.getByText('Audit Trail').scrollIntoViewIfNeeded();
    await expect(showcase.getByText('Audit Trail')).toBeInViewport();
  });

  test('pengalih tema mengubah class dark pada <html>', async ({ page }) => {
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).not.toHaveClass(/dark/);

    await page.getByRole('button', { name: /aktifkan mode gelap/i }).click();
    await expect(html).toHaveClass(/dark/);

    await page.getByRole('button', { name: /aktifkan mode cerah/i }).click();
    await expect(html).not.toHaveClass(/dark/);
  });
});

test.describe('Landing page — responsif 375px', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
  });

  test('tanpa overflow horizontal pada body', async ({ page }) => {
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
  });

  test('drawer mobile membuka, memuat navigasi, dan menutup via Escape', async ({ page }) => {
    const toggle = page.getByRole('button', { name: /buka menu navigasi/i });
    await toggle.click();

    await expect(
      page.getByRole('button', { name: /tutup menu navigasi/i })
    ).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('link', { name: 'Fitur Utama' }).last()).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('button', { name: /tutup menu navigasi/i })
    ).toBeHidden();
  });

  test('CTA hero dan kartu showcase tetap terlihat tanpa scroll horizontal', async ({ page }) => {
    await expect(page.getByRole('link', { name: /mulai belajar/i })).toBeVisible();
    await expect(
      page.getByRole('region', { name: /pratinjau modul/i }).getByText('16 Pertemuan')
    ).toBeVisible();
  });
});

test.describe('Landing page — pengguna dengan sesi aktif', () => {
  test('mengunjungi / saat login dialihkan langsung ke /dashboard', async ({ page }) => {
    // Butuh backend :5000 + `npm run db:seed` (pola sama dengan spec lain).
    await loginViaUi(page, MAHASISWA_IDENTIFIER);

    await page.goto('/');
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
