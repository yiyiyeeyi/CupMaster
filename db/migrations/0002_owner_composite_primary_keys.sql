-- Brew and Suggested Plan IDs are generated on the client, so they are only unique per owner.
-- Scope both primary keys to (user_id, id), matching beans and brew_preparations.
-- The existing unique (id, user_id) constraints stay: the deferred graph foreign keys reference them.
-- Written only. Do not apply to the remote Neon database without yiyi's explicit approval.
alter table public.brews drop constraint brews_pkey;
alter table public.brews add constraint brews_pkey primary key (user_id, id);

alter table public.suggested_plans drop constraint suggested_plans_pkey;
alter table public.suggested_plans add constraint suggested_plans_pkey primary key (user_id, id);
