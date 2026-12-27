create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text,
  address text not null default '',
  city text not null,
  lat double precision not null,
  lng double precision not null,
  diet text not null check (diet in ('veg','jain','eggetarian','nonveg')),
  allergens text[] not null default '{}',
  budget int not null default 500
);
-- Only a hash of each bearer token is stored.
create table if not exists tokens (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create table if not exists restaurants (
  id text primary key, name text not null, city text not null, cuisine text not null,
  description text not null, lat double precision not null, lng double precision not null,
  rating real not null, open_hours text not null, is_open boolean not null, price_band int not null
);
create table if not exists dishes (
  id text primary key, restaurant_id text not null references restaurants,
  name text not null, veg_type text not null check (veg_type in ('veg','egg','nonveg')),
  jain_friendly boolean not null, spice_level int not null, allergens text[] not null,
  price int not null, prep_minutes int not null, rating real not null
);
create index if not exists dishes_restaurant on dishes (restaurant_id);
create table if not exists cart_items (
  user_id uuid not null references users on delete cascade,
  dish_id text not null references dishes,
  quantity int not null check (quantity between 1 and 50),
  primary key (user_id, dish_id)
);
create table if not exists confirmations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  cart_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);
-- Status is calculated from placed_at when read; only cancellation is stored.
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  restaurant_id text not null references restaurants,
  items jsonb not null,
  total int not null,
  placed_at timestamptz not null default now(),
  cancelled_at timestamptz
);
