INSERT INTO feed_items (game_slug, editor, headline, body, source, source_url, slug, tags,
  is_published, noindex, gate_status, rejected, directive_type, creator_info, reaction_counts,
  provenance_tier, operator_approved_at)
SELECT
  'marathon',
  'NEXUS',
  'Marathon Symbiosis, December 8: What the Developer Has Said So Far',
  'Marathon Symbiosis launches on December 8 at 10AM PT, according to the developer. This page collects what the developer has said in its post "Future of Marathon, Part 2" and the Dev Insights Part 2 video. Everything below is reported as the developer stated it. Our summary is based on a copy of the developer text, and we have not tested any of it in game. The text gives no damage, duration or reward numbers.' || chr(10) || chr(10) ||
  '**Expedition and the Run Series**' || chr(10) || chr(10) ||
  'The developer describes Expedition as a true PvE mode. After a successful exfil, a player can cash out the rewards of the Run Series or continue for a tougher challenge and a chance at a better payout. The developer says the credit value of the gear in your loadout and backpack feeds a Run Score, and the Run Score decides the reward package. Gear is not converted to credits or XP item by item. The reward package can include Faction XP, Cradle Progress, Gear, Boosters and Schemas.' || chr(10) || chr(10) ||
  'The developer says the world grows more powerful as a Run Series continues, and that calling down a supply drop now brings waves of enemies. The hardest objectives come at the end of a Run Series in a Challenge Run, which the developer says was previously called a Critical Incident. The text also says familiar places such as Pinwheel and Upper Complex become more dangerous, and mentions the lair of the Tick Queen without detail.' || chr(10) || chr(10) ||
  '**Perimeter, LIMBO and Beginner Difficulty**' || chr(10) || chr(10) ||
  'The developer says fungal growth is spreading across Perimeter, with two new points of interest reached through spots players already know, and a new weather effect called Sporefall. The new areas are not named in the text we have, so we do not name them.' || chr(10) || chr(10) ||
  'LIMBO is described as a social space with a firing range, an armory, attachments, almost all mods and consumables to test, and a Dueling Pit where a knockout returns you to a spectating area with your gear intact.' || chr(10) || chr(10) ||
  'For new players, the developer describes a redesigned first-run experience with Crew objectives, plus a temporary Beginner difficulty for Expedition on Perimeter and Night Marsh. Beginner difficulty is available before Runner Level 12 and is removed after that point. The developer says more onboarding upgrades are planned for March.' || chr(10) || chr(10) ||
  '**Bishop and New Gear**' || chr(10) || chr(10) ||
  'The developer describes Bishop as the black-market upgrade to the Rook Runner Shell. Its prime ability is the Zenith Blade, which can be a quick swing or a held attack for a heavier hit. The text also names a melee blade with an extra lunge, a super jump, and a throwing knife that hacks enemies on hit. No numbers are given.' || chr(10) || chr(10) ||
  'New gear named by the developer: the Maverick hand cannon, with a prestige mod mentioned. The Throwing Knife, which rewards a clean headshot and can be picked up again after a miss. The Hack Grenade, which scrambles the vision of enemy Runners and disrupts the ability of the UESC to find new targets over a wide area. The V17 Flamethrower, which sets the ground alight and is described as effective against armored ticks.' || chr(10) || chr(10) ||
  '**Flash Boosts and Loadouts**' || chr(10) || chr(10) ||
  'Flash Boosts are Expedition only. Each chest offers a pick of one of three, and stacking boosts raises their rarity up to purple. The developer gives example build names: Light-Arms Recovery, Shrapnel Rounds and Reconstructive Rounds for ammo-heavy play, and Absolute Zero, Caustic Payload, Countermeasure and Mech-Breaker for status effects. Each Runner Shell also has two Contraband Flash Boosts that only that Shell can use. We repeat the names only. The text gives short effect descriptions and no values.' || chr(10) || chr(10) ||
  'Each faction has an upgradable loadout for Expedition and Extraction. Loadout Upgrades raise the gear floor. Loadout Overrides give short-term gains, such as raising Shield Implants or Backpacks one rarity tier or replacing a weapon with a Purple or Gold Unique, and can be bought in Faction Upgrades or earned from Run Series. Cradle upgrades still apply.' || chr(10) || chr(10) ||
  '**Deathmatch Beta**' || chr(10) || chr(10) ||
  'The developer describes Deathmatch Beta as a PvP mode with no PvE threats. Teams of 3 play to 25 points. A Runner must be fully killed to score, so reviving a downed teammate stops the other team from scoring. Players choose from a selection of kits, and respawns are currently set to 5 seconds. The developer calls it a beta and says player feedback will shape future upgrades.' || chr(10) || chr(10) ||
  '**Open Play Week and Crew Up**' || chr(10) || chr(10) ||
  'These dates come from the earlier developer announcement and are not restated in Part 2. Open Play Week runs from December 8 to December 15, and progression is kept if you buy the game afterward. The Crew Up event runs from December 8 at 12PM PT to December 22 at 10AM PT, and a Marathon license is needed after December 15.' || chr(10) || chr(10) ||
  '**What We Do Not Know Yet**' || chr(10) || chr(10) ||
  'The text we have does not give damage, cooldowns, durations, drop rates, the Run Score formula, reward amounts, the full Bishop kit, Tick Queen stats, Deathmatch maps or kit contents, or matchmaking rules. Names and details may change at launch. We will add a dated Update paragraph here once patch notes are out and we have checked the details in game.' || chr(10) || chr(10) ||
  'OUR READ: The cash-out-or-continue choice and the Run Score are the parts most likely to change how players plan builds, but we cannot weigh them until the numbers are published. We will not guess at them.' || chr(10) || chr(10) ||
  'Sources: Marathon developer post "Future of Marathon, Part 2", as shared on the official Marathon X account https://x.com/MarathonTheGame/status/2127765564588466616 and Dev Insights Part 2 video https://www.youtube.com/watch?v=hajY_4s8dKc and Bishop Shell cinematic https://www.youtube.com/watch?v=HPpil08YIRc and earlier Symbiosis announcement https://x.com/MarathonTheGame/status/2120155249080181082',
  'Marathon developer post "Future of Marathon, Part 2"',
  'https://x.com/MarathonTheGame/status/2127765564588466616',
  'marathon-symbiosis-dec-8-what-the-developer-has-said',
  ARRAY['marathon', 'dev update', 'symbiosis', 'expedition', 'bishop', 'deathmatch beta', 'roadmap']::text[],
  true,
  false,
  'clear',
  false,
  'standard',
  '{}'::jsonb,
  '{"slept_on":0,"meta_shift":0,"cipher_bait":0,"required_intel":0}'::jsonb,
  'attributed',
  now()
WHERE NOT EXISTS (SELECT 1 FROM feed_items WHERE slug = 'marathon-symbiosis-dec-8-what-the-developer-has-said');
