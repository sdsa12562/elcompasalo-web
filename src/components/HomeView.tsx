import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Star, X } from 'lucide-react';
import { getT } from '../i18n/translations';
import { Category, CategoryId, GalleryPhoto, Language, Product, Review, SiteSettings } from '../types';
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
  onOpenCustomOrderContact: () => void;
}

const DEFAULT_HERO_SLIDES = [
  '/images/hero-ranch.jpg',
  '/images/caballo-2.jpg',
  '/images/caballo-1.jpg',
];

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

  const visibleCategories = categories
    .filter((c) => c.visible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const spotlightCategories = visibleCategories.slice(0, 8);
  const remainingCategories = visibleCategories.slice(8);

  const featuredProducts = products.filter((p) => p.featured).slice(0, 8);
  const displayProducts = featuredProducts.length > 0 ? featuredProducts : products.slice(0, 8);

  const hasDogCategory = visibleCategories.some((c) => c.id === 'accesorios-perros');

  return (
    <div className="bg-white text-neutral-950">
      {/* ==================== 1. FULL-BLEED CINEMATIC HERO (CLEAR 3-SECOND VALUE PROP) ==================== */}
      <section className="relative bg-[#0a0a0a] text-white overflow-hidden min-h-[58vh] sm:min-h-[72vh] flex items-center">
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
                  className={`w-full h-full object-cover object-center grayscale-[65%] contrast-[1.08] brightness-[0.72] ${
                    isActive ? 'animate-hero-zoom' : ''
                  }`}
                />
              </div>
            );
          })}
          <div className="absolute inset-0 z-[2] bg-gradient-to-r from-black/90 via-black/62 to-black/25" />
          <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#0a0a0a] via-transparent to-black/25" />
        </div>

        <div className="relative z-10 w-full px-5 sm:px-10 lg:px-16 py-16 sm:py-24 lg:py-28 animate-fade-up">
          <div className="max-w-3xl">
            <h1 className="font-display text-2xl sm:text-4xl lg:text-[54px] font-bold tracking-tight leading-[1.08] text-white">
              {t.heroTitle}
            </h1>

            <p className="mt-4 text-sm sm:text-base lg:text-lg text-neutral-200 leading-relaxed max-w-xl">
              {t.heroSubtitle}
            </p>

            {/* Two clear hero paths: Full Catalog (primary) + Dog Accessories (subtle secondary) */}
            <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectCategory()}
                className="inline-flex items-center justify-center gap-2.5 bg-white text-neutral-950 hover:bg-neutral-200 active:scale-[0.98] px-7 py-3.5 text-xs sm:text-sm font-extrabold uppercase tracking-[0.15em] transition-all cursor-pointer"
              >
                <span>{t.heroCtaCatalog}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {hasDogCategory && (
                <button
                  type="button"
                  onClick={() => onSelectCategory('accesorios-perros')}
                  className="inline-flex items-center justify-center gap-2 border border-white/40 bg-black/30 backdrop-blur-xs text-white hover:bg-white hover:text-neutral-950 active:scale-[0.98] px-6 py-3.5 text-xs sm:text-sm font-bold uppercase tracking-[0.14em] transition-all cursor-pointer"
                >
                  <span>{t.heroCtaDogs}</span>
                </button>
              )}
            </div>
          </div>

          {heroSlides.length > 1 && (
            <div
              className="mt-10 sm:mt-14 flex items-center gap-2.5"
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
                    className="group py-2 cursor-pointer focus:outline-none"
                  >
                    <span className="block relative w-10 sm:w-14 h-[3px] bg-white/25 overflow-hidden rounded-full group-hover:bg-white/45 transition-colors">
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
              <span className="ml-2 text-[11px] font-mono text-neutral-400">
                0{activeSlide + 1} / 0{heroSlides.length}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* ==================== 2. CATEGORIES SHOWCASE ==================== */}
      <section className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-9">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
              {settings.businessName}
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
              {t.categoriesTitle}
            </h2>
            <p className="mt-1 text-sm text-neutral-600">{t.categoriesSubtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => onSelectCategory()}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.15em] text-neutral-950 border-b-2 border-neutral-950 pb-1 self-start sm:self-auto hover:text-neutral-600 hover:border-neutral-600 transition-colors cursor-pointer"
          >
            <span>
              {t.viewAll} ({visibleCategories.length})
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5">
          {spotlightCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="group text-left bg-white border border-neutral-200 hover:border-neutral-950 hover:-translate-y-0.5 hover:shadow-md transition-all duration-250 overflow-hidden flex flex-col cursor-pointer"
            >
              <div className="aspect-[4/3] bg-white overflow-hidden border-b border-neutral-100 relative">
                <img
                  src={cat.coverImage}
                  alt={lang === 'en' ? cat.nameEn : cat.nameEs}
                  loading="lazy"
                  className="w-full h-full object-contain p-3 transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-3 sm:p-4 bg-neutral-950 text-white flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold tracking-wide truncate">
                  {lang === 'en' ? cat.nameEn : cat.nameEs}
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 text-neutral-400 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
              </div>
            </button>
          ))}
        </div>

        {remainingCategories.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {remainingCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider border border-neutral-300 bg-neutral-50 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-colors cursor-pointer"
              >
                {lang === 'en' ? cat.nameEn : cat.nameEs}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ==================== 3. FEATURED PRODUCTS ==================== */}
      {displayProducts.length > 0 && (
        <section className="bg-neutral-50 border-y border-neutral-200">
          <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-9">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
                  {t.featuredTitle}
                </h2>
                <p className="mt-1 text-sm text-neutral-600">{t.featuredSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory()}
                className="inline-flex items-center gap-2 bg-neutral-950 text-white hover:bg-neutral-800 px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] transition-colors self-start sm:self-auto cursor-pointer"
              >
                <span>{t.allCatalog}</span>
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

            <p className="mt-5 text-right text-[11px] text-neutral-500">{t.priceDisclaimer}</p>
          </div>
        </section>
      )}

      {/* ==================== 4. DOG ACCESSORIES SPOTLIGHT ==================== */}
      {hasDogCategory && (
        <section className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 border border-neutral-950 overflow-hidden bg-white">
            <div className="lg:col-span-5 bg-white flex items-center justify-center p-5 sm:p-8 border-b lg:border-b-0 lg:border-r border-neutral-200">
              <img
                src="/images/collar-perro.jpg"
                alt={t.dogPromoTitle}
                loading="lazy"
                className="max-h-56 sm:max-h-68 w-auto object-contain"
              />
            </div>
            <div className="lg:col-span-7 bg-[#0a0a0a] text-white p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
              <span className="inline-block self-start px-3 py-1 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.18em] bg-white text-neutral-950">
                {t.dogPromoBadge}
              </span>
              <h2 className="mt-3.5 font-display text-xl sm:text-3xl font-bold tracking-tight">
                {t.dogPromoTitle}
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-neutral-300 leading-relaxed max-w-xl">
                {t.dogPromoDesc}
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => onSelectCategory('accesorios-perros')}
                  className="inline-flex items-center gap-2 bg-white text-neutral-950 hover:bg-neutral-200 px-6 py-3 text-xs font-extrabold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                >
                  <span>{t.dogPromoCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== 5. CUSTOM ORDERS ("SOBRE PEDIDO") ==================== */}
      <section id="sobre-pedido" className="bg-[#0a0a0a] text-white scroll-mt-20">
        <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-18">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-neutral-400">
                {t.customOrdersEyebrow}
              </p>
              <h2 className="mt-2.5 font-display text-2xl sm:text-4xl font-bold tracking-tight">
                {t.customOrdersTitle}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-neutral-300 leading-relaxed max-w-2xl">
                {t.customOrdersDesc}
              </p>
            </div>

            <div className="lg:col-span-5 lg:border-l lg:border-white/15 lg:pl-10 space-y-4">
              <ul className="space-y-2 text-sm text-neutral-300">
                {(lang === 'es'
                  ? [
                      'Medida exacta de fuste y asiento (solo adulto)',
                      'Colores de piel, cincelado e iniciales grabadas',
                      'Herrajes, pechopretales y cabezadas a juego',
                    ]
                  : [
                      'Exact tree and adult seat sizing',
                      'Custom leather colors, tooling & engraved initials',
                      'Matching hardware, breast collars & headstalls',
                    ]
                ).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-white shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={onOpenCustomOrderContact}
                className="inline-flex items-center justify-center gap-2.5 bg-white text-neutral-950 hover:bg-neutral-200 active:scale-[0.98] px-7 py-3.5 text-xs font-extrabold uppercase tracking-[0.14em] transition-all cursor-pointer"
              >
                <span>{t.customOrdersCta}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 6. CUSTOMER REVIEWS ==================== */}
      {reviews.length > 0 && (
        <section
          id="resenas"
          className="bg-neutral-50 border-b border-neutral-200 scroll-mt-20"
        >
          <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-16">
            <div className="mb-6 sm:mb-9 max-w-xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
                {t.reviewsEyebrow}
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {t.reviewsTitle}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white border border-neutral-200 p-5 sm:p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 text-neutral-950">
                        {Array.from({ length: Math.max(1, Math.min(5, rev.rating)) }).map(
                          (_, idx) => (
                            <Star key={idx} className="w-4 h-4 fill-neutral-950" />
                          )
                        )}
                      </div>
                      <span className="text-[11px] text-neutral-400">{rev.date}</span>
                    </div>

                    <p className="mt-2.5 text-xs font-bold uppercase tracking-wider text-neutral-500">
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

      {/* ==================== 7. HORSE GALLERY & ABOUT (UNIFIED TIGHT CLOSING SECTION) ==================== */}
      <section
        id="galeria"
        className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-16 scroll-mt-20"
      >
        <div
          id="contacto"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end mb-7 sm:mb-10"
        >
          <div className="lg:col-span-7">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
              {t.galleryEyebrow}
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
              {t.galleryTitle}
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-neutral-600 leading-relaxed max-w-2xl">
              {t.gallerySubtitle}
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-neutral-200 pt-5 lg:pt-0 lg:pl-8">
            <div>
              <p className="font-display text-xl sm:text-2xl font-bold text-neutral-950">
                {settings.yearsInBusiness}+
              </p>
              <p className="text-[10px] sm:text-[11px] text-neutral-500 uppercase tracking-wider mt-0.5">
                {lang === 'es' ? 'Años' : 'Years'}
              </p>
            </div>
            <div>
              <p className="font-display text-xl sm:text-2xl font-bold text-neutral-950">50</p>
              <p className="text-[10px] sm:text-[11px] text-neutral-500 uppercase tracking-wider mt-0.5">
                {lang === 'es' ? 'Estados EE. UU.' : 'US States'}
              </p>
            </div>
            <div>
              <p className="font-display text-xl sm:text-2xl font-bold text-neutral-950">100%</p>
              <p className="text-[10px] sm:text-[11px] text-neutral-500 uppercase tracking-wider mt-0.5">
                {lang === 'es' ? 'Cita / Envíos' : 'Appt / Ship'}
              </p>
            </div>
          </div>
        </div>

        {gallery.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {gallery.map((photo) => {
              const caption = lang === 'en' && photo.captionEn ? photo.captionEn : photo.captionEs;
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxImage(photo)}
                  className="group relative aspect-[4/3] bg-neutral-950 overflow-hidden text-left cursor-pointer"
                >
                  <img
                    src={photo.imageUrl}
                    alt={caption}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-90" />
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
