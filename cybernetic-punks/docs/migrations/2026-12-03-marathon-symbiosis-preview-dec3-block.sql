UPDATE feed_items SET
  body = replace(
    replace(
      body,
      '**What We Do Not Know Yet**',
      '**Update, December 3: the balance preview**' || chr(10) || chr(10) ||
      'On December 3 the developer published a patch notes preview for Symbiosis. It says the preview does not cover everything and that the full patch notes will have the complete list. Everything below is what the developer says is changing. We have not tested any of it in game, and our own weapon, shell and gear pages still show the current live values until Symbiosis launches on December 8.' || chr(10) || chr(10) ||
      '**Movement, heat and shields**' || chr(10) || chr(10) ||
      'The developer says base heat capacity rises 20 percent and sprinting costs 25 percent less heat. Heat also starts recovering after 1 second instead of 1.6 seconds, and recovers at 7.7 percent per second instead of 6.25, so a full bar takes 13 seconds instead of 16. Base sprint speed goes from 6 to 6.3 metres per second, maximum sprint speed from 7.5 to 8, the maximum uphill speed penalty from 70 to 40 percent, and maximum fall damage from 150 to 120. It says these changes apply in all modes, including Extraction. Shields are also said to regenerate on their own, up to the next 20 point pip after a short delay, and to take less damage from non-Runner enemies.' || chr(10) || chr(10) ||
      '**Ballistic SMGs**' || chr(10) || chr(10) ||
      'The developer says the four ballistic SMGs are retuned so each sits near a 1.0 second optimal time to kill, its term for the fastest kill. For the KKV-9SD, base damage goes from 10.5 to 9 and the stated optimal time from 0.85 to 1.0 seconds. For the Copperhead RF, the crit multiplier goes from 1.4x to 1.25x and base damage from 12 to 13, moving the optimal time from 0.92 to 1.0 seconds. For the BRRT, the crit multiplier goes from 1.4x to 1.3x and base damage from 11 to 11.5, moving the time from 0.96 to 1.04 seconds. For the Bully, the crit multiplier goes from 1.5x to 1.6x and base damage from 15 to 13.5, moving the time from 0.89 to 1.0 seconds. The Copperhead Triple Barrel gold mod is also said to refund 3 rounds on 3 precision hits.' || chr(10) || chr(10) ||
      '**Other weapons**' || chr(10) || chr(10) ||
      'The Hardline PR crit multiplier goes from 1.6x to 1.3x, which the developer says moves its optimal time from 1.09 to 1.3 seconds, alongside a roughly 40 percent larger aim assist cone and smaller aiming error cones. The Magnum MC goes from 140 to 110 rounds per minute, damage from 39 to 43, and its optimal time from 0.87 to 1.07 seconds, with longer aim assist, magnetism and damage falloff ranges. The Misriah 2442 is said to deal 75 percent more damage to PvE enemies and the WSTR Combat Shotgun 25 percent more, with WSTR base damage going from 100 to 110. The Overrun AR crit multiplier goes from 1.4x to 1.25x and base damage from 10.5 to 12, which the developer says keeps its optimal time at 1.08 seconds, and its base magazine goes from 25 to 28 rounds. The developer also says there are 41 new unique weapon variants, which it did not preview.' || chr(10) || chr(10) ||
      '**Chips and equipment**' || chr(10) || chr(10) ||
      'The developer says each chip family is being collapsed into a single rarity, in most cases tuned to the old purple version of that chip, and calls it effectively a large buff to most chips. It also says 10 new chip options are added. Signal Jammer duration goes from 2 minutes to 18 seconds, which the developer says is not a typo. The Frag Grenade detonation radius goes from 10 to 7.7 metres, maximum damage from 115 to 105, the minimum time before detonation from 0.9 to 1.4 seconds, and the maximum time before forced detonation from 2.1 to 5 seconds. Green Shield Charges and Green Patch Kits now stack to 6 instead of 3.' || chr(10) || chr(10) ||
      '**Shells and cores**' || chr(10) || chr(10) ||
      'The developer lists changes for Assassin, Destroyer, Triage, Thief, Sentinel and Recon, plus several Runner Cores and the Parting Gift implant perk. Two examples are that Destroyer Tactical Sprint heat cost goes from 30 to 40 per second and Sentinel Prey Tracker base duration from 15 to 20 seconds. The full list is better read in the developer text than summarized here.' || chr(10) || chr(10) ||
      'OUR READ: if these land as described, the changes most likely to move loadout choices are the SMG retune, the Hardline and Magnum changes, chip consolidation and the shorter Signal Jammer. We will not change any value on our own pages until the full patch notes confirm it on December 8.' || chr(10) || chr(10) ||
      '**What We Do Not Know Yet**'
    ),
    ' and earlier Symbiosis announcement https://x.com/MarathonTheGame/status/2120155249080181082',
    ' and earlier Symbiosis announcement https://x.com/MarathonTheGame/status/2120155249080181082 and Marathon (official X account), Symbiosis Update Preview, December 3, 2026: https://x.com/MarathonTheGame/status/2128519797684216091'
  ),
  updated_at = now()
WHERE id = 'e96c0704-6b64-40f1-a5ad-75b219a50920'
  AND is_published = true
  AND md5(body) = 'e792a84198f3219385d6102911ad896e'
  AND body NOT LIKE '%Update, December 3%';
