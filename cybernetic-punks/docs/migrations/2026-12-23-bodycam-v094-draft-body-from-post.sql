UPDATE public.feed_items AS f
SET body = v.new_text, tags = '{}'::text[]
FROM (VALUES
  ('be204e71-9991-40b0-8f30-6d83495f4178', '8e9a57396b73cd0438c3044bb3ab860f', '58598591d2c8b155ff72ad67efaeee84', 'Reissad Studio' || chr(39) || 's V0.9.4 hotfix for Bodycam is listed on our hub with patch notes dated December 23, 2026. The studio says it targets the most frequent crashes reported since the last update. The notes list five items.' || chr(10) || chr(10) || '**THE FIVE ITEMS**' || chr(10) || chr(10) || 'Two are crash fixes: one for a crash that could occur when leaving a match or changing maps, and one for a random crash that could occur when the connection to the host is lost. The third is further cleanup following the studio' || chr(39) || 's migration to Unreal Engine 5.7.' || chr(10) || chr(10) || 'The last two change what players see and hear. The notes say overly intense camera shake was fixed, especially on uneven terrain such as in trenches, and that other players' || chr(39) || ' footsteps were carrying further and louder than intended.' || chr(10) || chr(10) || '**WHAT THE NOTES DO NOT SAY**' || chr(10) || chr(10) || 'The notes list no weapon, mode or ranked changes, and they give no numbers for the camera shake or the footstep volume. We have not seen player reaction to the hotfix in our sources at the time of writing, and we are not predicting what the changes mean for play. The studio also thanks the players who sent in crash reports.')
) AS v(id, cur_md5, new_md5, new_text)
WHERE f.id::text = v.id
  AND f.game_slug = 'bodycam'
  AND f.is_published = false
  AND f.rejected = false
  AND f.operator_approved_at IS NULL
  AND md5(f.body) = v.cur_md5
  AND md5(f.tags::text) = '3d65afa4e1bd578de73f3772ee91522f'
  AND md5(f.body) <> v.new_md5
RETURNING f.id, md5(f.body) AS body_md5, f.tags, f.updated_at;
