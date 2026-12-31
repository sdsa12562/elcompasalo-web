/**
 * Cloudflare Pages Function ($0/month) for real Facebook & WhatsApp OpenGraph previews.
 * Route: /producto/:slug
 *
 * Fetches the product from Supabase REST (when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 * are configured in Cloudflare Pages Environment Variables) and injects dynamic og:title,
 * og:description, og:image, og:url, and Twitter Card tags into the SPA index.html response.
 * Falls back cleanly to the default static site meta tags if Supabase isn't configured.
 */

interface Env {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

interface CfEventContext {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
  next: () => Promise<Response>;
}

interface SupabaseProductPreview {
  category_id: string;
  name_es: string;
  description_es: string;
  price_mode: 'exact' | 'from' | 'quote';
  price_usd: number | null;
  images: string[] | null;
  sku: string;
  status: string;
}

interface SupabaseCategoryVisibility {
  visible: boolean;
}

interface RewriterElement {
  setAttribute(name: string, value: string): void;
  setInnerContent(content: string): void;
}

declare class HTMLRewriter {
  on(selector: string, handlers: { element?: (el: RewriterElement) => void }): HTMLRewriter;
  transform(response: Response): Response;
}

function formatUsd(priceMode: string, priceUsd: number | null): string {
  if (priceMode === 'quote' || priceUsd === null || Number.isNaN(Number(priceUsd))) {
    return 'Consultar precio';
  }
  const num = Number(priceUsd);
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
  return priceMode === 'from' ? `Desde ${formatted} USD` : `${formatted} USD`;
}

function toAbsoluteUrl(urlOrPath: string | undefined, origin: string): string {
  if (!urlOrPath || urlOrPath.startsWith('data:')) {
    return `${origin}/images/hero-ranch.jpg`;
  }
  if (/^https?:\/\//i.test(urlOrPath)) {
    return urlOrPath;
  }
  return `${origin}${urlOrPath.startsWith('/') ? '' : '/'}${urlOrPath}`;
}

export async function onRequestGet(context: CfEventContext): Promise<Response> {
  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const rawSlug = Array.isArray(context.params.slug)
    ? context.params.slug[0]
    : context.params.slug || '';
  const slug = decodeURIComponent(rawSlug).trim();
  if (!slug) {
    return response;
  }

  const supabaseUrl = (context.env.VITE_SUPABASE_URL || context.env.SUPABASE_URL || '').replace(
    /\/+$/,
    ''
  );
  const supabaseKey = context.env.VITE_SUPABASE_ANON_KEY || context.env.SUPABASE_ANON_KEY || '';

  // Graceful fallback to default index.html meta tags when Supabase is not configured
  if (!supabaseUrl || !supabaseKey) {
    return response;
  }

  try {
    const headers = {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      Accept: 'application/json',
    };

    const apiUrl = `${supabaseUrl}/rest/v1/products?slug=eq.${encodeURIComponent(
      slug
    )}&select=category_id,name_es,description_es,price_mode,price_usd,images,sku,status&limit=1`;

    const res = await fetch(apiUrl, { headers });

    if (!res.ok) {
      return response;
    }

    const rows = (await res.json()) as SupabaseProductPreview[];
    const product = rows?.[0];
    if (!product) {
      return response;
    }

    // Hidden-category guard: never leak public OpenGraph social previews for hidden categories!
    if (product.category_id) {
      const catUrl = `${supabaseUrl}/rest/v1/categories?id=eq.${encodeURIComponent(
        product.category_id
      )}&select=visible&limit=1`;
      const catRes = await fetch(catUrl, { headers });
      if (!catRes.ok) {
        return response;
      }
      const catRows = (await catRes.json()) as SupabaseCategoryVisibility[];
      if (catRows?.[0] && catRows[0].visible === false) {
        return response;
      }
    }

    const reqUrl = new URL(context.request.url);
    const origin = reqUrl.origin;
    const priceLabel = formatUsd(product.price_mode, product.price_usd);
    const statusPrefix = product.status === 'sold' ? '[VENDIDO] ' : '';

    const pageTitle = `${statusPrefix}${product.name_es} | Horse Accesorios El Compa Salo`;
    const ogTitle = `${statusPrefix}${product.name_es} — ${priceLabel}`;
    const cleanDesc = (product.description_es || '').replace(/\s+/g, ' ').trim();
    const ogDescription =
      cleanDesc.length > 155
        ? `${cleanDesc.slice(0, 152)}...`
        : cleanDesc || 'Horse Accesorios El Compa Salo en Provo, Utah — Envíos a todo EE. UU.';
    const ogImage = toAbsoluteUrl(product.images?.[0], origin);
    const ogUrl = `${origin}/producto/${encodeURIComponent(slug)}`;

    return new HTMLRewriter()
      .on('title', {
        element(el) {
          el.setInnerContent(pageTitle);
        },
      })
      .on('meta[name="description"]', {
        element(el) {
          el.setAttribute('content', ogDescription);
        },
      })
      .on('meta[property="og:title"]', {
        element(el) {
          el.setAttribute('content', ogTitle);
        },
      })
      .on('meta[property="og:description"]', {
        element(el) {
          el.setAttribute('content', ogDescription);
        },
      })
      .on('meta[property="og:image"]', {
        element(el) {
          el.setAttribute('content', ogImage);
        },
      })
      .on('meta[property="og:url"]', {
        element(el) {
          el.setAttribute('content', ogUrl);
        },
      })
      .on('meta[name="twitter:title"]', {
        element(el) {
          el.setAttribute('content', ogTitle);
        },
      })
      .on('meta[name="twitter:description"]', {
        element(el) {
          el.setAttribute('content', ogDescription);
        },
      })
      .on('meta[name="twitter:image"]', {
        element(el) {
          el.setAttribute('content', ogImage);
        },
      })
      .transform(response);
  } catch {
    return response;
  }
}
