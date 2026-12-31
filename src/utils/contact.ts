import { Language, Product, SiteSettings } from '../types';
import { getVariantGroupLabels, translateVariantValue } from './variants';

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
  const url = getProductShareUrl(product, settings, selection);
  const { sizeLabel, colorLabel } = getVariantGroupLabels(product.categoryId, lang);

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

  if (isQuote) {
    if (lang === 'en') {
      return `Hi! I'd like to ask for the price and availability of "${name}" (SKU: ${product.sku})${variantLine} at Horse Accesorios El Compa Salo.\n${url}`;
    }
    return `¡Hola! Quisiera consultar el precio y disponibilidad de "${name}" (Código: ${product.sku})${variantLine} en Horse Accesorios El Compa Salo.\n${url}`;
  }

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
