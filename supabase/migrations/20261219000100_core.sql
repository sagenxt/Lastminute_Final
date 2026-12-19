create extension if not exists pgcrypto with schema extensions;

create type public.branch_status as enum ('draft', 'published', 'paused', 'archived');
create type public.member_role as enum ('owner', 'manager', 'staff');
create type public.order_status as enum ('submitted', 'accepted', 'preparing', 'ready', 'collected', 'rejected');
create type public.offer_status as enum ('draft', 'scheduled', 'active', 'paused', 'ended');
create type public.payment_method as enum ('cash', 'upi');

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  phone text unique,
  preferred_branch_id uuid,
  locale text not null default 'en' check (locale in ('en', 'te')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_admins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  name text not null,
  slug text not null,
  logo_path text,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, slug)
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  brand_id uuid not null references public.brands(id) on delete restrict,
  name text not null,
  slug text not null,
  address text not null default '',
  phone text,
  timezone text not null default 'Asia/Kolkata',
  opens_at time not null default '06:00',
  closes_at time not null default '23:00',
  status public.branch_status not null default 'draft',
  is_ordering_open boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id, slug),
  unique (id, business_id),
  check (opens_at < closes_at)
);

alter table public.profiles
  add constraint profiles_preferred_branch_fk
  foreign key (preferred_branch_id) references public.branches(id) on delete set null;

create table public.business_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete restrict,
  branch_id uuid,
  role public.member_role not null,
  permissions jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (branch_id, business_id) references public.branches(id, business_id) on delete restrict
);
alter table public.business_memberships
  add constraint business_memberships_scope_unique unique nulls not distinct (user_id, business_id, branch_id);
create index business_memberships_branch_user_idx
  on public.business_memberships (branch_id, user_id) where is_active;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete restrict,
  name text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  unique (brand_id, name)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  external_key text not null,
  name text not null,
  description text not null default '',
  image_path text,
  dietary_labels text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'archived')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id, external_key)
);
create index products_brand_category_idx on public.products (brand_id, category_id, sort_order);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_path text not null,
  alt_text text not null default '',
  sha256 text,
  sort_order integer not null default 0,
  unique (product_id, image_path)
);
create index product_images_product_order_idx on public.product_images (product_id, sort_order);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  external_key text not null,
  name text not null,
  standard_price_paise integer not null check (standard_price_paise > 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  unique (product_id, external_key)
);

create table public.branch_variants (
  branch_id uuid not null references public.branches(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  price_override_paise integer check (price_override_paise > 0),
  on_hand integer not null default 0 check (on_hand >= 0),
  reserved integer not null default 0 check (reserved >= 0 and reserved <= on_hand),
  version bigint not null default 1,
  is_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (branch_id, variant_id)
);
create index branch_variants_branch_available_idx on public.branch_variants (branch_id, variant_id)
  where is_enabled and on_hand > reserved;

create view public.branch_menu_availability with (security_invoker = false) as
  select bv.branch_id, bv.variant_id, bv.price_override_paise, (bv.on_hand > bv.reserved) as is_available
  from public.branch_variants bv
  join public.branches b on b.id = bv.branch_id
  where bv.is_enabled and b.status = 'published' and b.is_ordering_open;

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  title text not null,
  status public.offer_status not null default 'draft',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index offers_branch_active_time_idx on public.offers (branch_id, starts_at, ends_at)
  where status in ('scheduled', 'active');

create table public.offer_lines (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  offer_price_paise integer not null check (offer_price_paise > 0),
  allocation integer not null check (allocation > 0),
  reserved integer not null default 0 check (reserved >= 0),
  sold integer not null default 0 check (sold >= 0),
  customer_cap integer check (customer_cap > 0),
  unique (offer_id, variant_id),
  check (reserved + sold <= allocation)
);

create view public.public_offer_prices with (security_invoker = false) as
  select o.branch_id, ol.offer_id, ol.variant_id, ol.offer_price_paise
  from public.offer_lines ol
  join public.offers o on o.id = ol.offer_id
  join public.branches b on b.id = o.branch_id
  where o.status = 'active' and o.starts_at <= now() and o.ends_at > now()
    and b.status = 'published' and ol.reserved + ol.sold < ol.allocation;

create table public.pickup_slots (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  cutoff_at timestamptz not null,
  capacity integer not null check (capacity > 0),
  reserved integer not null default 0 check (reserved >= 0 and reserved <= capacity),
  is_active boolean not null default true,
  check (ends_at > starts_at),
  unique (branch_id, starts_at)
);
create index pickup_slots_branch_time_idx on public.pickup_slots (branch_id, starts_at) where is_active;

create view public.public_pickup_slots with (security_invoker = false) as
  select s.id, s.branch_id, s.starts_at, s.ends_at, (s.reserved < s.capacity) as is_available
  from public.pickup_slots s
  join public.branches b on b.id = s.branch_id
  where s.is_active and s.cutoff_at > now() and b.status = 'published' and b.is_ordering_open;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  customer_name text not null,
  customer_phone text not null,
  status public.order_status not null default 'submitted',
  subtotal_paise integer not null check (subtotal_paise >= 0),
  total_paise integer not null check (total_paise >= 0),
  pickup_slot_id uuid references public.pickup_slots(id) on delete restrict,
  estimated_pickup_at timestamptz,
  special_instructions text not null default '',
  rejection_reason text,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, idempotency_key)
);
create index orders_branch_status_created_idx on public.orders (branch_id, status, created_at desc);
create index orders_customer_created_idx on public.orders (customer_id, created_at desc);

