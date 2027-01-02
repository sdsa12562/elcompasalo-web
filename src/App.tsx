import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, MessageCircle, Phone, RefreshCw } from 'lucide-react';
import { CatalogView } from './components/CatalogView';

const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
import { ContactModal } from './components/ContactModal';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { NavigationDrawer } from './components/NavigationDrawer';
import { NotFoundView } from './components/NotFoundView';
import { PoliciesView } from './components/PoliciesView';
import { ProductDetailView } from './components/ProductDetailView';
import { buildCategoryMap, DEFAULT_CATEGORIES } from './data/categories';
import { DEFAULT_SETTINGS, SEED_GALLERY, SEED_PRODUCTS, SEED_REVIEWS } from './data/seedData';
import { getT } from './i18n/translations';
import { fetchAllData, isCloudConfigured } from './services/dataService';
import { Category, CategoryId, GalleryPhoto, Language, Product, Review, SiteSettings } from './types';
import {
  buildGeneralWhatsAppMessage,
  buildTelHref,
  buildWhatsAppHref,
  CatalogNavOptions,
  SelectedVariantSummary,
} from './utils/contact';
import {
  buildAbsoluteOrigin,
  buildBreadcrumbJsonLd,
  buildLocalBusinessJsonLd,
  buildProductJsonLd,
  updateRouteSeo,
} from './utils/seo';

type RouteState =
  | { view: 'home' }
  | { view: 'catalog'; categoryId?: CategoryId }
  | { view: 'product'; slug: string }
  | { view: 'policies' }
  | { view: 'admin' }
  | { view: 'not_found'; path: string };

function parseLocation(): RouteState {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  const queryProduct = params.get('producto');
  if (queryProduct) {
    return { view: 'product', slug: decodeURIComponent(queryProduct) };
  }

  if (path === '/') {
    return { view: 'home' };
  }

  if (path === '/admin') {
    return { view: 'admin' };
  }

  if (path === '/politicas') {
    return { view: 'policies' };
  }

  if (path.startsWith('/producto/')) {
    const slug = decodeURIComponent(path.replace('/producto/', '')).trim();
    if (slug) return { view: 'product', slug };
    return { view: 'not_found', path };
  }

  if (path.startsWith('/categoria/')) {
    const cat = decodeURIComponent(path.replace('/categoria/', '')).trim();
    if (cat) return { view: 'catalog', categoryId: cat };
    return { view: 'not_found', path };
  }

  if (path === '/catalogo') {
    return { view: 'catalog' };
  }

  return { view: 'not_found', path };
}

