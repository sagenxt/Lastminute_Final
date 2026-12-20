alter table public.offer_lines alter column allocation drop not null;

create or replace view public.public_offer_prices with (security_invoker = false) as
  select o.branch_id, ol.offer_id, ol.variant_id, ol.offer_price_paise, o.title, o.ends_at,
    case when ol.allocation is null then null else ol.allocation - ol.reserved - ol.sold end as remaining
  from public.offer_lines ol
  join public.offers o on o.id = ol.offer_id
  join public.branches b on b.id = o.branch_id
  where o.status = 'active' and o.starts_at <= now() and o.ends_at > now()
    and b.status = 'published'
    and (ol.allocation is null or ol.reserved + ol.sold < ol.allocation);

create or replace function public.hot_deals_version()
returns integer language sql immutable set search_path = ''
as $$ select 1; $$;
grant execute on function public.hot_deals_version() to anon, authenticated;

create or replace function public.deal_branches()
returns table (id uuid, name text)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.name from public.branches b
  where b.status = 'published'
    and public.has_branch_access(b.id, array['owner']::public.member_role[])
  order by b.name;
$$;

create or replace function public.publish_deal(
  p_branch_id uuid,
  p_variant_id uuid,
  p_title text,
  p_ends_at timestamptz,
  p_discount_type text,
  p_discount_value integer,
  p_allocation integer default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_business_id uuid;
  v_regular integer;
  v_price integer;
  v_offer_id uuid;
begin
  if auth.uid() is null or not public.has_branch_access(p_branch_id, array['owner']::public.member_role[]) then
    raise exception using errcode = '42501', message = 'Owner or Admin permission required';
  end if;
  if p_title is null or length(trim(p_title)) not between 1 and 100
    or p_ends_at is null or p_ends_at <= now()
    or p_discount_type not in ('price', 'percent') or p_discount_type is null
    or p_discount_value is null or p_discount_value <= 0
    or (p_allocation is not null and p_allocation <= 0) then
    raise exception using errcode = '22023', message = 'Deal details are invalid';
  end if;

  select b.business_id, coalesce(bv.price_override_paise, pv.standard_price_paise)
    into v_business_id, v_regular
    from public.branch_variants bv
    join public.branches b on b.id = bv.branch_id
    join public.product_variants pv on pv.id = bv.variant_id
    join public.products p on p.id = pv.product_id
    where bv.branch_id = p_branch_id and bv.variant_id = p_variant_id
      and b.status = 'published' and b.is_ordering_open and bv.is_enabled
      and pv.is_active and p.status = 'active' and p.brand_id = b.brand_id
    for update of bv;
  if not found then
    raise exception using errcode = 'P0001', message = 'Item is unavailable at this branch';
  end if;
  if exists (
    select 1 from public.offer_lines ol join public.offers o on o.id = ol.offer_id
    where o.branch_id = p_branch_id and ol.variant_id = p_variant_id
      and o.status = 'active' and o.ends_at > now()
  ) then
    raise exception using errcode = 'P0001', message = 'This item already has an active deal';
  end if;

  if p_discount_type = 'percent' then
    if p_discount_value >= 10000 then
      raise exception using errcode = '22023', message = 'Discount must be less than 100 percent';
    end if;
    v_price := v_regular - round(v_regular::numeric * p_discount_value / 10000)::integer;
  else
    v_price := p_discount_value;
  end if;
  if v_price <= 0 or v_price >= v_regular then
    raise exception using errcode = '22023', message = 'Deal price must be positive and below the regular price';
  end if;

  insert into public.offers (business_id, branch_id, title, status, starts_at, ends_at, created_by)
    values (v_business_id, p_branch_id, trim(p_title), 'active', now(), p_ends_at, auth.uid())
    returning id into v_offer_id;
  insert into public.offer_lines (offer_id, variant_id, offer_price_paise, allocation)
    values (v_offer_id, p_variant_id, v_price, p_allocation);
  return v_offer_id;
end;
$$;

create or replace function public.stop_deal(p_offer_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_branch_id uuid;
  v_variant_id uuid;
begin
  select o.branch_id into v_branch_id from public.offers o where o.id = p_offer_id;
  if not found or auth.uid() is null
    or not public.has_branch_access(v_branch_id, array['owner']::public.member_role[]) then
    raise exception using errcode = '42501', message = 'Owner or Admin permission required';
  end if;
  for v_variant_id in select ol.variant_id from public.offer_lines ol where ol.offer_id = p_offer_id order by ol.variant_id
  loop
    perform 1 from public.branch_variants
      where branch_id = v_branch_id and variant_id = v_variant_id for update;
  end loop;
  update public.offers set status = 'paused' where id = p_offer_id and status = 'active';
  if not found then
    raise exception using errcode = 'P0001', message = 'Deal is no longer active';
  end if;
end;
$$;

revoke all on function public.deal_branches() from public, anon;
revoke all on function public.publish_deal(uuid, uuid, text, timestamptz, text, integer, integer) from public, anon;
revoke all on function public.stop_deal(uuid) from public, anon;
grant execute on function public.deal_branches() to authenticated;
grant execute on function public.publish_deal(uuid, uuid, text, timestamptz, text, integer, integer) to authenticated;
grant execute on function public.stop_deal(uuid) to authenticated;

create or replace function public.submit_order(
  p_branch_id uuid,
  p_customer_name text,
  p_lines jsonb,
  p_idempotency_key uuid,
  p_pickup_slot_id uuid default null,
  p_special_instructions text default ''
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_customer_id uuid := auth.uid();
  v_branch public.branches%rowtype;
  v_profile public.profiles%rowtype;
  v_line record;
  v_inventory public.branch_variants%rowtype;
  v_offer_line public.offer_lines%rowtype;
  v_order_id uuid;
  v_total integer := 0;
  v_regular integer;
  v_price integer;
  v_offer_id uuid;
  v_line_count integer;
  v_unique_count integer;
  v_offer_count integer;
  v_saved_lines jsonb := '[]'::jsonb;
  v_slot public.pickup_slots%rowtype;
  v_estimate timestamptz;
begin
  if v_customer_id is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  if p_idempotency_key is null then raise exception using errcode = '22023', message = 'Idempotency key required'; end if;
  if p_customer_name is null or length(trim(p_customer_name)) not between 1 and 80 then
    raise exception using errcode = '22023', message = 'Customer name is required';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception using errcode = '22023', message = 'At least one order item is required';
  end if;
  select count(*), count(distinct value ->> 'variant_id')
    into v_line_count, v_unique_count from jsonb_array_elements(p_lines);
  if v_line_count <> v_unique_count then raise exception using errcode = '22023', message = 'Duplicate variant lines are not allowed'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity integer, expected_unit_price_paise integer)
    where l.variant_id is null or l.quantity is null or l.quantity <= 0 or l.quantity > 100
      or l.expected_unit_price_paise <= 0
  ) then raise exception using errcode = '22023', message = 'Invalid item quantity or price'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_customer_id::text || p_idempotency_key::text, 0));
  select o.id into v_order_id from public.orders o
    where o.customer_id = v_customer_id and o.idempotency_key = p_idempotency_key;
  if v_order_id is not null then return v_order_id; end if;

  select * into v_branch from public.branches where id = p_branch_id for share;
  if not found or v_branch.status <> 'published' or not v_branch.is_ordering_open then
    raise exception using errcode = 'P0001', message = 'Branch is not accepting orders';
  end if;
  select * into v_profile from public.profiles where id = v_customer_id;
  if not found or v_profile.phone is null then
    raise exception using errcode = 'P0001', message = 'Verified mobile number is required to order';
  end if;

  if p_pickup_slot_id is not null then
    select * into v_slot from public.pickup_slots
      where id = p_pickup_slot_id and branch_id = p_branch_id and is_active for update;
    if not found or v_slot.cutoff_at <= now() or v_slot.reserved >= v_slot.capacity then
      raise exception using errcode = 'P0001', message = 'Pickup slot is no longer available';
    end if;
    v_estimate := v_slot.starts_at;
  else
    v_estimate := null;
  end if;

  for v_line in
    select l.variant_id, l.quantity, coalesce(l.customizations, '{}'::jsonb) as customizations,
      l.expected_unit_price_paise
    from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity integer, customizations jsonb, expected_unit_price_paise integer)
    order by l.variant_id
  loop
    if coalesce((v_line.customizations ->> 'custom_cake')::boolean, false)
      and (p_pickup_slot_id is null or v_slot.starts_at < now() + interval '2 hours') then
      raise exception using errcode = 'P0001', message = 'Custom cakes require a pickup time at least two hours from now';
    end if;
    select * into v_inventory from public.branch_variants
      where branch_id = p_branch_id and variant_id = v_line.variant_id and is_enabled for update;
    if not found then raise exception using errcode = 'P0001', message = 'Item is unavailable at this branch'; end if;
    if v_inventory.on_hand - v_inventory.reserved < v_line.quantity then
      raise exception using errcode = 'P0001', message = 'Requested quantity is no longer available';
    end if;

    select pv.standard_price_paise into v_regular
      from public.product_variants pv join public.products p on p.id = pv.product_id
      where pv.id = v_line.variant_id and pv.is_active and p.status = 'active';
    if v_regular is null then raise exception using errcode = 'P0001', message = 'Product is unavailable'; end if;
    v_regular := coalesce(v_inventory.price_override_paise, v_regular);
    v_price := v_regular;
    v_offer_id := null;

    select count(*) into v_offer_count
      from public.offer_lines ol join public.offers ofr on ofr.id = ol.offer_id
      where ofr.branch_id = p_branch_id and ofr.status = 'active'
        and ofr.starts_at <= now() and ofr.ends_at > now() and ol.variant_id = v_line.variant_id
        and (ol.allocation is null or ol.reserved + ol.sold < ol.allocation);
    if v_offer_count > 1 then
      raise exception using errcode = 'P0001', message = 'Conflicting deals; contact the branch';
    end if;
    select ol.* into v_offer_line
      from public.offer_lines ol join public.offers ofr on ofr.id = ol.offer_id
      where ofr.branch_id = p_branch_id and ofr.status = 'active'
        and ofr.starts_at <= now() and ofr.ends_at > now() and ol.variant_id = v_line.variant_id
        and (ol.allocation is null or ol.reserved + ol.sold < ol.allocation)
      for update of ol;
    if found then
      if v_offer_line.allocation is not null
        and v_line.quantity > v_offer_line.allocation - v_offer_line.reserved - v_offer_line.sold then
        raise exception using errcode = 'P0001', message = 'Offer allocation changed; review the updated price';
      end if;
      if v_offer_line.offer_price_paise >= v_regular then
        raise exception using errcode = 'P0001', message = 'Offer price is invalid';
      end if;
      v_price := v_offer_line.offer_price_paise;
      v_offer_id := v_offer_line.id;
      update public.offer_lines set reserved = reserved + v_line.quantity where id = v_offer_line.id;
    end if;
    if v_line.expected_unit_price_paise is not null and v_line.expected_unit_price_paise <> v_price then
      raise exception using errcode = 'P0001', message = 'Price changed; review your cart before ordering';
    end if;

    update public.branch_variants
      set reserved = reserved + v_line.quantity, version = version + 1, updated_at = now()
      where branch_id = p_branch_id and variant_id = v_line.variant_id;
    v_total := v_total + v_price * v_line.quantity;
    v_saved_lines := v_saved_lines || jsonb_build_array(jsonb_build_object(
      'variant_id', v_line.variant_id, 'quantity', v_line.quantity, 'regular_price', v_regular,
      'effective_price', v_price, 'offer_line_id', v_offer_id, 'customizations', v_line.customizations
    ));
  end loop;

  insert into public.orders (
    business_id, branch_id, customer_id, customer_name, customer_phone, subtotal_paise, total_paise,
    pickup_slot_id, estimated_pickup_at, special_instructions, idempotency_key
  ) values (
    v_branch.business_id, p_branch_id, v_customer_id, trim(p_customer_name), v_profile.phone, v_total, v_total,
    p_pickup_slot_id, v_estimate, coalesce(p_special_instructions, ''), p_idempotency_key
  ) returning id into v_order_id;
  for v_line in select value from jsonb_array_elements(v_saved_lines)
  loop
    insert into public.order_lines (
      order_id, variant_id, product_name_snapshot, variant_name_snapshot, quantity,
      regular_unit_price_paise, effective_unit_price_paise, offer_line_id, customizations
    )
    select v_order_id, pv.id, p.name, pv.name, (v_line.value ->> 'quantity')::integer,
      (v_line.value ->> 'regular_price')::integer, (v_line.value ->> 'effective_price')::integer,
      nullif(v_line.value ->> 'offer_line_id', '')::uuid, coalesce(v_line.value -> 'customizations', '{}'::jsonb)
    from public.product_variants pv join public.products p on p.id = pv.product_id
    where pv.id = (v_line.value ->> 'variant_id')::uuid;
  end loop;
  if p_pickup_slot_id is not null then
    update public.pickup_slots set reserved = reserved + 1 where id = p_pickup_slot_id;
  end if;
  insert into public.order_events (order_id, actor_id, new_status, note)
    values (v_order_id, v_customer_id, 'submitted', 'Order placed');
  return v_order_id;
end;
$$;
