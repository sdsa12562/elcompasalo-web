import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_CATEGORIES } from '../data/categories';
import { DEFAULT_SETTINGS, SEED_GALLERY, SEED_PRODUCTS, SEED_REVIEWS } from '../data/seedData';
import { Category, GalleryPhoto, Product, Review, SiteSettings } from '../types';
import { compressImageFile } from '../utils/imageCompress';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isCloudConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let supabaseClient: SupabaseClient | null = null;
if (isCloudConfigured && SUPABASE_URL && SUPABASE_ANON_KEY) {
  supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Local browser storage keys (used for instant offline/preview mode before Supabase is linked)
const LS_KEYS = {
  products: 'ecs_products_v3',
  categories: 'ecs_categories_v1',
  reviews: 'ecs_reviews_v1',
  gallery: 'ecs_gallery_v2',
  settings: 'ecs_settings_v2',
  localPin: 'ecs_admin_pin_v1',
};

const DEFAULT_LOCAL_PIN = '2026';

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('LocalStorage quota warning:', err);
    throw new Error(
      'El almacenamiento local del navegador está lleno. Conecta Supabase gratis para subir miles de fotos.'
    );
  }
}

// ---------- Mappers for Supabase snake_case <-> camelCase ----------
interface DbProductRow {
  id: string;
  slug: string;
  sku: string;
  category_id: Product['categoryId'];
  sub_category: string | null;
  subtitle_es?: string | null;
  subtitle_en?: string | null;
  name_es: string;
  name_en: string | null;
  description_es: string;
  description_en: string | null;
  price_mode: Product['priceMode'];
  price_usd: number | null;
  status: Product['status'];
  featured: boolean;
  adult_only: boolean;
  customizable: boolean | null;
  images: string[];
  specs: Product['specs'];
  variations: Product['variations'] | null;
  created_at: string;
  updated_at: string;
}

interface DbCategoryRow {
  id: string;
  name_es: string;
  name_en: string;
  description_es: string;
  description_en: string;
  group_type: 'caballo' | 'perros';
  adult_only: boolean;
  search_aliases: string[];
  cover_image: string;
  sort_order: number;
  visible: boolean;
}