export const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('ecs_lang');
    return saved === 'en' ? 'en' : 'es';
  });
  const t = getT(lang);

  const [route, setRoute] = useState<RouteState>(() => parseLocation());
  const [catalogNavVersion, setCatalogNavVersion] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);
  const [catalogSearchFocusToken, setCatalogSearchFocusToken] = useState(0);
  const [previousCategory, setPreviousCategory] = useState<CategoryId | undefined>(undefined);

  const [contactModal, setContactModal] = useState<{
    open: boolean;
    context: 'general' | 'custom_order';
  }>({
    open: false,
    context: 'general',
  });

  // Active product selection (lifted so Header ContactModal & FloatingWhatsApp share exact SKU + state)
  const [activeProductSelection, setActiveProductSelection] = useState<SelectedVariantSummary>({});

  // Scroll & catalog-return state (restores exact filter URL + scrollY on browser Back or top-left Back)
  const scrollByUrlRef = useRef<Map<string, number>>(new Map());
  const lastCatalogUrlRef = useRef<string | null>(null);

  // Strict separation: NEVER seed fake demo products/reviews/gallery in Cloud Mode!
  const [products, setProducts] = useState<Product[]>(() =>
    isCloudConfigured ? [] : SEED_PRODUCTS
  );
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [reviews, setReviews] = useState<Review[]>(() => (isCloudConfigured ? [] : SEED_REVIEWS));
  const [gallery, setGallery] = useState<GalleryPhoto[]>(() =>
    isCloudConfigured ? [] : SEED_GALLERY
  );
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);

  const [initialLoading, setInitialLoading] = useState<boolean>(isCloudConfigured);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await fetchAllData();
      setProducts(data.products);
      setCategories(data.categories);
      setReviews(data.reviews);
      setGallery(data.gallery);
      setSettings(data.settings);
    } catch (err) {
      console.error('Error loading catalog data:', err);
      const message =
        err instanceof Error ? err.message : 'No se pudo conectar con el catálogo.';
      setLoadError(message);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    localStorage.setItem('ecs_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  // Browser Back / Forward restores URL query params AND saved scroll position cleanly
  useEffect(() => {
    const onPopState = () => {
      const urlKey = window.location.pathname + window.location.search;
      setHeaderSearchOpen(false);
      setRoute(parseLocation());
      setCatalogNavVersion((v) => v + 1);
      const savedScroll = scrollByUrlRef.current.get(urlKey);
      if (typeof savedScroll === 'number') {
        requestAnimationFrame(() => {
          window.scrollTo({ top: savedScroll, behavior: 'instant' as ScrollBehavior });
        });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Consistent hidden-category enforcement across the entire public storefront
  const visibleCategoryIds = useMemo(
    () => new Set(categories.filter((c) => c.visible).map((c) => c.id)),
    [categories]
  );

  const publicProducts = useMemo(
    () => products.filter((p) => visibleCategoryIds.has(p.categoryId)),
    [products, visibleCategoryIds]
  );

  // Dynamic per-route <title>, <meta description>, <link canonical>, robots, and JSON-LD schema
  useEffect(() => {
    const catMap = buildCategoryMap(categories);
    const origin = buildAbsoluteOrigin(settings.domain);
    const businessSchema = buildLocalBusinessJsonLd(settings);
    const siteTitle = 'El Compa Salo';

    if (route.view === 'admin') {
      updateRouteSeo({
        title: `Admin | ${siteTitle}`,
        description: `Panel privado de administración de ${settings.businessName}`,
        canonicalPath: '/admin',
        domain: settings.domain,
        robots: 'noindex, nofollow',
        jsonLd: businessSchema,
      });
      return;
    }

    if (route.view === 'not_found') {
      updateRouteSeo({
        title: `404 | ${siteTitle}`,
        description: t.notFoundDesc,
        canonicalPath: '/',
        domain: settings.domain,
        robots: 'noindex, nofollow',
        jsonLd: businessSchema,
      });
      return;
    }

    if (route.view === 'policies') {
      updateRouteSeo({
        title: `${t.policiesTitle} | ${siteTitle}`,
        description:
          lang === 'en'
            ? 'Private appointment policy in Provo, Utah, nationwide US shipping, return & custom order terms, and cookie-free privacy notice.'
            : 'Políticas de citas privadas en Provo, Utah, envíos a todo EE. UU., devoluciones, trabajos sobre pedido y aviso de privacidad sin cookies.',
        canonicalPath: '/politicas',
        domain: settings.domain,
        jsonLd: [
          businessSchema,
          buildBreadcrumbJsonLd(origin, [
            { name: t.home, path: '/' },
            { name: t.policiesTitle, path: '/politicas' },
          ]),
        ],
      });
      return;
    }

    if (route.view === 'product') {
      const prod = publicProducts.find((p) => p.slug === route.slug);
      if (prod) {
        const prodName = lang === 'en' && prod.nameEn ? prod.nameEn : prod.nameEs;
        const prodDescRaw =
          (lang === 'en' && prod.descriptionEn ? prod.descriptionEn : prod.descriptionEs)
            .replace(/\s+/g, ' ')
            .trim();
        const prodDesc =
          prodDescRaw.length > 155 ? `${prodDescRaw.slice(0, 152)}...` : prodDescRaw;
        const cat = catMap[prod.categoryId];
        updateRouteSeo({
          title: `${prodName} | ${siteTitle}`,
          ogTitle: `${prodName} | ${settings.businessName}`,
          description: prodDesc,
          canonicalPath: `/producto/${prod.slug}`,
          domain: settings.domain,
          jsonLd: buildProductJsonLd(prod, cat, lang, settings),
        });
        return;
      }
      if (!initialLoading) {
        updateRouteSeo({
          title: `${lang === 'es' ? 'Artículo no encontrado' : 'Product not found'} | ${siteTitle}`,
          description: t.notFoundDesc,
          canonicalPath: '/catalogo',
          domain: settings.domain,
          robots: 'noindex, nofollow',
          jsonLd: businessSchema,
        });
      }
      return;
    }

    if (route.view === 'catalog') {
      if (route.categoryId === 'frenos') {
        const bitsTitle = lang === 'en' ? 'Bits' : 'Frenos';
        updateRouteSeo({
          title: `${bitsTitle} | ${siteTitle}`,
          ogTitle: `${bitsTitle} | ${settings.businessName}`,
          description:
            lang === 'en'
              ? 'Charro and performance horse bits in Provo, Utah with nationwide US shipping.'
              : 'Frenos charros y deportivos para caballo en Provo, Utah con envíos a todo Estados Unidos.',
          canonicalPath: '/categoria/frenos',
          domain: settings.domain,
          jsonLd: [
            businessSchema,
            buildBreadcrumbJsonLd(origin, [
              { name: t.home, path: '/' },
              { name: t.allCatalog, path: '/catalogo' },
              { name: bitsTitle, path: '/categoria/frenos' },
            ]),
          ],
        });
        return;
      }

      if (route.categoryId) {
        const cat = catMap[route.categoryId];
        if (cat && cat.visible) {
          const catName = lang === 'en' ? cat.nameEn : cat.nameEs;
          const catDesc = lang === 'en' ? cat.descriptionEn : cat.descriptionEs;
          updateRouteSeo({
            title: `${catName} | ${siteTitle}`,
            ogTitle: `${catName} | ${settings.businessName}`,
            description: catDesc,
            canonicalPath: `/categoria/${cat.id}`,
            domain: settings.domain,
            jsonLd: [
              businessSchema,
              buildBreadcrumbJsonLd(origin, [
                { name: t.home, path: '/' },
                { name: t.allCatalog, path: '/catalogo' },
                { name: catName, path: `/categoria/${cat.id}` },
              ]),
            ],
          });
          return;
        }
      }

      updateRouteSeo({
        title: `${t.catalogTitle} | ${siteTitle}`,
        ogTitle: `${t.catalogTitle} | ${settings.businessName}`,
        description:
          lang === 'en'
            ? 'Browse handcrafted adult Charro saddles, horse bits, spurs, fine tack, and leather dog collars in Provo, Utah. Nationwide US shipping.'
            : 'Explora monturas charras para adulto, frenos, espuelas, talabartería y accesorios de piel para perro en Provo, Utah. Envíos a todo EE. UU.',
        canonicalPath: '/catalogo',
        domain: settings.domain,
        jsonLd: [
          businessSchema,
          buildBreadcrumbJsonLd(origin, [
            { name: t.home, path: '/' },
            { name: t.allCatalog, path: '/catalogo' },
          ]),
        ],
      });
      return;
    }

    updateRouteSeo({
      title: siteTitle,
      ogTitle: `${settings.businessName} | ${lang === 'en' ? 'Saddles & Fine Tack in Provo, Utah' : 'Monturas y Talabartería en Provo, Utah'}`,
      description:
        lang === 'en'
          ? 'Charro saddles, horse bits, adult fine tack, and leather dog accessories in Provo, Utah. Fair direct pricing, custom orders, and nationwide US shipping.'
          : 'Monturas charras, frenos, talabartería para adulto y accesorios de piel para perro en Provo, Utah. Precios directos y accesibles, sobre pedido y envíos a todo EE. UU.',
      canonicalPath: '/',
      domain: settings.domain,
      jsonLd: businessSchema,
    });
  }, [route, publicProducts, categories, lang, settings, initialLoading, t]);

  const saveCurrentScroll = () => {
    const key = window.location.pathname + window.location.search;
    scrollByUrlRef.current.set(key, window.scrollY);
  };

  const navigate = (nextRoute: RouteState, urlPath: string, scrollTop = true) => {
    saveCurrentScroll();
    window.history.pushState({}, '', urlPath);
    setHeaderSearchOpen(false);
    setRoute(nextRoute);
    if (nextRoute.view === 'catalog') {
      setCatalogNavVersion((v) => v + 1);
    }
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavigateHome = () => navigate({ view: 'home' }, '/');
  const handleNavigatePolicies = () => navigate({ view: 'policies' }, '/politicas');

  const handleNavigateCatalog = (
    categoryId?: CategoryId,
    optionsOrSearch?: CatalogNavOptions | string
  ) => {
    const opts: CatalogNavOptions =
      typeof optionsOrSearch === 'string'
        ? { search: optionsOrSearch }
        : optionsOrSearch || {};

    if (route.view === 'catalog' && route.categoryId && !categoryId && opts.search) {
      setPreviousCategory(route.categoryId);
    } else if (categoryId) {
      setPreviousCategory(categoryId);
    }

    const params = new URLSearchParams();
    if (opts.search?.trim()) params.set('q', opts.search.trim());
    if (opts.itemType) params.set('tipo', opts.itemType);
    if (opts.size) params.set('talla', opts.size);
    if (opts.color) params.set('color', opts.color);
    if (opts.availableOnly) params.set('disponible', '1');
    const qs = params.toString();

    const basePath = categoryId ? `/categoria/${encodeURIComponent(categoryId)}` : '/catalogo';
    navigate({ view: 'catalog', categoryId }, `${basePath}${qs ? `?${qs}` : ''}`);
  };

  const handleSelectProduct = (slug: string, selection?: SelectedVariantSummary) => {
    if (route.view === 'catalog') {
      const currentCatalogUrl = window.location.pathname + window.location.search;
      scrollByUrlRef.current.set(currentCatalogUrl, window.scrollY);
      lastCatalogUrlRef.current = currentCatalogUrl;
    }
    const params = new URLSearchParams();
    if (selection?.size) params.set('talla', selection.size);
    if (selection?.color) params.set('color', selection.color);
    const qs = params.toString();
    navigate({ view: 'product', slug }, `/producto/${slug}${qs ? `?${qs}` : ''}`);
  };

  const handleProductBack = (fallbackCategoryId?: CategoryId) => {
    if (lastCatalogUrlRef.current) {
      window.history.back();
      return;
    }
    handleNavigateCatalog(fallbackCategoryId);
  };

  const handleHeaderSearchToggle = () => {
    if (route.view === 'catalog') {
      setCatalogSearchFocusToken((n) => n + 1);
      return;
    }
    setHeaderSearchOpen((open) => !open);
  };

  const handleHeaderSearchSubmit = (query: string) => {
    if (route.view === 'catalog' && route.categoryId) {
      setPreviousCategory(route.categoryId);
    }
    handleNavigateCatalog(undefined, { search: query });
  };

  const handleScrollToSection = (sectionId: string) => {
    if (route.view !== 'home') {
      window.history.pushState({}, '', '/');
      setRoute({ view: 'home' });
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Admin always sees FULL products & categories (lazy-loaded so public buyers never download admin/QR bundle!)
  if (route.view === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center">
            <p className="text-sm text-neutral-400">Cargando panel...</p>
          </div>
        }
      >
        <AdminPanel
          products={products}
          categories={categories}
          reviews={reviews}
          gallery={gallery}
          settings={settings}
          loadError={loadError}
          onRefreshData={refreshData}
          onExitAdmin={handleNavigateHome}
        />
      </Suspense>
    );
  }

  const activeProduct =
    route.view === 'product' ? publicProducts.find((p) => p.slug === route.slug) : undefined;

  const activeProductContext = activeProduct
    ? { product: activeProduct, selection: activeProductSelection }
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-950">
      <Header
        lang={lang}
        setLang={setLang}
        settings={settings}
        products={publicProducts}
        categories={categories}
        searchOpen={headerSearchOpen}
        onToggleSearch={handleHeaderSearchToggle}
        onCloseSearch={() => setHeaderSearchOpen(false)}
        onSubmitSearch={handleHeaderSearchSubmit}
        onSelectProduct={(slug) => handleSelectProduct(slug)}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenContact={() => setContactModal({ open: true, context: 'general' })}
        onNavigateHome={handleNavigateHome}
        onNavigateCatalog={handleNavigateCatalog}
      />

      <NavigationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        lang={lang}
        setLang={setLang}
        categories={categories}
        onNavigateHome={handleNavigateHome}
        onNavigateCatalog={handleNavigateCatalog}
        onNavigatePolicies={handleNavigatePolicies}
        onScrollToSection={handleScrollToSection}
        onOpenContact={() => setContactModal({ open: true, context: 'general' })}
      />

      <main className="flex-1">
        {initialLoading ? (
          <div
            role="status"
            aria-label={t.loadingCatalog}
            className="w-full bg-white"
          >
            {/* Layout-matched Hero + Shortcuts + Product Card Skeleton (prevents mobile jumping) */}
            <div className="bg-[#0a0a0a] min-h-[268px] sm:min-h-[420px] lg:min-h-[490px] flex items-center">
              <div className="w-full px-5 sm:px-10 lg:px-16 py-7 sm:py-16 space-y-4 max-w-2xl">
                <div className="h-3 w-24 bg-white/15 animate-pulse" />
                <div className="h-9 sm:h-12 w-4/5 bg-white/15 animate-pulse" />
                <div className="h-4 w-2/3 bg-white/10 animate-pulse" />
                <div className="flex gap-4 pt-2">
                  <div className="h-10 w-36 bg-white/20 animate-pulse" />
                  <div className="h-10 w-24 bg-white/10 animate-pulse" />
                </div>
              </div>
            </div>
            <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-4 pb-10 space-y-6">
              <div className="grid grid-cols-4 gap-2 sm:gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-10 border border-neutral-200 bg-neutral-100 animate-pulse" />
                ))}
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="border border-neutral-200 bg-white overflow-hidden">
                    <div className="aspect-square bg-neutral-100 animate-pulse" />
                    <div className="p-3.5 space-y-2">
                      <div className="h-4 w-4/5 bg-neutral-200 animate-pulse" />
                      <div className="h-3 w-1/2 bg-neutral-100 animate-pulse" />
                      <div className="h-4 w-1/3 bg-neutral-200 animate-pulse pt-1" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <span className="sr-only">{t.loadingCatalog}</span>
          </div>
        ) : loadError ? (
          <div className="max-w-lg mx-auto px-5 py-20 text-center space-y-5">
            <div className="w-12 h-12 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5 text-neutral-800" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold text-neutral-950">
                {t.cloudErrorTitle}
              </h1>
              <p className="text-sm text-neutral-600 leading-relaxed">{t.cloudErrorDesc}</p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setInitialLoading(true);
                  refreshData();
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{t.retryBtn}</span>
              </button>
              <a
                href={buildTelHref(settings)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 border border-neutral-950 bg-white text-neutral-950 text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-100"
              >
                <Phone className="w-4 h-4" />
                <span>{settings.phoneDisplay}</span>
              </a>
              <a
                href={buildWhatsAppHref(settings, buildGeneralWhatsAppMessage(lang))}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#157347] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#11603b]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        ) : (
          <>
            {route.view === 'home' && (
              <HomeView
                lang={lang}
                products={publicProducts}
                categories={categories}
                reviews={reviews}
                gallery={gallery}
                settings={settings}
                onSelectProduct={(slug) => handleSelectProduct(slug)}
                onSelectCategory={handleNavigateCatalog}
                onOpenDrawer={() => setDrawerOpen(true)}
                onOpenCustomOrderContact={() =>
                  setContactModal({ open: true, context: 'custom_order' })
                }
              />
            )}

            {route.view === 'catalog' && (
              <CatalogView
                key={`${route.categoryId || 'all'}-${catalogNavVersion}`}
                lang={lang}
                products={publicProducts}
                categories={categories}
                selectedCategory={route.categoryId}
                searchFocusToken={catalogSearchFocusToken}
                previousCategory={previousCategory}
                onNavigateHome={handleNavigateHome}
                onSelectCategory={handleNavigateCatalog}
                onSelectProduct={handleSelectProduct}
              />
            )}

            {route.view === 'product' && activeProduct && (
              <ProductDetailView
                product={activeProduct}
                allProducts={publicProducts}
                categories={categories}
                lang={lang}
                settings={settings}
                onNavigateHome={handleNavigateHome}
                onBack={handleProductBack}
                onNavigateCatalog={handleNavigateCatalog}
                onSelectProduct={(slug) => handleSelectProduct(slug)}
                onActiveSelectionChange={setActiveProductSelection}
              />
            )}

            {route.view === 'policies' && (
              <PoliciesView
                lang={lang}
                settings={settings}
                onNavigateHome={handleNavigateHome}
                onNavigateCatalog={() => handleNavigateCatalog()}
              />
            )}

            {route.view === 'not_found' && (
              <NotFoundView
                lang={lang}
                settings={settings}
                onNavigateHome={handleNavigateHome}
                onNavigateCatalog={() => handleNavigateCatalog()}
              />
            )}

            {route.view === 'product' && !activeProduct && (
              <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
                <h1 className="font-display text-2xl font-bold">
                  {lang === 'es' ? 'Artículo no encontrado' : 'Product not found'}
                </h1>
                <p className="text-sm text-neutral-600">
                  {lang === 'es'
                    ? 'Es posible que esta pieza haya sido retirada. Explora nuestro catálogo actual o contáctanos directo.'
                    : 'This item may no longer be listed. Browse our current catalog or contact us directly.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog()}
                    className="px-6 py-3 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 cursor-pointer"
                  >
                    {lang === 'es' ? 'Ver todo el catálogo' : 'Browse full catalog'}
                  </button>
                  <a
                    href={buildTelHref(settings)}
                    className="px-5 py-3 border border-neutral-300 text-neutral-900 text-xs font-extrabold uppercase tracking-wider hover:border-neutral-950"
                  >
                    {settings.phoneDisplay}
                  </a>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <div
        className={
          route.view === 'product' && activeProduct ? 'pb-[108px] lg:pb-0 bg-[#0a0a0a]' : ''
        }
      >
        <Footer
          lang={lang}
          categories={categories}
          settings={settings}
          onNavigateCatalog={handleNavigateCatalog}
          onNavigatePolicies={handleNavigatePolicies}
        />
      </div>

      {/* Hidden on mobile product pages because the fixed bottom Llamar/WhatsApp bar replaces it */}
      <FloatingWhatsApp
        lang={lang}
        settings={settings}
        hideOnMobile={route.view === 'product' && Boolean(activeProduct)}
        productContext={activeProductContext}
      />

      <ContactModal
        open={contactModal.open}
        context={contactModal.context}
        productContext={activeProductContext}
        onClose={() => setContactModal((prev) => ({ ...prev, open: false }))}
        lang={lang}
        settings={settings}
      />
    </div>
  );
};

export default App;
