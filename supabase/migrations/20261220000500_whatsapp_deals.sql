create table if not exists public.whatsapp_platform_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false
);
insert into public.whatsapp_platform_settings (id) values (true) on conflict do nothing;

create table if not exists public.whatsapp_brand_settings (
  brand_id uuid primary key references public.brands(id),
  enabled boolean not null default false,
  phone_number_id text not null default '',
  template_name text not null default '',
  template_language text not null default 'en',
  estimated_rate_paise integer check (estimated_rate_paise >= 0)
);

create table if not exists public.whatsapp_deal_jobs (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id),
  offer_id uuid references public.offers(id),
  all_deal_id uuid references public.all_branch_deals(id),
  created_by uuid not null references public.profiles(id),
  message text not null,
  rate_paise integer not null check (rate_paise >= 0),
  phone_number_id text not null,
  template_name text not null,
  template_language text not null,
  status text not null default 'draft' check (status in ('draft', 'queued', 'running', 'completed', 'uncertain')),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  check ((offer_id is null) <> (all_deal_id is null))
);

create table if not exists public.whatsapp_deal_recipients (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.whatsapp_deal_jobs(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  branch_id uuid not null references public.branches(id),
  phone text not null,
  status text not null default 'pending' check (status in ('pending', 'sending', 'accepted', 'failed', 'skipped', 'test', 'unknown')),
  claimed_at timestamptz,
  provider_reference text,
  error text,
  unique (job_id, phone)
);

create table if not exists public.whatsapp_consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id),
  branch_id uuid not null references public.branches(id),
  brand_id uuid not null references public.brands(id),
  opted_in boolean not null,
  created_at timestamptz not null default now()
);
create table if not exists public.deal_publication_requests (
  user_id uuid not null references public.profiles(id),
  request_id uuid not null,
  details jsonb not null,
  result jsonb not null,
  primary key (user_id, request_id)
);
create index if not exists whatsapp_recipients_pending_idx on public.whatsapp_deal_recipients (job_id, id) where status = 'pending';
create index if not exists whatsapp_recipients_status_idx on public.whatsapp_deal_recipients (job_id, status);

alter table public.whatsapp_platform_settings enable row level security;
alter table public.whatsapp_brand_settings enable row level security;
alter table public.whatsapp_deal_jobs enable row level security;
alter table public.whatsapp_deal_recipients enable row level security;
alter table public.whatsapp_consent_events enable row level security;
alter table public.deal_publication_requests enable row level security;
revoke all on public.whatsapp_platform_settings, public.whatsapp_brand_settings,
  public.whatsapp_deal_jobs, public.whatsapp_deal_recipients, public.whatsapp_consent_events,
  public.deal_publication_requests from public, anon, authenticated;

create or replace function public.publish_deal_once(
  p_request_id uuid, p_branch_id uuid, p_variant_id uuid, p_title text, p_ends_at timestamptz,
  p_discount_type text, p_discount_value integer, p_allocation integer
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_details jsonb;
  v_existing public.deal_publication_requests%rowtype;
  v_result jsonb;
  v_id uuid;
begin
  if auth.uid() is null or p_request_id is null then
    raise exception using errcode = '42501', message = 'Authentication and request ID required';
  end if;
  v_details := jsonb_build_object('branch', p_branch_id, 'variant', p_variant_id, 'title', p_title,
    'ends', p_ends_at, 'discount_type', p_discount_type, 'discount_value', p_discount_value, 'allocation', p_allocation);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text || ':' || p_request_id::text, 0));
  select * into v_existing from public.deal_publication_requests where user_id = auth.uid() and request_id = p_request_id;
  if found then
    if v_existing.details <> v_details then
      raise exception using errcode = '22023', message = 'Publication request was already used for different deal details';
    end if;
    return v_existing.result;
  end if;
  if p_branch_id is null then
    v_id := public.publish_all_branch_deal(p_variant_id, p_title, p_ends_at, p_discount_type, p_discount_value, p_allocation);
    v_result := jsonb_build_object('campaignId', v_id);
  else
    v_id := public.publish_deal(p_branch_id, p_variant_id, p_title, p_ends_at, p_discount_type, p_discount_value, p_allocation);
    v_result := jsonb_build_object('offerId', v_id);
  end if;
  insert into public.deal_publication_requests (user_id, request_id, details, result)
    values (auth.uid(), p_request_id, v_details, v_result);
  return v_result;
