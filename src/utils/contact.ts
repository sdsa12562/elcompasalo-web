import { CategoryId, Language, Product, SiteSettings } from '../types';
import { getVariantGroupLabels, translateVariantValue } from './variants';

export interface SelectedVariantSummary {
  size?: string;
  color?: string;
  itemType?: string;
  /** Set when the buyer opened a sold-out size (never drafted as available!) */
  unavailableSize?: string;
  /** Set when the buyer opened a sold-out finish/color (never drafted as available!) */
  unavailableColor?: string;
}

export interface CatalogNavOptions {
  search?: string;
  itemType?: string;
  size?: string;
  color?: string;
  availableOnly?: boolean;
}

export function formatPrice(product: Product, lang: Language): string {
  if (product.priceMode === 'quote' || product.priceUsd === null) {
    return lang === 'es' ? 'Consultar precio' : 'Contact for price';
  }
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: product.priceUsd % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(product.priceUsd);

  if (product.priceMode === 'from') {
    return lang === 'es' ? `Desde ${formatted} USD` : `From ${formatted} USD`;
  }
  return `${formatted} USD`;
}

export function getProductShareUrl(
  product: Product,
  settings: SiteSettings,
  selection?: SelectedVariantSummary
): string {
  const origin =
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
      ? window.location.origin
      : `https://${settings.domain}`;
  const params = new URLSearchParams();
  if (selection?.size) params.set('talla', selection.size);
  if (selection?.color) params.set('color', selection.color);
  const qs = params.toString();
  return `${origin}/producto/${product.slug}${qs ? `?${qs}` : ''}`;
}

export function getLiveCurrentProductUrl(
  product: Product,
  selection?: SelectedVariantSummary
): string {
  const params = new URLSearchParams();
  if (selection?.size) params.set('talla', selection.size);
  if (selection?.color) params.set('color', selection.color);
  const qs = params.toString();
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/producto/${product.slug}${qs ? `?${qs}` : ''}`;
  }
  return `/producto/${product.slug}${qs ? `?${qs}` : ''}`;
}

export function buildTelHref(settings: SiteSettings): string {
  const digits = settings.phoneRaw.replace(/\D/g, '');
  return `tel:+${digits}`;
}

export function buildWhatsAppHref(settings: SiteSettings, message: string): string {
  const digits = settings.phoneRaw.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildSmsHref(settings: SiteSettings, message: string): string {
  const digits = settings.phoneRaw.replace(/\D/g, '');
  return `sms:+${digits}?&body=${encodeURIComponent(message)}`;
}

export function buildProductInquiryMessage(
  product: Product,
  lang: Language,
  settings: SiteSettings,
  selection?: SelectedVariantSummary
): string {
  const name = lang === 'en' && product.nameEn ? product.nameEn : product.nameEs;
  const price = formatPrice(product, lang);
  const baseUrl = getProductShareUrl(product, settings);
  const url = getProductShareUrl(product, settings, selection);
  const { sizeLabel, colorLabel } = getVariantGroupLabels(product.categoryId, lang);

  // 1. Whole item sold: NEVER ask "¿Sigue disponible?" — ask for a similar piece instead
  if (product.status === 'sold') {
    if (lang === 'en') {
      return `Hi! I saw that "${name}" (SKU: ${product.sku}) is already sold at Horse Accesorios El Compa Salo. Do you have something similar?\n${baseUrl}`;
    }
    return `¡Hola! Vi que la pieza "${name}" (Código: ${product.sku}) ya se vendió en Horse Accesorios El Compa Salo. ¿Tiene una parecida?\n${baseUrl}`;
  }

  // 2. Requested variation is sold out: NEVER draft it as available — ask for a similar piece
  if (selection?.unavailableSize || selection?.unavailableColor) {
    const unavailParts: string[] = [];
    if (selection.unavailableSize) {
      unavailParts.push(translateVariantValue(selection.unavailableSize, lang));
    }
    if (selection.unavailableColor) {
      unavailParts.push(translateVariantValue(selection.unavailableColor, lang));
    }
    const unavailText = unavailParts.join(' · ');

    if (lang === 'en') {
      return `Hi! I saw that "${name}" (SKU: ${product.sku}) is sold out in ${unavailText} at Horse Accesorios El Compa Salo. Do you have a similar piece available?\n${baseUrl}`;
    }
    return `¡Hola! Vi que "${name}" (Código: ${product.sku}) ya está agotada en ${unavailText} en Horse Accesorios El Compa Salo. ¿Tiene alguna pieza similar disponible?\n${baseUrl}`;
  }

  const variantParts: string[] = [];
  if (selection?.itemType) {
    variantParts.push(
      `${lang === 'en' ? 'Type' : 'Tipo'}: ${translateVariantValue(selection.itemType, lang)}`
    );
  }
  if (selection?.size) {
    variantParts.push(`${sizeLabel}: ${translateVariantValue(selection.size, lang)}`);
  }
  if (selection?.color) {
    variantParts.push(`${colorLabel}: ${translateVariantValue(selection.color, lang)}`);
  }
  const variantLine = variantParts.length > 0 ? `\n${variantParts.join(' · ')}` : '';

  const isQuote = product.priceMode === 'quote' || product.priceUsd === null;

  // 3. Quote item: specifically ask for price and availability
  if (isQuote) {
    if (lang === 'en') {
      return `Hi! I'd like to ask for the price and availability of "${name}" (SKU: ${product.sku})${variantLine} at Horse Accesorios El Compa Salo.\n${url}`;
    }
    return `¡Hola! Quisiera consultar el precio y disponibilidad de "${name}" (Código: ${product.sku})${variantLine} en Horse Accesorios El Compa Salo.\n${url}`;
  }

  // 4. Standard available item
  if (lang === 'en') {
    return `Hi! I'm interested in "${name}" (SKU: ${product.sku} · ${price})${variantLine} at Horse Accesorios El Compa Salo. Is it still available?\n${url}`;
  }
  return `¡Hola! Me interesa "${name}" (Código: ${product.sku} · ${price})${variantLine} en Horse Accesorios El Compa Salo. ¿Sigue disponible?\n${url}`;
}

