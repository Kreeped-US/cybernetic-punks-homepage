SELECT to_regclass('public.advisor_anon_usage') IS NOT NULL AS table_exists;

SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'advisor_anon_usage'
ORDER BY ordinal_position;

SELECT c.relrowsecurity AS rls_enabled,
  (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = 'advisor_anon_usage') AS policy_count
FROM pg_class c
WHERE c.oid = 'public.advisor_anon_usage'::regclass;

SELECT r.role_name, p.privilege,
  has_table_privilege(r.role_name, 'public.advisor_anon_usage', p.privilege) AS granted
FROM (VALUES ('anon'), ('authenticated'), ('service_role')) AS r(role_name)
CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) AS p(privilege)
ORDER BY r.role_name, p.privilege;

SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public' AND tablename = 'advisor_anon_usage'
ORDER BY indexname;

SELECT count(*) AS row_count FROM public.advisor_anon_usage;
