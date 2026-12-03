-- /yout library: one row per saved YouTube download. The file itself is in the YOUT_LIB R2 bucket under r2_key.
create table if not exists yout_library (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  vid text not null,
  title text not null,
  uploader text not null default '',
  playlist text not null default '',
  duration integer,
  thumbnail text,
  kind text not null,
  quality text not null,
  size integer not null,
  r2_key text not null,
  filename text not null,
  created_at integer not null
);
create index if not exists yout_library_user on yout_library (user_id, created_at desc);
