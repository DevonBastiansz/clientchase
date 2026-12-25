create table if not exists templates (
  id text primary key,
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists template_items (
  id text primary key,
  template_id text not null references templates(id) on delete cascade,
  label text not null,
  required boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists requests (
  id text primary key,
  token text not null unique,
  title text not null,
  client_name text not null,
  client_email text not null,
  due_date date,
  status text not null default 'not_started',
  marked_complete boolean not null default false,
  last_reminder_at timestamptz,
  last_reminder_day integer,
  reminders_stopped boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists request_items (
  id text primary key,
  request_id text not null references requests(id) on delete cascade,
  label text not null,
  required boolean not null default true,
  sort_order integer not null default 0,
  client_note text not null default '',
  completed boolean not null default false
);

create table if not exists uploads (
  id text primary key,
  item_id text not null references request_items(id) on delete cascade,
  request_id text not null references requests(id) on delete cascade,
  filename text not null,
  mime_type text not null,
  size_bytes integer not null,
  content bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists reminder_logs (
  id text primary key,
  request_id text not null references requests(id) on delete cascade,
  day_offset integer not null,
  subject text not null,
  body text not null,
  simulated boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists template_items_template_id_idx on template_items (template_id);
create index if not exists request_items_request_id_idx on request_items (request_id);
create index if not exists uploads_item_id_idx on uploads (item_id);
create index if not exists uploads_request_id_idx on uploads (request_id);
create index if not exists reminder_logs_request_id_idx on reminder_logs (request_id);
create index if not exists requests_token_idx on requests (token);
