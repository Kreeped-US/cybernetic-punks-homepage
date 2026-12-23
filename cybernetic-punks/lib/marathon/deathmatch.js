// lib/marathon/deathmatch.js
// Brief 539 (2026-12-09): the data for /marathon/modes/deathmatch, in ONE place, so the page, the sitemap
// and the tests read the same definitions (the lib/vaultBreaker.js pattern).
//
// SOURCING RULE: no fact appears on the page without a row in HOW_WE_KNOW. Every row carries one of the
// SOURCE_TYPES below. Q&A answers, comparison cells and plan bullets list the row ids they rest on, and a
// test checks that every id exists. A comparison cell with no source says NOT_STATED.
//
// Sources behind the rows (none of them opened by the executor on the web; nothing here was fetched):
//   - Bungie Update 1.3.0 patch notes: the operator-pasted copy (Desktop file, sha256
//     7f269be1046b83b874075f81baa9160b17cdafdd38e9855ddcff5cd7c6b34cc2). Lines used: L5 (Expedition),
//     L9-L11 (Deathmatch Beta), L14-L17 (Open Play Week), L19-L21 (Crew Up), L174-L178 (power weapons).
//     The Crew Up code (L22-L23) is deliberately NOT on the page.
//   - Future of Marathon, Part 2 (developer post, December 1, 2026): as summarized on our Symbiosis page
//     (docs/migrations/2026-12-01-marathon-symbiosis-page.sql lines 22-23), which carries its original link.
//   - "Symbiosis - Deathmatch BETA", an X Article by the Marathon Development Team: operator-supplied
//     screenshots (header and the "Looking Ahead" section), written here in our own words. The operator's
//     X link was confirmed by the operator on 2026-12-09 (12:23 PT) to open this article; we have not opened
//     it. Brief 541 set ARTICLE_URL to it, so the sources block links it. The JSON-LD still has no X link.
//   - Our own in-game observations (Justin, the operator), 2026-12-08 to 2026-12-09. Public text says "we"
//     (Brief 541); Brief 578 changed the source-type label to "Observed in game by Justin".
//   - For the Extraction column only: Bungie's Nightfall Refresh and Symbiosis dev update (September 14,
//     2026), already cited on /marathon/pve.
//   - "From Symbiosis to Evolved", a post on X by @MarathonTheGame (Brief 557): the operator pasted its full
//     text on 2026-12-11 and supplied its URL; he confirmed the post time reads December 11, 8 AM PT (the status
//     id decodes to 2026-12-11T16:00:22Z) and approved the source label. We have not opened it. Only the
//     Combat Director Kevin Yanes section is used, in our own words; every claim from it is developer-stated.
//     Amendment 1 (2026-12-16): the page changes days after the post, so each time-relative claim is dated to the
//     post and put in the past or conditional; we say where we have not confirmed a change in game.
//   - Brief 558: four more in-game checks stated by the operator (Justin) for 2026-12-16 (rows obs16_*). They say
//     what was seen that day and nothing more: no cause and no patch name.
//   - Brief 590 (2026-12-23): Bungie Update 1.3.0.1 patch notes (December 15, 2026), from the copy Justin pasted;
//     not opened by us. Used for one fact only (row notes_rotation): the map rotation timer is 45 minutes, down
//     from 90. The notes give no start date. It has its own source type, with the existing CONFIRMED badge.

// When the facts were last CHECKED AGAINST THEIR SOURCES (the visible "Checked against" line).
export const FACTS_UPDATED = '2026-12-09';
// When the page's own content last CHANGED (WebPage dateModified and the sitemap lastmod).
// Never earlier than FACTS_UPDATED. Fixed date strings, never new Date().
export const CONTENT_CHANGED = '2026-12-23';
export const DATE_PUBLISHED = '2026-12-09';

// The URL of the "Symbiosis - Deathmatch BETA" article. Operator-confirmed on 2026-12-09 (Brief 541); not opened
// by us. When null the page names the article without a link. The JSON-LD never carries an X link.
export const ARTICLE_URL = 'https://x.com/MarathonDevTeam/status/2129999415633142229';
export const ARTICLE_TITLE = 'Symbiosis - Deathmatch BETA';