create table public.order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  product_name_snapshot text not null,
  variant_name_snapshot text not null,
  quantity integer not null check (quantity > 0),
  regular_unit_price_paise integer not null check (regular_unit_price_paise > 0),
  effective_unit_price_paise integer not null check (effective_unit_price_paise > 0),
  offer_line_id uuid references public.offer_lines(id) on delete restrict,
  customizations jsonb not null default '{}'::jsonb
);
create index order_lines_order_idx on public.order_lines (order_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete set null,
  previous_status public.order_status,
  new_status public.order_status not null,
  note text not null default '',
  estimated_pickup_at timestamptz,
  created_at timestamptz not null default now()
);
create index order_events_order_id_idx on public.order_events (order_id, id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  amount_paise integer not null check (amount_paise > 0),
  method public.payment_method not null,
  collected_by uuid not null references public.profiles(id) on delete restrict,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique (order_id),
  unique (collected_by, idempotency_key)
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  delta integer not null check (delta <> 0),
  reason text not null check (reason in ('opening_stock', 'counter_sale', 'waste', 'correction', 'order_collected', 'order_rejected')),
  reference_id uuid,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique (actor_id, idempotency_key)
);
create index stock_movements_branch_time_idx on public.stock_movements (branch_id, created_at desc);

create table public.promotional_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  channel text not null check (channel in ('in_app', 'whatsapp')),
  language text not null default 'en' check (language in ('en', 'te')),
  opted_in boolean not null,
  evidence text not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references public.profiles(id) on delete set null
);
create unique index promotional_consents_current_unique
  on public.promotional_consents (user_id, branch_id, channel);

create table public.app_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  title text not null,
  body text not null,
  target_path text,
  kind text not null default 'promotion',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index app_notifications_user_created_idx on public.app_notifications (user_id, created_at desc);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  offer_id uuid not null references public.offers(id) on delete restrict,
  channel text not null check (channel in ('in_app', 'whatsapp')),
  status text not null default 'draft' check (status in ('draft', 'previewed', 'queued', 'sent', 'stopped', 'failed')),
  audience_count integer not null default 0 check (audience_count >= 0),
  estimated_cost_paise integer not null default 0 check (estimated_cost_paise >= 0),
  created_by uuid not null references public.profiles(id) on delete restrict,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.campaign_recipients (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  status text not null default 'selected' check (status in ('selected', 'queued', 'sent', 'delivered', 'failed', 'skipped', 'stopped')),
  provider_reference text,
  cost_paise integer not null default 0 check (cost_paise >= 0),
  updated_at timestamptz not null default now(),
  unique (campaign_id, user_id)
);

