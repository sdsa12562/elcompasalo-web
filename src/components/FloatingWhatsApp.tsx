import React from 'react';
import { MessageCircle } from 'lucide-react';
import { Language, Product, SiteSettings } from '../types';
import {
  buildGeneralWhatsAppMessage,
  buildProductInquiryMessage,
  buildWhatsAppHref,
  SelectedVariantSummary,
} from '../utils/contact';

interface FloatingWhatsAppProps {
  lang: Language;
  settings: SiteSettings;
  hideOnMobile?: boolean;
  productContext?: {
    product: Product;
    selection?: SelectedVariantSummary;
  } | null;
}

export const FloatingWhatsApp: React.FC<FloatingWhatsAppProps> = ({
  lang,
  settings,
  hideOnMobile = false,
  productContext = null,
}) => {
  const message = productContext
    ? buildProductInquiryMessage(productContext.product, lang, settings, productContext.selection)
    : buildGeneralWhatsAppMessage(lang);

  const href = buildWhatsAppHref(settings, message);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp Horse Accesorios El Compa Salo"
      title={lang === 'es' ? 'Enviar WhatsApp' : 'Message on WhatsApp'}
      className={`fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 w-12 h-12 rounded-full bg-[#0a0a0a] text-white border border-white/15 shadow-lg shadow-black/25 items-center justify-center hover:bg-[#157347] hover:border-[#157347] transition-all duration-200 active:scale-95 ${
        hideOnMobile ? 'hidden lg:flex' : 'hidden sm:flex'
      }`}
    >
      <MessageCircle className="w-5 h-5" />
    </a>
  );
};
