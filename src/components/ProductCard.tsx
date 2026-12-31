import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { buildCategoryMap, DEFAULT_CATEGORIES } from '../data/categories';
import { getT } from '../i18n/translations';
import { Category, Language, Product } from '../types';
import { formatPrice } from '../utils/contact';

interface ProductCardProps {
  product: Product;
  categories?: Category[];
  lang: Language;
  onSelect: (slug: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  categories = DEFAULT_CATEGORIES,
  lang,
  onSelect,
}) => {
  const t = getT(lang);
  const catMap = buildCategoryMap(categories);
  const category = catMap[product.categoryId];
  const title = lang === 'en' && product.nameEn ? product.nameEn : product.nameEs;
  const priceText = formatPrice(product, lang);
  const isSold = product.status === 'sold';
  const mainImage = product.images[0] || category?.coverImage || '/images/montura-charra.jpg';

  const availSizes = (product.variations?.sizes || []).filter((s) => s.available).length;
  const availColors = (product.variations?.colors || []).filter((c) => c.available).length;

  const variantHintParts: string[] = [];
  if (availSizes > 1) {
    variantHintParts.push(lang === 'es' ? `${availSizes} tallas` : `${availSizes} sizes`);
  }
  if (availColors > 1) {
    variantHintParts.push(lang === 'es' ? `${availColors} colores` : `${availColors} colors`);
  }

  const statusBadge = () => {
    switch (product.status) {
      case 'sold':
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-neutral-950 text-white">
            {t.statusSold}
          </span>
        );
      case 'last_one':
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-neutral-950 text-white">
            {t.statusLastOne}
          </span>
        );
      case 'custom_order':
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-white text-neutral-950 border border-neutral-950">
            {t.statusCustom}
          </span>
        );
      default:
        return null;
    }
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
      className="group cursor-pointer bg-white border border-neutral-200 hover:border-neutral-950 hover:-translate-y-0.5 hover:shadow-md transition-all duration-250 ease-out flex flex-col overflow-hidden"
    >
      {/* Square studio product image */}
      <div className="relative aspect-square bg-white overflow-hidden border-b border-neutral-100">
        <img
          src={mainImage}
          alt={title}
          loading="lazy"
          className={`w-full h-full object-contain p-3 sm:p-4 transition-transform duration-300 group-hover:scale-105 ${
            isSold ? 'opacity-50 grayscale' : ''
          }`}
        />

        {/* Top-left status badge */}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">{statusBadge()}</div>

        {/* Subtle corner hover arrow */}
        <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-neutral-950 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <ArrowUpRight className="w-3.5 h-3.5" />
        </div>
      </div>

      {/* Product info & price right underneath */}
      <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between gap-2 bg-white">
        <div>
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
            {category ? (lang === 'en' ? category.nameEn : category.nameEs) : ''}
          </p>
          <h3 className="mt-1 text-sm sm:text-[15px] font-semibold text-neutral-950 leading-snug line-clamp-2 group-hover:underline underline-offset-4">
            {title}
          </h3>
          {variantHintParts.length > 0 && (
            <p className="mt-1 text-[11px] text-neutral-500">{variantHintParts.join(' • ')}</p>
          )}
        </div>

        <div className="pt-1 flex items-baseline justify-between gap-2">
          <p
            className={`text-sm sm:text-base font-extrabold tracking-tight ${
              product.priceMode === 'quote'
                ? 'text-neutral-700 text-xs sm:text-sm uppercase tracking-wider'
                : 'text-neutral-950'
            } ${isSold ? 'line-through text-neutral-400' : ''}`}
          >
            {priceText}
          </p>
          <span className="text-[10px] font-mono text-neutral-400 hidden sm:inline">
            {product.sku}
          </span>
        </div>
      </div>
    </article>
  );
};
