import React, { useCallback, useEffect, useState } from 'react';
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
    return { view: 'catalog', categoryId: cat };
  }

  if (path === '/catalogo') {
    return { view: 'catalog', search: params.get('q') || '' };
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
  const [contactModal, setContactModal] = useState<{
    open: boolean;
    context: 'general' | 'custom_order';
  }>({
    open: false,
    context: 'general',
  });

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

  useEffect(() => {
    const onPopState = () => setRoute(parseLocation());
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
      document.title = `Panel Admin | ${settings.businessName}`;
      return;
    }
    document.title = `${settings.businessName} | Provo, Utah`;
  }, [route, products, categories, lang, settings.businessName]);

  const navigate = (nextRoute: RouteState, urlPath: string) => {
    window.history.pushState({}, '', urlPath);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateHome = () => navigate({ view: 'home' }, '/');

  const handleNavigateCatalog = (categoryId?: CategoryId, search?: string) => {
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

  const handleSelectProduct = (slug: string) => {
    navigate({ view: 'product', slug }, `/producto/${slug}`);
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

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-950">
      <Header
        lang={lang}
        setLang={setLang}
        settings={settings}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenSearch={() => handleNavigateCatalog()}
        onOpenContact={() => setContactModal({ open: true, context: 'general' })}
        onNavigateHome={handleNavigateHome}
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
            onSelectProduct={handleSelectProduct}
            onSelectCategory={handleNavigateCatalog}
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
            onBackToCatalog={handleNavigateCatalog}
            onSelectProduct={handleSelectProduct}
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
              {lang === 'es' ? 'Ver Todo el Catálogo' : 'Browse Full Catalog'}
            </button>
          </div>
        )}
      </main>

      <Footer
        lang={lang}
        categories={categories}
        settings={settings}
        onNavigateCatalog={handleNavigateCatalog}
      />

      <FloatingWhatsApp lang={lang} settings={settings} />

      <ContactModal
        open={contactModal.open}
        context={contactModal.context}
        onClose={() => setContactModal((prev) => ({ ...prev, open: false }))}
        lang={lang}
        settings={settings}
      />
    </div>
  );
};

export default App;