// Brief 557: the "From Symbiosis to Evolved" post (X, @MarathonTheGame, December 11, 2026). URL supplied by the
// operator; not opened by us. Linked from the sources block only; the JSON-LD never carries an X link.
export const EVOLVED_URL = 'https://x.com/MarathonTheGame/status/2131418826986410094';
export const EVOLVED_TITLE = 'From Symbiosis to Evolved';

export const PAGE_URL = 'https://cyberneticpunks.com/marathon/modes/deathmatch';
export const PAGE_TITLE = 'Marathon Deathmatch Beta: Rules, Respawns, Power Weapons and What We Do Not Know Yet';
export const H1 = 'Marathon Deathmatch (Beta)';

export const NOTES_URL = 'https://www.bungie.net/News/Article/marathon_update_1_3_0';
// Brief 590: the Update 1.3.0.1 notes URL, supplied by Justin with the pasted post; not opened by us.
export const NOTES_1301_URL = 'https://www.bungie.net/7/en/News/article/marathon_update_1_3_0_1';
export const SYMBIOSIS_PAGE = '/marathon/intel/marathon-symbiosis-dec-8-what-the-developer-has-said';
export const DEV_UPDATE_SEP14_URL = 'https://www.bungie.net/7/en/News/Article/nightfallrefreshandsymbiosis';

export const NOT_STATED = 'Not stated';

export const SOURCE_TYPES = {
  notes: 'Confirmed in Bungie Update 1.3.0 notes',
  prelaunch: 'Developer-stated before launch (Future of Marathon, Part 2)',
  article: "Developer-stated (Marathon Development Team, 'Symbiosis - Deathmatch BETA' article on X)",
  operator: 'Observed in game by Justin',
  devupdate: 'Bungie dev update (Nightfall Refresh and Symbiosis, September 14, 2026)',
  evolved: "Developer-stated (Marathon, 'From Symbiosis to Evolved' on X, December 11, 2026)",
  notes_1301: 'Confirmed in Bungie Update 1.3.0.1 notes',
};

// The quick answer: two plain sentences, notes L9-L11 only. Also the meta, OG and twitter description.
export const QUICK_ANSWER = 'Deathmatch Beta is a PvP mode in Marathon where Runner crews fight each other, with no loot loss and unlimited respawns. You score by eliminating hostile Runners, and the first to the max score wins.';

const NOTES = 'Bungie Update 1.3.0 patch notes';
const PART2 = 'Future of Marathon, Part 2 (developer post)';
const ARTICLE = ARTICLE_TITLE + ' (Marathon Development Team, X Article)';
const OPERATOR = 'Our own in-game play (Justin)';
const EVOLVED = '‘' + EVOLVED_TITLE + '’ (Marathon, post on X), Combat Director Kevin Yanes section';
const EVOLVED_DATE = '2026-12-11';

