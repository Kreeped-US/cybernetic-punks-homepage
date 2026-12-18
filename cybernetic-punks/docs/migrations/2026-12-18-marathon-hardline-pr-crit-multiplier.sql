UPDATE public.weapon_stats AS w
SET precision_multiplier = 1.3,
  verified_source = 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): precision_multiplier 1.3 (crit multiplier)' || chr(59) || ' the 1.3.0 aim assist and error cone changes are not in our fields yet' || chr(59) || ' range_meters 39 per Bungie Update 1.1.9.2 patch notes (Steam, 2026-10-06)' || chr(59) || ' hipfire_spread, aim_assist and recoil are values from before 1.1.9.2' || chr(59) || ' other fields as last checked before 1.3.0 (earlier hand check by the site owner, S2 2026-08).'
WHERE w.id::text = '4ee19d05-9b36-4dc6-b0dc-35f74141b7fc'
  AND w.name = 'Hardline PR'
  AND w.game_slug = 'marathon'
  AND w.precision_multiplier::numeric = 1.6
  AND md5(w.verified_source) <> '2d598b105b88da81cee11282a9c6f34d'
RETURNING w.id, w.name, w.game_slug, w.precision_multiplier, md5(w.verified_source) AS source_md5, w.updated_at;

UPDATE public.meta_tiers AS t
SET note = 'Aim assist up, error cones tighter' || chr(59) || ' crit multiplier 1.6x to 1.3x' || chr(59) || ' optimal TTK 1.09s to 1.3s.'
WHERE t.id::text = 'e7213f2a-eaaf-44c9-a8da-0fcb36685925'
  AND t.name = 'Hardline PR'
  AND t.type = 'weapon'
  AND t.game_slug = 'marathon'
  AND md5(t.note) = '008cd2a51a48a456ee72d9cabb6b537b'
  AND md5(t.note) <> '749e565164e373e6cef72e84550775d6'
RETURNING t.id, t.name, t.type, t.game_slug, t.note, t.updated_at;
