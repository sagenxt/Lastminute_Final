create table if not exists public.all_branch_deals (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id),
  variant_id uuid not null references public.product_variants(id),
  title text not null,
  ends_at timestamptz not null,
  discount_type text not null check (discount_type in ('price', 'percent')),
  discount_value integer not null check (discount_value > 0),
  allocation integer check (allocation > 0),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.all_branch_deal_results (
  deal_id uuid not null references public.all_branch_deals(id) on delete cascade,
  branch_id uuid not null references public.branches(id),
  outcome text not null check (outcome in ('pending', 'published', 'skipped')),
  reason text,
  offer_id uuid references public.offers(id),
  primary key (deal_id, branch_id)
);

alter table public.all_branch_deals enable row level security;
alter table public.all_branch_deal_results enable row level security;
revoke all on public.all_branch_deals, public.all_branch_deal_results from public, anon, authenticated;

-- This helper is private; callers must check authorization or be a branch trigger.
create or replace function public.create_branch_deal(
  p_branch_id uuid, p_variant_id uuid, p_title text, p_ends_at timestamptz,
  p_discount_type text, p_discount_value integer, p_allocation integer, p_creator uuid
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_business_id uuid;
  v_regular integer;
  v_price integer;
  v_offer_id uuid;
begin
  if p_creator is null or p_title is null or length(trim(p_title)) not between 1 and 100
    or p_ends_at is null or p_ends_at <= now()
    or p_discount_type is null or p_discount_type not in ('price', 'percent')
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
    values (v_business_id, p_branch_id, trim(p_title), 'active', now(), p_ends_at, p_creator)
    returning id into v_offer_id;
  insert into public.offer_lines (offer_id, variant_id, offer_price_paise, allocation)
    values (v_offer_id, p_variant_id, v_price, p_allocation);
  return v_offer_id;
end;
$$;

create or replace function public.publish_deal(
  p_branch_id uuid, p_variant_id uuid, p_title text, p_ends_at timestamptz,
  p_discount_type text, p_discount_value integer, p_allocation integer default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_branch_access(p_branch_id, array['owner']::public.member_role[]) then
    raise exception using errcode = '42501', message = 'Owner or Admin permission required';
  end if;
  return public.create_branch_deal(p_branch_id, p_variant_id, p_title, p_ends_at,
    p_discount_type, p_discount_value, p_allocation, auth.uid());
end;
$$;

create or replace function public.try_all_branch_deal(p_deal_id uuid, p_branch_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_deal public.all_branch_deals%rowtype;
  v_offer uuid;
  v_reason text;
begin
  select * into v_deal from public.all_branch_deals where id = p_deal_id;
  if not found or v_deal.ends_at <= now() then return; end if;
  perform 1 from public.all_branch_deal_results
    where deal_id = p_deal_id and branch_id = p_branch_id and outcome = 'pending' for update;
  if not found then return; end if;
  begin
    v_offer := public.create_branch_deal(p_branch_id, v_deal.variant_id, v_deal.title, v_deal.ends_at,
      v_deal.discount_type, v_deal.discount_value, v_deal.allocation, v_deal.created_by);
    update public.all_branch_deal_results set outcome = 'published', offer_id = v_offer
      where deal_id = p_deal_id and branch_id = p_branch_id;
  exception when sqlstate 'P0001' or sqlstate '22023' then
    get stacked diagnostics v_reason = message_text;
    update public.all_branch_deal_results set outcome = 'skipped', reason = v_reason
      where deal_id = p_deal_id and branch_id = p_branch_id;
  end;
end;
$$;

create or replace function public.publish_all_branch_deal(
  p_variant_id uuid, p_title text, p_ends_at timestamptz,
  p_discount_type text, p_discount_value integer, p_allocation integer default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_brand uuid;
  v_deal uuid;
  v_branch record;
begin
  select p.brand_id into v_brand from public.product_variants v
    join public.products p on p.id = v.product_id where v.id = p_variant_id;
  if v_brand is null or not public.can_manage_catalogue(v_brand) then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required for all branches';
  end if;
  if p_title is null or length(trim(p_title)) not between 1 and 100
    or p_ends_at is null or p_ends_at <= now()
    or p_discount_type is null or p_discount_type not in ('price', 'percent')
    or p_discount_value is null or p_discount_value <= 0
    or (p_discount_type = 'percent' and p_discount_value >= 10000)
    or (p_allocation is not null and p_allocation <= 0) then
    raise exception using errcode = '22023', message = 'Deal details are invalid';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('catalogue:' || v_brand::text, 0));
  insert into public.all_branch_deals (brand_id, variant_id, title, ends_at, discount_type, discount_value, allocation, created_by)
    values (v_brand, p_variant_id, trim(p_title), p_ends_at, p_discount_type, p_discount_value, p_allocation, auth.uid())
    returning id into v_deal;
  for v_branch in
    select b.id from public.branches b
    where b.status = 'published' and public.has_branch_access(b.id, array['owner']::public.member_role[])
    order by b.id
  loop
    insert into public.all_branch_deal_results (deal_id, branch_id, outcome) values (v_deal, v_branch.id, 'pending');
    perform public.try_all_branch_deal(v_deal, v_branch.id);
  end loop;
  return v_deal;
end;
$$;

create or replace function public.all_branch_deal_new_branch()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_deal record;
begin
  insert into public.all_branch_deal_results (deal_id, branch_id, outcome)
    select d.id, new.id, 'pending' from public.all_branch_deals d
    where d.brand_id = new.brand_id and d.ends_at > now();
  if new.status = 'published' and new.is_ordering_open then
    for v_deal in select r.deal_id from public.all_branch_deal_results r where r.branch_id = new.id order by r.deal_id
    loop
      perform public.try_all_branch_deal(v_deal.deal_id, new.id);
    end loop;
  end if;
  return new;
end;
$$;

create or replace function public.all_branch_deal_publish_branch()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_deal record;
begin
  if (old.status <> 'published' or not old.is_ordering_open)
    and new.status = 'published' and new.is_ordering_open then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('catalogue:' || new.brand_id::text, 0));
    for v_deal in select r.deal_id from public.all_branch_deal_results r
      where r.branch_id = new.id and r.outcome = 'pending' order by r.deal_id
    loop
      perform public.try_all_branch_deal(v_deal.deal_id, new.id);
    end loop;
  end if;
  return new;
end;
$$;

create or replace trigger z_all_branch_deal_new_branch after insert on public.branches
for each row execute function public.all_branch_deal_new_branch();
create or replace trigger all_branch_deal_publish_branch after update of status, is_ordering_open on public.branches
for each row execute function public.all_branch_deal_publish_branch();

create or replace function public.all_branch_deal_history()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id', d.id, 'title', d.title, 'ends_at', d.ends_at,
    'branches', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id', b.id, 'name', b.name, 'outcome', r.outcome, 'reason', r.reason, 'offer_status', o.status
    ) order by b.name) from public.all_branch_deal_results r
      join public.branches b on b.id = r.branch_id
      left join public.offers o on o.id = r.offer_id
      where r.deal_id = d.id and public.has_branch_access(b.id, array['owner']::public.member_role[])), '[]'::jsonb)
  ) order by d.created_at desc), '[]'::jsonb)
  from (select * from public.all_branch_deals where public.can_manage_catalogue(brand_id)
    order by created_at desc limit 50) d;
$$;

revoke all on function public.create_branch_deal(uuid, uuid, text, timestamptz, text, integer, integer, uuid) from public, anon, authenticated;
revoke all on function public.try_all_branch_deal(uuid, uuid) from public, anon, authenticated;
revoke all on function public.all_branch_deal_new_branch() from public, anon, authenticated;
revoke all on function public.all_branch_deal_publish_branch() from public, anon, authenticated;
revoke all on function public.publish_all_branch_deal(uuid, text, timestamptz, text, integer, integer) from public, anon;
revoke all on function public.all_branch_deal_history() from public, anon;
grant execute on function public.publish_all_branch_deal(uuid, text, timestamptz, text, integer, integer) to authenticated;
grant execute on function public.all_branch_deal_history() to authenticated;
