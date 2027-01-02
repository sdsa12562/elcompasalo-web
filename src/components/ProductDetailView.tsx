import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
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
  getCompactVariantLabel,
  getEffectiveProductAvailability,
  getVariantGroupLabels,
  isProductInStock,
  isProductUnavailable,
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
  onNavigateHome: () => void;
  onBack: (fallbackCategoryId?: CategoryId) => void;
  onNavigateCatalog: (categoryId?: CategoryId, options?: CatalogNavOptions) => void;
  onSelectProduct: (slug: string) => void;
  onActiveSelectionChange: (selection: SelectedVariantSummary) => void;
}

interface InitialOptionState {
  selected: string;
  unavailable: string | null;
  unavailableReason: 'sold_out' | 'missing' | null;
}

/**
 * Resolves size/finish from URL query params:
 * - Only auto-selects the first available option when NO query param was provided.
 * - If a supplied size/finish is sold out OR missing (removed from listing), preserves
 *   the buyer's exact requested value until they deliberately tap an available option.
 */
function resolveOptionFromUrl(
  options: { label: string; available: boolean }[],
  paramKey: 'talla' | 'color'
): InitialOptionState {
  const rawQuery = new URLSearchParams(window.location.search).get(paramKey)?.trim() || '';
  if (rawQuery) {
    const matched = options.find((o) => variantLabelMatches(o.label, rawQuery));
    if (matched) {
      if (matched.available) {
        return { selected: matched.label, unavailable: null, unavailableReason: null };
      }
      return { selected: '', unavailable: matched.label, unavailableReason: 'sold_out' };
    }
    return { selected: '', unavailable: rawQuery, unavailableReason: 'missing' };
  }
  const firstAvail = options.find((o) => o.available)?.label || '';
  return { selected: firstAvail, unavailable: null, unavailableReason: null };
}