create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''), nullif(new.phone, ''))
  on conflict (id) do update set phone = excluded.phone;
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()));
$$;

create or replace function public.has_business_access(p_business_id uuid, p_roles public.member_role[] default null)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_platform_admin() or exists (
    select 1 from public.business_memberships m
    where m.user_id = (select auth.uid())
      and m.business_id = p_business_id
      and m.is_active
      and (p_roles is null or m.role = any(p_roles))
  );
$$;

create or replace function public.has_branch_access(p_branch_id uuid, p_roles public.member_role[] default null)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_platform_admin() or exists (
    select 1 from public.business_memberships m
    where m.user_id = (select auth.uid())
      and m.is_active
      and (m.branch_id = p_branch_id or m.branch_id is null)
      and exists (select 1 from public.branches b where b.id = p_branch_id and b.business_id = m.business_id)
      and (p_roles is null or m.role = any(p_roles))
  );
$$;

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
  v_offer public.offers%rowtype;
  v_order_id uuid;
  v_total integer := 0;
  v_regular integer;
  v_price integer;
  v_offer_id uuid;
  v_line_count integer;
  v_unique_count integer;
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
    into v_line_count, v_unique_count
    from jsonb_array_elements(p_lines);
  if v_line_count <> v_unique_count then raise exception using errcode = '22023', message = 'Duplicate variant lines are not allowed'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity integer)
    where l.variant_id is null or l.quantity is null or l.quantity <= 0 or l.quantity > 100
  ) then raise exception using errcode = '22023', message = 'Invalid item quantity'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_customer_id::text || p_idempotency_key::text, 0));
  select o.id into v_order_id
    from public.orders o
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
      where id = p_pickup_slot_id and branch_id = p_branch_id and is_active
      for update;
    if not found or v_slot.cutoff_at <= now() or v_slot.reserved >= v_slot.capacity then
      raise exception using errcode = 'P0001', message = 'Pickup slot is no longer available';
    end if;
    v_estimate := v_slot.starts_at;
  else
    v_estimate := null;
  end if;

  for v_line in
    select l.variant_id, l.quantity, coalesce(l.customizations, '{}'::jsonb) as customizations
    from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity integer, customizations jsonb)
    order by l.variant_id
  loop
    if coalesce((v_line.customizations ->> 'custom_cake')::boolean, false)
      and (p_pickup_slot_id is null or v_slot.starts_at < now() + interval '2 hours') then
      raise exception using errcode = 'P0001', message = 'Custom cakes require a pickup time at least two hours from now';
    end if;
    select * into v_inventory from public.branch_variants
      where branch_id = p_branch_id and variant_id = v_line.variant_id and is_enabled
      for update;
    if not found then raise exception using errcode = 'P0001', message = 'Item is unavailable at this branch'; end if;
    if v_inventory.on_hand - v_inventory.reserved < v_line.quantity then
      raise exception using errcode = 'P0001', message = 'Requested quantity is no longer available';
    end if;

    select pv.standard_price_paise into v_regular
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
      where pv.id = v_line.variant_id and pv.is_active and p.status = 'active';
    if v_regular is null then raise exception using errcode = 'P0001', message = 'Product is unavailable'; end if;
    v_regular := coalesce(v_inventory.price_override_paise, v_regular);
    v_price := v_regular;
    v_offer_id := null;

    select ol.* into v_offer_line
      from public.offer_lines ol
      join public.offers ofr on ofr.id = ol.offer_id
      where ofr.branch_id = p_branch_id
        and ofr.status = 'active'
        and ofr.starts_at <= now()
        and ofr.ends_at > now()
        and ol.variant_id = v_line.variant_id
        and ol.reserved + ol.sold < ol.allocation
      for update of ol;
    if found then
      if v_line.quantity > v_offer_line.allocation - v_offer_line.reserved - v_offer_line.sold then
        raise exception using errcode = 'P0001', message = 'Offer allocation changed; review the updated price';
      end if;
      if v_offer_line.offer_price_paise >= v_regular then
        raise exception using errcode = 'P0001', message = 'Offer price is invalid';
      end if;
      v_price := v_offer_line.offer_price_paise;
      v_offer_id := v_offer_line.id;
      update public.offer_lines set reserved = reserved + v_line.quantity where id = v_offer_line.id;
    end if;

    update public.branch_variants
      set reserved = reserved + v_line.quantity, version = version + 1, updated_at = now()
      where branch_id = p_branch_id and variant_id = v_line.variant_id;
    v_total := v_total + v_price * v_line.quantity;
    v_saved_lines := v_saved_lines || jsonb_build_array(jsonb_build_object(
      'variant_id', v_line.variant_id,
      'quantity', v_line.quantity,
      'regular_price', v_regular,
      'effective_price', v_price,
      'offer_line_id', v_offer_id,
      'customizations', v_line.customizations
    ));
  end loop;

  insert into public.orders (
    business_id, branch_id, customer_id, customer_name, customer_phone,
    subtotal_paise, total_paise, pickup_slot_id, estimated_pickup_at,
    special_instructions, idempotency_key
  ) values (
    v_branch.business_id, p_branch_id, v_customer_id, trim(p_customer_name), v_profile.phone,
    v_total, v_total, p_pickup_slot_id, v_estimate, coalesce(p_special_instructions, ''), p_idempotency_key
  ) returning id into v_order_id;

  for v_line in select value from jsonb_array_elements(v_saved_lines)
  loop
    insert into public.order_lines (
      order_id, variant_id, product_name_snapshot, variant_name_snapshot, quantity,
      regular_unit_price_paise, effective_unit_price_paise, offer_line_id, customizations
    )
    select v_order_id, pv.id, p.name, pv.name, (v_line.value ->> 'quantity')::integer,
      (v_line.value ->> 'regular_price')::integer, (v_line.value ->> 'effective_price')::integer,
      nullif(v_line.value ->> 'offer_line_id', '')::uuid,
      coalesce(v_line.value -> 'customizations', '{}'::jsonb)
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

