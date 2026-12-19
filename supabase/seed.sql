insert into public.businesses (id, name, status)
values ('11111111-1111-4111-8111-111111111111', 'Maama Bakers Demo', 'active')
on conflict (id) do update set name = excluded.name, status = excluded.status;

insert into public.brands (id, business_id, name, slug, status)
values ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Maama Bakers', 'maama-bakers', 'active')
on conflict (id) do update set name = excluded.name, status = excluded.status;

insert into public.branches (id, business_id, brand_id, name, slug, address, phone, status)
values
  ('33333333-3333-4333-8333-333333333331', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Uppal', 'uppal', 'Demo address - confirm before launch', '+910000000001', 'published'),
  ('33333333-3333-4333-8333-333333333332', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Mansoorabad', 'mansoorabad', 'Demo address - confirm before launch', '+910000000002', 'published'),
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Kothapet', 'kothapet', 'Demo address - confirm before launch', '+910000000003', 'published'),
  ('33333333-3333-4333-8333-333333333334', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'Alkapuri', 'alkapuri', 'Demo address - confirm before launch', '+910000000004', 'published')
on conflict (id) do update
set name = excluded.name, address = excluded.address, phone = excluded.phone, status = excluded.status;
