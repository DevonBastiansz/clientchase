alter table workspaces add column if not exists notify_email text;
alter table workspaces add column if not exists polar_customer_id text;
alter table workspaces add column if not exists polar_subscription_id text;
alter table workspaces add column if not exists subscription_status text;

alter table requests add column if not exists token_expires_at timestamptz;
alter table requests add column if not exists token_revoked_at timestamptz;
alter table requests add column if not exists archived_at timestamptz;
alter table requests add column if not exists completion_notified_at timestamptz;

alter table uploads add column if not exists storage_backend text not null default 'postgres';
alter table uploads add column if not exists storage_key text;

create table if not exists rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hit_count integer not null default 0,
  primary key (bucket, window_start)
);

create table if not exists audit_logs (
  id text primary key,
  workspace_id text not null,
  request_id text,
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists reminder_runs (
  id text primary key,
  workspace_id text,
  trigger text not null,
  mode text not null,
  scanned integer not null default 0,
  sent integer not null default 0,
  simulated integer not null default 0,
  skipped integer not null default 0,
  errors integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists polar_webhook_events (
  event_id text primary key,
  event_type text not null,
  payload text not null,
  processed_at timestamptz not null default now()
);

create index if not exists audit_logs_workspace_id_idx on audit_logs (workspace_id, created_at desc);
create index if not exists audit_logs_request_id_idx on audit_logs (request_id, created_at desc);
create index if not exists reminder_runs_created_at_idx on reminder_runs (created_at desc);
create index if not exists requests_workspace_archived_idx on requests (workspace_id, archived_at);
