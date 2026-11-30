/**
 * App.tsx
 *
 * Akar aplikasi (Bab 5): ErrorBoundary global → provider global (QueryClient +
 * Auth) → BrowserRouter → pohon rute dari routes/index.tsx.
 * `AppRoutes` diekspor terpisah agar mudah diuji dengan MemoryRouter.
 */

import { BrowserRouter } from 'react-router-dom';
import { AppProviders } from './providers/AppProviders';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppRoutes } from './routes';

export default function App() {
  return (
    <ErrorBoundary>
      <AppProviders>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppProviders>
    </ErrorBoundary>
  );
}