function fromDbProduct(row: DbProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    categoryId: row.category_id,
    subCategory: row.sub_category ?? undefined,
    subtitleEs: row.subtitle_es ?? undefined,
    subtitleEn: row.subtitle_en ?? undefined,
    nameEs: row.name_es,
    nameEn: row.name_en ?? undefined,
    descriptionEs: row.description_es,
    descriptionEn: row.description_en ?? undefined,
    priceMode: row.price_mode,
    priceUsd: row.price_usd,
    status: row.status,
    featured: row.featured,
    adultOnly: row.adult_only,
    customizable: row.customizable ?? false,
    images: row.images || [],
    specs: row.specs || [],
    variations: row.variations ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDbProduct(p: Product): DbProductRow {
  return {
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    category_id: p.categoryId,
    sub_category: p.subCategory ?? p.variations?.itemType ?? null,
    subtitle_es: p.subtitleEs ?? null,
    subtitle_en: p.subtitleEn ?? null,
    name_es: p.nameEs,
    name_en: p.nameEn ?? null,
    description_es: p.descriptionEs,
    description_en: p.descriptionEn ?? null,
    price_mode: p.priceMode,
    price_usd: p.priceUsd,
    status: p.status,
    featured: p.featured,
    adult_only: p.adultOnly,
    customizable: p.customizable ?? false,
    images: p.images,
    specs: p.specs,
    variations: p.variations ?? {},
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

function fromDbCategory(row: DbCategoryRow): Category {
  return {
    id: row.id,
    nameEs: row.name_es,
    nameEn: row.name_en,
    descriptionEs: row.description_es,
    descriptionEn: row.description_en,
    group: row.group_type,
    adultOnly: row.adult_only,
    searchAliases: row.search_aliases || [],
    coverImage: row.cover_image || '/images/montura-charra.jpg',
    sortOrder: row.sort_order ?? 0,
    visible: row.visible ?? true,
  };
}

function toDbCategory(c: Category): DbCategoryRow {
  return {
    id: c.id,
    name_es: c.nameEs,
    name_en: c.nameEn,
    description_es: c.descriptionEs,
    description_en: c.descriptionEn,
    group_type: c.group,
    adult_only: Boolean(c.adultOnly),
    search_aliases: c.searchAliases || [],
    cover_image: c.coverImage || '/images/montura-charra.jpg',
    sort_order: c.sortOrder,
    visible: c.visible,
  };
}

// ---------- Public Read API ----------
export async function fetchAllData(): Promise<{
  products: Product[];
  categories: Category[];
  reviews: Review[];
  gallery: GalleryPhoto[];
  settings: SiteSettings;
}> {
  if (!supabaseClient) {
    const settings: SiteSettings = {
      ...DEFAULT_SETTINGS,
      ...readLocal<Partial<SiteSettings>>(LS_KEYS.settings, {}),
    };
    const fallbackProducts = settings.productionCleared ? [] : SEED_PRODUCTS;
    const fallbackReviews = settings.productionCleared ? [] : SEED_REVIEWS;
    const fallbackGallery = settings.productionCleared ? [] : SEED_GALLERY;

    const categories = [...readLocal<Category[]>(LS_KEYS.categories, DEFAULT_CATEGORIES)].sort(
      (a, b) => a.sortOrder - b.sortOrder
    );

    return {
      products: readLocal<Product[]>(LS_KEYS.products, fallbackProducts),
      categories,
      reviews: readLocal<Review[]>(LS_KEYS.reviews, fallbackReviews),
      gallery: readLocal<GalleryPhoto[]>(LS_KEYS.gallery, fallbackGallery),
      settings,
    };
  }

  const [prodRes, catRes, revRes, galRes, setRes] = await Promise.all([
    supabaseClient.from('products').select('*').order('created_at', { ascending: false }),
    supabaseClient.from('categories').select('*').order('sort_order', { ascending: true }),
    supabaseClient.from('reviews').select('*').order('date', { ascending: false }),
    supabaseClient.from('gallery_photos').select('*').order('created_at', { ascending: false }),
    supabaseClient.from('site_settings').select('*').eq('id', 1).maybeSingle(),
  ]);

  const settings: SiteSettings = setRes.data
    ? { ...DEFAULT_SETTINGS, ...(setRes.data.data as Partial<SiteSettings>) }
    : DEFAULT_SETTINGS;

  const cleared = Boolean(settings.productionCleared);

  const products =
    prodRes.data && prodRes.data.length > 0
      ? (prodRes.data as DbProductRow[]).map(fromDbProduct)
      : cleared
        ? []
        : SEED_PRODUCTS;

  const categories =
    catRes.data && catRes.data.length > 0
      ? (catRes.data as DbCategoryRow[]).map(fromDbCategory).sort((a, b) => a.sortOrder - b.sortOrder)
      : DEFAULT_CATEGORIES;

  const reviews: Review[] =
    revRes.data && revRes.data.length > 0
      ? revRes.data.map((r) => ({
          id: r.id,
          customerName: r.customer_name,
          location: r.location,
          rating: r.rating,
          productBoughtEs: r.product_bought_es,
          productBoughtEn: r.product_bought_en ?? undefined,
          commentEs: r.comment_es,
          commentEn: r.comment_en ?? undefined,
          date: r.date,
        }))
      : cleared
        ? []
        : SEED_REVIEWS;

  const gallery: GalleryPhoto[] =
    galRes.data && galRes.data.length > 0
      ? galRes.data.map((g) => ({
          id: g.id,
          imageUrl: g.image_url,
          captionEs: g.caption_es,
          captionEn: g.caption_en ?? undefined,
          createdAt: g.created_at,
        }))
      : cleared
        ? []
        : SEED_GALLERY;

  return { products, categories, reviews, gallery, settings };
}

// ---------- Admin Auth ----------
export async function checkAdminSession(): Promise<{ authenticated: boolean; email?: string }> {
  if (!supabaseClient) {
    return { authenticated: sessionStorage.getItem('ecs_local_auth') === '1', email: 'Modo Local (Demo)' };
  }
  const { data } = await supabaseClient.auth.getSession();
  return {
    authenticated: Boolean(data.session),
    email: data.session?.user?.email,
  };
}

export async function signInAdmin(credentials: { email?: string; password: string }): Promise<void> {
  if (!supabaseClient) {
    const savedPin = localStorage.getItem(LS_KEYS.localPin) || DEFAULT_LOCAL_PIN;
    if (credentials.password.trim() !== savedPin) {
      throw new Error('PIN incorrecto. (PIN inicial de prueba: 2026)');
    }
    sessionStorage.setItem('ecs_local_auth', '1');
    return;
  }
  if (!credentials.email) {
    throw new Error('Ingresa tu correo electrónico.');
  }
  const { error } = await supabaseClient.auth.signInWithPassword({
    email: credentials.email.trim(),
    password: credentials.password,
  });
  if (error) {
    throw new Error('Correo o contraseña incorrectos.');
  }
}

export async function signOutAdmin(): Promise<void> {
  if (!supabaseClient) {
    sessionStorage.removeItem('ecs_local_auth');
    return;
  }
  await supabaseClient.auth.signOut();
}

// ---------- Image Upload (Auto-compressed on Phone/PC) ----------
export async function uploadProductImage(file: File, folder = 'products'): Promise<string> {
  const { blob, dataUrl } = await compressImageFile(file, 1280, 0.82);

  if (!supabaseClient) {
    return dataUrl;
  }

  const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabaseClient.storage.from('catalog-images').upload(fileName, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  });

  if (error) {
    throw new Error(`No se pudo subir la imagen: ${error.message}`);
  }

  const { data } = supabaseClient.storage.from('catalog-images').getPublicUrl(fileName);
  return data.publicUrl;
}

// ---------- Product CRUD ----------
export async function saveProduct(product: Product): Promise<Product> {
  const updated: Product = { ...product, updatedAt: new Date().toISOString() };

  if (!supabaseClient) {
    const settings = { ...DEFAULT_SETTINGS, ...readLocal<Partial<SiteSettings>>(LS_KEYS.settings, {}) };
    const fallback = settings.productionCleared ? [] : SEED_PRODUCTS;
    const list = readLocal<Product[]>(LS_KEYS.products, fallback);
    const idx = list.findIndex((p) => p.id === updated.id);
    const next = idx >= 0 ? list.map((p) => (p.id === updated.id ? updated : p)) : [updated, ...list];
    writeLocal(LS_KEYS.products, next);
    return updated;
  }

  const { error } = await supabaseClient.from('products').upsert(toDbProduct(updated));
  if (error) throw new Error(error.message);
  return updated;
}

export async function deleteProduct(productId: string): Promise<void> {
  if (!supabaseClient) {
    const list = readLocal<Product[]>(LS_KEYS.products, SEED_PRODUCTS);
    writeLocal(
      LS_KEYS.products,
      list.filter((p) => p.id !== productId)
    );
    return;
  }
  const { error } = await supabaseClient.from('products').delete().eq('id', productId);
  if (error) throw new Error(error.message);
}

// ---------- Category CRUD ----------
export async function saveCategories(categories: Category[]): Promise<Category[]> {
  const normalized = categories.map((c, idx) => ({ ...c, sortOrder: idx }));

  if (!supabaseClient) {
    writeLocal(LS_KEYS.categories, normalized);
    return normalized;
  }

  const rows = normalized.map(toDbCategory);
  const { error } = await supabaseClient.from('categories').upsert(rows);
  if (error) throw new Error(error.message);
  return normalized;
}

export async function saveCategory(category: Category): Promise<Category> {
  if (!supabaseClient) {
    const list = readLocal<Category[]>(LS_KEYS.categories, DEFAULT_CATEGORIES);
    const idx = list.findIndex((c) => c.id === category.id);
    const next =
      idx >= 0 ? list.map((c) => (c.id === category.id ? category : c)) : [...list, category];
    writeLocal(LS_KEYS.categories, next);
    return category;
  }

  const { error } = await supabaseClient.from('categories').upsert(toDbCategory(category));
  if (error) throw new Error(error.message);
  return category;
}

// ---------- Reviews CRUD ----------
export async function saveReview(review: Review): Promise<Review> {
  if (!supabaseClient) {
    const settings = { ...DEFAULT_SETTINGS, ...readLocal<Partial<SiteSettings>>(LS_KEYS.settings, {}) };
    const list = readLocal<Review[]>(LS_KEYS.reviews, settings.productionCleared ? [] : SEED_REVIEWS);
    const idx = list.findIndex((r) => r.id === review.id);
    const next = idx >= 0 ? list.map((r) => (r.id === review.id ? review : r)) : [review, ...list];
    writeLocal(LS_KEYS.reviews, next);
    return review;
  }
  const { error } = await supabaseClient.from('reviews').upsert({
    id: review.id,
    customer_name: review.customerName,
    location: review.location,
    rating: review.rating,
    product_bought_es: review.productBoughtEs,
    product_bought_en: review.productBoughtEn ?? null,
    comment_es: review.commentEs,
    comment_en: review.commentEn ?? null,
    date: review.date,
  });
  if (error) throw new Error(error.message);
  return review;
}

export async function deleteReview(reviewId: string): Promise<void> {
  if (!supabaseClient) {
    const list = readLocal<Review[]>(LS_KEYS.reviews, SEED_REVIEWS);
    writeLocal(
      LS_KEYS.reviews,
      list.filter((r) => r.id !== reviewId)
    );
    return;
  }
  const { error } = await supabaseClient.from('reviews').delete().eq('id', reviewId);
  if (error) throw new Error(error.message);
}

// ---------- Gallery CRUD ----------
export async function saveGalleryPhoto(photo: GalleryPhoto): Promise<GalleryPhoto> {
  if (!supabaseClient) {
    const settings = { ...DEFAULT_SETTINGS, ...readLocal<Partial<SiteSettings>>(LS_KEYS.settings, {}) };
    const list = readLocal<GalleryPhoto[]>(
      LS_KEYS.gallery,
      settings.productionCleared ? [] : SEED_GALLERY
    );
    writeLocal(LS_KEYS.gallery, [photo, ...list.filter((g) => g.id !== photo.id)]);
    return photo;
  }
  const { error } = await supabaseClient.from('gallery_photos').upsert({
    id: photo.id,
    image_url: photo.imageUrl,
    caption_es: photo.captionEs,
    caption_en: photo.captionEn ?? null,
    created_at: photo.createdAt,
  });
  if (error) throw new Error(error.message);
  return photo;
}

export async function deleteGalleryPhoto(photoId: string): Promise<void> {
  if (!supabaseClient) {
    const list = readLocal<GalleryPhoto[]>(LS_KEYS.gallery, SEED_GALLERY);
    writeLocal(
      LS_KEYS.gallery,
      list.filter((g) => g.id !== photoId)
    );
    return;
  }
  const { error } = await supabaseClient.from('gallery_photos').delete().eq('id', photoId);
  if (error) throw new Error(error.message);
}

// ---------- Site Settings ----------
export async function saveSiteSettings(settings: SiteSettings): Promise<SiteSettings> {
  if (!supabaseClient) {
    writeLocal(LS_KEYS.settings, settings);
    return settings;
  }
  const { error } = await supabaseClient.from('site_settings').upsert({
    id: 1,
    data: settings,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return settings;
}

/**
 * Wipes all placeholder products and demo reviews so the uncle starts clean before launch,
 * while preserving business settings, logo, hero images, and categories.
 */
export async function prepareForProduction(currentSettings: SiteSettings): Promise<void> {
  const nextSettings: SiteSettings = { ...currentSettings, productionCleared: true };

  if (!supabaseClient) {
    writeLocal<Product[]>(LS_KEYS.products, []);
    writeLocal<Review[]>(LS_KEYS.reviews, []);
    writeLocal<SiteSettings>(LS_KEYS.settings, nextSettings);
    return;
  }

  await Promise.all([
    supabaseClient.from('products').delete().neq('id', '__never__'),
    supabaseClient.from('reviews').delete().neq('id', '__never__'),
    supabaseClient.from('site_settings').upsert({
      id: 1,
      data: nextSettings,
      updated_at: new Date().toISOString(),
    }),
  ]);
}

export function resetLocalDemoData(): void {
  localStorage.removeItem(LS_KEYS.products);
  localStorage.removeItem(LS_KEYS.categories);
  localStorage.removeItem(LS_KEYS.reviews);
  localStorage.removeItem(LS_KEYS.gallery);
  localStorage.removeItem(LS_KEYS.settings);
}
