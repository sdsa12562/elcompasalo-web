import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, MessageCircle, Phone, RefreshCw } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { CatalogView } from './components/CatalogView';
import { ContactModal } from './components/ContactModal';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { NavigationDrawer } from './components/NavigationDrawer';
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

type RouteState =
  | { view: 'home' }
  | { view: 'catalog'; categoryId?: CategoryId }
  | { view: 'product'; slug: string }
  | { view: 'admin' };

function parseLocation(): RouteState {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  const queryProduct = params.get('producto');
  if (queryProduct) {
    return { view: 'product', slug: decodeURIComponent(queryProduct) };
  }

  if (path === '/admin') {
    return { view: 'admin' };
  }

  if (path.startsWith('/producto/')) {
    const slug = decodeURIComponent(path.replace('/producto/', ''));
    return { view: 'product', slug };
  }

  if (path.startsWith('/categoria/')) {
    const cat = decodeURIComponent(path.replace('/categoria/', ''));
    return { view: 'catalog', categoryId: cat };
  }

  if (path === '/catalogo') {
    return { view: 'catalog' };
  }

  return { view: 'home' };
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

  useEffect(() => {
    const catMap = buildCategoryMap(categories);
    if (route.view === 'product') {
      const prod = publicProducts.find((p) => p.slug === route.slug);
      if (prod) {
        document.title = `${lang === 'en' && prod.nameEn ? prod.nameEn : prod.nameEs} | ${settings.businessName}`;
        return;
      }
    } else if (route.view === 'catalog' && route.categoryId) {
      if (route.categoryId === 'frenos') {
        document.title = `${lang === 'en' ? 'Bits' : 'Frenos'} | ${settings.businessName}`;
        return;
      }
      const cat = catMap[route.categoryId];
      if (cat && cat.visible) {
        document.title = `${lang === 'en' ? cat.nameEn : cat.nameEs} | ${settings.businessName}`;
        return;
      }
    } else if (route.view === 'admin') {
      document.title = `Admin | ${settings.businessName}`;
      return;
    }
    document.title = `${settings.businessName} | Provo, Utah`;
  }, [route, publicProducts, categories, lang, settings.businessName]);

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

  // Admin always sees FULL products & categories (including hidden categories so Salo can unhide them)
  if (route.view === 'admin') {
    return (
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
        onScrollToSection={handleScrollToSection}
        onOpenContact={() => setContactModal({ open: true, context: 'general' })}
      />

      <main className="flex-1">
        {initialLoading ? (
          <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
            <div className="w-8 h-8 border-2 border-neutral-300 border-t-neutral-950 rounded-full animate-spin mx-auto" />
            <p className="text-sm font-medium text-neutral-600">{t.loadingCatalog}</p>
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
                onBack={handleProductBack}
                onNavigateCatalog={handleNavigateCatalog}
                onSelectProduct={(slug) => handleSelectProduct(slug)}
                onActiveSelectionChange={setActiveProductSelection}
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
