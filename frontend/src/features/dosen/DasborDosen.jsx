/**
 * features/dosen/DasborDosen.jsx
 *
 * FASE 3: Dasbor Dosen kini memakai `GET /api/dashboard` (role `dosen`).
 * Komponen implementasi resmi ada di `features/dashboard/DosenDashboard.tsx`.
 *
 * Diubah dari versi lama yang memanggil endpoint `/api/dosen/*` yang TIDAK
 * ada di backend (`dosenApi`) dan memakai **data fallback palsu**. Fallback
 * palsu dihapus; **tidak membuat komponen duplikat** — re-export saja.
 *
 * File tidak dihapus demi kompatibilitas; halaman `/dashboard` memakai
 * `DosenDashboard` secara langsung (lihat routes/index.tsx).
 */
export { default } from '../dashboard/DosenDashboard';
