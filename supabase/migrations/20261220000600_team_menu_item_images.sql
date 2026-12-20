create or replace function public.team_menu_branches()
returns table (id uuid, name text, status public.branch_status, is_ordering_open boolean)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.name, b.status, b.is_ordering_open
  from public.branches b
  where auth.uid() is not null and b.status <> 'archived'
    and public.has_branch_access(b.id, array['owner', 'manager', 'staff']::public.member_role[])
  order by b.name, b.id;
$$;

create or replace function public.team_branch_menu(p_branch_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_branch public.branches%rowtype;
begin
  if auth.uid() is null or not public.has_branch_access(p_branch_id, array['owner', 'manager', 'staff']::public.member_role[]) then
    raise exception using errcode = '42501', message = 'Branch access required';
  end if;
  select * into v_branch from public.branches b where b.id = p_branch_id and b.status <> 'archived';
  if not found then
    raise exception using errcode = '22023', message = 'Branch is unavailable';
  end if;

  if exists (
    select 1 from public.offer_lines ol
    join public.offers o on o.id = ol.offer_id
    join public.branch_variants bv on bv.branch_id = o.branch_id and bv.variant_id = ol.variant_id
    join public.product_variants v on v.id = bv.variant_id
    join public.products p on p.id = v.product_id
    where o.branch_id = p_branch_id and bv.is_enabled and v.is_active and p.status = 'active' and p.brand_id = v_branch.brand_id
      and o.status = 'active' and o.starts_at <= now() and o.ends_at > now()
      and (ol.allocation is null or ol.reserved + ol.sold < ol.allocation)
    group by ol.variant_id
    having count(*) > 1 or bool_or(ol.offer_price_paise >= coalesce(bv.price_override_paise, v.standard_price_paise))
  ) then
    raise exception using errcode = '22023', message = 'A deal price is invalid or conflicting';
  end if;

  return pg_catalog.jsonb_build_object(
    'branch', pg_catalog.jsonb_build_object('id', v_branch.id, 'name', v_branch.name,
      'status', v_branch.status, 'is_ordering_open', v_branch.is_ordering_open),
    'products', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', p.id, 'name', p.name, 'image_path', p.image_path, 'dietary_labels', p.dietary_labels,
        'categories', case when c.id is null then null else pg_catalog.jsonb_build_object('name', c.name, 'sort_order', c.sort_order) end,
        'product_variants', variants.items
      ) order by p.sort_order, p.name, p.id)
      from public.products p
      left join public.categories c on c.id = p.category_id
      cross join lateral (
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'id', v.id, 'name', v.name,
          'price_paise', coalesce(deal.offer_price_paise, bv.price_override_paise, v.standard_price_paise),
          'regular_price_paise', coalesce(bv.price_override_paise, v.standard_price_paise),
          'available', bv.on_hand > bv.reserved,
          'deal', case when deal.offer_id is null then null else pg_catalog.jsonb_build_object(
            'id', deal.offer_id, 'title', deal.title, 'ends_at', deal.ends_at, 'remaining', deal.remaining) end
        ) order by v.sort_order, v.name, v.id) as items
        from public.product_variants v
        join public.branch_variants bv on bv.variant_id = v.id and bv.branch_id = p_branch_id and bv.is_enabled
        left join lateral (
          select o.id as offer_id, o.title, o.ends_at, ol.offer_price_paise,
            case when ol.allocation is null then null else ol.allocation - ol.reserved - ol.sold end as remaining
          from public.offer_lines ol join public.offers o on o.id = ol.offer_id
          where ol.variant_id = v.id and o.branch_id = p_branch_id and o.status = 'active'
            and o.starts_at <= now() and o.ends_at > now()
            and (ol.allocation is null or ol.reserved + ol.sold < ol.allocation)
          limit 1
        ) deal on true
        where v.product_id = p.id and v.is_active
      ) variants
      where p.brand_id = v_branch.brand_id and p.status = 'active' and variants.items is not null
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.managed_item_images()
returns table (id uuid, brand_id uuid, name text, image_path text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not (public.is_platform_admin() or exists (
    select 1 from public.business_memberships m
    where m.user_id = auth.uid() and m.branch_id is null and m.is_active and m.role = 'owner'
  )) then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required';
  end if;
  return query select p.id, p.brand_id, p.name, p.image_path from public.products p
    where p.status = 'active' and public.can_manage_catalogue(p.brand_id)
    order by p.name, p.id;
end;
$$;

create or replace function public.item_image_target(p_product_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_product public.products%rowtype;
begin
  select * into v_product from public.products p where p.id = p_product_id and p.status = 'active';
  if not found or not public.can_manage_catalogue(v_product.brand_id) then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required';
  end if;
  return pg_catalog.jsonb_build_object('brand_id', v_product.brand_id, 'image_path', v_product.image_path);
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogue-images', 'catalogue-images', true, 4194304, array['image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.can_manage_item_image(p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
    and exists (
      select 1 from public.products p
      where p.brand_id::text = pg_catalog.split_part(p_name, '/', 1)
        and p.id::text = pg_catalog.split_part(p_name, '/', 2)
        and p.status = 'active' and public.can_manage_catalogue(p.brand_id)
    );
$$;

create or replace function public.can_delete_item_image(p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.can_manage_item_image(p_name) and not exists (
    select 1 from public.products p where p.image_path = '/api/item-images/' || p_name
  );
$$;

drop policy if exists "Catalogue image uploads" on storage.objects;
create policy "Catalogue image uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'catalogue-images' and public.can_manage_item_image(name));
drop policy if exists "Catalogue image management read" on storage.objects;
create policy "Catalogue image management read" on storage.objects for select to authenticated
  using (bucket_id = 'catalogue-images' and public.can_manage_item_image(name));
drop policy if exists "Catalogue image cleanup" on storage.objects;
create policy "Catalogue image cleanup" on storage.objects for delete to authenticated
  using (bucket_id = 'catalogue-images' and public.can_delete_item_image(name));

create table if not exists public.catalogue_image_versions (
  object_name text primary key,
  product_id uuid not null references public.products(id) on delete cascade
);
alter table public.catalogue_image_versions enable row level security;

create or replace function public.set_item_image(p_product_id uuid, p_object_name text, p_expected_path text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_product public.products%rowtype;
  v_path text;
begin
  select * into v_product from public.products p where p.id = p_product_id and p.status = 'active' for update;
  if not found or not public.can_manage_catalogue(v_product.brand_id)
    or not public.can_manage_item_image(p_object_name)
    or pg_catalog.split_part(p_object_name, '/', 2) <> p_product_id::text then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required';
  end if;
  if v_product.image_path is distinct from p_expected_path then
    raise exception using errcode = '40001', message = 'The item image changed. Refresh and try again';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'catalogue-images' and o.name = p_object_name) then
    raise exception using errcode = '22023', message = 'Uploaded image was not found';
  end if;
  insert into public.catalogue_image_versions (object_name, product_id) values (p_object_name, p_product_id);
  v_path := '/api/item-images/' || p_object_name;
  update public.products set image_path = v_path, updated_at = now() where id = p_product_id;
  return v_path;
end;
$$;

revoke all on function public.team_menu_branches(), public.team_branch_menu(uuid),
  public.managed_item_images(), public.item_image_target(uuid), public.can_manage_item_image(text), public.can_delete_item_image(text),
  public.set_item_image(uuid, text, text) from public, anon;
grant execute on function public.team_menu_branches(), public.team_branch_menu(uuid),
  public.managed_item_images(), public.item_image_target(uuid), public.can_manage_item_image(text), public.can_delete_item_image(text),
  public.set_item_image(uuid, text, text) to authenticated;