function getPluralItemLabel(
  product: Product,
  category: Category | undefined,
  lang: Language
): string {
  const rawType = (product.variations?.itemType || product.subCategory || '').trim().toLowerCase();
  if (lang === 'en') {
    if (rawType === 'collar') return 'collars';
    if (rawType.includes('correa') || rawType.includes('leash')) return 'leashes';
    if (rawType === 'pechera') return 'harnesses';
    if (product.categoryId === 'monturas') return 'saddles';
    return category ? category.nameEn.toLowerCase() : 'items';
  }
  if (rawType === 'collar') return 'collares';
  if (rawType.includes('correa') || rawType.includes('leash')) return 'correas';
  if (rawType === 'pechera') return 'pecheras';
  if (product.categoryId === 'monturas') return 'monturas';
  return category ? category.nameEs.toLowerCase() : 'artículos';
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  allProducts,
  categories,
  lang,
  settings,
  onNavigateHome,
  onBack,
  onNavigateCatalog,
  onSelectProduct,
  onActiveSelectionChange,
}) => {
  const t = getT(lang);
  const catMap = useMemo(() => buildCategoryMap(categories), [categories]);
  const category = catMap[product.categoryId];

  const effectiveAvailability = getEffectiveProductAvailability(product);
  const isSold = effectiveAvailability === 'sold';
  const isVariantsExhausted = effectiveAvailability === 'variants_exhausted';
  const isWholeUnavailable = isSold || isVariantsExhausted;

  const sizes = useMemo(() => product.variations?.sizes || [], [product.variations]);
  const colors = useMemo(() => product.variations?.colors || [], [product.variations]);

  const initialSizeState = useMemo(() => resolveOptionFromUrl(sizes, 'talla'), [sizes]);
  const initialColorState = useMemo(() => resolveOptionFromUrl(colors, 'color'), [colors]);

  const [selectedSize, setSelectedSize] = useState<string>(initialSizeState.selected);
  const [requestedUnavailableSize, setRequestedUnavailableSize] = useState<string | null>(
    initialSizeState.unavailable
  );
  const [requestedUnavailableSizeReason, setRequestedUnavailableSizeReason] = useState<
    'sold_out' | 'missing' | null
  >(initialSizeState.unavailableReason);

  const [selectedColor, setSelectedColor] = useState<string>(initialColorState.selected);
  const [requestedUnavailableColor, setRequestedUnavailableColor] = useState<string | null>(
    initialColorState.unavailable
  );
  const [requestedUnavailableColorReason, setRequestedUnavailableColorReason] = useState<
    'sold_out' | 'missing' | null
  >(initialColorState.unavailableReason);

  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Re-initialize when navigating to a different product or when product variations change
  useEffect(() => {
    setActiveIndex(0);
    const sz = resolveOptionFromUrl(product.variations?.sizes || [], 'talla');
    const col = resolveOptionFromUrl(product.variations?.colors || [], 'color');
    setSelectedSize(sz.selected);
    setRequestedUnavailableSize(sz.unavailable);
    setRequestedUnavailableSizeReason(sz.unavailableReason);
    setSelectedColor(col.selected);
    setRequestedUnavailableColor(col.unavailable);
    setRequestedUnavailableColorReason(col.unavailableReason);
  }, [product.id, product.variations]);

  const hasUnavailableSelection = Boolean(requestedUnavailableSize || requestedUnavailableColor);

  const currentSelection: SelectedVariantSummary = useMemo(
    () => ({
      itemType: product.variations?.itemType || product.subCategory,
      size: selectedSize || undefined,
      color: selectedColor || undefined,
      unavailableSize: requestedUnavailableSize || undefined,
      unavailableSizeReason: requestedUnavailableSizeReason || undefined,
      unavailableColor: requestedUnavailableColor || undefined,
      unavailableColorReason: requestedUnavailableColorReason || undefined,
    }),
    [
      product.variations?.itemType,
      product.subCategory,
      selectedSize,
      selectedColor,
      requestedUnavailableSize,
      requestedUnavailableSizeReason,
      requestedUnavailableColor,
      requestedUnavailableColorReason,
    ]
  );

  // Sync active selection to parent so Header ContactModal & FloatingWhatsApp share exact SKU + state
  useEffect(() => {
    onActiveSelectionChange(currentSelection);
  }, [currentSelection, onActiveSelectionChange]);

  // Keep URL query params aligned with deliberate selection OR buyer's preserved unavailable request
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

  const statusDisplay = useMemo(() => {
    if (effectiveAvailability === 'sold') {
      return { label: t.statusSold, cls: 'text-red-600 font-bold' };
    }
    if (effectiveAvailability === 'variants_exhausted') {
      return { label: t.variantSoldOut, cls: 'text-red-600 font-bold' };
    }
    if (effectiveAvailability === 'custom_order') {
      return { label: t.statusCustom, cls: 'text-neutral-700 font-semibold' };
    }
    if (product.status === 'last_one') {
      return { label: t.statusLastOne, cls: 'text-neutral-950 font-bold' };
    }
    return { label: t.statusAvailable, cls: 'text-neutral-600' };
  }, [effectiveAvailability, product.status, t]);

  const picturedFinish = product.variations?.picturedFinish;
  const showFinishPhotoNote =
    !selectedColorObj?.imageUrl && Boolean(picturedFinish) && colors.length > 1;

  // Compact display labels for the mobile fixed bar (e.g., "XL · Miel / Turquesa" never clips!)
  const compactValidSize = selectedSize ? getCompactVariantLabel(selectedSize, lang) : '';
  const validColorDisplay = selectedColor ? translateVariantValue(selectedColor, lang) : '';
  const compactUnavailSize = requestedUnavailableSize
    ? getCompactVariantLabel(requestedUnavailableSize, lang)
    : '';
  const unavailColorDisplay = requestedUnavailableColor
    ? translateVariantValue(requestedUnavailableColor, lang)
    : '';

  const selectionBarText = [compactValidSize, validColorDisplay].filter(Boolean).join(' · ');

  // Build explicit ES/EN unavailable notice text preserving available options on this listing
  const unavailableNoticeHeadline = useMemo(() => {
    const availSizes = sizes
      .filter((s) => s.available)
      .map((s) => getCompactVariantLabel(s.label, lang));
    const availColors = colors
      .filter((c) => c.available)
      .map((c) => translateVariantValue(c.label, lang));

    const lines: string[] = [];

    if (requestedUnavailableSize) {
      const isMissing = requestedUnavailableSizeReason === 'missing';
      const isSaddle = product.categoryId === 'monturas';
      if (lang === 'en') {
        const noun = isSaddle ? 'Seat size' : 'Size';
        const availNote = availSizes.length > 0 ? ` We have ${availSizes.join(', ')}.` : '';
        lines.push(
          isMissing
            ? `${noun} ${compactUnavailSize} is no longer available.${availNote}`
            : `${noun} ${compactUnavailSize} is sold out for this item.${availNote}`
        );
      } else {
        const noun = isSaddle ? 'La medida' : 'La talla';
        const availNote = availSizes.length > 0 ? ` Tenemos ${availSizes.join(', ')}.` : '';
        lines.push(
          isMissing
            ? `${noun} ${compactUnavailSize} ya no está disponible.${availNote}`
            : `${noun} ${compactUnavailSize} está agotada en esta pieza.${availNote}`
        );
      }
    }

    if (requestedUnavailableColor) {
      const isMissing = requestedUnavailableColorReason === 'missing';
      const sizeCtx = compactValidSize
        ? lang === 'en'
          ? ` in ${compactValidSize}`
          : ` en ${compactValidSize}`
        : '';
      if (lang === 'en') {
        const availNote =
          availColors.length > 0 ? ` Available colors: ${availColors.join(', ')}.` : '';
        lines.push(
          isMissing
            ? `${unavailColorDisplay} is no longer available${sizeCtx}.${availNote}`
            : `${unavailColorDisplay} is sold out${sizeCtx}.${availNote}`
        );
      } else {
        const availNote =
          availColors.length > 0 ? ` Colores disponibles: ${availColors.join(', ')}.` : '';
        lines.push(
          isMissing
            ? `El acabado ${unavailColorDisplay} ya no está disponible${sizeCtx}.${availNote}`
            : `El color ${unavailColorDisplay} está agotado${sizeCtx}.${availNote}`
        );
      }
    }

    return lines.join(' ');
  }, [
    sizes,
    colors,
    lang,
    product.categoryId,
    requestedUnavailableSize,
    requestedUnavailableSizeReason,
    requestedUnavailableColor,
    requestedUnavailableColorReason,
    compactUnavailSize,
    compactValidSize,
    unavailColorDisplay,
  ]);

  // Smart viable alternative button: ONLY shown when >= 1 real available match exists (never an empty grid!)
  const viableAlternativeAction = useMemo((): {
    label: string;
    categoryId: CategoryId;
    options: CatalogNavOptions;
  } | null => {
    if (!hasUnavailableSelection || isWholeUnavailable) return null;
    const itemType = product.variations?.itemType || product.subCategory || undefined;
    const pluralLabel = getPluralItemLabel(product, category, lang);

    // Case 1: Requested size is missing or sold out -> search OTHER in-stock items of same category/type with that size
    if (requestedUnavailableSize) {
      const otherInStockMatches = allProducts.filter(
        (p) =>
          p.id !== product.id &&
          p.categoryId === product.categoryId &&
          isProductInStock(p) &&
          (!itemType || variantLabelMatches(p.variations?.itemType || p.subCategory || '', itemType)) &&
          (p.variations?.sizes || []).some(
            (s) => variantLabelMatches(s.label, requestedUnavailableSize) && s.available
          )
      );

      if (otherInStockMatches.length > 0) {
        const label =
          product.categoryId === 'monturas'
            ? lang === 'es'
              ? `Ver monturas de ${compactUnavailSize}`
              : `See ${compactUnavailSize} saddles`
            : lang === 'es'
              ? `Ver ${pluralLabel} en ${compactUnavailSize}`
              : `See ${pluralLabel} in ${compactUnavailSize}`;
        return {
          label,
          categoryId: product.categoryId,
          options: {
            itemType,
            size: requestedUnavailableSize,
            availableOnly: true,
          },
        };
      }
      return null;
    }

    // Case 2: Requested finish/color is unavailable while buyer has a valid size -> preserve itemType + valid size (drop sold-out color!)
    if (requestedUnavailableColor && selectedSize) {
      const matchesInValidSize = allProducts.filter(
        (p) =>
          p.categoryId === product.categoryId &&
          isProductInStock(p) &&
          (!itemType || variantLabelMatches(p.variations?.itemType || p.subCategory || '', itemType)) &&
          (p.variations?.sizes || []).some(
            (s) => variantLabelMatches(s.label, selectedSize) && s.available
          )
      );

      if (matchesInValidSize.length > 0) {
        const label =
          product.categoryId === 'monturas'
            ? lang === 'es'
              ? `Ver monturas de ${compactValidSize}`
              : `See ${compactValidSize} saddles`
            : lang === 'es'
              ? `Ver ${pluralLabel} en ${compactValidSize}`
              : `See ${pluralLabel} in ${compactValidSize}`;
        return {
          label,
          categoryId: product.categoryId,
          options: {
            itemType,
            size: selectedSize,
            availableOnly: true,
          },
        };
      }
      return null;
    }

    // Case 3: Only finish/color unavailable (no size) -> only link if another in-stock piece offers that color
    if (requestedUnavailableColor) {
      const otherWithColor = allProducts.filter(
        (p) =>
          p.id !== product.id &&
          p.categoryId === product.categoryId &&
          isProductInStock(p) &&
          (!itemType || variantLabelMatches(p.variations?.itemType || p.subCategory || '', itemType)) &&
          (p.variations?.colors || []).some(
            (c) => variantLabelMatches(c.label, requestedUnavailableColor) && c.available
          )
      );
      if (otherWithColor.length > 0) {
        return {
          label:
            lang === 'es'
              ? `Ver ${pluralLabel} en ${unavailColorDisplay}`
              : `See ${pluralLabel} in ${unavailColorDisplay}`,
          categoryId: product.categoryId,
          options: {
            itemType,
            color: requestedUnavailableColor,
            availableOnly: true,
          },
        };
      }
    }

    return null;
  }, [
    hasUnavailableSelection,
    isWholeUnavailable,
    product,
    category,
    lang,
    allProducts,
    requestedUnavailableSize,
    requestedUnavailableColor,
    selectedSize,
    compactUnavailSize,
    compactValidSize,
    unavailColorDisplay,
  ]);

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

  // Sold / exhausted alternatives: strictly prioritize SAME category & truly in-stock items!
  const soldAlternatives = useMemo(() => {
    if (!isWholeUnavailable) return [];
    const sameCatAvail = allProducts.filter(
      (p) => p.id !== product.id && p.categoryId === product.categoryId && !isProductUnavailable(p)
    );
    if (sameCatAvail.length > 0) return sameCatAvail.slice(0, 4);

    const productGroup = category?.group;
    const sameGroupAvail = allProducts.filter(
      (p) =>
        p.id !== product.id &&
        !isProductUnavailable(p) &&
        (!productGroup || catMap[p.categoryId]?.group === productGroup)
    );
    return sameGroupAvail.slice(0, 3);
  }, [isWholeUnavailable, allProducts, product.id, product.categoryId, category?.group, catMap]);

  // Related items: same category first, strictly excluding sold & exhausted-variation items
  const related = useMemo(() => {
    const sameCat = allProducts.filter(
      (p) => p.id !== product.id && p.categoryId === product.categoryId && !isProductUnavailable(p)
    );
    if (sameCat.length >= 2 || category?.group === 'perros') {
      return sameCat.slice(0, 4);
    }
    const sameGroup = allProducts.filter(
      (p) =>
        p.id !== product.id &&
        p.categoryId !== product.categoryId &&
        !isProductUnavailable(p) &&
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

  // Mobile sticky bar status text when an unavailable size/finish was requested
  const stickyUnavailableLabel = useMemo(() => {
    const parts: string[] = [];
    if (requestedUnavailableSize) {
      parts.push(
        `${compactUnavailSize} ${
          requestedUnavailableSizeReason === 'missing'
            ? lang === 'es'
              ? 'no disponible'
              : 'unavailable'
            : t.variantSoldOutFem
        }`
      );
    } else if (compactValidSize) {
      parts.push(compactValidSize);
    }
    if (requestedUnavailableColor) {
      parts.push(
        `${unavailColorDisplay} ${
          requestedUnavailableColorReason === 'missing'
            ? lang === 'es'
              ? 'no disponible'
              : 'unavailable'
            : lang === 'es'
              ? 'agotado'
              : 'sold out'
        }`
      );
    } else if (validColorDisplay) {
      parts.push(validColorDisplay);
    }
    return parts.join(' · ');
  }, [
    requestedUnavailableSize,
    requestedUnavailableSizeReason,
    requestedUnavailableColor,
    requestedUnavailableColorReason,
    compactUnavailSize,
    compactValidSize,
    unavailColorDisplay,
    validColorDisplay,
    lang,
    t.variantSoldOutFem,
  ]);

  // Sold / exhausted notice text (only promises custom manufacturing when product.customizable is true!)
  const wholeUnavailableNoticeText = isSold
    ? product.customizable
      ? t.soldNoticeCustom
      : t.soldNotice
    : product.customizable
      ? t.exhaustedNoticeCustom
      : t.exhaustedNotice;

  return (
    <>
      <div className="bg-white min-h-screen animate-fade-up">
        {/* 1. Slim Top Bar with Semantic Breadcrumb: ← Inicio / Monturas | ECS-M002 */}
        <div className="border-b border-neutral-100 bg-white">
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-3 flex items-center justify-between gap-3">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm">
              <button
                type="button"
                onClick={() => onBack(product.categoryId)}
                className="inline-flex items-center gap-1.5 font-semibold text-neutral-900 hover:text-neutral-500 transition-colors cursor-pointer min-w-0 sm:hidden"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{backButtonCategoryName.mobile}</span>
              </button>

              <div className="hidden sm:flex items-center gap-1.5 min-w-0 text-xs font-medium text-neutral-600">
                <button
                  type="button"
                  onClick={() => onBack(product.categoryId)}
                  aria-label={t.backToCatalog}
                  className="p-1 -ml-1 text-neutral-800 hover:text-neutral-500 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onNavigateHome}
                  className="hover:text-neutral-950 transition-colors cursor-pointer shrink-0"
                >
                  {t.home}
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => onNavigateCatalog(product.categoryId)}
                  className="hover:text-neutral-950 transition-colors cursor-pointer truncate"
                >
                  {backButtonCategoryName.desktop}
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
                <span className="text-neutral-950 font-semibold truncate" aria-current="page">
                  {title}
                </span>
              </div>
            </nav>

            <span className="text-xs font-mono text-neutral-600 shrink-0">{product.sku}</span>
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
                    isWholeUnavailable ? 'opacity-60 grayscale' : ''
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
                      isWholeUnavailable ? 'line-through text-neutral-400' : 'text-neutral-950'
                    }`}
                  >
                    {priceText}
                  </p>
                  <span className={`text-xs sm:text-sm ${statusDisplay.cls}`}>
                    {statusDisplay.label}
                  </span>
                </div>
              </div>

              {/* Whole-Item Sold OR Exhausted-Variations Notice + Same-Category Available Alternatives */}
              {isWholeUnavailable && (
                <div id="sold-alternatives" className="space-y-4 pt-1 scroll-mt-20">
                  <div className="p-4 bg-red-50 border-l-4 border-red-600 text-sm text-neutral-900 font-medium">
                    {wholeUnavailableNoticeText}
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

              {/* Missing or Sold-Out Requested Variation Notice (preserves buyer's original request!) */}
              {!isWholeUnavailable && hasUnavailableSelection && (
                <div
                  id="unavailable-variant-notice"
                  className="p-4 bg-amber-50/90 border border-amber-300 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm text-neutral-900 space-y-1">
                      <p className="font-bold leading-snug">{unavailableNoticeHeadline}</p>
                      <p className="text-neutral-700 text-xs">
                        {lang === 'es'
                          ? 'Elige una opción disponible abajo si deseas cambiar, o contáctanos directamente.'
                          : 'Pick an available option below to switch, or contact us directly.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {viableAlternativeAction && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateCatalog(
                            viableAlternativeAction.categoryId,
                            viableAlternativeAction.options
                          )
                        }
                        className="px-3.5 py-2 bg-neutral-950 text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer"
                      >
                        {viableAlternativeAction.label}
                      </button>
                    )}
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
              {(sizes.length > 0 || colors.length > 0) && !isWholeUnavailable && (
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
                                setRequestedUnavailableSizeReason(null);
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
                                setRequestedUnavailableColorReason(null);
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
                    {isWholeUnavailable || hasUnavailableSelection
                      ? t.askSimilarBtn
                      : t.howToBuyTitle}
                  </h2>
                  <span className="text-xs font-semibold text-neutral-600">
                    {isSold
                      ? `${product.sku} · ${t.statusSold}`
                      : isVariantsExhausted
                        ? `${product.sku} · ${t.variantSoldOut}`
                        : hasUnavailableSelection
                          ? `${product.sku} · ${stickyUnavailableLabel}`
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
                      {isWholeUnavailable || hasUnavailableSelection
                        ? t.askSimilarBtn
                        : t.whatsappNow}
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

              {/* Appointments & Shipping Details */}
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
                <p className="pt-1 text-[11px] text-neutral-600">{t.priceDisclaimer}</p>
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

      {/* ==================== MOBILE STICKY BOTTOM CONTACT BAR (COMPACT SIZE + 2-LINE SAFE, ALWAYS SHOWS SKU & FINISH!) ==================== */}
      <div
        id="mobile-product-sticky-bar"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-neutral-200 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] px-3.5 pt-2.5 pb-3 space-y-2.5"
      >
        {/* Top micro-row: SKU + compact size + full finish (wraps up to 2 clean lines!) | SMS & Compartir */}
        <div className="flex items-start justify-between gap-2.5 text-xs leading-snug">
          {isWholeUnavailable ? (
            <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-mono font-bold text-neutral-950 shrink-0">{product.sku}</span>
              <span className="text-neutral-400">·</span>
              <span className="font-bold text-red-600 shrink-0">
                {isSold ? t.statusSold : t.variantSoldOut}
              </span>
              <span className="text-neutral-400">·</span>
              <button
                type="button"
                onClick={scrollToSoldAlternatives}
                className="font-bold underline text-neutral-900 cursor-pointer"
              >
                {t.soldBarSeeSimilar}
              </button>
            </div>
          ) : hasUnavailableSelection ? (
            <div className="min-w-0 flex-1 break-words line-clamp-2">
              <span className="font-mono font-bold text-neutral-950">{product.sku}</span>
              <span className="text-neutral-400 mx-1.5">·</span>
              <span className="font-bold text-amber-800">{stickyUnavailableLabel}</span>
            </div>
          ) : (
            <div className="min-w-0 flex-1 break-words line-clamp-2">
              <span className="font-mono font-bold text-neutral-950">{product.sku}</span>
              <span className="text-neutral-400 mx-1.5">·</span>
              <span className="font-bold text-neutral-950">
                {selectionBarText || priceText}
              </span>
            </div>
          )}

          <div className="flex items-center gap-3 shrink-0 text-neutral-600 font-medium pt-0.5">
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
