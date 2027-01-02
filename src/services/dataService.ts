import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_CATEGORIES } from '../data/categories';
import { DEFAULT_SETTINGS, SEED_GALLERY, SEED_PRODUCTS, SEED_REVIEWS } from '../data/seedData';
import { Category, GalleryPhoto, Product, Review, SiteSettings } from '../types';
import { compressImageFile } from '../utils/imageCompress';

const SUPABASE_URL =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_SUPABASE_URL as string | undefined)
    : undefined;
const SUPABASE_ANON_KEY =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)
    : undefined;

export const isCloudConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const REQUEST_TIMEOUT_MS = 12000;

/** Wraps browser fetch with an AbortController timeout so hung cloud calls recover gracefully */
async function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const externalSignal = init?.signal;
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error('La conexión tardó demasiado en responder. Intenta de nuevo.');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

let defaultSupabaseClient: SupabaseClient | null = null;
if (isCloudConfigured && SUPABASE_URL && SUPABASE_ANON_KEY) {
  defaultSupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { fetch: fetchWithTimeout },
  });
}

// Local browser storage keys (strictly for offline/preview Demo Mode before Supabase is linked)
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
export interface DbProductRow {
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

export interface DbCategoryRow {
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

interface DbReviewRow {
  id: string;
  customer_name: string;
  location: string;
  rating: number;
  product_bought_es: string;
  product_bought_en: string | null;
  comment_es: string;
  comment_en: string | null;
  date: string;
}

interface DbGalleryRow {
  id: string;
  image_url: string;
  caption_es: string;
  caption_en: string | null;
  created_at: string;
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
    sku: p.sku.trim().toUpperCase(),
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

export function toDbCategory(c: Category): DbCategoryRow {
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

/** Minimal Supabase-like client interface so cloud mode can be unit-tested offline cleanly */
export interface CloudClientLike {
  from: SupabaseClient['from'];
  auth: SupabaseClient['auth'];
  storage: SupabaseClient['storage'];
}

export interface CatalogDataset {
  products: Product[];
  categories: Category[];
  reviews: Review[];
  gallery: GalleryPhoto[];
  settings: SiteSettings;
}

/**
 * Ensures all 14 default categories exist in Supabase before/during category mutations
 * without overwriting any existing customized names, visibility, or order.
 */
async function ensureCloudDefaultCategoriesSeeded(
  client: CloudClientLike,
  skipId?: string
): Promise<void> {
  const { data: existingRows, error: readErr } = await client
    .from('categories')
    .select('id');

  if (readErr) {
    throw new Error(`No se pudieron leer las categorías en la nube: ${readErr.message}`);
  }

  const existingIds = new Set(((existingRows || []) as { id: string }[]).map((r) => r.id));
  const missingDefaults = DEFAULT_CATEGORIES.filter(
    (c) => !existingIds.has(c.id) && c.id !== skipId
  );

  if (missingDefaults.length === 0) return;

  const { error: seedErr } = await client
    .from('categories')
    .upsert(missingDefaults.map(toDbCategory), { onConflict: 'id', ignoreDuplicates: true });

  if (seedErr) {
    throw new Error(`No se pudieron inicializar las categorías base: ${seedErr.message}`);
  }
}

export function createDataService(client: CloudClientLike | null) {
  // ---------- Public Read API ----------
  async function fetchAllData(): Promise<CatalogDataset> {
    if (!client) {
      // Strictly local Demo Mode (before Supabase is linked)
      const settings: SiteSettings = {
        ...DEFAULT_SETTINGS,
        ...readLocal<Partial<SiteSettings>>(LS_KEYS.settings, {}),
      };
      const categories = [...readLocal<Category[]>(LS_KEYS.categories, DEFAULT_CATEGORIES)].sort(
        (a, b) => a.sortOrder - b.sortOrder
      );

      return {
        products: readLocal<Product[]>(LS_KEYS.products, SEED_PRODUCTS),
        categories,
        reviews: readLocal<Review[]>(LS_KEYS.reviews, SEED_REVIEWS),
        gallery: readLocal<GalleryPhoto[]>(LS_KEYS.gallery, SEED_GALLERY),
        settings,
      };
    }

    // Live Cloud Mode: NEVER inject fake demo products, reviews, or gallery items!
    const [prodRes, catRes, revRes, galRes, setRes] = await Promise.all([
      client.from('products').select('*').order('created_at', { ascending: false }),
      client.from('categories').select('*').order('sort_order', { ascending: true }),
      client.from('reviews').select('*').order('date', { ascending: false }),
      client.from('gallery_photos').select('*').order('created_at', { ascending: false }),
      client.from('site_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    const firstError =
      prodRes.error || catRes.error || revRes.error || galRes.error || setRes.error;
    if (firstError) {
      throw new Error(firstError.message || 'No se pudo conectar con la base de datos.');
    }

    const settings: SiteSettings = setRes.data
      ? { ...DEFAULT_SETTINGS, ...((setRes.data as { data?: Partial<SiteSettings> }).data || {}) }
      : { ...DEFAULT_SETTINGS };

    const products = ((prodRes.data || []) as DbProductRow[]).map(fromDbProduct);

    // If categories table is empty on a fresh DB, present all 14 defaults cleanly.
    // If partially populated (e.g. legacy DB before seed), merge missing defaults cleanly on read too.
    const dbCategories = ((catRes.data || []) as DbCategoryRow[]).map(fromDbCategory);
    let categories: Category[];
    if (dbCategories.length === 0) {
      categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    } else {
      const dbIds = new Set(dbCategories.map((c) => c.id));
      const missing = DEFAULT_CATEGORIES.filter((d) => !dbIds.has(d.id)).map((d) => ({ ...d }));
      categories = [...dbCategories, ...missing].sort((a, b) => a.sortOrder - b.sortOrder);
    }

    const reviews: Review[] = ((revRes.data || []) as DbReviewRow[]).map((r) => ({
      id: r.id,
      customerName: r.customer_name,
      location: r.location,
      rating: r.rating,
      productBoughtEs: r.product_bought_es,
      productBoughtEn: r.product_bought_en ?? undefined,
      commentEs: r.comment_es,
      commentEn: r.comment_en ?? undefined,
      date: r.date,
    }));

    const gallery: GalleryPhoto[] = ((galRes.data || []) as DbGalleryRow[]).map((g) => ({
      id: g.id,
      imageUrl: g.image_url,
      captionEs: g.caption_es,
      captionEn: g.caption_en ?? undefined,
      createdAt: g.created_at,
    }));

    return { products, categories, reviews, gallery, settings };
  }

  // ---------- Admin Auth ----------
  async function checkAdminSession(): Promise<{ authenticated: boolean; email?: string }> {
    if (!client) {
      return {
        authenticated: sessionStorage.getItem('ecs_local_auth') === '1',
        email: 'Modo Local (Demo)',
      };
    }
    const { data, error } = await client.auth.getSession();
    if (error) {
      return { authenticated: false };
    }
    return {
      authenticated: Boolean(data.session),
      email: data.session?.user?.email,
    };
  }

  async function signInAdmin(credentials: { email?: string; password: string }): Promise<void> {
    if (!client) {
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
    const { error } = await client.auth.signInWithPassword({
      email: credentials.email.trim(),
      password: credentials.password,
    });
    if (error) {
      throw new Error('Correo o contraseña incorrectos.');
    }
  }

  async function signOutAdmin(): Promise<void> {
    if (!client) {
      sessionStorage.removeItem('ecs_local_auth');
      return;
    }
    const { error } = await client.auth.signOut();
    if (error) throw new Error(error.message);
  }

  // ---------- Image Upload (Auto-compressed on Phone/PC) ----------
  async function uploadProductImage(file: File, folder = 'products'): Promise<string> {
    const { blob, dataUrl } = await compressImageFile(file, 1280, 0.82);

    if (!client) {
      return dataUrl;
    }

    const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await client.storage.from('catalog-images').upload(fileName, blob, {
      contentType: 'image/jpeg',
      upsert: false,
    });

    if (error) {
      throw new Error(`No se pudo subir la imagen: ${error.message}`);
    }

    const { data } = client.storage.from('catalog-images').getPublicUrl(fileName);
    return data.publicUrl;
  }

  // ---------- Product CRUD ----------
  async function saveProduct(product: Product): Promise<Product> {
    const normalizedSku = product.sku.trim().toUpperCase();
    if (!normalizedSku) {
      throw new Error('El código / SKU del producto es obligatorio.');
    }
    const updated: Product = {
      ...product,
      sku: normalizedSku,
      updatedAt: new Date().toISOString(),
    };

    if (!client) {
      const list = readLocal<Product[]>(LS_KEYS.products, SEED_PRODUCTS);
      const duplicate = list.find(
        (p) => p.id !== updated.id && p.sku.trim().toUpperCase() === normalizedSku
      );
      if (duplicate) {
        throw new Error(`Ya existe un artículo con el código ${normalizedSku}. Usa un código único.`);
      }
      const idx = list.findIndex((p) => p.id === updated.id);
      const next =
        idx >= 0 ? list.map((p) => (p.id === updated.id ? updated : p)) : [updated, ...list];
      writeLocal(LS_KEYS.products, next);
      return updated;
    }

    const { error } = await client.from('products').upsert(toDbProduct(updated));
    if (error) {
      if (error.message.toLowerCase().includes('sku') || error.code === '23505') {
        throw new Error(
          `El código ${normalizedSku} o enlace ya existe en la base de datos. Usa un código único.`
        );
      }
      throw new Error(`No se pudo guardar el producto: ${error.message}`);
    }
    return updated;
  }

  async function deleteProduct(productId: string): Promise<void> {
    if (!client) {
      const list = readLocal<Product[]>(LS_KEYS.products, SEED_PRODUCTS);
      writeLocal(
        LS_KEYS.products,
        list.filter((p) => p.id !== productId)
      );
      return;
    }
    const { error } = await client.from('products').delete().eq('id', productId);
    if (error) throw new Error(`No se pudo eliminar el producto: ${error.message}`);
  }

  // ---------- Category CRUD (preserves all 14+ categories on partial/first cloud mutation!) ----------
  async function saveCategories(categories: Category[]): Promise<Category[]> {
    const providedIds = new Set(categories.map((c) => c.id));
    const missingDefaults = DEFAULT_CATEGORIES.filter((d) => !providedIds.has(d.id));
    const normalized = [...categories, ...missingDefaults].map((c, idx) => ({
      ...c,
      sortOrder: idx,
    }));

    if (!client) {
      writeLocal(LS_KEYS.categories, normalized);
      return normalized;
    }

    await ensureCloudDefaultCategoriesSeeded(client);
    const rows = normalized.map(toDbCategory);
    const { error } = await client.from('categories').upsert(rows);
    if (error) throw new Error(`No se pudieron guardar las categorías: ${error.message}`);
    return normalized;
  }

  async function saveCategory(category: Category): Promise<Category> {
    if (!client) {
      const list = readLocal<Category[]>(LS_KEYS.categories, DEFAULT_CATEGORIES);
      const idx = list.findIndex((c) => c.id === category.id);
      const next =
        idx >= 0 ? list.map((c) => (c.id === category.id ? category : c)) : [...list, category];
      writeLocal(LS_KEYS.categories, next);
      return category;
    }

    // Seed all missing default categories first (ignoring duplicates so custom names/visibility stay intact)
    await ensureCloudDefaultCategoriesSeeded(client, category.id);

    const { error } = await client.from('categories').upsert(toDbCategory(category));
    if (error) throw new Error(`No se pudo guardar la categoría: ${error.message}`);
    return category;
  }

  // ---------- Reviews CRUD ----------
  async function saveReview(review: Review): Promise<Review> {
    if (!client) {
      const list = readLocal<Review[]>(LS_KEYS.reviews, SEED_REVIEWS);
      const idx = list.findIndex((r) => r.id === review.id);
      const next =
        idx >= 0 ? list.map((r) => (r.id === review.id ? review : r)) : [review, ...list];
      writeLocal(LS_KEYS.reviews, next);
      return review;
    }
    const { error } = await client.from('reviews').upsert({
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
    if (error) throw new Error(`No se pudo guardar la reseña: ${error.message}`);
    return review;
  }

  async function deleteReview(reviewId: string): Promise<void> {
    if (!client) {
      const list = readLocal<Review[]>(LS_KEYS.reviews, SEED_REVIEWS);
      writeLocal(
        LS_KEYS.reviews,
        list.filter((r) => r.id !== reviewId)
      );
      return;
    }
    const { error } = await client.from('reviews').delete().eq('id', reviewId);
    if (error) throw new Error(`No se pudo eliminar la reseña: ${error.message}`);
  }

  // ---------- Gallery CRUD ----------
  async function saveGalleryPhoto(photo: GalleryPhoto): Promise<GalleryPhoto> {
    if (!client) {
      const list = readLocal<GalleryPhoto[]>(LS_KEYS.gallery, SEED_GALLERY);
      writeLocal(LS_KEYS.gallery, [photo, ...list.filter((g) => g.id !== photo.id)]);
      return photo;
    }
    const { error } = await client.from('gallery_photos').upsert({
      id: photo.id,
      image_url: photo.imageUrl,
      caption_es: photo.captionEs,
      caption_en: photo.captionEn ?? null,
      created_at: photo.createdAt,
    });
    if (error) throw new Error(`No se pudo guardar la foto: ${error.message}`);
    return photo;
  }

  async function deleteGalleryPhoto(photoId: string): Promise<void> {
    if (!client) {
      const list = readLocal<GalleryPhoto[]>(LS_KEYS.gallery, SEED_GALLERY);
      writeLocal(
        LS_KEYS.gallery,
        list.filter((g) => g.id !== photoId)
      );
      return;
    }
    const { error } = await client.from('gallery_photos').delete().eq('id', photoId);
    if (error) throw new Error(`No se pudo eliminar la foto: ${error.message}`);
  }

  // ---------- Site Settings ----------
  async function saveSiteSettings(settings: SiteSettings): Promise<SiteSettings> {
    if (!client) {
      writeLocal(LS_KEYS.settings, settings);
      return settings;
    }
    const { error } = await client.from('site_settings').upsert({
      id: 1,
      data: settings,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(`No se pudieron guardar los ajustes: ${error.message}`);
    return settings;
  }

  return {
    fetchAllData,
    checkAdminSession,
    signInAdmin,
    signOutAdmin,
    uploadProductImage,
    saveProduct,
    deleteProduct,
    saveCategories,
    saveCategory,
    saveReview,
    deleteReview,
    saveGalleryPhoto,
    deleteGalleryPhoto,
    saveSiteSettings,
  };
}

const defaultService = createDataService(defaultSupabaseClient);

export const fetchAllData = defaultService.fetchAllData;
export const checkAdminSession = defaultService.checkAdminSession;
export const signInAdmin = defaultService.signInAdmin;
export const signOutAdmin = defaultService.signOutAdmin;
export const uploadProductImage = defaultService.uploadProductImage;
export const saveProduct = defaultService.saveProduct;
export const deleteProduct = defaultService.deleteProduct;
export const saveCategories = defaultService.saveCategories;
export const saveCategory = defaultService.saveCategory;
export const saveReview = defaultService.saveReview;
export const deleteReview = defaultService.deleteReview;
export const saveGalleryPhoto = defaultService.saveGalleryPhoto;
export const deleteGalleryPhoto = defaultService.deleteGalleryPhoto;
export const saveSiteSettings = defaultService.saveSiteSettings;

export function resetLocalDemoData(): void {
  localStorage.removeItem(LS_KEYS.products);
  localStorage.removeItem(LS_KEYS.categories);
  localStorage.removeItem(LS_KEYS.reviews);
  localStorage.removeItem(LS_KEYS.gallery);
  localStorage.removeItem(LS_KEYS.settings);
}
