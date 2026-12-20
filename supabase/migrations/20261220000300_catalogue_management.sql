create table if not exists public.managed_catalogue_products (
  product_id uuid primary key references public.products(id) on delete cascade,
  all_future_branches boolean not null,
  version bigint not null default 1
);
alter table public.managed_catalogue_products enable row level security;

create or replace function public.can_manage_catalogue(p_brand_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.brands b
    where b.id = p_brand_id and b.status = 'active'
      and (public.is_platform_admin() or exists (
        select 1 from public.business_memberships m
        where m.user_id = auth.uid() and m.business_id = b.business_id
          and m.branch_id is null and m.is_active and m.role = 'owner'
      ))
  );
$$;

create or replace function public.catalogue_branch_lock()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('catalogue:' || new.brand_id::text, 0));
  return new;
end;
$$;

create or replace function public.catalogue_add_new_branch()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.branch_variants (branch_id, variant_id)
  select new.id, v.id
  from public.managed_catalogue_products m
  join public.products p on p.id = m.product_id
  join public.product_variants v on v.product_id = p.id
  where m.all_future_branches and p.brand_id = new.brand_id
    and p.status = 'active' and v.is_active;
  return new;
end;
$$;

create or replace trigger catalogue_branch_lock before insert on public.branches
for each row execute function public.catalogue_branch_lock();
create or replace trigger catalogue_add_new_branch after insert on public.branches
for each row execute function public.catalogue_add_new_branch();

create or replace function public.managed_catalogue()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not (
    public.is_platform_admin() or exists (
      select 1 from public.business_memberships m
      where m.user_id = auth.uid() and m.branch_id is null and m.is_active and m.role = 'owner'
    )
  ) then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required';
  end if;
  return pg_catalog.jsonb_build_object(
    'brands', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', b.id, 'name', b.name) order by b.name)
      from public.brands b where public.can_manage_catalogue(b.id)), '[]'::jsonb),
    'categories', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', c.id, 'brand_id', c.brand_id, 'name', c.name) order by c.name)
      from public.categories c where c.is_active and public.can_manage_catalogue(c.brand_id)), '[]'::jsonb),
    'branches', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', b.id, 'brand_id', b.brand_id, 'name', b.name, 'status', b.status) order by b.name)
      from public.branches b where public.can_manage_catalogue(b.brand_id)), '[]'::jsonb),
    'products', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id', p.id, 'name', p.name, 'brand_id', p.brand_id, 'all_branches', m.all_future_branches, 'version', m.version,
      'variants', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', v.id, 'name', v.name,
        'stock', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'branch_id', bv.branch_id, 'on_hand', bv.on_hand, 'reserved', bv.reserved, 'version', bv.version, 'is_enabled', bv.is_enabled
        ) order by bv.branch_id) from public.branch_variants bv where bv.variant_id = v.id), '[]'::jsonb)
      ) order by v.sort_order, v.name) from public.product_variants v where v.product_id = p.id and v.is_active), '[]'::jsonb)
    ) order by p.name) from public.managed_catalogue_products m
      join public.products p on p.id = m.product_id where p.status = 'active' and public.can_manage_catalogue(p.brand_id)), '[]'::jsonb)
  );
end;
$$;

