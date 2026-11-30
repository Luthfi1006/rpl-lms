/**
 * components/ui/Modal.tsx
 *
 * Dialog modal UI kit terpusat: scrim, Escape untuk menutup, fokus terjebak
 * pada konten, dan atribut ARIA dialog.
 */

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/cn';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Cegah penutupan via scrim/Escape (untuk aksi destruktif bertahap). */
  dismissable?: boolean;
  className?: string;
}

export function Modal({ open, onClose, title, children, footer, dismissable = true, className }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;

    const previouslyFocused = document.activeElement as HTMLElement | null;

    // Pindahkan fokus ke panel jika fokus belum berada di dalam dialog
    if (panelRef.current && !panelRef.current.contains(document.activeElement)) {
      panelRef.current.focus();
    }

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = overflow;
      // Kembalikan fokus ke pemicu dialog agar alur keyboard tetap runtut.
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  // Escape & focus trap keyboard — dipisah agar cleanup fokus tidak berjalan
  // setiap render ketika pengguna mengetik di dalam dialog.
  useEffect(() => {
    if (!open) return undefined;

    const focusableSelector =
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const getFocusable = (): HTMLElement[] => {
      const panel = panelRef.current;
      if (!panel) return [];
      return Array.from(panel.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) => element.offsetParent !== null || element === document.activeElement
      );
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissable) {
        onClose();
        return;
      }
      // Focus trap: Tab/Shift+Tab berputar di dalam dialog agar pengguna
      // keyboard tidak keluar ke konten di belakang scrim.
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        panelRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, dismissable, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-sm"
      onClick={() => dismissable && onClose()}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className={cn(
          'w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-surface-container-high shadow-2xl border border-outline-variant/20',
          'focus:outline-2 focus:outline-primary',
          className
        )}
      >
        {title && (
          <div className="flex items-center justify-between px-space-lg pt-space-lg">
            <h2 className="font-headline-md text-headline-md text-on-surface font-semibold">{title}</h2>
            {dismissable && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            )}
          </div>
        )}
        <div className="px-space-lg py-space-md font-body-md text-body-md text-on-surface-variant">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-space-lg pb-space-lg">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
