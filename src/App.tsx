import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { fetchAllData } from './services/dataService';
import { Category, CategoryId, GalleryPhoto, Language, Product, Review, SiteSettings } from './types';
import { SelectedVariantSummary } from './utils/contact';

type RouteState =
  | { view: 'home' }
  | { view: 'catalog'; categoryId?: CategoryId; search?: string }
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
    return { view: 'catalog', categoryId: cat, search: params.get('q') || undefined };
  }

  if (path === '/catalogo') {
    return { view: 'catalog', search: params.get('q') || undefined };
  }

  return { view: 'home' };
}

export const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('ecs_lang');
    return saved === 'en' ? 'en' : 'es';
  });
  const [route, setRoute] = useState<RouteState>(() => parseLocation());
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

  // Active product selection (lifted so Header ContactModal & FloatingWhatsApp always share exact SKU + variation)
  const [activeProductSelection, setActiveProductSelection] = useState<SelectedVariantSummary>({});

  // Scroll & catalog-return state (restores exact filter URL + scrollY on browser Back or top-left Back!)
  const scrollByUrlRef = useRef<Map<string, number>>(new Map());
  const lastCatalogUrlRef = useRef<string | null>(null);

  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [reviews, setReviews] = useState<Review[]>(SEED_REVIEWS);
  const [gallery, setGallery] = useState<GalleryPhoto[]>(SEED_GALLERY);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);

  const refreshData = useCallback(async () => {
    try {
      const data = await fetchAllData();
      setProducts(data.products);
      setCategories(data.categories);
      setReviews(data.reviews);
      setGallery(data.gallery);
      setSettings(data.settings);
    } catch (err) {
      console.error('Error loading catalog data:', err);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    localStorage.setItem('ecs_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  // Browser Back / Forward restores URL query params AND saved scroll position
  useEffect(() => {
    const onPopState = () => {
      const urlKey = window.location.pathname + window.location.search;
      setHeaderSearchOpen(false);
      setRoute(parseLocation());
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

  useEffect(() => {
    const catMap = buildCategoryMap(categories);
    if (route.view === 'product') {
      const prod = products.find((p) => p.slug === route.slug);
      if (prod) {
        document.title = `${lang === 'en' && prod.nameEn ? prod.nameEn : prod.nameEs} | ${settings.businessName}`;
        return;
      }
    } else if (route.view === 'catalog' && route.categoryId) {
      const cat = catMap[route.categoryId];
      if (cat) {
        document.title = `${lang === 'en' ? cat.nameEn : cat.nameEs} | ${settings.businessName}`;
        return;
      }
    } else if (route.view === 'admin') {
      document.title = `Admin | ${settings.businessName}`;
      return;
    }
    document.title = `${settings.businessName} | Provo, Utah`;
  }, [route, products, categories, lang, settings.businessName]);

  const saveCurrentScroll = () => {
    const key = window.location.pathname + window.location.search;
    scrollByUrlRef.current.set(key, window.scrollY);
  };

  const navigate = (nextRoute: RouteState, urlPath: string, scrollTop = true) => {
    saveCurrentScroll();
    window.history.pushState({}, '', urlPath);
    setHeaderSearchOpen(false);
    setRoute(nextRoute);
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavigateHome = () => navigate({ view: 'home' }, '/');

  const handleNavigateCatalog = (categoryId?: CategoryId, search?: string) => {
    if (route.view === 'catalog' && route.categoryId && !categoryId && search) {
      setPreviousCategory(route.categoryId);
    } else if (categoryId) {
      setPreviousCategory(categoryId);
    }

    if (categoryId && search) {
      navigate(
        { view: 'catalog', categoryId, search },
        `/categoria/${categoryId}?q=${encodeURIComponent(search)}`
      );
    } else if (categoryId) {
      navigate({ view: 'catalog', categoryId }, `/categoria/${categoryId}`);
    } else if (search) {
      navigate({ view: 'catalog', search }, `/catalogo?q=${encodeURIComponent(search)}`);
    } else {
      navigate({ view: 'catalog' }, '/catalogo');
    }
  };

  const handleSelectProduct = (slug: string, selection?: SelectedVariantSummary) => {
    // Remember filtered catalog URL & exact scroll position before opening product detail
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
    handleNavigateCatalog(undefined, query);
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

  if (route.view === 'admin') {
    return (
      <AdminPanel
        products={products}
        categories={categories}
        reviews={reviews}
        gallery={gallery}
        settings={settings}
        onRefreshData={refreshData}
        onExitAdmin={handleNavigateHome}
      />
    );
  }

  const activeProduct =
    route.view === 'product' ? products.find((p) => p.slug === route.slug) : undefined;

  const activeProductContext = activeProduct
    ? { product: activeProduct, selection: activeProductSelection }
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-950">
      <Header
        lang={lang}
        setLang={setLang}
        settings={settings}
        products={products}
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
        {route.view === 'home' && (
          <HomeView
            lang={lang}
            products={products}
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
            lang={lang}
            products={products}
            categories={categories}
            selectedCategory={route.categoryId}
            initialSearch={route.search}
            searchFocusToken={catalogSearchFocusToken}
            previousCategory={previousCategory}
            onSelectCategory={handleNavigateCatalog}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {route.view === 'product' && activeProduct && (
          <ProductDetailView
            product={activeProduct}
            allProducts={products}
            categories={categories}
            lang={lang}
            settings={settings}
            onBack={handleProductBack}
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
            <button
              type="button"
              onClick={() => handleNavigateCatalog()}
              className="px-6 py-3 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 cursor-pointer"
            >
              {lang === 'es' ? 'Ver todo el catálogo' : 'Browse full catalog'}
            </button>
          </div>
        )}
      </main>

      <div className={route.view === 'product' ? 'pb-[108px] lg:pb-0 bg-[#0a0a0a]' : ''}>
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
        hideOnMobile={route.view === 'product'}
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
