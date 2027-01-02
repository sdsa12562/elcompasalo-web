import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Copy,
  CopyPlus,
  Edit3,
  Eye,
  EyeOff,
  FolderTree,
  HardDrive,
  Image as ImageIcon,
  LogOut,
  MoreHorizontal,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { buildCategoryMap } from '../data/categories';
import {
  checkAdminSession,
  deleteGalleryPhoto,
  deleteProduct,
  deleteReview,
  isCloudConfigured,
  resetLocalDemoData,
  saveCategories,
  saveCategory,
  saveGalleryPhoto,
  saveProduct,
  saveReview,
  saveSiteSettings,
  signInAdmin,
  signOutAdmin,
  uploadProductImage,
} from '../services/dataService';
import {
  Category,
  CategoryId,
  GalleryPhoto,
  PriceMode,
  Product,
  ProductSpec,
  ProductStatus,
  ProductVariantOption,
  Review,
  SiteSettings,
} from '../types';
import {
  formatPrice,
  generateUniqueSku,
  generateUniqueSlug,
  getProductShareUrl,
  sanitizeHttpUrl,
  slugify,
} from '../utils/contact';
import {
  getEffectiveProductAvailability,
  getExhaustedVariationGroups,
} from '../utils/variants';
import { BrandLogo } from './BrandLogo';
import { QrStudio } from './QrStudio';

interface AdminPanelProps {
  products: Product[];
  categories: Category[];
  reviews: Review[];
  gallery: GalleryPhoto[];
  settings: SiteSettings;
  loadError?: string | null;
  onRefreshData: () => Promise<void>;
  onExitAdmin: () => void;
}

type AdminTab = 'productos' | 'categorias' | 'qr' | 'contenido' | 'ajustes';

const EMPTY_SPEC: ProductSpec = { labelEs: '', labelEn: '', valueEs: '', valueEn: '' };

function isDogCategory(categoryId: CategoryId, catMap: Record<string, Category>): boolean {
  return categoryId === 'accesorios-perros' || catMap[categoryId]?.group === 'perros';
}

