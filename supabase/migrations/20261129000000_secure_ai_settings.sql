create table public.user_ai_settings (
    user_id uuid primary key references auth.users(id) on delete cascade,
    provider text not null
        check (provider in ('gemini', 'openai', 'openai-compatible')),
    base_url text not null default '',
    model text not null check (char_length(model) between 1 and 120),
    encrypted_api_key text not null,
    updated_at timestamptz not null default now()
);

alter table public.user_ai_settings enable row level security;

revoke all on public.user_ai_settings from anon, authenticated;
grant select, insert, update, delete on public.user_ai_settings to service_role;
