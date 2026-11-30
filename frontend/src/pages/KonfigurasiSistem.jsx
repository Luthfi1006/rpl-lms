/**
 * pages/KonfigurasiSistem.jsx
 *
 * Halaman-level wrapper untuk Konfigurasi Sistem E-Learning Kampus (Admin).
 * Menggunakan AppShell terpusat dengan RBAC enforcement.
 */
import KonfigurasiSistem from '../features/admin/KonfigurasiSistem';
import AppShell from '../components/AppShell';

export default function KonfigurasiSistemPage({ onRoleChange, activeNavPath, onNavChange, onNavigate }) {
  const handleNav = onNavChange || onNavigate;
  return (
    <AppShell
      activeRole="admin"
      onRoleChange={onRoleChange}
      activeNavPath={activeNavPath || "konfigurasi-sistem"}
      onNavChange={handleNav}
    >
      <KonfigurasiSistem onRoleChange={onRoleChange} onNavigate={handleNav} />
    </AppShell>
  );
}
