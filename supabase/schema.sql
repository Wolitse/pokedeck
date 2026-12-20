-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
create table if not exists public.decks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  cards jsonb not null default '[]'::jsonb,
  notes text,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);

alter table public.decks enable row level security;

create policy "own decks: select" on public.decks for select using (auth.uid() = user_id);
create policy "own decks: insert" on public.decks for insert with check (auth.uid() = user_id);
create policy "own decks: update" on public.decks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own decks: delete" on public.decks for delete using (auth.uid() = user_id);

-- Expose the table to the Data API for signed-in users only (RLS above limits them to their own rows).
grant select, insert, update, delete on table public.decks to authenticated;
revoke all on table public.decks from anon;
