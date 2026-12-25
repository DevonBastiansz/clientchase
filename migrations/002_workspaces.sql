create table if not exists workspaces (
  id text primary key,
  owner_sub text not null,
  stage text not null default 'production',
  name text not null default 'My workspace',
  plan text not null default 'demo',
  portal_origin text,
  created_at timestamptz not null default now(),
  unique (owner_sub, stage)
);

alter table templates add column if not exists workspace_id text;
alter table requests add column if not exists workspace_id text;
alter table uploads add column if not exists workspace_id text;
alter table reminder_logs add column if not exists workspace_id text;

alter table reminder_logs add column if not exists kind text not null default 'reminder';
alter table reminder_logs add column if not exists status text not null default 'simulated';
alter table reminder_logs add column if not exists provider_message_id text;
alter table reminder_logs add column if not exists error_message text;
alter table reminder_logs add column if not exists recipient text;

create table if not exists app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

create index if not exists templates_workspace_id_idx on templates (workspace_id);
create index if not exists requests_workspace_id_idx on requests (workspace_id);
create index if not exists uploads_workspace_id_idx on uploads (workspace_id);
create index if not exists reminder_logs_workspace_id_idx on reminder_logs (workspace_id);
create index if not exists workspaces_owner_stage_idx on workspaces (owner_sub, stage);

create unique index if not exists reminder_logs_stage_once_idx
  on reminder_logs (request_id, day_offset)
  where kind = 'reminder' and status in ('pending', 'sent', 'simulated');
