import { Language } from '../types';

/**
 * Translates variation values (sizes, colors/finishes, materials, item types)
 * cleanly between Spanish (stored canonical value) and English.
 */
const VARIANT_EN_MAP: Record<string, string> = {
  // Sizes
  'ch': 'S',
  'chico': 'Small',
  'chico (ch)': 'Small (S)',
  'm': 'M',
  'mediano': 'Medium',
  'mediano (m)': 'Medium (M)',
  'g': 'L',
  'grande': 'Large',
  'grande (g)': 'Large (L)',
  'xl': 'XL',
  'extra grande (xl)': 'Extra Large (XL)',
  'adulto estándar': 'Standard Adult',
  'adulto': 'Adult',
  '4 ft (1.2 m)': '4 ft',
  '6 ft (1.8 m)': '6 ft',

  // Item types
  'collar': 'Collar',
  'correa / leash': 'Leash',
  'pechera': 'Harness',

  // Colors & Finishes
  'negro / plata': 'Black / Silver',
  'negro / oro': 'Black / Gold',
  'negro': 'Black',
  'café oscuro': 'Dark Brown',
  'café': 'Brown',
  'miel': 'Tan',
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
  'bicolor': 'Two-Tone',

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

export function translateVariantValue(value: string | undefined, lang: Language): string {
  if (!value) return '';
  if (lang === 'es') return value;
  const key = value.trim().toLowerCase();
  return VARIANT_EN_MAP[key] || value;
}

/**
 * Normalizes size/measurement tokens so "16\"", "16″", "15.5\"", "15½″", "XL", and "Extra Grande (XL)"
 * match reliably between URL params, filters, and product variations.
 */
export function normalizeVariantToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/″|”|“/g, '"')
    .replace(/½/g, '.5')
    .replace(/\s+/g, ' ');
}

export function variantLabelMatches(optionLabel: string, queryValue: string): boolean {
  if (!queryValue) return true;
  const a = normalizeVariantToken(optionLabel);
  const b = normalizeVariantToken(queryValue);
  if (a === b) return true;
  // Match short code inside parentheses, e.g. query "XL" matches "Extra Grande (XL)"
  const parenMatch = a.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1] === b) return true;
  const queryParen = b.match(/\(([^)]+)\)/);
  if (queryParen && queryParen[1] === a) return true;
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
