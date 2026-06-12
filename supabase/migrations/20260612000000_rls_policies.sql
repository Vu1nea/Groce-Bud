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
