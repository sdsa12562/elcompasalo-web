import { Language, Product } from '../types';

/**
 * Translates variation values (sizes, colors/finishes, materials, item types)
 * cleanly between Spanish (stored canonical value) and English.
 */
const VARIANT_EN_MAP: Record<string, string> = {
  // Sizes
  ch: 'S',
  chico: 'Small',
  'chico (ch)': 'Small (S)',
  m: 'M',
  mediano: 'Medium',
  'mediano (m)': 'Medium (M)',
  g: 'L',
  grande: 'Large',
  'grande (g)': 'Large (L)',
  xl: 'XL',
  'extra grande': 'Extra Large',
  'extra grande (xl)': 'Extra Large (XL)',
  xxl: 'XXL',
  '2xl': '2XL',
  'adulto estándar': 'Standard Adult',
  adulto: 'Adult',
  '4 ft (1.2 m)': '4 ft',
  '6 ft (1.8 m)': '6 ft',

  // Item types
  collar: 'Collar',
  'correa / leash': 'Leash',
  correa: 'Leash',
  leash: 'Leash',
  pechera: 'Harness',

  // Colors & Finishes
  'negro / plata': 'Black / Silver',
  'negro / oro': 'Black / Gold',
  negro: 'Black',
  'café oscuro': 'Dark Brown',
  café: 'Brown',
  miel: 'Tan',
  'miel / turquesa': 'Tan / Turquoise',
  'bicolor caoba / miel': 'Two-Tone Mahogany / Tan',
  'caoba y miel': 'Mahogany & Tan',
  'caoba / miel': 'Mahogany / Tan',
  'rojo / blanco': 'Red / White',
  'rojo / negro': 'Red / Black',
  'turquesa / negro': 'Teal / Black',
  'turquesa / blanco': 'Turquoise / White',
  'café / hueso': 'Brown / Cream',
  'negro / blanco': 'Black / White',
  'natural / café': 'Natural / Brown',
  'natural / negro': 'Natural / Black',
  'azul rey': 'Royal Blue',
  'rosa mexicano': 'Hot Pink',
  'pavonado / plata': 'Blued Iron / Silver',
  'acero pulido / cobre': 'Polished Steel / Copper',
  'acero pulido': 'Polished Steel',
  bicolor: 'Two-Tone',

  // Materials
  'piel cincelada': 'Tooled leather',
  'piel vaqueta cincelada': 'Hand-tooled leather',
  'piel negra mate': 'Matte black leather',
  'piel negro mate': 'Matte black leather',
  'piel gruesa': 'Heavy leather',
  'piel reforzada': 'Reinforced leather',
  'piel trenzada': 'Braided leather',
  'cuero crudo': 'Rawhide',
  'cuero crudo / piel': 'Rawhide / Leather',
  'hierro pavonado': 'Blued iron',
  'acero inoxidable': 'Stainless steel',
  'acero pavonado': 'Blued steel',
  'fieltro y piel': 'Felt & leather',
  'tejido reforzado': 'Heavy weave',
};

/** Canonical short-size aliases so "XL" and "Extra Grande (XL)" map to one unified filter key */
const SIZE_CANONICAL_ALIASES: Record<string, { key: string; es: string; en: string; order: number }> = {
  xs: { key: 'xs', es: 'XS', en: 'XS', order: 1 },
  'extra chico': { key: 'xs', es: 'XS', en: 'XS', order: 1 },
  'extra chico (xs)': { key: 'xs', es: 'XS', en: 'XS', order: 1 },
  ch: { key: 'ch', es: 'Ch', en: 'S', order: 2 },
  chico: { key: 'ch', es: 'Ch', en: 'S', order: 2 },
  'chico (ch)': { key: 'ch', es: 'Ch', en: 'S', order: 2 },
  s: { key: 'ch', es: 'Ch', en: 'S', order: 2 },
  small: { key: 'ch', es: 'Ch', en: 'S', order: 2 },
  'small (s)': { key: 'ch', es: 'Ch', en: 'S', order: 2 },
  m: { key: 'm', es: 'M', en: 'M', order: 3 },
  mediano: { key: 'm', es: 'M', en: 'M', order: 3 },
  'mediano (m)': { key: 'm', es: 'M', en: 'M', order: 3 },
  medium: { key: 'm', es: 'M', en: 'M', order: 3 },
  'medium (m)': { key: 'm', es: 'M', en: 'M', order: 3 },
  g: { key: 'g', es: 'G', en: 'L', order: 4 },
  grande: { key: 'g', es: 'G', en: 'L', order: 4 },
  'grande (g)': { key: 'g', es: 'G', en: 'L', order: 4 },
  l: { key: 'g', es: 'G', en: 'L', order: 4 },
  large: { key: 'g', es: 'G', en: 'L', order: 4 },
  'large (l)': { key: 'g', es: 'G', en: 'L', order: 4 },
  xl: { key: 'xl', es: 'XL', en: 'XL', order: 5 },
  'extra grande': { key: 'xl', es: 'XL', en: 'XL', order: 5 },
  'extra grande (xl)': { key: 'xl', es: 'XL', en: 'XL', order: 5 },
  'extra large': { key: 'xl', es: 'XL', en: 'XL', order: 5 },
  'extra large (xl)': { key: 'xl', es: 'XL', en: 'XL', order: 5 },
  xxl: { key: 'xxl', es: 'XXL', en: 'XXL', order: 6 },
  '2xl': { key: 'xxl', es: 'XXL', en: 'XXL', order: 6 },
};

export function translateVariantValue(value: string | undefined, lang: Language): string {
  if (!value) return '';
  if (lang === 'es') return value;
  const key = value.trim().toLowerCase();
  return VARIANT_EN_MAP[key] || value;
}

