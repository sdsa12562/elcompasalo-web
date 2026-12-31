import React, { useEffect, useMemo, useState } from 'react';
import {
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
  formatPrice,
  getLiveCurrentProductUrl,
} from '../utils/contact';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  categories: Category[];
  lang: Language;
  settings: SiteSettings;
  onBackToCatalog: (categoryId?: CategoryId) => void;
  onSelectProduct: (slug: string) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  allProducts,
  categories,
  lang,
  settings,
  onBackToCatalog,
  onSelectProduct,
}) => {
  const t = getT(lang);
  const catMap = useMemo(() => buildCategoryMap(categories), [categories]);
  const category = catMap[product.categoryId];
  const images =
    product.images.length > 0
      ? product.images
      : [category?.coverImage || '/images/montura-charra.jpg'];

  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const sizes = product.variations?.sizes || [];
  const colors = product.variations?.colors || [];

  const [selectedSize, setSelectedSize] = useState<string>(
    () => sizes.find((s) => s.available)?.label || ''
  );
  const [selectedColor, setSelectedColor] = useState<string>(
    () => colors.find((c) => c.available)?.label || ''
  );

  // Reset gallery & default selected variation when product changes
  useEffect(() => {
    setActiveIndex(0);
    setSelectedSize((product.variations?.sizes || []).find((s) => s.available)?.label || '');
    setSelectedColor((product.variations?.colors || []).find((c) => c.available)?.label || '');
  }, [product.id, product.variations]);

  const title = lang === 'en' && product.nameEn ? product.nameEn : product.nameEs;
  const description =
    lang === 'en' && product.descriptionEn ? product.descriptionEn : product.descriptionEs;
  const priceText = formatPrice(product, lang);

  const inquiryMsg = buildProductInquiryMessage(product, lang, settings, {
    itemType: product.variations?.itemType || product.subCategory,
    size: selectedSize || undefined,
    color: selectedColor || undefined,
  });

  const isSold = product.status === 'sold';

  const statusInfo = {
    available: { label: t.statusAvailable, cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
    last_one: { label: t.statusLastOne, cls: 'bg-neutral-950 text-white border-neutral-950' },
    custom_order: { label: t.statusCustom, cls: 'bg-neutral-100 text-neutral-900 border-neutral-300' },
    sold: { label: t.statusSold, cls: 'bg-red-50 text-red-900 border-red-200' },
  }[product.status];

  // Immediately available similar alternatives shown prominently when a product is SOLD
  const soldAlternatives = useMemo(() => {
    if (!isSold) return [];
    const sameCatAvail = allProducts.filter(
      (p) => p.id !== product.id && p.categoryId === product.categoryId && p.status !== 'sold'
    );
    if (sameCatAvail.length >= 3) return sameCatAvail.slice(0, 3);
    const otherAvail = allProducts.filter(
      (p) => p.id !== product.id && p.categoryId !== product.categoryId && p.status !== 'sold'
    );
    return [...sameCatAvail, ...otherAvail].slice(0, 3);
  }, [isSold, allProducts, product.id, product.categoryId]);

  const related = allProducts
    .filter((p) => p.id !== product.id && (p.categoryId === product.categoryId || p.featured))
    .slice(0, 4);

  const handleCopyLink = async () => {
    const url = getLiveCurrentProductUrl(product);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      prompt(lang === 'es' ? 'Copia este enlace:' : 'Copy this link:', url);
    }
  };

  const hasVariantSelector =
    sizes.length > 0 ||
    colors.length > 0 ||
    Boolean(product.variations?.material || product.variations?.width || product.variations?.itemType);

  return (
    <div className="bg-white min-h-screen animate-fade-up">
      {/* Breadcrumb bar */}
      <div className="border-b border-neutral-200 bg-neutral-50">
        <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onBackToCatalog(product.categoryId)}
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-700 hover:text-neutral-950 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>
              {category ? (lang === 'en' ? category.nameEn : category.nameEs) : t.backToCatalog}
            </span>
          </button>

          <span className="text-[11px] font-mono text-neutral-500">SKU: {product.sku}</span>
        </div>
      </div>

      {/* Main Product Layout */}
      <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Product Photo Gallery */}
          <div className="lg:col-span-6 space-y-3">
            <div className="relative aspect-square bg-white border border-neutral-200 overflow-hidden group">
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
                className="absolute top-3 left-3 p-2 bg-white/90 border border-neutral-200 text-neutral-800 hover:bg-neutral-950 hover:text-white transition-colors cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <span className="absolute bottom-3 right-3 px-2.5 py-1 text-[11px] font-bold bg-black/75 text-white">
                {activeIndex + 1} / {images.length}
              </span>
            </div>

            {images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setActiveIndex(i)}
                    className={`w-20 h-20 shrink-0 bg-white border-2 p-1 overflow-hidden cursor-pointer transition-colors ${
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

          {/* Right: Title, Price, Variations, Sold Alternatives & Direct Contact Box */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] bg-neutral-950 text-white">
                  EL COMPA SALO
                </span>
                {product.adultOnly && (
                  <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border border-neutral-300 text-neutral-700">
                    {t.adultOnlyTag}
                  </span>
                )}
                <span
                  className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider border ${statusInfo.cls}`}
                >
                  {statusInfo.label}
                </span>
              </div>

              <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 leading-snug">
                {title}
              </h1>

              <div className="mt-4 pb-5 border-b border-neutral-200">
                <p
                  className={`text-2xl sm:text-3xl font-black tracking-tight ${
                    isSold ? 'line-through text-neutral-400' : 'text-neutral-950'
                  }`}
                >
                  {priceText}
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">{t.priceDisclaimer}</p>
              </div>
            </div>

            {/* Sold Notice + Immediately Prominent Available Alternatives */}
            {isSold && (
              <div className="space-y-4">
                <div className="p-4 bg-red-50 border-l-4 border-red-600 text-sm text-neutral-900 font-medium">
                  {t.soldNotice}
                </div>

                {soldAlternatives.length > 0 && (
                  <div className="p-4 sm:p-5 bg-neutral-50 border border-neutral-950 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-neutral-950">
                        {t.soldAlternativesTitle}
                      </h2>
                      <button
                        type="button"
                        onClick={() => onBackToCatalog(product.categoryId)}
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
                              className="w-16 h-16 sm:w-full sm:h-24 object-contain bg-white shrink-0"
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

            {/* Interactive Product Variations Selector (auto-included in WhatsApp & SMS!) */}
            {hasVariantSelector && !isSold && (
              <div className="p-4 sm:p-5 bg-neutral-50 border border-neutral-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-neutral-950">
                    {t.selectOptionsTitle}
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-neutral-600">
                    {product.variations?.itemType && (
                      <span className="px-2 py-0.5 bg-white border border-neutral-200">
                        {product.variations.itemType}
                      </span>
                    )}
                    {product.variations?.material && (
                      <span className="px-2 py-0.5 bg-white border border-neutral-200">
                        {product.variations.material}
                      </span>
                    )}
                    {product.variations?.width && (
                      <span className="px-2 py-0.5 bg-white border border-neutral-200">
                        {t.widthLabel}: {product.variations.width}
                      </span>
                    )}
                  </div>
                </div>

                {sizes.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-neutral-700 mb-2">
                      {t.sizeLabel}:{' '}
                      <span className="text-neutral-950">{selectedSize || '—'}</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {sizes.map((opt) => {
                        const active = selectedSize === opt.label;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            disabled={!opt.available}
                            onClick={() => setSelectedSize(opt.label)}
                            className={`px-3.5 py-2 text-xs font-bold border transition-all ${
                              !opt.available
                                ? 'bg-neutral-100 text-neutral-400 border-neutral-200 line-through cursor-not-allowed'
                                : active
                                  ? 'bg-neutral-950 text-white border-neutral-950 cursor-pointer'
                                  : 'bg-white text-neutral-900 border-neutral-300 hover:border-neutral-950 cursor-pointer'
                            }`}
                          >
                            {opt.label}
                            {!opt.available && (
                              <span className="ml-1.5 no-underline text-[10px]">
                                ({t.variantSoldOut})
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
                    <p className="text-xs font-bold text-neutral-700 mb-2">
                      {t.colorLabel}:{' '}
                      <span className="text-neutral-950">{selectedColor || '—'}</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {colors.map((opt) => {
                        const active = selectedColor === opt.label;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            disabled={!opt.available}
                            onClick={() => setSelectedColor(opt.label)}
                            className={`px-3.5 py-2 text-xs font-bold border transition-all ${
                              !opt.available
                                ? 'bg-neutral-100 text-neutral-400 border-neutral-200 line-through cursor-not-allowed'
                                : active
                                  ? 'bg-neutral-950 text-white border-neutral-950 cursor-pointer'
                                  : 'bg-white text-neutral-900 border-neutral-300 hover:border-neutral-950 cursor-pointer'
                            }`}
                          >
                            {opt.label}
                            {!opt.available && (
                              <span className="ml-1.5 no-underline text-[10px]">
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

            {/* Direct Contact Box — Priority 1: CALL, 2: WHATSAPP, 3: SMS */}
            <div className="p-5 sm:p-6 bg-neutral-50 border-2 border-neutral-950 space-y-3.5">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-neutral-950">
                  {t.howToBuyTitle}
                </h2>
                <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                  {t.howToBuySubtitle}
                </p>
              </div>

              {/* #1 BIG PHONE BUTTON */}
              <a
                href={buildTelHref(settings)}
                className="w-full flex items-center justify-center gap-3 py-4 px-5 bg-[#0a0a0a] hover:bg-neutral-800 text-white transition-colors"
              >
                <Phone className="w-5 h-5 shrink-0" />
                <div className="text-left leading-tight">
                  <span className="block text-[10px] uppercase tracking-[0.18em] text-neutral-300 font-semibold">
                    {t.callNow}
                  </span>
                  <span className="block text-xl sm:text-2xl font-black tracking-wide">
                    {settings.phoneDisplay}
                  </span>
                </div>
              </a>

              {/* #2 WHATSAPP (auto-includes chosen size & color!) */}
              <a
                href={buildWhatsAppHref(settings, inquiryMsg)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-3.5 px-5 bg-[#1faa52] hover:bg-[#199446] text-white text-sm font-extrabold uppercase tracking-wider transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                <span>{t.whatsappNow}</span>
              </a>

              {/* #3 SMS + Copy Direct Link */}
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={buildSmsHref(settings, inquiryMsg)}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 bg-white border border-neutral-300 hover:border-neutral-950 text-neutral-900 text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{t.smsNow}</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 bg-white border border-neutral-300 hover:border-neutral-950 text-neutral-900 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-700" />
                      <span className="text-emerald-800">{t.linkCopied}</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" />
                      <span>{t.copyLink}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Delivery & Payment Highlights */}
            <div className="p-5 bg-white border border-neutral-200 space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-neutral-950">
                {t.deliveryBoxTitle}
              </h3>
              <ul className="space-y-2">
                {t.deliveryBoxItems.map((line, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-700"
                  >
                    <CheckCircle2 className="w-4 h-4 text-neutral-950 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Detailed Description */}
            <div className="pt-2 space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-neutral-950">
                {t.descriptionTitle}
              </h3>
              <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
                {description}
              </p>
            </div>

            {/* Specifications Table */}
            {product.specs.length > 0 && (
              <div className="pt-2">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-neutral-950 mb-3">
                  {t.specsTitle}
                </h3>
                <dl className="divide-y divide-neutral-200 border-y border-neutral-200">
                  {product.specs.map((spec, idx) => (
                    <div key={idx} className="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1 text-sm">
                      <dt className="font-bold text-neutral-900">
                        {lang === 'en' && spec.labelEn ? spec.labelEn : spec.labelEs}
                      </dt>
                      <dd className="sm:col-span-2 text-neutral-700">
                        {lang === 'en' && spec.valueEn ? spec.valueEn : spec.valueEs}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-16 pt-12 border-t border-neutral-200">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-neutral-950 mb-6">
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
    </div>
  );
};
