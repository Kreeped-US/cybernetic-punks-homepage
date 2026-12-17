UPDATE public.meta_tiers AS m
SET note = v.new_note
FROM (VALUES
  ('dd3e1f5c-03bd-4515-8567-896e1afd414b', 'Assassin', 'shell', '490e82c14d0e97cb5d5fa205ab28c984', 'No kit change in 1.3.0.1.'),
  ('6d5f73cb-bbed-435c-a43a-256890e8d9a9', 'Destroyer', 'shell', '68fb81830b2d1b6749c20a8ae02683cf', 'No kit change' || chr(59) || ' Bully SMG builds still discussed.'),
  ('20ab4558-8ff9-4ceb-9433-9e2156d50c93', 'Recon', 'shell', '57a683e008dda738fa9d057e1fe088a2', 'No kit change in 1.3.0.1.'),
  ('824aed37-28b0-4166-a8ff-64a142776873', 'Rook', 'shell', '40055ccad6620260a20dce88b00afd46', 'No change' || chr(59) || ' Play Nice challenge now needs 3 exfils.'),
  ('de8beb82-3ba1-4ca3-bb14-0326d803bc5d', 'Sentinel', 'shell', '87bac10a591b25b1f601c6ad81bc8c4d', 'No kit change in 1.3.0.1.'),
  ('891e7e0b-32cc-44ab-be62-bd48a162c555', 'Thief', 'shell', '53422aa2c21838c4444ed58526a43ef1', 'No kit change in 1.3.0.1.'),
  ('97b02d81-d8cf-4915-817c-bec8f2d827e6', 'Triage', 'shell', '8e48596e28df3b6a9880a23c719d739d', 'No kit change' || chr(59) || ' squad value holds.'),
  ('71b4b226-2336-4b25-913d-f64212433336', 'Vandal', 'shell', '333f66a6a2e48619c628c46e065d6b97', 'No kit change in 1.3.0.1.'),
  ('0a13763f-5472-45b8-9fa0-0b399bc6293f', 'BRRT SMG', 'weapon', 'f9a04c933cdc9b2e3b0469fe7dd1b526', 'No change this patch.'),
  ('c7d3a46d-882b-47ef-a592-522ce6a9e47d', 'Biotoxic Disinjector', 'weapon', '6b3323dee8119dbf94f6b9abd973371f', 'No change this patch.'),
  ('91ac2397-67b0-41cf-a4f9-6169c71570bf', 'Bully SMG', 'weapon', 'e6d21f5eae1f57bb6389d283fe24050b', 'No change' || chr(59) || ' creator Expedition builds feature it.'),
  ('f92c4c15-98fd-4b5c-bee8-6ab0f4cfda37', 'CE Tactical Sidearm', 'weapon', 'eed6ca1ac7ad323c0cb264f9ad1a805e', 'No change this patch.'),
  ('d0a95fb3-80cf-4eb4-8f9d-708516c4746b', 'Conquest LMG', 'weapon', '00c18449ce01ef4edc0557eee99e9832', 'No change this patch.'),
  ('9e253820-61fb-4b72-87ba-36e4871e0923', 'Copperhead RF', 'weapon', '87325fb3f57e0348cbf28bff8aa0ecc1', 'No change this patch.'),
  ('0717af0b-2026-41c4-bf96-8086fac9a74e', 'Demolition HMG', 'weapon', '9b51969cc059786a07b5502f65f3b52e', 'No change this patch.'),
  ('e7213f2a-eaaf-44c9-a8da-0fcb36685925', 'Hardline PR', 'weapon', '008cd2a51a48a456ee72d9cabb6b537b', 'No change this patch.'),
  ('454204b2-81b4-432f-bd37-950b0bb69584', 'Impact HAR', 'weapon', '8b476298e6f29a2ebaea91cc68e91c09', 'No change this patch.'),
  ('55667faf-ea82-436e-ba96-63162c9849ce', 'KKV-9SD', 'weapon', '023a4c54ac65a955048634efe85323f7', 'Optic zoom no longer inflates Range' || chr(59) || ' tier held.'),
  ('6a667d85-9582-4644-93b1-6fc59934ef32', 'M77 Assault Rifle', 'weapon', 'a9fb86e96564532e95964dee2beb2d60', 'Optic zoom no longer inflates Range' || chr(59) || ' tier held.'),
  ('fc3b16ba-edd3-40c7-a9ea-96444949b2a4', 'Magnum MC', 'weapon', 'c7732451590fbfc6775b61c5b6faf625', 'Optic zoom no longer inflates Range' || chr(59) || ' tier held.'),
  ('4525a689-6613-41c4-adaf-c706191080e0', 'Misriah 2442', 'weapon', 'ec39d020019fa5a985f382a6b12f2f8d', 'No change this patch.'),
  ('d434f528-10cf-4b66-931c-bc5bd5da6be7', 'Overrun AR', 'weapon', 'a64d798b4504835c58c5b603be59ecd8', 'No change this patch.'),
  ('6a6cb967-b6a9-41d9-90ca-380abb13d980', 'Stryder M1T', 'weapon', '95888fc8f7afdd1b23846830e25a6cc2', 'No change this patch.'),
  ('0bb994a1-d722-4c8b-8432-781bfd5ba0d7', 'V11 Punch', 'weapon', '5d04606b886f44dd8681630db3ec3146', 'No change this patch.'),
  ('fed904c6-693e-4687-810e-d568b4c30c22', 'V22 Volt Thrower', 'weapon', 'e293177d912a4bc332867090a136f5cf', 'No change this patch.'),
  ('39eacbc9-6be4-40d8-bedc-6b01cf9f4d57', 'V66 Lookout', 'weapon', '37ad29f67580a702d8db9a8a15908d48', 'No change this patch.'),
  ('7167eb28-4869-4b54-92ef-2d14f8a53dea', 'V75 Scar', 'weapon', '37ad29f67580a702d8db9a8a15908d48', 'No change this patch.'),
  ('e642839e-c8e0-4bb3-ae4a-93f286e9c866', 'V85 Circuit Breaker', 'weapon', 'f325fc1fab0afcee29302f411580c285', 'No change this patch.'),
  ('77814874-e081-4ca1-b591-2a99d82d3c83', 'WSTR Combat Shotgun', 'weapon', '9edeb1b0c0253d23df4a0a03cf65de9b', 'No change this patch.')
) AS v (id, name, type, old_md5, new_note)
WHERE m.id::text = v.id
  AND m.name = v.name
  AND m.type = v.type
  AND m.game_slug = 'marathon'
  AND md5(m.note) = v.old_md5
  AND m.note IS DISTINCT FROM v.new_note
RETURNING m.name, m.tier, m.trend, m.note, m.updated_at;
