-- Cupcake Clash settings and key bindings, kept per member so they follow the account to any browser.
create table if not exists clash_prefs (
  user_id text primary key,
  data text not null,
  updated_at integer not null
);
