UPDATE public.meta_tiers AS m
SET note = v.previous_note
FROM (VALUES
  ('71b4b226-2336-4b25-913d-f64212433336', 'shell', 'Vandal', '333f66a6a2e48619c628c46e065d6b97', 'Heat buffs help' || chr(59) || ' Low Profile core buffed.'),
  ('0717af0b-2026-41c4-bf96-8086fac9a74e', 'weapon', 'Demolition HMG', '899d7c24c88734fb62b7935d8802b424', 'Damage 30.5 to 27' || chr(59) || ' TTK 1.07s to 1.33s.'),
  ('55667faf-ea82-436e-ba96-63162c9849ce', 'weapon', 'KKV-9SD', '023a4c54ac65a955048634efe85323f7', 'Damage 10.5 to 9' || chr(59) || ' TTK 0.85s to 1.0s.'),
  ('fc3b16ba-edd3-40c7-a9ea-96444949b2a4', 'weapon', 'Magnum MC', '84137ec9f7c3e5416de24b99e8ca684a', 'Slower fire, more damage, longer falloff' || chr(59) || ' net even.'),
  ('d434f528-10cf-4b66-931c-bc5bd5da6be7', 'weapon', 'Overrun AR', '342f7a2b833acd6e64b15ac495fdecb5', 'Same TTK, bigger mags, Adaptive Mag buffed.'),
  ('6a6cb967-b6a9-41d9-90ca-380abb13d980', 'weapon', 'Stryder M1T', '6f09cf6bd06f364ed9c68293a56c0a42', 'Crit 1.6x' || chr(59) || ' TTK 1.2s to 0.9s' || chr(59) || ' four-crit kill.'),
  ('fed904c6-693e-4687-810e-d568b4c30c22', 'weapon', 'V22 Volt Thrower', 'e293177d912a4bc332867090a136f5cf', 'Damage up, TTK 1.33s' || chr(59) || ' falloff and tracking trimmed.'),
  ('77814874-e081-4ca1-b591-2a99d82d3c83', 'weapon', 'WSTR Combat Shotgun', '9edeb1b0c0253d23df4a0a03cf65de9b', '+25% PvE damage' || chr(59) || ' base 100 to 110.')
) AS v(id, type, name, fixed_md5, previous_note)
WHERE m.id::text = v.id
  AND m.type = v.type
  AND m.name = v.name
  AND md5(m.note) = v.fixed_md5;