create or replace function public.transition_order(
  p_order_id uuid,
  p_next_status public.order_status,
  p_reason text default '',
  p_eta_minutes integer default null,
  p_payment_method public.payment_method default null,
  p_idempotency_key uuid default null
)
returns public.orders language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_line record;
  v_eta timestamptz;
  v_allowed boolean := false;
  v_previous_status public.order_status;
begin
  if auth.uid() is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'Order not found'; end if;
  v_previous_status := v_order.status;
  if not public.has_branch_access(v_order.branch_id, array['owner','manager','staff']::public.member_role[]) then
    raise exception using errcode = '42501', message = 'Branch access denied';
  end if;
  if v_order.status = p_next_status then return v_order; end if;

  v_allowed := (v_order.status = 'submitted' and p_next_status in ('accepted','rejected'))
    or (v_order.status = 'accepted' and p_next_status in ('preparing','rejected'))
    or (v_order.status = 'preparing' and p_next_status in ('ready','rejected'))
    or (v_order.status = 'ready' and p_next_status = 'collected');
  if not v_allowed then raise exception using errcode = 'P0001', message = 'Invalid order status transition'; end if;
  if p_next_status = 'rejected' and length(trim(coalesce(p_reason,''))) < 3 then
    raise exception using errcode = '22023', message = 'A rejection reason is required';
  end if;
  if p_next_status = 'accepted' then
    if p_eta_minutes is null or p_eta_minutes < 1 or p_eta_minutes > 720 then
      raise exception using errcode = '22023', message = 'Provide a valid pickup estimate';
    end if;
    v_eta := now() + make_interval(mins => p_eta_minutes);
  elsif p_next_status = 'collected' then
    if p_payment_method is null or p_idempotency_key is null then
      raise exception using errcode = '22023', message = 'Payment method and idempotency key are required';
    end if;
    insert into public.payments (order_id, amount_paise, method, collected_by, idempotency_key)
      values (p_order_id, v_order.total_paise, p_payment_method, auth.uid(), p_idempotency_key)
      on conflict (order_id) do nothing;
    if not found then raise exception using errcode = 'P0001', message = 'Order payment was already recorded'; end if;
    for v_line in select variant_id, quantity from public.order_lines where order_id = p_order_id order by variant_id
    loop
      update public.branch_variants
        set on_hand = on_hand - v_line.quantity, reserved = reserved - v_line.quantity,
            version = version + 1, updated_at = now()
        where branch_id = v_order.branch_id and variant_id = v_line.variant_id;
      insert into public.stock_movements (
        branch_id, variant_id, actor_id, delta, reason, reference_id, idempotency_key
      ) values (
        v_order.branch_id, v_line.variant_id, auth.uid(), -v_line.quantity, 'order_collected',
        p_order_id, gen_random_uuid()
      );
      update public.offer_lines ol
        set reserved = ol.reserved - v_line.quantity, sold = ol.sold + v_line.quantity
        from public.order_lines line
        where line.order_id = p_order_id and line.variant_id = v_line.variant_id
          and line.offer_line_id = ol.id;
    end loop;
    if v_order.pickup_slot_id is not null then
      update public.pickup_slots set reserved = reserved - 1 where id = v_order.pickup_slot_id;
    end if;
  elsif p_next_status = 'rejected' then
    for v_line in select variant_id, quantity, offer_line_id from public.order_lines where order_id = p_order_id order by variant_id
    loop
      update public.branch_variants
        set reserved = reserved - v_line.quantity, version = version + 1, updated_at = now()
        where branch_id = v_order.branch_id and variant_id = v_line.variant_id;
      if v_line.offer_line_id is not null then
        update public.offer_lines set reserved = reserved - v_line.quantity where id = v_line.offer_line_id;
      end if;
    end loop;
    if v_order.pickup_slot_id is not null then
      update public.pickup_slots set reserved = reserved - 1 where id = v_order.pickup_slot_id;
    end if;
  end if;

  update public.orders
    set status = p_next_status,
        rejection_reason = case when p_next_status = 'rejected' then trim(p_reason) else rejection_reason end,
        estimated_pickup_at = coalesce(v_eta, estimated_pickup_at),
        updated_at = now()
    where id = p_order_id
    returning * into v_order;
  insert into public.order_events (order_id, actor_id, previous_status, new_status, note, estimated_pickup_at)
    values (p_order_id, auth.uid(), v_previous_status, p_next_status, coalesce(nullif(trim(p_reason), ''), ''), v_order.estimated_pickup_at);
  return v_order;
