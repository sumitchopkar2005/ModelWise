-- ModelWise initial schema
create extension if not exists "pgcrypto";

create table if not exists providers (
  id text primary key,
  name text not null,
  mark text not null,
  color text not null,
  homepage text not null,
  pricing_url text not null,
  notes text not null,
  created_at timestamptz not null default now()
);

create table if not exists models (
  id text primary key,
  provider_id text not null references providers(id) on delete cascade,
  display_name text not null,
  family text not null,
  tier_label text not null check (tier_label in ('flagship','mid','small')),
  context_window integer not null check (context_window > 0),
  max_input_tokens integer,
  max_output_tokens integer not null check (max_output_tokens > 0),
  status text not null check (status in ('active','deprecated','preview')),
  currency text not null default 'USD',
  pricing_version text not null,
  committed_use_eligible boolean not null default false,
  last_verified date not null,
  pricing_source_url text not null,
  quality_source_url text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists model_prices (
  id uuid primary key default gen_random_uuid(),
  model_id text not null references models(id) on delete cascade,
  input_per_million numeric(12,6) not null check (input_per_million >= 0),
  output_per_million numeric(12,6) not null check (output_per_million >= 0),
  cache_read_per_million numeric(12,6),
  cache_write_per_million numeric(12,6),
  cache_storage_per_million_per_hour numeric(12,6),
  batch_input_per_million numeric(12,6),
  batch_output_per_million numeric(12,6),
  long_context_threshold_input_tokens integer,
  long_context_input_per_million numeric(12,6),
  long_context_output_per_million numeric(12,6),
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  version text not null,
  created_at timestamptz not null default now()
);

create table if not exists model_quality_tiers (
  id uuid primary key default gen_random_uuid(),
  model_id text not null references models(id) on delete cascade,
  task_type text not null check (task_type in ('chat','classification','summarization','code','rag','agentic')),
  quality_tier text not null check (quality_tier in ('frontier','mid','economy')),
  benchmark_source_url text not null,
  notes text,
  unique (model_id, task_type)
);

create table if not exists pricing_sources (
  id uuid primary key default gen_random_uuid(),
  provider_id text not null references providers(id) on delete cascade,
  model_id text references models(id) on delete cascade,
  url text not null,
  verified_at date not null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  created_at timestamptz not null default now(),
  catalog_version text not null,
  pricing_verified_at date not null,
  result jsonb not null,
  input_workloads jsonb not null,
  is_sample boolean not null default false
);

create table if not exists report_workloads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references reports(id) on delete cascade,
  workload_key text not null,
  name text not null,
  task_type text not null,
  quality_requirement text not null,
  provider_id text not null,
  current_model_id text not null,
  selected_model_id text not null,
  requests_per_month bigint not null check (requests_per_month > 0),
  avg_input_tokens integer not null check (avg_input_tokens > 0),
  avg_output_tokens integer not null check (avg_output_tokens > 0),
  current_monthly_micros bigint not null check (current_monthly_micros >= 0),
  final_monthly_micros bigint not null check (final_monthly_micros >= 0),
  monthly_savings_micros bigint not null check (monthly_savings_micros >= 0),
  unique (report_id, workload_key)
);

create table if not exists report_recommendations (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references reports(id) on delete cascade,
  workload_key text not null,
  model_id text not null,
  rank integer not null check (rank > 0),
  standard_monthly_micros bigint not null check (standard_monthly_micros >= 0),
  savings_micros bigint not null check (savings_micros >= 0),
  quality_tier text not null,
  recommended boolean not null default false,
  trade_offs jsonb not null default '[]'::jsonb,
  reasoning text not null
);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references reports(id) on delete set null,
  email text not null,
  company_name text,
  job_role text,
  spend_band text,
  marketing_consent boolean not null default false,
  source text,
  created_at timestamptz not null default now()
);

create table if not exists consultation_requests (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references reports(id) on delete set null,
  name text not null,
  email text not null,
  company_name text,
  job_role text,
  spend_band text,
  message text not null,
  consent boolean not null default false,
  status text not null default 'new' check (status in ('new','contacted','closed')),
  created_at timestamptz not null default now()
);

create table if not exists price_alert_subscriptions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references reports(id) on delete set null,
  email text not null,
  unsubscribe_token text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_notified_at timestamptz,
  last_savings_micros bigint
);

create table if not exists llm_usage_logs (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null check (endpoint in ('intake','spot-check')),
  provider text not null,
  model_id text not null,
  prompt_tokens integer not null check (prompt_tokens >= 0),
  completion_tokens integer not null check (completion_tokens >= 0),
  cost_micros bigint not null check (cost_micros >= 0),
  status text not null check (status in ('success','failure','rejected_budget','rejected_rate_limit','rejected_validation')),
  error_code text,
  duration_ms integer not null check (duration_ms >= 0),
  created_at timestamptz not null default now()
);

create table if not exists email_logs (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references reports(id) on delete set null,
  recipient_masked text not null,
  email_type text not null check (email_type in ('report','consultation','price_alert','test')),
  status text not null check (status in ('sent','failed','skipped')),
  provider_id text,
  error_code text,
  created_at timestamptz not null default now()
);

create table if not exists analytics_events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  anonymous_id text not null,
  path text not null,
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists model_overrides (
  model_id text primary key references models(id) on delete cascade,
  status text check (status in ('active','deprecated','preview')),
  pricing jsonb,
  last_verified date,
  updated_at timestamptz not null default now(),
  updated_by text not null,
  reason text
);

create index if not exists idx_models_provider on models(provider_id);
create index if not exists idx_model_prices_model on model_prices(model_id);
create index if not exists idx_reports_public_id on reports(public_id);
create index if not exists idx_report_workloads_report on report_workloads(report_id);
create index if not exists idx_leads_report on leads(report_id);
create index if not exists idx_consultations_report on consultation_requests(report_id);
create index if not exists idx_price_alerts_email on price_alert_subscriptions(email);
create index if not exists idx_llm_usage_created on llm_usage_logs(created_at);
create index if not exists idx_analytics_created on analytics_events(created_at);

alter table providers enable row level security;
alter table models enable row level security;
alter table model_prices enable row level security;
alter table model_quality_tiers enable row level security;
alter table pricing_sources enable row level security;
alter table reports enable row level security;
alter table report_workloads enable row level security;
alter table report_recommendations enable row level security;
alter table leads enable row level security;
alter table consultation_requests enable row level security;
alter table price_alert_subscriptions enable row level security;
alter table llm_usage_logs enable row level security;
alter table email_logs enable row level security;
alter table analytics_events enable row level security;
alter table admin_users enable row level security;
alter table audit_logs enable row level security;
alter table model_overrides enable row level security;
