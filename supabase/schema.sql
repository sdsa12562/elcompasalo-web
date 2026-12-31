-- ============================================================================
-- Horse Accesorios El Compa Salo — Supabase Free Tier Schema ($0/mes)
-- Copia y pega este archivo completo en Supabase -> SQL Editor -> Run
-- Soporta: Productos con variaciones, Categorías dinámicas, Portada (Hero),
-- Galería de Caballos, Reseñas y Configuración del sitio.
-- ============================================================================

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

-- 2. Tabla de Productos (con variaciones de talla, color, tipo, material y ancho)
create table if not exists public.products (
  id text primary key,
  slug text unique not null,
  sku text not null,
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

-- 3. Tabla de Reseñas de Clientes
create table if not exists public.reviews (
  id text primary key,
  customer_name text not null,
  location text not null,
  rating integer not null default 5,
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

-- 5. Configuración del Sitio (Teléfono, Redes, Logo, Fotos de Portada/Hero, Venmo)
create table if not exists public.site_settings (
  id integer primary key check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- Seguridad (Row Level Security):
--   * Cualquier visitante (y las vistas previas de Facebook/WhatsApp) puede VER.
--   * SOLO el administrador autenticado (tu tío) puede crear, editar o borrar.
-- ============================================================================

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.reviews enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.site_settings enable row level security;

-- Lectura pública (idempotente)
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

-- Escritura solo para usuario autenticado (Admin)
drop policy if exists "Admin write categories" on public.categories;
create policy "Admin write categories" on public.categories for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "Admin write products" on public.products;
create policy "Admin write products" on public.products for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "Admin write reviews" on public.reviews;
create policy "Admin write reviews" on public.reviews for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "Admin write gallery" on public.gallery_photos;
create policy "Admin write gallery" on public.gallery_photos for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "Admin write settings" on public.site_settings;
create policy "Admin write settings" on public.site_settings for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- ============================================================================
-- Bucket de Almacenamiento para Fotos (1 GB gratis = ~8,000 fotos comprimidas)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('catalog-images', 'catalog-images', true)
on conflict (id) do nothing;

drop policy if exists "Public view catalog images" on storage.objects;
create policy "Public view catalog images"
  on storage.objects for select
  using (bucket_id = 'catalog-images');

drop policy if exists "Admin upload catalog images" on storage.objects;
create policy "Admin upload catalog images"
  on storage.objects for insert
  with check (bucket_id = 'catalog-images' and auth.role() = 'authenticated');

drop policy if exists "Admin update catalog images" on storage.objects;
create policy "Admin update catalog images"
  on storage.objects for update
  using (bucket_id = 'catalog-images' and auth.role() = 'authenticated');

drop policy if exists "Admin delete catalog images" on storage.objects;
create policy "Admin delete catalog images"
  on storage.objects for delete
  using (bucket_id = 'catalog-images' and auth.role() = 'authenticated');
