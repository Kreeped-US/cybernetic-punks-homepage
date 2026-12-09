SELECT t.tgname, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE t.tgrelid = 'public.weapon_stats'::regclass AND NOT t.tgisinternal;

SELECT v.id, v.name,
  m.damage, m.precision_multiplier,
  m.damage::numeric = v.new_damage AND m.precision_multiplier::numeric = v.new_precision AS values_new,
  m.damage::numeric = v.old_damage AND m.precision_multiplier::numeric = v.old_precision AND md5(m.verified_source) = v.old_source_md5 AS still_old,
  md5(m.verified_source) = v.new_source_md5 AS source_new,
  md5((to_jsonb(m) - 'damage' - 'precision_multiplier' - 'verified_source' - 'updated_at')::text) = v.other_md5 AS other_columns_unchanged,
  m.updated_at > v.old_updated_at AS updated_at_moved,
  m.updated_at,
  count(m.id) OVER () AS rows_found_expect_11,
  count(*) FILTER (WHERE m.damage::numeric = v.new_damage AND m.precision_multiplier::numeric = v.new_precision AND md5(m.verified_source) = v.new_source_md5) OVER () AS fixed_expect_11,
  count(*) FILTER (WHERE md5((to_jsonb(m) - 'damage' - 'precision_multiplier' - 'verified_source' - 'updated_at')::text) = v.other_md5) OVER () AS other_columns_unchanged_expect_11
FROM (VALUES
  ('141c9dd7-7803-48cb-b36f-f3fd9ebe7a44', 'Biotoxic Disinjector', 16::numeric, 12::numeric, 1.35::numeric, 1.35::numeric, '82032206a93e31f8be26448359c95516', '248587664cc5968344553dbc6eae39a1', '7a0ab838a43147706f5a62d09d306216', '2026-10-06T20:50:22.304568+00:00'::timestamptz),
  ('f0a1e496-b39b-4f24-8fc5-30bd5b39a463', 'BRRT SMG', 11::numeric, 11.5::numeric, 1.4::numeric, 1.3::numeric, '20864aa0544e1860c133e23eca5510ad', 'ee9237118ed6be993ae75defc3b9c1d0', '31c9e68c2b898fef91aad2671640ac8d', '2026-06-02T15:27:06.931226+00:00'::timestamptz),
  ('a5a5738f-b72f-42bc-bac2-5a5c9ed986f9', 'Bully SMG', 15::numeric, 13.5::numeric, 1.5::numeric, 1.6::numeric, '68dbe8fb16d8db5e1a7fc519aa1d57a5', '06508c564037bffa80019494bb8fb3ee', '1a30730850cb53c86d5d99b7ffdb3972', '2026-08-21T21:52:14.624078+00:00'::timestamptz),
  ('1b54dffe-cbb0-42c9-a8fa-26d01070d2d0', 'CE Tactical Sidearm', 20::numeric, 21::numeric, 1.8::numeric, 1.9::numeric, '20864aa0544e1860c133e23eca5510ad', '1e240f3522f4415773ce4968a453fe0e', '632a7ea253641870cd523d7472a56bef', '2026-06-02T15:23:55.864094+00:00'::timestamptz),
  ('cf8dbb08-ec34-4d67-9011-e62ba1616c98', 'Conquest LMG', 16::numeric, 14::numeric, 1.4::numeric, 1.4::numeric, '68dbe8fb16d8db5e1a7fc519aa1d57a5', '68360c49b31cff637c80a5fb0017ad0a', '1aff6b16c254bb49e71a6c868eb17dc9', '2026-08-21T21:52:14.624078+00:00'::timestamptz),
  ('97386b2c-24d5-4ff4-97bd-594d5ec514be', 'Copperhead RF', 12::numeric, 13::numeric, 1.4::numeric, 1.25::numeric, '20864aa0544e1860c133e23eca5510ad', '900d1ce430145d740bfb1983909463ef', '156890fced8fa05edd7ab4627f13cab9', '2026-06-02T15:26:51.286714+00:00'::timestamptz),
  ('65aea19a-75ae-4087-b218-c5a2b3db2599', 'Demolition HMG', 31::numeric, 31::numeric, 1.5::numeric, 1.45::numeric, '68dbe8fb16d8db5e1a7fc519aa1d57a5', '57e40df59c8ea6ab4e1a7f5c396e802d', '4969e9f1f6df4bd5e098a18b6e6c20c9', '2026-08-21T21:52:14.624078+00:00'::timestamptz),
  ('261db850-8346-4651-ab3b-1c198355b3dc', 'Impact HAR', 24::numeric, 24::numeric, 1.6::numeric, 1.4::numeric, '3298d59a01aebf9b1746897bd92dad66', '0bc510e23af0f17824fc9739a10e72fe', '3d271b579c30507da1127cf66b855b5e', '2026-08-03T22:46:09.796004+00:00'::timestamptz),
  ('63060579-e8f1-49cc-86c9-060e159f7b59', 'M77 Assault Rifle', 16::numeric, 15::numeric, 1.5::numeric, 1.35::numeric, '68dbe8fb16d8db5e1a7fc519aa1d57a5', '39e1a7e0cad3be71484997adf0ed3ba1', 'febde0c80ab5a28fc07da700980d136a', '2026-08-21T21:52:14.624078+00:00'::timestamptz),
  ('e7ffa639-5cac-4755-8388-2ecce48268bc', 'Overrun AR', 10::numeric, 10::numeric, 1.4::numeric, 1.25::numeric, '20864aa0544e1860c133e23eca5510ad', 'e5e573f53013c2383f383cba4729ec84', 'd9a16beb43213e1a807f46ede79687d8', '2026-06-02T15:44:22.346999+00:00'::timestamptz),
  ('ab7bcb09-f448-47c5-9f4f-17721fd1be94', 'V22 Volt Thrower', 14.4::numeric, 15.4::numeric, 1::numeric, 1::numeric, '8ee8322b84cd134090d639c4723aca27', '98a90e14b5d0aca5d06f76b61cb97c04', '87d5181bf183bf0ce88fdc4f7730a014', '2026-09-25T17:49:11.783618+00:00'::timestamptz)
) AS v(id, name, old_damage, new_damage, old_precision, new_precision, old_source_md5, new_source_md5, other_md5, old_updated_at)
LEFT JOIN public.weapon_stats m ON m.id::text = v.id AND m.name = v.name AND m.game_slug = 'marathon'
ORDER BY v.name;

SELECT count(*) AS marathon_weapon_rows_expect_32,
  max(updated_at) AS newest_updated_at
FROM public.weapon_stats
WHERE game_slug = 'marathon';
