UPDATE public.weapon_stats AS m
SET damage = v.old_damage,
  precision_multiplier = v.old_precision,
  verified_source = v.old_source,
  updated_at = v.old_updated_at
FROM (VALUES
  ('141c9dd7-7803-48cb-b36f-f3fd9ebe7a44', 'Biotoxic Disinjector', 12::numeric, 16::numeric, 1.35::numeric, 1.35::numeric, '248587664cc5968344553dbc6eae39a1', '2026-10-06T20:50:22.304568+00:00'::timestamptz, 'damage 16 (beam mode, per tick) per Bungie Update 1.1.9.2 patch notes (Steam, 2026-10-06). Other fields: in-game weapon inspect (S2), stats confirmed.'),
  ('f0a1e496-b39b-4f24-8fc5-30bd5b39a463', 'BRRT SMG', 11.5::numeric, 11::numeric, 1.3::numeric, 1.4::numeric, 'ee9237118ed6be993ae75defc3b9c1d0', '2026-06-02T15:27:06.931226+00:00'::timestamptz, 'Bungie Update 1.1.0 patch notes'),
  ('a5a5738f-b72f-42bc-bac2-5a5c9ed986f9', 'Bully SMG', 13.5::numeric, 15::numeric, 1.6::numeric, 1.5::numeric, '06508c564037bffa80019494bb8fb3ee', '2026-08-21T21:52:14.624078+00:00'::timestamptz, 'owner in-game visual verification (Justin), S2 2026-08'),
  ('1b54dffe-cbb0-42c9-a8fa-26d01070d2d0', 'CE Tactical Sidearm', 21::numeric, 20::numeric, 1.9::numeric, 1.8::numeric, '1e240f3522f4415773ce4968a453fe0e', '2026-06-02T15:23:55.864094+00:00'::timestamptz, 'Bungie Update 1.1.0 patch notes'),
  ('cf8dbb08-ec34-4d67-9011-e62ba1616c98', 'Conquest LMG', 14::numeric, 16::numeric, 1.4::numeric, 1.4::numeric, '68360c49b31cff637c80a5fb0017ad0a', '2026-08-21T21:52:14.624078+00:00'::timestamptz, 'owner in-game visual verification (Justin), S2 2026-08'),
  ('97386b2c-24d5-4ff4-97bd-594d5ec514be', 'Copperhead RF', 13::numeric, 12::numeric, 1.25::numeric, 1.4::numeric, '900d1ce430145d740bfb1983909463ef', '2026-06-02T15:26:51.286714+00:00'::timestamptz, 'Bungie Update 1.1.0 patch notes'),
  ('65aea19a-75ae-4087-b218-c5a2b3db2599', 'Demolition HMG', 31::numeric, 31::numeric, 1.45::numeric, 1.5::numeric, '57e40df59c8ea6ab4e1a7f5c396e802d', '2026-08-21T21:52:14.624078+00:00'::timestamptz, 'owner in-game visual verification (Justin), S2 2026-08'),
  ('261db850-8346-4651-ab3b-1c198355b3dc', 'Impact HAR', 24::numeric, 24::numeric, 1.4::numeric, 1.6::numeric, '0bc510e23af0f17824fc9739a10e72fe', '2026-08-03T22:46:09.796004+00:00'::timestamptz, 'In-game weapon inspect 2026-08-03 (owner-verified, re-confirmed)'),
  ('63060579-e8f1-49cc-86c9-060e159f7b59', 'M77 Assault Rifle', 15::numeric, 16::numeric, 1.35::numeric, 1.5::numeric, '39e1a7e0cad3be71484997adf0ed3ba1', '2026-08-21T21:52:14.624078+00:00'::timestamptz, 'owner in-game visual verification (Justin), S2 2026-08'),
  ('e7ffa639-5cac-4755-8388-2ecce48268bc', 'Overrun AR', 10::numeric, 10::numeric, 1.25::numeric, 1.4::numeric, 'e5e573f53013c2383f383cba4729ec84', '2026-06-02T15:44:22.346999+00:00'::timestamptz, 'Bungie Update 1.1.0 patch notes'),
  ('ab7bcb09-f448-47c5-9f4f-17721fd1be94', 'V22 Volt Thrower', 15.4::numeric, 14.4::numeric, 1::numeric, 1::numeric, '98a90e14b5d0aca5d06f76b61cb97c04', '2026-09-25T17:49:11.783618+00:00'::timestamptz, 'owner in-game visual verification (Justin), 2026-09-25')
) AS v(id, name, fixed_damage, old_damage, fixed_precision, old_precision, fixed_source_md5, old_updated_at, old_source)
WHERE m.id::text = v.id
  AND m.name = v.name
  AND m.game_slug = 'marathon'
  AND m.damage::numeric = v.fixed_damage
  AND m.precision_multiplier::numeric = v.fixed_precision
  AND md5(m.verified_source) = v.fixed_source_md5
RETURNING m.id, m.name, m.damage, m.precision_multiplier, m.updated_at;
