import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone, QrCode, X } from 'lucide-react';
import { getT } from '../i18n/translations';
import { Category, CategoryId, Language, SiteSettings } from '../types';
import {
  buildGeneralWhatsAppMessage,
  buildTelHref,
  buildWhatsAppHref,
  sanitizeHttpUrl,
} from '../utils/contact';

interface FooterProps {
  lang: Language;
  categories: Category[];
  settings: SiteSettings;
  onNavigateCatalog: (category?: CategoryId) => void;
  onNavigatePolicies: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  lang,
  categories,
  settings,
  onNavigateCatalog,
  onNavigatePolicies,
}) => {
  const t = getT(lang);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrExpanded, setQrExpanded] = useState(false);

  const siteUrl = `https://${settings.domain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  const safeFacebookUrl = sanitizeHttpUrl(settings.facebookUrl);
  const safeInstagramUrl = sanitizeHttpUrl(settings.instagramUrl);
  const safeTiktokUrl = sanitizeHttpUrl(settings.tiktokUrl);

  useEffect(() => {
    let active = true;
    import('qrcode')
      .then((mod) =>
        mod.default.toDataURL(siteUrl, {
          width: 320,
          margin: 1,
          color: { dark: '#0a0a0a', light: '#ffffff' },
        })
      )
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [siteUrl]);

  return (
    <footer className="bg-[#0a0a0a] text-white border-t border-white/10">
      <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
          {/* Col 1: Calm, non-spammy Contact & Location (phone shown once cleanly) */}
          <div className="md:col-span-5 space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-neutral-400">
              {t.contactMenu}
            </h3>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm text-neutral-200">
                <MapPin className="w-4 h-4 text-neutral-400 shrink-0" aria-hidden="true" />
                <span>{lang === 'es' ? settings.locationEs : settings.locationEn}</span>
              </div>

              <p className="text-sm text-neutral-300 leading-relaxed max-w-sm">
                {t.footerAppointment} {t.footerShipping}
              </p>

              <div className="pt-2 space-y-2.5">
                <a
                  href={buildTelHref(settings)}
                  className="inline-flex items-center gap-2.5 text-lg font-extrabold text-white hover:text-neutral-300 transition-colors"
                >
                  <Phone className="w-4 h-4 text-neutral-400 shrink-0" aria-hidden="true" />
                  <span>{settings.phoneDisplay}</span>
                </a>
                <div>
                  <a
                    href={buildWhatsAppHref(settings, buildGeneralWhatsAppMessage(lang))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-white transition-colors group"
                  >
                    <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" aria-hidden="true" />
                    <span>{t.footerWhatsAppLink}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-white transition-colors" aria-hidden="true" />
                  </a>
                </div>
                {settings.email && (
                  <div>
                    <a
                      href={`mailto:${settings.email.trim()}`}
                      className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-white transition-colors"
                    >
                      <Mail className="w-4 h-4 text-neutral-400 shrink-0" aria-hidden="true" />
                      <span>{settings.email.trim()}</span>
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Optional social links once created (strictly sanitized http/https URLs) */}
            {(safeFacebookUrl || safeInstagramUrl || safeTiktokUrl) && (
              <div className="flex flex-wrap gap-4 pt-2 text-xs font-bold uppercase tracking-wider text-neutral-300">
                {safeFacebookUrl && (
                  <a
                    href={safeFacebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white underline underline-offset-4"
                  >
                    Facebook
                  </a>
                )}
                {safeInstagramUrl && (
                  <a
                    href={safeInstagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white underline underline-offset-4"
                  >
                    Instagram
                  </a>
                )}
                {safeTiktokUrl && (
                  <a
                    href={safeTiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white underline underline-offset-4"
                  >
                    TikTok
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Col 2: Quick Categories */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-neutral-400 mb-4">
              {t.allCatalog}
            </h3>
            <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-neutral-300">
              {categories
                .filter((c) => c.visible)
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .slice(0, 8)
                .map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => onNavigateCatalog(cat.id)}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      {lang === 'es' ? cat.nameEs : cat.nameEn}
                    </button>
                  </li>
                ))}
            </ul>
          </div>

          {/* Col 3: Dark Obsidian Framed Corner QR Code (exact concentric radii: 16px outer = 10px padding + 6px inner) */}
          <div className="md:col-span-3 flex md:justify-end">
            <button
              type="button"
              onClick={() => setQrExpanded(true)}
              className="group bg-[#141414] border border-white/15 hover:border-white/40 rounded-[16px] p-2.5 flex items-center gap-3.5 md:flex-col md:items-center md:w-[164px] text-left md:text-center transition-colors cursor-pointer"
              title={t.footerQrLabel}
            >
              <div className="bg-white rounded-[6px] p-2 shrink-0">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR ${settings.domain}`}
                    width={104}
                    height={104}
                    className="w-[76px] h-[76px] md:w-[104px] md:h-[104px] block"
                  />
                ) : (
                  <QrCode className="w-[76px] h-[76px] text-neutral-950" aria-hidden="true" />
                )}
              </div>
              <div className="pr-2 md:pr-0 md:px-1 md:pb-1 md:mt-0.5">
                <p className="text-[11px] font-semibold text-neutral-200 leading-snug">
                  {t.footerQrLabel}
                </p>
                <p className="text-[11px] text-neutral-400 group-hover:text-neutral-200 transition-colors mt-1">
                  {settings.domain}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Clean Bottom Copyright & Policies Link */}
        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-400">
          <p>
            © {new Date().getFullYear()} {settings.businessName}. {t.footerRights}
          </p>
          <button
            type="button"
            onClick={onNavigatePolicies}
            className="text-neutral-300 hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
          >
            {t.policiesMenu}
          </button>
        </div>
      </div>

      {/* Expanded Dark-Framed QR Modal (exact concentric radii: 16px outer = 12px padding + 4px inner) */}
      {qrExpanded && qrDataUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.footerQrLabel}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setQrExpanded(false)}
        >
          <div
            className="bg-[#121212] text-white border border-white/15 rounded-[16px] p-6 sm:p-7 max-w-xs w-full text-center relative shadow-2xl animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrExpanded(false)}
              aria-label={t.close}
              className="absolute top-3.5 right-3.5 p-1.5 text-neutral-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <p className="font-display text-sm font-bold uppercase tracking-[0.14em] text-white">
              {settings.businessName}
            </p>
            <div className="bg-white rounded-[4px] p-3 inline-block my-5">
              <img src={qrDataUrl} alt={settings.domain} width={208} height={208} className="w-52 h-52 block" />
            </div>
            <p className="text-xs font-semibold text-neutral-200">{settings.domain}</p>
            <p className="text-xs text-neutral-400 mt-1">{t.footerQrLabel}</p>
          </div>
        </div>
      )}
    </footer>
  );
};