end;
$$;

create or replace function public.adjust_stock(
  p_branch_id uuid,
  p_variant_id uuid,
  p_delta integer,
  p_reason text,
  p_idempotency_key uuid
)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_stock public.branch_variants%rowtype;
  v_existing public.stock_movements%rowtype;
  v_balance integer;
begin
  if not public.has_branch_access(p_branch_id, array['owner','manager']::public.member_role[]) then
    raise exception using errcode = '42501', message = 'Manager permission required';
  end if;
  if p_delta = 0 or p_idempotency_key is null then
    raise exception using errcode = '22023', message = 'A non-zero adjustment and idempotency key are required';
  end if;
  if p_reason not in ('opening_stock','counter_sale','waste','correction') then
    raise exception using errcode = '22023', message = 'Invalid stock adjustment reason';
  end if;
  if (p_reason = 'counter_sale' and p_delta >= 0)
    or (p_reason = 'opening_stock' and p_delta < 0)
    or (p_reason = 'waste' and p_delta >= 0) then
    raise exception using errcode = '22023', message = 'Adjustment sign does not match the selected reason';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_idempotency_key::text, 0));
  select * into v_existing from public.stock_movements
    where actor_id = auth.uid() and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.branch_id <> p_branch_id or v_existing.variant_id <> p_variant_id
      or v_existing.delta <> p_delta or v_existing.reason <> p_reason then
      raise exception using errcode = '22023', message = 'Idempotency key was already used for a different adjustment';
    end if;
    select on_hand into v_balance from public.branch_variants
      where branch_id = p_branch_id and variant_id = p_variant_id;
    return v_balance;
  end if;
  select * into v_stock from public.branch_variants
    where branch_id = p_branch_id and variant_id = p_variant_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'Branch inventory item not found'; end if;
  update public.branch_variants
    set on_hand = on_hand + p_delta, version = version + 1, updated_at = now()
    where branch_id = p_branch_id and variant_id = p_variant_id
      and on_hand + p_delta >= reserved
    returning on_hand into v_balance;
  if not found then raise exception using errcode = 'P0001', message = 'Adjustment cannot reduce stock below reserved units'; end if;
  insert into public.stock_movements (
    branch_id, variant_id, actor_id, delta, reason, idempotency_key
  ) values (p_branch_id, p_variant_id, auth.uid(), p_delta, p_reason, p_idempotency_key);
  return v_balance;
