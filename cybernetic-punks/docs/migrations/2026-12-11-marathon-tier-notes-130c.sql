UPDATE public.meta_tiers AS m
SET note = 'Bungie 1.3.0 notes list fire rate 140 to 110, damage 39 to 43, longer falloff, and optimal TTK 0.87s to 1.07s. It kills slower. Our weapon page now lists 43 damage and 110 RPM, Bungie' || chr(39) || 's figures from the 1.3.0 notes.'
WHERE m.id = 'fc3b16ba-edd3-40c7-a9ea-96444949b2a4'
  AND m.name = 'Magnum MC'
  AND m.type = 'weapon'
  AND m.game_slug = 'marathon'
  AND md5(m.note) = '84137ec9f7c3e5416de24b99e8ca684a'
  AND md5((to_jsonb(m) - 'updated_at')::text) = '911992de173e03917eded376fd310dbb'
  AND m.note IS DISTINCT FROM 'Bungie 1.3.0 notes list fire rate 140 to 110, damage 39 to 43, longer falloff, and optimal TTK 0.87s to 1.07s. It kills slower. Our weapon page now lists 43 damage and 110 RPM, Bungie' || chr(39) || 's figures from the 1.3.0 notes.'
RETURNING m.id, m.name, m.tier, m.trend, m.note, m.updated_at;

UPDATE public.meta_tiers AS m
SET note = 'Bungie 1.3.0 notes list crit 1.5x to 1.6x, damage 31 to 32, optimal TTK 1.2s to 0.9s, and a kill in four crits. Our weapon page now lists 32 damage and the 1.6x crit multiplier, Bungie' || chr(39) || 's figures from the 1.3.0 notes.'
WHERE m.id = '6a6cb967-b6a9-41d9-90ca-380abb13d980'
  AND m.name = 'Stryder M1T'
  AND m.type = 'weapon'
  AND m.game_slug = 'marathon'
  AND md5(m.note) = '6f09cf6bd06f364ed9c68293a56c0a42'
  AND md5((to_jsonb(m) - 'updated_at')::text) = '727520101452d18a37dff6f09a85faa4'
  AND m.note IS DISTINCT FROM 'Bungie 1.3.0 notes list crit 1.5x to 1.6x, damage 31 to 32, optimal TTK 1.2s to 0.9s, and a kill in four crits. Our weapon page now lists 32 damage and the 1.6x crit multiplier, Bungie' || chr(39) || 's figures from the 1.3.0 notes.'
RETURNING m.id, m.name, m.tier, m.trend, m.note, m.updated_at;

UPDATE public.meta_tiers AS m
SET note = 'Bungie 1.3.0 notes list damage 30.5 to 27 and optimal TTK 1.07s to 1.33s. Our weapon page now lists 27 damage and the 1.45x crit multiplier (1.5x before), Bungie' || chr(39) || 's figures from the 1.3.0 notes.'
WHERE m.id = '0717af0b-2026-41c4-bf96-8086fac9a74e'
  AND m.name = 'Demolition HMG'
  AND m.type = 'weapon'
  AND m.game_slug = 'marathon'
  AND md5(m.note) = '899d7c24c88734fb62b7935d8802b424'
  AND md5((to_jsonb(m) - 'updated_at')::text) = '4b8da2ea65424bb5da61a811586234e7'
  AND m.note IS DISTINCT FROM 'Bungie 1.3.0 notes list damage 30.5 to 27 and optimal TTK 1.07s to 1.33s. Our weapon page now lists 27 damage and the 1.45x crit multiplier (1.5x before), Bungie' || chr(39) || 's figures from the 1.3.0 notes.'
RETURNING m.id, m.name, m.tier, m.trend, m.note, m.updated_at;
