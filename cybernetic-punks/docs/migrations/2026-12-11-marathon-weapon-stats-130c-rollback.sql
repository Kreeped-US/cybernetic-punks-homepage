UPDATE public.weapon_stats AS m
SET damage = 36,
  verified_source = 'owner in-game visual verification (Justin), S2 2026-08'
WHERE m.id::text = '61fe3a1a-f2c4-47c9-b4a2-d90675d486b3'
  AND m.name = 'Stryder M1T'
  AND m.game_slug = 'marathon'
  AND m.damage::numeric = 32
  AND md5(m.verified_source) = 'ff71cb4827187672bcb6fdeffbed1879'
  AND md5((to_jsonb(m) - 'updated_at')::text) = 'acf5641f1925760c8086d8b06537e549'
  AND NOT (m.damage::numeric = 36)
RETURNING m.id, m.name, m.damage, m.fire_rate, m.precision_multiplier, m.verified, m.updated_at;

UPDATE public.weapon_stats AS m
SET damage = 31,
  verified_source = 'Bungie Update 1.3.0 patch notes (bungie.net, operator-pasted copy, 2026-12-08): precision_multiplier 1.45 (crit multiplier). Not yet updated: damage (the notes give 30.5 to 27, and our stored 31 does not match their pre-patch figure). Other fields as last checked before 1.3.0: owner in-game visual verification (Justin), S2 2026-08.'
WHERE m.id::text = '65aea19a-75ae-4087-b218-c5a2b3db2599'
  AND m.name = 'Demolition HMG'
  AND m.game_slug = 'marathon'
  AND m.damage::numeric = 27
  AND md5(m.verified_source) = 'de7939e8b8920191e028cdcaa527569d'
  AND md5((to_jsonb(m) - 'updated_at')::text) = '5efd782ac201d81ee117d4f6dcb2667c'
  AND NOT (m.damage::numeric = 31)
RETURNING m.id, m.name, m.damage, m.fire_rate, m.precision_multiplier, m.verified, m.updated_at;

UPDATE public.weapon_stats AS m
SET damage = 35,
  fire_rate = 138,
  verified_source = 'damage 35 per Bungie Update 1.1.9.2 patch notes (Steam, 2026-10-06). Other fields: Bungie Update 1.1.0 patch notes.'
WHERE m.id::text = '7037837d-f666-49ac-9ced-9fde714f5153'
  AND m.name = 'Magnum MC'
  AND m.game_slug = 'marathon'
  AND m.damage::numeric = 43
  AND m.fire_rate::numeric = 110
  AND md5(m.verified_source) = 'f6108d810bac4a512cd35cd3fdc28a4c'
  AND md5((to_jsonb(m) - 'updated_at')::text) = '9fa6eabb7f469a19c816efe7e5b40db0'
  AND NOT (m.damage::numeric = 35 OR m.fire_rate::numeric = 138)
RETURNING m.id, m.name, m.damage, m.fire_rate, m.precision_multiplier, m.verified, m.updated_at;
