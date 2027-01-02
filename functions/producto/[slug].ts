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
  setInnerContent(content: string, options?: { html?: boolean }): void;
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

function sanitizeMetaText(input: string): string {
  return input.replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim();
}

function toAbsoluteUrl(urlOrPath: string | undefined, origin: string): string {
  if (!urlOrPath) {
    return `${origin}/images/hero-ranch.jpg`;
  }
  const trimmed = urlOrPath.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${origin}${trimmed}`;
  }
  return `${origin}/images/hero-ranch.jpg`;
}

const EDGE_FETCH_TIMEOUT_MS = 4000;

async function fetchWithEdgeTimeout(url: string, headers: Record<string, string>): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EDGE_FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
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
  if (!slug || !/^[a-z0-9][a-z0-9-]{0,119}$/i.test(slug)) {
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

    const res = await fetchWithEdgeTimeout(apiUrl, headers);

    if (!res.ok) {
      console.error('[og-preview] Supabase products query failed:', res.status);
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
      const catRes = await fetchWithEdgeTimeout(catUrl, headers);
      if (!catRes.ok) {
        console.error('[og-preview] Supabase category visibility check failed:', catRes.status);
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

    const safeName = sanitizeMetaText(product.name_es || '');
    const pageTitle = `${statusPrefix}${safeName} | Horse Accesorios El Compa Salo`;
    const ogTitle = `${statusPrefix}${safeName} — ${priceLabel}`;
    const cleanDesc = sanitizeMetaText(product.description_es || '');
    const ogDescription =
      cleanDesc.length > 155
        ? `${cleanDesc.slice(0, 152)}...`
        : cleanDesc || 'Horse Accesorios El Compa Salo en Provo, Utah — Envíos a todo EE. UU.';
    const ogImage = toAbsoluteUrl(product.images?.[0], origin);
    const ogUrl = `${origin}/producto/${encodeURIComponent(slug)}`;

    const rewritten = new HTMLRewriter()
      .on('title', {
        element(el) {
          el.setInnerContent(pageTitle, { html: false });
        },
      })
      .on('link[rel="canonical"]', {
        element(el) {
          el.setAttribute('href', ogUrl);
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

    const outHeaders = new Headers(rewritten.headers);
    outHeaders.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    return new Response(rewritten.body, {
      status: rewritten.status,
      statusText: rewritten.statusText,
      headers: outHeaders,
    });
  } catch (err) {
    console.error('[og-preview] Unexpected error:', err instanceof Error ? err.message : 'unknown');
    return response;
  }
}
