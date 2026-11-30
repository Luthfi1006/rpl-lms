/**
 * tests/e2e/admin.spec.ts
 *
 * Fase 6 — skenario E2E admin MVP 1 penuh terhadap backend nyata:
 * login → dasbor → CRUD pengguna → direct enrollment → jejak audit.
 *
 * Prasyarat (lihat tests/e2e/helpers/api.ts):
 *   cd backend  && npm run db:seed (sekali) && npm run dev   → http://localhost:5000
 *   cd frontend && npm run dev                               → http://localhost:5173
 *   cd frontend && npm run test:e2e
 *
 * Skenario idempoten: akun E2E memakai sufiks timestamp dan langsung
 * didaftarkan ke kelas pada run yang sama, sehingga tidak menghabiskan
 * kandidat "mahasiswa tersedia" milik data seed.
 */

import { test, expect } from '@playwright/test';
import { ADMIN_IDENTIFIER, loginViaUi } from './helpers/api';

test.describe('Admin MVP 1 — alur utama', () => {
  test.setTimeout(180_000);

  test('login → dasbor → CRUD pengguna → enrollment → audit', async ({ page }) => {
    const suffix = Date.now().toString().slice(-8);
    const username = `e2e${suffix}`;
    const email = `${username}@kampus.ac.id`;
    const editedEmail = `${username}.edit@kampus.ac.id`;
    const fullName = 'Pengguna E2E Otomatis';
    const nim = `E2E${suffix}`;

    // ---------------------------------------------------------------
    // 1. Login & dasbor admin
    // ---------------------------------------------------------------
    await loginViaUi(page, ADMIN_IDENTIFIER);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /metrik/i })).toBeVisible();

    // ---------------------------------------------------------------
    // 2. Manajemen Pengguna — tambah akun mahasiswa
    // ---------------------------------------------------------------
    await page.getByRole('link', { name: 'Manajemen Pengguna' }).click();
    await expect(page).toHaveURL(/\/admin\/users/);
    await expect(page.getByRole('heading', { name: /manajemen pengguna/i })).toBeVisible();

    await page.getByRole('button', { name: /tambah pengguna/i }).first().click();
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Nama Lengkap').fill(fullName);
    await page.getByLabel('Kata Sandi Awal').fill('RahasiaE2E2026!');
    await page.getByLabel('NIM').fill(nim);
    await page.getByLabel('Program Studi').fill('Teknik Informatika');
    await page.getByLabel('Tahun Angkatan').fill('2026');
    await page.getByRole('button', { name: 'Simpan Pengguna' }).click();

    await expect(page.getByRole('row').filter({ hasText: username })).toBeVisible({
      timeout: 15_000,
    });

    // Ubah data akun (PUT /admin/users/:id)
    await page.getByRole('row').filter({ hasText: username }).getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Email').fill(editedEmail);
    await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });

    // ---------------------------------------------------------------
    // 3. Direct Enrollment — daftarkan akun E2E ke kelas pertama
    // ---------------------------------------------------------------
    await page.getByRole('link', { name: 'Direct Enrollment' }).click();
    await expect(page).toHaveURL(/\/admin\/enrollments/);
    await expect(page.getByRole('heading', { name: /direct enrollment/i })).toBeVisible();
    await expect(page.getByText(/kapasitas rombel/i)).toBeVisible();

    const availablePanel = page.locator('section').filter({ hasText: 'Mahasiswa Tersedia' });
    await availablePanel.getByLabel('Cari mahasiswa tersedia').fill(nim);
    await availablePanel.getByRole('button', { name: 'Cari' }).click();

    const candidateRow = availablePanel.getByRole('row').filter({ hasText: fullName });
    await expect(candidateRow).toBeVisible({ timeout: 15_000 });
    await candidateRow.getByRole('checkbox').check();

    await page.getByRole('button', { name: /daftarkan terpilih/i }).click();
    await expect(page.getByText(/berhasil didaftarkan/i)).toBeVisible({ timeout: 20_000 });

    // ---------------------------------------------------------------
    // 4. Jejak Audit — filter ENROLL_STUDENT dan buka diff
    // ---------------------------------------------------------------
    await page.getByRole('link', { name: 'Jejak Audit' }).click();
    await expect(page).toHaveURL(/\/admin\/audit-logs/);
    await expect(page.getByRole('heading', { name: /jejak audit/i })).toBeVisible();

    await page.getByLabel('Tipe aksi').selectOption('ENROLL_STUDENT');
    await page.getByRole('button', { name: 'Terapkan' }).click();

    const auditRow = page.getByRole('row').filter({ hasText: /Enroll Student/i }).first();
    await expect(auditRow).toBeVisible({ timeout: 20_000 });
    await auditRow.getByRole('button', { name: /lihat detail audit/i }).click();
    await expect(page.getByRole('dialog', { name: /inspeksi perubahan data/i })).toBeVisible();
    await page.keyboard.press('Escape');

    // ---------------------------------------------------------------
    // 5. Kembali ke Manajemen Pengguna — ubah status akun
    // ---------------------------------------------------------------
    await page.getByRole('link', { name: 'Manajemen Pengguna' }).click();
    const row = page.getByRole('row').filter({ hasText: username });
    await expect(row).toBeVisible({ timeout: 15_000 });
    await row.getByRole('button', { name: 'Status' }).click();
    await page.getByLabel('Pilih Status Baru').selectOption('INACTIVE');
    await page.getByRole('button', { name: 'Perbarui Status' }).click();
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });

    await expect(
      page.getByRole('row').filter({ hasText: username }).getByText('Nonaktif')
    ).toBeVisible();
  });
});