end;
$$;

create or replace function public.my_whatsapp_consent(p_branch_id uuid)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.branches where id = p_branch_id) then
    raise exception using errcode = '42501', message = 'Sign in and select a valid branch';
  end if;
  return coalesce((select opted_in from public.promotional_consents
    where user_id = auth.uid() and branch_id = p_branch_id and channel = 'whatsapp'), false);
end;
$$;

create or replace function public.set_my_whatsapp_consent(p_branch_id uuid, p_opted_in boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_brand uuid;
begin
  select brand_id into v_brand from public.branches where id = p_branch_id
    and (status = 'published' or p_opted_in = false);
  if auth.uid() is null or v_brand is null or p_opted_in is null then
    raise exception using errcode = '42501', message = 'Sign in and select a valid branch';
  end if;
  if p_opted_in and not exists (
    select 1 from public.profiles p join auth.users u on u.id = p.id
    where p.id = auth.uid() and u.phone_confirmed_at is not null
      and p.phone ~ '^\+[1-9][0-9]{7,14}$'
      and (case when left(u.phone, 1) = '+' then u.phone else '+' || u.phone end) = p.phone
  ) then raise exception using errcode = '22023', message = 'A verified mobile number is required to opt in'; end if;
  insert into public.promotional_consents (user_id, brand_id, branch_id, channel, opted_in, evidence, changed_by)
    values (auth.uid(), v_brand, p_branch_id, 'whatsapp', p_opted_in,
      'Customer changed branch WhatsApp marketing preference in the app', auth.uid())
  on conflict (user_id, branch_id, channel) do update set brand_id = excluded.brand_id,
    opted_in = excluded.opted_in, evidence = excluded.evidence, changed_by = excluded.changed_by, changed_at = now();
  insert into public.whatsapp_consent_events (user_id, branch_id, brand_id, opted_in)
    values (auth.uid(), p_branch_id, v_brand, p_opted_in);
end;
$$;

create or replace function public.whatsapp_settings()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not (
    public.is_platform_admin() or exists (
      select 1 from public.brands b where public.can_manage_catalogue(b.id)
    )
  ) then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required';
  end if;
  return jsonb_build_object(
    'platformEnabled', (select enabled from public.whatsapp_platform_settings where id),
    'isAdmin', public.is_platform_admin(),
    'brands', coalesce((select jsonb_agg(jsonb_build_object(
      'id', b.id, 'name', b.name, 'enabled', coalesce(s.enabled, false),
      'phoneNumberId', coalesce(s.phone_number_id, ''), 'templateName', coalesce(s.template_name, ''),
      'templateLanguage', coalesce(s.template_language, 'en'), 'estimatedRatePaise', s.estimated_rate_paise
    ) order by b.name) from public.brands b left join public.whatsapp_brand_settings s on s.brand_id = b.id
      where public.can_manage_catalogue(b.id)), '[]'::jsonb)
  );
end;
$$;

create or replace function public.set_whatsapp_platform(p_enabled boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Super Admin permission required';
  end if;
  if p_enabled is null then raise exception using errcode = '22023', message = 'Invalid setting'; end if;
  update public.whatsapp_platform_settings set enabled = p_enabled where id;
end;
$$;

create or replace function public.set_whatsapp_brand(
  p_brand_id uuid, p_enabled boolean, p_phone_number_id text, p_template_name text,
  p_template_language text, p_estimated_rate_paise integer
)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.can_manage_catalogue(p_brand_id) then
    raise exception using errcode = '42501', message = 'Business-wide Owner or Admin permission required';
  end if;
  if p_enabled is null or p_phone_number_id is null or p_template_name is null or p_template_language is null
    or (p_phone_number_id <> '' and p_phone_number_id !~ '^[0-9]{1,30}$')
    or (p_template_name <> '' and p_template_name !~ '^[a-z0-9_]{1,100}$')
    or p_template_language !~ '^[a-z]{2,3}(_[A-Z]{2})?$'
    or (p_estimated_rate_paise is not null and p_estimated_rate_paise not between 0 and 1000000)
    or (p_enabled and (p_phone_number_id = '' or p_template_name = '' or p_estimated_rate_paise is null)) then
    raise exception using errcode = '22023', message = 'Enter a valid phone number ID, approved template, language and estimated rate';
  end if;
  insert into public.whatsapp_brand_settings (brand_id, enabled, phone_number_id, template_name, template_language, estimated_rate_paise)
    values (p_brand_id, p_enabled, p_phone_number_id, p_template_name, p_template_language, p_estimated_rate_paise)
  on conflict (brand_id) do update set enabled = excluded.enabled, phone_number_id = excluded.phone_number_id,
    template_name = excluded.template_name, template_language = excluded.template_language, estimated_rate_paise = excluded.estimated_rate_paise;
end;
$$;

create or replace function public.whatsapp_preview(
  p_branch_id uuid, p_variant_id uuid, p_ends_at timestamptz, p_discount_type text, p_discount_value integer
)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_brand uuid;
  v_name text;
  v_rate integer;
  v_count integer;
begin
  select p.brand_id, b.name into v_brand, v_name from public.product_variants v
    join public.products p on p.id = v.product_id join public.brands b on b.id = p.brand_id
    where v.id = p_variant_id;
  if auth.uid() is null or v_brand is null or
    (p_branch_id is null and not public.can_manage_catalogue(v_brand)) or
    (p_branch_id is not null and (not public.has_branch_access(p_branch_id, array['owner']::public.member_role[])
      or not exists (select 1 from public.branches b where b.id = p_branch_id and b.brand_id = v_brand))) then
    raise exception using errcode = '42501', message = 'Owner or Admin permission required';
  end if;
  if p_ends_at is null or p_ends_at <= now() or p_discount_type is null
    or p_discount_type not in ('price', 'percent') or p_discount_value is null or p_discount_value <= 0
    or (p_discount_type = 'percent' and p_discount_value >= 10000) then
    raise exception using errcode = '22023', message = 'Deal details are invalid';
  end if;
  select s.estimated_rate_paise into v_rate from public.whatsapp_brand_settings s
    join public.whatsapp_platform_settings ps on ps.id and ps.enabled
    where s.brand_id = v_brand and s.enabled and s.phone_number_id <> ''
      and s.template_name <> '' and s.estimated_rate_paise is not null;
  if not found then
    raise exception using errcode = 'P0001', message = 'WhatsApp is not configured or enabled for this bakery';
  end if;
  select count(distinct pr.phone)::integer into v_count
  from public.promotional_consents c
  join public.profiles pr on pr.id = c.user_id
  join auth.users au on au.id = pr.id and au.phone_confirmed_at is not null
    and (case when left(au.phone, 1) = '+' then au.phone else '+' || au.phone end) = pr.phone
  join public.branches b on b.id = c.branch_id and b.brand_id = v_brand
  join public.branch_variants bv on bv.branch_id = b.id and bv.variant_id = p_variant_id
  join public.product_variants pv on pv.id = bv.variant_id
  join public.products p on p.id = pv.product_id
  cross join lateral (select coalesce(bv.price_override_paise, pv.standard_price_paise) as regular) price
  cross join lateral (select case when p_discount_type = 'price' then p_discount_value
    else price.regular - round(price.regular::numeric * p_discount_value / 10000)::integer end as deal) discounted
  where c.brand_id = v_brand and c.channel = 'whatsapp' and c.opted_in
    and pr.phone ~ '^\+[1-9][0-9]{7,14}$'
    and (p_branch_id is null or b.id = p_branch_id)
    and public.has_branch_access(b.id, array['owner']::public.member_role[])
    and b.status = 'published' and b.is_ordering_open and bv.is_enabled and bv.on_hand > bv.reserved
    and pv.is_active and p.status = 'active'
    and discounted.deal > 0 and discounted.deal < price.regular
    and not exists (select 1 from public.offers o join public.offer_lines ol on ol.offer_id = o.id
      where o.branch_id = b.id and ol.variant_id = p_variant_id and o.status = 'active' and o.ends_at > now());
  return jsonb_build_object('brandId', v_brand, 'brandName', v_name, 'recipientCount', v_count,
    'phoneNumberId', (select phone_number_id from public.whatsapp_brand_settings where brand_id = v_brand),
    'ratePaise', v_rate, 'estimatedCostPaise', v_count::bigint * v_rate);
end;
$$;

create or replace function public.whatsapp_recipient_eligible(p_job_id uuid, p_user_id uuid, p_branch_id uuid, p_phone text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.whatsapp_deal_jobs j
    join public.branches b on b.id = p_branch_id and b.brand_id = j.brand_id
    join public.promotional_consents c on c.branch_id = b.id and c.brand_id = j.brand_id
      and c.user_id = p_user_id and c.channel = 'whatsapp' and c.opted_in
    join public.profiles pr on pr.id = c.user_id and pr.phone = p_phone and pr.phone ~ '^\+[1-9][0-9]{7,14}$'
    join auth.users au on au.id = pr.id and au.phone_confirmed_at is not null
      and (case when left(au.phone, 1) = '+' then au.phone else '+' || au.phone end) = pr.phone
    join public.offers o on o.branch_id = b.id and o.status = 'active' and o.starts_at <= now() and o.ends_at > now()
    join public.offer_lines ol on ol.offer_id = o.id and (ol.allocation is null or ol.reserved + ol.sold < ol.allocation)
    join public.branch_variants bv on bv.branch_id = b.id and bv.variant_id = ol.variant_id
      and bv.is_enabled and bv.on_hand > bv.reserved
    join public.product_variants pv on pv.id = bv.variant_id and pv.is_active
    join public.products p on p.id = pv.product_id and p.status = 'active' and p.brand_id = b.brand_id
    where j.id = p_job_id and b.status = 'published' and b.is_ordering_open
      and ol.offer_price_paise < coalesce(bv.price_override_paise, pv.standard_price_paise)
      and (o.id = j.offer_id or exists (
        select 1 from public.all_branch_deal_results r where r.deal_id = j.all_deal_id
          and r.branch_id = b.id and r.offer_id = o.id and r.outcome = 'published'
      ))
  );
$$;

create or replace function public.whatsapp_job_audience(p_job_id uuid)
returns table (user_id uuid, branch_id uuid, phone text)
language sql stable security definer set search_path = ''
as $$
  select distinct on (pr.phone) pr.id, b.id, pr.phone
  from public.whatsapp_deal_jobs j
  join public.branches b on b.brand_id = j.brand_id
  join public.promotional_consents c on c.branch_id = b.id and c.brand_id = j.brand_id
    and c.channel = 'whatsapp' and c.opted_in
  join public.profiles pr on pr.id = c.user_id and pr.phone ~ '^\+[1-9][0-9]{7,14}$'
  where j.id = p_job_id and public.whatsapp_recipient_eligible(j.id, pr.id, b.id, pr.phone)
  order by pr.phone, b.id;
$$;

create or replace function public.prepare_whatsapp_job(p_offer_id uuid, p_all_deal_id uuid, p_message text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_brand uuid;
  v_branch uuid;
  v_job uuid;
  v_count integer;
  v_settings public.whatsapp_brand_settings%rowtype;
begin
  if (p_offer_id is null) = (p_all_deal_id is null) then
    raise exception using errcode = '22023', message = 'Select one published deal';
  end if;
  if p_offer_id is not null then
    select b.brand_id, b.id into v_brand, v_branch from public.offers o
      join public.branches b on b.id = o.branch_id
      where o.id = p_offer_id and o.status = 'active' and o.ends_at > now();
  else
    select d.brand_id into v_brand from public.all_branch_deals d where d.id = p_all_deal_id and d.ends_at > now();
  end if;
  if auth.uid() is null or v_brand is null or
    (p_offer_id is not null and not public.has_branch_access(v_branch, array['owner']::public.member_role[])) or
    (p_all_deal_id is not null and not public.can_manage_catalogue(v_brand)) then
    raise exception using errcode = '42501', message = 'Owner or Admin permission required for an active deal';
  end if;
  if p_message is null or length(trim(p_message)) not between 1 and 500 or p_message ~ E'[\\n\\r\\t]' then
    raise exception using errcode = '22023', message = 'Enter a message of up to 500 characters on one line';
  end if;
  select s.* into v_settings from public.whatsapp_brand_settings s
    join public.whatsapp_platform_settings ps on ps.id and ps.enabled
    where s.brand_id = v_brand and s.enabled and s.phone_number_id <> ''
      and s.template_name <> '' and s.estimated_rate_paise is not null;
  if not found then raise exception using errcode = 'P0001', message = 'WhatsApp is not configured or enabled for this bakery'; end if;
  insert into public.whatsapp_deal_jobs (brand_id, offer_id, all_deal_id, created_by, message, rate_paise,
    phone_number_id, template_name, template_language)
    values (v_brand, p_offer_id, p_all_deal_id, auth.uid(), trim(p_message), v_settings.estimated_rate_paise,
      v_settings.phone_number_id, v_settings.template_name, v_settings.template_language)
    returning id into v_job;
  insert into public.whatsapp_deal_recipients (job_id, user_id, branch_id, phone)
    select v_job, a.user_id, a.branch_id, a.phone from public.whatsapp_job_audience(v_job) a;
  get diagnostics v_count = row_count;
  return jsonb_build_object('jobId', v_job, 'recipientCount', v_count, 'ratePaise', v_settings.estimated_rate_paise,
    'estimatedCostPaise', v_count::bigint * v_settings.estimated_rate_paise);
end;
$$;

create unique index if not exists whatsapp_confirmed_offer_unique on public.whatsapp_deal_jobs (offer_id)
  where offer_id is not null and status <> 'draft';
create unique index if not exists whatsapp_confirmed_all_deal_unique on public.whatsapp_deal_jobs (all_deal_id)
  where all_deal_id is not null and status <> 'draft';

create or replace function public.claim_whatsapp_recipient(p_job_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_job public.whatsapp_deal_jobs%rowtype;
  v_recipient public.whatsapp_deal_recipients%rowtype;
  v_brand_name text;
begin
  select * into v_job from public.whatsapp_deal_jobs where id = p_job_id for update;
  if not found or v_job.status not in ('queued', 'running') then return null; end if;
  if not exists (select 1 from public.whatsapp_brand_settings s join public.whatsapp_platform_settings ps on ps.id and ps.enabled
    where s.brand_id = v_job.brand_id and s.enabled and s.phone_number_id = v_job.phone_number_id
      and s.template_name = v_job.template_name and s.template_language = v_job.template_language) then
    update public.whatsapp_deal_recipients set status = 'skipped', error = 'WhatsApp was disabled or its configuration changed'
      where job_id = p_job_id and status = 'pending';
  end if;
  if not exists (select 1 from public.platform_admins a where a.user_id = v_job.created_by)
    and not exists (
      select 1 from public.business_memberships m join public.brands b on b.business_id = m.business_id
      where b.id = v_job.brand_id and m.user_id = v_job.created_by and m.is_active and m.role = 'owner'
        and (m.branch_id is null or (v_job.offer_id is not null and exists (
          select 1 from public.offers o where o.id = v_job.offer_id and o.branch_id = m.branch_id
        )))
    ) then
    update public.whatsapp_deal_recipients set status = 'skipped', error = 'The sender no longer has permission'
      where job_id = p_job_id and status = 'pending';
  end if;
  update public.whatsapp_deal_jobs set status = 'running' where id = p_job_id;
  loop
    select * into v_recipient from public.whatsapp_deal_recipients
      where job_id = p_job_id and status = 'pending' order by id limit 1 for update;
    if not found then
      if not exists (select 1 from public.whatsapp_deal_recipients where job_id = p_job_id and status = 'sending') then
        update public.whatsapp_deal_jobs set status = case when exists (
          select 1 from public.whatsapp_deal_recipients where job_id = p_job_id and status = 'unknown'
        ) then 'uncertain' else 'completed' end where id = p_job_id;
      end if;
      return null;
    end if;
    if public.whatsapp_recipient_eligible(p_job_id, v_recipient.user_id, v_recipient.branch_id, v_recipient.phone) then
      update public.whatsapp_deal_recipients set status = 'sending', claimed_at = now() where id = v_recipient.id;
      select name into v_brand_name from public.brands where id = v_job.brand_id;
      return jsonb_build_object('recipientId', v_recipient.id, 'phone', v_recipient.phone,
        'branchId', v_recipient.branch_id, 'brandId', v_job.brand_id, 'brandName', v_brand_name, 'message', v_job.message,
        'phoneNumberId', v_job.phone_number_id, 'templateName', v_job.template_name,
        'templateLanguage', v_job.template_language);
    end if;
    update public.whatsapp_deal_recipients set status = 'skipped', error = 'Consent or deal availability changed'
      where id = v_recipient.id;
  end loop;
end;
$$;

create or replace function public.finish_whatsapp_recipient(p_recipient_id uuid, p_status text, p_reference text, p_error text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_job_id uuid;
begin
  if p_status is null or p_status not in ('accepted', 'failed', 'test', 'unknown') then
    raise exception using errcode = '22023', message = 'Invalid delivery status';
  end if;
  update public.whatsapp_deal_recipients set status = p_status, provider_reference = p_reference, error = p_error
    where id = p_recipient_id and status = 'sending' returning job_id into v_job_id;
  if not found then raise exception using errcode = '22023', message = 'Recipient is not being sent'; end if;
  if not exists (select 1 from public.whatsapp_deal_recipients where job_id = v_job_id and status in ('pending', 'sending')) then
    update public.whatsapp_deal_jobs set status = case when exists (
      select 1 from public.whatsapp_deal_recipients where job_id = v_job_id and status = 'unknown'
    ) then 'uncertain' else 'completed' end where id = v_job_id and status in ('queued', 'running');
  end if;
end;
$$;

create or replace function public.whatsapp_job_status(p_job_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_job public.whatsapp_deal_jobs%rowtype;
begin
  select * into v_job from public.whatsapp_deal_jobs where id = p_job_id;
  if not found or auth.uid() is null or v_job.created_by <> auth.uid()
    or (v_job.all_deal_id is not null and not public.can_manage_catalogue(v_job.brand_id))
    or (v_job.offer_id is not null and not exists (select 1 from public.offers o where o.id = v_job.offer_id
      and public.has_branch_access(o.branch_id, array['owner']::public.member_role[]))) then
    raise exception using errcode = '42501', message = 'Notification not found';
  end if;
  return jsonb_build_object('brandId', v_job.brand_id, 'phoneNumberId', v_job.phone_number_id,
    'status', case when v_job.status = 'running' and exists (
    select 1 from public.whatsapp_deal_recipients where job_id = p_job_id and status = 'sending'
      and claimed_at < now() - interval '5 minutes'
  ) then 'uncertain' else v_job.status end, 'counts', (
    select coalesce(jsonb_object_agg(status, total), '{}'::jsonb) from (
      select status, count(*)::integer as total from public.whatsapp_deal_recipients where job_id = p_job_id group by status
    ) counts
  ), 'errors', (
    select coalesce(jsonb_agg(jsonb_build_object('message', error, 'count', total)), '[]'::jsonb) from (
      select error, count(*)::integer as total from public.whatsapp_deal_recipients
      where job_id = p_job_id and error is not null group by error
    ) errors
  ));
end;
$$;

create or replace function public.confirm_whatsapp_job(p_job_id uuid, p_recipient_count integer, p_estimated_cost bigint)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_job public.whatsapp_deal_jobs%rowtype;
  v_count integer;
begin
  select * into v_job from public.whatsapp_deal_jobs where id = p_job_id for update;
  if not found or auth.uid() is null or v_job.created_by <> auth.uid() or
    (v_job.all_deal_id is not null and not public.can_manage_catalogue(v_job.brand_id)) or
    (v_job.offer_id is not null and not exists (select 1 from public.offers o where o.id = v_job.offer_id
      and public.has_branch_access(o.branch_id, array['owner']::public.member_role[]))) then
    raise exception using errcode = '42501', message = 'Owner or Admin permission required';
  end if;
  if v_job.status <> 'draft' then raise exception using errcode = '22023', message = 'This notification was already confirmed'; end if;
  if not exists (select 1 from public.whatsapp_brand_settings s join public.whatsapp_platform_settings ps on ps.id and ps.enabled
    where s.brand_id = v_job.brand_id and s.enabled and s.estimated_rate_paise = v_job.rate_paise
      and s.phone_number_id = v_job.phone_number_id and s.template_name = v_job.template_name
      and s.template_language = v_job.template_language) then
    raise exception using errcode = '22023', message = 'WhatsApp settings changed; prepare the notification again';
  end if;
  if exists (
    (select r.user_id, r.branch_id, r.phone from public.whatsapp_deal_recipients r where r.job_id = p_job_id
     except select a.user_id, a.branch_id, a.phone from public.whatsapp_job_audience(p_job_id) a)
    union all
    (select a.user_id, a.branch_id, a.phone from public.whatsapp_job_audience(p_job_id) a
     except select r.user_id, r.branch_id, r.phone from public.whatsapp_deal_recipients r where r.job_id = p_job_id)
  ) then raise exception using errcode = '22023', message = 'Eligible recipients changed; prepare the notification again'; end if;
  select count(*)::integer into v_count from public.whatsapp_deal_recipients where job_id = p_job_id;
  if v_count = 0 or p_recipient_count is distinct from v_count
    or p_estimated_cost is distinct from v_count::bigint * v_job.rate_paise then
    raise exception using errcode = '22023', message = 'Recipient count or cost changed; prepare the notification again';
  end if;
  update public.whatsapp_deal_jobs set status = 'queued', confirmed_at = now() where id = p_job_id;
end;
$$;

revoke all on function public.whatsapp_settings() from public, anon;
revoke all on function public.publish_deal_once(uuid, uuid, uuid, text, timestamptz, text, integer, integer) from public, anon;
revoke all on function public.my_whatsapp_consent(uuid), public.set_my_whatsapp_consent(uuid, boolean) from public, anon;
revoke all on function public.set_whatsapp_platform(boolean) from public, anon;
revoke all on function public.set_whatsapp_brand(uuid, boolean, text, text, text, integer) from public, anon;
revoke all on function public.whatsapp_preview(uuid, uuid, timestamptz, text, integer) from public, anon;
revoke all on function public.prepare_whatsapp_job(uuid, uuid, text) from public, anon;
revoke all on function public.confirm_whatsapp_job(uuid, integer, bigint) from public, anon;
revoke all on function public.whatsapp_job_status(uuid) from public, anon;
revoke all on function public.whatsapp_job_audience(uuid) from public, anon, authenticated;
revoke all on function public.whatsapp_recipient_eligible(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.claim_whatsapp_recipient(uuid) from public, anon, authenticated;
revoke all on function public.finish_whatsapp_recipient(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.whatsapp_settings(), public.set_whatsapp_platform(boolean),
  public.publish_deal_once(uuid, uuid, uuid, text, timestamptz, text, integer, integer),
  public.my_whatsapp_consent(uuid), public.set_my_whatsapp_consent(uuid, boolean),
  public.set_whatsapp_brand(uuid, boolean, text, text, text, integer),
  public.whatsapp_preview(uuid, uuid, timestamptz, text, integer),
  public.prepare_whatsapp_job(uuid, uuid, text), public.confirm_whatsapp_job(uuid, integer, bigint),
  public.whatsapp_job_status(uuid) to authenticated;
grant execute on function public.claim_whatsapp_recipient(uuid),
  public.finish_whatsapp_recipient(uuid, text, text, text) to service_role;
