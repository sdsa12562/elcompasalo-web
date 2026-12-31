import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Phone,
  Share2,
  X,
} from 'lucide-react';
import { buildCategoryMap } from '../data/categories';
import { getT } from '../i18n/translations';
import { Category, CategoryId, Language, Product, SiteSettings } from '../types';
import {
  buildProductInquiryMessage,
  buildSmsHref,
  buildTelHref,
  buildWhatsAppHref,
  CatalogNavOptions,
  formatPrice,
  getLiveCurrentProductUrl,
  SelectedVariantSummary,
} from '../utils/contact';
import {
  getVariantGroupLabels,
  translateVariantValue,
  variantLabelMatches,
} from '../utils/variants';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  categories: Category[];
  lang: Language;
  settings: SiteSettings;
  onBack: (fallbackCategoryId?: CategoryId) => void;
  onNavigateCatalog: (categoryId?: CategoryId, options?: CatalogNavOptions) => void;
  onSelectProduct: (slug: string) => void;
  onActiveSelectionChange: (selection: SelectedVariantSummary) => void;
}

interface InitialOptionState {
  selected: string;
  unavailable: string | null;
}

function resolveOptionFromUrl(
  options: { label: string; available: boolean }[],
  paramKey: 'talla' | 'color'
): InitialOptionState {
  const queryVal = new URLSearchParams(window.location.search).get(paramKey);
  if (queryVal) {
    const matched = options.find((o) => variantLabelMatches(o.label, queryVal));
    if (matched) {
      if (matched.available) {
        return { selected: matched.label, unavailable: null };
      }
      // Requested size/finish is sold out: NEVER draft it as available and do NOT silently switch
      return { selected: '', unavailable: matched.label };
    }
  }
  const firstAvail = options.find((o) => o.available)?.label || '';
  return { selected: firstAvail, unavailable: null };
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  allProducts,
  categories,
  lang,
  settings,
  onBack,
  onNavigateCatalog,
  onSelectProduct,
  onActiveSelectionChange,
}) => {
  const t = getT(lang);
  const catMap = useMemo(() => buildCategoryMap(categories), [categories]);
  const category = catMap[product.categoryId];

  const sizes = useMemo(() => product.variations?.sizes || [], [product.variations]);
  const colors = useMemo(() => product.variations?.colors || [], [product.variations]);

  const initialSizeState = useMemo(() => resolveOptionFromUrl(sizes, 'talla'), [sizes]);
  const initialColorState = useMemo(() => resolveOptionFromUrl(colors, 'color'), [colors]);

  const [selectedSize, setSelectedSize] = useState<string>(initialSizeState.selected);
  const [requestedUnavailableSize, setRequestedUnavailableSize] = useState<string | null>(
    initialSizeState.unavailable
  );
  const [selectedColor, setSelectedColor] = useState<string>(initialColorState.selected);
  const [requestedUnavailableColor, setRequestedUnavailableColor] = useState<string | null>(
    initialColorState.unavailable
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Re-initialize when navigating to a different product
  useEffect(() => {
    setActiveIndex(0);
    const sz = resolveOptionFromUrl(product.variations?.sizes || [], 'talla');
    const col = resolveOptionFromUrl(product.variations?.colors || [], 'color');
    setSelectedSize(sz.selected);
    setRequestedUnavailableSize(sz.unavailable);
    setSelectedColor(col.selected);
    setRequestedUnavailableColor(col.unavailable);
  }, [product.id, product.variations]);

  const hasUnavailableSelection = Boolean(requestedUnavailableSize || requestedUnavailableColor);

  const currentSelection: SelectedVariantSummary = useMemo(
    () => ({
      itemType: product.variations?.itemType || product.subCategory,
      size: selectedSize || undefined,
      color: selectedColor || undefined,
      unavailableSize: requestedUnavailableSize || undefined,
      unavailableColor: requestedUnavailableColor || undefined,
    }),
    [
      product.variations?.itemType,
      product.subCategory,
      selectedSize,
      selectedColor,
      requestedUnavailableSize,
      requestedUnavailableColor,
    ]
  );

  // Sync active selection to parent so Header ContactModal & FloatingWhatsApp share exact SKU + state
  useEffect(() => {
    onActiveSelectionChange(currentSelection);
  }, [currentSelection, onActiveSelectionChange]);

  // Keep URL query params aligned with deliberate selection (or preserved unavailable query)
  useEffect(() => {
    const params = new URLSearchParams();
    const urlSize = selectedSize || requestedUnavailableSize || '';
    const urlColor = selectedColor || requestedUnavailableColor || '';
    if (urlSize) params.set('talla', urlSize);
    if (urlColor) params.set('color', urlColor);
    const qs = params.toString();
    const target = `/producto/${product.slug}${qs ? `?${qs}` : ''}`;
    if (window.location.pathname + window.location.search !== target) {
      window.history.replaceState(window.history.state, '', target);
    }
  }, [
    product.slug,
    selectedSize,
    requestedUnavailableSize,
    selectedColor,
    requestedUnavailableColor,
  ]);

  // Switch displayed photo if selected color/finish has its own dedicated imageUrl
  const selectedColorObj = colors.find((c) => c.label === selectedColor);
  const selectedSizeObj = sizes.find((s) => s.label === selectedSize);
  const baseImages =
    product.images.length > 0
      ? product.images
      : [category?.coverImage || '/images/montura-charra.jpg'];

  const images = useMemo(() => {
    if (selectedColorObj?.imageUrl && !baseImages.includes(selectedColorObj.imageUrl)) {
      return [selectedColorObj.imageUrl, ...baseImages];
    }
    return baseImages;
  }, [baseImages, selectedColorObj?.imageUrl]);

  useEffect(() => {
    if (selectedColorObj?.imageUrl) {
      const idx = images.indexOf(selectedColorObj.imageUrl);
      if (idx >= 0) setActiveIndex(idx);
    }
  }, [selectedColorObj?.imageUrl, images]);

  const title = lang === 'en' && product.nameEn ? product.nameEn : product.nameEs;
  const description =
    lang === 'en' && product.descriptionEn ? product.descriptionEn : product.descriptionEs;
  const priceText = formatPrice(product, lang);
  const inquiryMsg = buildProductInquiryMessage(product, lang, settings, currentSelection);
  const isSold = product.status === 'sold';

  const { sizeLabel, colorLabel } = getVariantGroupLabels(product.categoryId, lang);

  // Subtle top metadata line (e.g. "ADULTO · PIEL NEGRA MATE")
  const metaParts: string[] = [];
  if (product.adultOnly) metaParts.push(t.adultOnlyTag);
  if (product.variations?.itemType) {
    metaParts.push(translateVariantValue(product.variations.itemType, lang));
  }
  if (product.variations?.material) {
    metaParts.push(translateVariantValue(product.variations.material, lang));
  }

  const statusLabelMap = {
    available: { label: t.statusAvailable, cls: 'text-neutral-600' },
    last_one: { label: t.statusLastOne, cls: 'text-neutral-950 font-bold' },
    custom_order: { label: t.statusCustom, cls: 'text-neutral-700' },
    sold: { label: t.statusSold, cls: 'text-red-600 font-bold' },
  }[product.status];

  const picturedFinish = product.variations?.picturedFinish;
  const showFinishPhotoNote =
    !selectedColorObj?.imageUrl && Boolean(picturedFinish) && colors.length > 1;

  // Compact active selection string (only AVAILABLE choices!)
  const selectionBarText = [
    selectedSize ? translateVariantValue(selectedSize, lang) : '',
    selectedColor ? translateVariantValue(selectedColor, lang) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const unavailableDisplay = [
    requestedUnavailableSize ? translateVariantValue(requestedUnavailableSize, lang) : '',
    requestedUnavailableColor ? translateVariantValue(requestedUnavailableColor, lang) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  // Action button label for finding available items matching the sold-out size/finish
  const browseSimilarFilterLabel = useMemo(() => {
    const val = unavailableDisplay;
    if (product.categoryId === 'monturas') {
      return lang === 'es' ? `Ver monturas de ${val}` : `See ${val} saddles`;
    }
    const catName = category
      ? lang === 'en'
        ? category.nameEn.toLowerCase()
        : category.nameEs.toLowerCase()
      : lang === 'es'
        ? 'artículos'
        : 'items';
    return lang === 'es' ? `Ver ${catName} en ${val}` : `See ${catName} in ${val}`;
  }, [unavailableDisplay, product.categoryId, category, lang]);

  // Suppress blank spec rows publicly
  const visibleSpecs = useMemo(
    () =>
      product.specs.filter((spec) => {
        const lbl = (lang === 'en' && spec.labelEn ? spec.labelEn : spec.labelEs).trim();
        const val = (lang === 'en' && spec.valueEn ? spec.valueEn : spec.valueEs).trim();
        return lbl !== '' && val !== '';
      }),
    [product.specs, lang]
  );

  // Sold-item recommendations: strictly prioritize available items from the SAME category first!
  const soldAlternatives = useMemo(() => {
    if (!isSold) return [];
    const sameCatAvail = allProducts.filter(
      (p) => p.id !== product.id && p.categoryId === product.categoryId && p.status !== 'sold'
    );
    if (sameCatAvail.length > 0) return sameCatAvail.slice(0, 4);

    // Only fall back to same group (horse or dog) if the category has zero other available items
    const productGroup = category?.group;
    const sameGroupAvail = allProducts.filter(
      (p) =>
        p.id !== product.id &&
        p.status !== 'sold' &&
        (!productGroup || catMap[p.categoryId]?.group === productGroup)
    );
    return sameGroupAvail.slice(0, 3);
  }, [isSold, allProducts, product.id, product.categoryId, category?.group, catMap]);

  // Related items: prioritize same-category available items (never unrelated featured saddles on dog gear!)
  const related = useMemo(() => {
    const sameCat = allProducts.filter(
      (p) => p.id !== product.id && p.categoryId === product.categoryId && p.status !== 'sold'
    );
    if (sameCat.length >= 2 || category?.group === 'perros') {
      return sameCat.slice(0, 4);
    }
    const sameGroup = allProducts.filter(
      (p) =>
        p.id !== product.id &&
        p.categoryId !== product.categoryId &&
        p.status !== 'sold' &&
        (!category?.group || catMap[p.categoryId]?.group === category.group)
    );
    return [...sameCat, ...sameGroup].slice(0, 4);
  }, [allProducts, product.id, product.categoryId, category?.group, catMap]);

  const showPerItemCustomPromise =
    Boolean(product.customizable) || product.status === 'custom_order';

  const scrollToSoldAlternatives = () => {
    const el = document.getElementById('sold-alternatives');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onBack(product.categoryId);
    }
  };

  const handleShare = async () => {
    const url = getLiveCurrentProductUrl(product, currentSelection);
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Fallback to clipboard copy if share sheet dismissed/blocked
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      prompt(lang === 'es' ? 'Copia este enlace:' : 'Copy this link:', url);
    }
  };

  const backButtonCategoryName =
    product.categoryId === 'accesorios-perros'
      ? {
          mobile: t.dogsShortTitle,
          desktop: category ? (lang === 'en' ? category.nameEn : category.nameEs) : t.backToCatalog,
        }
      : {
          mobile: category ? (lang === 'en' ? category.nameEn : category.nameEs) : t.backToCatalog,
          desktop: category ? (lang === 'en' ? category.nameEn : category.nameEs) : t.backToCatalog,
        };

  return (
    <>
      <div className="bg-white min-h-screen animate-fade-up">
        {/* 1. Slim Top Bar: ← Monturas | ECS-M002 */}
        <div className="border-b border-neutral-100 bg-white">
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onBack(product.categoryId)}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-900 hover:text-neutral-500 transition-colors cursor-pointer min-w-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="sm:hidden truncate">{backButtonCategoryName.mobile}</span>
              <span className="hidden sm:inline truncate">{backButtonCategoryName.desktop}</span>
            </button>

            <span className="text-xs font-mono text-neutral-500 shrink-0">{product.sku}</span>
          </div>
        </div>

        {/* Main Product Layout */}
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-4 pb-10 sm:py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
            {/* 2. Clean Square Photo Gallery */}
            <div className="lg:col-span-6 space-y-2.5">
              <div className="relative aspect-square bg-white border border-neutral-200 overflow-hidden">
                <img
                  src={images[activeIndex] || images[0]}
                  alt={title}
                  onClick={() => setZoomOpen(true)}
                  className={`w-full h-full object-contain p-4 sm:p-6 cursor-zoom-in ${
                    isSold ? 'opacity-60 grayscale' : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom"
                  className="absolute top-3 left-3 p-2 bg-white/95 border border-neutral-200 text-neutral-800 hover:bg-neutral-950 hover:text-white transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                {images.length > 1 && (
                  <span className="absolute bottom-3 right-3 px-2 py-0.5 text-[11px] font-bold bg-black/75 text-white">
                    {activeIndex + 1}/{images.length}
                  </span>
                )}
              </div>

              {/* Explicit finish photo caption for multi-finish items */}
              {showFinishPhotoNote && picturedFinish && (
                <p className="text-[11.5px] text-neutral-500">
                  {t.picturedFinishPrefix}{' '}
                  <strong className="font-semibold text-neutral-800">
                    {translateVariantValue(picturedFinish, lang)}
                  </strong>
                  {selectedColor && !variantLabelMatches(picturedFinish, selectedColor) && (
                    <span>
                      {' '}
                      · {lang === 'es' ? 'Seleccionado' : 'Selected'}:{' '}
                      <strong className="font-semibold text-neutral-950">
                        {translateVariantValue(selectedColor, lang)}
                      </strong>
                    </span>
                  )}
                </p>
              )}

              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {images.map((img, i) => (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() => setActiveIndex(i)}
                      className={`w-18 h-18 shrink-0 bg-white border-2 p-1 overflow-hidden cursor-pointer transition-colors ${
                        i === activeIndex
                          ? 'border-neutral-950'
                          : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <img
                        src={img}
                        alt={`${title} ${i + 1}`}
                        className="w-full h-full object-contain"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Clean Uncluttered Product Details Column */}
            <div className="lg:col-span-6 space-y-5">
              <div>
                {metaParts.length > 0 && (
                  <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                    {metaParts.join(' · ')}
                  </p>
                )}

                <h1 className="mt-1.5 font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-neutral-950 leading-tight">
                  {title}
                </h1>

                <div className="mt-3 flex items-baseline justify-between gap-4">
                  <p
                    className={`text-lg sm:text-2xl font-extrabold tracking-tight ${
                      isSold ? 'line-through text-neutral-400' : 'text-neutral-950'
                    }`}
                  >
                    {priceText}
                  </p>
                  <span className={`text-xs sm:text-sm ${statusLabelMap.cls}`}>
                    {statusLabelMap.label}
                  </span>
                </div>
              </div>

              {/* Whole-Item Sold Notice + Same-Category Available Alternatives */}
              {isSold && (
                <div id="sold-alternatives" className="space-y-4 pt-1 scroll-mt-20">
                  <div className="p-4 bg-red-50 border-l-4 border-red-600 text-sm text-neutral-900 font-medium">
                    {t.soldNotice}
                  </div>

                  {soldAlternatives.length > 0 && (
                    <div className="p-4 bg-neutral-50 border border-neutral-950 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-neutral-950">
                          {t.soldAlternativesTitle}
                        </h2>
                        <button
                          type="button"
                          onClick={() => onNavigateCatalog(product.categoryId)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold underline text-neutral-700 hover:text-neutral-950 cursor-pointer"
                        >
                          <span>{t.viewAll}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {soldAlternatives.map((alt) => {
                          const altTitle = lang === 'en' && alt.nameEn ? alt.nameEn : alt.nameEs;
                          return (
                            <button
                              key={alt.id}
                              type="button"
                              onClick={() => onSelectProduct(alt.slug)}
                              className="bg-white border border-neutral-200 hover:border-neutral-950 p-2.5 text-left flex sm:flex-col items-center sm:items-stretch gap-3 sm:gap-2 transition-colors cursor-pointer"
                            >
                              <img
                                src={alt.images[0] || '/images/montura-charra.jpg'}
                                alt={altTitle}
                                className="w-14 h-14 sm:w-full sm:h-24 object-contain bg-white shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-neutral-950 line-clamp-2 leading-snug">
                                  {altTitle}
                                </p>
                                <p className="mt-1 text-xs font-black text-neutral-900">
                                  {formatPrice(alt, lang)}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Sold-Out Variation Notice (e.g., opened ECS-M001 with ?talla=16″ or sold-out finish) */}
              {!isSold && hasUnavailableSelection && (
                <div
                  id="unavailable-variant-notice"
                  className="p-4 bg-amber-50/90 border border-amber-300 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm text-neutral-900 space-y-1">
                      <p className="font-bold">
                        {lang === 'es'
                          ? `La opción ${unavailableDisplay} está agotada en esta pieza.`
                          : `${unavailableDisplay} is currently sold out for this item.`}
                      </p>
                      <p className="text-neutral-700 text-xs">
                        {lang === 'es'
                          ? 'Selecciona otra opción disponible abajo o busca otra pieza con esa medida/acabado.'
                          : 'Choose an available option below, or browse other in-stock pieces matching that size/finish.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateCatalog(product.categoryId, {
                          size: requestedUnavailableSize || undefined,
                          color: requestedUnavailableColor || undefined,
                          availableOnly: true,
                        })
                      }
                      className="px-3.5 py-2 bg-neutral-950 text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                      {browseSimilarFilterLabel}
                    </button>
                    <a
                      href={buildWhatsAppHref(settings, inquiryMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 bg-white border border-neutral-950 text-neutral-950 text-xs font-bold hover:bg-neutral-100 transition-colors inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#157347]" />
                      <span>{t.askSimilarBtn}</span>
                    </a>
                  </div>
                </div>
              )}

              {/* Clean Variation Chips directly on white */}
              {(sizes.length > 0 || colors.length > 0) && !isSold && (
                <div className="space-y-4 pt-1">
                  {sizes.length > 0 && (
                    <div>
                      <div className="flex items-baseline justify-between gap-2 mb-2">
                        <p className="text-xs font-bold text-neutral-900">{sizeLabel}</p>
                        {selectedSizeObj?.measurement && (
                          <span className="text-[11px] font-medium text-neutral-600">
                            {t.neckRangeLabel}:{' '}
                            <strong className="text-neutral-900">
                              {selectedSizeObj.measurement}
                            </strong>
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {sizes.map((opt) => {
                          const active = selectedSize === opt.label;
                          const isRequestedSoldOut =
                            !opt.available && requestedUnavailableSize === opt.label;
                          const label = translateVariantValue(opt.label, lang);
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              disabled={!opt.available}
                              onClick={() => {
                                setRequestedUnavailableSize(null);
                                setSelectedSize(opt.label);
                              }}
                              className={`min-w-[54px] px-4 py-2.5 text-xs sm:text-sm font-semibold border transition-colors text-left ${
                                isRequestedSoldOut
                                  ? 'bg-amber-50 text-amber-900 border-amber-400 line-through cursor-not-allowed'
                                  : !opt.available
                                    ? 'bg-neutral-50 text-neutral-400 border-neutral-200 line-through cursor-not-allowed'
                                    : active
                                      ? 'bg-[#0a0a0a] text-white border-[#0a0a0a] cursor-pointer'
                                      : 'bg-white text-neutral-900 border-neutral-300 hover:border-neutral-950 cursor-pointer'
                              }`}
                            >
                              <span className="block">
                                {label}
                                {!opt.available && (
                                  <span className="ml-1.5 text-[10px] no-underline">
                                    ({t.variantSoldOut})
                                  </span>
                                )}
                              </span>
                              {opt.measurement && (
                                <span
                                  className={`block text-[10px] font-normal mt-0.5 ${
                                    active ? 'text-neutral-300' : 'text-neutral-500'
                                  }`}
                                >
                                  {opt.measurement}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {colors.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-neutral-900 mb-2">{colorLabel}</p>
                      <div className="flex flex-wrap gap-2">
                        {colors.map((opt) => {
                          const active = selectedColor === opt.label;
                          const isRequestedSoldOut =
                            !opt.available && requestedUnavailableColor === opt.label;
                          const label = translateVariantValue(opt.label, lang);
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              disabled={!opt.available}
                              onClick={() => {
                                setRequestedUnavailableColor(null);
                                setSelectedColor(opt.label);
                              }}
                              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border transition-colors ${
                                isRequestedSoldOut
                                  ? 'bg-amber-50 text-amber-900 border-amber-400 line-through cursor-not-allowed'
                                  : !opt.available
                                    ? 'bg-neutral-50 text-neutral-400 border-neutral-200 line-through cursor-not-allowed'
                                    : active
                                      ? 'bg-[#0a0a0a] text-white border-[#0a0a0a] cursor-pointer'
                                      : 'bg-white text-neutral-900 border-neutral-300 hover:border-neutral-950 cursor-pointer'
                              }`}
                            >
                              {label}
                              {!opt.available && (
                                <span className="ml-1.5 text-[10px] no-underline">
                                  ({t.variantSoldOut})
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Desktop Contact Block (mobile uses the fixed bottom bar below) */}
              <div className="hidden lg:block pt-3 border-t border-neutral-200 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-extrabold uppercase tracking-[0.1em] text-neutral-950">
                    {isSold || hasUnavailableSelection ? t.askSimilarBtn : t.howToBuyTitle}
                  </h2>
                  <span className="text-xs font-semibold text-neutral-600">
                    {isSold
                      ? `${product.sku} · ${t.statusSold}`
                      : hasUnavailableSelection
                        ? `${product.sku} · ${unavailableDisplay} (${t.variantSoldOut})`
                        : selectionBarText
                          ? `${product.sku} · ${selectionBarText}`
                          : product.sku}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <a
                    href={buildTelHref(settings)}
                    className="flex items-center justify-center gap-2 py-3.5 px-5 bg-[#0a0a0a] hover:bg-neutral-800 text-white text-sm font-bold transition-colors"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>
                      {t.callNow} · {settings.phoneDisplay}
                    </span>
                  </a>
                  <a
                    href={buildWhatsAppHref(settings, inquiryMsg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 py-3.5 px-5 bg-[#157347] hover:bg-[#11603b] text-white text-sm font-bold transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>
                      {isSold || hasUnavailableSelection ? t.askSimilarBtn : t.whatsappNow}
                    </span>
                  </a>
                </div>

                <div className="flex items-center gap-5 pt-1 text-xs font-semibold text-neutral-600">
                  <a
                    href={buildSmsHref(settings, inquiryMsg)}
                    className="inline-flex items-center gap-1.5 hover:text-neutral-950 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{t.smsNow}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 hover:text-neutral-950 transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span className="text-emerald-800">{t.linkCopied}</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{t.shareLabel}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Clean Description */}
              <div className="pt-4 border-t border-neutral-200 space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-neutral-950">
                  {t.descriptionTitle}
                </h3>
                <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
                  {description}
                </p>
              </div>

              {/* Clean Specifications (blank rows suppressed publicly) */}
              {visibleSpecs.length > 0 && (
                <div className="pt-4 border-t border-neutral-200">
                  <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-neutral-950 mb-3">
                    {t.specsTitle}
                  </h3>
                  <dl className="divide-y divide-neutral-100 text-sm">
                    {visibleSpecs.map((spec, idx) => (
                      <div key={idx} className="py-2 grid grid-cols-3 gap-2">
                        <dt className="font-semibold text-neutral-500">
                          {lang === 'en' && spec.labelEn ? spec.labelEn : spec.labelEs}
                        </dt>
                        <dd className="col-span-2 text-neutral-900">
                          {lang === 'en' && spec.valueEn ? spec.valueEn : spec.valueEs}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {/* Appointments & Shipping Details (per-item custom order shown ONLY when product.customizable) */}
              <div className="pt-4 border-t border-neutral-200 space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-neutral-950">
                  {t.deliveryBoxTitle}
                </h3>
                <ul className="space-y-1.5">
                  {t.deliveryBoxItems.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-neutral-600">
                      <CheckCircle2 className="w-3.5 h-3.5 text-neutral-900 shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                  {showPerItemCustomPromise && (
                    <li className="flex items-start gap-2 text-xs text-neutral-900 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-neutral-950 shrink-0 mt-0.5" />
                      <span>{t.deliveryBoxItemCustom}</span>
                    </li>
                  )}
                </ul>
                {!showPerItemCustomPromise && (
                  <p className="pt-1 text-[11px] text-neutral-500">
                    {t.deliveryBoxShopCustomService}
                  </p>
                )}
                <p className="pt-1 text-[11px] text-neutral-400">{t.priceDisclaimer}</p>
              </div>
            </div>
          </div>

          {/* Related Products */}
          {related.length > 0 && (
            <section className="mt-12 pt-10 border-t border-neutral-200">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-neutral-950 mb-5">
                {t.relatedTitle}
              </h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                {related.map((item) => (
                  <ProductCard
                    key={item.id}
                    product={item}
                    categories={categories}
                    lang={lang}
                    onSelect={onSelectProduct}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* ==================== MOBILE STICKY BOTTOM CONTACT BAR (ALWAYS INCLUDES SKU!) ==================== */}
      <div
        id="mobile-product-sticky-bar"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-neutral-200 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] px-3.5 pt-2.5 pb-3 space-y-2.5"
      >
        {/* Top micro-row: SKU + state/selection | SMS & Compartir */}
        <div className="flex items-center justify-between gap-2 text-xs">
          {isSold ? (
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              <span className="font-mono font-bold text-neutral-950 shrink-0">{product.sku}</span>
              <span className="text-neutral-400">·</span>
              <span className="font-bold text-red-600 shrink-0">{t.statusSold}</span>
              <span className="text-neutral-400">·</span>
              <button
                type="button"
                onClick={scrollToSoldAlternatives}
                className="font-bold underline text-neutral-900 truncate cursor-pointer"
              >
                {t.soldBarSeeSimilar}
              </button>
            </div>
          ) : hasUnavailableSelection ? (
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              <span className="font-mono font-bold text-neutral-950 shrink-0">{product.sku}</span>
              <span className="text-neutral-400">·</span>
              <span className="font-bold text-amber-800 truncate">
                {unavailableDisplay} {t.variantSoldOutFem}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              <span className="font-mono font-bold text-neutral-950 shrink-0">{product.sku}</span>
              <span className="text-neutral-400">·</span>
              <span className="font-bold text-neutral-950 truncate">
                {selectionBarText || priceText}
              </span>
            </div>
          )}

          <div className="flex items-center gap-3 shrink-0 text-neutral-600 font-medium">
            <a href={buildSmsHref(settings, inquiryMsg)} className="hover:text-neutral-950">
              {t.smsNow}
            </a>
            <button
              type="button"
              onClick={handleShare}
              className="hover:text-neutral-950 cursor-pointer"
            >
              {copied ? t.linkCopied : t.shareLabel}
            </button>
          </div>
        </div>

        {/* Equal Llamar (black) + WhatsApp (green) buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={buildTelHref(settings)}
            className="py-3 px-4 bg-[#0a0a0a] text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <span>{t.callNow}</span>
          </a>
          <a
            href={buildWhatsAppHref(settings, inquiryMsg)}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3 px-4 bg-[#157347] text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{t.whatsappNow}</span>
          </a>
        </div>
      </div>

      {/* Fullscreen Image Zoom Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label={t.close}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={images[activeIndex] || images[0]}
            alt={title}
            className="max-w-full max-h-[88vh] object-contain bg-white p-2 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
};