create or replace function public.create_catalogue_product(
  p_brand_id uuid, p_category_id uuid, p_name text, p_description text, p_food_type text,
  p_all_branches boolean, p_branch_ids uuid[], p_variants jsonb
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_product uuid;
  v_variant uuid;
  v_branch uuid;
  v_row jsonb;
  v_quantity integer;
  v_price integer;
  v_name text;
  v_index integer := 0;
begin
  if not public.can_manage_catalogue(p_brand_id) then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('catalogue:' || p_brand_id::text, 0));
  if p_name is null or char_length(trim(p_name)) not between 1 and 100
    or p_description is null or char_length(p_description) > 500
    or p_food_type is null or p_food_type not in ('unknown', 'veg', 'non_veg', 'egg')
    or p_all_branches is null or p_branch_ids is null or cardinality(p_branch_ids) = 0
    or p_variants is null or pg_catalog.jsonb_typeof(p_variants) <> 'array'
    or pg_catalog.jsonb_array_length(p_variants) not between 1 and 20
    or not exists (select 1 from public.categories where id = p_category_id and brand_id = p_brand_id and is_active)
    or cardinality(p_branch_ids) <> (select count(distinct b.id) from public.branches b where b.id = any(p_branch_ids) and b.brand_id = p_brand_id)
    or (p_all_branches and cardinality(p_branch_ids) <> (select count(*) from public.branches b where b.brand_id = p_brand_id))
  then
    raise exception using errcode = '22023', message = 'Invalid product, category, branches or sizes';
  end if;
  if exists (select 1 from public.products p where p.brand_id = p_brand_id and p.status = 'active' and lower(trim(p.name)) = lower(trim(p_name))) then
    raise exception using errcode = '23505', message = 'An active item with this name already exists';
  end if;

  insert into public.products (brand_id, category_id, external_key, name, description, dietary_labels)
  values (p_brand_id, p_category_id, pg_catalog.gen_random_uuid()::text, trim(p_name), trim(p_description),
    case p_food_type when 'veg' then array['vegetarian'] when 'non_veg' then array['non_vegetarian']
      when 'egg' then array['non_vegetarian', 'contains_egg'] else array[]::text[] end)
  returning id into v_product;
  insert into public.managed_catalogue_products (product_id, all_future_branches) values (v_product, p_all_branches);
  for v_row in select value from pg_catalog.jsonb_array_elements(p_variants) loop
    v_name := trim(v_row->>'name');
    if v_name is null or char_length(v_name) not between 1 and 100
      or (v_row->>'pricePaise') is null or (v_row->>'pricePaise') !~ '^[0-9]{1,9}$'
      or (v_row->>'pricePaise')::integer < 1
      or pg_catalog.jsonb_typeof(v_row->'stock') is distinct from 'object'
      or exists (select 1 from public.product_variants v where v.product_id = v_product and lower(v.name) = lower(v_name))
    then
      raise exception using errcode = '22023', message = 'Each size needs a unique name and a valid price';
    end if;
    v_price := (v_row->>'pricePaise')::integer;
    insert into public.product_variants (product_id, external_key, name, standard_price_paise, sort_order)
    values (v_product, pg_catalog.gen_random_uuid()::text, v_name, v_price, v_index) returning id into v_variant;
    v_index := v_index + 1;
    foreach v_branch in array p_branch_ids loop
      if (v_row->'stock'->>v_branch::text) is null or (v_row->'stock'->>v_branch::text) !~ '^[0-9]{1,6}$'
        or (v_row->'stock'->>v_branch::text)::integer > 100000 then
        raise exception using errcode = '22023', message = 'Enter a valid stock quantity for every selected branch and size';
      end if;
      v_quantity := (v_row->'stock'->>v_branch::text)::integer;
      insert into public.branch_variants (branch_id, variant_id, on_hand) values (v_branch, v_variant, v_quantity);
      if v_quantity > 0 then
        insert into public.stock_movements (branch_id, variant_id, actor_id, delta, reason, idempotency_key)
        values (v_branch, v_variant, auth.uid(), v_quantity, 'opening_stock', pg_catalog.gen_random_uuid());
      end if;
    end loop;
  end loop;
  return v_product;
end;
$$;

create or replace function public.set_catalogue_branches(p_product_id uuid, p_all_branches boolean, p_branch_ids uuid[], p_version bigint)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_brand uuid;
  v_version bigint;
