UPDATE public.meta_tiers AS m
SET note = v.new_note
FROM (VALUES
  ('71b4b226-2336-4b25-913d-f64212433336', 'shell', 'Vandal', '27907d3dfd7799fb23c8e41ce74f52cb', 'Bungie 1.3.0 notes list a buffed Low Profile core and updated Amplify visuals. Runner-wide heat changes apply to every shell.'),
  ('0717af0b-2026-41c4-bf96-8086fac9a74e', 'weapon', 'Demolition HMG', 'c2f0fcdd5f649f406e8fd0173adbeb20', 'Bungie 1.3.0 notes list damage 30.5 to 27 and optimal TTK 1.07s to 1.33s. Our table still shows 31 damage and is not yet updated.'),
  ('55667faf-ea82-436e-ba96-63162c9849ce', 'weapon', 'KKV-9SD', 'b746535a2382a8347b02269349efa2a8', 'Bungie 1.3.0 notes list damage 10.5 to 9 and optimal TTK 0.85s to 1.0s. Our table already showed 9.'),
  ('fc3b16ba-edd3-40c7-a9ea-96444949b2a4', 'weapon', 'Magnum MC', 'e8fbd9e731f760d255bbd25bc9deb6b9', 'Bungie 1.3.0 notes list fire rate 140 to 110, damage 39 to 43, longer falloff, and optimal TTK 0.87s to 1.07s. It kills slower. Our table still shows 138 RPM and 35 damage and is not yet updated.'),
  ('d434f528-10cf-4b66-931c-bc5bd5da6be7', 'weapon', 'Overrun AR', '60dc4b53d80a57eb6f9e48f92a656384', 'Bungie 1.3.0 notes list the same optimal TTK, a 28-round magazine (from 25), and a buffed Adaptive Mag. Our table still shows a 20-round magazine.'),
  ('6a6cb967-b6a9-41d9-90ca-380abb13d980', 'weapon', 'Stryder M1T', 'd2da1815b44f9959ed2f93e3c47b0ce5', 'Bungie 1.3.0 notes list crit 1.5x to 1.6x, damage 31 to 32, optimal TTK 1.2s to 0.9s, and a kill in four crits. Our table shows 36 damage and is not yet reconciled.'),
  ('fed904c6-693e-4687-810e-d568b4c30c22', 'weapon', 'V22 Volt Thrower', '31c347cadd2dc643d4f731ce6953bf01', 'Bungie 1.3.0 notes list damage 14.4 to 15.4, optimal TTK 1.33s, tracking 111 to 100, projectile speed 80 to 78 m/s, and falloff end fixed at 47 m (was 35 to 55 m by Range stat).'),
  ('77814874-e081-4ca1-b591-2a99d82d3c83', 'weapon', 'WSTR Combat Shotgun', '13e93a0fbdea43c628df29adb02db338', 'Bungie 1.3.0 notes list +25% damage against PvE enemies in Expedition and Extraction, and base damage 100 to 110. Our table stores per-pellet damage.')
) AS v(id, type, name, current_md5, new_note)
WHERE m.id::text = v.id
  AND m.type = v.type
  AND m.name = v.name
  AND md5(m.note) = v.current_md5;
