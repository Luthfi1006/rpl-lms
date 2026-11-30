/**
 * lib/serverTime.ts
 *
 * Sinkronisasi waktu server (Bab 3.7 rencana MVP 4): seluruh keputusan
 * buka/tutup/deadline dan countdown memakai `serverNow()`, BUKAN
 * `Date.now()` langsung, agar jam perangkat yang melenceng tidak
 * merusak label waktu & status.
 *
 * Offset dihitung dari `server_time` respons API (timeline mengirimnya
 * pada `meta.window.server_time`) dan disimpan pada state modul; query
 * cache TanStack memuat nilai terbaru setiap kali refetch terjadi.
 */

let offsetMs = 0;
let lastServerTimeIso: string | null = null;

/**
 * Simpan offset waktu server dari ISO timestamp respons.
 * Nilai `null`/invalid diabaikan agar offset terakhir tetap dipakai.
 */
export function syncServerTime(serverTimeIso: string | null | undefined): void {
  if (!serverTimeIso) return;
  const server = new Date(serverTimeIso);
  if (Number.isNaN(server.getTime())) return;
  offsetMs = server.getTime() - Date.now();
  lastServerTimeIso = serverTimeIso;
}

/** Offset (ms) yang harus ditambahkan ke waktu lokal agar = waktu server. */
export function getServerTimeOffsetMs(): number {
  return offsetMs;
}

/** ISO `server_time` terakhir yang tersinkron; `null` bila belum pernah. */
export function getLastServerTimeIso(): string | null {
  return lastServerTimeIso;
}

/** Waktu server terkoreksi offset sebagai `Date`. */
export function serverNow(): Date {
  return new Date(Date.now() + offsetMs);
}

/** Waktu server terkoreksi offset dalam milidetik epoch. */
export function serverNowMs(): number {
  return Date.now() + offsetMs;
}

/** Reset offset (dipakai test agar state tidak bocor antar kasus). */
export function resetServerTime(): void {
  offsetMs = 0;
  lastServerTimeIso = null;
}
