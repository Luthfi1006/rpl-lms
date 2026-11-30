import { render } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { useAuthStore } from '@/stores/authStore';
import type { Role } from '@/types/auth';

export function seedSession(role: Role) {
  // HANYA seed store; tanpa refresh token di sessionStorage → AuthProvider tidak
  // menimpa sesi saat bootstrap (setStatus('anonymous') tidak membersihkan user).
  useAuthStore.setState({
    user: { id: `u-${role}`, username: role, email: `${role}@kampus.ac.id`, role, name: role },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

export function renderRoute(ui: React.ReactElement, initialEntry = '/') {
  return render(<AppProviders><MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter></AppProviders>);
}

export function renderWithRoutes(routes: Array<{ path: string; element: React.ReactElement }>, initialEntry: string, role: Role = 'mahasiswa') {
  seedSession(role);
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          {routes.map((r) => <Route key={r.path} path={r.path} element={r.element} />)}
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

export { queryClient };
