alter table public.listings add column if not exists ownership_verified boolean not null default false;

create or replace function public.guard_listing_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.featured := false; new.verified := false; new.ownership_verified := false;
    new.recommended_until := null; new.pinned_until := null;
    new.good_price_until := null; new.auto_update_until := null;
    new.performance_score := null;
    return new;
  end if;
  if new.seller_id <> old.seller_id then
    raise exception 'listing seller cannot be changed';
  end if;
  if new.featured <> old.featured or new.verified <> old.verified or new.ownership_verified <> old.ownership_verified then
    raise exception 'featured/verified can only be changed by an admin';
  end if;
  if new.status <> old.status and new.status not in ('pending', 'paused')
     and not (old.status = 'paused' and new.status = 'live') then
    raise exception 'only an admin can approve, reject or mark a listing sold';
  end if;
  if new.recommended_until is distinct from old.recommended_until
     or new.pinned_until is distinct from old.pinned_until
     or new.good_price_until is distinct from old.good_price_until
     or new.auto_update_until is distinct from old.auto_update_until
     or new.performance_score is distinct from old.performance_score then
    raise exception 'promotion windows change only through a promotion purchase';
  end if;
  return new;
end;
$$;

drop trigger if exists listings_guard_write on public.listings;
create trigger listings_guard_write before insert or update on public.listings
  for each row execute function public.guard_listing_write();

create or replace function public.enforce_seller_listing_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.seller_id::text));
  select count(*) into v_count from public.listings where seller_id = new.seller_id and status in ('pending','live','paused');
  if v_count >= 10 then
    raise exception 'listing_limit_reached: sellers may have up to 10 channel listings';
  end if;
  return new;
end;
$$;

drop trigger if exists seller_listing_limit on public.listings;
create trigger seller_listing_limit before insert on public.listings
for each row execute function public.enforce_seller_listing_limit();
