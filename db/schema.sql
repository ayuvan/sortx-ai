-- Run this once in the Supabase SQL Editor. It is safe to run again.

create table if not exists public.items (
  id text primary key,
  name text not null,
  aliases text[] not null default '{}',
  question text,
  outcomes jsonb not null,
  verified boolean not null default false
);

create table if not exists public.reports (
  id bigint generated always as identity primary key,
  type text not null check (type in ('missing', 'wrong')),
  item_text text not null check (char_length(item_text) between 1 and 80),
  item_id text references public.items (id),
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- Row Level Security with no policies blocks the public completely.
-- Only our server, which holds the secret key, can use these tables.
alter table public.items enable row level security;
alter table public.reports enable row level security;
revoke all on public.items, public.reports from anon, authenticated;
grant select, insert, update, delete on public.items, public.reports to service_role;

-- Approving saves the item AND closes the report. A function runs as one
-- transaction, so either both happen or neither does.
create or replace function public.approve_report(p_report_id bigint, p_item jsonb)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_report public.reports;
  v_aliases text[] := array(select jsonb_array_elements_text(p_item -> 'aliases'));
begin
  -- "for update" locks the report, so two reviewers cannot approve it together.
  select * into v_report from public.reports where id = p_report_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_report.status <> 'pending' then
    return 'already_reviewed';
  end if;

  if v_report.type = 'wrong' then
    update public.items
    set name = p_item ->> 'name', aliases = v_aliases,
        outcomes = p_item -> 'outcomes', verified = false
    where id = v_report.item_id and question is null;
    if not found then
      return 'has_question';
    end if;
  else
    insert into public.items (id, name, aliases, question, outcomes, verified)
    values (p_item ->> 'id', p_item ->> 'name', v_aliases, null, p_item -> 'outcomes', false)
    on conflict (id) do nothing;
    if not found then
      return 'name_taken';
    end if;
  end if;

  update public.reports set status = 'approved', reviewed_at = now() where id = p_report_id;
  return 'ok';
end;
$$;

revoke execute on function public.approve_report(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.approve_report(bigint, jsonb) to service_role;

-- Tell Supabase's API about the new tables straight away.
notify pgrst, 'reload schema';
