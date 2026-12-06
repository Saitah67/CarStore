-- CarVista backend. Run this whole file in Supabase SQL Editor.

-- =========================================================
-- ADMIN ACCESS
-- Add trusted admin accounts to this table using the SQL at the end.
-- =========================================================
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- =========================================================
-- CARS
-- =========================================================
create table if not exists public.cars (
  id bigint generated always as identity primary key,
  car_name text not null,
  make text not null default 'Other',
  model text not null default '',
  car_description text not null,
  car_cost numeric not null check (car_cost > 0),
  car_photo text not null,
  stock integer not null default 1 check (stock >= 0),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.cars add column if not exists stock integer not null default 1;
alter table public.cars add column if not exists make text not null default 'Other';
alter table public.cars add column if not exists model text not null default '';
update public.cars set model = car_name where trim(model) = '';
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'cars_stock_nonnegative'
      and conrelid = 'public.cars'::regclass
  ) then
    alter table public.cars
      add constraint cars_stock_nonnegative check (stock >= 0);
  end if;
end;
$$;
alter table public.cars enable row level security;

drop policy if exists "Anyone can view cars" on public.cars;
create policy "Anyone can view cars"
  on public.cars for select
  using (true);

drop policy if exists "Signed-in users can add cars" on public.cars;
drop policy if exists "Admins can add cars" on public.cars;
create policy "Admins can add cars"
  on public.cars for insert
  to authenticated
  with check (public.is_admin() and auth.uid() = created_by);

drop policy if exists "Admins can update cars" on public.cars;
create policy "Admins can update cars"
  on public.cars for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete cars" on public.cars;
create policy "Admins can delete cars"
  on public.cars for delete
  to authenticated
  using (public.is_admin());

-- =========================================================
-- PHOTO STORAGE (public bucket, images only, max 5 MB)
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
drop policy if exists "Admins can upload car photos" on storage.objects;
create policy "Admins can upload car photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'car-photos' and public.is_admin());

drop policy if exists "Admins can update car photos" on storage.objects;
create policy "Admins can update car photos"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'car-photos' and public.is_admin())
  with check (bucket_id = 'car-photos' and public.is_admin());

drop policy if exists "Admins can delete car photos" on storage.objects;
create policy "Admins can delete car photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'car-photos' and public.is_admin());

-- =========================================================
-- ORDERS
-- =========================================================
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  car_id bigint not null references public.cars(id) on delete restrict,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  phone text not null,
  mpesa_code text not null unique,
  amount numeric not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;

drop policy if exists "Buyers can view their own orders" on public.orders;
create policy "Buyers can view their own orders"
  on public.orders for select
  to authenticated
  using (auth.uid() = buyer_id or public.is_admin());

drop policy if exists "Admins can update orders" on public.orders;

create or replace function public.place_order(
  p_car_id bigint,
  p_phone text,
  p_mpesa_code text
) returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cost numeric;
  v_stock integer;
  v_code text := upper(trim(p_mpesa_code));
  v_id bigint;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first';
  end if;

  select car_cost, stock into v_cost, v_stock
  from public.cars where id = p_car_id for update;
  if v_cost is null then
    raise exception 'Car not found';
  end if;
  if v_stock < 1 then
    raise exception 'This car is out of stock';
  end if;
  if trim(coalesce(p_phone, '')) = '' then
    raise exception 'Enter the phone number used for payment';
  end if;
  if v_code !~ '^[A-Z0-9]{10}$' then
    raise exception 'Enter the 10-character M-Pesa code from your confirmation SMS';
  end if;

  insert into public.orders (car_id, buyer_id, phone, mpesa_code, amount)
  values (p_car_id, auth.uid(), trim(p_phone), v_code, v_cost)
  returning id into v_id;

  update public.cars set stock = stock - 1 where id = p_car_id;
  return v_id;
end;
$$;

revoke all on function public.place_order(bigint, text, text) from public, anon;
grant execute on function public.place_order(bigint, text, text) to authenticated;

create or replace function public.update_order_status(
  p_order_id bigint,
  p_status text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_car_id bigint;
  v_status text;
begin
  if not public.is_admin() then
    raise exception 'Only admins can update orders';
  end if;
  if p_status not in ('confirmed', 'rejected') then
    raise exception 'Invalid order status';
  end if;

  select car_id, status into v_car_id, v_status
  from public.orders where id = p_order_id for update;
  if v_status is null then
    raise exception 'Order not found';
  end if;
  if v_status <> 'pending' then
    raise exception 'Only pending orders can be updated';
  end if;

  update public.orders set status = p_status where id = p_order_id;
  if p_status = 'rejected' then
    update public.cars set stock = stock + 1 where id = v_car_id;
  end if;
end;
$$;

revoke all on function public.update_order_status(bigint, text) from public, anon;
grant execute on function public.update_order_status(bigint, text) to authenticated;

-- =========================================================
-- CUSTOMER CONTACT MESSAGES
-- =========================================================
create table if not exists public.contact_messages (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null,
  phone text not null default '',
  message text not null,
  status text not null default 'new' check (status in ('new', 'read', 'replied')),
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

-- API grants are paired with the RLS policies above; grants alone never
-- authorize a row operation.
grant select on public.cars to anon, authenticated;
grant insert, update, delete on public.cars to authenticated;
grant select on public.orders to authenticated;
grant insert on public.contact_messages to anon, authenticated;
grant select, update, delete on public.contact_messages to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

drop policy if exists "Visitors can send contact messages" on public.contact_messages;
create policy "Visitors can send contact messages"
  on public.contact_messages for insert
  to anon, authenticated
  with check (
    length(trim(name)) between 1 and 100
    and length(trim(email)) between 3 and 254
    and length(trim(message)) between 1 and 5000
    and length(phone) <= 40
  );

drop policy if exists "Admins can view contact messages" on public.contact_messages;
create policy "Admins can view contact messages"
  on public.contact_messages for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update contact messages" on public.contact_messages;
create policy "Admins can update contact messages"
  on public.contact_messages for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete contact messages" on public.contact_messages;
create policy "Admins can delete contact messages"
  on public.contact_messages for delete
  to authenticated
  using (public.is_admin());

-- =========================================================
-- ADMIN SETUP (run after creating the account in Authentication > Users)
-- Replace the email below with the admin's Supabase Auth email.
-- =========================================================
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'admin@example.com'
-- on conflict (user_id) do nothing;
