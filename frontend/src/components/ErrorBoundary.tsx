/**
 * components/ErrorBoundary.tsx
 *
 * Penangkap error render global (Fase 6, G-07). Bila sebuah komponen melempar
 * error saat render, pengguna melihat fallback yang dapat dioperasikan alih-alih
 * layar putih. Error dicatat ke console agar tetap terlihat saat pengembangan.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Tampilan kustom (opsional); default memakai fallback bawaan. */
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary] Komponen gagal dirender:', error, info.componentStack);
  }

  private handleRetry = (): void => {
    this.setState({ error: null });
  };

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-gutter">
        <div role="alert" className="w-full max-w-md text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-danger-soft flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl text-danger-ink" aria-hidden="true">
              report
            </span>
          </div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold">
            Terjadi kesalahan tak terduga
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-2">
            Halaman gagal ditampilkan. Anda dapat mencoba memuat ulang bagian ini atau kembali ke dasbor.
          </p>
          <details className="mt-4 text-left rounded-xl bg-surface-container-low border border-outline-variant/30 p-3">
            <summary className="cursor-pointer font-label-md text-label-md text-on-surface-variant">
              Detail teknis
            </summary>
            <pre className="mt-2 whitespace-pre-wrap break-words font-caption text-caption text-on-surface-variant">
              {error.message}
            </pre>
          </details>
          <div className="mt-space-lg flex flex-col sm:flex-row items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-outline px-4 py-2 font-label-md text-label-md text-primary hover:bg-primary/8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                refresh
              </span>
              Coba lagi
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 font-label-md text-label-md text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                restart_alt
              </span>
              Muat ulang aplikasi
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
