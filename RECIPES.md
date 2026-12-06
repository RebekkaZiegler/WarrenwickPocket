# Recipes of Warrenwick (for going through them together)

Source: `ColonySim/scripts/cooking.gd` (read 2026-12-04). Pocket today knows ONE dish ("meal", 1 grain -> 1 meal, kitchen) plus the preserved forms (cured, smoked, flour). Everything below is what the original does; the right-hand column says what Pocket would need first.

## Kitchen chain at a glance
| Who | What | Needs in Pocket (missing) |
|---|---|---|
| Cook (furnace) | raw meat, cod, salmon, pufferfish, tropical fish -> cooked (0.2 h each); fuel: 1 coal cooks 8 items, 1 log/plank 1.5 | meat, fish, fish traps/hunting, fuel use at the kitchen |
| Cook (dairy) | 6 milk -> 3 butter, 4 milk -> 2 cheddar, 2 milk -> 1 feta, 2 milk -> 2 yoghurt, 4 milk -> 2 cream cheese (keeps 8 of each) | cows, milk |
| Baker (Pocket: Baker block + job, bread + flatbread done 2026-12-06) | dough + furnace -> bread, cookies, muffins, cakes ... (recipes below) | wheat flour as ingredient, butter, eggs, honey, sugar |
| Chef (kitchen, level 4) | 15 dishes from stock (below) | vegetables, meat, eggs, bowls |
| Cook, "by the way" | salt/smoke meat+fish, vinegar, pickle, dry, brew | DONE: salt, smoke, vinegar, pickle, dry (2026-12-06); missing: meat/fish, wine and beer |

## Baker recipes (ingredient -> product, building level)
- 3 wheat -> bread dough (1), level 1; baked to bread (0.3 h)
- 2 wheat + 2 (crop 14) -> cookie dough (8), level 2
- 2 durum + 1 butter -> manchet dough (2), level 1
- 1 durum + 1 butter + 1 honey -> lembas scone, level 1
- 1 durum + 1 butter + 1 sugar + 1 egg + 1 berry -> muffin dough, level 1
- 8 durum + 1 honey -> sugary bread (4), level 3
- 8 durum + 1 milk -> milky bread (4), level 4
- 2 durum -> flatbread (2), level 1
- 3 wheat + 3 milk + 2 sugar + 1 egg -> cake batter -> cake, level 4
- 1 pumpkin + 1 sugar + 1 egg -> pumpkin pie, level 3
- 2 durum + 2 tomato + 1 garlic + 1 cheddar + 2 mushroom -> mushroom pizza, level 4
- 8 durum + 1 gold ingot -> golden bread (4), level 5
- cream cheese 2 + 1 durum + 1 butter + 1 sugar + 2 eggs -> plain cheesecake, level 4; + peppermint + 2 cocoa -> mintchoco cheesecake
- 3 durum + 2 tomato + 1 garlic + 1 cheddar -> cheese pizza (2), level 4
- Sweet dishes (cakes, cookies, muffins ...) need no salt (Rebekka 2026-12-04).

## Chef dishes (all level 4; the chef keeps 6 of each ready)
| Dish | Ingredients |
|---|---|
| Stew trencher | 1 manchet bread, 1 tomato, 1 cabbage, 2 onion |
| Steak dinner | 2 garlic, 1 onion, 1 manchet, 1 meat, 2 potato |
| Schnitzel | 2 durum, 1 manchet, 1 meat, 1 egg, 1 potato |
| Lamb stew | 1 onion, 1 garlic, 2 carrot, 2 potato, 1 mushroom, 1 cabbage, 2 meat |
| Hand pie | 2 durum, 1 garlic, 1 mushroom, 1 onion, 1 meat |
| Fish dinner | 2 garlic, 2 cabbage, 1 onion, 1 fish, 1 mushroom |
| Eggplant dolma | 1 eggplant, 1 feta, 1 garlic, 1 tomato, 1 durum, 1 onion |
| Borscht | garlic, onion, 1 chicken broth, potato, 2 beetroot, 1 bowl |
| Pita hummus | 1 flatbread, 2 chickpea, 1 eggplant, 1 onion, 1 garlic |
| Spicy eggplant | 2 chilli, 2 eggplant, 1 garlic, 1 onion, 1 bowl |
| Stuffed pepper | 1 cooked rice, 1 bell pepper, 1 tomato, 1 carrot, 1 garlic, 1 eggplant |
| Stuffed pita | 1 flatbread, 1 tomato, 1 onion, 1 eggplant, 1 garlic |
| Tacos | 1 chilli, 1 garlic, 1 tortilla, 1 meat, 1 tomato |
| Ramen | 1 dried kelp, 1 garlic, 1 onion, 1 raw noodle, 2 soy sauce |
| Sushi roll | 1 cooked rice, 1 cod, 1 garlic, 1 dried kelp, 1 onion |

Preparations (made by the chef, nobody eats them): bowl (3 planks -> 4), cooked rice (rice + bowl), chicken broth (garlic + onion + meat + 2 bowls -> 2), cornmeal (4 corn -> 3), tortillas (2 cornmeal -> 2), raw noodle (1 durum), soy sauce (1 soy).

## Questions to settle together (nothing is built from this yet)
1. DECIDED 2026-12-06 (Rebekka: "alles was es auch im 3d spiel gab"): the farm grows every field crop of the 3D game, by biome (js/crops.js). Next: pickling, drying, vinegar from these crops; baker and chef lines.
2. Meat and fish: hunting, fishing, herding? (they unlock curing and smoking as in the original)
3. Which dishes first: the simple baker line (bread, flatbread, cookies) or the chef line?
4. Does Pocket keep the generic "meal" next to real dishes, or are real dishes the only food?

## Baker levels in Pocket (2026-12-06)
Same as Warrenwick: the building level blocks the recipes (L1 bread, flatbread, muffin, manchet, lembas scone; L2 cookies (done); L3 pumpkin pie, sugary bread; L4 cake, milky bread, mushroom pizza, cheesecake; L5 golden bread). Pocket has levels 1-5 on the Baker block now; what is baked today: bread + flatbread (L1) and golden bread (L5). The rest needs: butter, eggs, sugar (planter), honey (beekeeper), milk and cheese (cows), cocoa (tree fruit).

## Ingredient chains (2026-12-06, Rebekka: "alles der reihe nach")
Done: eggs/milk/meat/wool/leather (herders), dairy (cook), sugar and paper (planter). Honey done 2026-12-06 (beekeeper; lembas scone L1 and sugary bread L3 at the baker; medicine at the alchemist). Cocoa done 2026-12-06 (cookies L2, mint-choc cheesecake L4). Open: trade for what the land lacks (sugar in the desert and snow; temperate and tundra have sugar beet), the chef's 15 dishes.
