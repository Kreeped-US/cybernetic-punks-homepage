UPDATE public.meta_tiers AS m
SET note = v.old_note
FROM (VALUES
  ('dd3e1f5c-03bd-4515-8567-896e1afd414b', 'shell', 'Assassin', '496a76d96f83c1c4532fd64b1ac9bad2', 'Stealth kit untouched by 1.1.9.7.'),
  ('6d5f73cb-bbed-435c-a43a-256890e8d9a9', 'shell', 'Destroyer', 'fe8ce933c98fe40f9066d3994ad731ad', 'Squad anchor' || chr(59) || ' no change this patch.'),
  ('20ab4558-8ff9-4ceb-9433-9e2156d50c93', 'shell', 'Recon', '874be36d97811c397317b2a66e503ad9', 'Kit unchanged this patch.'),
  ('824aed37-28b0-4166-a8ff-64a142776873', 'shell', 'Rook', '11ab875a42f8ab499ae2291043cb5771', 'Kit unchanged' || chr(59) || ' placeholder placement.'),
  ('de8beb82-3ba1-4ca3-bb14-0326d803bc5d', 'shell', 'Sentinel', '7126d3946776f0d79c63352f7de835ac', 'Zone-control kit intact' || chr(59) || ' placeholder placement.'),
  ('891e7e0b-32cc-44ab-be62-bd48a162c555', 'shell', 'Thief', 'dcc1241109bd610b34acecc6fbf726cd', 'Loot-first kit suits solo play' || chr(59) || ' unchanged.'),
  ('97b02d81-d8cf-4915-817c-bec8f2d827e6', 'shell', 'Triage', '0f1fb1ca9ef18bf9ff92c0756127d193', 'Reboot+ and Med-Drone loop unaffected.'),
  ('71b4b226-2336-4b25-913d-f64212433336', 'shell', 'Vandal', '210abe8191a61e51a0ef3d2b7fc025d3', 'Reliable all-format shell' || chr(59) || ' unchanged.'),
  ('34c75514-623c-49cf-aa4d-5868fbfa1c77', 'weapon', 'Ares RG', 'db5d274fe712bb8dcc3cf4b41e4ac266', '4-shot mag limits sustain. No change.'),
  ('f30d5ddf-f200-4d21-ac68-97187f03a5b8', 'weapon', 'BR33 Volley Rifle', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'High-RPM precision pick' || chr(59) || ' no change.'),
  ('0a13763f-5472-45b8-9fa0-0b399bc6293f', 'weapon', 'BRRT SMG', 'e270501870117e850d6e6979af0ff324', 'Budget CQB option' || chr(59) || ' no change.'),
  ('c7d3a46d-882b-47ef-a592-522ce6a9e47d', 'weapon', 'Biotoxic Disinjector', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'No change this patch.'),
  ('91ac2397-67b0-41cf-a4f9-6169c71570bf', 'weapon', 'Bully SMG', '914be86c4e0c03a4f4c26b282fdccc35', 'Prior nerfs priced in' || chr(59) || ' no change.'),
  ('f92c4c15-98fd-4b5c-bee8-6ab0f4cfda37', 'weapon', 'CE Tactical Sidearm', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Easier hipfire already priced in.'),
  ('d0a95fb3-80cf-4eb4-8f9d-708516c4746b', 'weapon', 'Conquest LMG', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Infinity Belt sustain intact' || chr(59) || ' no change.'),
  ('9e253820-61fb-4b72-87ba-36e4871e0923', 'weapon', 'Copperhead RF', '4dd2acff34aa97a83978f5501ce0ce95', 'Outclassed by BRRT in CQB' || chr(59) || ' no change.'),
  ('48d289c6-6870-4e9b-8616-42c71ed0eb7b', 'weapon', 'D54 Battle Pistol', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Damage cut priced in' || chr(59) || ' holds.'),
  ('0717af0b-2026-41c4-bf96-8086fac9a74e', 'weapon', 'Demolition HMG', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Slow for current pacing' || chr(59) || ' no change.'),
  ('e7213f2a-eaaf-44c9-a8da-0fcb36685925', 'weapon', 'Hardline PR', '40d09717a145e11ea6ab31e5def98793', 'Reworked toward closer range' || chr(59) || ' no change.'),
  ('454204b2-81b4-432f-bd37-950b0bb69584', 'weapon', 'Impact HAR', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Zero-heat AR backbone' || chr(59) || ' no change.'),
  ('55667faf-ea82-436e-ba96-63162c9849ce', 'weapon', 'KKV-9SD', '96c1b1f3e6965c70a68fb3c2cc4a0a90', 'More forgiving precision TTK priced in.'),
  ('ee8608ec-86f6-46da-a26f-8f3560b4994c', 'weapon', 'Knife', 'dfce83229d257b6b0739af7086691b52', 'Melee floor unchanged.'),
  ('4dada867-1cdf-4eb9-a190-1fed0c88c646', 'weapon', 'Longshot', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Sniper strong on long sightlines' || chr(59) || ' no change.'),
  ('6a667d85-9582-4644-93b1-6fc59934ef32', 'weapon', 'M77 Assault Rifle', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Flex range, low mod floor' || chr(59) || ' no change.'),
  ('fc3b16ba-edd3-40c7-a9ea-96444949b2a4', 'weapon', 'Magnum MC', '5bfe9f07b840e60ac094f2d540c58506', 'Damage cut already priced in.'),
  ('4525a689-6613-41c4-adaf-c706191080e0', 'weapon', 'Misriah 2442', '87f7af8d0278754092aa7d720b5e7a9d', 'Full-Auto Selector effect unchanged.'),
  ('0ece4fd2-c780-4526-a790-276937e738d5', 'weapon', 'Outland', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Slow sniper' || chr(59) || ' no change this patch.'),
  ('d434f528-10cf-4b66-931c-bc5bd5da6be7', 'weapon', 'Overrun AR', '73b349fdb5ac75131ad2b471dfbde4b5', 'High-ROF AR limited by damage' || chr(59) || ' no change.'),
  ('851e5aee-2861-4853-b95f-26ae1ed28aee', 'weapon', 'Repeater HPR', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Rework priced in' || chr(59) || ' no new change.'),
  ('c25aa2ad-e8f1-44a7-937e-a063aa11ba79', 'weapon', 'Retaliator LMG', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Sustained-fight LMG' || chr(59) || ' no change.'),
  ('6a6cb967-b6a9-41d9-90ca-380abb13d980', 'weapon', 'Stryder M1T', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Precision 2-tap potential holds.'),
  ('0d81051f-91de-4439-aa55-4fac31f0356a', 'weapon', 'Twin Tap HBR', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Punchier base burst already priced in.'),
  ('f2c2bbfd-3e02-434d-92b3-3d780d97c0ba', 'weapon', 'V00 Zeus RG', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Single-shot energy railgun' || chr(59) || ' no change.'),
  ('0bb994a1-d722-4c8b-8432-781bfd5ba0d7', 'weapon', 'V11 Punch', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Energy pistol charge timing holds.'),
  ('fed904c6-693e-4687-810e-d568b4c30c22', 'weapon', 'V22 Volt Thrower', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Prior buff priced in' || chr(59) || ' stable.'),
  ('39eacbc9-6be4-40d8-bedc-6b01cf9f4d57', 'weapon', 'V66 Lookout', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Sonar Shot easier trigger priced in.'),
  ('7167eb28-4869-4b54-92ef-2d14f8a53dea', 'weapon', 'V75 Scar', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Trickle charge buff priced in' || chr(59) || ' stable.'),
  ('e642839e-c8e0-4bb3-ae4a-93f286e9c866', 'weapon', 'V85 Circuit Breaker', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Prior ceiling cut holds.'),
  ('00387773-976b-44ac-803c-b749206be9d4', 'weapon', 'V99 Channel Rifle', 'db5d274fe712bb8dcc3cf4b41e4ac266', 'Energy sniper overwatch' || chr(59) || ' no change.'),
  ('77814874-e081-4ca1-b591-2a99d82d3c83', 'weapon', 'WSTR Combat Shotgun', 'b1554cf20ce85462c4acc3e0140a4b86', 'CQB viable' || chr(59) || ' MIPS Slug raises ceiling.')
) AS v(id, type, name, dec3_md5, old_note)
WHERE m.id::text = v.id
  AND m.type = v.type
  AND m.name = v.name
  AND md5(m.note) = v.dec3_md5;
