/**
 * routes/ErrorPages.tsx
 *
 * Halaman status HTTP (Fase 6): 401, 403, 404, dan 500. Dipakai langsung oleh
 * router dan oleh guard peran. Semua halaman punya struktur yang sama
 * (ikon, judul, penjelasan, aksi) dan tetap dapat dioperasikan dengan keyboard.
 */

import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';

interface StatusPageProps {
  code: number;
  title: string;
  description: string;
  icon: string;
  /** Kelas warna ikon (token tema). */
  tone?: 'neutral' | 'danger' | 'warning';
  actions?: ReactNode;
}

const toneClasses: Record<NonNullable<StatusPageProps['tone']>, string> = {
  neutral: 'bg-surface-container-high text-on-surface-variant',
  danger: 'bg-error-container text-on-error-container',
  warning: 'bg-warning-soft text-warning-ink',
};

export function StatusPage({ code, title, description, icon, tone = 'neutral', actions }: StatusPageProps) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-gutter">
      <main role="main" className="text-center max-w-md">
        <div
          className={`w-16 h-16 mx-auto mb-4 rounded-xl flex items-center justify-center ${toneClasses[tone]}`}
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-3xl">{icon}</span>
        </div>
        <h1 className="mt-1 font-headline-lg text-headline-lg text-on-surface font-bold">
          {code} — {title}
        </h1>
        <p className="font-body-md text-body-md text-on-surface-variant mt-2">{description}</p>
        <div className="mt-space-lg flex flex-col sm:flex-row items-center justify-center gap-2">{actions}</div>
      </main>
    </div>
  );
}

function PrimaryLink({ to, children, icon }: { to: string; children: ReactNode; icon: string }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-primary text-on-primary px-4 py-2 font-label-md text-label-md hover:bg-primary-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
        {icon}
      </span>
      {children}
    </button>
  );
}

function SecondaryLink({ to, children }: { to: string; children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-outline px-4 py-2 font-label-md text-label-md text-primary hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {children}
    </button>
  );
}

function useHomeTarget(): string {
  return useAuthStore((s) => (s.status === 'authenticated' ? '/dashboard' : '/login'));
}

export function UnauthorizedPage() {
  return (
    <StatusPage
      code={401}
      title="Autentikasi Diperlukan"
      description="Sesi Anda belum aktif atau sudah berakhir. Silakan masuk untuk melanjutkan."
      icon="lock_person"
      tone="warning"
      actions={<PrimaryLink to="/login" icon="login">Masuk</PrimaryLink>}
    />
  );
}

export function ForbiddenPage() {
  const target = useHomeTarget();
  return (
    <StatusPage
      code={403}
      title="Akses Ditolak"
      description="Anda tidak memiliki izin untuk membuka halaman ini."
      icon="lock"
      tone="danger"
      actions={
        <>
          <PrimaryLink to={target} icon="arrow_back">Kembali</PrimaryLink>
          <SecondaryLink to="/login">Ganti Akun</SecondaryLink>
        </>
      }
    />
  );
}

export function NotFoundPage() {
  const target = useHomeTarget();
  return (
    <StatusPage
      code={404}
      title="Halaman Tidak Ditemukan"
      description="Alamat yang Anda tuju tidak tersedia atau telah dipindahkan."
      icon="explore_off"
      actions={<PrimaryLink to={target} icon="arrow_back">Kembali</PrimaryLink>}
    />
  );
}

export function ServerErrorPage() {
  const target = useHomeTarget();
  return (
    <StatusPage
      code={500}
      title="Kesalahan Server"
      description="Terjadi gangguan pada server. Silakan coba lagi beberapa saat lagi."
      icon="report"
      tone="danger"
      actions={
        <>
          <PrimaryLink to={target} icon="arrow_back">Kembali</PrimaryLink>
          <SecondaryLink to="/login">Masuk Kembali</SecondaryLink>
        </>
      }
    />
  );
}
