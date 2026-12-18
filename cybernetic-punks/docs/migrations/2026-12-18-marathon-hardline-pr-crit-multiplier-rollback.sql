UPDATE public.weapon_stats AS w
SET precision_multiplier = 1.6,
  verified_source = 'range_meters 39 (falloff start at base range stat) per Bungie Update 1.1.9.2 patch notes (Steam, 2026-10-06). Other fields: owner in-game visual verification (Justin), S2 2026-08. hipfire_spread, aim_assist and recoil are pre-1.1.9.2 values that the patch changed in different units' || chr(59) || ' unverified for 1.1.9.2.'
WHERE w.id::text = '4ee19d05-9b36-4dc6-b0dc-35f74141b7fc'
  AND w.name = 'Hardline PR'
  AND w.game_slug = 'marathon'
  AND w.precision_multiplier::numeric = 1.3
  AND md5(w.verified_source) = '2d598b105b88da81cee11282a9c6f34d'
RETURNING w.id, w.name, w.game_slug, w.precision_multiplier, md5(w.verified_source) AS source_md5, w.updated_at;

UPDATE public.meta_tiers AS t
SET note = 'Aim assist up, error cones tighter' || chr(59) || ' crit multiplier 1.6x to 1.3x (our table still shows 1.6x)' || chr(59) || ' optimal TTK 1.09s to 1.3s.'
WHERE t.id::text = 'e7213f2a-eaaf-44c9-a8da-0fcb36685925'
  AND t.name = 'Hardline PR'
  AND t.type = 'weapon'
  AND t.game_slug = 'marathon'
  AND md5(t.note) = '749e565164e373e6cef72e84550775d6'
RETURNING t.id, t.name, t.type, t.game_slug, t.note, t.updated_at;
