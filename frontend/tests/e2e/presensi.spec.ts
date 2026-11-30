/**
 * tests/e2e/presensi.spec.ts
 *
 * E2E MVP 2 Fase 4 — Presensi Digital (IMPLEMENTATION_PLAN_MVP2_FRONTEND Bab 7):
 * "Dosen buka sesi → mahasiswa check-in → dosen koreksi → dosen tutup & ALPA
 * otomatis" terhadap backend nyata.
 *
 * Pertemuan dipilih otomatis oleh `findCleanMeetingForAttendance` (P-3..P-15
 * yang belum memiliki rekaman mahasiswa seed) sehingga test dapat diulang
 * pada database yang sama; setiap run memakai satu pertemuan bersih.
 *
 * Butuh: backend (:5000, ter-seed) + frontend dev server (:5173).
 */
import { test, expect } from '@playwright/test';
import {
  DOSEN_IDENTIFIER,
  MAHASISWA_IDENTIFIER,
  apiLogin,
  ensureMahasiswaEnrolled,
  findCleanMeetingForAttendance,
  findDosenClassId,
  loginViaUi,
} from './helpers/api';

let classId = '';
let meetingId = '';
let meetingNumber = 0;

test.beforeAll(async ({ request }) => {
  const dosen = await apiLogin(request, DOSEN_IDENTIFIER);
  classId = await findDosenClassId(request, dosen.accessToken);
  const clean = await findCleanMeetingForAttendance(request, dosen.accessToken, classId);
  meetingId = clean.meetingId;
  meetingNumber = clean.meetingNumber;
  await ensureMahasiswaEnrolled(request, classId);
});

test('dosen membuka sesi → mahasiswa check-in → dosen mengoreksi → sesi ditutup', async ({ browser }) => {
  test.setTimeout(180_000);
  const meetingUrl = `/classes/${classId}/meetings/${meetingId}`;

  // ------------------------------------------------- Dosen: buka sesi presensi
  const dosenContext = await browser.newContext();
  const dosenPage = await dosenContext.newPage();
  await loginViaUi(dosenPage, DOSEN_IDENTIFIER);
  await dosenPage.goto(meetingUrl);
  await expect(dosenPage.getByRole('heading', { name: `Pertemuan ${meetingNumber}`, exact: true })).toBeVisible();

  const panel = dosenPage.getByRole('region', { name: `Kontrol Presensi Pertemuan ${meetingNumber}` });
  await test.step('dosen membuka sesi (atau membuka ulang sesi tertutup)', async () => {
    const reopenButton = panel.getByRole('button', { name: 'Buka Ulang Sesi' });
    if (await reopenButton.isVisible().catch(() => false)) {
      await reopenButton.click();
      await dosenPage.getByRole('button', { name: 'Buka Ulang', exact: true }).click();
    } else {
      await panel.getByRole('button', { name: 'Buka Sesi Presensi' }).click();
    }
    await expect(panel.getByText('Sesi Presensi Aktif')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Tutup Sesi Presensi' })).toBeVisible();
  });

  // ---------------------------------------------------- Mahasiswa: check-in
  const mhsContext = await browser.newContext();
  const mhsPage = await mhsContext.newPage();
  await loginViaUi(mhsPage, MAHASISWA_IDENTIFIER);
  await mhsPage.goto(meetingUrl);

  await test.step('mahasiswa check-in saat sesi OPEN dan melihat status HADIR', async () => {
    const checkInButton = mhsPage.getByRole('button', { name: 'Isi Kehadiran Sekarang' });
    await expect(checkInButton).toBeVisible();
    await checkInButton.click();
    await expect(mhsPage.getByText('Kehadiran Anda tercatat HADIR.')).toBeVisible();
    await expect(mhsPage.getByRole('button', { name: 'Kehadiran Sudah Tercatat' })).toBeVisible();
    const presensiCard = mhsPage.getByRole('region', { name: `Presensi Pertemuan ${meetingNumber}` });
    await expect(presensiCard.getByText('HADIR').first()).toBeVisible();
    // Check-in ganda tidak dimungkinkan UI: tombol kembali disabled.
    await expect(mhsPage.getByRole('button', { name: 'Isi Kehadiran Sekarang' })).toBeHidden();
  });

  // --------------------------------- Dosen: koreksi status + catatan, tutup sesi
  await test.step('dosen melihat rekaman dan mengoreksi status menjadi IZIN', async () => {
    await dosenPage.reload(); // muat ulang agar tabel rekaman menampilkan check-in terbaru
    await dosenPage.getByLabel('Cari mahasiswa').fill(MAHASISWA_IDENTIFIER);
    const row = dosenPage.locator('tbody tr').filter({ hasText: MAHASISWA_IDENTIFIER });
    await expect(row).toBeVisible();
    await expect(row).toContainText('HADIR');

    await row.getByRole('button', { name: 'Koreksi' }).click();
    const dialog = dosenPage.getByRole('dialog');
    await dialog.locator('input[name="status"][value="IZIN"]').check();
    await dialog.locator('#correction-notes').fill('E2E: izin dengan surat dokter');
    await dialog.getByRole('button', { name: 'Simpan Koreksi' }).click();
    await expect(dosenPage.getByText('Koreksi kehadiran disimpan.')).toBeVisible();
    await expect(row).toContainText('IZIN');
    await expect(row).toContainText('E2E: izin dengan surat dokter');
  });

  await test.step('dosen menutup sesi; koreksi manual dipertahankan', async () => {
    await panel.getByRole('button', { name: 'Tutup Sesi Presensi' }).click();
    await dosenPage.getByRole('button', { name: 'Ya, Tutup Sesi' }).click();
    await expect(dosenPage.getByText('Sesi presensi ditutup. Mahasiswa yang belum check-in dicatat ALPA.')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Tutup Sesi Presensi' })).toBeHidden();
    await expect(panel.getByRole('button', { name: 'Buka Ulang Sesi' })).toBeVisible();

    const row = dosenPage.locator('tbody tr').filter({ hasText: MAHASISWA_IDENTIFIER });
    await expect(row).toContainText('IZIN');
  });

  await dosenContext.close();
  await mhsContext.close();
});
