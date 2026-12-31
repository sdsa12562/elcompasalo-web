import React, { useEffect, useMemo, useState } from 'react';
import { Check, Search, SlidersHorizontal, X } from 'lucide-react';
import { buildCategoryMap } from '../data/categories';
import { getT } from '../i18n/translations';
import { Category, CategoryId, Language, Product } from '../types';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  lang: Language;
  products: Product[];
  categories: Category[];
  selectedCategory?: CategoryId;
  initialSearch?: string;
  onSelectCategory: (categoryId?: CategoryId) => void;
  onSelectProduct: (slug: string) => void;
}

type SortMode = 'newest' | 'price_asc' | 'price_desc';
type PriceBand = 'all' | 'under_50' | '50_150' | '150_500' | 'over_500';

export const CatalogView: React.FC<CatalogViewProps> = ({
  lang,
  products,
  categories,
  selectedCategory,
  initialSearch = '',
  onSelectCategory,
  onSelectProduct,
}) => {
  const t = getT(lang);
  const [search, setSearch] = useState(initialSearch);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortMode>('newest');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Variation & attribute filters
  const [selectedType, setSelectedType] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedMaterial, setSelectedMaterial] = useState<string>('');
  const [priceBand, setPriceBand] = useState<PriceBand>('all');

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  // Reset variation sub-filters when switching main category
  useEffect(() => {
    setSelectedType('');
    setSelectedSize('');
    setSelectedColor('');
    setSelectedMaterial('');
  }, [selectedCategory]);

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
  const bannerImage = activeCategory?.coverImage || '/images/hero-ranch.jpg';

  // Products scoped to the selected category (for deriving relevant attribute filter chips)
  const categoryScopedProducts = useMemo(
    () => (selectedCategory ? products.filter((p) => p.categoryId === selectedCategory) : products),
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

  const filteredProducts = useMemo(() => {
    const q = search
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const list = products.filter((p) => {
      if (selectedCategory && p.categoryId !== selectedCategory) return false;
      if (availableOnly && p.status === 'sold') return false;

      if (selectedType) {
        const pType = p.variations?.itemType || p.subCategory || '';
        if (pType !== selectedType) return false;
      }

      if (selectedSize) {
        const hasSize = (p.variations?.sizes || []).some((s) => s.label === selectedSize);
        if (!hasSize) return false;
      }

      if (selectedColor) {
        const hasColor = (p.variations?.colors || []).some((c) => c.label === selectedColor);
        if (!hasColor) return false;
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
        p.descriptionEs,
        p.descriptionEn || '',
        p.sku,
        p.subCategory || '',
        p.variations?.itemType || '',
        p.variations?.material || '',
        ...(p.variations?.sizes || []).map((s) => s.label),
        ...(p.variations?.colors || []).map((c) => c.label),
        cat?.nameEs || '',
        cat?.nameEn || '',
        ...(cat?.searchAliases || []),
      ]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortBy === 'price_asc') {
      sorted.sort(
        (a, b) => (a.priceUsd ?? Number.MAX_SAFE_INTEGER) - (b.priceUsd ?? Number.MAX_SAFE_INTEGER)
      );
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => (b.priceUsd ?? -1) - (a.priceUsd ?? -1));
    } else {
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return sorted;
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

  const activeFilterCount =
    (selectedCategory ? 1 : 0) +
    (availableOnly ? 1 : 0) +
    (search.trim() ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0) +
    (selectedType ? 1 : 0) +
    (selectedSize ? 1 : 0) +
    (selectedColor ? 1 : 0) +
    (selectedMaterial ? 1 : 0) +
    (priceBand !== 'all' ? 1 : 0);

  const priceBandLabel: Record<PriceBand, string> = {
    all: lang === 'es' ? 'Todos los precios' : 'All prices',
    under_50: lang === 'es' ? 'Hasta $50' : 'Under $50',
    '50_150': '$50 – $150',
    '150_500': '$150 – $500',
    over_500: lang === 'es' ? 'Más de $500' : '$500+',
  };

  const showQuickDogTypeBar = selectedCategory === 'accesorios-perros' && facetOptions.types.length > 0;

  return (
    <>
      <div className="min-h-[70vh] bg-white animate-fade-up">
        {/* Collection Banner */}
        <section className="relative bg-[#7d8084] text-white overflow-hidden">
          <div className="absolute inset-0">
            {activeCategory ? (
              <img
                src={bannerImage}
                alt={lang === 'en' ? activeCategory.nameEn : activeCategory.nameEs}
                className="w-full h-full object-contain object-center mix-blend-multiply opacity-90 scale-105"
              />
            ) : (
              <img
                src={bannerImage}
                alt={t.catalogTitle}
                className="w-full h-full object-cover object-center opacity-55"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/30" />
          </div>

          <div className="relative w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-9 pb-6 sm:pt-14 sm:pb-8 flex flex-col justify-between min-h-[200px] sm:min-h-[245px]">
            <div className="text-center max-w-2xl mx-auto">
              <p className="text-[11px] sm:text-xs font-medium tracking-wide text-neutral-300">
                {t.home} / {t.allCatalog}
                {activeCategory
                  ? ` / ${lang === 'en' ? activeCategory.nameEn : activeCategory.nameEs}`
                  : ''}
              </p>

              <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
                {activeCategory
                  ? lang === 'en'
                    ? activeCategory.nameEn
                    : activeCategory.nameEs
                  : t.catalogTitle}
              </h1>

              {activeCategory && (
                <p className="mt-2 text-xs sm:text-sm text-neutral-300 max-w-lg mx-auto">
                  {lang === 'en' ? activeCategory.descriptionEn : activeCategory.descriptionEs}
                </p>
              )}
            </div>

            <div className="mt-7 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(true)}
                className="inline-flex items-center gap-2.5 px-4 py-2 rounded-md border border-white/45 bg-black/35 backdrop-blur-xs hover:bg-white hover:text-neutral-950 text-xs sm:text-sm font-semibold text-white transition-all duration-200 active:scale-95 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>{lang === 'es' ? 'Filtrar y ordenar' : 'Filter and sort'}</span>
                {activeFilterCount > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center w-5 h-5 text-[10px] font-extrabold rounded-full bg-white text-neutral-950">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <p className="text-xs sm:text-sm font-medium text-neutral-200">
                {t.showingProducts(filteredProducts.length)}
              </p>
            </div>
          </div>
        </section>

        {/* Clean Quick-Filter Pills for Dog Accessories (Collar / Correa-Leash / Pechera + Sizes/Colors) */}
        {showQuickDogTypeBar && (
          <div className="border-b border-neutral-200 bg-neutral-50">
            <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedType('')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  selectedType === ''
                    ? 'bg-neutral-950 text-white'
                    : 'bg-white border border-neutral-300 text-neutral-700 hover:border-neutral-950'
                }`}
              >
                {lang === 'es' ? 'Todos' : 'All'}
              </button>
              {facetOptions.types.map((typeLabel) => (
                <button
                  key={typeLabel}
                  type="button"
                  onClick={() => setSelectedType(selectedType === typeLabel ? '' : typeLabel)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    selectedType === typeLabel
                      ? 'bg-neutral-950 text-white'
                      : 'bg-white border border-neutral-300 text-neutral-700 hover:border-neutral-950'
                  }`}
                >
                  {typeLabel}
                </button>
              ))}
              {facetOptions.sizes.length > 0 && (
                <span className="hidden sm:inline text-neutral-300 mx-1">|</span>
              )}
              {facetOptions.sizes.slice(0, 4).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(selectedSize === sz ? '' : sz)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    selectedSize === sz
                      ? 'bg-neutral-950 text-white'
                      : 'bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-950'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active Filter Chips */}
        {(selectedCategory ||
          search.trim() ||
          availableOnly ||
          selectedType ||
          selectedSize ||
          selectedColor ||
          selectedMaterial ||
          priceBand !== 'all' ||
          sortBy !== 'newest') && (
          <div className="border-b border-neutral-200 bg-white">
            <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-2.5 flex flex-wrap items-center gap-2">
              {activeCategory && (
                <button
                  type="button"
                  onClick={() => onSelectCategory(undefined)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-950 text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
                >
                  <span>{lang === 'en' ? activeCategory.nameEn : activeCategory.nameEs}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {selectedType && (
                <button
                  type="button"
                  onClick={() => setSelectedType('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-300 text-neutral-900 text-xs font-semibold hover:border-neutral-950 cursor-pointer"
                >
                  <span>{selectedType}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {selectedSize && (
                <button
                  type="button"
                  onClick={() => setSelectedSize('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-300 text-neutral-900 text-xs font-semibold hover:border-neutral-950 cursor-pointer"
                >
                  <span>
                    {t.sizeLabel}: {selectedSize}
                  </span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {selectedColor && (
                <button
                  type="button"
                  onClick={() => setSelectedColor('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-300 text-neutral-900 text-xs font-semibold hover:border-neutral-950 cursor-pointer"
                >
                  <span>
                    {t.colorLabel}: {selectedColor}
                  </span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {selectedMaterial && (
                <button
                  type="button"
                  onClick={() => setSelectedMaterial('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-300 text-neutral-900 text-xs font-semibold hover:border-neutral-950 cursor-pointer"
                >
                  <span>{selectedMaterial}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {priceBand !== 'all' && (
                <button
                  type="button"
                  onClick={() => setPriceBand('all')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-300 text-neutral-900 text-xs font-semibold hover:border-neutral-950 cursor-pointer"
                >
                  <span>{priceBandLabel[priceBand]}</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {search.trim() && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-neutral-300 text-neutral-800 text-xs font-semibold hover:border-neutral-950 cursor-pointer"
                >
                  <span>“{search.trim()}”</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {availableOnly && (
                <button
                  type="button"
                  onClick={() => setAvailableOnly(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-neutral-300 text-neutral-800 text-xs font-semibold hover:border-neutral-950 cursor-pointer"
                >
                  <span>{t.filterAvailableOnly}</span>
                  <X className="w-3.5 h-3.5" />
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
          </div>
        )}

        {/* Product Grid */}
        <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-12">
          {filteredProducts.length > 0 ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    categories={categories}
                    lang={lang}
                    onSelect={onSelectProduct}
                  />
                ))}
              </div>
              <p className="mt-8 text-center text-[11px] text-neutral-500">{t.priceDisclaimer}</p>
            </>
          ) : (
            <div className="py-20 text-center border border-dashed border-neutral-300 bg-neutral-50">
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

      {/* Smooth Full-Viewport Slide-Over Filter & Sort Drawer */}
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
              {lang === 'es' ? 'Filtrar y ordenar' : 'Filter and sort'}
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
            {/* Search */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                {t.searchBtn}
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full pl-10 pr-8 py-2.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-950"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-950 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Type filter (Collar / Correa-Leash / Pechera) */}
            {facetOptions.types.length > 0 && (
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
                      {typeVal}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size filter */}
            {facetOptions.sizes.length > 0 && (
              <div className="pt-2 border-t border-neutral-200">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                  {t.sizeLabel}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {facetOptions.sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(selectedSize === sz ? '' : sz)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        selectedSize === sz
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Color filter */}
            {facetOptions.colors.length > 0 && (
              <div className="pt-2 border-t border-neutral-200">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                  {t.colorLabel}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {facetOptions.colors.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSelectedColor(selectedColor === col ? '' : col)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        selectedColor === col
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950'
                      }`}
                    >
                      {col}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Material filter */}
            {facetOptions.materials.length > 0 && (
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
                      {mat}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Price Range */}
            <div className="pt-2 border-t border-neutral-200">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
                {lang === 'es' ? 'Rango de precio (USD)' : 'Price range (USD)'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'under_50', '50_150', '150_500', 'over_500'] as PriceBand[]).map((band) => (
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
                ))}
              </div>
            </div>

            {/* Sort order */}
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
                    className={`w-full px-3.5 py-2.5 text-left text-sm font-medium rounded-md border flex items-center justify-between transition-colors cursor-pointer ${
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

            {/* Availability toggle */}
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

            {/* Category picker */}
            <div className="pt-2 border-t border-neutral-200">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-500 mb-2.5">
                {lang === 'es' ? 'Categoría' : 'Category'}
              </label>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory(undefined);
                    setFilterDrawerOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-sm rounded-md flex items-center justify-between cursor-pointer transition-colors ${
                    !selectedCategory
                      ? 'bg-neutral-950 text-white font-bold'
                      : 'text-neutral-700 hover:bg-neutral-100 font-medium'
                  }`}
                >
                  <span>{t.allCategories}</span>
                  {!selectedCategory && <Check className="w-4 h-4" />}
                </button>
                {visibleCategories.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        setFilterDrawerOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left text-sm rounded-md flex items-center justify-between cursor-pointer transition-colors ${
                        active
                          ? 'bg-neutral-950 text-white font-bold'
                          : 'text-neutral-700 hover:bg-neutral-100 font-medium'
                      }`}
                    >
                      <span>{lang === 'en' ? cat.nameEn : cat.nameEs}</span>
                      {active && <Check className="w-4 h-4" />}
                    </button>
                  );
                })}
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
              {lang === 'es'
                ? `Ver (${filteredProducts.length})`
                : `Show (${filteredProducts.length})`}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
};
