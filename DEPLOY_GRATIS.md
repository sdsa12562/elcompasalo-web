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
   - Esto crea automáticamente las tablas `categories` (con las 14 categorías base precargadas), `products` (con `variations` y código `sku` único), `reviews`, `gallery_photos`, `site_settings`, las políticas de seguridad y el bucket público `catalog-images`.
4. Crea la cuenta de administrador:
   - Ve a **Authentication → Users → Add user → Create new user**.
   - Pon el correo y contraseña del administrador (y marca **Auto Confirm User**).
5. Ve a **Project Settings → API** y copia:
   - `Project URL` → será `VITE_SUPABASE_URL`
   - `anon public key` → será `VITE_SUPABASE_ANON_KEY`

*(Tip: el plan gratis de Supabase incluye 1 GB de fotos — como nuestra página comprime cada foto del celular automáticamente a ~120 KB, caben más de 8,000 fotos.)*

---

## Paso 3: Publicar GRATIS en Cloudflare Pages ($0/mes) + Vistas Previas de Facebook/WhatsApp
Recomendamos **Cloudflare Pages** porque además de ser gratuito e ilimitado en ancho de banda, activa automáticamente nuestra función `functions/producto/[slug].ts` para que **cada enlace de producto compartido en Facebook y WhatsApp muestre su foto real, título y precio**.

1. Sube este proyecto a un repositorio en **GitHub**.
2. Entra a [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git**.
3. Configuración de build:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. En **Settings → Environment Variables (Production y Preview)** agrega estas 2 variables (las usan tanto el sitio web como la función de vistas previas `functions/producto/[slug].ts`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Presiona **Deploy**. En menos de 1 minuto la página estará en vivo.
6. Conecta tu dominio `elcompasalo.com` en **Custom Domains** (SSL/HTTPS incluido gratis).

> **Tip para verificar vistas previas de Facebook:** Una vez publicada en `elcompasalo.com`, pega cualquier enlace `/producto/...` en [Meta Sharing Debugger](https://developers.facebook.com/tools/debug/) y confirma que aparezca la foto principal del artículo, su nombre y su precio en USD.

---

## Paso 4: Empezar a subir inventario real
1. Cuando Supabase está conectado, la base de datos inicia **limpia y lista para producción** (sin productos ni reseñas de ejemplo, pero ya con las 14 categorías listas). Los datos de prueba solo aparecen en el modo local sin base de datos.
2. Entra en privado desde el celular a **`https://elcompasalo.com/admin`** (guárdalo con *"Agregar a pantalla de inicio"* para que parezca una app propia con el ícono del caballo).
3. Empieza a subir el inventario real desde **Productos → Agregar Producto** (usa **Duplicar** para crear borradores rápidos de artículos parecidos y **Portada** para elegir la foto principal).

---

## Paso 5: Descargar los Códigos QR para Posters en Provo y el Carro
1. Dentro de `/admin`, abre la pestaña **QR / Links**.
2. Descarga gratis y en alta definición:
   - **Poster para Provo** (PNG `1200×1600`, listo para imprimir en FedEx / Office Depot / Staples)
   - **Calcomanía para Carro / Remolque** (PNG horizontal `1500×620`)
   - **Enlaces directos para Facebook** (en **Productos → •••**, cada artículo tiene su opción **"Copiar link FB"** que copia el enlace directo con vista previa real).
