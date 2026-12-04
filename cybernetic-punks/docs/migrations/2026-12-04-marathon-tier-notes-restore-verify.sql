SELECT t.tgname, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE t.tgrelid = 'public.meta_tiers'::regclass AND NOT t.tgisinternal;

SELECT v.id, v.type, v.name,
  md5(m.note) = v.old_md5 AS note_restored,
  md5(m.note) = v.dec3_md5 AS still_dec3_note,
  m.tier IS NOT DISTINCT FROM v.tier AS tier_unchanged,
  md5((to_jsonb(m) - 'note' - 'updated_at')::text) = v.other_md5 AS other_columns_unchanged,
  m.updated_at,
  count(m.id) OVER () AS rows_found_expect_40,
  count(*) FILTER (WHERE md5(m.note) = v.old_md5) OVER () AS restored_expect_40,
  count(*) FILTER (WHERE md5(m.note) = v.dec3_md5) OVER () AS still_dec3_expect_0,
  count(*) FILTER (WHERE m.id IS NOT NULL AND m.tier IS NOT DISTINCT FROM v.tier) OVER () AS tiers_unchanged_expect_40,
  count(*) FILTER (WHERE md5((to_jsonb(m) - 'note' - 'updated_at')::text) = v.other_md5) OVER () AS other_columns_unchanged_expect_40