end;
$$;

create or replace function public.get_my_persona()
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when public.is_platform_admin() then 'admin'
    when exists (select 1 from public.business_memberships m where m.user_id = (select auth.uid()) and m.is_active and m.role = 'owner') then 'owner'
    when exists (select 1 from public.business_memberships m where m.user_id = (select auth.uid()) and m.is_active and m.role in ('manager','staff')) then 'staff'
    else 'customer'
  end;
$$;

alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.businesses enable row level security;
alter table public.brands enable row level security;
alter table public.branches enable row level security;
alter table public.business_memberships enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.branch_variants enable row level security;
alter table public.offers enable row level security;
alter table public.offer_lines enable row level security;
alter table public.pickup_slots enable row level security;
alter table public.orders enable row level security;
alter table public.order_lines enable row level security;
alter table public.order_events enable row level security;
alter table public.payments enable row level security;
alter table public.stock_movements enable row level security;
alter table public.product_images enable row level security;
alter table public.promotional_consents enable row level security;
alter table public.app_notifications enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_recipients enable row level security;

create policy "Profiles are visible to their owner" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_platform_admin());
create policy "Users may update their own basic profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Platform admins can inspect admin list" on public.platform_admins
  for select to authenticated using (public.is_platform_admin());
create policy "Published businesses are public" on public.businesses
  for select to anon, authenticated using (status = 'active' or public.has_business_access(id));
create policy "Brand catalogue is public" on public.brands
  for select to anon, authenticated using (
    status = 'active' and exists (select 1 from public.businesses b where b.id = business_id and b.status = 'active')
    or public.has_business_access(business_id)
  );
create policy "Published branches are public" on public.branches
  for select to anon, authenticated using (status = 'published' or public.has_business_access(business_id));
create policy "Platform admins can update branch settings" on public.branches
  for update to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy "Memberships are visible within scope" on public.business_memberships
  for select to authenticated using (user_id = (select auth.uid()) or public.has_business_access(business_id, array['owner','manager']::public.member_role[]));
create policy "Active categories are public" on public.categories
  for select to anon, authenticated using (
    is_active and exists (select 1 from public.brands b where b.id = brand_id and b.status = 'active')
    or exists (select 1 from public.brands b where b.id = brand_id and public.has_business_access(b.business_id))
  );
create policy "Active products are public" on public.products
  for select to anon, authenticated using (
    status = 'active' and exists (select 1 from public.brands b where b.id = brand_id and b.status = 'active')
    or exists (select 1 from public.brands b where b.id = brand_id and public.has_business_access(b.business_id))
  );
create policy "Active variants are public" on public.product_variants
  for select to anon, authenticated using (
    is_active and exists (
      select 1 from public.products p join public.brands b on b.id = p.brand_id
      where p.id = product_id and p.status = 'active' and b.status = 'active'
    )
    or exists (
      select 1 from public.products p join public.brands b on b.id = p.brand_id
      where p.id = product_id and public.has_business_access(b.business_id)
    )
  );
create policy "Product images follow product visibility" on public.product_images
  for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id));
