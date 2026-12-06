-- CarVista backend. Run this whole file once:
-- Supabase Dashboard > SQL Editor > New query > paste > Run

-- =========================================================
-- 1. CARS
-- =========================================================
create table if not exists public.cars (
  id bigint generated always as identity primary key,
  car_name text not null,
  car_description text not null,
  car_cost numeric not null check (car_cost > 0),
  car_photo text not null,                 -- full public URL of the image
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.cars enable row level security;

drop policy if exists "Anyone can view cars" on public.cars;
create policy "Anyone can view cars"
  on public.cars for select
  using (true);

drop policy if exists "Signed-in users can add cars" on public.cars;
create policy "Signed-in users can add cars"
  on public.cars for insert
  to authenticated
  with check (auth.uid() = created_by);

-- =========================================================
-- 2. PHOTO STORAGE (public bucket, images only, max 5 MB)
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-photos', 'car-photos', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public can view car photos" on storage.objects;
create policy "Public can view car photos"
  on storage.objects for select
  using (bucket_id = 'car-photos');

drop policy if exists "Signed-in users can upload car photos" on storage.objects;
create policy "Signed-in users can upload car photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'car-photos');

-- =========================================================
-- 3. ORDERS (customer pays to your M-Pesa number, then submits the code)
-- =========================================================
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  car_id bigint not null references public.cars(id) on delete restrict,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  phone text not null,                      -- number the customer paid from
  mpesa_code text not null unique,          -- e.g. SGH7K2L9QX (a code can only be used once)
  amount numeric not null,                  -- copied from the car's price on the server
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;

-- customers can only see their own orders; nobody can insert/update directly
drop policy if exists "Buyers can view their own orders" on public.orders;
create policy "Buyers can view their own orders"
  on public.orders for select
  to authenticated
  using (auth.uid() = buyer_id);

-- The only way to create an order: this function. It reads the price from the
-- cars table itself, so a customer cannot fake the amount.
create or replace function public.place_order(
  p_car_id bigint,
  p_phone text,
  p_mpesa_code text
) returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cost numeric;
  v_code text := upper(trim(p_mpesa_code));
  v_id bigint;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first';
  end if;

  select car_cost into v_cost from public.cars where id = p_car_id;
  if v_cost is null then
    raise exception 'Car not found';
  end if;

  if v_code !~ '^[A-Z0-9]{10}$' then
    raise exception 'Enter the 10-character M-Pesa code from your confirmation SMS';
  end if;

  insert into public.orders (car_id, buyer_id, phone, mpesa_code, amount)
  values (p_car_id, auth.uid(), trim(p_phone), v_code, v_cost)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.place_order(bigint, text, text) from public, anon;
grant execute on function public.place_order(bigint, text, text) to authenticated;
