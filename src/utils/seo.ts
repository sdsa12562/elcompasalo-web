import { Category, Language, Product, SiteSettings } from '../types';
import { getEffectiveProductAvailability } from './variants';

export interface RouteSeoInput {
  title: string;
  ogTitle?: string;
  description: string;
  canonicalPath: string;
  domain: string;
  robots?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(href: string): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function setJsonLdScript(data: Record<string, unknown> | Record<string, unknown>[]): void {
  let script = document.getElementById('ecs-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'ecs-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function buildAbsoluteOrigin(domain: string): string {
  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return `https://${cleanDomain}`;
}

export function buildLocalBusinessJsonLd(settings: SiteSettings): Record<string, unknown> {
  const origin = buildAbsoluteOrigin(settings.domain);
  const digits = settings.phoneRaw.replace(/\D/g, '');
  const formattedPhone =
    digits.length === 11 && digits.startsWith('1')
      ? `+1-${digits.slice(1, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`
      : `+${digits}`;

  const sameAs = [settings.facebookUrl, settings.instagramUrl, settings.tiktokUrl].filter(Boolean);

  return {
    '@context': 'https://schema.org',
    '@type': 'SportingGoodsStore',
    name: settings.businessName,
    url: `${origin}/`,
    image: `${origin}/images/hero-ranch.jpg`,
    logo: `${origin}/images/logo-horse-black.png`,
    description:
      'Monturas charras, frenos, espuelas, talabartería para adulto y accesorios artesanales de piel para perro en Provo, Utah. Visitas únicamente con cita previa y envíos a todo Estados Unidos.',
    telephone: formattedPhone,
    ...(settings.email ? { email: settings.email } : {}),
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Provo',
      addressRegion: 'UT',
      addressCountry: 'US',
    },
    areaServed: {
      '@type': 'Country',
      name: 'United States',
    },
    knowsLanguage: ['es', 'en'],
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function buildBreadcrumbJsonLd(
  origin: string,
  items: { name: string; path: string }[]
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${origin}${item.path}`,
    })),
  };
}

export function buildProductJsonLd(
  product: Product,
  category: Category | undefined,
  lang: Language,
  settings: SiteSettings
): Record<string, unknown>[] {
  const origin = buildAbsoluteOrigin(settings.domain);
  const name = lang === 'en' && product.nameEn ? product.nameEn : product.nameEs;
  const description =
    lang === 'en' && product.descriptionEn ? product.descriptionEn : product.descriptionEs;
  const rawImg = product.images[0] || category?.coverImage || '/images/hero-ranch.jpg';
  const absImg = /^https?:\/\//i.test(rawImg)
    ? rawImg
    : rawImg.startsWith('data:')
      ? `${origin}/images/hero-ranch.jpg`
      : `${origin}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`;

  const eff = getEffectiveProductAvailability(product);
  const availability =
    eff === 'sold' || eff === 'variants_exhausted'
      ? 'https://schema.org/OutOfStock'
      : eff === 'custom_order'
        ? 'https://schema.org/PreOrder'
        : 'https://schema.org/InStock';

  const productSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    sku: product.sku,
    description,
    image: [absImg],
    brand: {
      '@type': 'Brand',
      name: settings.businessName,
    },
    ...(category ? { category: lang === 'en' ? category.nameEn : category.nameEs } : {}),
    offers: {
      '@type': 'Offer',
      url: `${origin}/producto/${product.slug}`,
      priceCurrency: 'USD',
      ...(product.priceMode !== 'quote' && product.priceUsd !== null
        ? { price: String(product.priceUsd) }
        : {}),
      availability,
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: settings.businessName,
      },
    },
  };

  const breadcrumbs = buildBreadcrumbJsonLd(origin, [
    { name: lang === 'en' ? 'Home' : 'Inicio', path: '/' },
    { name: lang === 'en' ? 'Catalog' : 'Catálogo', path: '/catalogo' },
    ...(category
      ? [
          {
            name: lang === 'en' ? category.nameEn : category.nameEs,
            path: `/categoria/${category.id}`,
          },
        ]
      : []),
    { name, path: `/producto/${product.slug}` },
  ]);

  return [productSchema, breadcrumbs];
}

export function updateRouteSeo(input: RouteSeoInput): void {
  const origin = buildAbsoluteOrigin(input.domain);
  const normalizedPath = input.canonicalPath.startsWith('/')
    ? input.canonicalPath
    : `/${input.canonicalPath}`;
  const canonicalUrl = `${origin}${normalizedPath}`;

  document.title = input.title;
  setMetaTag('name', 'description', input.description);
  setMetaTag('name', 'robots', input.robots || 'index, follow');
  setMetaTag('property', 'og:title', input.ogTitle || input.title);
  setMetaTag('property', 'og:description', input.description);
  setMetaTag('property', 'og:url', canonicalUrl);
  setCanonicalLink(canonicalUrl);

  if (input.jsonLd) {
    setJsonLdScript(input.jsonLd);
  }
}
