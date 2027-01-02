import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Phone, Star, X } from 'lucide-react';
import { getT } from '../i18n/translations';
import { Category, CategoryId, GalleryPhoto, Language, Product, Review, SiteSettings } from '../types';
import { buildTelHref } from '../utils/contact';
import { isProductUnavailable } from '../utils/variants';
import { ProductCard } from './ProductCard';

interface HomeViewProps {
  lang: Language;
  products: Product[];
  categories: Category[];
  reviews: Review[];
  gallery: GalleryPhoto[];
  settings: SiteSettings;
  onSelectProduct: (slug: string) => void;
  onSelectCategory: (categoryId?: CategoryId) => void;
  onOpenDrawer: () => void;
  onOpenCustomOrderContact: () => void;
}

const DEFAULT_HERO_SLIDES = ['/images/hero-ranch.jpg', '/images/caballo-2.jpg'];
const HERO_SLIDE_DURATION_MS = 12000;

export const HomeView: React.FC<HomeViewProps> = ({
  lang,
  products,
  categories,
  reviews,
  gallery,
  settings,
  onSelectProduct,
  onSelectCategory,
  onOpenDrawer,
  onOpenCustomOrderContact,
}) => {
  const t = getT(lang);
  const [lightboxImage, setLightboxImage] = useState<GalleryPhoto | null>(null);

  const heroSlides =
    settings.heroImages && settings.heroImages.length > 0
      ? settings.heroImages
      : DEFAULT_HERO_SLIDES;

  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    if (activeSlide >= heroSlides.length) {
      setActiveSlide(0);
    }
  }, [heroSlides.length, activeSlide]);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroSlides.length);
    }, HERO_SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, activeSlide]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const visibleIdSet = useMemo(
    () => new Set(visibleCategories.map((c) => c.id)),
    [visibleCategories]
  );

  // Exclude sold AND exhausted-variation items from Destacados and its fallback list!
  const availableProducts = useMemo(
    () => products.filter((p) => !isProductUnavailable(p)),
    [products]
  );
  const featuredProducts = availableProducts.filter((p) => p.featured).slice(0, 8);
  const displayProducts =
    featuredProducts.length > 0 ? featuredProducts : availableProducts.slice(0, 8);
  const hasDogCategory = visibleIdSet.has('accesorios-perros');

  // Build up to 3 dynamic visible category shortcuts (never shows hidden categories!)
  const shortcutButtons = useMemo(() => {
    const list: { id: CategoryId; labelEs: string; labelEn: string }[] = [];
    if (visibleIdSet.has('monturas')) {
      list.push({ id: 'monturas', labelEs: 'Monturas', labelEn: 'Saddles' });
    }
    if (visibleIdSet.has('frenos-charros') || visibleIdSet.has('frenos-deportivos')) {
      list.push({ id: 'frenos', labelEs: 'Frenos', labelEn: 'Bits' });
    }
    if (visibleIdSet.has('espuelas')) {
      list.push({ id: 'espuelas', labelEs: 'Espuelas', labelEn: 'Spurs' });
    }
    for (const cat of visibleCategories) {
      if (list.length >= 3) break;
      if (
        cat.id === 'monturas' ||
        cat.id === 'frenos-charros' ||
        cat.id === 'frenos-deportivos' ||
        cat.id === 'espuelas'
      ) {
        continue;
      }
      list.push({
        id: cat.id,
        labelEs: cat.id === 'accesorios-perros' ? 'Perros' : cat.nameEs,
        labelEn: cat.id === 'accesorios-perros' ? 'Dogs' : cat.nameEn,
      });
    }
    return list.slice(0, 3);
  }, [visibleCategories, visibleIdSet]);

  return (
    <div className="bg-white text-neutral-950">
      {/* ==================== 1. COMPACT MERCHANDISE-FIRST HERO (MATCHES PROPOSED HOME) ==================== */}
      <section className="relative bg-[#0a0a0a] text-white overflow-hidden min-h-[268px] sm:min-h-[420px] lg:min-h-[490px] flex items-center">
        <div className="absolute inset-0">
          {heroSlides.map((src, idx) => {
            const isActive = idx === activeSlide;
            return (
              <div
                key={`${src}-${idx}`}
                className={`absolute inset-0 transition-opacity duration-[1800ms] ease-in-out ${
                  isActive ? 'opacity-100 z-[1]' : 'opacity-0 z-0'
                }`}
              >
                <img
                  src={src}
                  alt={`${settings.businessName} ${idx + 1}`}
                  width={1344}
                  height={756}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  fetchPriority={idx === 0 ? 'high' : 'auto'}
                  decoding="async"
                  className={`w-full h-full object-cover object-center grayscale-[65%] contrast-[1.08] brightness-[0.68] ${
                    isActive ? 'animate-hero-zoom' : ''
                  }`}
                />
              </div>
            );
          })}
          <div className="absolute inset-0 z-[2] bg-gradient-to-r from-black/88 via-black/62 to-black/25" />
          <div className="absolute inset-0 z-[2] bg-gradient-to-t from-black/65 via-transparent to-black/25" />
        </div>

        <div className="relative z-10 w-full px-5 sm:px-10 lg:px-16 py-7 sm:py-16 lg:py-20 animate-fade-up">
          <div className="max-w-2xl">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] text-neutral-300">
              {t.heroLocationEyebrow}
            </p>

            <h1 className="mt-2 font-display text-[26px] sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.06] text-white">
              {t.heroTitle}
            </h1>

            <p className="mt-2.5 sm:mt-4 text-[13px] sm:text-base text-neutral-200 leading-snug sm:leading-relaxed">
              <span className="block">{t.heroSubtitleLine1}</span>
              <span className="block">{t.heroSubtitleLine2}</span>
            </p>

            {/* Side-by-side actions: White "Ver catálogo →" + clean underlined "Para perros" */}
            <div className="mt-5 sm:mt-7 flex items-center gap-5">
              <button
                type="button"
                onClick={() => onSelectCategory()}
                className="inline-flex items-center justify-center gap-2 bg-white text-neutral-950 hover:bg-neutral-200 active:scale-[0.98] px-5 sm:px-7 py-2.5 sm:py-3.5 text-xs sm:text-sm font-bold tracking-wide transition-all cursor-pointer"
              >
                <span>{t.heroCtaCatalog}</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              {hasDogCategory && (
                <button
                  type="button"
                  onClick={() => onSelectCategory('accesorios-perros')}
                  className="text-xs sm:text-sm font-semibold text-white underline underline-offset-4 hover:text-neutral-300 transition-colors cursor-pointer"
                >
                  {t.heroCtaDogs}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Ultra-slim slide progress bars tucked cleanly at the bottom edge */}
        {heroSlides.length > 1 && (
          <div
            className="absolute bottom-2.5 left-5 sm:left-10 lg:left-16 z-10 flex items-center gap-2"
            role="tablist"
            aria-label={lang === 'es' ? 'Fotos de portada' : 'Hero slides'}
          >
            {heroSlides.map((_, idx) => {
              const isActive = idx === activeSlide;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`${lang === 'es' ? 'Imagen' : 'Slide'} ${idx + 1}`}
                  onClick={() => setActiveSlide(idx)}
                  className="py-1.5 cursor-pointer focus:outline-none"
                >
                  <span className="block relative w-8 sm:w-12 h-[2.5px] bg-white/30 overflow-hidden rounded-full">
                    {isActive && (
                      <span
                        key={`progress-${activeSlide}`}
                        className="absolute inset-0 bg-white animate-hero-progress"
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================== 2. 4 COMPACT CATEGORY SHORTCUTS (DYNAMIC + RESPECTS HIDDEN CATEGORIES) ==================== */}
      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-4 pb-3 sm:pt-7 sm:pb-5">
        <div
          className="grid gap-2 sm:gap-3"
          style={{
            gridTemplateColumns: `repeat(${shortcutButtons.length + 1}, minmax(0, 1fr))`,
          }}
        >
          {shortcutButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => onSelectCategory(btn.id)}
              className="py-2.5 sm:py-3 px-1.5 sm:px-3 border border-neutral-200 hover:border-neutral-950 bg-white text-neutral-950 text-[11.5px] sm:text-xs font-semibold text-center transition-colors cursor-pointer truncate"
            >
              {lang === 'es' ? btn.labelEs : btn.labelEn}
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenDrawer}
            className="py-2.5 sm:py-3 px-1.5 sm:px-3 border border-neutral-200 hover:border-neutral-950 bg-white text-neutral-950 text-[11.5px] sm:text-xs font-semibold text-center transition-colors cursor-pointer truncate"
          >
            <span className="sm:hidden">{t.menu}</span>
            <span className="hidden sm:inline">
              {lang === 'es' ? 'Categorías' : 'Categories'}
            </span>
          </button>
        </div>
      </section>

      {/* ==================== 3. DESTACADOS (EXCLUDES SOLD ITEMS & HIDDEN CATEGORIES) ==================== */}
      {displayProducts.length > 0 ? (
        <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-3 pb-8 sm:pt-5 sm:pb-14">
          <div className="flex items-baseline justify-between gap-4 mb-4 sm:mb-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
              {t.featuredTitle}
            </h2>
            <button
              type="button"
              onClick={() => onSelectCategory()}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-900 hover:text-neutral-500 transition-colors cursor-pointer shrink-0"
            >
              <span>{t.viewAll}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {displayProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categories={categories}
                lang={lang}
                onSelect={onSelectProduct}
              />
            ))}
          </div>
        </section>
      ) : (
        <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-3 pb-8 sm:pt-5 sm:pb-14">
          <div className="border border-neutral-200 bg-neutral-50 p-6 sm:p-10 text-center space-y-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-neutral-950">
              {t.emptyCatalogTitle}
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-lg mx-auto">
              {t.emptyCatalogDesc}
            </p>
            <a
              href={buildTelHref(settings)}
              className="inline-flex items-center gap-2 mt-1 px-5 py-2.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{settings.phoneDisplay}</span>
            </a>
          </div>
        </section>
      )}

      {/* ==================== 4. TRABAJOS SOBRE PEDIDO (CLEAN, COMPACT, DIRECT) ==================== */}
      <section
        id="sobre-pedido"
        className="border-y border-neutral-200 bg-neutral-50 scroll-mt-20"
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-7 sm:py-12">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-500">
                {t.customOrdersEyebrow}
              </p>
              <h2 className="mt-1 font-display text-xl sm:text-3xl font-bold tracking-tight text-neutral-950">
                {t.customOrdersTitle}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                <span className="sm:hidden">{t.customOrdersShortSubtitle}</span>
                <span className="hidden sm:inline">{t.customOrdersDesc}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenCustomOrderContact}
              className="inline-flex items-center justify-center gap-2 bg-neutral-950 text-white hover:bg-neutral-800 px-6 py-3 text-xs font-extrabold uppercase tracking-[0.13em] transition-colors self-start sm:self-auto cursor-pointer shrink-0"
            >
              <span>{t.customOrdersCta}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ==================== 5. DOG ACCESSORIES HIGHLIGHT ==================== */}
      {hasDogCategory && (
        <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 border border-neutral-200 overflow-hidden bg-white">
            <div className="lg:col-span-5 bg-white flex items-center justify-center p-5 sm:p-8 border-b lg:border-b-0 lg:border-r border-neutral-200">
              <img
                src="/images/collar-perro.jpg"
                alt={t.dogPromoTitle}
                loading="lazy"
                className="max-h-48 sm:max-h-64 w-auto object-contain"
              />
            </div>
            <div className="lg:col-span-7 bg-[#0a0a0a] text-white p-6 sm:p-10 flex flex-col justify-center">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                {t.dogPromoBadge}
              </p>
              <h2 className="mt-2 font-display text-xl sm:text-3xl font-bold tracking-tight">
                {t.dogPromoTitle}
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-neutral-300 leading-relaxed max-w-xl">
                {t.dogPromoDesc}
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => onSelectCategory('accesorios-perros')}
                  className="inline-flex items-center gap-2 bg-white text-neutral-950 hover:bg-neutral-200 px-5 py-3 text-xs font-extrabold uppercase tracking-[0.13em] transition-colors cursor-pointer"
                >
                  <span>{t.dogPromoCta}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== 6. OPINIONES DE NUESTROS CLIENTES ==================== */}
      {reviews.length > 0 && (
        <section
          id="resenas"
          className="bg-neutral-50 border-y border-neutral-200 scroll-mt-20"
        >
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-14">
            <h2 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-neutral-950 mb-5 sm:mb-8">
              {t.reviewsTitle}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white border border-neutral-200 p-5 flex flex-col justify-between gap-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 text-neutral-950">
                        {Array.from({ length: Math.max(1, Math.min(5, rev.rating)) }).map(
                          (_, idx) => (
                            <Star key={idx} className="w-3.5 h-3.5 fill-neutral-950" />
                          )
                        )}
                      </div>
                      <span className="text-[11px] text-neutral-400">{rev.date}</span>
                    </div>

                    <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                      {lang === 'en' && rev.productBoughtEn
                        ? rev.productBoughtEn
                        : rev.productBoughtEs}
                    </p>

                    <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                      “{lang === 'en' && rev.commentEn ? rev.commentEn : rev.commentEs}”
                    </p>
                  </div>

                  <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-950">{rev.customerName}</span>
                    <span className="text-neutral-500">{rev.location}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ==================== 7. GALLERY & ABOUT (TIGHT UNIFIED BAND) ==================== */}
      <section
        id="galeria"
        className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-14 scroll-mt-20"
      >
        <div
          id="contacto"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 items-end mb-6 sm:mb-8"
        >
          <div className="lg:col-span-7">
            <h2 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-neutral-950">
              {t.galleryTitle}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-2xl">
              {t.gallerySubtitle}
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-neutral-200 pt-4 lg:pt-0 lg:pl-8">
            <div>
              <p className="font-display text-lg sm:text-2xl font-bold text-neutral-950">
                {settings.yearsInBusiness}+
              </p>
              <p className="text-[10px] text-neutral-500 uppercase tracking-wider mt-0.5">
                {lang === 'es' ? 'Años' : 'Years'}
              </p>
            </div>
            <div>
              <p className="font-display text-lg sm:text-2xl font-bold text-neutral-950">50</p>
              <p className="text-[10px] text-neutral-500 uppercase tracking-wider mt-0.5">
                {lang === 'es' ? 'Estados' : 'States'}
              </p>
            </div>
            <div>
              <p className="font-display text-lg sm:text-2xl font-bold text-neutral-950">100%</p>
              <p className="text-[10px] text-neutral-500 uppercase tracking-wider mt-0.5">
                {lang === 'es' ? 'Sobre pedido' : 'Custom'}
              </p>
            </div>
          </div>
        </div>

        {gallery.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-5">
            {gallery.map((photo) => {
              const caption = lang === 'en' && photo.captionEn ? photo.captionEn : photo.captionEs;
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxImage(photo)}
                  className="group relative aspect-[16/10] bg-neutral-950 overflow-hidden text-left cursor-pointer"
                >
                  <img
                    src={photo.imageUrl}
                    alt={caption}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                  <p className="absolute bottom-3 left-3 right-3 text-xs sm:text-sm font-medium text-white">
                    {caption}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Lightbox Modal for Horse Gallery */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label={t.close}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-4xl w-full animate-modal-in" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxImage.imageUrl}
              alt={lightboxImage.captionEs}
              className="w-full max-h-[80vh] object-contain mx-auto"
            />
            <p className="mt-3 text-center text-sm text-neutral-200">
              {lang === 'en' && lightboxImage.captionEn
                ? lightboxImage.captionEn
                : lightboxImage.captionEs}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
