# Warrenwick Pocket (proof of concept)

2D phone game idea after Dragon Quest Builders: you DRAW a house with your finger (wall, window, door, furniture), the BUILDER builds it block by block,
and a space closed by walls/windows/doors is a ROOM. What stands in it names it (bed = bedroom, stove = kitchen, bookshelf = reading corner, table + chair = dining room).
Every room needs a door; windows and decoration raise happiness. 

- **Look:** top-down pixel adventure style (deep warm colours, tufted meadows, field stone walls, plank floors, parchment and wood UI), all own art.
- **View:** Stardew-like (one perspective: front / slightly above), one-storey houses, cutaway rooms (front wall drawn low). Day / Dusk / Night buttons: windows throw beams into the room, lamps and stoves light it, windows of lit rooms glow.
- **World:** one continent with bays and peninsulas on a 4096 x 3072 map (the temperate land alone has about 1.6 million tiles to build on); all land hangs together (there are no ships), rivers need bridges. It has the five biomes of Warrenwick (temperate, desert, rainforest, tundra, snow), sea, rivers, lakes, ice, mountains with passes and forests (`js/world.js`, made from a seed, in squares of 32 x 32 tiles when first looked at; only changes are saved). No building and no walking on water, rock or trees; a **Bridge** crosses water. The builder fells a tree before building there (or with **Demolish**) and keeps the wood.
- **Clicking:** the normal mode is **Select**: a click only selects (person, builder, furniture, room, land) and shows what it is. Building needs a chosen tool; click it again, press Esc or right click to get back to Select (also after **Build**).
- **Looking around:** drag in Select, two fingers (move, spread to zoom), right mouse button, mouse wheel, arrow keys / WASD, **+ −**, **Map** (tap a place to jump there), **Home**.
- **House block** (Furniture > Blocks, first group): makes the rooms joined by doors a home; a house has at most 8 residents and never more than beds. The card of the block shows who lives there.
- **The builder** has a bed and a day like everybody: no work from 21:00 to 06:00.
- **Building:** walls, windows and doors visibly RISE while the builder hammers (with dust); furniture is simply placed (small pop).
- **Graphics are exchangeable:** every picture goes through `js/art.js`. Default = own PIXEL ART made in code (16 x 16 pixel tiles, whole-pixel scaling, dark outlines; own designs, license free). To use own or bought graphics make `themes/<name>/theme.json`
  (`{"name":"x","sprites":{"bed":{"src":"bed.png","tiles":[1,1.4]}}}`; the picture stands on its tile, `tiles` = width/height in tiles) and open the game with `?theme=<name>`. Sprites the theme does not list stay default.
  Ids: floor grass wall wall_low window window_low door bed chair table stove bookshelf plant rug lamp builder (one picture each; no animation frames for themes yet). Check the licence of bought art (public repo!) before committing the files.
- **Stack:** plain JS PWA (no build step), like KnowledgeGarden. `node tools/serve.js` then open http://localhost:8123 .
- **Tests:** `for f in tests/*.test.js; do node "$f"; done` (`bigtown.test.js`: a town of 300 houses must stay quick); pictures `tests/look.html#village|forest|night|desert|snow|map|select`; browser checks: `tests/draw.html` (real pointer drawing), `camera.html` (looking around, bridge, felling), `residents.html`, screenshots `shot.html#mid|day|night|theme` and `land.html#start|river|desert|snow|rain|mountain|map`.
- **Install on Android:** publish with GitHub Pages (Settings > Pages), open the URL in Chrome > "Add to home screen". Not published yet.
- **Not decided yet:** which rooms/furniture each resident level wants (L1 bed ... ), library/restaurant need a work block + worker (a kitchen in a house is not a restaurant).
- Related: the 3D game ColonySim/Warrenwick (private, uses third-party textures) has the same room idea in `scripts/rooms.gd`.

## Looks (themes)
- **own** (default): own pixel art made in code.
- **kenney_rpg**: tiles cut from the CC0 *Roguelike/RPG pack* by Kenney (kenney.nl, CC0 1.0, `themes/kenney_rpg/License.txt`; credit is optional). The theme cuts tiles from the original sheet via `cells` ([column, row, tileY]).
  It has no people, so the builder stays our own. Switch with the **Look** button in the game or `?theme=kenney_rpg`. A MurphysDad CC0 pack (itch.io) was found but not downloaded.
