-- ============================================================================
-- Horse Accesorios El Compa Salo — Supabase Free Tier Schema ($0/mes)
-- Copia y pega este archivo completo en Supabase -> SQL Editor -> Run
-- Seguridad reforzada: RLS estricto con tabla privada admin_users + is_admin(),
-- bucket público de solo lectura con límite de 2 MB y SKU único normalizado.
-- ============================================================================

-- 0. Tabla privada de Administradores Autorizados (nunca legible públicamente)
--    Después de crear el usuario en Authentication -> Users, regístralo aquí:
--    insert into public.admin_users (user_id)
--    select id from auth.users where email = 'admin@elcompasalo.com'
--    on conflict (user_id) do nothing;
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

drop policy if exists "Admin read own membership" on public.admin_users;
create policy "Admin read own membership"
  on public.admin_users
  for select
  using (auth.uid() = user_id);

-- Función segura para validar privilegios de administrador en todas las tablas y storage
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1 from public.admin_users where user_id = auth.uid()
    );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- 1. Tabla de Categorías Dinámicas (crea, renombra, reordena u oculta desde /admin)
create table if not exists public.categories (
  id text primary key,
  name_es text not null,
  name_en text not null,
  description_es text not null default '',
  description_en text not null default '',
  group_type text not null default 'caballo' check (group_type in ('caballo', 'perros')),
  adult_only boolean not null default true,
  search_aliases jsonb not null default '[]'::jsonb,
  cover_image text not null default '/images/montura-charra.jpg',
  sort_order integer not null default 0,
  visible boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Inicialización idempotente de las 14 categorías base (no sobrescribe cambios personalizados)
insert into public.categories (
  id, name_es, name_en, description_es, description_en, group_type, adult_only, search_aliases, cover_image, sort_order, visible
) values
  ('monturas', 'Monturas', 'Saddles', 'Monturas charras y vaqueras para adulto, acabados artesanales y trabajos sobre pedido.', 'Adult Charro and Western saddles, handcrafted finishes, and custom-made orders.', 'caballo', true, '["montura","silla","saddle","charra","vaquera","fuste"]'::jsonb, '/images/montura-charra.jpg', 0, true),
  ('frenos-charros', 'Frenos Charros', 'Charro Bits', 'Más de 20 modelos en hierro forjado y detalles en plata con diseño tradicional charro.', 'Over 20 forged iron and silver-inlaid traditional Charro bit models.', 'caballo', true, '["freno","frenos","charro","bit","bocado","barbada"]'::jsonb, '/images/freno-charro.jpg', 1, true),
  ('frenos-deportivos', 'Frenos Deportivos', 'Performance Bits', 'Frenos de acero inoxidable y cobre para trabajo, rienda y competencia.', 'Stainless steel and copper performance bits for training, reining, and competition.', 'caballo', true, '["freno deportivo","deportivo","western bit","acero","rienda"]'::jsonb, '/images/freno-deportivo.jpg', 2, true),
  ('bozales', 'Bozales', 'Bosals & Hackamores', 'Bozales tejidos a mano en cuero crudo y piel fina de alta resistencia.', 'Hand-braided rawhide and fine leather bosals built for durability.', 'caballo', true, '["bozal","bozales","bosal","hackamore","jaquima"]'::jsonb, '/images/riendas-cabezada.jpg', 3, true),
  ('espuelas', 'Espuelas', 'Spurs', 'Espuelas artesanales para adulto con rodajas grabadas y acabados de lujo.', 'Handcrafted adult spurs with engraved rowels and luxury metalwork.', 'caballo', true, '["espuela","espuelas","spurs","rodaja"]'::jsonb, '/images/espuelas.jpg', 4, true),
  ('correones-espuelas', 'Correones para Espuelas', 'Spur Straps', 'Correones en piel cincelada y lisa, costuras reforzadas y hebillas resistentes.', 'Tooled and smooth leather spur straps with reinforced stitching and heavy buckles.', 'caballo', true, '["correon","correones","correllon","correllones","spur straps","correas espuelas"]'::jsonb, '/images/espuelas.jpg', 5, true),
  ('riendas', 'Riendas', 'Reins', 'Riendas en piel trenzada, cuero crudo y distintos colores disponibles.', 'Braided leather, rawhide, and multi-color reins in multiple styles.', 'caballo', true, '["rienda","riendas","reins","trenzadas","colores"]'::jsonb, '/images/riendas-cabezada.jpg', 6, true),
  ('cabezadas', 'Cabezadas', 'Headstalls', 'Cabezadas cinceladas y lisas con herrajes finos a juego con tu montura.', 'Tooled and smooth headstalls with fine hardware to match your saddle.', 'caballo', true, '["cabezada","cabezadas","headstall","bridle","frentera"]'::jsonb, '/images/riendas-cabezada.jpg', 7, true),
  ('cuartas', 'Cuartas', 'Quirts', 'Cuartas trenzadas a mano en piel resistente con excelente agarre y balance.', 'Hand-braided leather riding quirts with balanced feel and grip.', 'caballo', true, '["cuarta","cuartas","quirt","whip","chicote"]'::jsonb, '/images/riendas-cabezada.jpg', 8, true),
  ('caronas', 'Caronas / Suaderos', 'Saddle Pads', 'Caronas ortopédicas y tradicionales de fieltro grueso con refuerzos en piel.', 'Orthopedic and traditional heavy-felt Charro saddle pads with leather wear patches.', 'caballo', true, '["carona","caronas","suadero","suaderos","saddle pad","ortopedica"]'::jsonb, '/images/carona.jpg', 9, true),
  ('mortigones', 'Mortigones', 'Martingales / Mortigones', 'Mortigones resistentes en piel de primera calidad para control y presentación.', 'Heavy-duty leather mortigones and martingales for control and presentation.', 'caballo', true, '["mortigon","mortigones","martingala","martingale","bajador"]'::jsonb, '/images/riendas-cabezada.jpg', 10, true),
  ('cinchos', 'Cinchos', 'Cinches', 'Cinchos en distintos colores, tejidos resistentes y hebillas de acero inoxidable.', 'Cinches in multiple colors with durable weave and stainless steel buckles.', 'caballo', true, '["cincho","cinchos","sincho","sinchos","sincha","sinchas","cincha","cinch"]'::jsonb, '/images/carona.jpg', 11, true),
  ('pechopretales', 'Pechopretales', 'Breast Collars', 'Pechopretales en piel cincelada con herrajes charros y vaqueros de alta calidad.', 'Tooled leather breast collars with Charro and Western hardware.', 'caballo', true, '["pechopretal","pechopretales","pecho pretal","breast collar"]'::jsonb, '/images/montura-charra.jpg', 12, true),
  ('accesorios-perros', 'Accesorios para Perros', 'Dog Accessories', 'Gran variedad de collares (más de 1,000 disponibles), correas (leash) y pecheras artesanales.', 'Huge selection of 1,000+ handcrafted dog collars, heavy-duty leashes, and harnesses.', 'perros', false, '["perro","perros","dog","collar","collares","leash","correa","correas","pechera","pecheras","arnes","mascota"]'::jsonb, '/images/collar-perro.jpg', 13, true)
on conflict (id) do nothing;

create index if not exists idx_categories_sort_order on public.categories (sort_order);

-- 2. Tabla de Productos (con variaciones de talla, color, tipo, material y ancho)
create table if not exists public.products (
  id text primary key,
  slug text unique not null,
  sku text unique not null,
  category_id text not null,
  sub_category text,
  subtitle_es text,
  subtitle_en text,
  name_es text not null,
  name_en text,
  description_es text not null,
  description_en text,
  price_mode text not null default 'exact',
  price_usd numeric,
  status text not null default 'available',
  featured boolean not null default false,
  adult_only boolean not null default true,
  customizable boolean default false,
  images jsonb not null default '[]'::jsonb,
  specs jsonb not null default '[]'::jsonb,
  variations jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migración segura si la tabla products ya existía sin columnas nuevas
alter table public.products
  add column if not exists variations jsonb not null default '{}'::jsonb;
alter table public.products
  add column if not exists subtitle_es text;
alter table public.products
  add column if not exists subtitle_en text;

create index if not exists idx_products_category_id on public.products (category_id);
create index if not exists idx_products_status on public.products (status);
create index if not exists idx_products_slug on public.products (slug);
create index if not exists idx_products_created_at on public.products (created_at desc);
create unique index if not exists idx_products_sku_unique on public.products (upper(trim(sku)));

-- 3. Tabla de Reseñas de Clientes (solo reseñas públicas aprobadas)
create table if not exists public.reviews (
  id text primary key,
  customer_name text not null,
  location text not null,
  rating integer not null default 5 check (rating >= 1 and rating <= 5),
  product_bought_es text not null,
  product_bought_en text,
  comment_es text not null,
  comment_en text,
  date text not null
);

-- 4. Tabla de Galería de Caballos
create table if not exists public.gallery_photos (
  id text primary key,
  image_url text not null,
  caption_es text not null,
  caption_en text,
  created_at timestamptz not null default now()
);

-- 5. Configuración Pública del Sitio (Teléfono público, Redes, Logo, Fotos de Portada)
create table if not exists public.site_settings (
  id integer primary key check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- Seguridad (Row Level Security + Privilegios mínimos):
--   * Visitantes anónimos: SOLO lectura en catálogo público; CERO lectura en admin_users;
--     CERO INSERT/UPDATE/DELETE en ninguna tabla.
--   * Escritura: EXCLUSIVAMENTE usuarios registrados en public.admin_users via public.is_admin().
-- ============================================================================

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.reviews enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.site_settings enable row level security;

revoke insert, update, delete on public.categories, public.products, public.reviews, public.gallery_photos, public.site_settings, public.admin_users from anon;
revoke select on public.admin_users from anon;

-- Lectura pública del catálogo (idempotente)
drop policy if exists "Public read categories" on public.categories;
create policy "Public read categories" on public.categories for select using (true);

drop policy if exists "Public read products" on public.products;
create policy "Public read products" on public.products for select using (true);

drop policy if exists "Public read reviews" on public.reviews;
create policy "Public read reviews" on public.reviews for select using (true);

drop policy if exists "Public read gallery" on public.gallery_photos;
create policy "Public read gallery" on public.gallery_photos for select using (true);

drop policy if exists "Public read settings" on public.site_settings;
create policy "Public read settings" on public.site_settings for select using (true);

-- Escritura estricta: SOLO administradores registrados en public.admin_users
drop policy if exists "Admin write categories" on public.categories;
create policy "Admin write categories" on public.categories for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin write products" on public.products;
create policy "Admin write products" on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin write reviews" on public.reviews;
create policy "Admin write reviews" on public.reviews for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin write gallery" on public.gallery_photos;
create policy "Admin write gallery" on public.gallery_photos for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin write settings" on public.site_settings;
create policy "Admin write settings" on public.site_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- Bucket de Almacenamiento para Fotos (1 GB gratis = ~8,000 fotos comprimidas)
-- Solo lectura pública; subida/actualización/borrado restringidos a public.is_admin()
-- Límite de 2 MB por foto y solo tipos de imagen seguros (sin SVG ni HTML)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'catalog-images',
  'catalog-images',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public view catalog images" on storage.objects;
create policy "Public view catalog images"
  on storage.objects for select
  using (bucket_id = 'catalog-images');

drop policy if exists "Admin upload catalog images" on storage.objects;
create policy "Admin upload catalog images"
  on storage.objects for insert
  with check (bucket_id = 'catalog-images' and public.is_admin());

drop policy if exists "Admin update catalog images" on storage.objects;
create policy "Admin update catalog images"
  on storage.objects for update
  using (bucket_id = 'catalog-images' and public.is_admin())
  with check (bucket_id = 'catalog-images' and public.is_admin());

drop policy if exists "Admin delete catalog images" on storage.objects;
create policy "Admin delete catalog images"
  on storage.objects for delete
  using (bucket_id = 'catalog-images' and public.is_admin());
