UPDATE public.meta_tiers AS m
SET tier = v.new_tier,
  trend = v.new_trend
FROM (VALUES
  ('91ac2397-67b0-41cf-a4f9-6169c71570bf', 'weapon', 'Bully SMG', 'A', 'B', 'down', 'e6d21f5eae1f57bb6389d283fe24050b'),
  ('d0a95fb3-80cf-4eb4-8f9d-708516c4746b', 'weapon', 'Conquest LMG', 'C', 'D', 'down', '00c18449ce01ef4edc0557eee99e9832')
) AS v(id, type, name, cur_tier, new_tier, new_trend, note_md5)
WHERE m.id::text = v.id
  AND m.type = v.type
  AND m.name = v.name
  AND m.tier = v.cur_tier
  AND md5(m.note) = v.note_md5
RETURNING m.id, m.name, m.tier, m.trend, m.updated_at;
