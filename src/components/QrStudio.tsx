import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, QrCode } from 'lucide-react';
import { Category, Product, SiteSettings } from '../types';

interface QrStudioProps {
  products: Product[];
  categories: Category[];
  settings: SiteSettings;
}

type TargetMode = 'home' | 'category' | 'product';

export const QrStudio: React.FC<QrStudioProps> = ({ products, categories, settings }) => {
  const [targetMode, setTargetMode] = useState<TargetMode>('home');
  const [selectedCategory, setSelectedCategory] = useState(categories[0]?.id || 'monturas');
  const [selectedProductSlug, setSelectedProductSlug] = useState(products[0]?.slug || '');
  const [qrPreviewUrl, setQrPreviewUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [busyExport, setBusyExport] = useState<string | null>(null);

  const baseUrl = `https://${settings.domain.replace(/^https?:\/\//, '').replace(/\/$/, '')}`;

  const targetUrl =
    targetMode === 'home'
      ? baseUrl
      : targetMode === 'category'
        ? `${baseUrl}/categoria/${selectedCategory}`
        : `${baseUrl}/producto/${selectedProductSlug}`;

  const targetLabel =
    targetMode === 'home'
      ? 'Catálogo Completo'
      : targetMode === 'category'
        ? categories.find((c) => c.id === selectedCategory)?.nameEs || 'Categoría'
        : products.find((p) => p.slug === selectedProductSlug)?.nameEs || 'Producto';

  useEffect(() => {
    QRCode.toDataURL(targetUrl, {
      width: 600,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#0a0a0a', light: '#ffffff' },
    })
      .then(setQrPreviewUrl)
      .catch(() => {});
  }, [targetUrl]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt('Copia este enlace para Facebook o WhatsApp:', targetUrl);
    }
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const downloadPlainQr = async () => {
    setBusyExport('qr');
    try {
      const png = await QRCode.toDataURL(targetUrl, {
        width: 1200,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#0a0a0a', light: '#ffffff' },
      });
      triggerDownload(png, `qr-elcompasalo-${targetMode}.png`);
    } finally {
      setBusyExport(null);
    }
  };

  const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

  /** Generates a high-resolution print-ready Poster PNG (1200x1600) for Provo */
  const downloadPoster = async () => {
    setBusyExport('poster');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 1600;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // White background + thick luxury black frame
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 1200, 1600);
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 24;
      ctx.strokeRect(36, 36, 1128, 1528);

      // Top black brand header with Option D horse logo
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(36, 36, 1128, 326);

      try {
        const logoImg = await loadImage(settings.customLogoUrl || '/images/logo-horse-white.png');
        const targetH = 132;
        const targetW = Math.round((logoImg.width / logoImg.height) * targetH);
        ctx.drawImage(logoImg, Math.round(600 - targetW / 2), 62, targetW, targetH);
      } catch {
        // Continue cleanly even if logo fails to load
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 58px Georgia, serif';
      ctx.fillText('EL COMPA SALO', 600, 264);

      ctx.fillStyle = '#a3a3a3';
      ctx.font = '700 24px Inter, Arial, sans-serif';
      ctx.fillText('HORSE ACCESORIOS  •  PROVO, UTAH  •  ENVÍOS A TODO EE. UU.', 600, 322);

      // Subtitle
      ctx.fillStyle = '#0a0a0a';
      ctx.font = '800 40px Inter, Arial, sans-serif';
      ctx.fillText('ESCANEA Y VE TODO EL CATÁLOGO', 600, 434);

      ctx.fillStyle = '#525252';
      ctx.font = '600 25px Inter, Arial, sans-serif';
      ctx.fillText('Monturas • Frenos • Espuelas • Caronas • Riendas • Accesorios para Perros', 600, 482);

      // QR Code centered
      const qrData = await QRCode.toDataURL(baseUrl, {
        width: 700,
        margin: 1,
        errorCorrectionLevel: 'H',
        color: { dark: '#0a0a0a', light: '#ffffff' },
      });
      const qrImg = await loadImage(qrData);
      ctx.drawImage(qrImg, 250, 526, 700, 700);

      // Website URL
      ctx.fillStyle = '#0a0a0a';
      ctx.font = '800 38px Inter, Arial, sans-serif';
      ctx.fillText(settings.domain.toUpperCase(), 600, 1298);

      // Bottom phone bar
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(36, 1350, 1128, 214);

      ctx.fillStyle = '#a3a3a3';
      ctx.font = '700 24px Inter, Arial, sans-serif';
      ctx.fillText('LLÁMANOS O MÁNDANOS WHATSAPP • SOLO CITA PREVIA', 600, 1416);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 72px Inter, Arial, sans-serif';
      ctx.fillText(settings.phoneDisplay, 600, 1508);

      triggerDownload(canvas.toDataURL('image/png'), 'poster-provo-elcompasalo.png');
    } finally {
      setBusyExport(null);
    }
  };

  /** Generates a high-contrast Car / Trailer Decal PNG (1500x620) */
  const downloadCarDecal = async () => {
    setBusyExport('decal');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1500;
      canvas.height = 620;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(0, 0, 1500, 620);

      // White QR container on left
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(50, 50, 520, 520);

      const qrData = await QRCode.toDataURL(baseUrl, {
        width: 480,
        margin: 1,
        errorCorrectionLevel: 'H',
        color: { dark: '#0a0a0a', light: '#ffffff' },
      });
      const qrImg = await loadImage(qrData);
      ctx.drawImage(qrImg, 70, 70, 480, 480);

      // Option D horse logo + brand lockup on top-right
      let textStartX = 630;
      try {
        const logoImg = await loadImage(settings.customLogoUrl || '/images/logo-horse-white.png');
        const logoH = 140;
        const logoW = Math.round((logoImg.width / logoImg.height) * logoH);
        ctx.drawImage(logoImg, 625, 72, logoW, logoH);
        textStartX = 625 + logoW + 28;
      } catch {
        // fallback if logo unavailable
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#a3a3a3';
      ctx.font = '700 24px Inter, Arial, sans-serif';
      ctx.fillText('HORSE ACCESORIOS', textStartX, 128);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 62px Georgia, serif';
      ctx.fillText('EL COMPA SALO', textStartX, 198);

      ctx.fillStyle = '#d4d4d4';
      ctx.font = '600 29px Inter, Arial, sans-serif';
      ctx.fillText('MONTURAS • FRENOS • TALABARTERÍA • PERROS', 630, 292);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 74px Inter, Arial, sans-serif';
      ctx.fillText(settings.phoneDisplay, 630, 412);

      ctx.fillStyle = '#a3a3a3';
      ctx.font = '700 32px Inter, Arial, sans-serif';
      ctx.fillText(`${settings.domain}  •  PROVO, UT`, 630, 494);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px Inter, Arial, sans-serif';
      ctx.fillText('← ESCANEA PARA VER EL CATÁLOGO', 630, 552);

      triggerDownload(canvas.toDataURL('image/png'), 'calcomania-carro-elcompasalo.png');
    } finally {
      setBusyExport(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Quick Print-Ready Designs */}
      <div className="bg-white border border-neutral-200 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-extrabold uppercase tracking-wider text-neutral-950">
            Material Listo para Imprimir (100% Gratis y Permanente)
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            Estos códigos QR nunca vencen y apuntan directo a <strong>{settings.domain}</strong>.
            Descárgalos en alta resolución para imprimir tus posters en Provo o la calcomanía de tu
            carro/remolque.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            disabled={busyExport !== null}
            onClick={downloadPoster}
            className="flex items-center justify-between gap-3 p-4 bg-neutral-950 text-white hover:bg-neutral-800 transition-colors text-left cursor-pointer disabled:opacity-60"
          >
            <div>
              <span className="block text-xs font-extrabold uppercase tracking-wider">
                Descargar Poster para Provo
              </span>
              <span className="block text-[11px] text-neutral-300 mt-0.5">
                PNG HD (1200×1600) con QR, dominio y teléfono
              </span>
            </div>
            <Download className="w-5 h-5 shrink-0" />
          </button>

          <button
            type="button"
            disabled={busyExport !== null}
            onClick={downloadCarDecal}
            className="flex items-center justify-between gap-3 p-4 border-2 border-neutral-950 bg-white text-neutral-950 hover:bg-neutral-100 transition-colors text-left cursor-pointer disabled:opacity-60"
          >
            <div>
              <span className="block text-xs font-extrabold uppercase tracking-wider">
                Descargar Calcomanía para Carro
              </span>
              <span className="block text-[11px] text-neutral-600 mt-0.5">
                PNG HD horizontal (1500×620) alto contraste
              </span>
            </div>
            <Download className="w-5 h-5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Custom Link & QR Generator for Facebook Posts / Specific Products */}
      <div className="bg-white border border-neutral-200 p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="text-base font-extrabold uppercase tracking-wider text-neutral-950">
            Enlaces para Publicaciones (Facebook) y QR Individuales
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            Cuando publiques una montura o freno en Facebook, copia el enlace directo para que al
            dar clic lleguen directo a ese artículo.
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['home', 'Página Principal'],
              ['category', 'Una Categoría'],
              ['product', 'Un Producto'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTargetMode(mode)}
              className={`py-2.5 px-2 text-xs font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                targetMode === mode
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:border-neutral-950'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {targetMode === 'category' && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1.5">
              Elige la categoría
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full p-3 text-sm border border-neutral-300 bg-white focus:outline-none focus:border-neutral-950"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameEs}
                </option>
              ))}
            </select>
          </div>
        )}

        {targetMode === 'product' && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1.5">
              Elige el artículo
            </label>
            <select
              value={selectedProductSlug}
              onChange={(e) => setSelectedProductSlug(e.target.value)}
              className="w-full p-3 text-sm border border-neutral-300 bg-white focus:outline-none focus:border-neutral-950"
            >
              {products.map((p) => (
                <option key={p.id} value={p.slug}>
                  [{p.sku}] {p.nameEs}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Preview + Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center pt-2 border-t border-neutral-100">
          <div className="sm:col-span-5 flex flex-col items-center p-4 bg-neutral-50 border border-neutral-200">
            {qrPreviewUrl ? (
              <img src={qrPreviewUrl} alt="Vista previa QR" className="w-48 h-48 bg-white p-2" />
            ) : (
              <QrCode className="w-48 h-48 text-neutral-400" />
            )}
            <p className="mt-2 text-xs font-bold text-neutral-800 text-center">{targetLabel}</p>
          </div>

          <div className="sm:col-span-7 space-y-3">
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Enlace directo (para Facebook / WhatsApp)
              </span>
              <div className="mt-1 p-3 bg-neutral-100 border border-neutral-200 font-mono text-xs break-all text-neutral-900">
                {targetUrl}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={copyLink}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-800 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? '¡Enlace copiado!' : 'Copiar Enlace'}</span>
              </button>

              <button
                type="button"
                disabled={busyExport !== null}
                onClick={downloadPlainQr}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 border border-neutral-950 bg-white text-neutral-950 text-xs font-extrabold uppercase tracking-wider hover:bg-neutral-100 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Descargar QR HD</span>
              </button>
            </div>

            <p className="text-[11px] text-neutral-500 inline-flex items-center gap-1.5">
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Cuando publiquen el dominio elcompasalo.com, todos estos enlaces funcionarán al instante.</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
