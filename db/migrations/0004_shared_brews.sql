-- 大家在沖：使用者把自己存的某一杯設成公開。這裡只記「哪一杯公開了」，
-- 公開卡片在讀取時從 brews 那杯紀錄挑出可公開的欄位（見 src/domain/shared-cup.ts），
-- 所以紀錄改了卡片跟著變，紀錄刪了（deleted_at）卡片就不出現。
-- Written only. Do not apply to the remote Neon database without yiyi's explicit approval.
create table if not exists public.shared_brews (
  user_id uuid not null,
  brew_id text not null,
  -- 對外用的 id：連結裡只出現這個，不露出帳號 id 或原本的紀錄 id。
  public_id uuid not null default gen_random_uuid() unique,
  shared_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, brew_id),
  constraint shared_brews_brew_fk foreign key (user_id, brew_id) references public.brews (user_id, id) on delete cascade
);
create index if not exists shared_brews_shared_at_idx on public.shared_brews (shared_at desc);
