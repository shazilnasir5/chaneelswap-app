-- Prevent concurrent seller requests from exceeding 10 channel listings.
create or replace function public.enforce_seller_listing_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.seller_id::text));
  select count(*) into v_count from public.listings where seller_id = new.seller_id;
  if v_count >= 10 then
    raise exception 'listing_limit_reached: sellers may have up to 10 channel listings';
  end if;
  return new;
end;
$$;

drop trigger if exists seller_listing_limit on public.listings;
create trigger seller_listing_limit before insert on public.listings
for each row execute function public.enforce_seller_listing_limit();
