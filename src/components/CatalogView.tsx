import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { buildCategoryMap } from '../data/categories';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { getT } from '../i18n/translations';
import { Category, CategoryId, Language, Product } from '../types';
import { CatalogNavOptions, SelectedVariantSummary } from '../utils/contact';
import {
  getCanonicalVariantKey,
  getCompactVariantLabel,
  getEffectiveProductAvailability,
  getSizeSortOrder,
  getVariantGroupLabels,
  isProductUnavailable,
  translateVariantValue,
  variantLabelMatches,
} from '../utils/variants';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  lang: Language;
  products: Product[];
  categories: Category[];
  selectedCategory?: CategoryId;
  searchFocusToken: number;
  previousCategory?: CategoryId;
  onNavigateHome: () => void;
  onSelectCategory: (categoryId?: CategoryId, options?: CatalogNavOptions) => void;
  onSelectProduct: (slug: string, selection?: SelectedVariantSummary) => void;
}

const CATALOG_PAGE_SIZE = 24;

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

function useCompactMobile(): boolean {
  const [compact, setCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = () => setCompact(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return compact;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  lang,
  products,
  categories,
  selectedCategory,
  searchFocusToken,
  previousCategory,
  onNavigateHome,
  onSelectCategory,
  onSelectProduct,
}) => {
  const t = getT(lang);
  const isCompactMobile = useCompactMobile();
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Hydrate filter state directly from current URL query params on mount
  // (App keys CatalogView per navigation/popstate, so fresh category changes NEVER leak stale filters!)
  const initialParams = useMemo(() => readUrlFilterParams(), []);

  const [search, setSearch] = useState(initialParams.q);
  const debouncedSearch = useDebouncedValue(search, 150);
  const [selectedType, setSelectedType] = useState(initialParams.tipo);
  const [selectedSize, setSelectedSize] = useState(initialParams.talla);
  const [selectedColor, setSelectedColor] = useState(initialParams.color);
  const [selectedMaterial, setSelectedMaterial] = useState(initialParams.material);
  const [priceBand, setPriceBand] = useState<PriceBand>(initialParams.precio);
  const [sortBy, setSortBy] = useState<SortMode>(initialParams.orden);
  const [availableOnly, setAvailableOnly] = useState(initialParams.disponible);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(CATALOG_PAGE_SIZE);

  // Reset pagination whenever filters/search/sort change
  useEffect(() => {
    setVisibleLimit(CATALOG_PAGE_SIZE);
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

  // Focus on-page search input when user taps magnifying glass in Header while on Catalog
  useEffect(() => {
    if (searchFocusToken > 0) {
      requestAnimationFrame(() => {
        searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchInputRef.current?.focus();
      });
    }
  }, [searchFocusToken]);

  // Persist current in-view filter/sort/search edits into URL query params via replaceState
  useEffect(() => {
    const basePath = selectedCategory
      ? `/categoria/${encodeURIComponent(selectedCategory)}`
      : '/catalogo';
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
  const visibleIdSet = useMemo(
    () => new Set(visibleCategories.map((c) => c.id)),
    [visibleCategories]
  );
  const catMap = useMemo(() => buildCategoryMap(categories), [categories]);

  const hasFrenosCharros = visibleIdSet.has('frenos-charros');
  const hasFrenosDeportivos = visibleIdSet.has('frenos-deportivos');
  const isFrenosCombined = selectedCategory === 'frenos';
  const isBitCategory =
    selectedCategory === 'frenos' ||
    selectedCategory === 'frenos-charros' ||
    selectedCategory === 'frenos-deportivos';

  const activeCategory =
    selectedCategory && !isFrenosCombined ? catMap[selectedCategory] : undefined;

  const isSelectedCategoryHidden = useMemo(() => {
    if (!selectedCategory) return false;
    if (isFrenosCombined) return !hasFrenosCharros && !hasFrenosDeportivos;
    return !visibleIdSet.has(selectedCategory);
  }, [selectedCategory, isFrenosCombined, hasFrenosCharros, hasFrenosDeportivos, visibleIdSet]);

  const matchesCategory = (p: Product): boolean => {
    if (!selectedCategory) return true;
    if (isFrenosCombined) {
      return (
        (p.categoryId === 'frenos-charros' && hasFrenosCharros) ||
        (p.categoryId === 'frenos-deportivos' && hasFrenosDeportivos)
      );
    }
    return p.categoryId === selectedCategory;
  };

  // Category-relevant facets ONLY!
  const categoryScopedProducts = useMemo(
    () => (selectedCategory && !isSelectedCategoryHidden ? products.filter(matchesCategory) : []),
    [products, selectedCategory, isSelectedCategoryHidden, isFrenosCombined, hasFrenosCharros, hasFrenosDeportivos]
  );

  // Dynamically scope sizes, colors & materials to the active sub-type (e.g. Collar never suggests 1.8 m leash lengths!)
  const typeScopedProducts = useMemo(() => {
    if (!selectedType) return categoryScopedProducts;
    return categoryScopedProducts.filter((p) => {
      const pType = p.variations?.itemType || p.subCategory || '';
      return variantLabelMatches(pType, selectedType);
    });
  }, [categoryScopedProducts, selectedType]);

  const facetOptions = useMemo(() => {
    const types = new Set<string>();
    // Deduplicate equivalent size labels ("XL" and "Extra Grande (XL)") under one normalized key!
    const sizesByKey = new Map<string, string>();
    const colorsByKey = new Map<string, string>();
    const materials = new Set<string>();

    for (const p of categoryScopedProducts) {
      const itemType = p.variations?.itemType || p.subCategory;
      if (itemType) types.add(itemType);
    }

    for (const p of typeScopedProducts) {
      if (p.variations?.material) materials.add(p.variations.material);
      for (const s of p.variations?.sizes || []) {
        if (!s.label) continue;
        const key = getCanonicalVariantKey(s.label);
        if (!sizesByKey.has(key)) {
          sizesByKey.set(key, s.label);
        }
      }
      for (const c of p.variations?.colors || []) {
        if (!c.label) continue;
        const key = getCanonicalVariantKey(c.label);
        if (!colorsByKey.has(key)) {
          colorsByKey.set(key, c.label);
        }
      }
    }

    const sortedSizes = Array.from(sizesByKey.values()).sort(
      (a, b) => getSizeSortOrder(a) - getSizeSortOrder(b)
    );

    return {
      types: Array.from(types),
      sizes: sortedSizes,
      colors: Array.from(colorsByKey.values()),
      materials: Array.from(materials),
    };
  }, [categoryScopedProducts, typeScopedProducts]);

  // Clear incompatible selectedSize/Color/Material when changing sub-type (e.g. Leash -> Collar)
  const handleSelectType = (nextType: string) => {
    const resolved = selectedType === nextType ? '' : nextType;
    setSelectedType(resolved);
    if (resolved) {
      const matchingProds = categoryScopedProducts.filter((p) =>
        variantLabelMatches(p.variations?.itemType || p.subCategory || '', resolved)
      );
      const validSizes = matchingProds.flatMap((p) => (p.variations?.sizes || []).map((s) => s.label));
      const validColors = matchingProds.flatMap((p) => (p.variations?.colors || []).map((c) => c.label));
      if (selectedSize && !validSizes.some((s) => variantLabelMatches(s, selectedSize))) {
        setSelectedSize('');
      }
      if (selectedColor && !validColors.some((c) => variantLabelMatches(c, selectedColor))) {
        setSelectedColor('');
      }
    }
  };

  // Fresh category change pushes a clean URL with incompatible filters cleared!
  const handleCategorySwitch = (nextCat?: CategoryId) => {
    onSelectCategory(nextCat);
  };

  const matchesSearchQuery = (p: Product, normalizedQ: string): boolean => {
    if (!normalizedQ) return true;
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
      ...(p.variations?.sizes || []).map(
        (s) => `${s.label} ${translateVariantValue(s.label, 'en')} ${getCompactVariantLabel(s.label, 'es')}`
      ),
      ...(p.variations?.colors || []).map(
        (c) => `${c.label} ${translateVariantValue(c.label, 'en')}`
      ),
      cat?.nameEs || '',
      cat?.nameEn || '',
      ...(cat?.searchAliases || []),
    ]
      .join(' ')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    return haystack.includes(normalizedQ);
  };

  // Shared availability + variant-aware matching (excludes exhausted-variation products under Solo disponibles!)
  const { primaryProducts, madeToOrderProducts, crossCatalogMatchCount } = useMemo(() => {
    if (isSelectedCategoryHidden) {
      return { primaryProducts: [], madeToOrderProducts: [], crossCatalogMatchCount: 0 };
    }

    const q = debouncedSearch
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const matchesBase = (p: Product) => {
      if (!matchesCategory(p)) return false;
      if (availableOnly && isProductUnavailable(p)) return false;

      if (selectedType) {
        const pType = p.variations?.itemType || p.subCategory || '';
        if (!variantLabelMatches(pType, selectedType)) return false;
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

      return matchesSearchQuery(p, q);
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
    const crossCount =
      selectedCategory && q && matched.length === 0
        ? products.filter(
            (p) => (!availableOnly || !isProductUnavailable(p)) && matchesSearchQuery(p, q)
          ).length
        : 0;

    if (availableOnly) {
      return {
        primaryProducts: sortList(
          matched.filter((p) => getEffectiveProductAvailability(p) === 'in_stock')
        ),
        madeToOrderProducts: sortList(
          matched.filter((p) => getEffectiveProductAvailability(p) === 'custom_order')
        ),
        crossCatalogMatchCount: crossCount,
      };
    }

    return {
      primaryProducts: sortList(matched),
      madeToOrderProducts: [],
      crossCatalogMatchCount: crossCount,
    };
  }, [
    products,
    catMap,
    selectedCategory,
    isSelectedCategoryHidden,
    isFrenosCombined,
    hasFrenosCharros,
    hasFrenosDeportivos,
    availableOnly,
    selectedType,
    selectedSize,
    selectedColor,
    selectedMaterial,
    priceBand,
    debouncedSearch,
    sortBy,
  ]);

  const totalShown = primaryProducts.length + madeToOrderProducts.length;

  /**
   * When "Solo disponibles" is OFF and a size/finish filter matches a sold-out variation,
   * show a clear badge on the card (e.g., "16″ agotada" / "16″ sold out").
   */
  const getSoldOutVariantNotice = (product: Product): string | undefined => {
    if (availableOnly || isProductUnavailable(product)) return undefined;
    const notes: string[] = [];
    if (selectedSize) {
      const matched = (product.variations?.sizes || []).find((s) =>
        variantLabelMatches(s.label, selectedSize)
      );
      if (matched && !matched.available) {
        notes.push(
          `${translateVariantValue(matched.label, lang)} ${t.variantSoldOutFem}`
        );
      }
    }
    if (selectedColor) {
      const matched = (product.variations?.colors || []).find((c) =>
        variantLabelMatches(c.label, selectedColor)
      );
      if (matched && !matched.available) {
        notes.push(
          `${translateVariantValue(matched.label, lang)} ${
            lang === 'es' ? 'agotado' : 'sold out'
          }`
        );
      }
    }
    return notes.length > 0 ? notes.join(' · ') : undefined;
  };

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
    if (!selectedCategory && previousCategory && visibleIdSet.has(previousCategory)) {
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
    selectedCategory === 'accesorios-perros' &&
    !isSelectedCategoryHidden &&
    facetOptions.types.length > 0;

  const showBitSubToggle = isBitCategory && hasFrenosCharros && hasFrenosDeportivos;

  // Ensure dropdown value is always a valid visible option (never blank/broken!)
  const selectCategoryValue = useMemo(() => {
    if (!selectedCategory || isSelectedCategoryHidden) return '';
    if (isFrenosCombined) return 'frenos';
    return selectedCategory;
  }, [selectedCategory, isSelectedCategoryHidden, isFrenosCombined]);

  const formatCategoryOptionLabel = (cat: Category) => {
    if (cat.id === 'accesorios-perros' && isCompactMobile) {
      return t.dogsShortTitle;
    }
    return lang === 'en' ? cat.nameEn : cat.nameEs;
  };

  // Heading supports clean wrapping + compact "Para perros" on narrow mobile
  const renderCatalogHeading = () => {
    if (isSelectedCategoryHidden) {
      return t.catalogTitle;
    }
    if (isFrenosCombined) {
      return t.allBitsLabel;
    }
    if (activeCategory?.id === 'accesorios-perros') {
      return (
        <>
          <span className="sm:hidden">{t.dogsShortTitle}</span>
          <span className="hidden sm:inline">
            {lang === 'en' ? activeCategory.nameEn : activeCategory.nameEs}
          </span>
        </>
      );
    }
    if (activeCategory) {
      return lang === 'en' ? activeCategory.nameEn : activeCategory.nameEs;
    }
    return t.catalogTitle;
  };

  return (
    <>
      <div className="min-h-[70vh] bg-white animate-fade-up">
        {/* Compact Light Merchandise-First Header */}
        <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-4 pb-3 sm:pt-7 sm:pb-5 space-y-3">
          {/* Compact Semantic Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[11.5px] font-medium text-neutral-600"
          >
            <button
              type="button"
              onClick={onNavigateHome}
              className="hover:text-neutral-950 transition-colors cursor-pointer"
            >
              {t.home}
            </button>
            <ChevronRight className="w-3 h-3 text-neutral-400 shrink-0" aria-hidden="true" />
            {selectedCategory && !isSelectedCategoryHidden ? (
              <>
                <button
                  type="button"
                  onClick={() => handleCategorySwitch(undefined)}
                  className="hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  {t.catalogTitle}
                </button>
                <ChevronRight className="w-3 h-3 text-neutral-400 shrink-0" aria-hidden="true" />
                <span className="text-neutral-950 font-semibold truncate" aria-current="page">
                  {isFrenosCombined
                    ? t.allBitsLabel
                    : activeCategory?.id === 'accesorios-perros' && isCompactMobile
                      ? t.dogsShortTitle
                      : activeCategory
                        ? lang === 'en'
                          ? activeCategory.nameEn
                          : activeCategory.nameEs
                        : t.catalogTitle}
                </span>
              </>
            ) : (
              <span className="text-neutral-950 font-semibold" aria-current="page">
                {t.catalogTitle}
              </span>
            )}
          </nav>

          {/* Row 1: Serif Title left (clean wrap, never clips) | Count right */}
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-neutral-950 leading-tight">
              {renderCatalogHeading()}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-neutral-600 shrink-0 whitespace-nowrap">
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
              maxLength={100}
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

          {/* Row 3: 2-Column Controls — Categoría | Filtros (compact on mobile, "Filtros y orden" on sm+) */}
          <div className="grid grid-cols-2 gap-2.5">
            <select
              aria-label={lang === 'es' ? 'Categoría' : 'Category'}
              value={selectCategoryValue}
              onChange={(e) => handleCategorySwitch(e.target.value || undefined)}
              className="w-full px-3 sm:px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-neutral-300 text-neutral-900 focus:outline-none focus:border-neutral-950 cursor-pointer"
            >
              <option value="">{lang === 'es' ? 'Categoría' : 'Category'}</option>
              {hasFrenosCharros && hasFrenosDeportivos && (
                <option value="frenos">{t.allBitsOptionLabel}</option>
              )}
              {visibleCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {formatCategoryOptionLabel(cat)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setFilterDrawerOpen(true)}
              className="px-3 sm:px-3.5 py-2.5 bg-white border border-neutral-300 hover:border-neutral-950 text-neutral-900 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-600 shrink-0 hidden sm:inline" />
                <span className="sm:hidden">{t.filtersShort}</span>
                <span className="hidden sm:inline">{t.filtersAndSort}</span>
                {drawerFilterCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-extrabold rounded-full bg-neutral-950 text-white shrink-0">
                    {drawerFilterCount}
                  </span>
                )}
              </span>
              <ChevronDown className="w-4 h-4 text-neutral-500 shrink-0" />
            </button>
          </div>

          {/* Frenos Combined Toggle: Todos | Charros | Deportivos */}
          {showBitSubToggle && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5" role="group" aria-label={t.allBitsLabel}>
              {(
                [
                  ['frenos', t.bitsAllChip],
                  ['frenos-charros', t.bitsCharrosChip],
                  ['frenos-deportivos', t.bitsDeportivosChip],
                ] as const
              ).map(([catKey, label]) => {
                const active = selectedCategory === catKey;
                return (
                  <button
                    key={catKey}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleCategorySwitch(catKey)}
                    className={`px-3.5 py-1.5 rounded-[2px] text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0a0a0a] text-white border-[#0a0a0a]'
                        : 'bg-white text-neutral-800 border-neutral-300 hover:border-neutral-950'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Dog Accessories 2-Row Quick Filters: Row 1 = Types, Row 2 = Scoped Sizes */}
          {showQuickDogTypeBar && (
            <div className="space-y-2 pt-1">
              {/* Row 1: Type pills */}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t.typeLabel}>
                <button
                  type="button"
                  aria-pressed={selectedType === ''}
                  onClick={() => handleSelectType('')}
                  className={`px-3 py-1.5 rounded-[2px] text-xs font-bold border transition-colors cursor-pointer ${
                    selectedType === ''
                      ? 'bg-[#0a0a0a] text-white border-[#0a0a0a]'
                      : 'bg-white text-neutral-800 border-neutral-300 hover:border-neutral-950'
                  }`}
                >
                  {lang === 'es' ? 'Todos' : 'All'}
                </button>
                {facetOptions.types.map((typeLabel) => {
                  const active = selectedType !== '' && variantLabelMatches(typeLabel, selectedType);
                  const displayType =
                    isCompactMobile && lang === 'es' && typeLabel === 'Correa / Leash'
                      ? 'Correa'
                      : translateVariantValue(typeLabel, lang);
                  return (
                    <button
                      key={typeLabel}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectType(typeLabel)}
                      className={`px-3 py-1.5 rounded-[2px] text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0a0a0a] text-white border-[#0a0a0a]'
                          : 'bg-white text-neutral-800 border-neutral-300 hover:border-neutral-950'
                      }`}
                    >
                      {displayType}
                    </button>
                  );
                })}
              </div>

              {/* Row 2: Dynamically scoped Size/Length pills underneath */}
              {facetOptions.sizes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={sizeLabel}>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mr-1">
                    {sizeLabel}:
                  </span>
                  {facetOptions.sizes.map((sz) => {
                    const displaySz = getCompactVariantLabel(sz, lang);
                    const canonicalValue = getCompactVariantLabel(sz, 'es');
                    const active = selectedSize !== '' && variantLabelMatches(sz, selectedSize);
                    return (
                      <button
                        key={getCanonicalVariantKey(sz)}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedSize(active ? '' : canonicalValue)}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-[2px] text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0a0a0a] text-white border-[#0a0a0a] ring-2 ring-neutral-950/15'
                            : 'bg-neutral-50 border-neutral-300 text-neutral-800 hover:border-neutral-950'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 shrink-0" />}
                        <span>{displaySz}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Active removable filter chips (avoid duplicating type/size chips already shown in the dog quick-filter rows) */}
          {((!showQuickDogTypeBar && (selectedType || selectedSize)) ||
            selectedColor ||
            selectedMaterial ||
            priceBand !== 'all' ||
            availableOnly ||
            sortBy !== 'newest') && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {!showQuickDogTypeBar && selectedType && (
                <button
                  type="button"
                  onClick={() => handleSelectType('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>{translateVariantValue(selectedType, lang)}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {!showQuickDogTypeBar && selectedSize && (
                <button
                  type="button"
                  onClick={() => setSelectedSize('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>{translateVariantValue(selectedMaterial, lang)}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {priceBand !== 'all' && (
                <button
                  type="button"
                  onClick={() => setPriceBand('all')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>{priceBandLabel[priceBand]}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {availableOnly && (
                <button
                  type="button"
                  onClick={() => setAvailableOnly(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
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
          {isSelectedCategoryHidden ? (
            <div className="py-16 text-center border border-dashed border-neutral-300 bg-neutral-50 px-4 space-y-3">
              <p className="text-base font-bold text-neutral-900">{t.categoryHiddenTitle}</p>
              <p className="text-xs sm:text-sm text-neutral-600">{t.categoryHiddenDesc}</p>
              <button
                type="button"
                onClick={() => onSelectCategory(undefined)}
                className="mt-2 px-5 py-2.5 bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                {lang === 'es' ? 'Ver todo el catálogo' : 'Browse full catalog'}
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-neutral-300 bg-neutral-50 px-4 space-y-2">
              <p className="text-base font-bold text-neutral-900">{t.emptyCatalogTitle}</p>
              <p className="text-xs sm:text-sm text-neutral-600 max-w-md mx-auto">
                {t.emptyCatalogDesc}
              </p>
            </div>
          ) : primaryProducts.length > 0 ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                {primaryProducts.slice(0, visibleLimit).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    categories={categories}
                    lang={lang}
                    soldOutVariantNotice={getSoldOutVariantNotice(product)}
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

              {primaryProducts.length > visibleLimit && (
                <div className="mt-7 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + CATALOG_PAGE_SIZE)}
                    className="px-6 py-3 border border-neutral-950 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {t.loadMoreBtn(primaryProducts.length - visibleLimit)}
                  </button>
                </div>
              )}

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
                        soldOutVariantNotice={getSoldOutVariantNotice(product)}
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

              <p className="mt-8 text-center text-[11px] text-neutral-600">{t.priceDisclaimer}</p>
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
            <div className="py-16 px-5 text-center border border-dashed border-neutral-300 bg-neutral-50 space-y-3">
              <p className="text-sm font-semibold text-neutral-800">
                {crossCatalogMatchCount > 0
                  ? t.searchFoundElsewhere(crossCatalogMatchCount)
                  : t.noProductsFound}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {crossCatalogMatchCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelectCategory(undefined, { search: search.trim() })}
                    className="px-5 py-2.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 transition-colors cursor-pointer"
                  >
                    {t.searchAllCatalogBtn(crossCatalogMatchCount)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className={`px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    crossCatalogMatchCount > 0
                      ? 'border border-neutral-300 bg-white text-neutral-900 hover:border-neutral-950'
                      : 'bg-neutral-950 text-white hover:bg-neutral-800'
                  }`}
                >
                  {t.clearFilters}
                </button>
              </div>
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
              {t.filtersAndSort}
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
                value={selectCategoryValue}
                onChange={(e) => handleCategorySwitch(e.target.value || undefined)}
                className="w-full p-2.5 text-sm font-semibold bg-white border border-neutral-300 focus:outline-none focus:border-neutral-950"
              >
                <option value="">{t.allCategories}</option>
                {hasFrenosCharros && hasFrenosDeportivos && (
                  <option value="frenos">{t.allBitsOptionLabel}</option>
                )}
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

            {/* 3. CATEGORY-RELEVANT & SUB-TYPE-SCOPED VARIATION FILTERS ONLY */}
            {selectedCategory && !isSelectedCategoryHidden && facetOptions.types.length > 0 && (
              <div className="pt-2 border-t border-neutral-200">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                  {t.typeLabel}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {facetOptions.types.map((typeVal) => {
                    const active = selectedType !== '' && variantLabelMatches(typeVal, selectedType);
                    return (
                      <button
                        key={typeVal}
                        type="button"
                        onClick={() => handleSelectType(typeVal)}
                        className={`px-3 py-1.5 rounded-[2px] text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-neutral-950 text-white border-neutral-950'
                            : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950'
                        }`}
                      >
                        {translateVariantValue(typeVal, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedCategory && !isSelectedCategoryHidden && facetOptions.sizes.length > 0 && (
              <div className="pt-2 border-t border-neutral-200">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                  {sizeLabel}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {facetOptions.sizes.map((sz) => {
                    const active = selectedSize !== '' && variantLabelMatches(sz, selectedSize);
                    const canonicalValue = getCompactVariantLabel(sz, 'es');
                    return (
                      <button
                        key={getCanonicalVariantKey(sz)}
                        type="button"
                        onClick={() => setSelectedSize(active ? '' : canonicalValue)}
                        className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-neutral-950 text-white border-neutral-950'
                            : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950'
                        }`}
                      >
                        {getCompactVariantLabel(sz, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedCategory && !isSelectedCategoryHidden && facetOptions.colors.length > 0 && (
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
                        className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold border transition-colors cursor-pointer ${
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

            {selectedCategory && !isSelectedCategoryHidden && facetOptions.materials.length > 0 && (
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
                      className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold border transition-colors cursor-pointer ${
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
                      className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold border transition-colors cursor-pointer ${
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