/**
 * Normalizes size/measurement tokens so "16\"", "16″", "15.5\"", "15½″", "XL", and "Extra Grande (XL)"
 * normalize to one canonical key across URL params, filter chips, and product variations.
 */
export function normalizeVariantToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/″|”|“/g, '"')
    .replace(/½/g, '.5')
    .replace(/\s+/g, ' ');
}

export function getCanonicalVariantKey(value: string): string {
  const norm = normalizeVariantToken(value);
  const direct = SIZE_CANONICAL_ALIASES[norm];
  if (direct) return direct.key;

  // Check parenthetical short code, e.g. "Extra Grande (XL)" -> "xl"
  const parenMatch = norm.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const inside = SIZE_CANONICAL_ALIASES[parenMatch[1].trim()];
    if (inside) return inside.key;
  }

  return norm;
}

/**
 * Compact display label for tight surfaces (filter pills & mobile sticky product bar):
 * e.g., "Extra Grande (XL)" -> "XL", "Chico (Ch)" -> "Ch" / "S", "16″" -> "16″".
 */
export function getCompactVariantLabel(value: string | undefined, lang: Language): string {
  if (!value) return '';
  const norm = normalizeVariantToken(value);
  const direct = SIZE_CANONICAL_ALIASES[norm];
  if (direct) return lang === 'en' ? direct.en : direct.es;

  const parenMatch = norm.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const inside = SIZE_CANONICAL_ALIASES[parenMatch[1].trim()];
    if (inside) return lang === 'en' ? inside.en : inside.es;
  }

  return translateVariantValue(value, lang);
}

/** Sort weight for canonical apparel/collar sizes so chips always order Ch -> M -> G -> XL -> XXL */
export function getSizeSortOrder(value: string): number {
  const norm = normalizeVariantToken(value);
  const direct = SIZE_CANONICAL_ALIASES[norm];
  if (direct) return direct.order;
  const parenMatch = norm.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const inside = SIZE_CANONICAL_ALIASES[parenMatch[1].trim()];
    if (inside) return inside.order;
  }
  const numMatch = norm.match(/^(\d+(?:\.\d+)?)/);
  if (numMatch) return 100 + parseFloat(numMatch[1]);
  return 999;
}

export function variantLabelMatches(optionLabel: string, queryValue: string): boolean {
  if (!queryValue) return true;
  if (!optionLabel) return false;
  if (getCanonicalVariantKey(optionLabel) === getCanonicalVariantKey(queryValue)) {
    return true;
  }
  const a = normalizeVariantToken(optionLabel);
  const b = normalizeVariantToken(queryValue);
  if (a === b) return true;
  const parenMatch = a.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1].trim() === b) return true;
  const queryParen = b.match(/\(([^)]+)\)/);
  if (queryParen && queryParen[1].trim() === a) return true;
  return false;
}

export function getVariantGroupLabels(categoryId: string, lang: Language): {
  sizeLabel: string;
  colorLabel: string;
} {
  if (categoryId === 'monturas') {
    return lang === 'en'
      ? { sizeLabel: 'Seat size', colorLabel: 'Finish' }
      : { sizeLabel: 'Medida del asiento', colorLabel: 'Acabado' };
  }
  if (categoryId === 'accesorios-perros') {
    return lang === 'en'
      ? { sizeLabel: 'Size', colorLabel: 'Color' }
      : { sizeLabel: 'Talla', colorLabel: 'Color' };
  }
  if (categoryId === 'cinchos') {
    return lang === 'en'
      ? { sizeLabel: 'Length', colorLabel: 'Color' }
      : { sizeLabel: 'Largo', colorLabel: 'Color' };
  }
  return lang === 'en'
    ? { sizeLabel: 'Size', colorLabel: 'Color / Finish' }
    : { sizeLabel: 'Talla / Medida', colorLabel: 'Color / Acabado' };
}

// ============================================================================
// SINGLE SHARED PRODUCT AVAILABILITY HELPER
// Used identically across HomeView, CatalogView, ProductCard, ProductDetailView,
// Header search, ContactModal, FloatingWhatsApp, and AdminPanel!
// ============================================================================

export type EffectiveAvailability =
  | 'in_stock'
  | 'custom_order'
  | 'sold'
  | 'variants_exhausted';

export function getExhaustedVariationGroups(product: Product): {
  sizesExhausted: boolean;
  colorsExhausted: boolean;
  hasAnyExhausted: boolean;
} {
  const sizes = product.variations?.sizes || [];
  const colors = product.variations?.colors || [];
  const sizesExhausted = sizes.length > 0 && !sizes.some((s) => s.available);
  const colorsExhausted = colors.length > 0 && !colors.some((c) => c.available);
  return {
    sizesExhausted,
    colorsExhausted,
    hasAnyExhausted: sizesExhausted || colorsExhausted,
  };
}

/**
 * Returns the single authoritative availability state for a product.
 * - Never mutates `product.status` (so restockable products stay restockable).
 * - Products with NO variations are unaffected by variation checks.
 * - Keeps `custom_order` separate from `in_stock`.
 */
export function getEffectiveProductAvailability(product: Product): EffectiveAvailability {
  if (product.status === 'sold') return 'sold';
  if (product.status === 'custom_order') return 'custom_order';
  const { hasAnyExhausted } = getExhaustedVariationGroups(product);
  if (hasAnyExhausted) return 'variants_exhausted';
  return 'in_stock';
}

export function isProductInStock(product: Product): boolean {
  return getEffectiveProductAvailability(product) === 'in_stock';
}

export function isProductUnavailable(product: Product): boolean {
  const eff = getEffectiveProductAvailability(product);
  return eff === 'sold' || eff === 'variants_exhausted';
}
