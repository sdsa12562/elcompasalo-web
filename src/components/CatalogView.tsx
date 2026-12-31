import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { buildCategoryMap } from '../data/categories';
import { getT } from '../i18n/translations';
import { Category, CategoryId, Language, Product } from '../types';
import { SelectedVariantSummary } from '../utils/contact';
import {
  getVariantGroupLabels,
  translateVariantValue,
  variantLabelMatches,
} from '../utils/variants';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  lang: Language;
  products: Product[];
  categories: Category[];
  selectedCategory?: CategoryId;
  initialSearch?: string;
  searchFocusToken: number;
  previousCategory?: CategoryId;
  onSelectCategory: (categoryId?: CategoryId) => void;
  onSelectProduct: (slug: string, selection?: SelectedVariantSummary) => void;
}

type SortMode = 'newest' | 'price_asc' | 'price_desc';
type PriceBand = 'all' | 'under_50' | '50_150' | '150_500' | 'over_500';

function readUrlFilterParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    q: params.get('q') || '',
    tipo: params.get('tipo') || '',
    talla: params.get('talla') || '',
    color: params.get('color') || '',
    material: params.get('material') || '',
    precio: (params.get('precio') as PriceBand) || 'all',
    orden: (params.get('orden') as SortMode) || 'newest',
    disponible: params.get('disponible') === '1',
  };
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  lang,
  products,
  categories,
  selectedCategory,
  initialSearch,
  searchFocusToken,
  previousCategory,
  onSelectCategory,
  onSelectProduct,
}) => {
  const t = getT(lang);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Hydrate initial filter state directly from URL query params (so Back restores everything!)
  const initialParams = useMemo(() => readUrlFilterParams(), []);

  const [search, setSearch] = useState(initialSearch ?? initialParams.q);
  const [selectedType, setSelectedType] = useState(initialParams.tipo);
  const [selectedSize, setSelectedSize] = useState(initialParams.talla);
  const [selectedColor, setSelectedColor] = useState(initialParams.color);
  const [selectedMaterial, setSelectedMaterial] = useState(initialParams.material);
  const [priceBand, setPriceBand] = useState<PriceBand>(initialParams.precio);
  const [sortBy, setSortBy] = useState<SortMode>(initialParams.orden);
  const [availableOnly, setAvailableOnly] = useState(initialParams.disponible);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Re-sync state when browser Back/Forward fires popstate
  useEffect(() => {
    const syncFromUrl = () => {
      const p = readUrlFilterParams();
      setSearch(p.q);
      setSelectedType(p.tipo);
      setSelectedSize(p.talla);
      setSelectedColor(p.color);
      setSelectedMaterial(p.material);
      setPriceBand(p.precio);
      setSortBy(p.orden);
      setAvailableOnly(p.disponible);
    };
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  // Sync if App navigated with an explicit initialSearch
  useEffect(() => {
    if (typeof initialSearch === 'string') {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  // Focus on-page search input when user taps magnifying glass in Header while on Catalog
  useEffect(() => {
    if (searchFocusToken > 0) {
      requestAnimationFrame(() => {
        searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchInputRef.current?.focus();
      });
    }
  }, [searchFocusToken]);

  // Persist current filter/sort/search state into URL query params via replaceState
  useEffect(() => {
    const basePath = selectedCategory ? `/categoria/${selectedCategory}` : '/catalogo';
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (selectedType) params.set('tipo', selectedType);
    if (selectedSize) params.set('talla', selectedSize);
    if (selectedColor) params.set('color', selectedColor);
    if (selectedMaterial) params.set('material', selectedMaterial);
    if (priceBand !== 'all') params.set('precio', priceBand);
    if (sortBy !== 'newest') params.set('orden', sortBy);
    if (availableOnly) params.set('disponible', '1');
    const qs = params.toString();
    const targetUrl = `${basePath}${qs ? `?${qs}` : ''}`;
    if (window.location.pathname + window.location.search !== targetUrl) {
      window.history.replaceState(window.history.state, '', targetUrl);
    }
  }, [
    selectedCategory,
    search,
    selectedType,
    selectedSize,
    selectedColor,
    selectedMaterial,
    priceBand,
    sortBy,
    availableOnly,
  ]);

  // Lock body scroll when filter sheet is open
  useEffect(() => {
    if (!filterDrawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [filterDrawerOpen]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );
  const catMap = useMemo(() => buildCategoryMap(categories), [categories]);
  const activeCategory = selectedCategory ? catMap[selectedCategory] : undefined;

  // Category-relevant facets ONLY!
  // Never mix dog collar sizes (Ch/M/G/XL) when shopping for saddles (15″/15½″/16″) or vice versa.
  const categoryScopedProducts = useMemo(
    () => (selectedCategory ? products.filter((p) => p.categoryId === selectedCategory) : []),
    [products, selectedCategory]
  );

  const facetOptions = useMemo(() => {
    const types = new Set<string>();
    const sizes = new Set<string>();
    const colors = new Set<string>();
    const materials = new Set<string>();

    for (const p of categoryScopedProducts) {
      const itemType = p.variations?.itemType || p.subCategory;
      if (itemType) types.add(itemType);
      if (p.variations?.material) materials.add(p.variations.material);
      for (const s of p.variations?.sizes || []) {
        if (s.label) sizes.add(s.label);
      }
      for (const c of p.variations?.colors || []) {
        if (c.label) colors.add(c.label);
      }
    }

    return {
      types: Array.from(types),
      sizes: Array.from(sizes),
      colors: Array.from(colors),
      materials: Array.from(materials),
    };
  }, [categoryScopedProducts]);

  // Clear irrelevant category facets if switching category programmatically
  const handleCategorySwitch = (nextCat?: CategoryId) => {
    setSelectedType('');
    setSelectedSize('');
    setSelectedColor('');
    setSelectedMaterial('');
    onSelectCategory(nextCat);
  };

  // Variant-aware matching + separation of made-to-order alternatives when Solo disponibles is active
  const { primaryProducts, madeToOrderProducts } = useMemo(() => {
    const q = search
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const matchesBase = (p: Product) => {
      if (selectedCategory && p.categoryId !== selectedCategory) return false;
      if (availableOnly && p.status === 'sold') return false;

      if (selectedType) {
        const pType = p.variations?.itemType || p.subCategory || '';
        if (pType !== selectedType) return false;
      }

      if (selectedSize) {
        const sizeOpts = p.variations?.sizes || [];
        const hasMatch = availableOnly
          ? sizeOpts.some((s) => variantLabelMatches(s.label, selectedSize) && s.available)
          : sizeOpts.some((s) => variantLabelMatches(s.label, selectedSize));
        if (!hasMatch) return false;
      }

      if (selectedColor) {
        const colorOpts = p.variations?.colors || [];
        const hasMatch = availableOnly
          ? colorOpts.some((c) => variantLabelMatches(c.label, selectedColor) && c.available)
          : colorOpts.some((c) => variantLabelMatches(c.label, selectedColor));
        if (!hasMatch) return false;
      }

      if (selectedMaterial) {
        if (p.variations?.material !== selectedMaterial) return false;
      }

      if (priceBand !== 'all') {
        const price = p.priceUsd;
        if (price === null) return false;
        if (priceBand === 'under_50' && price > 50) return false;
        if (priceBand === '50_150' && (price < 50 || price > 150)) return false;
        if (priceBand === '150_500' && (price < 150 || price > 500)) return false;
        if (priceBand === 'over_500' && price < 500) return false;
      }

      if (!q) return true;

      const cat = catMap[p.categoryId];
      const haystack = [
        p.nameEs,
        p.nameEn || '',
        p.subtitleEs || '',
        p.subtitleEn || '',
        p.descriptionEs,
        p.descriptionEn || '',
        p.sku,
        p.subCategory || '',
        p.variations?.itemType || '',
        p.variations?.material || '',
        ...(p.variations?.sizes || []).map((s) => `${s.label} ${translateVariantValue(s.label, 'en')}`),
        ...(p.variations?.colors || []).map((c) => `${c.label} ${translateVariantValue(c.label, 'en')}`),
        cat?.nameEs || '',
        cat?.nameEn || '',
        ...(cat?.searchAliases || []),
      ]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      return haystack.includes(q);
    };

    const sortList = (arr: Product[]) => {
      const copy = [...arr];
      if (sortBy === 'price_asc') {
        copy.sort(
          (a, b) =>
            (a.priceUsd ?? Number.MAX_SAFE_INTEGER) - (b.priceUsd ?? Number.MAX_SAFE_INTEGER)
        );
      } else if (sortBy === 'price_desc') {
        copy.sort((a, b) => (b.priceUsd ?? -1) - (a.priceUsd ?? -1));
      } else {
        copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }
      return copy;
    };

    const matched = products.filter(matchesBase);
    if (availableOnly) {
      return {
        primaryProducts: sortList(matched.filter((p) => p.status !== 'custom_order')),
        madeToOrderProducts: sortList(matched.filter((p) => p.status === 'custom_order')),
      };
    }

    return {
      primaryProducts: sortList(matched),
      madeToOrderProducts: [],
    };
  }, [
    products,
    catMap,
    selectedCategory,
    availableOnly,
    selectedType,
    selectedSize,
    selectedColor,
    selectedMaterial,
    priceBand,
    search,
    sortBy,
  ]);

  const totalShown = primaryProducts.length + madeToOrderProducts.length;

  const clearAllFilters = () => {
    setSearch('');
    setAvailableOnly(false);
    setSortBy('newest');
    setSelectedType('');
    setSelectedSize('');
    setSelectedColor('');
    setSelectedMaterial('');
    setPriceBand('all');
    onSelectCategory(undefined);
  };

  const handleClearSearch = () => {
    setSearch('');
    if (!selectedCategory && previousCategory) {
      onSelectCategory(previousCategory);
    }
  };

  const { sizeLabel, colorLabel } = getVariantGroupLabels(selectedCategory || '', lang);

  const drawerFilterCount =
    (availableOnly ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0) +
    (selectedType ? 1 : 0) +
    (selectedSize ? 1 : 0) +
    (selectedColor ? 1 : 0) +
    (selectedMaterial ? 1 : 0) +
    (priceBand !== 'all' ? 1 : 0);

  const priceBandLabel: Record<PriceBand, string> = {
    all: lang === 'es' ? 'Todos' : 'All',
    under_50: lang === 'es' ? 'Hasta $50' : 'Under $50',
    '50_150': '$50 – $150',
    '150_500': '$150 – $500',
    over_500: lang === 'es' ? 'Más de $500' : '$500+',
  };

  const showQuickDogTypeBar =
    selectedCategory === 'accesorios-perros' && facetOptions.types.length > 0;

  return (
    <>
      <div className="min-h-[70vh] bg-white animate-fade-up">
        {/* Compact Light Merchandise-First Header (matches Proposed Catalog Mockup!) */}
        <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-5 pb-3 sm:pt-8 sm:pb-5 space-y-3.5">
          {/* Row 1: Serif Title left | Count right */}
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-neutral-950 truncate">
              {activeCategory
                ? lang === 'en'
                  ? activeCategory.nameEn
                  : activeCategory.nameEs
                : t.catalogTitle}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-neutral-500 shrink-0">
              {t.showingProducts(totalShown)}
            </p>
          </div>

          {/* Row 2: Always-visible directly tappable search input */}
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              id="catalog-search-input"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-10 pr-9 py-2.5 sm:py-3 text-sm bg-white border border-neutral-300 focus:outline-none focus:border-neutral-950 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label={t.clearFilters}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-950 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Row 3: 2-Column Controls — Categoría (first!) | Filtros y orden ▾ */}
          <div className="grid grid-cols-2 gap-2.5">
            <select
              aria-label={lang === 'es' ? 'Categoría' : 'Category'}
              value={selectedCategory || ''}
              onChange={(e) => handleCategorySwitch(e.target.value || undefined)}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-neutral-300 text-neutral-900 focus:outline-none focus:border-neutral-950 cursor-pointer truncate"
            >
              <option value="">{lang === 'es' ? 'Categoría' : 'Category'}</option>
              {visibleCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {lang === 'en' ? cat.nameEn : cat.nameEs}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setFilterDrawerOpen(true)}
              className="px-3.5 py-2.5 bg-white border border-neutral-300 hover:border-neutral-950 text-neutral-900 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-600 shrink-0 hidden sm:inline" />
                <span className="truncate">
                  {lang === 'es' ? 'Filtros y orden' : 'Filters & sort'}
                </span>
                {drawerFilterCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-extrabold rounded-full bg-neutral-950 text-white">
                    {drawerFilterCount}
                  </span>
                )}
              </span>
              <ChevronDown className="w-4 h-4 text-neutral-500 shrink-0" />
            </button>
          </div>

          {/* Quick-filter pills when browsing Dog Accessories (Collar / Leash / Pechera + XL/Sizes) */}
          {showQuickDogTypeBar && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setSelectedType('')}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  selectedType === ''
                    ? 'bg-neutral-950 text-white'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                {lang === 'es' ? 'Todos' : 'All'}
              </button>
              {facetOptions.types.map((typeLabel) => (
                <button
                  key={typeLabel}
                  type="button"
                  onClick={() => setSelectedType(selectedType === typeLabel ? '' : typeLabel)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    selectedType === typeLabel
                      ? 'bg-neutral-950 text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  {translateVariantValue(typeLabel, lang)}
                </button>
              ))}
              {facetOptions.sizes.map((sz) => {
                const shortLabel = sz.match(/\(([^)]+)\)/)?.[1] || sz;
                const displaySz =
                  lang === 'en' ? translateVariantValue(shortLabel, 'en') : shortLabel;
                const active = selectedSize !== '' && variantLabelMatches(sz, selectedSize);
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(active ? '' : sz)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-neutral-950 text-white border-neutral-950'
                        : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-950'
                    }`}
                  >
                    {displaySz}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active removable filter chips */}
          {(selectedType ||
            selectedSize ||
            selectedColor ||
            selectedMaterial ||
            priceBand !== 'all' ||
            availableOnly ||
            sortBy !== 'newest') && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {selectedType && (
                <button
                  type="button"
                  onClick={() => setSelectedType('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>{translateVariantValue(selectedType, lang)}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {selectedSize && (
                <button
                  type="button"
                  onClick={() => setSelectedSize('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>
                    {sizeLabel}: {translateVariantValue(selectedSize, lang)}
                  </span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {selectedColor && (
                <button
                  type="button"
                  onClick={() => setSelectedColor('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>
                    {colorLabel}: {translateVariantValue(selectedColor, lang)}
                  </span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {selectedMaterial && (
                <button
                  type="button"
                  onClick={() => setSelectedMaterial('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>{translateVariantValue(selectedMaterial, lang)}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {priceBand !== 'all' && (
                <button
                  type="button"
                  onClick={() => setPriceBand('all')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>{priceBandLabel[priceBand]}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {availableOnly && (
                <button
                  type="button"
                  onClick={() => setAvailableOnly(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>{t.filterAvailableOnly}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={clearAllFilters}
                className="ml-auto text-xs font-bold underline text-neutral-600 hover:text-neutral-950 cursor-pointer"
              >
                {t.clearFilters}
              </button>
            </div>
          )}
        </section>

        {/* Product Grid */}
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-2 pb-12 sm:pt-4 sm:pb-16">
          {primaryProducts.length > 0 ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                {primaryProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    categories={categories}
                    lang={lang}
                    onSelect={(slug) =>
                      onSelectProduct(slug, {
                        size: selectedSize || undefined,
                        color: selectedColor || undefined,
                        itemType: selectedType || undefined,
                      })
                    }
                  />
                ))}
              </div>

              {/* Cleanly separated Made-to-Order section when Solo disponibles is active */}
              {madeToOrderProducts.length > 0 && (
                <div className="mt-10 pt-8 border-t border-neutral-200">
                  <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-neutral-500 mb-4">
                    {t.madeToOrderMatchesTitle}
                  </h2>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                    {madeToOrderProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        categories={categories}
                        lang={lang}
                        onSelect={(slug) =>
                          onSelectProduct(slug, {
                            size: selectedSize || undefined,
                            color: selectedColor || undefined,
                            itemType: selectedType || undefined,
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
              )}

              <p className="mt-8 text-center text-[11px] text-neutral-500">{t.priceDisclaimer}</p>
            </>
          ) : madeToOrderProducts.length > 0 ? (
            <div className="space-y-6">
              <div className="p-5 bg-neutral-50 border border-neutral-200 text-center">
                <p className="text-sm font-semibold text-neutral-800">{t.noProductsFound}</p>
              </div>
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-neutral-500 mb-4">
                  {t.madeToOrderMatchesTitle}
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                  {madeToOrderProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      categories={categories}
                      lang={lang}
                      onSelect={(slug) =>
                        onSelectProduct(slug, {
                          size: selectedSize || undefined,
                          color: selectedColor || undefined,
                          itemType: selectedType || undefined,
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center border border-dashed border-neutral-300 bg-neutral-50">
              <p className="text-sm font-semibold text-neutral-700">{t.noProductsFound}</p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 px-5 py-2.5 bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                {t.clearFilters}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Smooth Slide-Over Filter & Sort Drawer — Category FIRST, category-relevant filters ONLY */}
      <div
        className={`fixed inset-0 z-50 flex justify-end transition-visibility duration-300 ${
          filterDrawerOpen ? 'pointer-events-auto visible' : 'pointer-events-none invisible'
        }`}
        aria-hidden={!filterDrawerOpen}
      >
        <div
          onClick={() => setFilterDrawerOpen(false)}
          className={`fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${
            filterDrawerOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <aside
          className={`relative z-10 w-[88%] max-w-[390px] bg-white text-neutral-950 h-full flex flex-col shadow-2xl transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            filterDrawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="px-5 h-16 border-b border-neutral-200 flex items-center justify-between shrink-0">
            <h2 className="text-sm font-extrabold uppercase tracking-[0.12em]">
              {lang === 'es' ? 'Filtros y orden' : 'Filters & sort'}
            </h2>
            <button
              type="button"
              onClick={() => setFilterDrawerOpen(false)}
              aria-label={t.close}
              className="p-2 -mr-2 text-neutral-500 hover:text-neutral-950 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {/* 1. CATEGORY FIRST */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                {lang === 'es' ? '1. Categoría' : '1. Category'}
              </label>
              <select
                value={selectedCategory || ''}
                onChange={(e) => handleCategorySwitch(e.target.value || undefined)}
                className="w-full p-2.5 text-sm font-semibold bg-white border border-neutral-300 focus:outline-none focus:border-neutral-950"
              >
                <option value="">{t.allCategories}</option>
                {visibleCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {lang === 'en' ? cat.nameEn : cat.nameEs}
                  </option>
                ))}
              </select>
              {!selectedCategory && (
                <p className="mt-1.5 text-[11px] text-neutral-500">
                  {lang === 'es'
                    ? 'Elige una categoría para filtrar por talla, medida, color o material.'
                    : 'Choose a category to filter by seat size, collar size, color, or material.'}
                </p>
              )}
            </div>

            {/* 2. AVAILABILITY (Variant-aware!) */}
            <div className="pt-2 border-t border-neutral-200">
              <label className="flex items-center justify-between cursor-pointer select-none">
                <span className="text-sm font-bold text-neutral-900">{t.filterAvailableOnly}</span>
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="w-4.5 h-4.5 accent-neutral-950"
                />
              </label>
            </div>

            {/* 3. CATEGORY-RELEVANT VARIATION FILTERS ONLY */}
            {selectedCategory && facetOptions.types.length > 0 && (
              <div className="pt-2 border-t border-neutral-200">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                  {t.typeLabel}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {facetOptions.types.map((typeVal) => (
                    <button
                      key={typeVal}
                      type="button"
                      onClick={() => setSelectedType(selectedType === typeVal ? '' : typeVal)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        selectedType === typeVal
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950'
                      }`}
                    >
                      {translateVariantValue(typeVal, lang)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedCategory && facetOptions.sizes.length > 0 && (
              <div className="pt-2 border-t border-neutral-200">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                  {sizeLabel}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {facetOptions.sizes.map((sz) => {
                    const active = selectedSize !== '' && variantLabelMatches(sz, selectedSize);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(active ? '' : sz)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-neutral-950 text-white border-neutral-950'
                            : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950'
                        }`}
                      >
                        {translateVariantValue(sz, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedCategory && facetOptions.colors.length > 0 && (
              <div className="pt-2 border-t border-neutral-200">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                  {colorLabel}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {facetOptions.colors.map((col) => {
                    const active = selectedColor !== '' && variantLabelMatches(col, selectedColor);
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setSelectedColor(active ? '' : col)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-neutral-950 text-white border-neutral-950'
                            : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950'
                        }`}
                      >
                        {translateVariantValue(col, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedCategory && facetOptions.materials.length > 0 && (
              <div className="pt-2 border-t border-neutral-200">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                  {t.materialLabel}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {facetOptions.materials.map((mat) => (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => setSelectedMaterial(selectedMaterial === mat ? '' : mat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        selectedMaterial === mat
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950'
                      }`}
                    >
                      {translateVariantValue(mat, lang)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 4. PRICE RANGE */}
            <div className="pt-2 border-t border-neutral-200">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                {lang === 'es' ? 'Rango de precio (USD)' : 'Price range (USD)'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'under_50', '50_150', '150_500', 'over_500'] as PriceBand[]).map(
                  (band) => (
                    <button
                      key={band}
                      type="button"
                      onClick={() => setPriceBand(band)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        priceBand === band
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950'
                      }`}
                    >
                      {priceBandLabel[band]}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* 5. SORT ORDER */}
            <div className="pt-2 border-t border-neutral-200">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                {lang === 'es' ? 'Ordenar por' : 'Sort by'}
              </label>
              <div className="space-y-1.5">
                {(
                  [
                    ['newest', t.sortNewest],
                    ['price_asc', t.sortPriceAsc],
                    ['price_desc', t.sortPriceDesc],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSortBy(mode)}
                    className={`w-full px-3.5 py-2.5 text-left text-sm font-medium border flex items-center justify-between transition-colors cursor-pointer ${
                      sortBy === mode
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400'
                    }`}
                  >
                    <span>{label}</span>
                    {sortBy === mode && <Check className="w-4 h-4" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 border-t border-neutral-200 flex gap-2.5 shrink-0 bg-neutral-50">
            <button
              type="button"
              onClick={clearAllFilters}
              className="flex-1 py-3 border border-neutral-300 bg-white text-xs font-bold uppercase tracking-wider hover:bg-neutral-100 cursor-pointer"
            >
              {t.clearFilters}
            </button>
            <button
              type="button"
              onClick={() => setFilterDrawerOpen(false)}
              className="flex-1 py-3 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 cursor-pointer"
            >
              {lang === 'es' ? `Ver (${totalShown})` : `Show (${totalShown})`}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
};
