import React from 'react';
import { MessageCircle } from 'lucide-react';
import { Language, SiteSettings } from '../types';
import { buildGeneralWhatsAppMessage, buildWhatsAppHref } from '../utils/contact';

interface FloatingWhatsAppProps {
  lang: Language;
  settings: SiteSettings;
}

export const FloatingWhatsApp: React.FC<FloatingWhatsAppProps> = ({ lang, settings }) => {
  const href = buildWhatsAppHref(settings, buildGeneralWhatsAppMessage(lang));

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp Horse Accesorios El Compa Salo"
      title={lang === 'es' ? 'Enviar WhatsApp' : 'Message on WhatsApp'}
      className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 group flex items-center gap-2 rounded-full bg-neutral-950 text-white border border-white/15 shadow-lg shadow-black/25 px-3.5 py-2.5 sm:px-4 sm:py-2.5 hover:bg-[#1faa52] hover:border-[#1faa52] transition-all duration-200 active:scale-95"
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-75 group-hover:bg-white"></span>
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#25D366] group-hover:bg-white"></span>
      </span>
      <MessageCircle className="w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0" />
      <span className="text-xs font-semibold tracking-wide hidden sm:inline">WhatsApp</span>
    </a>
  );
};
