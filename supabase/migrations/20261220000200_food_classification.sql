create or replace function public.managed_food_products()
returns table (id uuid, name text, brand_name text, dietary_labels text[])
language sql stable security definer set search_path = ''
as $$
  select p.id, p.name, b.name, p.dietary_labels
  from public.products p
  join public.brands b on b.id = p.brand_id
  where p.status = 'active' and (
    public.is_platform_admin() or exists (
      select 1 from public.business_memberships m
      where m.user_id = auth.uid() and m.business_id = b.business_id
        and m.branch_id is null and m.is_active and m.role = 'owner'
    )
  )
  order by b.name, p.name, p.id;
$$;

create or replace function public.set_product_food_type(p_product_id uuid, p_food_type text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Owner or Admin permission required';
  end if;
  if p_food_type is null or p_food_type not in ('unknown', 'veg', 'non_veg', 'egg') then
    raise exception using errcode = '22023', message = 'Invalid food type';
  end if;

  update public.products p
  set dietary_labels = array(
    select label from unnest(p.dietary_labels) as label
    where label <> all (array['vegetarian', 'non_vegetarian', 'contains_egg'])
  ) || case p_food_type
    when 'veg' then array['vegetarian']::text[]
    when 'non_veg' then array['non_vegetarian']::text[]
    when 'egg' then array['non_vegetarian', 'contains_egg']::text[]
    else array[]::text[]
  end
  from public.brands b
  where p.id = p_product_id and p.brand_id = b.id and p.status = 'active'
    and (public.is_platform_admin() or exists (
      select 1 from public.business_memberships m
      where m.user_id = auth.uid() and m.business_id = b.business_id
        and m.branch_id is null and m.is_active and m.role = 'owner'
    ));
  if not found then
    raise exception using errcode = '42501', message = 'Owner or Admin permission required';
  end if;
end;
$$;

revoke all on function public.managed_food_products() from public, anon;
revoke all on function public.set_product_food_type(uuid, text) from public, anon;
grant execute on function public.managed_food_products() to authenticated;
grant execute on function public.set_product_food_type(uuid, text) to authenticated;
