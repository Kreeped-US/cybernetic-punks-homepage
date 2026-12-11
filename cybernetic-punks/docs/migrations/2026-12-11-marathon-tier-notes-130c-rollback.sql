UPDATE public.meta_tiers AS m
SET note = 'Bungie 1.3.0 notes list fire rate 140 to 110, damage 39 to 43, longer falloff, and optimal TTK 0.87s to 1.07s. It kills slower. Our table still shows 138 RPM and 35 damage and is not yet updated.'
WHERE m.id = 'fc3b16ba-edd3-40c7-a9ea-96444949b2a4'
  AND m.name = 'Magnum MC'
  AND m.type = 'weapon'
  AND m.game_slug = 'marathon'
  AND md5(m.note) = 'c7732451590fbfc6775b61c5b6faf625'
  AND md5((to_jsonb(m) - 'updated_at')::text) = 'f57cc642159a87a16aa2f55bf27597e6'
  AND m.note IS DISTINCT FROM 'Bungie 1.3.0 notes list fire rate 140 to 110, damage 39 to 43, longer falloff, and optimal TTK 0.87s to 1.07s. It kills slower. Our table still shows 138 RPM and 35 damage and is not yet updated.'
RETURNING m.id, m.name, m.tier, m.trend, m.note, m.updated_at;

UPDATE public.meta_tiers AS m
SET note = 'Bungie 1.3.0 notes list crit 1.5x to 1.6x, damage 31 to 32, optimal TTK 1.2s to 0.9s, and a kill in four crits. Our table shows 36 damage and is not yet reconciled.'
WHERE m.id = '6a6cb967-b6a9-41d9-90ca-380abb13d980'
  AND m.name = 'Stryder M1T'
  AND m.type = 'weapon'
  AND m.game_slug = 'marathon'
  AND md5(m.note) = '95888fc8f7afdd1b23846830e25a6cc2'
  AND md5((to_jsonb(m) - 'updated_at')::text) = '5060dd8e0bd249e3a4f2e8ccb01d5fb0'
  AND m.note IS DISTINCT FROM 'Bungie 1.3.0 notes list crit 1.5x to 1.6x, damage 31 to 32, optimal TTK 1.2s to 0.9s, and a kill in four crits. Our table shows 36 damage and is not yet reconciled.'
RETURNING m.id, m.name, m.tier, m.trend, m.note, m.updated_at;

UPDATE public.meta_tiers AS m
SET note = 'Bungie 1.3.0 notes list damage 30.5 to 27 and optimal TTK 1.07s to 1.33s. Our table still shows 31 damage and is not yet updated.'
WHERE m.id = '0717af0b-2026-41c4-bf96-8086fac9a74e'
  AND m.name = 'Demolition HMG'
  AND m.type = 'weapon'
  AND m.game_slug = 'marathon'
  AND md5(m.note) = '9b51969cc059786a07b5502f65f3b52e'
  AND md5((to_jsonb(m) - 'updated_at')::text) = '4804d6fe076faca133133ef6f87ce08a'
  AND m.note IS DISTINCT FROM 'Bungie 1.3.0 notes list damage 30.5 to 27 and optimal TTK 1.07s to 1.33s. Our table still shows 31 damage and is not yet updated.'
RETURNING m.id, m.name, m.tier, m.trend, m.note, m.updated_at;
