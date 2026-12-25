# Guild Wars Companion

One app that combines a build editor (what paw·ned² did) and an elite-capture map (what MappingOut did).

**To install it:** run `dist\GuildWarsCompanion-Setup.exe` (built by `installer\build.ps1`). It installs the standalone
`GuildWarsCompanion.exe`: its own window (WebView2, part of Windows 11), no admin rights, Start menu and desktop shortcuts.
Builds, captured elites and settings are kept in `%LocalAppData%\GuildWarsCompanion`, and it finds
`Documents\Guild Wars\Templates\Skills` on its own.

**Without installing:** use it online at https://builds.tyriantools.com/, or double-click `index.html` to open your own copy in a browser (Edge or Chrome can link the templates folder;
other browsers import from a picked folder and export a .zip). Data saved in a browser stays in that browser.

## What it does

- **Build editor**: primary and secondary profession, an 8-slot skill bar (drag, drop, swap), attributes with the real point costs
  (200 points, max 12), warnings (two elites, wrong profession, PvE-only skills in PvP). Bonuses are split the way the game works:
  one rune per attribute (+1/+2/+3, with the Health cost of major and superior runes shown), +1 headgear on a single attribute,
  and consumables/skills (+1 to +4), so an attribute can reach 20.
- **Team builds**: a build can be a team of 1 to 8 members (you plus heroes or other players). Pick a hero for each member and
  its profession is set for you. The Team tab shows every bar together with checks: problems, duplicate heroes, what the team covers
  (resurrection, healing, condition/hex/enchantment removal, interrupts), profession mix and skills used on several bars.
  Teams are saved as `Team name\Team name - 1.txt … - 8.txt`, the layout Guild Wars players already use, and team folders import as teams.
- **Template codes**: export and import official in-game skill template codes, so you can paste them straight into Guild Wars.
- **Skills**: all 1,349 player skills (both Kurzick and Luxon versions of allegiance skills) with current descriptions from the Guild Wars Wiki. Numbers scale to your attribute rank,
  and PvP versions are included (PvE/PvP toggle). Search and filter by profession, attribute, campaign, type, elite, "fits my build" and "not captured".
- **Capture map**: three continuous maps as in the game: Tyria (Prophecies and Eye of the North), Cantha (Factions) and
  Elona (Nightfall, with the Realm of Torment as an inset). Cantha and Elona use the wiki's full-detail clean maps
  (about 6000×4600); Tyria uses the clean continent map with MappingOut's detailed region maps on top. The maps are tiled
  (`img/world/<map>/<level>/`) and drawn on a canvas at your screen's resolution, so they stay sharp at every zoom.
  1,076 boss spawn points, place names, 124 pet locations and boss green items are placed at measured positions.
  Drag to move (it glides when you let go), scroll or double-click to zoom, and click a region button to fly there; the button
  for the area you are looking at lights up. A Pre-Searing switch swaps Ascalon to its pre-Searing map.
  Filter by your build's professions; captured elites turn grey. From any skill, "Show on map" flies to its bosses.
  The placements were measured with the tools in `installer\mapstitch` (image matching against the continent maps).
- **Capture tracking per character**, so you can see which elites each character still needs.
- **Library**: save builds, group them into teams, copy one code or a whole team's codes.
- **Guild Wars templates folder**: import every template from `Documents\Guild Wars\Templates\Skills` (subfolders become teams), export the library back, or save the current build straight into the game's Load list. Untouched templates are written back with their exact original code, and nothing in the folder is ever deleted.
- **Resizable layout**: drag the divider between the build panel and the skill list (double-click it to reset). A wide build panel shows attributes in a second column.

## Data sources

- Skills: wiki.guildwars.com (the official wiki), fetched 2026-12-06: stats, descriptions, skill IDs, icons and the list of capture bosses.
- Maps, boss coordinates, pets, greens: MappingOut 4 (2008). Old elite names were matched to current skill names.
  MappingOut never mapped bosses in Kryta, Maguuma Jungle or the Northern Shiverpeaks, and it has no dungeon bosses.
  For those, the skill panel still lists every capture boss and location from the wiki as text.

## Refreshing the data

Requires Python 3. From this folder:

    powershell -ExecutionPolicy Bypass -File tools\update_data.ps1 -MappingOut "C:\path\to\MappingOut4"
