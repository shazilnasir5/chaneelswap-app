-- Public per-seller completed-sales counts for profile badges
-- (Top seller, Seller of the month, 10+/50+/100+/200+ deals).
-- Deals themselves stay private (party-only RLS); this returns
-- aggregate counts only, no deal details.
create or replace function public.seller_badge_stats()
returns table (seller_id uuid, completed_deals bigint, completed_this_month bigint)
language sql
security definer
set search_path = public
stable
as $$
  select seller_id,
         count(*) as completed_deals,
         count(*) filter (
           where completed_at >= date_trunc('month', now())
         ) as completed_this_month
    from public.deals
   where status = 'completed'
   group by seller_id;
$$;

revoke all on function public.seller_badge_stats() from public;
grant execute on function public.seller_badge_stats() to anon, authenticated;