// HOW WE KNOW. One row per fact. The page renders this table; nothing on the page may go beyond it.
export const HOW_WE_KNOW = [
  { id: 'pvp', fact: 'Deathmatch Beta is a competitive PvP mode in which crews fight rival Runner crews.', source: NOTES + ', Deathmatch Beta', type: 'notes', date: '2026-12-08' },
  { id: 'beta', fact: 'The mode is labelled a Beta.', source: NOTES + ', Deathmatch Beta', type: 'notes', date: '2026-12-08' },
  { id: 'rules', fact: 'There is no loot loss, and respawns are unlimited.', source: NOTES + ', Deathmatch Beta', type: 'notes', date: '2026-12-08' },
  { id: 'score', fact: 'You score by eliminating hostile Runners, and the first to the max score wins.', source: NOTES + ', Deathmatch Beta', type: 'notes', date: '2026-12-08' },
  { id: 'power', fact: 'Four power weapon variants were added for Team Deathmatch: Tilt Shift, Misery Disciple, Maverick and Magnum MC.', source: NOTES + ', Weapons', type: 'notes', date: '2026-12-08' },
  { id: 'pre_teams', fact: 'Before launch, the developers said teams of 3 play to 25 points.', source: PART2, type: 'prelaunch', date: '2026-12-01' },
  { id: 'pre_fullkill', fact: 'Before launch, the developers said a Runner must be fully killed to score, so reviving a downed teammate denies the other team the point.', source: PART2, type: 'prelaunch', date: '2026-12-01' },
  { id: 'pre_kits', fact: 'Before launch, the developers said players choose from a selection of kits.', source: PART2, type: 'prelaunch', date: '2026-12-01' },
  { id: 'pre_respawn', fact: 'Before launch, the developers said respawns were set to 5 seconds.', source: PART2, type: 'prelaunch', date: '2026-12-01' },
  { id: 'pre_beta', fact: 'Before launch, the developers described the mode as a beta that player feedback would shape.', source: PART2, type: 'prelaunch', date: '2026-12-01' },
  { id: 'obs_3v3', fact: 'Matches were 3v3.', source: OPERATOR, type: 'operator', date: '2026-12-08 to 2026-12-09' },
  { id: 'obs_25', fact: 'The score to win was 25.', source: OPERATOR, type: 'operator', date: '2026-12-08 to 2026-12-09' },
  { id: 'obs_respawn', fact: 'Respawns took 5 seconds.', source: OPERATOR, type: 'operator', date: '2026-12-08 to 2026-12-09' },
  // Brief 558: what we saw on December 16.
  { id: 'obs16_rotation', fact: 'On December 16 we saw a map rotation of 45 minutes.', source: OPERATOR, type: 'operator', date: '2026-12-16' },
  { id: 'obs16_ffa', fact: 'On December 16 we did not see Free-for-All in the live Deathmatch mode list.', source: OPERATOR, type: 'operator', date: '2026-12-16' },
  { id: 'obs16_3v3', fact: 'On December 16 we saw 3v3 as the only team size available.', source: OPERATOR, type: 'operator', date: '2026-12-16' },
  { id: 'obs16_locked', fact: 'On December 16 we saw that loadouts were still locked at match start.', source: OPERATOR, type: 'operator', date: '2026-12-16' },
  { id: 'intro', fact: 'The developers describe Deathmatch as the introductory mode of the Symbiosis PvP beta, which begins December 8, and as a PvP-centric space to practice with the sandbox or test combat skills.', source: ARTICLE, type: 'article', date: 'Publish date not stated (screenshots supplied 2026-12-09)' },
  { id: 'locked', fact: 'The developers said loadouts were locked at match start. We saw that this was still the case on December 16.', source: ARTICLE, type: 'article', date: 'Publish date not stated (screenshots supplied 2026-12-09)' },
  { id: 'plan_loadouts', fact: 'The developers said they plan to let players change loadouts mid-match.', source: ARTICLE + ', Looking Ahead', type: 'article', date: 'Publish date not stated (screenshots supplied 2026-12-09)' },
  { id: 'plan_ffa', fact: 'The developers said Free-for-All is planned for later in Symbiosis.', source: ARTICLE + ', Looking Ahead', type: 'article', date: 'Publish date not stated (screenshots supplied 2026-12-09)' },
  { id: 'plan_6v6', fact: 'The developers said they are actively playtesting 6v6 Deathmatch for a March release and will share more details.', source: ARTICLE + ', Looking Ahead', type: 'article', date: 'Publish date not stated (screenshots supplied 2026-12-09)' },
  { id: 'plan_maps', fact: 'The developers said more maps are planned for March.', source: ARTICLE + ', Looking Ahead', type: 'article', date: 'Publish date not stated (screenshots supplied 2026-12-09)' },
  { id: 'plan_spawns', fact: 'The developers said they are watching player and power weapon spawns on each map during the beta and will adjust them.', source: ARTICLE + ', Looking Ahead', type: 'article', date: 'Publish date not stated (screenshots supplied 2026-12-09)' },
  { id: 'openplay', fact: 'Bungie listed Open Play Week as December 8 to December 15: everything Symbiosis offered, including the new Bishop shell, was open to all players, and players who bought Marathon afterward would keep the items and progression they unlocked.', source: NOTES + ', Events', type: 'notes', date: '2026-12-08' },
  { id: 'crewup', fact: 'Bungie lists the Crew Up event as December 8 to December 22: play Expedition with friends to complete challenges and earn cosmetic rewards.', source: NOTES + ', Events', type: 'notes', date: '2026-12-08' },
  { id: 'expedition', fact: 'Expedition is a multi-run, multi-crew PvE roguelite: you complete Crew Objectives and exfil successfully to complete a run.', source: NOTES + ', New Modes', type: 'notes', date: '2026-12-08' },
  { id: 'extraction', fact: 'Bungie describes Extraction as traditional PvPvE extraction gameplay.', source: 'Bungie Dev Update: Nightfall Refresh and Symbiosis (as cited on our Marathon PvE page)', type: 'devupdate', date: '2026-09-14' },
  // Brief 557: the December 11 post. Every row is developer-stated. Brief 558: two rows point to what we saw on
  // December 16 (rows obs16_rotation and obs16_ffa).
  { id: 'ev_alltest', fact: 'The developers said in their December 11 post that all maps would be enabled for a map test from Friday, December 11 to Monday, December 14, and that map availability might be tweaked during the Beta.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_rotation', fact: 'The developers said in their December 11 post that each map was then in rotation for 90 minutes, and that this shortens to 45 minutes per map starting the following week, the week of December 14. The post gives no exact day. We saw 45-minute rotations on December 16.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_marsh', fact: 'The developers said in their December 11 post that the shorter map rotation would also change the Night/Day Marsh rotation rate in Extraction.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_ffa', fact: 'The developers said Free-for-All would put you against 5 other Runners (6 in total), with the first to 25 kills winning, that it would be available on all 3v3 maps, and that it would go live mid-Symbiosis. No date was given. It was not in the live mode list when we checked on December 16.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_inferno', fact: 'The developers said Inferno is a Team Deathmatch variant with damage multiplied by 3, and that it would go live at the end of Symbiosis. No date was given.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_deadeye', fact: 'The developers said Deadeye is a Free-for-All variant for 6 Runners: each has a Maverick revolver that kills with one headshot, with 3 rounds loaded and 3 in reserve, ammo can be looted from bodies, and the knife is the fallback. They said it would go live at the end of Symbiosis. No date was given.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_map5', fact: 'The developers said Map 5 would join the 3v3 pool in March.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_6v6', fact: 'The developers said 6v6 would arrive in March, with different points of interest from 3v3 on Perimeter, Dire Marsh, Outpost and Map 5.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_byog', fact: 'The developers said a Bring Your Own Gear variant would arrive in March, in which players would put their own gear on the line in 3v3.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_qol', fact: 'The developers said March would also bring mid-match Shell swapping, Loadout swapping and a map playlist.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_ranked', fact: 'The developers said Ranked Deathmatch, as a variant of Bring Your Own Gear, was planned beyond March with no firm timeline.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  { id: 'ev_cryo', fact: 'The developers said Cryo Archive as a selectable Deathmatch arena was planned beyond March with no firm timeline.', source: EVOLVED, type: 'evolved', date: EVOLVED_DATE },
  // Brief 590: the Update 1.3.0.1 notes (December 15). No start date is stated, because the notes give none.
  { id: 'notes_rotation', fact: 'Bungie’s Update 1.3.0.1 notes list the map rotation timer as 45 minutes, down from 90.', source: 'Bungie Update 1.3.0.1 patch notes, Deathmatch', type: 'notes_1301', date: '2026-12-15' },
];

// One line under the table: the developer pre-launch figures and the operator's observations agree.
export const AGREEMENT_LINE = 'The developers’ pre-launch figures (teams of 3, 25 points, 5-second respawns) match what we saw in game.';
export const AGREEMENT_ROWS = ['pre_teams', 'pre_respawn', 'obs_3v3', 'obs_25', 'obs_respawn'];

// Deathmatch Beta vs Expedition vs Extraction. Every cell is sourced ({ text, rows }) or NOT_STATED.
export const COMPARISON_COLUMNS = ['Deathmatch Beta', 'Expedition', 'Extraction'];
export const COMPARISON = [
  { label: 'What it is', cells: [
    { text: 'A competitive PvP mode (Beta)', rows: ['pvp', 'beta'] },
    { text: 'A multi-run, multi-crew PvE roguelite', rows: ['expedition'] },
    { text: 'Traditional PvPvE extraction, in Bungie’s words', rows: ['extraction'] },
  ] },
  { label: 'PvP or PvE', cells: [
    { text: 'PvP', rows: ['pvp'] },
    { text: 'PvE', rows: ['expedition'] },
    { text: 'PvPvE', rows: ['extraction'] },
  ] },
  { label: 'Is loot lost?', cells: [
    { text: 'No loot loss', rows: ['rules'] },
    { text: NOT_STATED, rows: [] },
    { text: NOT_STATED, rows: [] },
  ] },
  { label: 'Unlimited respawns?', cells: [
    { text: 'Yes', rows: ['rules'] },
    { text: NOT_STATED, rows: [] },
    { text: NOT_STATED, rows: [] },
  ] },
  { label: 'How a match or run ends', cells: [
    { text: 'The first to the max score wins', rows: ['score'] },
    { text: 'A run is complete when you complete Crew Objectives and exfil successfully', rows: ['expedition'] },
    { text: NOT_STATED, rows: [] },
  ] },
];
export const COMPARISON_SOURCE = 'Sources: Bungie Update 1.3.0 patch notes (Deathmatch Beta and Expedition). Extraction: Bungie’s Nightfall Refresh and Symbiosis dev update (September 14, 2026), as cited on our Marathon PvE page.';

// Visible Q&A (no FAQPage markup, doctrine A1). Headings exactly as the briefs give them, in order. Brief 557
// rewrote the 6v6 and free-for-all answers and added the last five questions.
export const QA = [
  { q: 'What is Marathon Deathmatch?', a: 'Deathmatch Beta is a competitive PvP mode in which Runner crews fight rival Runner crews, with no loot loss and unlimited respawns. The developers said it is the introductory mode of the Symbiosis PvP beta.', rows: ['pvp', 'beta', 'rules', 'intro'] },
  { q: 'Do you respawn in Marathon Deathmatch?', a: 'Yes. The 1.3.0 notes say respawns are unlimited. Before launch the developers said respawns were set to 5 seconds, and that is what we saw in game.', rows: ['rules', 'pre_respawn', 'obs_respawn'] },
  { q: 'Is there loot loss in Marathon Deathmatch?', a: 'No. The 1.3.0 notes say there is no loot loss.', rows: ['rules'] },
  { q: 'How many players are on a team in Marathon Deathmatch?', a: 'Three. Before launch the developers said teams of 3, and we played 3v3 matches. No larger team size was available when we checked on December 16.', rows: ['pre_teams', 'obs_3v3', 'obs16_3v3'] },
  { q: 'What is the score to win in Marathon Deathmatch?', a: '25. Before launch the developers said teams play to 25 points, and we saw the same score to win in game.', rows: ['pre_teams', 'obs_25'] },
  { q: 'Marathon Deathmatch vs Extraction: what is the difference?', a: 'Deathmatch Beta is PvP with no loot loss and unlimited respawns, and the first to the max score wins. Bungie describes Extraction as traditional PvPvE extraction gameplay; our sources for this page do not state its loot or respawn rules.', rows: ['pvp', 'rules', 'score', 'extraction'] },
  { q: 'What power weapons are in Marathon Deathmatch?', a: 'The 1.3.0 notes list four power weapon variants for Team Deathmatch: Tilt Shift, Misery Disciple, Maverick and Magnum MC.', rows: ['power'] },
  { q: 'Is there 6v6 Deathmatch in Marathon?', a: 'Not yet: the Beta launched as 3v3. The developers said 6v6 would arrive in March, with different points of interest from 3v3 on Perimeter, Dire Marsh, Outpost and Map 5. That is a plan, not a confirmed feature.', rows: ['obs_3v3', 'pre_teams', 'plan_6v6', 'ev_6v6'] },
  { q: 'Is there free-for-all in Marathon Deathmatch?', a: 'The developers said Free-for-All would go live mid-Symbiosis, with no date given. They described it as you against 5 other Runners, 6 in total, on all 3v3 maps, with the first to 25 kills winning. It was not in the live mode list when we checked on December 16.', rows: ['plan_ffa', 'ev_ffa', 'obs16_ffa'] },
  { q: 'How long are Marathon Deathmatch map rotations?', a: 'The developers said in their December 11 post that each map was in rotation for 90 minutes, shortening to 45 minutes starting the week of December 14. They said this would also change the Night/Day Marsh rotation rate in Extraction. Bungie’s Update 1.3.0.1 notes (December 15) list the map rotation timer as 45 minutes, down from 90. We saw 45-minute rotations on December 16.', rows: ['ev_rotation', 'ev_marsh', 'notes_rotation', 'obs16_rotation'] },
  { q: 'What is Inferno in Marathon Deathmatch?', a: 'A Team Deathmatch variant with damage multiplied by 3, the developers said. They said it would go live at the end of Symbiosis; no date was given.', rows: ['ev_inferno'] },
  { q: 'What is Deadeye in Marathon Deathmatch?', a: 'A Free-for-All variant for 6 Runners, the developers said. Each has a Maverick revolver that kills with one headshot, with 3 rounds loaded and 3 in reserve; ammo can be looted from bodies, and the knife is the fallback. They said it would go live at the end of Symbiosis; no date was given.', rows: ['ev_deadeye'] },
  { q: 'What is Bring Your Own Gear in Marathon Deathmatch?', a: 'A planned 3v3 variant in which players put their own gear on the line, the developers said. They said it would arrive in March.', rows: ['ev_byog'] },
  { q: 'Will Marathon Deathmatch get a ranked mode?', a: 'Not yet. The developers said Ranked Deathmatch was planned as a variant of Bring Your Own Gear, beyond March and with no firm timeline.', rows: ['ev_ranked', 'ev_byog'] },
];

// Developer-stated plans (not confirmed), in time order. Each bullet begins "The developers said". "when" is
// shown with the DEVELOPER PLAN tag and says plainly when the post gives no date (Brief 557).
export const PLANS = [
  { when: 'December 11 to December 14, announced', text: 'The developers said in their December 11 post that all maps would be enabled for a map test from Friday, December 11 to Monday, December 14, and that map availability might be tweaked during the Beta. That window has passed, and we have not checked which maps were available during it.', rows: ['ev_alltest'] },
  { when: 'Week of December 14, no exact day given', text: 'The developers said in their December 11 post that map rotations would shorten from 90 minutes to 45 minutes per map starting the week of December 14, which would also change the Night/Day Marsh rotation rate in Extraction. We saw 45-minute rotations on December 16.', rows: ['ev_rotation', 'ev_marsh', 'obs16_rotation'] },
  { when: 'Mid-Symbiosis, no date given', text: 'The developers said Free-for-All would go live mid-Symbiosis on all 3v3 maps: 6 Runners, with the first to 25 kills winning. An earlier post said it was planned for later in Symbiosis. It was not in the live mode list when we checked on December 16.', rows: ['ev_ffa', 'plan_ffa', 'obs16_ffa'] },
  { when: 'End of Symbiosis, no date given', text: 'The developers said Inferno, a Team Deathmatch variant with damage multiplied by 3, would go live at the end of Symbiosis.', rows: ['ev_inferno'] },
  { when: 'End of Symbiosis, no date given', text: 'The developers said Deadeye, a Free-for-All variant for 6 Runners built around a Maverick revolver that kills with one headshot, would go live at the end of Symbiosis.', rows: ['ev_deadeye'] },
  { when: 'March', text: 'The developers said 6v6 would arrive in March, with different points of interest from 3v3 on Perimeter, Dire Marsh, Outpost and Map 5. An earlier post said they were actively playtesting it for a March release.', rows: ['ev_6v6', 'plan_6v6'] },
  { when: 'March', text: 'The developers said Map 5 would join the 3v3 pool in March. An earlier post said more maps were planned for March.', rows: ['ev_map5', 'plan_maps'] },
  { when: 'March', text: 'The developers said a Bring Your Own Gear variant would arrive in March, in which players would put their own gear on the line in 3v3.', rows: ['ev_byog'] },
  { when: 'March', text: 'The developers said March would also bring mid-match Shell swapping, Loadout swapping and a map playlist. An earlier post said loadouts were locked at match start.', rows: ['ev_qol', 'plan_loadouts', 'locked'] },
  { when: 'Beyond March, no firm timeline', text: 'The developers said Ranked Deathmatch was planned as a variant of Bring Your Own Gear.', rows: ['ev_ranked'] },
  { when: 'Beyond March, no firm timeline', text: 'The developers said Cryo Archive was planned as a selectable Deathmatch arena.', rows: ['ev_cryo'] },
  { when: 'During the Beta', text: 'The developers said they were watching player and power weapon spawns on each map during the beta and would adjust them.', rows: ['plan_spawns'] },
];

// What we do not know yet. No guesses.
// Brief 557: the December 11 post names the planned modes and their order. The dates and names it does not give
// stay unknown. Brief 558 removed the question of whether the shorter rotation and Free-for-All were live: we
// checked both on December 16. Brief 590: the rotation length is in the 1.3.0.1 notes, so only its start day stays open.
export const UNKNOWNS = [
  'Which maps Deathmatch uses after the December 11 to December 14 all-maps test.',
  'The name of Map 5.',
  'What each kit contains.',
  'The score cap as launched, beyond the 25 we saw in game.',
  'How matchmaking works.',
  'What rewards the mode gives, if any.',
  'How long the beta lasts, and when Symbiosis ends.',
  'Exact dates for Free-for-All, Inferno and Deadeye, and the exact day the 45-minute map rotation began.',
];

// Dated change log, newest first. Three entries on 2026-12-09: the page (Brief 539), the polish (Brief 541),
// then the promotional images (Brief 545). Briefs 557 and 558 added one 2026-12-16 entry each on top.
// Brief 578 added a 2026-12-22 entry on top and reworded the first entry to name Justin.
// Brief 590 added a 2026-12-23 entry on top.
export const CHANGE_LOG = [
  { date: '2026-12-23', text: 'Added Bungie’s Update 1.3.0.1 notes (December 15) as a source: they list the map rotation timer as 45 minutes, down from 90. Updated the map rotation answer, and the open questions now ask only when the shorter rotation began.' },
  { date: '2026-12-22', text: 'Reworded the source label for our own observations and the first change-log entry so they name Justin.' },
  { date: '2026-12-16', text: 'Added what we saw in game on December 16: 45-minute map rotations, no Free-for-All in the live mode list, 3v3 as the only team size available, and loadouts still locked at match start. Updated three lines that had gone out of date: Open Play Week, locked loadouts and the team-size answer.' },
  { date: '2026-12-16', text: 'Added what the developers said in their December 11 post ‘From Symbiosis to Evolved’: the December 11 to December 14 all-maps test, shorter map rotations, Free-for-All, Inferno and Deadeye, the March plans (Map 5, 6v6, Bring Your Own Gear, Shell and Loadout swapping, a map playlist) and the plans beyond March (Ranked Deathmatch, Cryo Archive as an arena). All of it is developer-stated, not confirmed in game, and the wording is dated to the post.' },
  { date: '2026-12-09', text: 'Added Bungie promotional images, labelled as promotional art.' },
  { date: '2026-12-09', text: 'Linked the Marathon Development Team’s ‘Symbiosis - Deathmatch BETA’ article as a source; reworded observation attributions.' },
  { date: '2026-12-09', text: 'Page created from the Bungie Update 1.3.0 patch notes, the developers’ pre-launch post (Future of Marathon, Part 2), the Marathon Development Team’s ‘Symbiosis - Deathmatch BETA’ article on X (screenshots supplied by Justin) and Justin’s in-game observations.' },
];

// The article reference: a link only when ARTICLE_URL is set; otherwise the title alone.
export function articleRef(url) {
  return { name: ARTICLE_TITLE + ' (Marathon Development Team, X Article)', href: url || null };
}

// The visible freshness line, built as ONE string so the HTML has no React text markers inside it (Brief 541).
export const CHECKED_LINE = 'Checked against the sources on ' + FACTS_UPDATED + '. The 3v3, 25-point and 5-second figures are our own in-game observations (Justin) and are labelled that way above.';

export function rowById(id) {
  return HOW_WE_KNOW.find(function (r) { return r.id === id; }) || null;
}

// ---------------------------------------------------------------------------------------------------------
// Brief 543 (2026-12-09): VISUAL data only. No new facts: every tile, diagram step and card below names the
// HOW_WE_KNOW rows it rests on, and its badges are DERIVED from those rows' source types (never hand-typed).

// Source type -> badge. The text is always shown; the color is never the only signal.
export const BADGES = {
  confirmed: { key: 'confirmed', label: 'CONFIRMED', color: '#00ff88' },
  developer: { key: 'developer', label: 'DEVELOPER-STATED', color: '#00d4ff' },
  observed: { key: 'observed', label: 'OBSERVED', color: '#ff8800' },
};
export const TYPE_BADGE = { notes: 'confirmed', prelaunch: 'developer', article: 'developer', devupdate: 'developer', evolved: 'developer', operator: 'observed', notes_1301: 'confirmed' };

export function badgeForType(type) {
  return BADGES[TYPE_BADGE[type]] || null;
}

// The badges for a set of rows: one per distinct badge, in the order confirmed, developer, observed.
export function badgesForRows(ids) {
  var keys = {};
  ids.forEach(function (id) { var r = rowById(id); if (r && TYPE_BADGE[r.type]) keys[TYPE_BADGE[r.type]] = true; });
  return ['confirmed', 'developer', 'observed'].filter(function (k) { return keys[k]; }).map(function (k) { return BADGES[k]; });
}

// The legend under the summary tiles and above the how-we-know table.
export const LEGEND = [
  { badge: 'confirmed', text: 'in Bungie’s Update 1.3.0 or 1.3.0.1 patch notes.' }, // Brief 590 amendment: the CONFIRMED badge now also covers the 1.3.0.1 row
  { badge: 'developer', text: 'stated by the developers or Bungie in a post, not in the patch notes.' },
  { badge: 'observed', text: 'what we saw in game ourselves.' },
];

// Summary tiles (hero). Values and labels restate facts already in HOW_WE_KNOW.
export const TILES = [
  { value: '3v3', label: 'Team size', rows: ['pre_teams', 'obs_3v3'] },
  { value: '25', label: 'Points to win', rows: ['pre_teams', 'obs_25'] },
  { value: '5 seconds', label: 'Respawn', rows: ['pre_respawn', 'obs_respawn'] },
  { value: 'No loot loss', label: 'Loot', rows: ['rules'] },
  { value: 'Unlimited respawns', label: 'Respawns', rows: ['rules'] },
];

// The point-scoring diagram: three steps and one branch note, each on its rows.
export const SCORING = {
  title: 'How a point is scored in Marathon Deathmatch',
  steps: [
    { label: 'Eliminate a hostile Runner', rows: ['score'] },
    { label: 'Fully killed, not just downed', rows: ['pre_fullkill'] },
    { label: 'Point scored', rows: ['score'] },
  ],
  branch: { label: 'Revived by a teammate: no point', rows: ['pre_fullkill'] },
  caption: [
    { text: 'You score by eliminating hostile Runners, and the first to the max score wins.', rows: ['score'] },
    { text: 'Before launch, the developers said a Runner must be fully killed to score, so reviving a downed teammate denies the other team the point.', rows: ['pre_fullkill'] },
  ],
};

// Team Deathmatch power weapon cards (row power). href: the BASE weapon page, only where one exists
// (Brief 543 Step 0, read-only, 2026-12-09T20:36Z: weapon_stats has Magnum MC only). Misery Disciple is a
// unique weapon (unique_weapons, base Misriah 2442), not a base weapon page, so it is not linked here.
export const POWER_WEAPONS = [
  { name: 'Tilt Shift', slot: 'weapon-tilt-shift', href: null, rows: ['power'] },
  { name: 'Misery Disciple', slot: 'weapon-misery-disciple', href: null, rows: ['power'] },
  { name: 'Maverick', slot: 'weapon-maverick', href: null, rows: ['power'] },
  { name: 'Magnum MC', slot: 'weapon-magnum-mc', href: '/marathon/weapons/magnum-mc', rows: ['power'] },
];
export const POWER_WEAPON_LINE = 'Team Deathmatch power weapon variant';
export const POWER_WEAPON_NOTE = 'Weapon links go to the base weapon’s page. We do not have the Team Deathmatch variant values.';
export const PLAN_TAG = 'DEVELOPER PLAN';

// Brief 557: the source types behind the plans timeline, in first-use order (the timeline header lists them).
// Our own observations are left out (Brief 558): a plan may say what we saw, but the plan itself is the developers'.
export function planSourceTypes() {
  var seen = [];
  PLANS.forEach(function (p) { p.rows.forEach(function (id) { var r = rowById(id); if (r && r.type !== 'operator' && seen.indexOf(r.type) < 0) seen.push(r.type); }); });
  return seen;
}
