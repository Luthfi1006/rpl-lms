/**
 * useKelasToast — notifikasi keberhasilan/kegagalan lokal halaman (MVP 2).
 *
 * Tidak menggantikan toast AppShell; menyediakan `role="status"`/`aria-live`
 * untuk pengumuman operasi kelas/materi/presensi.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export type NoticeVariant = 'success' | 'error' | 'info';

export interface Notice {
  id: number;
  variant: NoticeVariant;
  message: string;
}

export function useKelasToast(durationMs = 4000) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const idRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const dismiss = useCallback((id: number) => {
    setNotices((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const push = useCallback(
    (variant: NoticeVariant, message: string) => {
      const id = ++idRef.current;
      setNotices((prev) => [...prev, { id, variant, message }]);
      const timer = window.setTimeout(() => dismiss(id), durationMs);
      timersRef.current.push(timer);
      return id;
    },
    [dismiss, durationMs]
  );

  const notifySuccess = useCallback((message: string) => push('success', message), [push]);
  const notifyError = useCallback((message: string) => push('error', message), [push]);
  const notifyInfo = useCallback((message: string) => push('info', message), [push]);
  const clear = useCallback(() => setNotices([]), []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return { notices, notifySuccess, notifyError, notifyInfo, dismiss, clear };
}

export function NoticeStack({ notices, onDismiss }: { notices: Notice[]; onDismiss: (id: number) => void }) {
  if (notices.length === 0) return null;
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-3rem)]" aria-live="polite">
      {notices.map((n) => {
        const styles =
          n.variant === 'success'
            ? 'bg-success-soft text-success-ink border-success-border'
            : n.variant === 'error'
              ? 'bg-danger-soft text-danger-ink border-danger-border'
              : 'bg-info-soft text-info-ink border-info-border';
        const icon = n.variant === 'success' ? 'check_circle' : n.variant === 'error' ? 'error' : 'info';
        return (
          <div key={n.id} role="status" className={`flex items-start gap-2 rounded-xl border px-4 py-3 shadow-lg text-sm ${styles}`}>
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
            <span className="flex-1">{n.message}</span>
            <button type="button" aria-label="Tutup notifikasi" onClick={() => onDismiss(n.id)} className="opacity-70 hover:opacity-100">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
