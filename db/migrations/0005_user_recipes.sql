-- 我的配方：使用者自己存、自己改的配方，跟帳號同步（yiyi 2026-12-09 同意）。
-- 跟 brew_preparations 一樣：一列一個配方，刪掉留墓碑（payload null + deleted_at），
-- 讓另一台裝置知道它被刪了。較晚修改者勝。
-- Written only. Do not apply to the remote Neon database without yiyi's explicit approval.
create table if not exists public.user_recipes (
  user_id uuid not null references public."user"(id) on delete cascade,
  id text not null,
  payload jsonb null,
  revision bigint not null default 1 check (revision >= 1),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz null,
  primary key (user_id, id),
  constraint user_recipes_id_check check (id like 'my-%'),
  constraint user_recipes_payload_shape_check check (
    (payload is null and deleted_at is not null)
    or (payload is not null and jsonb_typeof(payload) = 'object' and payload ->> 'id' = id)
  )
);
create index if not exists user_recipes_user_updated_idx on public.user_recipes(user_id, updated_at desc);
create trigger user_recipes_set_updated_at before update on public.user_recipes for each row execute function public.set_updated_at();
