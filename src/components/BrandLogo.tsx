import React from 'react';
import { SiteSettings } from '../types';

interface BrandLogoProps {
  settings: SiteSettings;
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  settings,
  variant = 'light',
  compact = false,
}) => {
  const isLight = variant === 'light';
  const logoSrc =
    settings.customLogoUrl ||
    (isLight ? '/images/logo-horse-white.png' : '/images/logo-horse-black.png');

  return (
    <div className="flex items-center gap-1.5 sm:gap-3 select-none shrink-0">
      <img
        src={logoSrc}
        alt={settings.businessName}
        width={48}
        height={48}
        decoding="async"
        className={
          compact
            ? 'h-8 w-auto object-contain shrink-0'
            : 'h-8 sm:h-12 w-auto object-contain shrink-0'
        }
      />

      {!compact && (
        <div className="text-left leading-none whitespace-nowrap">
          <span
            className={`block font-display text-[11px] sm:text-base font-bold tracking-[0.06em] sm:tracking-[0.14em] uppercase ${
              isLight ? 'text-white' : 'text-neutral-950'
            }`}
          >
            El Compa Salo
          </span>
          <span
            className={`block text-[7.5px] sm:text-[10px] tracking-[0.13em] sm:tracking-[0.22em] uppercase mt-1 ${
              isLight ? 'text-neutral-400' : 'text-neutral-500'
            }`}
          >
            Horse Accesorios
          </span>
        </div>
      )}
    </div>
  );
};
