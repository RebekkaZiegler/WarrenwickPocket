# Warrenwick Pocket (proof of concept)

2D phone game idea after Dragon Quest Builders: you DRAW a house with your finger (wall, window, door, furniture), the BUILDER builds it block by block,
and a space closed by walls/windows/doors is a ROOM. What stands in it names it (bed = bedroom, stove = kitchen, bookshelf = reading corner, table + chair = dining room).
Every room needs a door; windows and decoration raise happiness. Three floors (the floor below is shown faintly).

- **Graphics:** all drawn with canvas shapes in `js/game.js` / `tools/make_icons.js` - own work, no third-party assets, so the repo may be public.
- **Stack:** plain JS PWA (no build step), like KnowledgeGarden. `node tools/serve.js` then open http://localhost:8123 .
- **Tests:** `node tests/rooms.test.js`, `node tests/builder.test.js`; browser checks: `tests/shot.html` (screenshot of a built house), `tests/draw.html` (real pointer drawing).
- **Install on Android:** publish with GitHub Pages (Settings > Pages), open the URL in Chrome > "Add to home screen". Not published yet.
- **Not decided yet:** which rooms/furniture each resident level wants (L1 bed ... ), library/restaurant need a work block + worker (a kitchen in a house is not a restaurant).
- Related: the 3D game ColonySim/Warrenwick (private, uses third-party textures) has the same room idea in `scripts/rooms.gd`.
