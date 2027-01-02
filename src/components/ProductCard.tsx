import React from 'react';
import { buildCategoryMap, DEFAULT_CATEGORIES } from '../data/categories';
import { getT } from '../i18n/translations';
import { Category, Language, Product } from '../types';
import { formatPrice } from '../utils/contact';
import { getEffectiveProductAvailability, translateVariantValue } from '../utils/variants';

interface ProductCardProps {
  product: Product;
  categories?: Category[];
  lang: Language;
  onSelect: (slug: string) => void;
  /** Shown when a filtered size/finish exists on this product but is sold out (e.g. "16″ agotada") */
  soldOutVariantNotice?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  categories = DEFAULT_CATEGORIES,
  lang,
  onSelect,
  soldOutVariantNotice,
}) => {
  const t = getT(lang);
  const catMap = buildCategoryMap(categories);
  const category = catMap[product.categoryId];
  const title = lang === 'en' && product.nameEn ? product.nameEn : product.nameEs;
  const priceText = formatPrice(product, lang);
  const effectiveAvail = getEffectiveProductAvailability(product);
  const isSold = effectiveAvail === 'sold';
  const isExhausted = effectiveAvail === 'variants_exhausted';
  const isUnavailable = isSold || isExhausted;
  const mainImage = product.images[0] || category?.coverImage || '/images/montura-charra.jpg';

  // Crisp 1-line subtitle (matching Proposed Cards: e.g. "Caoba y miel" or "15″ · 15½″ · 16″")
  const availSizes = (product.variations?.sizes || [])
    .filter((s) => s.available)
    .map((s) => translateVariantValue(s.label, lang));

  const subtitle =
    (lang === 'en' ? product.subtitleEn || product.subtitleEs : product.subtitleEs) ||
    (availSizes.length > 1 ? availSizes.slice(0, 4).join(' · ') : '') ||
    (product.variations?.material ? translateVariantValue(product.variations.material, lang) : '');

  const statusBadge = () => {
    if (effectiveAvail === 'sold') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold tracking-wide bg-neutral-950 text-white">
          {t.statusSold}
        </span>
      );
    }
    if (effectiveAvail === 'variants_exhausted') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold tracking-wide bg-neutral-800 text-white">
          {t.variantSoldOut}
        </span>
      );
    }
    if (effectiveAvail === 'custom_order') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold tracking-wide bg-white text-neutral-950 border border-neutral-950">
          {t.statusCustom}
        </span>
      );
    }
    if (product.status === 'last_one') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold tracking-wide bg-neutral-950 text-white">
          {t.statusLastOne}
        </span>
      );
    }
    return null;
  };

  return (
    <article
      onClick={() => onSelect(product.slug)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(product.slug);
        }
      }}
      className="group cursor-pointer bg-white border border-neutral-200 hover:border-neutral-950 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 ease-out flex flex-col overflow-hidden h-full"
    >
      {/* Square pure-white studio image */}
      <div className="relative aspect-square bg-white overflow-hidden border-b border-neutral-100">
        <img
          src={mainImage}
          alt={title}
          width={960}
          height={960}
          loading="lazy"
          decoding="async"
          className={`w-full h-full object-contain p-3 sm:p-4 transition-transform duration-300 group-hover:scale-105 ${
            isUnavailable ? 'opacity-50 grayscale' : ''
          }`}
        />

        {statusBadge() && <div className="absolute top-2 left-2">{statusBadge()}</div>}
        {!isUnavailable && soldOutVariantNotice && (
          <div className="absolute bottom-2 left-2 right-2">
            <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold tracking-wide bg-red-50/95 text-red-700 border border-red-200 max-w-full truncate">
              {soldOutVariantNotice}
            </span>
          </div>
        )}
      </div>

      {/* Measurement-first title, 1-line subtitle, and aligned price */}
      <div className="p-3 sm:p-4 flex flex-col flex-1 bg-white">
        <h3 className="text-[13.5px] sm:text-[15px] font-bold text-neutral-950 leading-snug line-clamp-2 group-hover:underline underline-offset-4">
          {title}
        </h3>

        {subtitle && (
          <p className="mt-1 text-[11.5px] sm:text-xs text-neutral-500 truncate">{subtitle}</p>
        )}

        <div className="mt-auto pt-2.5 flex items-baseline justify-between gap-2">
          <p
            className={`text-[14px] sm:text-[15px] font-extrabold tracking-tight ${
              isUnavailable ? 'line-through text-neutral-400' : 'text-neutral-950'
            }`}
          >
            {priceText}
          </p>
        </div>
      </div>
    </article>
  );
};
