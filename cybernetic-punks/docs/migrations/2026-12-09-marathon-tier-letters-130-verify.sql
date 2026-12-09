SELECT c.conname, pg_get_constraintdef(c.oid) AS definition
FROM pg_constraint c
WHERE c.conrelid = 'public.meta_tiers'::regclass;

SELECT t.tgname, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE t.tgrelid = 'public.meta_tiers'::regclass AND NOT t.tgisinternal;

SELECT v.id, v.name, m.tier, m.trend,
  m.tier = v.new_tier AND m.trend = v.new_trend AS letter_new,
  m.tier = v.old_tier AND m.trend = v.old_trend AS still_old,
  md5(m.note) = v.note_md5 AS note_unchanged,
  md5((to_jsonb(m) - 'tier' - 'trend' - 'updated_at')::text) = v.other_md5 AS other_columns_unchanged,
  m.updated_at = v.old_updated_at AS updated_at_unchanged,
  m.updated_at,
  count(m.id) OVER () AS rows_found_expect_2,
  count(*) FILTER (WHERE m.tier = v.new_tier AND m.trend = v.new_trend) OVER () AS fixed_expect_2
FROM (VALUES
  ('91ac2397-67b0-41cf-a4f9-6169c71570bf', 'weapon', 'Bully SMG', 'A', 'stable', 'B', 'down', 'e6d21f5eae1f57bb6389d283fe24050b', 'afd0034a3ecf0db02a169ef11b25dae9', '2026-12-08T19:01:45.587+00:00'::timestamptz),
  ('d0a95fb3-80cf-4eb4-8f9d-708516c4746b', 'weapon', 'Conquest LMG', 'C', 'stable', 'D', 'down', '00c18449ce01ef4edc0557eee99e9832', 'a0856c4f7704acd590b9baea8fd420ff', '2026-12-08T19:01:45.587+00:00'::timestamptz)
) AS v(id, type, name, old_tier, old_trend, new_tier, new_trend, note_md5, other_md5, old_updated_at)
LEFT JOIN public.meta_tiers m ON m.id::text = v.id AND m.type = v.type AND m.name = v.name
ORDER BY v.name;

SELECT count(*) AS meta_tiers_rows_expect_40,
  count(*) FILTER (WHERE updated_at = '2026-12-08T19:01:45.587+00'::timestamptz) AS updated_at_unchanged_expect_40
FROM public.meta_tiers;
