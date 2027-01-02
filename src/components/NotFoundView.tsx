import React from 'react';
import { ArrowRight, Home, Phone } from 'lucide-react';
import { getT } from '../i18n/translations';
import { Language, SiteSettings } from '../types';
import { buildTelHref } from '../utils/contact';

interface NotFoundViewProps {
  lang: Language;
  settings: SiteSettings;
  onNavigateHome: () => void;
  onNavigateCatalog: () => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({
  lang,
  settings,
  onNavigateHome,
  onNavigateCatalog,
}) => {
  const t = getT(lang);

  return (
    <section className="max-w-xl mx-auto px-5 py-20 sm:py-28 text-center space-y-5 animate-fade-up">
      <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-neutral-500">404</p>
      <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-neutral-950">
        {t.notFoundTitle}
      </h1>
      <p className="text-sm text-neutral-600 leading-relaxed">{t.notFoundDesc}</p>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          <Home className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.home}</span>
        </button>
        <button
          type="button"
          onClick={onNavigateCatalog}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 border border-neutral-950 bg-white text-neutral-950 text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-100 transition-colors cursor-pointer"
        >
          <span>{t.heroCtaCatalog}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <a
          href={buildTelHref(settings)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 border border-neutral-300 text-neutral-900 text-xs font-bold hover:border-neutral-950 transition-colors"
        >
          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{settings.phoneDisplay}</span>
        </a>
      </div>
    </section>
  );
};
