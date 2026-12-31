import { Language, Product, SiteSettings } from '../types';

export interface SelectedVariantSummary {
  size?: string;
  color?: string;
  itemType?: string;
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

export function getProductShareUrl(product: Product, settings: SiteSettings): string {
  const origin =
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
      ? window.location.origin
      : `https://${settings.domain}`;
  return `${origin}/producto/${product.slug}`;
}

export function getLiveCurrentProductUrl(product: Product): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/producto/${product.slug}`;
  }
  return `/producto/${product.slug}`;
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
  const url = getProductShareUrl(product, settings);

  const variantParts: string[] = [];
  if (selection?.itemType) {
    variantParts.push(`${lang === 'en' ? 'Type' : 'Tipo'}: ${selection.itemType}`);
  }
  if (selection?.size) {
    variantParts.push(`${lang === 'en' ? 'Size' : 'Talla/Medida'}: ${selection.size}`);
  }
  if (selection?.color) {
    variantParts.push(`${lang === 'en' ? 'Color' : 'Color'}: ${selection.color}`);
  }
  const variantLine = variantParts.length > 0 ? `\n${variantParts.join(' | ')}` : '';

  if (lang === 'en') {
    return `Hi! I'm interested in "${name}" (Code: ${product.sku} | ${price})${variantLine} from Horse Accesorios El Compa Salo. Is it still available?\n${url}`;
  }
  return `¡Hola! Me interesa el artículo "${name}" (Código: ${product.sku} | ${price})${variantLine} que vi en Horse Accesorios El Compa Salo. ¿Sigue disponible?\n${url}`;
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