create policy "Branch availability is visible" on public.branch_variants
  for select to anon, authenticated using (
    public.has_branch_access(branch_id)
  );
create policy "Offers are visible when active" on public.offers
  for select to anon, authenticated using (
    (status = 'active' and starts_at <= now() and ends_at > now())
    or public.has_branch_access(branch_id)
  );
create policy "Offer lines follow offer visibility" on public.offer_lines
  for select to anon, authenticated using (
    exists (select 1 from public.offers o where o.id = offer_id and public.has_branch_access(o.branch_id))
  );
create policy "Pickup slots are visible" on public.pickup_slots
  for select to anon, authenticated using (
    public.has_branch_access(branch_id)
  );
create policy "Customers or assigned staff can read orders" on public.orders
  for select to authenticated using (
    customer_id = (select auth.uid()) or public.has_branch_access(branch_id)
  );
create policy "Order lines follow order visibility" on public.order_lines
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id)
  );
create policy "Order events follow order visibility" on public.order_events
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id)
  );
create policy "Payments follow order visibility" on public.payments
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id)
  );
create policy "Stock movements are branch scoped" on public.stock_movements
  for select to authenticated using (public.has_branch_access(branch_id));
create policy "Users manage their own marketing consent" on public.promotional_consents
  for select to authenticated using (user_id = (select auth.uid()) or public.has_branch_access(branch_id, array['owner','manager']::public.member_role[]));
create policy "Users see their own in-app notifications" on public.app_notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users mark their own in-app notifications read" on public.app_notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Campaigns are business scoped" on public.campaigns
  for select to authenticated using (public.has_business_access(business_id, array['owner','manager']::public.member_role[]));
create policy "Campaign recipients are business scoped" on public.campaign_recipients
  for select to authenticated using (
    exists (select 1 from public.campaigns c where c.id = campaign_id)
  );

revoke insert, update, delete on public.orders, public.order_lines, public.order_events, public.payments from anon, authenticated;
revoke insert, update, delete on public.branch_variants, public.stock_movements from anon, authenticated;
revoke insert, update, delete on public.offer_lines from anon, authenticated;
revoke insert, update, delete on public.promotional_consents, public.app_notifications,
  public.campaigns, public.campaign_recipients from anon, authenticated;

grant select on public.businesses, public.brands, public.branches, public.categories, public.products,
  public.product_variants, public.offers
  to anon, authenticated;
grant select on public.product_images to anon, authenticated;
grant select on public.branch_menu_availability, public.public_offer_prices, public.public_pickup_slots
  to anon, authenticated;
grant select on public.branch_variants, public.offer_lines, public.pickup_slots to authenticated;
grant select on public.profiles, public.business_memberships, public.orders, public.order_lines,
  public.order_events, public.payments, public.stock_movements to authenticated;
grant update (name, slug, address, phone, opens_at, closes_at, is_ordering_open, status)
  on public.branches to authenticated;
grant select on public.promotional_consents, public.app_notifications, public.campaigns,
  public.campaign_recipients to authenticated;
grant update (display_name, preferred_branch_id, locale) on public.profiles to authenticated;
grant execute on function public.submit_order(uuid, text, jsonb, uuid, uuid, text) to authenticated;
grant execute on function public.transition_order(uuid, public.order_status, text, integer, public.payment_method, uuid) to authenticated;
grant execute on function public.adjust_stock(uuid, uuid, integer, text, uuid) to authenticated;
grant execute on function public.get_my_persona() to authenticated;

create trigger set_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger set_businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();
create trigger set_brands_updated_at before update on public.brands
  for each row execute function public.set_updated_at();
create trigger set_branches_updated_at before update on public.branches
  for each row execute function public.set_updated_at();
create trigger set_products_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger set_offers_updated_at before update on public.offers
  for each row execute function public.set_updated_at();
create trigger set_orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

do $$
begin
  alter publication supabase_realtime add table public.orders;
  alter publication supabase_realtime add table public.order_events;
exception when duplicate_object or undefined_object then null;
end;
$$;
