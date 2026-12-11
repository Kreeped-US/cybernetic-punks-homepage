UPDATE public.weapon_stats AS m
SET damage = 32,
  verified_source = 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): damage 32. Other fields as last checked before 1.3.0 (earlier hand check by the site owner, S2 2026-08).',
  updated_at = now()
WHERE m.id::text = '61fe3a1a-f2c4-47c9-b4a2-d90675d486b3'
  AND m.name = 'Stryder M1T'
  AND m.game_slug = 'marathon'
  AND m.damage::numeric = 36
  AND md5(m.verified_source) = '68dbe8fb16d8db5e1a7fc519aa1d57a5'
  AND md5((to_jsonb(m) - 'updated_at')::text) = 'b7c05dfd34805df10279c33bea04966c'
  AND m.updated_at = '2026-08-21T21:52:14.624078+00'::timestamptz
  AND NOT (m.damage::numeric = 32)
RETURNING m.id, m.name, m.damage, m.fire_rate, m.precision_multiplier, m.verified, m.updated_at;

UPDATE public.weapon_stats AS m
SET damage = 27,
  verified_source = 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): damage 27 and precision_multiplier 1.45 (crit multiplier). Other fields as last checked before 1.3.0 (earlier hand check by the site owner, S2 2026-08).',
  updated_at = now()
WHERE m.id::text = '65aea19a-75ae-4087-b218-c5a2b3db2599'
  AND m.name = 'Demolition HMG'
  AND m.game_slug = 'marathon'
  AND m.damage::numeric = 31
  AND md5(m.verified_source) = '57e40df59c8ea6ab4e1a7f5c396e802d'
  AND md5((to_jsonb(m) - 'updated_at')::text) = 'e00326a4b4220c62227cfe375bb91fe9'
  AND m.updated_at = '2026-12-09T19:31:56.465562+00'::timestamptz
  AND NOT (m.damage::numeric = 27)
RETURNING m.id, m.name, m.damage, m.fire_rate, m.precision_multiplier, m.verified, m.updated_at;

UPDATE public.weapon_stats AS m
SET damage = 43,
  fire_rate = 110,
  verified_source = 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): damage 43 and fire_rate 110. Other fields as last checked before 1.3.0: Bungie Update 1.1.0 patch notes.',
  updated_at = now()
WHERE m.id::text = '7037837d-f666-49ac-9ced-9fde714f5153'
  AND m.name = 'Magnum MC'
  AND m.game_slug = 'marathon'
  AND m.damage::numeric = 35
  AND m.fire_rate::numeric = 138
  AND md5(m.verified_source) = 'ab33090558ded45344dcbddf7be0d1eb'
  AND md5((to_jsonb(m) - 'updated_at')::text) = '01753683060ba6ee9229eea535d350fc'
  AND m.updated_at = '2026-10-06T20:50:02.623612+00'::timestamptz
  AND NOT (m.damage::numeric = 43 OR m.fire_rate::numeric = 110)
RETURNING m.id, m.name, m.damage, m.fire_rate, m.precision_multiplier, m.verified, m.updated_at;
