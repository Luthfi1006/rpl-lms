/**
 * routes/RequireRole.tsx
 *
 * Guard peran (Bab 3.5): rute dibungkus `RequireRole roles={['admin']}`;
 * peran tidak sesuai → `/403`. Navigasi sidebar dibangkitkan dari matriks
 * peran, bukan dari state UI yang dapat dimanipulasi.
 *
 * Catatan deep-link: bootstrap AuthProvider menyisipkan user placeholder
 * (role `mahasiswa`, id kosong) sesaat sebelum `GET /profile` selesai.
 * Tanpa perlakuan khusus, deep-link rute ber-guard (mis. roster penilaian
 * MVP 3) sempat ter-redirect ke /403 dan tidak kembali walau profil akhirnya
 * menunjukkan peran yang sesuai. User placeholder diperlakukan sebagai
 * masih `booting`.
 */

import { Navigate, Outlet } from 'react-router-dom';
import type { Role } from '../types/auth';
import { useAuthStore } from '../stores/authStore';

export function RequireRole({ roles }: { roles: Role[] }) {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.getCurrentRole());

  // `booting` juga mencakup user placeholder bootstrap (id kosong) agar
  // deep-link tidak salah diarahkan ke /403 sebelum profil termuat.
  const isBooting = status === 'booting' || !user || user.id === '';

  if (isBooting) {
    return (
      <div role="status" className="min-h-screen flex items-center justify-center bg-background">
        <p className="font-label-md text-label-md text-on-surface-variant">Memeriksa sesi…</p>
      </div>
    );
  }

  if (!roles.includes(role)) {
    return <Navigate to="/403" replace />;
  }

  return <Outlet />;
}
