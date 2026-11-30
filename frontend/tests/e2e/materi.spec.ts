/**
 * tests/e2e/materi.spec.ts
 *
 * E2E MVP 2 Fase 3 — Distribusi Materi (IMPLEMENTATION_PLAN_MVP2_FRONTEND Bab 7):
 * "Dosen upload materi → mahasiswa unduh" terhadap backend nyata, diperluas
 * dengan penyuntingan + penghapusan (CRUD penuh) agar sekalian membereskan
 * state sehingga test dapat diulang pada database yang sama.
 *
 * Butuh: backend (:5000, ter-seed) + frontend dev server (:5173).
 */
import { test, expect } from '@playwright/test';
import {
  DOSEN_IDENTIFIER,
  MAHASISWA_IDENTIFIER,
  apiLogin,
  deleteMaterialsTitled,
  findDosenClassId,
  getMeetingIdByNumber,
  loginViaUi,
} from './helpers/api';

const E2E_TITLE = 'E2E Modul Uji Materi';
const E2E_TITLE_EDITED = 'E2E Modul Uji Materi (Revisi)';
const FILE_NAME = 'e2e-materi.pdf';
/** PDF minimal yang valid cukup sebagai berkas uji (validasi backend per ekstensi/ukuran). */
const PDF_BYTES = Buffer.from('%PDF-1.4\n%E2E materi uji Playwright — E-Learning Kampus\n', 'utf8');

let classId = '';
let meetingId = '';

test.beforeAll(async ({ request }) => {
  const dosen = await apiLogin(request, DOSEN_IDENTIFIER);
  classId = await findDosenClassId(request, dosen.accessToken);
  meetingId = await getMeetingIdByNumber(request, dosen.accessToken, classId, 2);
  // Bersihkan materi sisa run sebelumnya agar daftar deterministik.
  await deleteMaterialsTitled(request, dosen.accessToken, meetingId, 'E2E ');
});

test('dosen mengunggah materi → mahasiswa mengunduh → dosen menyunting & menghapus', async ({ browser }) => {
  test.setTimeout(120_000);

  // ------------------------------------------------------------------ Dosen
  const dosenContext = await browser.newContext();
  const dosenPage = await dosenContext.newPage();
  await loginViaUi(dosenPage, DOSEN_IDENTIFIER);
  await dosenPage.goto(`/classes/${classId}/meetings/${meetingId}`);
  await expect(dosenPage.getByRole('heading', { name: 'Pertemuan 2', exact: true })).toBeVisible();

  await test.step('dosen mengunggah materi (judul + berkas PDF)', async () => {
    await dosenPage.getByRole('button', { name: 'Unggah Materi' }).click();
    const dialog = dosenPage.getByRole('dialog');
    await dialog.locator('#material-title').fill(E2E_TITLE);
    await dialog.locator('#material-description').fill('Materi hasil uji E2E Playwright');
    await dialog.locator('input[type="file"]').setInputFiles({
      name: FILE_NAME,
      mimeType: 'application/pdf',
      buffer: PDF_BYTES,
    });
    await dialog.getByRole('button', { name: 'Unggah Materi' }).click();
    await expect(dosenPage.getByText('Materi berhasil diunggah.')).toBeVisible();
    await expect(dosenPage.getByText(E2E_TITLE, { exact: true })).toBeVisible();
  });

  // -------------------------------------------------------------- Mahasiswa
  const mhsContext = await browser.newContext();
  const mhsPage = await mhsContext.newPage();
  await loginViaUi(mhsPage, MAHASISWA_IDENTIFIER);
  // Deep-link langsung ke detail pertemuan (rute MVP 2).
  await mhsPage.goto(`/classes/${classId}/meetings/${meetingId}`);

  await test.step('mahasiswa mengunduh berkas terautentikasi (blob + Content-Disposition)', async () => {
    const row = mhsPage.locator('div.rounded-xl.border').filter({ hasText: E2E_TITLE });
    await expect(row).toBeVisible();
    // Mahasiswa tidak melihat aksi sunting/hapus.
    await expect(row.getByRole('button', { name: `Edit materi ${E2E_TITLE}` })).toBeHidden();
    await expect(row.getByRole('button', { name: `Hapus materi ${E2E_TITLE}` })).toBeHidden();

    const downloadPromise = mhsPage.waitForEvent('download');
    await row.getByRole('button', { name: 'Unduh Berkas' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(FILE_NAME);
    await expect(mhsPage.getByText(`Mengunduh "${FILE_NAME}".`)).toBeVisible();
  });

  // -------------------------------------------------- Dosen: sunting & hapus
  await test.step('dosen menyunting judul materi', async () => {
    await dosenPage.getByRole('button', { name: `Edit materi ${E2E_TITLE}` }).click();
    const editDialog = dosenPage.getByRole('dialog');
    await editDialog.getByLabel('Judul Materi').fill(E2E_TITLE_EDITED);
    await editDialog.getByRole('button', { name: 'Simpan Perubahan' }).click();
    await expect(dosenPage.getByText('Materi berhasil diperbarui.')).toBeVisible();
    await expect(dosenPage.getByText(E2E_TITLE_EDITED, { exact: true })).toBeVisible();
  });

  await test.step('dosen menghapus materi dengan konfirmasi destruktif', async () => {
    await dosenPage.getByRole('button', { name: `Hapus materi ${E2E_TITLE_EDITED}` }).click();
    await dosenPage.getByRole('button', { name: 'Ya, Hapus Materi' }).click();
    await expect(dosenPage.getByText('Materi berhasil dihapus.')).toBeVisible();
    await expect(dosenPage.getByText(E2E_TITLE_EDITED, { exact: true })).toBeHidden();
  });

  await dosenContext.close();
  await mhsContext.close();
});
