# WarrenwickPocket - TODO and handoff (written 2026-12-06 evening; read this and MECHANICS.md first)

## How we work (Rebekka's rules, 2026-12-06, enforced by hooks in ~/.claude/settings.json)
- A message of hers that is a QUESTION gets an ANSWER, no edits, no commits, no plan mode. She rarely uses question marks. She wants questions back when something is unclear.
- Everything she needs sits in the LAST message of a turn, starting with "Du hast gesagt/gefragt: ...". No two topics to choose from: propose ONE next step (a question at the end is fine). One topic per answer.
- Chat in German, game terms in English (builder, farmer, work order). Numbers from Warrenwick (ColonySim/scripts + docs); where Warrenwick has none, mark them PLACEHOLDER and make them tunable (js/tuning.js).
- Commit locally when ALL tests pass (`for t in tests/*.test.js; do node $t; done`), never push without her asking. Every action gets a row in the cleanup log (memory folder `project_cleanup_log.md`, last row 546).
- Edit with node scripts / the Edit tool (files are CRLF; no multi-line sed; backslashes in node -e strings get lost: write a script file or use String.fromCharCode(92)). No python for project work. Bump the CACHE in sw.js after every change (now wp-v87).
- New UI (cards, buttons, sprites) was NEVER click-tested in a browser: say so every time, or test it with headless Edge on tests/*.html.

## State
All tests pass (44 test files). Last commits: b155835 phase 0 (house level + sadness), 843f466 lamp/fireplace locked until glassblower/smeltery, 3557dcf wash quote. Everything today is local only (not pushed). Details of every system: MECHANICS.md; day log: WORKLOG.md.
Her old save was deleted on 2026-12-06 (save key now warrenwick-pocket-v8; game.js removes v7 on start). Develop for new games only.

## Design decided with Rebekka, NOT built yet (also in memory `project_pocket_house_levels_water.md`)
House levels (upgrade done by the player; button greyed with a tooltip of what is missing, coloured when complete; level stays once reached, later missing things = sadness):
- L1: 4 walls, door, a bed, a light source (candle; I assume lamp / fireplace count too).
- L2: + per resident a bed, a table and a chair, + a bookshelf.
- L3: + stove, counter (Theke).
- L4: + fridge (iron + ice, needs ice delivered again and again; slows food spoilage in the chests of the same house; fridges may also stand in taverns and warehouses).
- L5: everything that can be placed as a function block in a house (list grows: electric / magic light later).
Fixed placement lists: each house / work building has a fixed list of what it needs and only that can be placed there (assumptions to confirm: decorations plant / rug / vase / clock stay allowed in houses; creative mode ignores the lists; buildings that already stand are left alone).
Water: wells (buildable), water carriers fetch from springs / lakes / rivers / wells (later levels use livestock to carry more), stored in the warehouse, 1 bucket per citizen per day to survive, THIRST like hunger but faster; showers and toilets use water, without it they get dirty and unusable, refilling with water cleans them; some recipes need water; well / lake / river water can cause disease, more when it stands long; an ice maker turns water into ice; later alchemists treat water with a glass, bottle it and sell it. Open question: is the bucket a good (made by someone) or is water just a number in the store?

## Order of work (proposal; she may change it). Tick when built AND tested
- [x] Phase 0: house level 1-5 (card + Upgrade button, costs) and sadness (no toilet x level, no clothes, no shoes, poor / repeated food from level 3), illness factor, card line, tuning group Sadness.
- [ ] Step 1 (NEXT, wait for her yes on the assumptions above): house level requirements 1-3 + greyed Upgrade button with tooltip + fixed placement lists (houses and work buildings).
- [ ] Step 2: water: wells, water carrier job, water in the warehouse, 1 bucket per citizen per day, thirst.
- [ ] Step 3: disease from standing well / lake / river water.
- [ ] Step 4: toilet and shower use water (dirty and unusable without, refill cleans), recipes that need water; shower uses soap (soap is made at the dyer: 1 meat + 1 coal = 2 soap).
- [ ] Step 5: ice maker + fridge (house level 4).
- [ ] Step 6: carriers with livestock; alchemist treats water, bottles and sells it.
Then the rest of the Warrenwick port (each phase: read its doc in ColonySim/docs first):
- [ ] Leisure need (LEISURE.md): benches, books, tavern, walking, talking; children need more.
- [ ] Church, priest, graves, death by long illness (FAITH.md, GRAVES.md, HEALING.md; hospital beds lower the death chance x0.4).
- [ ] School and teacher (SCHOOL.md). [ ] Skills and XP (skills.gd; the original caps by the HOUSE level). [ ] Money model: town pot, building accounts, taxes (MONEY.md). [ ] Trade and market (TRADE.md). [ ] More workers: composter, crusher, smeltery tool tiers, University / research (COMPOSTER.md, CRUSHER_GLASSBLOWER.md, SMELTERY_TOOLS.md, RESEARCH.md). [ ] Couples' double beds (FAMILIES.md).
- Not ported on purpose (3D only): voxel world, textures, sound mixer, camera, block light, blueprint import, 3D animals.

## Known gaps / small open items (my own list, nothing she asked for yet)
- When lamp and fireplace unlock is MY placeholder (lamp: a glassblower stands; fireplace: a smeltery stands; not in creative mode). Ask her if she wants another rule.
- Shower does not use soap yet (step 4). Shop prices are not set by the player; shops sell no food; one courier per warehouse; nobody walks to the store or the toilet (it is simulated by numbers).
- Mood: no faces on the picture, no anger; church / leisure that lower sadness come with their phases.
- The browser: sprites and cards of dyer, florist, laundry, warehouse, shop, toilet, shower, candle_out, mood line, new Tuning card are untested by eye.
