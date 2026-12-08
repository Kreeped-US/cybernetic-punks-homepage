SELECT t.tgname, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE t.tgrelid = 'public.meta_tiers'::regclass AND NOT t.tgisinternal;

SELECT v.id, v.type, v.name,
  md5(m.note) = v.fixed_md5 AS note_fixed,
  md5(m.note) = v.previous_md5 AS still_previous_note,
  m.tier IS NOT DISTINCT FROM v.tier AS tier_unchanged,
  m.trend IS NOT DISTINCT FROM v.trend AS trend_unchanged,
  md5((to_jsonb(m) - 'note' - 'updated_at')::text) = v.other_md5 AS other_columns_unchanged,
  m.updated_at,
  count(m.id) OVER () AS rows_found_expect_8,
  count(*) FILTER (WHERE md5(m.note) = v.fixed_md5) OVER () AS fixed_expect_8,
  count(*) FILTER (WHERE md5(m.note) = v.previous_md5) OVER () AS still_previous_expect_0,
  count(*) FILTER (WHERE m.id IS NOT NULL AND m.tier IS NOT DISTINCT FROM v.tier AND m.trend IS NOT DISTINCT FROM v.trend) OVER () AS tier_and_trend_unchanged_expect_8,
  count(*) FILTER (WHERE md5((to_jsonb(m) - 'note' - 'updated_at')::text) = v.other_md5) OVER () AS other_columns_unchanged_expect_8
FROM (VALUES
  ('71b4b226-2336-4b25-913d-f64212433336', 'shell', 'Vandal', 'A', 'stable', '333f66a6a2e48619c628c46e065d6b97', '27907d3dfd7799fb23c8e41ce74f52cb', 'a2f63fc4b83e644eab3396d4a719bcff'),
  ('0717af0b-2026-41c4-bf96-8086fac9a74e', 'weapon', 'Demolition HMG', 'B', 'stable', '899d7c24c88734fb62b7935d8802b424', 'c2f0fcdd5f649f406e8fd0173adbeb20', 'cdde6f0ab1bce0aa9e3c5aed83139dcb'),
  ('55667faf-ea82-436e-ba96-63162c9849ce', 'weapon', 'KKV-9SD', 'C', 'stable', '023a4c54ac65a955048634efe85323f7', 'b746535a2382a8347b02269349efa2a8', '5386cfedaf6751991f5208c5dd86679f'),
  ('fc3b16ba-edd3-40c7-a9ea-96444949b2a4', 'weapon', 'Magnum MC', 'B', 'stable', '84137ec9f7c3e5416de24b99e8ca684a', 'e8fbd9e731f760d255bbd25bc9deb6b9', '14a8cc21d665d5d0f8422ac6a11a05ee'),
  ('d434f528-10cf-4b66-931c-bc5bd5da6be7', 'weapon', 'Overrun AR', 'C', 'stable', '342f7a2b833acd6e64b15ac495fdecb5', '60dc4b53d80a57eb6f9e48f92a656384', 'a03c1df9820c65ae178608a7489cebf6'),
  ('6a6cb967-b6a9-41d9-90ca-380abb13d980', 'weapon', 'Stryder M1T', 'A', 'stable', '6f09cf6bd06f364ed9c68293a56c0a42', 'd2da1815b44f9959ed2f93e3c47b0ce5', 'cdd086f9124e219be97e231a422ac8ed'),
  ('fed904c6-693e-4687-810e-d568b4c30c22', 'weapon', 'V22 Volt Thrower', 'B', 'stable', 'e293177d912a4bc332867090a136f5cf', '31c347cadd2dc643d4f731ce6953bf01', '2bff7083feb76cc667e9d6f6f3acc30c'),
  ('77814874-e081-4ca1-b591-2a99d82d3c83', 'weapon', 'WSTR Combat Shotgun', 'A', 'stable', '9edeb1b0c0253d23df4a0a03cf65de9b', '13e93a0fbdea43c628df29adb02db338', '336a2b684ecbcb4f0b6a86d2144e62f4')
) AS v(id, type, name, tier, trend, fixed_md5, previous_md5, other_md5)
LEFT JOIN public.meta_tiers m ON m.id::text = v.id AND m.type = v.type AND m.name = v.name
ORDER BY v.type, v.name;

SELECT count(*) AS meta_tiers_rows_expect_40,
  count(*) FILTER (WHERE updated_at = '2026-12-08T19:01:45.587+00'::timestamptz) AS updated_at_unchanged_expect_40
FROM public.meta_tiers;