begin
  select p.brand_id into v_brand from public.products p
    join public.managed_catalogue_products m on m.product_id = p.id
    where p.id = p_product_id and p.status = 'active';
  if v_brand is null or not public.can_manage_catalogue(v_brand) then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('catalogue:' || v_brand::text, 0));
  select version into v_version from public.managed_catalogue_products where product_id = p_product_id for update;
  if p_version is null or p_version <> v_version then
    raise exception using errcode = '40001', message = 'Branch selection changed. Reload and try again';
  end if;
  if p_all_branches is null or p_branch_ids is null or cardinality(p_branch_ids) = 0
    or cardinality(p_branch_ids) <> (select count(distinct b.id) from public.branches b where b.id = any(p_branch_ids) and b.brand_id = v_brand)
    or (p_all_branches and cardinality(p_branch_ids) <> (select count(*) from public.branches b where b.brand_id = v_brand))
  then
    raise exception using errcode = '22023', message = 'Select valid branches for this brand';
  end if;
  perform 1 from public.branch_variants bv join public.product_variants v on v.id = bv.variant_id
    where v.product_id = p_product_id order by bv.variant_id, bv.branch_id for update of bv;
  if exists (
    select 1 from public.offers o join public.offer_lines ol on ol.offer_id = o.id
      join public.product_variants v on v.id = ol.variant_id
      where v.product_id = p_product_id and not (o.branch_id = any(p_branch_ids))
        and o.status in ('scheduled', 'active') and o.ends_at > now()
  ) then
    raise exception using errcode = '22023', message = 'Stop active or scheduled deals before removing a branch';
  end if;
  update public.branch_variants bv set is_enabled = false, version = version + 1, updated_at = now()
    from public.product_variants v where bv.variant_id = v.id and v.product_id = p_product_id
      and bv.is_enabled and not (bv.branch_id = any(p_branch_ids));
  insert into public.branch_variants (branch_id, variant_id)
    select branch_id, v.id from pg_catalog.unnest(p_branch_ids) as branch_id
      cross join public.product_variants v where v.product_id = p_product_id and v.is_active
    on conflict (branch_id, variant_id) do update
      set is_enabled = true, version = public.branch_variants.version + 1, updated_at = now()
      where not public.branch_variants.is_enabled;
  update public.managed_catalogue_products set all_future_branches = p_all_branches, version = version + 1 where product_id = p_product_id;
end;
$$;

create or replace function public.set_catalogue_stock(p_variant_id uuid, p_branch_id uuid, p_on_hand integer, p_version bigint)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_stock public.branch_variants%rowtype;
  v_brand uuid;
begin
  select p.brand_id into v_brand from public.product_variants v
    join public.products p on p.id = v.product_id
    join public.managed_catalogue_products m on m.product_id = p.id
    where v.id = p_variant_id and v.is_active and p.status = 'active';
  if v_brand is null or not public.can_manage_catalogue(v_brand) then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required';
  end if;
  select * into v_stock from public.branch_variants where variant_id = p_variant_id and branch_id = p_branch_id for update;
  if not found then raise exception using errcode = '22023', message = 'Item is not listed at this branch'; end if;
  if p_on_hand is null or p_on_hand < v_stock.reserved or p_on_hand > 100000 then
    raise exception using errcode = '22023', message = 'Stock cannot be below reserved units or above 100000';
  end if;
  if p_version is null or p_version <> v_stock.version then
    raise exception using errcode = '40001', message = 'Stock changed. Reload and try again';
  end if;
  if p_on_hand <> v_stock.on_hand then
    update public.branch_variants set on_hand = p_on_hand, version = version + 1, updated_at = now()
      where variant_id = p_variant_id and branch_id = p_branch_id;
    insert into public.stock_movements (branch_id, variant_id, actor_id, delta, reason, idempotency_key)
    values (p_branch_id, p_variant_id, auth.uid(), p_on_hand - v_stock.on_hand, 'correction', pg_catalog.gen_random_uuid());
  end if;
end;
$$;

revoke all on public.managed_catalogue_products from public, anon, authenticated;
revoke all on function public.can_manage_catalogue(uuid) from public, anon, authenticated;
revoke all on function public.catalogue_branch_lock() from public, anon, authenticated;
revoke all on function public.catalogue_add_new_branch() from public, anon, authenticated;
revoke all on function public.managed_catalogue() from public, anon;
revoke all on function public.create_catalogue_product(uuid, uuid, text, text, text, boolean, uuid[], jsonb) from public, anon;
revoke all on function public.set_catalogue_branches(uuid, boolean, uuid[], bigint) from public, anon;
revoke all on function public.set_catalogue_stock(uuid, uuid, integer, bigint) from public, anon;
grant execute on function public.managed_catalogue() to authenticated;
grant execute on function public.create_catalogue_product(uuid, uuid, text, text, text, boolean, uuid[], jsonb) to authenticated;
grant execute on function public.set_catalogue_branches(uuid, boolean, uuid[], bigint) to authenticated;
grant execute on function public.set_catalogue_stock(uuid, uuid, integer, bigint) to authenticated;