function createEmptyProduct(
  defaultCategoryId: CategoryId,
  existingProducts: Product[],
  catMap: Record<string, Category>
): Product {
  const now = new Date().toISOString();
  const dog = isDogCategory(defaultCategoryId, catMap);
  return {
    id: `prod-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
    slug: '',
    sku: generateUniqueSku(existingProducts, defaultCategoryId),
    categoryId: defaultCategoryId,
    subCategory: '',
    subtitleEs: '',
    subtitleEn: '',
    nameEs: '',
    nameEn: '',
    descriptionEs: '',
    descriptionEn: '',
    priceMode: 'exact',
    priceUsd: null,
    status: 'available',
    featured: false,
    adultOnly: !dog,
    customizable: false,
    images: [],
    specs: dog
      ? [
          { labelEs: 'Material', labelEn: 'Material', valueEs: '', valueEn: '' },
          { labelEs: 'Color', labelEn: 'Color', valueEs: '', valueEn: '' },
          { labelEs: 'Medida / Talla', labelEn: 'Size', valueEs: '', valueEn: '' },
        ]
      : [
          { labelEs: 'Material', labelEn: 'Material', valueEs: '', valueEn: '' },
          { labelEs: 'Acabado / Color', labelEn: 'Finish / Color', valueEs: '', valueEn: '' },
          { labelEs: 'Medida / Talla', labelEn: 'Size', valueEs: 'Adulto', valueEn: 'Adult' },
        ],
    variations: {
      itemType: '',
      material: '',
      width: '',
      picturedFinish: '',
      sizes: [],
      colors: [],
    },
    createdAt: now,
    updatedAt: now,
  };
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  products,
  categories,
  reviews,
  gallery,
  settings,
  loadError,
  onRefreshData,
  onExitAdmin,
}) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [failedLoginCount, setFailedLoginCount] = useState(0);
  const [loginLockoutUntil, setLoginLockoutUntil] = useState<number>(0);

  const [tab, setTab] = useState<AdminTab>('productos');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [toast, setToast] = useState<string>('');

  // Scroll preservation when opening/closing the Add/Edit modal
  const productsScrollRef = useRef<number>(0);
  const modalBodyRef = useRef<HTMLFormElement>(null);
  const skuInputRef = useRef<HTMLInputElement>(null);

  // Product Form Modal state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isDuplicateDraft, setIsDuplicateDraft] = useState(false);
  const [skuManuallyEdited, setSkuManuallyEdited] = useState(false);
  const [formError, setFormError] = useState('');
  const [exhaustedPrompt, setExhaustedPrompt] = useState<{
    sizesExhausted: boolean;
    colorsExhausted: boolean;
  } | null>(null);
  const [showSpecsEditor, setShowSpecsEditor] = useState(false);
  const [showEnglishFields, setShowEnglishFields] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [newSizeInput, setNewSizeInput] = useState('');
  const [newSizeMeasurementInput, setNewSizeMeasurementInput] = useState('');
  const [newColorInput, setNewColorInput] = useState('');

  // Category Manager state
  const [newCatNameEs, setNewCatNameEs] = useState('');
  const [newCatNameEn, setNewCatNameEn] = useState('');
  const [newCatGroup, setNewCatGroup] = useState<'caballo' | 'perros'>('caballo');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatNameEs, setEditCatNameEs] = useState('');
  const [editCatNameEn, setEditCatNameEn] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  // Admin inventory pagination (handles 1,000+ dog collars smoothly on mobile)
  const [adminVisibleLimit, setAdminVisibleLimit] = useState(30);

  // Gallery & Hero upload state
  const [newGalleryCaption, setNewGalleryCaption] = useState('');
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);

  // Review form state
  const [revName, setRevName] = useState('');
  const [revLocation, setRevLocation] = useState('Utah, US');
  const [revProduct, setRevProduct] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [savingReview, setSavingReview] = useState(false);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  const catMap = useMemo(() => buildCategoryMap(categories), [categories]);
  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    checkAdminSession().then((res) => {
      setAuthenticated(res.authenticated);
      setAuthChecked(true);
    });
  }, []);

  // Lock background scroll while product editor modal is open
  useEffect(() => {
    if (!editingProduct) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [editingProduct]);

  // Reset admin inventory pagination when search/filters change
  useEffect(() => {
    setAdminVisibleLimit(30);
  }, [searchQuery, filterCat, filterStatus]);

  // Close open card popover menu on outside click or Escape
  useEffect(() => {
    if (!openMenuId) return;
    const closeMenu = () => setOpenMenuId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenuId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const handleSwitchTab = (nextTab: AdminTab) => {
    setOpenMenuId(null);
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const openProductModal = (
    draft: Product,
    options: { duplicate?: boolean; showEnglish?: boolean } = {}
  ) => {
    productsScrollRef.current = window.scrollY;
    setFormError('');
    setExhaustedPrompt(null);
    setIsDuplicateDraft(Boolean(options.duplicate));
    setSkuManuallyEdited(false);
    setShowEnglishFields(Boolean(options.showEnglish));
    setShowSpecsEditor(false);
    setNewSizeInput('');
    setNewSizeMeasurementInput('');
    setNewColorInput('');
    setEditingProduct(draft);
  };

  const closeProductModal = () => {
    const restoreY = productsScrollRef.current;
    setEditingProduct(null);
    setIsDuplicateDraft(false);
    setFormError('');
    setExhaustedPrompt(null);
    requestAnimationFrame(() => {
      window.scrollTo({ top: restoreY, behavior: 'instant' as ScrollBehavior });
    });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (loginLockoutUntil > now) {
      const secs = Math.ceil((loginLockoutUntil - now) / 1000);
      setAuthError(`Demasiados intentos fallidos. Espera ${secs} segundos antes de reintentar.`);
      return;
    }
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInAdmin({ email: authEmail, password: authPassword });
      setFailedLoginCount(0);
      setLoginLockoutUntil(0);
      setAuthenticated(true);
    } catch (err) {
      const nextCount = failedLoginCount + 1;
      setFailedLoginCount(nextCount);
      if (nextCount >= 5) {
        setLoginLockoutUntil(Date.now() + 30000);
        setAuthError('Demasiados intentos fallidos. Espera 30 segundos antes de intentar de nuevo.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Credenciales incorrectas.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOutAdmin();
      setAuthenticated(false);
      setAuthPassword('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo cerrar la sesión.');
    }
  };

  // ---------- Quick Inventory Actions (Explicit error checking on every mutation!) ----------
  const handleInlineStatusChange = async (product: Product, nextStatus: ProductStatus) => {
    if (
      (nextStatus === 'available' || nextStatus === 'last_one') &&
      getExhaustedVariationGroups(product).hasAnyExhausted
    ) {
      openProductModal(
        {
          ...product,
          status: nextStatus,
          specs: product.specs.map((s) => ({ ...s })),
          images: [...product.images],
          variations: {
            itemType: product.variations?.itemType || product.subCategory || '',
            material: product.variations?.material || '',
            width: product.variations?.width || '',
            picturedFinish: product.variations?.picturedFinish || '',
            sizes: (product.variations?.sizes || []).map((s) => ({ ...s })),
            colors: (product.variations?.colors || []).map((c) => ({ ...c })),
          },
        },
        { showEnglish: Boolean(product.nameEn || product.descriptionEn) }
      );
      setFormError(
        'Todas las opciones de talla o acabado están marcadas como agotadas. Activa al menos una opción disponible para volver a publicarlo en existencia.'
      );
      return;
    }

    try {
      await saveProduct({ ...product, status: nextStatus });
      await onRefreshData();
      const labelMap: Record<ProductStatus, string> = {
        available: 'Disponible',
        last_one: 'Última pieza',
        custom_order: 'Sobre pedido',
        sold: 'Vendido',
      };
      showToast(`Estado actualizado a: ${labelMap[nextStatus]}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo actualizar el estado.');
    }
  };

  /**
   * Safe Duplicar workflow: opens an UNSAVED draft pre-filled with a collision-free unique SKU
   * and featured=false. Canceling leaves the catalog 100% untouched.
   */
  const handleDuplicateProduct = (product: Product) => {
    setOpenMenuId(null);
    const now = new Date().toISOString();
    const freshSku = generateUniqueSku(products, product.categoryId, product.sku);
    const draft: Product = {
      ...product,
      id: `prod-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
      sku: freshSku,
      slug: '',
      nameEs: `${product.nameEs} (Copia)`,
      nameEn: product.nameEn ? `${product.nameEn} (Copy)` : undefined,
      status: 'available',
      featured: false,
      images: [...product.images],
      specs: product.specs.map((s) => ({ ...s })),
      variations: {
        itemType: product.variations?.itemType || product.subCategory || '',
        material: product.variations?.material || '',
        width: product.variations?.width || '',
        picturedFinish: product.variations?.picturedFinish || '',
        sizes: (product.variations?.sizes || []).map((s) => ({ ...s })),
        colors: (product.variations?.colors || []).map((c) => ({ ...c })),
      },
      createdAt: now,
      updatedAt: now,
    };
    openProductModal(draft, {
      duplicate: true,
      showEnglish: Boolean(product.nameEn || product.descriptionEn),
    });
  };

  const handleDeleteProduct = async (product: Product) => {
    setOpenMenuId(null);
    if (!window.confirm(`¿Eliminar "${product.nameEs}" del catálogo?`)) return;
    try {
      await deleteProduct(product.id);
      await onRefreshData();
      showToast('Producto eliminado');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo eliminar el producto.');
    }
  };

  const handleCopyProductLink = async (product: Product) => {
    setOpenMenuId(null);
    const url = getProductShareUrl(product, settings);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(product.id);
      setTimeout(() => setCopiedId(null), 2000);
      showToast('Enlace copiado. Pégalo directo en Facebook o WhatsApp.');
    } catch {
      prompt('Copia este enlace:', url);
    }
  };

  // ---------- Photo Reorder & Portada Management ----------
  const handleUploadProductPhotos = async (files: FileList | null) => {
    if (!files || !editingProduct) return;
    setUploadingPhoto(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadProductImage(file, 'products');
        uploaded.push(url);
      }
      setEditingProduct({
        ...editingProduct,
        images: [...editingProduct.images, ...uploaded],
      });
      showToast(`${uploaded.length} foto(s) lista(s)`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al procesar foto');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const moveProductPhoto = (fromIdx: number, toIdx: number) => {
    if (!editingProduct) return;
    if (toIdx < 0 || toIdx >= editingProduct.images.length) return;
    const next = [...editingProduct.images];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setEditingProduct({ ...editingProduct, images: next });
  };

  const makeMainPhoto = (idx: number) => {
    if (!editingProduct || idx === 0) return;
    const next = [...editingProduct.images];
    const [chosen] = next.splice(idx, 1);
    next.unshift(chosen);
    setEditingProduct({ ...editingProduct, images: next });
    showToast('Portada actualizada');
  };

  // ---------- Variation Chip Editors inside Product Modal ----------
  const addVariationOption = (
    field: 'sizes' | 'colors',
    rawValue: string,
    rawMeasurement?: string
  ) => {
    if (!editingProduct) return;
    const label = rawValue.trim();
    if (!label) return;
    const measurement = rawMeasurement?.trim() || undefined;
    const current = editingProduct.variations?.[field] || [];
    const existingIdx = current.findIndex((opt) => opt.label.toLowerCase() === label.toLowerCase());
    if (existingIdx >= 0) {
      if (field === 'sizes' && measurement) {
        const updated = [...current];
        updated[existingIdx] = { ...updated[existingIdx], measurement };
        setEditingProduct({
          ...editingProduct,
          variations: { ...(editingProduct.variations || {}), [field]: updated },
        });
      }
      return;
    }
    const nextOpt: ProductVariantOption =
      field === 'sizes' && measurement
        ? { label, available: true, measurement }
        : { label, available: true };
    setEditingProduct({
      ...editingProduct,
      variations: {
        ...(editingProduct.variations || {}),
        [field]: [...current, nextOpt],
      },
    });
  };

  const toggleVariationAvailability = (field: 'sizes' | 'colors', idx: number) => {
    if (!editingProduct) return;
    const current = [...(editingProduct.variations?.[field] || [])];
    current[idx] = { ...current[idx], available: !current[idx].available };
    setEditingProduct({
      ...editingProduct,
      variations: { ...(editingProduct.variations || {}), [field]: current },
    });
  };

  const removeVariationOption = (field: 'sizes' | 'colors', idx: number) => {
    if (!editingProduct) return;
    const current = (editingProduct.variations?.[field] || []).filter((_, i) => i !== idx);
    setEditingProduct({
      ...editingProduct,
      variations: { ...(editingProduct.variations || {}), [field]: current },
    });
  };

  const handleProductCategoryChange = (nextCatId: CategoryId) => {
    if (!editingProduct) return;
    const nextIsDog = isDogCategory(nextCatId, catMap);
    const isNewDraft = !products.some((p) => p.id === editingProduct.id);

    // Strip untouched horse default ("Adulto") when switching to dogs, while preserving user-typed values!
    const nextSpecs = editingProduct.specs.map((spec) => {
      if (nextIsDog) {
        const isUntouchedAdult =
          spec.valueEs.trim().toLowerCase() === 'adulto' &&
          (!spec.valueEn || spec.valueEn.trim().toLowerCase() === 'adult');
        if (isUntouchedAdult) {
          return { ...spec, valueEs: '', valueEn: '' };
        }
      }
      return spec;
    });

    const nextSku =
      isNewDraft && !isDuplicateDraft && !skuManuallyEdited
        ? generateUniqueSku(products, nextCatId)
        : editingProduct.sku;

    setEditingProduct({
      ...editingProduct,
      categoryId: nextCatId,
      sku: nextSku,
      adultOnly: !nextIsDog,
      specs: nextSpecs,
    });
  };

  const commitSaveProduct = async (draftToSave: Product) => {
    const normalizedName = draftToSave.nameEs.trim();
    const normalizedSku = draftToSave.sku.trim().toUpperCase();

    setSavingProduct(true);
    try {
      const cleanSpecs = draftToSave.specs.filter(
        (s) => s.labelEs.trim() !== '' && s.valueEs.trim() !== ''
      );

      // Keep existing /producto/:slug URLs stable when editing; generate unique slug for new/duplicated drafts
      const isExisting = products.some((p) => p.id === draftToSave.id);
      const finalSlug =
        isExisting && draftToSave.slug.trim()
          ? draftToSave.slug.trim()
          : generateUniqueSlug(products, normalizedName, normalizedSku, draftToSave.id);

      const cleanVariations = draftToSave.variations
        ? {
            itemType: draftToSave.variations.itemType?.trim() || undefined,
            material: draftToSave.variations.material?.trim() || undefined,
            width: draftToSave.variations.width?.trim() || undefined,
            picturedFinish: draftToSave.variations.picturedFinish?.trim() || undefined,
            sizes: draftToSave.variations.sizes || [],
            colors: draftToSave.variations.colors || [],
          }
        : undefined;

      const toSave: Product = {
        ...draftToSave,
        nameEs: normalizedName,
        sku: normalizedSku,
        slug: finalSlug,
        subtitleEs: draftToSave.subtitleEs?.trim() || undefined,
        subtitleEn: draftToSave.subtitleEn?.trim() || undefined,
        subCategory: cleanVariations?.itemType || draftToSave.subCategory,
        priceUsd: draftToSave.priceMode === 'quote' ? null : draftToSave.priceUsd,
        specs: cleanSpecs,
        variations: cleanVariations,
      };
      await saveProduct(toSave);
      await onRefreshData();
      closeProductModal();
      const statusToastMap: Record<ProductStatus, string> = {
        available: 'Artículo guardado y publicado',
        last_one: 'Artículo guardado como Última pieza',
        custom_order: 'Artículo guardado como Sobre pedido',
        sold: 'Artículo marcado como Vendido',
      };
      showToast(statusToastMap[toSave.status]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo guardar el producto.';
      setExhaustedPrompt(null);
      setFormError(msg);
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setFormError('');

    const normalizedName = editingProduct.nameEs.trim();
    if (!normalizedName) {
      setFormError('Escribe el nombre del artículo.');
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const normalizedSku = editingProduct.sku.trim().toUpperCase();
    if (!normalizedSku) {
      setFormError('El código / SKU es obligatorio.');
      skuInputRef.current?.focus();
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const duplicateSkuItem = products.find(
      (p) => p.id !== editingProduct.id && p.sku.trim().toUpperCase() === normalizedSku
    );
    if (duplicateSkuItem) {
      setFormError(
        `Ya existe otro artículo con el código ${normalizedSku} ("${duplicateSkuItem.nameEs}"). Usa un código único.`
      );
      skuInputRef.current?.focus();
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Prompt the seller if status is Disponible / Última pieza while ANY nonempty variation group has 0 available options!
    if (editingProduct.status === 'available' || editingProduct.status === 'last_one') {
      const { sizesExhausted, colorsExhausted, hasAnyExhausted } =
        getExhaustedVariationGroups(editingProduct);
      if (hasAnyExhausted) {
        setExhaustedPrompt({ sizesExhausted, colorsExhausted });
        return;
      }
    }

    await commitSaveProduct(editingProduct);
  };

  // ---------- Dynamic Category Manager Handlers ----------
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatNameEs.trim() || savingCategory) return;
    setSavingCategory(true);
    try {
      const baseId = slugify(newCatNameEs.trim()) || `cat-${Date.now()}`;
      const uniqueId = categories.some((c) => c.id === baseId)
        ? `${baseId}-${Date.now().toString().slice(-3)}`
        : baseId;
      const created: Category = {
        id: uniqueId,
        nameEs: newCatNameEs.trim(),
        nameEn: newCatNameEn.trim() || newCatNameEs.trim(),
        descriptionEs: `${newCatNameEs.trim()} disponibles en Horse Accesorios El Compa Salo.`,
        descriptionEn: `${newCatNameEn.trim() || newCatNameEs.trim()} available at Horse Accesorios El Compa Salo.`,
        group: newCatGroup,
        adultOnly: newCatGroup === 'caballo',
        searchAliases: [newCatNameEs.trim().toLowerCase()],
        coverImage:
          newCatGroup === 'perros' ? '/images/collar-perro.jpg' : '/images/montura-charra.jpg',
        sortOrder: sortedCategories.length,
        visible: true,
      };
      await saveCategory(created);
      await onRefreshData();
      setNewCatNameEs('');
      setNewCatNameEn('');
      showToast(`Categoría "${created.nameEs}" creada`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo crear la categoría.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleReorderCategory = async (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= sortedCategories.length) return;
    try {
      const next = [...sortedCategories];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      await saveCategories(next);
      await onRefreshData();
      showToast('Orden de categorías actualizado');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo reordenar las categorías.');
    }
  };

  const handleToggleCategoryVisible = async (cat: Category) => {
    try {
      await saveCategory({ ...cat, visible: !cat.visible });
      await onRefreshData();
      showToast(cat.visible ? `"${cat.nameEs}" ocultada` : `"${cat.nameEs}" visible en tienda`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo cambiar la visibilidad.');
    }
  };

  const handleSaveCategoryRename = async (cat: Category) => {
    if (!editCatNameEs.trim()) return;
    try {
      await saveCategory({
        ...cat,
        nameEs: editCatNameEs.trim(),
        nameEn: editCatNameEn.trim() || editCatNameEs.trim(),
      });
      setEditingCatId(null);
      await onRefreshData();
      showToast('Categoría actualizada');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo renombrar la categoría.');
    }
  };

  // ---------- Hero Slideshow Handlers ----------
  const handleAddHeroPhoto = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingHero(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadProductImage(file, 'hero');
        uploaded.push(url);
      }
      const nextHero = [...(settings.heroImages || []), ...uploaded];
      await saveSiteSettings({ ...settings, heroImages: nextHero });
      await onRefreshData();
      showToast(`${uploaded.length} foto(s) agregada(s) a la portada`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al subir foto de portada');
    } finally {
      setUploadingHero(false);
    }
  };

  const handleRemoveHeroPhoto = async (idx: number) => {
    try {
      const nextHero = (settings.heroImages || []).filter((_, i) => i !== idx);
      await saveSiteSettings({ ...settings, heroImages: nextHero });
      await onRefreshData();
      showToast('Foto removida de la portada');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo quitar la foto.');
    }
  };

  // ---------- Gallery & Reviews Handlers ----------
  const handleAddGalleryPhoto = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingGallery(true);
    try {
      const url = await uploadProductImage(files[0], 'gallery');
      await saveGalleryPhoto({
        id: `gal-${Date.now()}`,
        imageUrl: url,
        captionEs: newGalleryCaption.trim() || 'Horse Accesorios El Compa Salo, Provo, Utah',
        createdAt: new Date().toISOString(),
      });
      setNewGalleryCaption('');
      await onRefreshData();
      showToast('Foto agregada a la galería');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al subir foto');
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revComment.trim() || savingReview) return;
    setSavingReview(true);
    try {
      await saveReview({
        id: `rev-${Date.now()}`,
        customerName: revName.trim(),
        location: revLocation.trim() || 'Utah, US',
        rating: revRating,
        productBoughtEs: revProduct.trim() || 'Accesorios para caballo',
        commentEs: revComment.trim(),
        date: new Date().toISOString().slice(0, 10),
      });
      setRevName('');
      setRevProduct('');
      setRevComment('');
      await onRefreshData();
      showToast('Reseña publicada');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo publicar la reseña.');
    } finally {
      setSavingReview(false);
    }
  };

  // ---------- Settings Handlers ----------
  const handleUploadLogo = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const url = await uploadProductImage(files[0], 'branding');
      setSettingsDraft((prev) => ({ ...prev, customLogoUrl: url }));
      showToast('Logo cargado. Presiona "Guardar ajustes".');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al subir logo');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError('');
    const urlFields: [string, string][] = [
      ['Facebook', settingsDraft.facebookUrl],
      ['Instagram', settingsDraft.instagramUrl],
      ['TikTok', settingsDraft.tiktokUrl],
    ];
    for (const [label, raw] of urlFields) {
      if (raw.trim() && !sanitizeHttpUrl(raw)) {
        setSettingsError(
          `El enlace de ${label} no es válido. Debe comenzar con https:// (ejemplo: https://facebook.com/elcompasalo).`
        );
        return;
      }
    }
    setSavingSettings(true);
    try {
      const cleaned: SiteSettings = {
        ...settingsDraft,
        facebookUrl: sanitizeHttpUrl(settingsDraft.facebookUrl),
        instagramUrl: sanitizeHttpUrl(settingsDraft.instagramUrl),
        tiktokUrl: sanitizeHttpUrl(settingsDraft.tiktokUrl),
        email: settingsDraft.email.trim(),
        venmoHandle: '',
      };
      await saveSiteSettings(cleaned);
      await onRefreshData();
      showToast('Ajustes guardados');
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : 'No se pudieron guardar los ajustes. Intenta de nuevo.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  // ---------- Login Gate ----------
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center">
        <p className="text-sm text-neutral-400">Cargando panel...</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white text-neutral-950 p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-col items-center text-center">
            <BrandLogo settings={settings} variant="dark" />
            <h1 className="mt-4 text-lg font-extrabold uppercase tracking-wider">
              Panel de Administrador
            </h1>
            <p className="mt-1 text-xs text-neutral-500">
              Administra tus productos, precios, fotos y códigos QR desde el celular.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {isCloudConfigured && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="admin@elcompasalo.com"
                  className="w-full p-3 text-sm border border-neutral-300 focus:outline-none focus:border-neutral-950"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1">
                {isCloudConfigured ? 'Contraseña' : 'PIN de acceso (Modo Prueba)'}
              </label>
              <input
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder={isCloudConfigured ? '••••••••' : '2026'}
                className="w-full p-3 text-sm border border-neutral-300 focus:outline-none focus:border-neutral-950"
              />
            </div>

            {!isCloudConfigured && (
              <div className="p-3 bg-neutral-100 border border-neutral-200 text-[11px] text-neutral-700 leading-relaxed">
                <strong>Modo Prueba Local activo:</strong> Usa el PIN <strong>2026</strong> para
                probar el panel. Al conectar Supabase ($0/mes), iniciará sesión con tu correo y
                contraseña.
              </div>
            )}

            {authError && (
              <p className="text-xs font-bold text-red-600 bg-red-50 p-2.5 border border-red-200">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-widest hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {authLoading ? 'Entrando...' : 'Entrar al Panel'}
            </button>
          </form>

          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold text-neutral-500 hover:text-neutral-950 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a la página pública</span>
          </button>
        </div>
      </div>
    );
  }

  // ---------- Filtered inventory for admin ----------
  const qNorm = searchQuery
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const visibleProducts = products.filter((p) => {
    if (filterCat !== 'all' && p.categoryId !== filterCat) return false;
    if (filterStatus === 'sold' && p.status !== 'sold') return false;
    if (filterStatus === 'active' && p.status === 'sold') return false;
    if (!qNorm) return true;
    const cat = catMap[p.categoryId];
    const hay = `${p.nameEs} ${p.nameEn || ''} ${p.sku} ${cat?.nameEs || ''}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return hay.includes(qNorm);
  });

  const statusSelectStyle = (status: ProductStatus) => {
    switch (status) {
      case 'sold':
        return 'bg-red-50 text-red-800 border-red-300';
      case 'last_one':
        return 'bg-[#0a0a0a] text-white border-[#0a0a0a]';
      case 'custom_order':
        return 'bg-amber-50 text-amber-900 border-amber-300';
      default:
        return 'bg-emerald-50/70 text-emerald-900 border-emerald-300';
    }
  };

  const editingIsDog = editingProduct
    ? isDogCategory(editingProduct.categoryId, catMap)
    : false;

  return (
    <div className="min-h-screen bg-neutral-100 text-neutral-950 pb-16">
      {/* Admin Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0a0a0a] text-white border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 h-15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExitAdmin}
              className="p-2 -ml-2 text-neutral-300 hover:text-white hover:bg-white/10 rounded-md cursor-pointer"
              title="Ver sitio público"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] truncate">
                Admin · El Compa Salo
              </p>
              <p className="text-[10px] text-neutral-400 flex items-center gap-1">
                {isCloudConfigured ? (
                  <>
                    <Cloud className="w-3 h-3 text-emerald-400" />
                    <span>Nube conectada ($0/mes)</span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3 h-3 text-amber-400" />
                    <span>Modo Local de Prueba</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-xs font-bold rounded-md cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Salir</span>
          </button>
        </div>

        {/* 5-Tab Bar */}
        <div className="max-w-5xl mx-auto px-1 grid grid-cols-5 border-t border-white/10 text-[10px] sm:text-[11px] font-bold">
          {(
            [
              ['productos', 'Productos', Package],
              ['categorias', 'Categorías', FolderTree],
              ['qr', 'QR / Links', QrCode],
              ['contenido', 'Fotos', ImageIcon],
              ['ajustes', 'Ajustes', Settings],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => handleSwitchTab(key)}
              className={`py-2.5 sm:py-3 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 border-b-2 transition-colors cursor-pointer ${
                tab === key
                  ? 'border-white text-white'
                  : 'border-transparent text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-neutral-950 text-white px-5 py-3 shadow-xl border border-white/15 flex items-center gap-2 text-xs font-bold max-w-[92vw]">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Admin Content */}
      <main className="max-w-5xl mx-auto px-4 py-5">
        {loadError && (
          <div className="mb-4 p-4 bg-red-50 border border-red-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs text-red-900">
                <p className="font-bold">Error de conexión con la base de datos</p>
                <p className="mt-0.5">{loadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onRefreshData()}
              className="px-4 py-2 bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reintentar</span>
            </button>
          </div>
        )}

        {/* ==================== TAB 1: PRODUCTOS ==================== */}
        {tab === 'productos' && (
          <div className="space-y-3.5">
            {/* + AGREGAR PRODUCTO */}
            <button
              type="button"
              onClick={() => {
                const defaultCat =
                  filterCat !== 'all' ? filterCat : sortedCategories[0]?.id || 'monturas';
                openProductModal(createEmptyProduct(defaultCat, products, catMap));
              }}
              className="w-full py-3.5 px-5 bg-[#0a0a0a] text-white hover:bg-neutral-800 flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] cursor-pointer transition-colors"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>AGREGAR PRODUCTO</span>
            </button>

            {/* Search & Filters: stacked on mobile, compact row on desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
              <div className="relative lg:col-span-6">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={100}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre o código"
                  className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-neutral-300 focus:outline-none focus:border-neutral-950"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-950 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 lg:col-span-6">
                <select
                  aria-label="Filtrar por categoría"
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-neutral-300 focus:outline-none focus:border-neutral-950 cursor-pointer truncate"
                >
                  <option value="all">Categoría</option>
                  {sortedCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameEs} ({products.filter((p) => p.categoryId === c.id).length})
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por estado"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-neutral-300 focus:outline-none focus:border-neutral-950 cursor-pointer truncate"
                >
                  <option value="all">Estado</option>
                  <option value="active">Disponibles</option>
                  <option value="sold">Vendidos</option>
                </select>
              </div>
            </div>

            {/* Inventory List: Stacked Cards on Mobile, Dense Horizontal Rows on Desktop (lg:) */}
            {visibleProducts.length === 0 ? (
              <div className="bg-white border border-dashed border-neutral-300 p-10 text-center space-y-2">
                <p className="text-sm font-bold text-neutral-700">
                  {products.length === 0
                    ? 'Aún no hay artículos en el catálogo. Presiona "AGREGAR PRODUCTO" para subir el primero.'
                    : 'No se encontraron artículos con esa búsqueda.'}
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setFilterCat('all');
                      setFilterStatus('all');
                    }}
                    className="text-xs font-bold underline text-neutral-950 cursor-pointer"
                  >
                    Limpiar búsqueda
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3 lg:space-y-2">
                {visibleProducts.slice(0, adminVisibleLimit).map((p, idx) => {
                  const cat = catMap[p.categoryId];
                  const effectiveAvail = getEffectiveProductAvailability(p);
                  const isSold = effectiveAvail === 'sold';
                  const isExhausted = effectiveAvail === 'variants_exhausted';
                  const menuOpen = openMenuId === p.id;
                  const openDownward = idx < 2;

                  return (
                    <div
                      key={p.id}
                      className={`bg-white border p-3.5 lg:py-3 lg:px-4 space-y-3 lg:space-y-0 lg:flex lg:items-center lg:gap-4 ${
                        isSold
                          ? 'border-red-200 bg-red-50/15'
                          : isExhausted
                            ? 'border-amber-300 bg-amber-50/25'
                            : 'border-neutral-200'
                      }`}
                    >
                      {/* Thumbnail + Full SKU + Full Title (+ Mobile Price) */}
                      <div className="flex items-start lg:items-center gap-3.5 lg:flex-1 lg:min-w-0">
                        <img
                          src={p.images[0] || cat?.coverImage || '/images/montura-charra.jpg'}
                          alt={p.nameEs}
                          className={`w-16 h-16 lg:w-14 lg:h-14 object-contain bg-white border border-neutral-100 p-1 shrink-0 ${
                            isSold || isExhausted ? 'grayscale opacity-50' : ''
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-mono text-neutral-500">{p.sku}</span>
                            {cat && (
                              <span className="hidden lg:inline text-[11px] text-neutral-400">
                                · {cat.nameEs}
                              </span>
                            )}
                            {isSold && (
                              <span className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase bg-red-600 text-white">
                                Vendido
                              </span>
                            )}
                            {isExhausted && (
                              <span className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase bg-amber-600 text-white">
                                Agotado (sin opciones)
                              </span>
                            )}
                          </div>
                          <h3 className="mt-0.5 text-[15px] lg:text-sm font-bold text-neutral-950 leading-snug">
                            {p.nameEs}
                          </h3>
                          <p
                            className={`mt-1 lg:hidden text-sm font-extrabold ${
                              isSold ? 'line-through text-neutral-400' : 'text-neutral-950'
                            }`}
                          >
                            {formatPrice(p, 'es')}
                          </p>
                        </div>
                      </div>

                      {/* Desktop Price Column */}
                      <p
                        className={`hidden lg:block w-32 text-right text-sm font-extrabold shrink-0 ${
                          isSold ? 'line-through text-neutral-400' : 'text-neutral-950'
                        }`}
                      >
                        {formatPrice(p, 'es')}
                      </p>

                      {/* Controls: Generous status width so "Última pieza" never clips even at 360px */}
                      <div className="grid grid-cols-[minmax(0,1.45fr)_auto_auto] lg:flex lg:items-center gap-2 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-neutral-100 items-stretch shrink-0">
                        <select
                          aria-label={`Estado de ${p.nameEs}`}
                          value={p.status}
                          onChange={(e) =>
                            handleInlineStatusChange(p, e.target.value as ProductStatus)
                          }
                          className={`w-full min-w-0 lg:w-36 h-full px-2.5 sm:px-3 py-2.5 lg:py-2 text-xs font-bold border cursor-pointer ${statusSelectStyle(
                            p.status
                          )}`}
                        >
                          <option value="available" className="bg-white text-neutral-950">
                            Disponible
                          </option>
                          <option value="last_one" className="bg-white text-neutral-950">
                            Última pieza
                          </option>
                          <option value="custom_order" className="bg-white text-neutral-950">
                            Sobre pedido
                          </option>
                          <option value="sold" className="bg-white text-neutral-950">
                            Vendido
                          </option>
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            openProductModal(
                              {
                                ...p,
                                specs: p.specs.map((s) => ({ ...s })),
                                images: [...p.images],
                                variations: {
                                  itemType: p.variations?.itemType || p.subCategory || '',
                                  material: p.variations?.material || '',
                                  width: p.variations?.width || '',
                                  picturedFinish: p.variations?.picturedFinish || '',
                                  sizes: (p.variations?.sizes || []).map((s) => ({ ...s })),
                                  colors: (p.variations?.colors || []).map((c) => ({ ...c })),
                                },
                              },
                              { showEnglish: Boolean(p.nameEn || p.descriptionEn) }
                            )
                          }
                          className="py-2.5 lg:py-2 px-3 sm:px-4 text-xs font-bold bg-white border border-neutral-300 hover:border-neutral-950 text-neutral-950 inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-colors"
                        >
                          Editar
                        </button>

                        {/* ••• Secondary Actions Menu (Duplicar, Copiar link FB, Eliminar) */}
                        <div className="relative">
                          <button
                            type="button"
                            aria-label={`Más acciones para ${p.nameEs}`}
                            aria-expanded={menuOpen}
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId(menuOpen ? null : p.id);
                            }}
                            className="h-full px-2.5 sm:px-3 py-2.5 lg:py-2 bg-white border border-neutral-300 hover:border-neutral-950 text-neutral-700 inline-flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {menuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className={`absolute right-0 w-48 bg-white border border-neutral-200 shadow-xl z-20 py-1 text-left animate-modal-in ${
                                openDownward ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleDuplicateProduct(p)}
                                className="w-full px-3.5 py-2.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer"
                              >
                                <CopyPlus className="w-3.5 h-3.5 text-neutral-600" />
                                <span>Duplicar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyProductLink(p)}
                                className="w-full px-3.5 py-2.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer"
                              >
                                {copiedId === p.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-neutral-600" />
                                )}
                                <span>Copiar link FB</span>
                              </button>
                              <div className="my-1 border-t border-neutral-100" />
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p)}
                                className="w-full px-3.5 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {visibleProducts.length > adminVisibleLimit && (
                  <div className="pt-3 text-center">
                    <button
                      type="button"
                      onClick={() => setAdminVisibleLimit((n) => n + 30)}
                      className="px-6 py-2.5 bg-white border border-neutral-950 text-neutral-950 hover:bg-neutral-950 hover:text-white text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Ver más ({visibleProducts.length - adminVisibleLimit} restantes)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: GESTOR DE CATEGORÍAS DINÁMICAS ==================== */}
        {tab === 'categorias' && (
          <div className="space-y-5">
            <form
              onSubmit={handleAddCategory}
              className="bg-white border border-neutral-200 p-5 space-y-4"
            >
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider">
                  Agregar nueva categoría
                </h2>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Crea, renombra, reordena u oculta categorías. Los cambios se reflejan al instante
                  en el menú y catálogo.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={newCatNameEs}
                  onChange={(e) => setNewCatNameEs(e.target.value)}
                  placeholder="Nombre en Español (ej. Sogas)"
                  className="p-2.5 text-sm border border-neutral-300 focus:outline-none focus:border-neutral-950"
                />
                <input
                  type="text"
                  maxLength={60}
                  value={newCatNameEn}
                  onChange={(e) => setNewCatNameEn(e.target.value)}
                  placeholder="Nombre en Inglés (ej. Ropes)"
                  className="p-2.5 text-sm border border-neutral-300 focus:outline-none focus:border-neutral-950"
                />
                <select
                  value={newCatGroup}
                  onChange={(e) => setNewCatGroup(e.target.value as 'caballo' | 'perros')}
                  className="p-2.5 text-sm border border-neutral-300 bg-white"
                >
                  <option value="caballo">Grupo: Caballo (Solo Adulto)</option>
                  <option value="perros">Grupo: Accesorios para Perros</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={savingCategory}
                className="px-6 py-2.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                <span>{savingCategory ? 'Creando...' : 'Crear categoría'}</span>
              </button>
            </form>

            <div className="bg-white border border-neutral-200 divide-y divide-neutral-200">
              {sortedCategories.map((cat, idx) => {
                const count = products.filter((p) => p.categoryId === cat.id).length;
                const isEditing = editingCatId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      !cat.visible ? 'bg-neutral-50 opacity-70' : ''
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                        <input
                          type="text"
                          value={editCatNameEs}
                          onChange={(e) => setEditCatNameEs(e.target.value)}
                          placeholder="Español"
                          className="p-2 text-sm border border-neutral-950 bg-white"
                        />
                        <input
                          type="text"
                          value={editCatNameEn}
                          onChange={(e) => setEditCatNameEn(e.target.value)}
                          placeholder="English"
                          className="p-2 text-sm border border-neutral-300 bg-white"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveCategoryRename(cat)}
                            className="px-3 py-2 bg-neutral-950 text-white text-xs font-bold uppercase cursor-pointer"
                          >
                            Guardar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatId(null)}
                            className="px-3 py-2 border border-neutral-300 text-xs font-bold cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold tabular-nums text-neutral-500">#{idx + 1}</span>
                          <span className="text-sm font-bold text-neutral-950">{cat.nameEs}</span>
                          <span className="text-xs text-neutral-500">/ {cat.nameEn}</span>
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-neutral-100 text-neutral-700">
                            {count} {count === 1 ? 'artículo' : 'artículos'}
                          </span>
                          {!cat.visible && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-900 uppercase">
                              Oculta
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {!isEditing && (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleReorderCategory(idx, -1)}
                          className="p-2 border border-neutral-300 hover:border-neutral-950 disabled:opacity-30 cursor-pointer"
                          title="Subir"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sortedCategories.length - 1}
                          onClick={() => handleReorderCategory(idx, 1)}
                          className="p-2 border border-neutral-300 hover:border-neutral-950 disabled:opacity-30 cursor-pointer"
                          title="Bajar"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setEditCatNameEs(cat.nameEs);
                            setEditCatNameEn(cat.nameEn);
                          }}
                          className="px-2.5 py-2 border border-neutral-300 hover:border-neutral-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Renombrar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleCategoryVisible(cat)}
                          className={`px-2.5 py-2 border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                            cat.visible
                              ? 'border-neutral-300 text-neutral-700 hover:border-neutral-950'
                              : 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          }`}
                        >
                          {cat.visible ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Ocultar</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>Mostrar</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: ESTUDIO QR ==================== */}
        {tab === 'qr' && (
          <QrStudio products={products} categories={sortedCategories} settings={settings} />
        )}

        {/* ==================== TAB 4: PORTADA, GALERÍA & RESEÑAS ==================== */}
        {tab === 'contenido' && (
          <div className="space-y-6">
            {/* Hero Slideshow Manager */}
            <section className="bg-white border border-neutral-200 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold uppercase tracking-wider">
                    Fotos de Portada Principal ({settings.heroImages?.length || 0})
                  </h2>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Elige las fotos de portada. Cambian automáticamente cada 12 segundos en la
                    pantalla principal (recomendado formato horizontal).
                  </p>
                </div>
                <label className="px-4 py-2.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 hover:bg-neutral-800 cursor-pointer shrink-0">
                  <Camera className="w-4 h-4" />
                  <span>{uploadingHero ? 'Subiendo...' : 'Agregar foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingHero}
                    className="hidden"
                    onChange={(e) => handleAddHeroPhoto(e.target.files)}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {(settings.heroImages || []).map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl.slice(0, 24)}-${idx}`}
                    className="relative border border-neutral-200 bg-neutral-950"
                  >
                    <img
                      src={imgUrl}
                      alt={`Portada ${idx + 1}`}
                      className="w-full aspect-video object-cover"
                    />
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 text-[10px] font-bold bg-black/75 text-white">
                      Foto #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveHeroPhoto(idx)}
                      className="absolute top-2 right-2 p-1.5 bg-black/75 text-white hover:bg-red-600 cursor-pointer"
                      title="Quitar de la portada"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Horse Gallery Manager */}
            <section className="bg-white border border-neutral-200 p-5 space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider">
                Galería de Caballos ({gallery.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-neutral-600 mb-1">
                    Descripción corta de la foto
                  </label>
                  <input
                    type="text"
                    value={newGalleryCaption}
                    onChange={(e) => setNewGalleryCaption(e.target.value)}
                    placeholder="Ej. Caballo con montura charra negra en Provo"
                    className="w-full p-2.5 text-sm border border-neutral-300 focus:outline-none focus:border-neutral-950"
                  />
                </div>
                <label className="w-full py-2.5 px-4 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-neutral-800 cursor-pointer">
                  <Camera className="w-4 h-4" />
                  <span>{uploadingGallery ? 'Subiendo...' : 'Subir foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingGallery}
                    onChange={(e) => handleAddGalleryPhoto(e.target.files)}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                {gallery.map((g) => (
                  <div key={g.id} className="relative border border-neutral-200 bg-neutral-50">
                    <img
                      src={g.imageUrl}
                      alt={g.captionEs}
                      className="w-full aspect-[4/3] object-cover"
                    />
                    <p className="p-2 text-xs text-neutral-700 line-clamp-2">{g.captionEs}</p>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteGalleryPhoto(g.id);
                          await onRefreshData();
                          showToast('Foto eliminada');
                        } catch (err) {
                          alert(err instanceof Error ? err.message : 'No se pudo eliminar la foto.');
                        }
                      }}
                      className="absolute top-2 right-2 p-1.5 bg-black/75 text-white hover:bg-red-600 cursor-pointer"
                      title="Eliminar foto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Customer Reviews Manager */}
            <section className="bg-white border border-neutral-200 p-5 space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider">
                Opiniones de Clientes ({reviews.length})
              </h2>

              <form
                onSubmit={handleAddReview}
                className="p-4 bg-neutral-50 border border-neutral-200 space-y-3"
              >
                <p className="text-xs font-extrabold uppercase text-neutral-700">
                  + Agregar opinión de cliente
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                    placeholder="Nombre del cliente"
                    className="p-2.5 text-sm bg-white border border-neutral-300"
                  />
                  <input
                    type="text"
                    value={revLocation}
                    onChange={(e) => setRevLocation(e.target.value)}
                    placeholder="Ciudad / Estado (ej. Provo, UT)"
                    className="p-2.5 text-sm bg-white border border-neutral-300"
                  />
                  <input
                    type="text"
                    value={revProduct}
                    onChange={(e) => setRevProduct(e.target.value)}
                    placeholder="Artículo comprado (ej. Montura charra)"
                    className="p-2.5 text-sm bg-white border border-neutral-300"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  maxLength={600}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Escribe el comentario del cliente..."
                  className="w-full p-2.5 text-sm bg-white border border-neutral-300"
                />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRevRating(n)}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            n <= revRating ? 'fill-neutral-950 text-neutral-950' : 'text-neutral-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={savingReview}
                    className="px-5 py-2.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
                  >
                    {savingReview ? 'Publicando...' : 'Publicar'}
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {reviews.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 border border-neutral-200 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold">
                        {r.customerName}{' '}
                        <span className="font-normal text-neutral-500">· {r.location}</span>
                      </p>
                      <p className="text-xs text-neutral-500">{r.productBoughtEs}</p>
                      <p className="mt-1 text-sm text-neutral-700">“{r.commentEs}”</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteReview(r.id);
                          await onRefreshData();
                          showToast('Opinión eliminada');
                        } catch (err) {
                          alert(err instanceof Error ? err.message : 'No se pudo eliminar la opinión.');
                        }
                      }}
                      className="p-2 text-neutral-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ==================== TAB 5: AJUSTES DEL NEGOCIO ==================== */}
        {tab === 'ajustes' && (
          <div className="space-y-6">
            <form onSubmit={handleSaveSettings} noValidate className="space-y-6">
              <div className="bg-white border border-neutral-200 p-5 space-y-4">
                <h2 className="text-sm font-extrabold uppercase tracking-wider">
                  Datos del negocio, teléfono y logotipo
                </h2>

                {settingsError && (
                  <div
                    role="alert"
                    className="p-3 bg-red-50 border border-red-300 text-xs font-bold text-red-700 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{settingsError}</span>
                  </div>
                )}

                <div className="p-4 bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider">
                      Logotipo principal
                    </p>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      El logotipo actual del caballo está activo en el encabezado y en el Estudio
                      QR. Sube otra imagen aquí si deseas reemplazarlo.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="px-4 py-2.5 bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-neutral-800">
                      Cambiar logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadLogo(e.target.files)}
                      />
                    </label>
                    {settingsDraft.customLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setSettingsDraft({ ...settingsDraft, customLogoUrl: '' })}
                        className="px-3 py-2.5 border border-neutral-300 text-xs font-bold hover:bg-neutral-100 cursor-pointer"
                      >
                        Restablecer
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-neutral-600 mb-1">
                      Nombre del negocio
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.businessName}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, businessName: e.target.value })
                      }
                      className="w-full p-2.5 text-sm border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-neutral-600 mb-1">
                      Dominio (.com)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.domain}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, domain: e.target.value })}
                      className="w-full p-2.5 text-sm border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-neutral-600 mb-1">
                      Teléfono visible
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.phoneDisplay}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, phoneDisplay: e.target.value })
                      }
                      className="w-full p-2.5 text-sm border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-neutral-600 mb-1">
                      Teléfono para WhatsApp / Llamadas (con 1)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.phoneRaw}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, phoneRaw: e.target.value })
                      }
                      className="w-full p-2.5 text-sm border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-neutral-600 mb-1">
                      Enlace de Facebook (opcional)
                    </label>
                    <input
                      type="url"
                      value={settingsDraft.facebookUrl}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, facebookUrl: e.target.value })
                      }
                      placeholder="https://facebook.com/elcompasalo"
                      className="w-full p-2.5 text-sm border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-neutral-600 mb-1">
                      Enlace de Instagram (opcional)
                    </label>
                    <input
                      type="url"
                      value={settingsDraft.instagramUrl}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, instagramUrl: e.target.value })
                      }
                      placeholder="https://instagram.com/elcompasalo"
                      className="w-full p-2.5 text-sm border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-neutral-600 mb-1">
                      Enlace de TikTok (opcional)
                    </label>
                    <input
                      type="url"
                      value={settingsDraft.tiktokUrl}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, tiktokUrl: e.target.value })
                      }
                      placeholder="https://tiktok.com/@elcompasalo"
                      className="w-full p-2.5 text-sm border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-neutral-600 mb-1">
                      Correo electrónico público (opcional)
                    </label>
                    <input
                      type="email"
                      maxLength={120}
                      value={settingsDraft.email}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, email: e.target.value })
                      }
                      placeholder="contacto@elcompasalo.com"
                      className="w-full p-2.5 text-sm border border-neutral-300"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full sm:w-auto px-7 py-3.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-widest inline-flex items-center justify-center gap-2 hover:bg-neutral-800 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingSettings ? 'Guardando...' : 'Guardar ajustes'}</span>
                </button>
              </div>
            </form>

            {!isCloudConfigured && (
              <div className="bg-white border border-neutral-200 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider">
                    Restaurar catálogo de prueba (Solo modo local)
                  </p>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Vuelve a cargar los artículos, categorías, fotos y reseñas iniciales de prueba
                    en este navegador.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('¿Restaurar todos los datos de prueba locales?')) return;
                    resetLocalDemoData();
                    await onRefreshData();
                    showToast('Datos de prueba restaurados');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-neutral-300 text-xs font-bold hover:bg-neutral-100 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restaurar Demo</span>
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== STREAMLINED ADD / EDIT PRODUCT MODAL ==================== */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full max-w-2xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#0a0a0a] text-white px-5 py-4 flex items-center justify-between shrink-0">
              <h2 className="text-sm font-extrabold uppercase tracking-wider">
                {products.some((p) => p.id === editingProduct.id)
                  ? 'Editar artículo'
                  : isDuplicateDraft
                    ? 'Duplicar artículo (borrador)'
                    : 'Agregar producto'}
              </h2>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={closeProductModal}
                className="p-1.5 text-neutral-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              ref={modalBodyRef}
              onSubmit={handleSaveProductForm}
              className="flex-1 overflow-y-auto p-5 space-y-5"
            >
              {isDuplicateDraft && (
                <div className="p-3 bg-neutral-100 border border-neutral-300 text-xs text-neutral-800">
                  <strong>Borrador sin guardar:</strong> revisa el nombre, código y precio. Si
                  presionas <strong>Cancelar</strong>, no se publicará nada en el catálogo.
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-300 text-xs font-bold text-red-700 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* 1. Photos + Reorder + "Portada" */}
              <div className="space-y-3">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-800">
                  1. Fotos del artículo
                </label>

                <label className="w-full py-4 px-4 border-2 border-dashed border-neutral-400 hover:border-neutral-950 bg-neutral-50 flex flex-col items-center justify-center gap-1.5 cursor-pointer text-center transition-colors">
                  <Camera className="w-6 h-6 text-neutral-800" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-900">
                    {uploadingPhoto
                      ? 'Optimizando y subiendo fotos...'
                      : 'Tomar foto o elegir de tu galería'}
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    Puedes elegir varias fotos a la vez (se comprimen automáticamente).
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingPhoto}
                    className="hidden"
                    onChange={(e) => handleUploadProductPhotos(e.target.files)}
                  />
                </label>

                {editingProduct.images.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {editingProduct.images.map((img, idx) => (
                      <div
                        key={`${img.slice(0, 30)}-${idx}`}
                        className={`relative border bg-white p-2 flex flex-col gap-2 ${
                          idx === 0
                            ? 'border-neutral-950 ring-1 ring-neutral-950'
                            : 'border-neutral-300'
                        }`}
                      >
                        <div className="relative aspect-square bg-white overflow-hidden">
                          <img
                            src={img}
                            alt={`Foto del artículo ${idx + 1}`}
                            className="w-full h-full object-contain"
                          />
                          {idx === 0 && (
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 text-[10px] font-extrabold uppercase bg-neutral-950 text-white">
                              Portada
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label="Eliminar foto"
                            onClick={() =>
                              setEditingProduct({
                                ...editingProduct,
                                images: editingProduct.images.filter((_, i) => i !== idx),
                              })
                            }
                            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center cursor-pointer hover:bg-red-700"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveProductPhoto(idx, idx - 1)}
                              className="p-1.5 border border-neutral-300 hover:border-neutral-950 disabled:opacity-30 cursor-pointer"
                              title="Mover a la izquierda"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === editingProduct.images.length - 1}
                              onClick={() => moveProductPhoto(idx, idx + 1)}
                              className="p-1.5 border border-neutral-300 hover:border-neutral-950 disabled:opacity-30 cursor-pointer"
                              title="Mover a la derecha"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>

                          {idx > 0 ? (
                            <button
                              type="button"
                              onClick={() => makeMainPhoto(idx)}
                              title="Usar como foto de portada"
                              className="flex-1 py-1.5 px-2 bg-neutral-950 text-white text-[10px] font-bold uppercase tracking-wider hover:bg-neutral-800 cursor-pointer"
                            >
                              Portada
                            </button>
                          ) : (
                            <span className="text-[10px] font-bold text-neutral-500 px-1">
                              #1
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Core Fields (Category, Unique SKU, Name, Subtitle, Price, Status) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700 mb-1">
                    Categoría *
                  </label>
                  <select
                    value={editingProduct.categoryId}
                    onChange={(e) => handleProductCategoryChange(e.target.value as CategoryId)}
                    className="w-full p-2.5 text-sm border border-neutral-300 bg-white"
                  >
                    {sortedCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameEs}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700 mb-1">
                    Código / SKU *
                  </label>
                  <input
                    ref={skuInputRef}
                    type="text"
                    required
                    maxLength={32}
                    value={editingProduct.sku}
                    onChange={(e) => {
                      setSkuManuallyEdited(true);
                      setFormError('');
                      setEditingProduct({ ...editingProduct, sku: e.target.value });
                    }}
                    placeholder="Ej. ECS-M003"
                    className="w-full p-2.5 text-sm border border-neutral-300 font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700 mb-1">
                    Nombre del artículo *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={editingProduct.nameEs}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, nameEs: e.target.value })
                    }
                    placeholder={
                      editingIsDog
                        ? 'Ej. Collar de piel cincelada'
                        : 'Ej. 15″ · Montura charra bicolor'
                    }
                    className="w-full p-2.5 text-sm border border-neutral-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700 mb-1">
                    Subtítulo corto (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={editingProduct.subtitleEs || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, subtitleEs: e.target.value })
                    }
                    placeholder={
                      editingIsDog
                        ? 'Ej. Ch · M · G · XL'
                        : 'Ej. Caoba y miel / Grabado plateado'
                    }
                    className="w-full p-2.5 text-sm border border-neutral-300"
                  />
                </div>
              </div>

              <div className="p-4 bg-neutral-50 border border-neutral-200 space-y-3">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-neutral-800">
                  Precio (USD)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['exact', 'Precio exacto'],
                      ['from', 'Desde $...'],
                      ['quote', 'Consultar precio'],
                    ] as [PriceMode, string][]
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setEditingProduct({ ...editingProduct, priceMode: mode })}
                      className={`py-2 px-2 text-xs font-bold border cursor-pointer ${
                        editingProduct.priceMode === mode
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-white text-neutral-700 border-neutral-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {editingProduct.priceMode !== 'quote' && (
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editingProduct.priceUsd ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        priceUsd: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="Ej. 1250"
                    className="w-full p-2.5 text-base font-bold bg-white border border-neutral-300"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase text-neutral-700 mb-1">
                    Estado
                  </label>
                  <select
                    value={editingProduct.status}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        status: e.target.value as ProductStatus,
                      })
                    }
                    className="w-full p-2.5 text-sm border border-neutral-300 bg-white font-semibold"
                  >
                    <option value="available">Disponible</option>
                    <option value="last_one">Última pieza</option>
                    <option value="custom_order">Sobre pedido</option>
                    <option value="sold">Vendido</option>
                  </select>
                </div>

                <div className="flex flex-col justify-center gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.featured}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, featured: e.target.checked })
                      }
                      className="w-4 h-4 accent-neutral-950"
                    />
                    <span>Mostrar en Destacados</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct.customizable)}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, customizable: e.target.checked })
                      }
                      className="w-4 h-4 accent-neutral-950"
                    />
                    <span>Esta pieza se hace sobre pedido</span>
                  </label>
                </div>
              </div>

              {/* 3. Required Description BEFORE optional variations */}
              <div>
                <label className="block text-xs font-bold uppercase text-neutral-700 mb-1">
                  Descripción detallada *
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={2000}
                  value={editingProduct.descriptionEs}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, descriptionEs: e.target.value })
                  }
                  placeholder="Describe el material, medida, detalles y colores disponibles..."
                  className="w-full p-2.5 text-sm border border-neutral-300"
                />
              </div>

              {/* 4. Optional Variations (Sizes + Optional Neck Range, Colors/Finishes, Type, Material) */}
              <div className="p-4 bg-neutral-50 border border-neutral-200 space-y-4">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-neutral-900">
                    Opciones / Variaciones (Opcional)
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Los clientes podrán elegir medida o acabado antes de mandar WhatsApp. Toca un
                    chip para cambiar entre Disponible y Agotado.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                      Material
                    </label>
                    <input
                      type="text"
                      value={editingProduct.variations?.material || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          variations: {
                            ...(editingProduct.variations || {}),
                            material: e.target.value,
                          },
                        })
                      }
                      placeholder="Ej. Piel cincelada / Piel negra mate"
                      className="w-full p-2 text-xs bg-white border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                      Acabado mostrado en la foto
                    </label>
                    <input
                      type="text"
                      value={editingProduct.variations?.picturedFinish || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          variations: {
                            ...(editingProduct.variations || {}),
                            picturedFinish: e.target.value,
                          },
                        })
                      }
                      placeholder="Ej. Negro / Plata"
                      className="w-full p-2 text-xs bg-white border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                      Tipo (ej. Collar / Correa / Pechera)
                    </label>
                    <input
                      type="text"
                      value={editingProduct.variations?.itemType || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          variations: {
                            ...(editingProduct.variations || {}),
                            itemType: e.target.value,
                          },
                        })
                      }
                      placeholder="Collar / Correa / Leash / Pechera"
                      className="w-full p-2 text-xs bg-white border border-neutral-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                      Ancho (opcional)
                    </label>
                    <input
                      type="text"
                      value={editingProduct.variations?.width || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          variations: {
                            ...(editingProduct.variations || {}),
                            width: e.target.value,
                          },
                        })
                      }
                      placeholder="Ej. 1½″"
                      className="w-full p-2 text-xs bg-white border border-neutral-300"
                    />
                  </div>
                </div>

                {/* Sizes + Optional Collar Neck Measurement Range (inches & cm) */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase text-neutral-700">
                    Tallas / Medidas
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
                    <input
                      type="text"
                      value={newSizeInput}
                      onChange={(e) => setNewSizeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addVariationOption('sizes', newSizeInput, newSizeMeasurementInput);
                          setNewSizeInput('');
                          setNewSizeMeasurementInput('');
                        }
                      }}
                      placeholder={
                        editingIsDog
                          ? 'Talla (ej. Ch, M, G, XL)'
                          : 'Medida (ej. 15″, 15½″, 16″)'
                      }
                      className="p-2 text-xs bg-white border border-neutral-300"
                    />
                    <input
                      type="text"
                      value={newSizeMeasurementInput}
                      onChange={(e) => setNewSizeMeasurementInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addVariationOption('sizes', newSizeInput, newSizeMeasurementInput);
                          setNewSizeInput('');
                          setNewSizeMeasurementInput('');
                        }
                      }}
                      placeholder="Rango cuello opcional (18–22″ / 46–56 cm)"
                      className="p-2 text-xs bg-white border border-neutral-300"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        addVariationOption('sizes', newSizeInput, newSizeMeasurementInput);
                        setNewSizeInput('');
                        setNewSizeMeasurementInput('');
                      }}
                      className="px-3 py-2 bg-neutral-950 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      + Talla
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(editingProduct.variations?.sizes || []).map(
                      (opt: ProductVariantOption, idx: number) => (
                        <span
                          key={`${opt.label}-${idx}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold border ${
                            opt.available
                              ? 'bg-white border-neutral-950 text-neutral-950'
                              : 'bg-neutral-200 border-neutral-300 text-neutral-500 line-through'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleVariationAvailability('sizes', idx)}
                            className="cursor-pointer text-left"
                          >
                            <span>{opt.label}</span>
                            {opt.measurement && (
                              <span className="ml-1 text-[10px] font-normal text-neutral-500">
                                ({opt.measurement})
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeVariationOption('sizes', idx)}
                            className="text-neutral-400 hover:text-red-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )
                    )}
                  </div>
                </div>

                {/* Colors / Finishes */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase text-neutral-700">
                    Colores / Acabados
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newColorInput}
                      onChange={(e) => setNewColorInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addVariationOption('colors', newColorInput);
                          setNewColorInput('');
                        }
                      }}
                      placeholder="Ej. Negro / Plata, Café Oscuro"
                      className="flex-1 p-2 text-xs bg-white border border-neutral-300"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        addVariationOption('colors', newColorInput);
                        setNewColorInput('');
                      }}
                      className="px-3 py-2 bg-neutral-950 text-white text-xs font-bold cursor-pointer"
                    >
                      + Color
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(editingProduct.variations?.colors || []).map(
                      (opt: ProductVariantOption, idx: number) => (
                        <span
                          key={`${opt.label}-${idx}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold border ${
                            opt.available
                              ? 'bg-white border-neutral-950 text-neutral-950'
                              : 'bg-neutral-200 border-neutral-300 text-neutral-500 line-through'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleVariationAvailability('colors', idx)}
                            className="cursor-pointer"
                          >
                            {opt.label}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeVariationOption('colors', idx)}
                            className="text-neutral-400 hover:text-red-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* 5. Optional Technical Specs — COLLAPSED BY DEFAULT */}
              <div className="border border-neutral-200">
                <button
                  type="button"
                  onClick={() => setShowSpecsEditor((v) => !v)}
                  aria-expanded={showSpecsEditor}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-neutral-800 hover:bg-neutral-50 cursor-pointer"
                >
                  <span>
                    Especificaciones técnicas (opcional ·{' '}
                    {editingProduct.specs.filter((s) => s.labelEs && s.valueEs).length})
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${showSpecsEditor ? 'rotate-180' : ''}`}
                  />
                </button>

                {showSpecsEditor && (
                  <div className="px-4 pb-4 pt-2 border-t border-neutral-200 space-y-2.5">
                    {editingProduct.specs.map((spec, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={spec.labelEs}
                          onChange={(e) => {
                            const next = [...editingProduct.specs];
                            next[idx] = {
                              ...next[idx],
                              labelEs: e.target.value,
                              labelEn: e.target.value,
                            };
                            setEditingProduct({ ...editingProduct, specs: next });
                          }}
                          placeholder="Ej. Material"
                          className="col-span-5 p-2 text-xs border border-neutral-300"
                        />
                        <input
                          type="text"
                          value={spec.valueEs}
                          onChange={(e) => {
                            const next = [...editingProduct.specs];
                            next[idx] = {
                              ...next[idx],
                              valueEs: e.target.value,
                              valueEn: e.target.value,
                            };
                            setEditingProduct({ ...editingProduct, specs: next });
                          }}
                          placeholder="Ej. Piel vaqueta"
                          className="col-span-6 p-2 text-xs border border-neutral-300"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              specs: editingProduct.specs.filter((_, i) => i !== idx),
                            })
                          }
                          className="col-span-1 p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProduct({
                          ...editingProduct,
                          specs: [...editingProduct.specs, { ...EMPTY_SPEC }],
                        })
                      }
                      className="text-xs font-bold text-neutral-950 underline cursor-pointer"
                    >
                      + Agregar fila
                    </button>
                  </div>
                )}
              </div>

              {/* 6. Optional English Translation — COLLAPSED BY DEFAULT */}
              <div className="border border-neutral-200">
                <button
                  type="button"
                  onClick={() => setShowEnglishFields((v) => !v)}
                  aria-expanded={showEnglishFields}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  <span>Traducción en inglés (opcional)</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${showEnglishFields ? 'rotate-180' : ''}`}
                  />
                </button>
                {showEnglishFields && (
                  <div className="px-4 pb-4 pt-2 border-t border-neutral-200 space-y-3 bg-neutral-50">
                    <input
                      type="text"
                      value={editingProduct.nameEn || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, nameEn: e.target.value })
                      }
                      placeholder="Product name in English"
                      className="w-full p-2.5 text-sm bg-white border border-neutral-300"
                    />
                    <input
                      type="text"
                      value={editingProduct.subtitleEn || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, subtitleEn: e.target.value })
                      }
                      placeholder="Short subtitle in English"
                      className="w-full p-2.5 text-sm bg-white border border-neutral-300"
                    />
                    <textarea
                      rows={2}
                      value={editingProduct.descriptionEn || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, descriptionEn: e.target.value })
                      }
                      placeholder="English description (defaults to Spanish if blank)"
                      className="w-full p-2.5 text-sm bg-white border border-neutral-300"
                    />
                  </div>
                )}
              </div>

              {/* Form Submit */}
              <div className="pt-3 border-t border-neutral-200 flex gap-3">
                <button
                  type="button"
                  onClick={closeProductModal}
                  className="flex-1 py-3.5 border border-neutral-300 text-xs font-bold uppercase tracking-wider hover:bg-neutral-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || uploadingPhoto}
                  className="flex-2 py-3.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-widest hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
                >
                  {savingProduct ? 'Guardando...' : 'Guardar y publicar'}
                </button>
              </div>
            </form>

            {/* Exhausted-Variations Decision Prompt (Marcar vendido / Sobre pedido / Revisar opciones) */}
            {exhaustedPrompt && (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="exhausted-prompt-title"
                className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
              >
                <div className="w-full max-w-sm bg-white border border-neutral-950 shadow-2xl p-5 sm:p-6 space-y-4 animate-modal-in">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-1.5">
                      <h3
                        id="exhausted-prompt-title"
                        className="text-sm font-extrabold uppercase tracking-wider text-neutral-950"
                      >
                        No quedan opciones disponibles
                      </h3>
                      <p className="text-xs text-neutral-700 leading-relaxed">
                        {exhaustedPrompt.sizesExhausted && exhaustedPrompt.colorsExhausted
                          ? 'Todas las tallas y colores/acabados están marcados como agotados, pero el artículo sigue marcado en existencia.'
                          : exhaustedPrompt.sizesExhausted
                            ? 'Todas las opciones de talla están marcadas como agotadas, pero el artículo sigue marcado en existencia.'
                            : 'Todas las opciones de color/acabado están marcadas como agotadas, pero el artículo sigue marcado en existencia.'}{' '}
                        ¿Cómo deseas guardarlo?
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={savingProduct}
                      onClick={() => commitSaveProduct({ ...editingProduct, status: 'sold' })}
                      className="w-full py-3 px-4 bg-[#0a0a0a] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
                    >
                      Marcar vendido
                    </button>
                    <button
                      type="button"
                      disabled={savingProduct}
                      onClick={() =>
                        commitSaveProduct({ ...editingProduct, status: 'custom_order' })
                      }
                      className="w-full py-3 px-4 bg-white border border-neutral-950 text-neutral-950 text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-100 cursor-pointer disabled:opacity-60"
                    >
                      Sobre pedido
                    </button>
                    <button
                      type="button"
                      disabled={savingProduct}
                      onClick={() => setExhaustedPrompt(null)}
                      className="w-full py-2.5 px-4 border border-neutral-300 text-neutral-700 text-xs font-bold hover:bg-neutral-50 cursor-pointer"
                    >
                      Revisar opciones
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
