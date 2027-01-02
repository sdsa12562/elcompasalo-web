import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Phone, Search, X } from 'lucide-react';
import { getT } from '../i18n/translations';
import { Category, CategoryId, Language } from '../types';
import { CatalogNavOptions } from '../utils/contact';

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  setLang: (l: Language) => void;
  categories: Category[];
  onNavigateHome: () => void;
  onNavigateCatalog: (category?: CategoryId, options?: CatalogNavOptions) => void;
  onNavigatePolicies: () => void;
  onScrollToSection: (sectionId: string) => void;
  onOpenContact: () => void;
}

const FRENOS_RIENDAS_IDS = new Set([
  'frenos-charros',
  'frenos-deportivos',
  'bozales',
  'riendas',
  'cabezadas',
  'mortigones',
]);

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  open,
  onClose,
  lang,
  setLang,
  categories,
  onNavigateHome,
  onNavigateCatalog,
  onNavigatePolicies,
  onScrollToSection,
  onOpenContact,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const t = getT(lang);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const monturasCat = visibleCategories.find((c) => c.id === 'monturas');
  const frenosRiendasCats = visibleCategories.filter(
    (c) => c.group === 'caballo' && FRENOS_RIENDAS_IDS.has(c.id)
  );
  const talabarteriaCats = visibleCategories.filter(
    (c) => c.group === 'caballo' && c.id !== 'monturas' && !FRENOS_RIENDAS_IDS.has(c.id)
  );
  const dogCats = visibleCategories.filter((c) => c.group === 'perros');

  const drawerGroups = useMemo(() => {
    const groups: {
      id: string;
      labelEs: string;
      labelEn: string;
      items: {
        labelEs: string;
        labelEn: string;
        categoryId: CategoryId;
        options?: CatalogNavOptions;
      }[];
    }[] = [];

    if (frenosRiendasCats.length > 0) {
      const hasCharros = frenosRiendasCats.some((c) => c.id === 'frenos-charros');
      const hasDeportivos = frenosRiendasCats.some((c) => c.id === 'frenos-deportivos');
      const items: {
        labelEs: string;
        labelEn: string;
        categoryId: CategoryId;
        options?: CatalogNavOptions;
      }[] = [];

      if (hasCharros && hasDeportivos) {
        items.push({
          labelEs: 'Todos los Frenos',
          labelEn: 'All Bits',
          categoryId: 'frenos',
        });
      }
      for (const c of frenosRiendasCats) {
        items.push({
          labelEs: c.nameEs,
          labelEn: c.nameEn,
          categoryId: c.id,
        });
      }

      groups.push({
        id: 'frenos-riendas',
        labelEs: 'FRENOS Y RIENDAS',
        labelEn: 'BITS & REINS',
        items,
      });
    }

    if (talabarteriaCats.length > 0) {
      groups.push({
        id: 'talabarteria',
        labelEs: 'TALABARTERÍA Y EQUIPO',
        labelEn: 'TACK & GEAR',
        items: talabarteriaCats.map((c) => ({
          labelEs: c.nameEs,
          labelEn: c.nameEn,
          categoryId: c.id,
        })),
      });
    }

    if (dogCats.length > 0) {
      const dogItems = dogCats.flatMap((c) =>
        c.id === 'accesorios-perros'
          ? [
              { labelEs: 'Ver Todo para Perros', labelEn: 'View All Dog Gear', categoryId: c.id },
              {
                labelEs: 'Collares',
                labelEn: 'Dog Collars',
                categoryId: c.id,
                options: { itemType: 'Collar' },
              },
              {
                labelEs: 'Correas (Leash)',
                labelEn: 'Leashes',
                categoryId: c.id,
                options: { itemType: 'Correa / Leash' },
              },
              {
                labelEs: 'Pecheras',
                labelEn: 'Harnesses',
                categoryId: c.id,
                options: { itemType: 'Pechera' },
              },
            ]
          : [{ labelEs: c.nameEs, labelEn: c.nameEn, categoryId: c.id }]
      );

      groups.push({
        id: 'perros',
        labelEs: 'ACCESORIOS PARA PERROS',
        labelEn: 'DOG ACCESSORIES',
        items: dogItems,
      });
    }

    return groups;
  }, [frenosRiendasCats, talabarteriaCats, dogCats]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigateCatalog(undefined, { search: searchQuery.trim() });
    setSearchQuery('');
    onClose();
  };

  const toggleGroup = (id: string) => {
    setOpenGroup((prev) => (prev === id ? null : id));
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex transition-visibility duration-300 ${
        open ? 'pointer-events-auto visible' : 'pointer-events-none invisible'
      }`}
      aria-hidden={!open}
    >
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <aside
        role="dialog"
        aria-modal={open ? 'true' : undefined}
        aria-label={t.menu}
        className={`relative z-10 w-[86%] max-w-[380px] bg-white text-neutral-950 h-full flex flex-col shadow-2xl transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="bg-[#0a0a0a] text-white px-5 h-16 sm:h-[74px] flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-2 -ml-2 rounded-md text-neutral-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="inline-flex rounded-full border border-white/20 bg-white/5 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setLang('es')}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                lang === 'es' ? 'bg-white text-neutral-950' : 'text-neutral-300 hover:text-white'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-white text-neutral-950' : 'text-neutral-300 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div className="px-6 pt-5 pb-4 shrink-0">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={100}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-white border border-neutral-300 focus:outline-none focus:border-neutral-950 transition-colors"
            />
            <button
              type="submit"
              aria-label={t.searchBtn}
              className="w-11 h-11 shrink-0 bg-neutral-950 text-white hover:bg-neutral-800 transition-colors flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4.5 h-4.5" aria-hidden="true" />
            </button>
          </form>
        </div>

        <nav className="flex-1 overflow-y-auto px-6 py-2">
          <ul className="space-y-1">
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigateHome();
                  onClose();
                }}
                className="w-full py-3.5 text-left text-[15px] font-extrabold uppercase tracking-[0.06em] text-neutral-950 hover:text-neutral-500 transition-colors cursor-pointer"
              >
                {t.home}
              </button>
            </li>

            {monturasCat && (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateCatalog(monturasCat.id);
                    onClose();
                  }}
                  className="w-full py-3.5 text-left text-[15px] font-extrabold uppercase tracking-[0.06em] text-neutral-950 hover:text-neutral-500 transition-colors cursor-pointer"
                >
                  {lang === 'en' ? monturasCat.nameEn : monturasCat.nameEs}
                </button>
              </li>
            )}

            {drawerGroups.map((group) => {
              const isOpen = openGroup === group.id;
              return (
                <li key={group.id}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                    className="w-full py-3.5 flex items-center justify-between text-left text-[15px] font-extrabold uppercase tracking-[0.06em] text-neutral-950 hover:text-neutral-500 transition-colors cursor-pointer"
                  >
                    <span>{lang === 'en' ? group.labelEn : group.labelEs}</span>
                    <ChevronDown
                      className={`w-4.5 h-4.5 text-neutral-500 transition-transform duration-300 ease-out ${
                        isOpen ? 'rotate-180 text-neutral-950' : ''
                      }`}
                    />
                  </button>

                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <ul className="overflow-hidden pl-4 border-l border-neutral-200 ml-1 space-y-0.5">
                      {group.items.map((item, idx) => (
                        <li key={`${item.categoryId}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => {
                              onNavigateCatalog(item.categoryId, item.options);
                              onClose();
                            }}
                            className="w-full py-2.5 text-left text-sm font-medium text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer"
                          >
                            {lang === 'en' ? item.labelEn : item.labelEs}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}

            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigateCatalog();
                  onClose();
                }}
                className="w-full py-3.5 text-left text-[15px] font-extrabold uppercase tracking-[0.06em] text-neutral-950 hover:text-neutral-500 transition-colors cursor-pointer"
              >
                {t.allCatalog}
              </button>
            </li>

            <li className="pt-3 mt-3 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => {
                  onScrollToSection('sobre-pedido');
                  onClose();
                }}
                className="w-full py-3 text-left text-sm font-bold uppercase tracking-[0.06em] text-neutral-700 hover:text-neutral-950 transition-colors cursor-pointer"
              >
                {t.customOrdersMenu}
              </button>
            </li>

            <li>
              <button
                type="button"
                onClick={() => {
                  onScrollToSection('resenas');
                  onClose();
                }}
                className="w-full py-3 text-left text-sm font-bold uppercase tracking-[0.06em] text-neutral-700 hover:text-neutral-950 transition-colors cursor-pointer"
              >
                {t.reviewsMenu}
              </button>
            </li>

            <li>
              <button
                type="button"
                onClick={() => {
                  onScrollToSection('galeria');
                  onClose();
                }}
                className="w-full py-3 text-left text-sm font-bold uppercase tracking-[0.06em] text-neutral-700 hover:text-neutral-950 transition-colors cursor-pointer"
              >
                {t.galleryMenu}
              </button>
            </li>

            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigatePolicies();
                  onClose();
                }}
                className="w-full py-3 text-left text-sm font-bold uppercase tracking-[0.06em] text-neutral-700 hover:text-neutral-950 transition-colors cursor-pointer"
              >
                {t.policiesMenu}
              </button>
            </li>
          </ul>
        </nav>

        <div className="px-6 py-4 border-t border-neutral-200 bg-neutral-50 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenContact();
            }}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-[0.14em] hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.contactUsBtn}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
