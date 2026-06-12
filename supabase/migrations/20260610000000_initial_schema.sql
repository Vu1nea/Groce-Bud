create extension if not exists "uuid-ossp";

create table recipes (
  id           uuid        primary key default uuid_generate_v4(),
  user_id      uuid        not null,
  title        text        not null,
  source_url   text        not null,
  channel      text        not null default '',
  instructions text        not null default '',
  created_at   timestamptz not null default now()
);

create table ingredients (
  id        uuid primary key default uuid_generate_v4(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  name      text not null,
  quantity  text not null default 'to taste',
  unit      text not null default '',
  category  text not null check (
    category in ('produce','dairy','meat','pantry','spices','other')
  )
);

create table meal_plans (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null,
  recipe_id    uuid not null references recipes(id) on delete cascade,
  planned_date date not null
);

create index on ingredients(recipe_id);
create index on meal_plans(user_id, planned_date);
