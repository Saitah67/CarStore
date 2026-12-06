-- Apply this migration in Supabase SQL Editor for projects created
-- before cars.make and cars.model were added.
alter table public.cars
  add column if not exists make text not null default 'Other';

alter table public.cars
  add column if not exists model text not null default '';

update public.cars
set model = car_name
where trim(model) = '';

notify pgrst, 'reload schema';
