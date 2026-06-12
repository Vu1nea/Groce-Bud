# RLS Policies for Groce-Bud

**Date:** 2026-06-12
**Status:** Approved

## Goal

Add Row Level Security to `recipes`, `ingredients`, and `meal_plans` so that authenticated users can only read, insert, update, and delete their own rows when accessing the database directly (e.g., from the client).

## Context

- `recipes` and `meal_plans` each have a `user_id uuid not null` column.
- `ingredients` has no `user_id`; ownership is established through its `recipe_id` FK to `recipes`.
- Edge functions use `SUPABASE_SERVICE_ROLE_KEY`, which bypasses RLS — no edge function changes are required.
- The hardcoded `USER_ID` placeholder in `save/handler.ts` is a separate concern; RLS policies will activate automatically once real Supabase Auth is wired up.

## Design

A single new migration file (`20260612000000_rls_policies.sql`) is added after the existing schema migration. It enables RLS and creates four policies per table (select, insert, update, delete).

### `recipes`

```sql
alter table recipes enable row level security;

create policy "users can select own recipes"
  on recipes for select
  using (auth.uid() = user_id);

create policy "users can insert own recipes"
  on recipes for insert
  with check (auth.uid() = user_id);

create policy "users can update own recipes"
  on recipes for update
  using (auth.uid() = user_id);

create policy "users can delete own recipes"
  on recipes for delete
  using (auth.uid() = user_id);
```

### `meal_plans`

```sql
alter table meal_plans enable row level security;

create policy "users can select own meal_plans"
  on meal_plans for select
  using (auth.uid() = user_id);

create policy "users can insert own meal_plans"
  on meal_plans for insert
  with check (auth.uid() = user_id);

create policy "users can update own meal_plans"
  on meal_plans for update
  using (auth.uid() = user_id);

create policy "users can delete own meal_plans"
  on meal_plans for delete
  using (auth.uid() = user_id);
```

### `ingredients`

Ownership is checked via a subquery to the parent `recipes` row.

```sql
alter table ingredients enable row level security;

create policy "users can select own ingredients"
  on ingredients for select
  using (recipe_id in (select id from recipes where user_id = auth.uid()));

create policy "users can insert own ingredients"
  on ingredients for insert
  with check (recipe_id in (select id from recipes where user_id = auth.uid()));

create policy "users can update own ingredients"
  on ingredients for update
  using (recipe_id in (select id from recipes where user_id = auth.uid()));

create policy "users can delete own ingredients"
  on ingredients for delete
  using (recipe_id in (select id from recipes where user_id = auth.uid()));
```

## Files

| File | Action |
|------|--------|
| `supabase/migrations/20260612000000_rls_policies.sql` | Create |

## Out of Scope

- Supabase Auth integration (separate work item)
- Updating the hardcoded `USER_ID` in `save/handler.ts` (tied to auth work)
- Any changes to edge functions
