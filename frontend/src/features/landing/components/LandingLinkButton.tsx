/**
 * features/landing/components/LandingLinkButton.tsx
 *
 * Tautan bergaya tombol untuk landing page. Memakai <Link> untuk rute
 * internal dan <a> untuk anchor in-page agar semantik HTML tetap benar.
 *
 * Varian `primary` (pill putih solid) dan `ghost` (outline transparan)
 * mengikuti referensi hero landing_page_design.md §2.2 — keduanya dirancang
 * di atas latar gradasi biru hero dengan target sentuh minimal 44px.
 */

import type { ReactNode, MouseEventHandler } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../../utils/cn';

export type LandingLinkVariant = 'primary' | 'ghost';

const variantClasses: Record<LandingLinkVariant, string> = {
  primary: 'bg-white text-landing-dark shadow-sm hover:bg-white/90',
  ghost: 'border border-white/70 text-white hover:bg-white/10',
};

export interface LandingLinkButtonProps {
  /** Rute internal — memakai <Link> React Router. */
  to?: string;
  /** Anchor in-page (mis. "#fitur") — memakai <a>. */
  href?: string;
  variant?: LandingLinkVariant;
  icon?: ReactNode;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  className?: string;
  children: ReactNode;
}

export function LandingLinkButton({
  to,
  href,
  variant = 'primary',
  icon,
  onClick,
  className,
  children,
}: LandingLinkButtonProps) {
  const classes = cn(
    'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
    variantClasses[variant],
    className
  );

  if (to) {
    return (
      <Link to={to} onClick={onClick} className={classes}>
        {icon}
        {children}
      </Link>
    );
  }

  return (
    <a href={href} onClick={onClick} className={classes}>
      {icon}
      {children}
    </a>
  );
}
