-- Event-trigger functions are invoked by PostgreSQL's event trigger, not through PostgREST.
-- Keep the automatic RLS enforcement event trigger active while removing public RPC execute grants.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