FROM (VALUES
  ('dd3e1f5c-03bd-4515-8567-896e1afd414b', 'shell', 'Assassin', 'A', '80c7825c35a011f1212fcf3713539e57', '496a76d96f83c1c4532fd64b1ac9bad2', '70405ef19943cf392d0e5b4a3069aa73'),
  ('6d5f73cb-bbed-435c-a43a-256890e8d9a9', 'shell', 'Destroyer', 'S', 'ace67cb4bf646aa125be54aeb748550b', 'fe8ce933c98fe40f9066d3994ad731ad', '95b343e8b5aa13f8002795bfd01df9be'),
  ('20ab4558-8ff9-4ceb-9433-9e2156d50c93', 'shell', 'Recon', 'A', '7d09689f70a675c77e8b005335539225', '874be36d97811c397317b2a66e503ad9', '25d207f31f38288c0c9ee77616ddd2a4'),
  ('824aed37-28b0-4166-a8ff-64a142776873', 'shell', 'Rook', NULL, 'fe27d74c00a0c20fbea6a42ea6afa8a4', '11ab875a42f8ab499ae2291043cb5771', '3c1de2e61aab1787aaa5923fd4ec4ef4'),
  ('de8beb82-3ba1-4ca3-bb14-0326d803bc5d', 'shell', 'Sentinel', NULL, '3cb9a704248fe93a69680d98a453f309', '7126d3946776f0d79c63352f7de835ac', '749bbd15c200a94577c719a843eceaf5'),
  ('891e7e0b-32cc-44ab-be62-bd48a162c555', 'shell', 'Thief', 'S', 'dcae756e5da2bc1ce40fcf3b916c96d4', 'dcc1241109bd610b34acecc6fbf726cd', 'dbddc6210d959bc2687316a4eb7bfa7a'),
  ('97b02d81-d8cf-4915-817c-bec8f2d827e6', 'shell', 'Triage', 'S', '2fbedae6d42d0f2f049a906d78a232f3', '0f1fb1ca9ef18bf9ff92c0756127d193', 'a4e5832abe8935842f9554e05ffbad35'),
  ('71b4b226-2336-4b25-913d-f64212433336', 'shell', 'Vandal', 'A', 'b43861ea52916a90140ce644640a5281', '210abe8191a61e51a0ef3d2b7fc025d3', 'a2f63fc4b83e644eab3396d4a719bcff'),
  ('34c75514-623c-49cf-aa4d-5868fbfa1c77', 'weapon', 'Ares RG', 'C', '5a276a2efbd2223e7988175e0f6f039f', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'e69d1adb99bf789c4aaa1a6fed09fc9c'),
  ('f30d5ddf-f200-4d21-ac68-97187f03a5b8', 'weapon', 'BR33 Volley Rifle', 'S', '7f373b9701e1803ebf8aad397ee49f4c', 'db5d274fe712bb8dcc3cf4b41e4ac266', '6c3ce2c5cb42c9641d9c3f6816f23381'),
  ('0a13763f-5472-45b8-9fa0-0b399bc6293f', 'weapon', 'BRRT SMG', 'A', '01882722df028d11271d2736880cdf59', 'e270501870117e850d6e6979af0ff324', '7ec217a2fc8ff542cf878b959c730c15'),
  ('c7d3a46d-882b-47ef-a592-522ce6a9e47d', 'weapon', 'Biotoxic Disinjector', 'C', '3ce3365cf5dc9de4564a430640c0611b', 'db5d274fe712bb8dcc3cf4b41e4ac266', '1aa47cc15007337bb1aa0c277158d7e5'),
  ('91ac2397-67b0-41cf-a4f9-6169c71570bf', 'weapon', 'Bully SMG', 'A', 'ad9e53ae1cf199ec4aa6ff177eb61f33', '914be86c4e0c03a4f4c26b282fdccc35', '922b68387d761a67e301c8e85a1540b6'),
  ('f92c4c15-98fd-4b5c-bee8-6ab0f4cfda37', 'weapon', 'CE Tactical Sidearm', 'B', 'ad5ae94d3cf64ab0f1a5122d1ee54a7e', 'db5d274fe712bb8dcc3cf4b41e4ac266', '194a0a7226eb75948f0acae5cec85036'),
  ('d0a95fb3-80cf-4eb4-8f9d-708516c4746b', 'weapon', 'Conquest LMG', 'C', '9bb702e75ce216dd588da6f1092c41ba', 'db5d274fe712bb8dcc3cf4b41e4ac266', '4e47e2695d6e973e705064cb85bb879e'),
  ('9e253820-61fb-4b72-87ba-36e4871e0923', 'weapon', 'Copperhead RF', 'C', '6c0e9785edc819a9c2fbe72e4be1f3d8', '4dd2acff34aa97a83978f5501ce0ce95', '53cef823b5ef97e00bc52f4e972cfaa8'),
  ('48d289c6-6870-4e9b-8616-42c71ed0eb7b', 'weapon', 'D54 Battle Pistol', 'S', 'bc43d10f776953e9c2d2dabc0d5ad316', 'db5d274fe712bb8dcc3cf4b41e4ac266', '5616486270b59789f12a5b5a975e26ad'),
  ('0717af0b-2026-41c4-bf96-8086fac9a74e', 'weapon', 'Demolition HMG', 'B', '0ef371f7dd7fbce4aad0516f38e8ffb6', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'cdde6f0ab1bce0aa9e3c5aed83139dcb'),
  ('e7213f2a-eaaf-44c9-a8da-0fcb36685925', 'weapon', 'Hardline PR', 'C', '6ef8d0a374cea5903e138d9365c11677', '40d09717a145e11ea6ab31e5def98793', '5409dbc0f00061ee2426d927f1dcc6a3'),
  ('454204b2-81b4-432f-bd37-950b0bb69584', 'weapon', 'Impact HAR', 'C', 'e6b6e205dbbbf513760fd760b9977a59', 'db5d274fe712bb8dcc3cf4b41e4ac266', '95244d945eed42841bca1904bee3db30'),
  ('55667faf-ea82-436e-ba96-63162c9849ce', 'weapon', 'KKV-9SD', 'C', 'b148465fcb035bee0336f44e53849e85', '96c1b1f3e6965c70a68fb3c2cc4a0a90', '5386cfedaf6751991f5208c5dd86679f'),
  ('ee8608ec-86f6-46da-a26f-8f3560b4994c', 'weapon', 'Knife', 'B', '12be1e6f454dbcc1ee3489f86ee4a8a5', 'dfce83229d257b6b0739af7086691b52', 'faf22de967f3e27c7175f96a3aa001bb'),
  ('4dada867-1cdf-4eb9-a190-1fed0c88c646', 'weapon', 'Longshot', 'S', '58a6f06e5f7e9ba67ea96904a5ebce1f', 'db5d274fe712bb8dcc3cf4b41e4ac266', '911e00c71d45e5dab929a88b81f1963c'),
  ('6a667d85-9582-4644-93b1-6fc59934ef32', 'weapon', 'M77 Assault Rifle', 'B', '4d05e0757c2da56216ad5d78b2f6ea5f', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'ea82b802e5482bbb75f0801cfcb47a0a'),
  ('fc3b16ba-edd3-40c7-a9ea-96444949b2a4', 'weapon', 'Magnum MC', 'B', '5f02e4cea47d72a58b90b4980e449749', '5bfe9f07b840e60ac094f2d540c58506', '14a8cc21d665d5d0f8422ac6a11a05ee'),
  ('4525a689-6613-41c4-adaf-c706191080e0', 'weapon', 'Misriah 2442', 'A', 'eea48b7cde38fbccf2f09fbb61049ec5', '87f7af8d0278754092aa7d720b5e7a9d', '38225f9ff215a56af9f3b90c2f126bf8'),
  ('0ece4fd2-c780-4526-a790-276937e738d5', 'weapon', 'Outland', 'C', 'b41dad184dbb101c47b8726dbb968f5d', 'db5d274fe712bb8dcc3cf4b41e4ac266', '8aeac7aedaccb1fd2f0c43f32273c798'),
  ('d434f528-10cf-4b66-931c-bc5bd5da6be7', 'weapon', 'Overrun AR', 'C', '7280282c5a88497b4b599c73310cb7c5', '73b349fdb5ac75131ad2b471dfbde4b5', 'a03c1df9820c65ae178608a7489cebf6'),
  ('851e5aee-2861-4853-b95f-26ae1ed28aee', 'weapon', 'Repeater HPR', 'B', '829efd797f48d79c135426cd7c4b3008', 'db5d274fe712bb8dcc3cf4b41e4ac266', '5007f2ea1a6490bb868f8889a87c159e'),
  ('c25aa2ad-e8f1-44a7-937e-a063aa11ba79', 'weapon', 'Retaliator LMG', 'C', '06c451d99c61994dbc612751afab4d32', 'db5d274fe712bb8dcc3cf4b41e4ac266', '3db32882803dbefb5283025cbf89a29d'),
  ('6a6cb967-b6a9-41d9-90ca-380abb13d980', 'weapon', 'Stryder M1T', 'A', '8c96d342501646992074ec3e74e5fc45', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'cdd086f9124e219be97e231a422ac8ed'),
  ('0d81051f-91de-4439-aa55-4fac31f0356a', 'weapon', 'Twin Tap HBR', 'A', 'fdd5ecefba3f0fe3d102ca83be329b56', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'b9f7e010717d291c26e2e6570b7bd632'),
  ('f2c2bbfd-3e02-434d-92b3-3d780d97c0ba', 'weapon', 'V00 Zeus RG', 'B', '95e221b07cc76a80ae012c68cb59cd4e', 'db5d274fe712bb8dcc3cf4b41e4ac266', '35c84c055f8abfdb677ed822614b50c6'),
  ('0bb994a1-d722-4c8b-8432-781bfd5ba0d7', 'weapon', 'V11 Punch', 'B', '27f1014c1d623cda792539d5c56423fb', 'db5d274fe712bb8dcc3cf4b41e4ac266', '2597c492f8eed2d9deb21946626f20f0'),
  ('fed904c6-693e-4687-810e-d568b4c30c22', 'weapon', 'V22 Volt Thrower', 'B', '42c73af7061b5f1b9e58ab9fef0f0bfd', 'db5d274fe712bb8dcc3cf4b41e4ac266', '2bff7083feb76cc667e9d6f6f3acc30c'),
  ('39eacbc9-6be4-40d8-bedc-6b01cf9f4d57', 'weapon', 'V66 Lookout', 'A', '8dd6f8c881477deb4c93dda95c0ad7f8', 'db5d274fe712bb8dcc3cf4b41e4ac266', '011f081ffdfb92e1dc1cc1c98f76a74d'),
  ('7167eb28-4869-4b54-92ef-2d14f8a53dea', 'weapon', 'V75 Scar', 'B', 'd6e1d1fc6f06a803e00f1e68d8159b2f', 'db5d274fe712bb8dcc3cf4b41e4ac266', '09c7ef5bee354ddaa4ac850ca4542702'),
  ('e642839e-c8e0-4bb3-ae4a-93f286e9c866', 'weapon', 'V85 Circuit Breaker', 'B', '303673d54c84022fa27d34b2a99fbb55', 'db5d274fe712bb8dcc3cf4b41e4ac266', '186694aec8bb6166bda44106c955e152'),
  ('00387773-976b-44ac-803c-b749206be9d4', 'weapon', 'V99 Channel Rifle', 'B', '06da232653fbdec56ce0219638aa0587', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'b0598f0d69a827010b1c50c39aacd382'),
  ('77814874-e081-4ca1-b591-2a99d82d3c83', 'weapon', 'WSTR Combat Shotgun', 'A', 'ed4dd6b8c84d2102f08d3edbf7daa902', 'b1554cf20ce85462c4acc3e0140a4b86', '336a2b684ecbcb4f0b6a86d2144e62f4')
) AS v(id, type, name, tier, old_md5, dec3_md5, other_md5)
LEFT JOIN public.meta_tiers m ON m.id::text = v.id AND m.type = v.type AND m.name = v.name
ORDER BY v.type, v.name;

SELECT count(*) AS meta_tiers_rows_expect_40 FROM public.meta_tiers;

SELECT count(*) AS snapshot_rows_expect_1203, max(captured_at) AS newest_snapshot FROM public.meta_tier_snapshots;
