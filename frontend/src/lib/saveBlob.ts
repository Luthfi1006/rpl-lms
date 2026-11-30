/**
 * lib/saveBlob.ts
 *
 * Simpan blob unduhan (Bab 3.3 poin 8 IMPLEMENTATION_PLAN_MVP1_FRONTEND):
 * buat object URL sementara, klik anchor virtual, lalu cabut URL. Dipakai
 * bersama unduhan berkas soal tugas dan berkas jawaban submission.
 */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
