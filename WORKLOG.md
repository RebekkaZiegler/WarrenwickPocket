# WarrenwickPocket - work log (newest first; the per-action file log is the cleanup log in the Claude memory folder, rows up to 546)

## 2026-12-06 (one very long day, 50+ commits, all local, none pushed)
Rebekka's wishes and what became of them (all numbers PLACEHOLDERS unless MECHANICS.md says "Warrenwick"):
- Phase 0 of the Warrenwick port (b155835): house level 1-5, sadness (js/mood.js), card line, tuning group "Sadness". Found and fixed: a comment swallowed `c.state = 'eating'` in eatMeal (test in tests/mood.test.js).
- Wash quote on the resident card (3557dcf); lamp / fireplace locked at first (843f466); toilet + shower hygiene (35484a2).
- Warehouse economy: courier buys surplus with warehouse funds, markup stays in the funds, shop block, workshop purses, workshops buy ingredients, everybody pays, builder fetches nothing (courier does), courier levels (61df573 ... 070cced); creative Tuning card with 70 numbers (af5a583, 30476d1).
- Candles (17c90e7, a670742), clothes and shoes drawn on residents (7082318), florist + dyer + coloured / detailed clothes (16459f0), laundry with dirt, soap and durability (a2b62fa, add9139), flower powder (289fa14).
- Earlier the same day: weather and seasons, paths / snow / leaves, farm crops, baker, dairy, herders, planter, beekeeper, hospital + alchemist + illness, fisher, chef, nutrition, food poisoning, weather illness, clothes worn.
- Her old save was deleted (key v7 -> v8).
Workflow trouble of the day and the fix: I invented work instead of answering her questions (the Stop hook finish_check.py forced "next steps"). New hooks: question_context.py, question_guard.py, answer_first_check.py; finish_check.py rewritten (~/.claude/hooks). Rules in TODO.md.
Planning done (nothing built): house level requirements + water system, see TODO.md.
