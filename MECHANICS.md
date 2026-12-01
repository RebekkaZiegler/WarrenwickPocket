# Mechanics taken over from Warrenwick (ColonySim)

Source of the numbers: ColonySim `scripts/settlers.gd`, `guests.gd`, `families.gd`, `relations.gd`, `sleeping.gd`, docs `TAVERN.md`, `FAMILIES.md`.

| Mechanic | State | Rule here |
|---|---|---|
| Beds, day and night | done 2026-11-29 | one bed per person (the builder too, first in line), in a closed room with a door; sleep 21-06 (the builder stops working then); without any bed one lies on the floor; 1 game hour = 8 s. Without a bed: tavern guest bed, else the Town Hall floor, else on the spot |
| Zones | done 2026-11-29 | rooms joined by doors are one building; residents use their whole building, elsewhere only rooms open to guests; guests and homeless only what is open to guests |
| Doors in side walls | done 2026-12-02 | a door also goes into a wall running north-south (drawn edge-on as a framed door); windows still only in front walls. Before, the passage had to be an empty tile, which left the room open = not a room |
| Household money | DECIDED 2026-12-02, not built | comes from WAGES of a profession (so jobs come first: work blocks + workers). Shown on the house card; counts in the chance of a child (`birthChance`). Idea, only if the player wants it: once a year TAX RETURNS (a refund to the households) when the colony has done well and has a lot of money - how far into management the game goes is open |
| Friend's bed | done 2026-12-02 | at night somebody who has no home or is more than 40 tiles from their own bed sleeps in a FREE home bed of a house where a friend lives (friendship above 50 %); given back in the morning. (A free home bed always becomes the home of a homeless person first, so in practice this is for those who cannot get home in time) |
| Chance of a child | done 2026-12-02 | no hard limit of 2 any more: up to 2 children the plain chance (couple 12 %, single 4 %, a little more in a happy house); from the 2nd on it halves with every child and is multiplied by happiness squared (window + decoration, 3 per room = fully happy) - an unhappy house has no third child. Money counts once households have money (hook is in `birthChance`) |
| House block | done 2026-12-02 | block in Furniture > Blocks (first group, with what each block needs). A building (rooms joined by doors) is a HOME only with a House block in a closed room with a door; residents = beds, at most 8 per house; chests only add storage. Click on the block: card with residents, beds, rooms, chests. Not yet: household money and stores (need goods and wages first), renaming |
| Town Hall | done 2026-11-29 | "Town Hall desk" in a closed room with a door. 3 settlers come with it. Invite 2: 200 money, each time x1.5, arrive after 24 h; needs a free home bed or guest bed. Start money 1000 |
| Tavern guests | done 2026-11-29 | building with a "Tavern bar"; beds in a public room of it = guest beds, the homeless first. 06:00: 55 % per tavern, 1-2 guests, arrive 16:00-19:30, pay 12, leave 08:00 |
| Visitors + recruiting | done 2026-11-29 | only while nobody is homeless: 35 % per day, purse 60-140, 40 % musicians (pay nothing, never bored); boredom +2/h, evening talks -8; leave when bored (85), broke or without bed; recruit into a free home bed |
| Friendship, couples, children | done 2026-11-29 | +1/h near each other, +2/h same building; 75 % both ways -> 50 % a day (18:00) a couple, relatives (3 generations) never; 05:00: couple 12 % birth, single 4 % adoption, free bed, max 2; grown after 2880 h; 5 days later own home |
| Move-in every morning | removed | was a placeholder |
| World: biomes and water | done 2026-12-01 | from `biomes.gd` / `terrain.gd`: same biome layout, snow only borders tundra or sea, rainforest only desert, temperate or sea; mountain ranges with passes; many rivers and lakes, the desert nearly dry with oases. Standing water in the snow is ice. since 2026-12-02 a continent on a 4096 x 3072 map (shape made of lumps of land per biome place, necks between neighbours, peninsulas and bays; islands removed so that all land hangs together), more mountain ranges and lone massifs; every biome occurs in at least two separate regions. Rivers work like real ones: a height for the land, water flows down to the sea, rain adds up (much in rainforest, little in desert), rivers join and widen; lakes are few, of very different sizes, more in the north. Own noise: not the identical map |
| Trees and forests | done 2026-12-01 | from `trees.gd`: oak, birch, spruce, small spruce, dwarf birch, jungle giant and jungle tree, palm; forests and single trees in temperate, few in tundra, dense rainforest with clearings, palms at desert water, none in snow. Trees never come back. The builder fells them (wood amounts are placeholders) |
| Bridge | new here | rivers would cut people off, so a bridge (2 wood a tile) can be drawn over water |
| Newcomers on the big map | changed 2026-12-01 | they appear about 20 steps from the Town Hall / tavern and leave the same way |

Not taken over from the world: weather and seasons (also no frozen tundra lakes in winter, no bare trees), waterfalls, flowing water, animals, one colony per biome.

**Big map (2026-12-01):** only tiles with something on them are stored and searched; land is made when needed (`land.need`); ways are searched nearest-first or aimed (`js/search.js`) with a limit; rooms are searched beside walls only, and a closed space of more than 900 tiles counts as open country. Never loop over the whole map.

**Walking (2026-12-01), one rule for builder, residents and guests** (`World.blocked`): no way through walls, windows, furniture one cannot step on, both tiles of a bed, trees, mountains or open water (bridges and ice carry); never slantwise past a corner. The builder takes the shortest real way, does not wall himself in, does not cut off other jobs, fells trees that only stand in his way, and the game says when he cannot get to a job (a door or bridge is missing). Test: tests/walking.test.js looks at every mover in every frame.

Different from Warrenwick, because this game lacks the thing: "near" = same room or 2 tiles (the map is small; there 8 blocks); no shared work (+2 there); couples/births do not check hunger or illness; guests have no riding animals, order no food or drinks.
Not taken over yet: hunger and food, jobs, money beyond invitations and rooms (wages, taxes), old age and death, sadness, couples' double beds, family names.
Traders: in Warrenwick the caravans trade goods only, they bring no people.

Code: js/population.js (who comes and goes), js/citizens.js (beds, day, walking). Tests: tests/population.test.js, citizens.test.js, residents.html (browser, by clicks; #panel, #night).
