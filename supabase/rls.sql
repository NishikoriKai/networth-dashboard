-- Nexo：只讓你本人讀寫資料（草稿，尚未套用）
-- 使用前：把下面的 00000000-0000-0000-0000-000000000000 換成你帳號的 User UID
-- （Supabase > Authentication > Users 點你的帳號就看得到）。
-- 這段不刪任何資料：只加 user_id 欄位、把現有資料標成你的、開啟 RLS、換成「只限本人」的規則。
begin;
do $$
declare
  owner uuid := '00000000-0000-0000-0000-000000000000';
  t text;
  p record;
begin
  if owner = '00000000-0000-0000-0000-000000000000' then
    raise exception '請先把 owner 換成你的 User UID';
  end if;
  foreach t in array array['monthly_records','asset_items','classification_rules','category_order','activity_log'] loop
    execute format('alter table public.%I add column if not exists user_id uuid default auth.uid() references auth.users(id)', t);
    execute format('update public.%I set user_id = %L where user_id is null', t, owner);
    execute format('alter table public.%I alter column user_id set not null', t);
    execute format('create index if not exists %I on public.%I (user_id)', t || '_user_id_idx', t);
    execute format('alter table public.%I enable row level security', t);
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('create policy owner_only on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
commit;

-- 驗證（另開一次執行）：預期出現 permission denied，代表沒登入的人讀不到
-- begin; set local role anon; select count(*) from public.asset_items; rollback;
