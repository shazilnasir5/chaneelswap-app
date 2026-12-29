-- Support messages must show to admins (2026-12-29).
-- Support chats created before an admin account existed (or before
-- send_chat_message started adding agents) have only the customer
-- as participant. RLS already lets admins read every chat/message
-- (chats_select_participant_or_admin / messages_select_participant_or_admin
-- / *_admin_all), and send_chat_message only allows the thread owner
-- or an admin to post in a support thread. This backfill adds every
-- current admin as an 'agent' participant of every existing support
-- chat so the threads are fully wired for the admin panel.
insert into public.chat_participants (chat_id, user_id, role)
select c.id, p.id, 'agent'
from public.chats c
cross join public.profiles p
where c.type = 'support' and p.role = 'admin'
on conflict do nothing;
