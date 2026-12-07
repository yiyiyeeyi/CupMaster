-- 沖煮習慣 (brewing habits): one optional row of Quick Prepare defaults per owner.
-- The payload is the stored brewingHabitsSchema contract, validated by the application.
-- Written only. Do not apply to the remote Neon database without yiyi's explicit approval.
create table if not exists public.brewing_habits (
  user_id uuid primary key references public."user"(id) on delete cascade,
  payload jsonb not null,
  revision bigint not null default 1 check (revision >= 1),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz null,
  constraint brewing_habits_payload_shape_check check (jsonb_typeof(payload) = 'object')
);

create trigger brewing_habits_set_updated_at before update on public.brewing_habits for each row execute function public.set_updated_at();