export function buildCustomOrderMessage(lang: Language): string {
  if (lang === 'en') {
    return `Hi! I'd like to ask about a custom order (sobre pedido) from Horse Accesorios El Compa Salo.`;
  }
  return `¡Hola! Me gustaría cotizar un trabajo sobre pedido en Horse Accesorios El Compa Salo.`;
}

export function buildGeneralWhatsAppMessage(lang: Language): string {
  if (lang === 'en') {
    return `Hi! I visited elcompasalo.com and have a question about your horse tack & accessories.`;
  }
  return `¡Hola! Vi su catálogo en elcompasalo.com y tengo una pregunta sobre sus artículos.`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

const CATEGORY_SKU_PREFIX: Record<string, string> = {
  monturas: 'ECS-M',
  'frenos-charros': 'ECS-FC',
  'frenos-deportivos': 'ECS-FD',
  bozales: 'ECS-B',
  espuelas: 'ECS-E',
  'correones-espuelas': 'ECS-CE',
  riendas: 'ECS-R',
  cabezadas: 'ECS-CB',
  cuartas: 'ECS-CU',
  caronas: 'ECS-CA',
  mortigones: 'ECS-MT',
  cinchos: 'ECS-CN',
  pechopretales: 'ECS-PP',
  'accesorios-perros': 'ECS-P',
};

/**
 * Generates a collision-free, case-normalized SKU against all existing products.
 */
export function generateUniqueSku(
  existingProducts: Product[],
  categoryId: CategoryId,
  sourceSku?: string
): string {
  const taken = new Set(existingProducts.map((p) => p.sku.trim().toUpperCase()));

  let prefix = CATEGORY_SKU_PREFIX[categoryId] || 'ECS-';
  if (sourceSku) {
    const m = sourceSku.trim().toUpperCase().match(/^([A-Z]+-[A-Z]*)/);
    if (m && m[1]) prefix = m[1];
  }

  // Find highest numeric suffix already used for this prefix so SKUs stay clean & sequential
  let maxNum = 0;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const numRegex = new RegExp(`^${escaped}(\\d+)$`);
  for (const sku of taken) {
    const match = sku.match(numRegex);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }

  for (let candidate = Math.max(1, maxNum + 1); candidate < maxNum + 5000; candidate++) {
    const padded = String(candidate).padStart(3, '0');
    const code = `${prefix}${padded}`;
    if (!taken.has(code)) return code;
  }

  // Ultimate timestamp fallback
  return `${prefix}${Date.now().toString().slice(-6)}`;
}

/**
 * Generates a unique URL slug against all existing products.
 */
export function generateUniqueSlug(
  existingProducts: Product[],
  nameEs: string,
  sku: string,
  excludeProductId?: string
): string {
  const taken = new Set(
    existingProducts
      .filter((p) => p.id !== excludeProductId)
      .map((p) => p.slug.trim().toLowerCase())
  );
  const skuToken = sku
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
  const base = `${slugify(nameEs) || 'articulo'}-${skuToken || 'item'}`;
  if (!taken.has(base)) return base;

  let i = 2;
  while (taken.has(`${base}-${i}`)) {
    i += 1;
  }
  return `${base}-${i}`;
}
