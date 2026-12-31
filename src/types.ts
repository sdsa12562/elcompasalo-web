export type Language = 'es' | 'en';

export type PriceMode = 'exact' | 'from' | 'quote';

export type ProductStatus = 'available' | 'last_one' | 'custom_order' | 'sold';

/** Dynamic category ID (seeded with the 14 default IDs, extensible from /admin) */
export type CategoryId = string;

export interface Category {
  id: CategoryId;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  group: 'caballo' | 'perros';
  adultOnly?: boolean;
  /** Regional/alternate spelling aliases for search */
  searchAliases: string[];
  coverImage: string;
  sortOrder: number;
  visible: boolean;
}

export interface ProductSpec {
  labelEs: string;
  labelEn: string;
  valueEs: string;
  valueEn?: string;
}

export interface ProductVariantOption {
  label: string;
  available: boolean;
  /** Optional photo URL matching this specific color/finish */
  imageUrl?: string;
}

export interface ProductVariations {
  /** Structured sub-type (e.g. "Collar", "Correa / Leash", "Pechera") */
  itemType?: string;
  /** Material filter attribute (e.g. "Piel Cincelada", "Cuero Crudo", "Acero Inoxidable") */
  material?: string;
  /** Optional width/gauge (e.g. '1"', '1.5"', '2"') */
  width?: string;
  /** Explicitly states which color/finish is pictured in the primary photo */
  picturedFinish?: string;
  /** Selectable sizes (e.g. Ch, M, G, XL or 15″, 15½″, 16″) with per-variant stock */
  sizes?: ProductVariantOption[];
  /** Selectable colors/finishes (e.g. Negro / Plata, Negro / Oro) with per-variant stock */
  colors?: ProductVariantOption[];
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  categoryId: CategoryId;
  /** Optional legacy sub-tag (mirrors variations.itemType when used) */
  subCategory?: string;
  /** Clean short subtitle displayed on cards (e.g. "Caoba y miel", "Grabado plateado") */
  subtitleEs?: string;
  subtitleEn?: string;
  nameEs: string;
  nameEn?: string;
  descriptionEs: string;
  descriptionEn?: string;
  priceMode: PriceMode;
  priceUsd: number | null;
  status: ProductStatus;
  featured: boolean;
  adultOnly: boolean;
  /** Ordered array of image URLs (index 0 = main cover photo) */
  images: string[];
  specs: ProductSpec[];
  /** Optional selectable variations (sizes, colors, type, material, width) */
  variations?: ProductVariations;
  /** Custom order option available on this item */
  customizable?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  customerName: string;
  location: string;
  rating: number;
  productBoughtEs: string;
  productBoughtEn?: string;
  commentEs: string;
  commentEn?: string;
  date: string;
}

export interface GalleryPhoto {
  id: string;
  imageUrl: string;
  captionEs: string;
  captionEn?: string;
  createdAt: string;
}

export interface SiteSettings {
  businessName: string;
  domain: string;
  phoneDisplay: string;
  phoneRaw: string; // e.g., "18016029850"
  locationEs: string;
  locationEn: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  email: string;
  venmoHandle: string;
  customLogoUrl: string;
  yearsInBusiness: string;
  /** Ordered slideshow photos for the homepage hero (editable in /admin) */
  heroImages: string[];
  /** True after admin runs "Preparar para producción" so empty catalog stays clean */
  productionCleared?: boolean;
}
