import React, { useEffect } from 'react';
import { CalendarClock, MapPin, MessageCircle, MessageSquare, Phone, Truck, X } from 'lucide-react';
import { getT } from '../i18n/translations';
import { Language, SiteSettings } from '../types';
import {
  buildCustomOrderMessage,
  buildGeneralWhatsAppMessage,
  buildSmsHref,
  buildTelHref,
  buildWhatsAppHref,
} from '../utils/contact';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  settings: SiteSettings;
  context?: 'general' | 'custom_order';
}

export const ContactModal: React.FC<ContactModalProps> = ({
  open,
  onClose,
  lang,
  settings,
  context = 'general',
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

  const message =
    context === 'custom_order'
      ? buildCustomOrderMessage(lang)
      : buildGeneralWhatsAppMessage(lang);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#0e0e0e] text-white border border-white/15 shadow-2xl overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-white/10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              {context === 'custom_order' ? t.customOrdersEyebrow : settings.businessName}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
              {context === 'custom_order' ? t.customOrdersCta : t.contactModalTitle}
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

        {/* Body */}
        <div className="p-6 space-y-4">
          <p className="text-sm text-neutral-300 leading-relaxed">{t.contactModalSubtitle}</p>

          {/* Priority #1: Direct Call */}
          <a
            href={buildTelHref(settings)}
            className="w-full flex items-center justify-between gap-3 py-4 px-5 bg-white text-neutral-950 hover:bg-neutral-200 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 shrink-0" />
              <div className="text-left leading-tight">
                <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
                  {lang === 'es' ? 'Llamada directa' : 'Direct Call'}
                </span>
                <span className="block text-xl font-black tracking-wide mt-0.5">
                  {settings.phoneDisplay}
                </span>
              </div>
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wider">
              {lang === 'es' ? 'Llamar' : 'Call'}
            </span>
          </a>

          {/* Priority #2: WhatsApp + Priority #3: SMS */}
          <div className="grid grid-cols-2 gap-3">
            <a
              href={buildWhatsAppHref(settings, message)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-3.5 px-4 bg-[#1faa52] hover:bg-[#199446] text-white text-xs font-extrabold uppercase tracking-wider transition-colors"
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

          {/* Info strip */}
          <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-neutral-400">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
              <span>{lang === 'es' ? settings.locationEs : settings.locationEn}</span>
            </div>
            <div className="flex items-center gap-2">
              <CalendarClock className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
              <span>{t.footerAppointment}</span>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
              <span>{t.footerShipping}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
