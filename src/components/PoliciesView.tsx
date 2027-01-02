import React from 'react';
import { ArrowLeft, CalendarClock, ChevronRight, MessageCircle, Phone, ShieldCheck, Truck } from 'lucide-react';
import { getT } from '../i18n/translations';
import { Language, SiteSettings } from '../types';
import { buildGeneralWhatsAppMessage, buildTelHref, buildWhatsAppHref } from '../utils/contact';

interface PoliciesViewProps {
  lang: Language;
  settings: SiteSettings;
  onNavigateHome: () => void;
  onNavigateCatalog: () => void;
}

export const PoliciesView: React.FC<PoliciesViewProps> = ({
  lang,
  settings,
  onNavigateHome,
  onNavigateCatalog,
}) => {
  const t = getT(lang);
  const isEn = lang === 'en';

  return (
    <div className="bg-white min-h-[75vh] animate-fade-up">
      {/* Slim Breadcrumb Header */}
      <div className="border-b border-neutral-100 bg-white">
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-semibold text-neutral-600"
          >
            <button
              type="button"
              onClick={onNavigateHome}
              className="hover:text-neutral-950 transition-colors cursor-pointer"
            >
              {t.home}
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
            <span className="text-neutral-950" aria-current="page">
              {t.policiesTitle}
            </span>
          </nav>

          <button
            type="button"
            onClick={onNavigateCatalog}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:text-neutral-500 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.allCatalog}</span>
          </button>
        </div>
      </div>

      {/* Main Policy Document */}
      <article className="w-full max-w-4xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-8">
        <header className="space-y-2 border-b border-neutral-200 pb-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-500">
            {settings.businessName} · {isEn ? settings.locationEn : settings.locationEs}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-neutral-950">
            {t.policiesTitle}
          </h1>
          <p className="text-sm text-neutral-600 leading-relaxed max-w-2xl">
            {isEn
              ? 'Clear, direct terms for appointments in Provo, Utah, nationwide US shipping, custom saddlery orders, returns, and cookie-free browsing privacy.'
              : 'Condiciones claras y directas para citas privadas en Provo, Utah, envíos a todo Estados Unidos, trabajos sobre pedido, devoluciones y privacidad sin cookies.'}
          </p>
        </header>

        <div className="space-y-7 text-sm text-neutral-700 leading-relaxed">
          {/* 1. Appointments */}
          <section className="space-y-2">
            <h2 className="font-display text-lg sm:text-xl font-bold text-neutral-950 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-neutral-800 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? '1. In-Person Visits (By Appointment Only)'
                  : '1. Visitas en Persona (Solo con Cita Previa)'}
              </span>
            </h2>
            <p>
              {isEn
                ? 'We are based in Provo, Utah and do not operate a public walk-in storefront or fixed retail hours. To inspect saddles, bits, tack, or dog gear in person, please call or message us first to arrange a private appointment. Exact meeting directions are shared only when confirming your visit.'
                : 'Estamos ubicados en Provo, Utah y no contamos con local abierto al público ni horario fijo. Para ver monturas, frenos, talabartería o accesorios para perro en persona, llámanos o mándanos mensaje primero para agendar tu cita privada. La ubicación exacta se comparte únicamente al confirmar tu visita.'}
            </p>
          </section>

          {/* 2. Shipping & Payments */}
          <section className="space-y-2 pt-5 border-t border-neutral-100">
            <h2 className="font-display text-lg sm:text-xl font-bold text-neutral-950 flex items-center gap-2">
              <Truck className="w-4 h-4 text-neutral-800 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? '2. Shipping & Payments (United States Only)'
                  : '2. Envíos y Pagos (Solo Estados Unidos)'}
              </span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                {isEn
                  ? 'We ship securely to all 50 US states. We currently do not ship to Mexico or internationally.'
                  : 'Realizamos envíos seguros a los 50 estados de Estados Unidos. Por el momento no realizamos envíos a México ni internacionales.'}
              </li>
              <li>
                {isEn
                  ? 'Because we do not process online checkout cards on this site, orders are confirmed directly by phone, WhatsApp, or SMS and ship once payment is verified via Venmo or agreed digital payment platforms.'
                  : 'No procesamos cobros con tarjeta dentro de esta página; los pedidos se confirman directamente por teléfono, WhatsApp o SMS y se envían una vez verificado el pago por Venmo u otras plataformas digitales acordadas.'}
              </li>
              <li>
                {isEn
                  ? 'Shipping costs, carrier tracking, and delivery timing are confirmed with you before payment.'
                  : 'El costo de envío, número de rastreo y tiempo de entrega se confirman contigo antes de realizar tu pago.'}
              </li>
            </ul>
          </section>

          {/* 3. Returns, Exchanges & Custom Orders */}
          <section className="space-y-2 pt-5 border-t border-neutral-100">
            <h2 className="font-display text-lg sm:text-xl font-bold text-neutral-950">
              {isEn
                ? '3. Returns, Exchanges & Custom Orders (Sobre Pedido)'
                : '3. Devoluciones, Cambios y Trabajos Sobre Pedido'}
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                {isEn
                  ? 'Return and exchange terms for in-stock items are confirmed directly by phone or WhatsApp before completing your payment and shipment so there are never surprises.'
                  : 'Las condiciones de cambio o devolución para artículos en existencia se confirman directamente por teléfono o WhatsApp antes de realizar tu pago y envío, para que siempre tengas claridad total.'}
              </li>
              <li>
                {isEn
                  ? 'Custom orders (sobre pedido — custom seat sizes, leather colors, initials, or hardware) are final sale once production begins. Any required deposit and estimated lead time are confirmed before work starts.'
                  : 'Los trabajos sobre pedido (medidas especiales de asiento, colores, iniciales grabadas o herrajes personalizados) son venta final una vez iniciada su fabricación. El anticipo y tiempo estimado de entrega se acuerdan claramente antes de iniciar.'}
              </li>
              <li>
                {isEn
                  ? 'If an item arrives damaged in transit, contact us immediately with photos of the package and item so we can assist promptly.'
                  : 'Si un paquete llega dañado durante el envío, contáctanos de inmediato con fotos de la caja y del artículo para apoyarte rápidamente.'}
              </li>
            </ul>
          </section>

          {/* 4. Catalog Terms & Pricing */}
          <section className="space-y-2 pt-5 border-t border-neutral-100">
            <h2 className="font-display text-lg sm:text-xl font-bold text-neutral-950">
              {isEn ? '4. Catalog Terms & Pricing' : '4. Términos del Catálogo y Precios'}
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                {isEn
                  ? 'All listed prices are in US Dollars (USD) and are subject to change due to tariffs, leather costs, or market adjustments prior to confirmed purchase.'
                  : 'Todos los precios están expresados en dólares estadounidenses (USD) y están sujetos a cambios por aranceles o costos de materiales antes de confirmar tu compra.'}
              </li>
              <li>
                {isEn
                  ? 'Horse tack items are sized for adult horses and riders unless specifically noted otherwise. Because pieces are also offered in person, availability is always verified directly with El Compa Salo before payment.'
                  : 'La talabartería y equipo para caballo corresponde a talla adulto salvo que se indique lo contrario. Debido a que también atendemos visitas presenciales, la existencia se confirma siempre directamente antes de pagar.'}
              </li>
            </ul>
          </section>

          {/* 5. Privacy & Cookie-Free Notice */}
          <section className="space-y-2 pt-5 border-t border-neutral-100">
            <h2 className="font-display text-lg sm:text-xl font-bold text-neutral-950 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-neutral-800 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? '5. Privacy Notice & Cookie-Free Browsing'
                  : '5. Aviso de Privacidad y Navegación Libre de Cookies'}
              </span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                {isEn
                  ? 'This website does not set advertising or tracking cookies, does not require customer accounts, and does not collect payment card details.'
                  : 'Esta página web no utiliza cookies de publicidad ni rastreo, no solicita crear cuentas de comprador y no recopila datos bancarios ni tarjetas.'}
              </li>
              <li>
                {isEn
                  ? 'Your browser only stores your chosen display language (Spanish or English) locally on your device.'
                  : 'Tu navegador únicamente guarda de forma local tu preferencia de idioma (Español o Inglés).'}
              </li>
              <li>
                {isEn
                  ? 'We may use cookie-free, privacy-friendly traffic counts (Cloudflare Web Analytics) to measure overall page visits without tracking individual visitors across websites.'
                  : 'Podemos utilizar estadísticas básicas libres de cookies (Cloudflare Web Analytics) para conocer visitas generales sin rastrear personas ni compartir información con terceros.'}
              </li>
              <li>
                {isEn
                  ? 'When you call, text (SMS), or message us on WhatsApp, your contact details are used solely to answer your inquiry, schedule appointments, or coordinate shipping — we never sell or rent customer information.'
                  : 'Cuando llamas, envías SMS o escribes por WhatsApp, tu información se usa únicamente para responder tu consulta, agendar citas o coordinar envíos; jamás vendemos ni compartimos datos de clientes.'}
              </li>
              <li>
                {isEn
                  ? 'Standard web font delivery (Google Fonts) and external links you choose to open (WhatsApp, SMS, phone, or social pages) operate under those providers’ own privacy practices.'
                  : 'La carga de tipografías web (Google Fonts) y los enlaces externos que decidas abrir (WhatsApp, SMS, llamada o redes sociales) operan bajo las políticas de privacidad de cada proveedor.'}
              </li>
            </ul>
          </section>
        </div>

        {/* Direct Contact Box */}
        <div className="p-5 sm:p-6 bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-extrabold uppercase tracking-wider text-neutral-950">
              {isEn ? 'Questions before ordering?' : '¿Dudas antes de pedir?'}
            </p>
            <p className="text-xs text-neutral-600">
              {isEn
                ? 'Call or message us directly and we will confirm availability, measurements, and shipping.'
                : 'Llámanos o mándanos mensaje directo para confirmar existencia, medidas y envío.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={buildTelHref(settings)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 transition-colors"
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{settings.phoneDisplay}</span>
            </a>
            <a
              href={buildWhatsAppHref(settings, buildGeneralWhatsAppMessage(lang))}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#157347] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#11603b] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </article>
    </div>
  );
};
