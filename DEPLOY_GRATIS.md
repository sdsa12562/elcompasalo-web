# Guía para Publicar `elcompasalo.com` por ~$0/mes

Esta página está diseñada para funcionar **sin mensualidades** (solo el costo anual del dominio `elcompasalo.com`, aprox. $10–$12 USD/año), incluyendo panel móvil para administrar el catálogo y **vistas previas reales con foto y precio al compartir enlaces en Facebook y WhatsApp**.

---

## Paso 1: Comprar el dominio `elcompasalo.com` (~$10.44 USD/año)
Recomendado: **Cloudflare Registrar** (cobra precio de costo sin subidas ocultas) o **Porkbun** / **Namecheap**.

---

## Paso 2: Crear la base de datos y almacenamiento de fotos GRATIS (Supabase — $0/mes)
Esto permite entrar desde el celular a `elcompasalo.com/admin`, subir fotos directo de la cámara, crear o reordenar categorías, duplicar artículos similares y marcar piezas como **"Vendido"** en segundos.

1. Crea una cuenta gratis en [supabase.com](https://supabase.com) (no requiere tarjeta).
2. Crea un nuevo proyecto llamado `elcompasalo`.
3. En el menú izquierdo entra a **SQL Editor**, copia y pega todo el archivo `supabase/schema.sql` de este proyecto y presiona **Run**.
   - Esto crea automáticamente las tablas `admin_users` (privada, con RLS), `categories` (con las 14 categorías base precargadas), `products` (con `variations`, índices y código `sku` único), `reviews`, `gallery_photos`, `site_settings`, políticas RLS estrictas basadas en `public.is_admin()` y el bucket público `catalog-images` (solo lectura pública, límite 2 MB y solo JPG/PNG/WebP).
4. Crea la cuenta de administrador y **bloquea registros públicos**:
   - Ve a **Authentication → Providers → Email** y desactiva **"Allow new users to sign up"** (para que nadie externo pueda registrarse).
   - Ve a **Authentication → Users → Add user → Create new user**, ingresa el correo y contraseña del administrador y marca **Auto Confirm User**.
   - Registra ese usuario como administrador ejecutando esta línea en **SQL Editor** (cambia el correo al tuyo):
     ```sql
     insert into public.admin_users (user_id)
     select id from auth.users where email = 'admin@elcompasalo.com'
     on conflict (user_id) do nothing;
     ```
5. Ve a **Project Settings → API** y copia:
   - `Project URL` → será `VITE_SUPABASE_URL`
   - `anon public key` → será `VITE_SUPABASE_ANON_KEY`

*(Tip: el plan gratis de Supabase incluye 1 GB de fotos — como nuestra página comprime cada foto del celular automáticamente a ~120 KB, caben más de 8,000 fotos.)*

---

## Paso 3: Publicar GRATIS en Cloudflare Pages ($0/mes) + Vistas Previas de Facebook/WhatsApp
Recomendamos **Cloudflare Pages** porque además de ser gratuito e ilimitado en ancho de banda, activa automáticamente nuestra función `functions/producto/[slug].ts` para que **cada enlace de producto compartido en Facebook y WhatsApp muestre su foto real, título y precio** (y bloquea vistas previas públicas si ocultas una categoría).

1. Sube este proyecto a un repositorio en **GitHub**.
2. Entra a [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git**.
3. Configuración de build:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. En **Settings → Environment Variables (Production y Preview)** agrega estas 2 variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Presiona **Deploy**. En menos de 1 minuto la página estará en vivo con cabeceras de seguridad/caché (`public/_headers`), `robots.txt`, `sitemap.xml` y `llms.txt`.
6. Conecta tu dominio `elcompasalo.com` en **Custom Domains** (SSL/HTTPS incluido gratis).

> **Tip para verificar vistas previas de Facebook:** Una vez publicada en `elcompasalo.com`, pega cualquier enlace `/producto/...` en [Meta Sharing Debugger](https://developers.facebook.com/tools/debug/) y confirma que aparezca la foto principal del artículo, su nombre y su precio en USD.

---

## Paso 4: Analíticas sin cookies, Monitoreo y Respaldos (Recomendado antes de lanzar)
1. **Cloudflare Web Analytics ($0/mes, sin cookies):**
   - En Cloudflare Pages → **Metrics → Web Analytics → Enable**. No coloca cookies ni requiere banner de consentimiento y respeta completamente `/politicas`.
2. **Monitoreo de disponibilidad + evitar pausa en Supabase Free Tier ($0/mes):**
   - Los proyectos gratis de Supabase se pausan tras 7 días sin actividad. Crea un monitor gratuito en [UptimeRobot](https://uptimerobot.com) o [Better Stack](https://betterstack.com) que revise `https://elcompasalo.com/` y una lectura ligera cada 5–15 minutos para recibir alertas si algo falla y mantener la base de datos activa.
3. **Protección contra abuso (Rate Limiting):**
   - En Cloudflare → **Security → WAF → Rate limiting rules**, agrega una regla gratuita para `/producto/*` (ej. máx. 120 solicitudes/min por IP) para proteger los límites de consultas gratis.
4. **Límites de gasto, SSL, Google Search Console y respaldo:**
   - **SSL / HTTPS:** Confirma en Cloudflare → **SSL/TLS → Edge Certificates** que **Always Use HTTPS** esté activo (las cabeceras HSTS y CSP ya vienen en `public/_headers`).
   - **Google Search Console:** Verifica el dominio `elcompasalo.com` y envía `https://elcompasalo.com/sitemap.xml`.
   - **Límites de costo ($0/mes):** Mantén los planes gratuitos de Cloudflare Pages y Supabase sin tarjeta de crédito activa (o activa Spend Cap en Supabase si subes de plan).
   - **Respaldo y prueba de restauración:** Antes de subir el inventario completo, prueba **Table Editor → Export to CSV** y haz una prueba de carga/edición con 2 dispositivos (celular + computadora).

---

## Paso 5: Subir inventario real y descargar Códigos QR
1. Con Supabase conectado, la base de datos inicia **limpia y lista para producción** (sin productos ni reseñas de ejemplo, con las 14 categorías listas).
2. Entra en privado desde el celular a **`https://elcompasalo.com/admin`** y agrégalo a la pantalla de inicio.
3. Sube fotos reales desde **Productos → AGREGAR PRODUCTO** (usa **Duplicar** para crear borradores rápidos y **Portada** para elegir la foto principal).
4. En **QR / Links**, descarga gratis en alta definición el **Poster para Provo** (`1200×1600`) y la **Calcomanía para Carro / Remolque** (`1500×620`).
