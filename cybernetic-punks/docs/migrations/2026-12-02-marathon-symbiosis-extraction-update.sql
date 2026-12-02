UPDATE feed_items SET
  body = replace(
    replace(
      body,
      '**What We Do Not Know Yet**',
      '**Update, December 2: What the Developer Says Is Changing in Extraction**' || chr(10) || chr(10) ||
      'On December 2, 2026 we added what the developer says in its post "The Future of Extraction Mode", written by Danny Nanni, a Senior Combat Designer at Bungie. The developer says Extraction stays a core mode and inherits nearly all of the Symbiosis sandbox overhaul. Items marked March are plans, and the developer says they may change before they ship.' || chr(10) || chr(10) ||
      'Audio. The developer says dinner bells have a reduced audible range, including exfils, room alarms and UESC takedowns, and that Deluxe (blue) and Superior (purple) locked rooms no longer play audible alarms. It also describes updated weapon audio for distance and acoustic modeling, and adjusted mix and priority systems.' || chr(10) || chr(10) ||
      'Cryo Archive. The developer says the doors connecting the player spawn wings were raised from Security Level 2 to Security Level 3 to curb spawn rushing. It calls the change heavy-handed, says the pros outweigh the cons for most players in Symbiosis, and says it may be reverted in March while all maps are examined.' || chr(10) || chr(10) ||
      'Rook. The developer says Rook gets a safe pocket in Symbiosis. Rook can no longer equip backpacks, starts with a base 4x2 inventory that can be upgraded once to 4x4, and keeps anything in that inventory on death. Equipped items drop on the ground. Quitting or selecting Leave Run forfeits the safe pocket contents, a player must die in game for it to work, and a successful exfil keeps both the inventory and the equipped gear. The developer also says it is intended that a Rook can take a teammate item and then die.' || chr(10) || chr(10) ||
      'Kits, economy and gear. The developer says Expedition faction kits also come to Extraction and replace the sponsored kit experience, and that Extraction stays the fastest way to get rich. In Expedition, players keep Valuables and Salvage but not gear. It says the Maverick, the V17 Flamethrower and the new equipment are available in Extraction, along with the roaming Compilers, the new Praetorian and the Tick Queen boss.' || chr(10) || chr(10) ||
      'March plans. The developer says it plans to lower the number of players who infil at the start of a match and let other Crews join in progress, opt-in at launch with Quick Match as an option, with Cryo Archive exempt. It is targeting 9 players in Cryo Archive and 4 in a Solos-only Cryo that would run alongside normal Cryo. It also plans a 30-minute match timer, more and better spaced in-run activities, a deterministic source for a random non-Cryo locked room key on each map, and the safe pocket extended to DCONs that use a Matter Fixative. It says it is investigating a mappable slow walk input for mouse and keyboard and a quieter kill sound for suppressor, melee and throwing knife kills on PvE enemies. The developer says Extraction will get its own Vault wipe schedule independent of release schedule, currently targeting 3 months, as it moves away from the concept of seasons.' || chr(10) || chr(10) ||
      '**What We Do Not Know Yet**'
    ),
    ' and earlier Symbiosis announcement https://x.com/MarathonTheGame/status/2120155249080181082',
    ' and developer post "The Future of Extraction Mode" by Danny Nanni, text as supplied to us, and earlier Symbiosis announcement https://x.com/MarathonTheGame/status/2120155249080181082'
  ),
  updated_at = now()
WHERE id = 'e96c0704-6b64-40f1-a5ad-75b219a50920'
  AND is_published = true
  AND md5(body) = 'e11d11dd9bcc050bc9a54c6b88f723b3'
  AND body NOT LIKE '%Update, December 2:%';
