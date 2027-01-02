import React, { useEffect } from 'react';
import { CalendarClock, Mail, MapPin, MessageCircle, MessageSquare, Phone, Truck, X } from 'lucide-react';
import { getT } from '../i18n/translations';
import { Language, Product, SiteSettings } from '../types';
import {
  buildCustomOrderMessage,
  buildGeneralWhatsAppMessage,
  buildProductInquiryMessage,
  buildSmsHref,
  buildTelHref,
  buildWhatsAppHref,
  formatPrice,
  SelectedVariantSummary,
} from '../utils/contact';
import {
  getCompactVariantLabel,
  getEffectiveProductAvailability,
  translateVariantValue,
} from '../utils/variants';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  settings: SiteSettings;
  context?: 'general' | 'custom_order';
  productContext?: {
    product: Product;
    selection?: SelectedVariantSummary;
  } | null;
}

export const ContactModal: React.FC<ContactModalProps> = ({
  open,
  onClose,
  lang,
  settings,
  context = 'general',
  productContext = null,
}) => {
  const t = getT(lang);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const activeProd = context === 'custom_order' ? null : productContext;

  const message = activeProd
    ? buildProductInquiryMessage(activeProd.product, lang, settings, activeProd.selection)
    : context === 'custom_order'
      ? buildCustomOrderMessage(lang)
      : buildGeneralWhatsAppMessage(lang);

  const selectionSummaryParts: string[] = [];
  if (activeProd?.selection?.unavailableSize) {
    const label = getCompactVariantLabel(activeProd.selection.unavailableSize, lang);
    const reasonText =
      activeProd.selection.unavailableSizeReason === 'missing'
        ? lang === 'es'
          ? 'no disponible'
          : 'unavailable'
        : t.variantSoldOut;
    selectionSummaryParts.push(`${label} (${reasonText})`);
  } else if (activeProd?.selection?.size) {
    selectionSummaryParts.push(getCompactVariantLabel(activeProd.selection.size, lang));
  }
  if (activeProd?.selection?.unavailableColor) {
    const label = translateVariantValue(activeProd.selection.unavailableColor, lang);
    const reasonText =
      activeProd.selection.unavailableColorReason === 'missing'
        ? lang === 'es'
          ? 'no disponible'
          : 'unavailable'
        : t.variantSoldOut;
    selectionSummaryParts.push(`${label} (${reasonText})`);
  } else if (activeProd?.selection?.color) {
    selectionSummaryParts.push(translateVariantValue(activeProd.selection.color, lang));
  }

  const effectiveProdAvail = activeProd
    ? getEffectiveProductAvailability(activeProd.product)
    : null;
  const isProdSold = effectiveProdAvail === 'sold';
  const isProdExhausted = effectiveProdAvail === 'variants_exhausted';
  const hasUnavailableVar = Boolean(
    activeProd?.selection?.unavailableSize || activeProd?.selection?.unavailableColor
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-modal-title"
        className="w-full max-w-md bg-[#0e0e0e] text-white border border-white/15 shadow-2xl overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-white/10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              {activeProd
                ? activeProd.product.sku
                : context === 'custom_order'
                  ? t.customOrdersEyebrow
                  : settings.businessName}
            </p>
            <h2
              id="contact-modal-title"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-white"
            >
              {activeProd
                ? isProdSold || isProdExhausted || hasUnavailableVar
                  ? t.askSimilarBtn
                  : t.howToBuyTitle
                : context === 'custom_order'
                  ? t.customOrdersCta
                  : t.contactModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-1.5 -mr-1.5 text-neutral-400 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {activeProd ? (
            <div className="p-3.5 bg-white/5 border border-white/15 flex items-center gap-3">
              <img
                src={activeProd.product.images[0] || '/images/montura-charra.jpg'}
                alt={activeProd.product.nameEs}
                className="w-12 h-12 object-contain bg-white p-1 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">
                  {lang === 'en' && activeProd.product.nameEn
                    ? activeProd.product.nameEn
                    : activeProd.product.nameEs}
                </p>
                {selectionSummaryParts.length > 0 && (
                  <p className="text-[11px] text-neutral-300 mt-0.5">
                    {selectionSummaryParts.join(' · ')}
                  </p>
                )}
                <p className="text-[11px] font-semibold text-neutral-400 mt-0.5">
                  {activeProd.product.sku} ·{' '}
                  {isProdSold
                    ? t.statusSold
                    : isProdExhausted
                      ? t.variantSoldOut
                      : formatPrice(activeProd.product, lang)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-neutral-300 leading-relaxed">{t.contactModalSubtitle}</p>
          )}

          {/* Priority #1: Direct Call (clean single-line phone number even on 360px screens) */}
          <a
            href={buildTelHref(settings)}
            className="w-full flex items-center justify-between gap-3 py-4 px-4 sm:px-5 bg-white text-neutral-950 hover:bg-neutral-200 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Phone className="w-5 h-5 shrink-0" />
              <div className="text-left leading-tight min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
                  {lang === 'es' ? 'Llamada directa' : 'Direct Call'}
                </span>
                <span className="block text-lg sm:text-xl font-black tracking-wide mt-0.5 whitespace-nowrap">
                  {settings.phoneDisplay}
                </span>
              </div>
            </div>
            <span className="hidden sm:inline text-xs font-extrabold uppercase tracking-wider shrink-0">
              {t.callNow}
            </span>
          </a>

          {/* Priority #2: WhatsApp + Priority #3: SMS (carries product SKU & selection when on a product page!) */}
          <div className="grid grid-cols-2 gap-3">
            <a
              href={buildWhatsAppHref(settings, message)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-3.5 px-4 bg-[#157347] hover:bg-[#11603b] text-white text-xs font-extrabold uppercase tracking-wider transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>WhatsApp</span>
            </a>

            <a
              href={buildSmsHref(settings, message)}
              className="flex items-center justify-center gap-2 py-3.5 px-4 border border-white/20 hover:bg-white/10 text-white text-xs font-extrabold uppercase tracking-wider transition-colors"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>SMS</span>
            </a>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-neutral-300">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
              <span>{lang === 'es' ? settings.locationEs : settings.locationEn}</span>
            </div>
            <div className="flex items-center gap-2">
              <CalendarClock className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
              <span>{t.footerAppointment}</span>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
              <span>{t.footerShipping}</span>
            </div>
            {settings.email && (
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${settings.email.trim()}`}
                  className="text-neutral-200 hover:text-white underline underline-offset-2"
                >
                  {settings.email.trim()}
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
