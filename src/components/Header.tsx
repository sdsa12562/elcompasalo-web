import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Phone, Search, X } from 'lucide-react';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { getT } from '../i18n/translations';
import { Category, CategoryId, Language, Product, SiteSettings } from '../types';
import { formatPrice } from '../utils/contact';
import { getEffectiveProductAvailability } from '../utils/variants';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  lang: Language;
  setLang: (l: Language) => void;
  settings: SiteSettings;
  products: Product[];
  categories: Category[];
  searchOpen: boolean;
  onToggleSearch: () => void;
  onCloseSearch: () => void;
  onSubmitSearch: (query: string) => void;
  onSelectProduct: (slug: string) => void;
  onOpenDrawer: () => void;
  onOpenContact: () => void;
  onNavigateHome: () => void;
  onNavigateCatalog: (category?: CategoryId) => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  setLang,
  settings,
  products,
  categories,
  searchOpen,
  onToggleSearch,
  onCloseSearch,
  onSubmitSearch,
  onSelectProduct,
  onOpenDrawer,
  onOpenContact,
  onNavigateHome,
  onNavigateCatalog,
}) => {
  const t = getT(lang);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 150);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      setQuery('');
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseSearch();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, onCloseSearch]);

  const quickMatches = useMemo(() => {
    const q = debouncedQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (!q) return [];
    return products
      .filter((p) => {
        const hay = `${p.nameEs} ${p.nameEn || ''} ${p.sku} ${p.subtitleEs || ''}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        return hay.includes(q);
      })
      .slice(0, 5);
  }, [debouncedQuery, products]);

  const visibleIds = useMemo(
    () => new Set(categories.filter((c) => c.visible).map((c) => c.id)),
    [categories]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    onCloseSearch();
    onSubmitSearch(trimmed);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0a0a0a]/95 backdrop-blur-md text-white border-b border-white/10">
      <div className="w-full px-3 sm:px-6 lg:px-10 h-14 sm:h-[68px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Far Left: 3-bar menu + Left-aligned Brand Logo */}
        <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
          <button
            type="button"
            onClick={onOpenDrawer}
            aria-label={t.menu}
            className="p-1.5 sm:p-2 -ml-1 rounded-md text-white hover:bg-white/10 active:scale-95 transition-all duration-200 cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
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

        {/* Desktop-only single-row category shortcuts */}
        <nav
          aria-label="Navegación principal"
          className="hidden lg:flex items-center gap-7 text-xs font-semibold uppercase tracking-[0.13em] text-neutral-300"
        >
          {visibleIds.has('monturas') && (
            <button
              type="button"
              onClick={() => onNavigateCatalog('monturas')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {lang === 'es' ? 'Monturas' : 'Saddles'}
            </button>
          )}
          {(visibleIds.has('frenos-charros') || visibleIds.has('frenos-deportivos')) && (
            <button
              type="button"
              onClick={() => onNavigateCatalog('frenos')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {lang === 'es' ? 'Frenos' : 'Bits'}
            </button>
          )}
          {visibleIds.has('accesorios-perros') && (
            <button
              type="button"
              onClick={() => onNavigateCatalog('accesorios-perros')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {lang === 'es' ? 'Perros' : 'Dogs'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateCatalog()}
            className="hover:text-white transition-colors cursor-pointer"
          >
            {t.allCatalog}
          </button>
        </nav>

        {/* Far Right: Search + ES/EN Toggle + "Contáctanos" CTA */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleSearch}
            aria-label={t.searchBtn}
            aria-expanded={searchOpen}
            className={`p-1.5 sm:p-2 rounded-md active:scale-95 transition-all duration-200 cursor-pointer ${
              searchOpen
                ? 'bg-white text-neutral-950'
                : 'text-neutral-200 hover:text-white hover:bg-white/10'
            }`}
          >
            {searchOpen ? (
              <X className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            ) : (
              <Search className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            )}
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
              className={`px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full transition-all duration-200 cursor-pointer ${
                lang === 'es' ? 'bg-white text-neutral-950' : 'text-neutral-300 hover:text-white'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full transition-all duration-200 cursor-pointer ${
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

      {/* 1-Tap Slide-Down Focused Search Bar (used on Home & Product pages) */}
      {searchOpen && (
        <div className="bg-white text-neutral-950 border-t border-neutral-200 shadow-xl animate-fade-up">
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-3.5">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  id="header-search-input"
                  type="text"
                  maxLength={100}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full pl-10 pr-9 py-2.5 text-sm bg-neutral-50 border border-neutral-300 focus:bg-white focus:outline-none focus:border-neutral-950"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    aria-label={t.clearFilters}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-950 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="px-4 sm:px-5 py-2.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 cursor-pointer shrink-0"
              >
                {t.searchBtn}
              </button>
              <button
                type="button"
                onClick={onCloseSearch}
                aria-label={t.close}
                className="p-2.5 border border-neutral-300 text-neutral-600 hover:text-neutral-950 hover:border-neutral-950 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            {quickMatches.length > 0 && (
              <div className="mt-2.5 border-t border-neutral-100 pt-2 divide-y divide-neutral-100">
                {quickMatches.map((item) => {
                  const eff = getEffectiveProductAvailability(item);
                  const isSold = eff === 'sold';
                  const isExhausted = eff === 'variants_exhausted';
                  const isUnavailable = isSold || isExhausted;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onCloseSearch();
                        onSelectProduct(item.slug);
                      }}
                      className="w-full py-2 px-1 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.images[0] || '/images/montura-charra.jpg'}
                          alt={item.nameEs}
                          className={`w-10 h-10 object-contain bg-white border border-neutral-200 p-0.5 shrink-0 ${
                            isUnavailable ? 'opacity-50 grayscale' : ''
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-neutral-950 truncate">
                            {lang === 'en' && item.nameEn ? item.nameEn : item.nameEs}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] font-mono text-neutral-400">
                              {item.sku}
                            </span>
                            {isUnavailable && (
                              <span className="px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider bg-neutral-950 text-white">
                                {isSold ? t.statusSold : t.variantSoldOut}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-extrabold shrink-0 ${
                          isUnavailable ? 'line-through text-neutral-400' : 'text-neutral-900'
                        }`}
                      >
                        {formatPrice(item, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
