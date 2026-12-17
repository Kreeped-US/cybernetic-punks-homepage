UPDATE public.meta_tiers AS m
SET note = v.new_note
FROM (VALUES
  ('dd3e1f5c-03bd-4515-8567-896e1afd414b', 'Assassin', 'shell', 'ecd76045e740902d71931ae5a2fc69e4', 'Smoke VFX updated to increase visibility for enemies inside it.'),
  ('6d5f73cb-bbed-435c-a43a-256890e8d9a9', 'Destroyer', 'shell', '8e7d01462c83957af01cfd8284037863', 'Tac Sprint heat cost 30 to 40 per second and slide cost 75 to 100' || chr(59) || ' Riot Barricade converts 33% of enemy Runner damage to energy, up from 25%.'),
  ('20ab4558-8ff9-4ceb-9433-9e2156d50c93', 'Recon', 'shell', 'ecd76045e740902d71931ae5a2fc69e4', 'Tracker Drone follows paths and jumps' || chr(59) || ' core buffs.'),
  ('824aed37-28b0-4166-a8ff-64a142776873', 'Rook', 'shell', '8c82a2f4c876a6d8b91d9ee02c9490ed', 'Safe-pocket inventory' || chr(59) || ' no backpacks.'),
  ('de8beb82-3ba1-4ca3-bb14-0326d803bc5d', 'Sentinel', 'shell', 'ecd76045e740902d71931ae5a2fc69e4', 'Prey Tracker, Snare Mine, Castle Doctrine, Defender buffed.'),
  ('891e7e0b-32cc-44ab-be62-bd48a162c555', 'Thief', 'shell', 'ecd76045e740902d71931ae5a2fc69e4', 'X-Ray Visor costs less while locked onto a Hacked target, and Hack hold duration is 20% shorter.'),
  ('97b02d81-d8cf-4915-817c-bec8f2d827e6', 'Triage', 'shell', '25838a5a5497471ff18e0d34170986c0', 'Reboot+ AOE revive makes it more reliable.'),
  ('71b4b226-2336-4b25-913d-f64212433336', 'Vandal', 'shell', 'ecd76045e740902d71931ae5a2fc69e4', 'Bungie 1.3.0 notes list a buffed Low Profile core and updated Amplify visuals. Runner-wide heat changes apply to every shell.'),
  ('0a13763f-5472-45b8-9fa0-0b399bc6293f', 'BRRT SMG', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'TTK 0.96s to 1.04s' || chr(59) || ' crit multiplier cut.'),
  ('c7d3a46d-882b-47ef-a592-522ce6a9e47d', 'Biotoxic Disinjector', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Beam tick 16 to 12' || chr(59) || ' TTK 0.77s to 1.0s.'),
  ('91ac2397-67b0-41cf-a4f9-6169c71570bf', 'Bully SMG', 'weapon', '89328e0b70d83a752bbf1c791d7d49e4', 'TTK 0.89s to 1.0s' || chr(59) || ' body-shot TTK 1.56s.'),
  ('f92c4c15-98fd-4b5c-bee8-6ab0f4cfda37', 'CE Tactical Sidearm', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Movement accuracy penalties cut by 50%' || chr(59) || ' crit multiplier 1.8x to 1.9x' || chr(59) || ' Ghost Muzzle buffed.'),
  ('d0a95fb3-80cf-4eb4-8f9d-708516c4746b', 'Conquest LMG', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Damage 16 to 14' || chr(59) || ' slower, already low.'),
  ('9e253820-61fb-4b72-87ba-36e4871e0923', 'Copperhead RF', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Damage 12 to 13, crit multiplier 1.4x to 1.25x' || chr(59) || ' optimal TTK 0.92s to 1.0s' || chr(59) || ' Triple Barrel refunds 3 rounds on 3 precision hits.'),
  ('0717af0b-2026-41c4-bf96-8086fac9a74e', 'Demolition HMG', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Bungie 1.3.0 notes list damage 30.5 to 27 and optimal TTK 1.07s to 1.33s. Our weapon page now lists 27 damage and the 1.45x crit multiplier (1.5x before), Bungie' || chr(39) || 's figures from the 1.3.0 notes.'),
  ('e7213f2a-eaaf-44c9-a8da-0fcb36685925', 'Hardline PR', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Aim assist up, error cones tighter' || chr(59) || ' crit multiplier 1.6x to 1.3x (our table still shows 1.6x)' || chr(59) || ' optimal TTK 1.09s to 1.3s.'),
  ('454204b2-81b4-432f-bd37-950b0bb69584', 'Impact HAR', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Crit 1.6x to 1.4x' || chr(59) || ' TTK 0.9s to 1.09s.'),
  ('55667faf-ea82-436e-ba96-63162c9849ce', 'KKV-9SD', 'weapon', '8ff3fab54b57afef387a256212c043b0', 'Bungie 1.3.0 notes list damage 10.5 to 9 and optimal TTK 0.85s to 1.0s. Our table already showed 9.'),
  ('6a667d85-9582-4644-93b1-6fc59934ef32', 'M77 Assault Rifle', 'weapon', '8ff3fab54b57afef387a256212c043b0', 'Damage 16 to 15' || chr(59) || ' TTK 1.07s to 1.2s.'),
  ('fc3b16ba-edd3-40c7-a9ea-96444949b2a4', 'Magnum MC', 'weapon', '8ff3fab54b57afef387a256212c043b0', 'Bungie 1.3.0 notes list fire rate 140 to 110, damage 39 to 43, longer falloff, and optimal TTK 0.87s to 1.07s. It kills slower. Our weapon page now lists 43 damage and 110 RPM, Bungie' || chr(39) || 's figures from the 1.3.0 notes.'),
  ('4525a689-6613-41c4-adaf-c706191080e0', 'Misriah 2442', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', '+75% PvE damage' || chr(59) || ' PvP unchanged.'),
  ('d434f528-10cf-4b66-931c-bc5bd5da6be7', 'Overrun AR', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Bungie 1.3.0 notes list damage 10.5 to 12, the same optimal TTK, a 28-round magazine (from 25), and a buffed Adaptive Mag. Our table still shows damage 10 and a 20-round magazine.'),
  ('6a6cb967-b6a9-41d9-90ca-380abb13d980', 'Stryder M1T', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Bungie 1.3.0 notes list crit 1.5x to 1.6x, damage 31 to 32, optimal TTK 1.2s to 0.9s, and a kill in four crits. Our weapon page now lists 32 damage and the 1.6x crit multiplier, Bungie' || chr(39) || 's figures from the 1.3.0 notes.'),
  ('0bb994a1-d722-4c8b-8432-781bfd5ba0d7', 'V11 Punch', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Charge time cut by about 20%' || chr(59) || ' charged accuracy up.'),
  ('fed904c6-693e-4687-810e-d568b4c30c22', 'V22 Volt Thrower', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Bungie 1.3.0 notes list damage 14.4 to 15.4, optimal TTK 1.33s, tracking 111 to 100, projectile speed 80 to 78 m/s, and falloff end fixed at 47 m (was 35 to 55 m by Range stat).'),
  ('39eacbc9-6be4-40d8-bedc-6b01cf9f4d57', 'V66 Lookout', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Empty-reload timing fix only.'),
  ('7167eb28-4869-4b54-92ef-2d14f8a53dea', 'V75 Scar', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Empty-reload timing fix only.'),
  ('e642839e-c8e0-4bb3-ae4a-93f286e9c866', 'V85 Circuit Breaker', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Must reach first charge level before firing.'),
  ('77814874-e081-4ca1-b591-2a99d82d3c83', 'WSTR Combat Shotgun', 'weapon', '3ce3365cf5dc9de4564a430640c0611b', 'Bungie 1.3.0 notes list +25% damage against PvE enemies in Expedition and Extraction, and base damage 100 to 110. Our table stores per-pellet damage.')
) AS v (id, name, type, old_md5, new_note)
WHERE m.id::text = v.id
  AND m.name = v.name
  AND m.type = v.type
  AND m.game_slug = 'marathon'
  AND md5(m.note) = v.old_md5
  AND m.note IS DISTINCT FROM v.new_note
RETURNING m.name, m.tier, m.trend, m.note, m.updated_at;
