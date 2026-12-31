import React from 'react';
import { Menu, Phone, Search } from 'lucide-react';
import { getT } from '../i18n/translations';
import { Language, SiteSettings } from '../types';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  lang: Language;
  setLang: (l: Language) => void;
  settings: SiteSettings;
  onOpenDrawer: () => void;
  onOpenSearch: () => void;
  onOpenContact: () => void;
  onNavigateHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  setLang,
  settings,
  onOpenDrawer,
  onOpenSearch,
  onOpenContact,
  onNavigateHome,
}) => {
  const t = getT(lang);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0a0a0a]/95 backdrop-blur-md text-white border-b border-white/10">
      {/* Full-bleed viewport width so ☰ + Logo anchor cleanly to the far left & controls to the far right */}
      <div className="w-full px-3 sm:px-6 lg:px-10 h-16 sm:h-[74px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Far Left: 3-bar menu + Brand Logo */}
        <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
          <button
            type="button"
            onClick={onOpenDrawer}
            aria-label={t.menu}
            className="p-1.5 sm:p-2 -ml-1 rounded-md text-white hover:bg-white/10 active:scale-95 transition-all duration-200 cursor-pointer shrink-0"
          >
            <Menu className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="cursor-pointer hover:opacity-90 transition-opacity focus:outline-none text-left shrink-0"
            aria-label={settings.businessName}
          >
            <BrandLogo settings={settings} variant="light" />
          </button>
        </div>

        {/* Far Right: Search + ES/EN Toggle + "Contáctanos" CTA */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={t.searchBtn}
            className="p-1.5 sm:p-2 rounded-md text-neutral-200 hover:text-white hover:bg-white/10 active:scale-95 transition-all duration-200 cursor-pointer"
          >
            <Search className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          </button>

          {/* ES / EN Switch */}
          <div
            className="inline-flex items-center rounded-full border border-white/20 bg-white/5 p-0.5 text-[10px] sm:text-[11px] font-bold"
            role="group"
            aria-label="Idioma / Language"
          >
            <button
              type="button"
              onClick={() => setLang('es')}
              className={`px-1.5 sm:px-2.5 py-1 rounded-full transition-all duration-200 cursor-pointer ${
                lang === 'es' ? 'bg-white text-neutral-950' : 'text-neutral-300 hover:text-white'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-1.5 sm:px-2.5 py-1 rounded-full transition-all duration-200 cursor-pointer ${
                lang === 'en' ? 'bg-white text-neutral-950' : 'text-neutral-300 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {/* Single clean "Contáctanos" CTA button */}
          <button
            type="button"
            onClick={onOpenContact}
            aria-label={t.contactUsBtn}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white text-neutral-950 hover:bg-neutral-200 active:scale-95 transition-all duration-200 p-2 sm:px-4 sm:py-2 text-xs font-extrabold uppercase tracking-[0.08em] cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{t.contactUsBtn}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
