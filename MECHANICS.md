# Mechanics taken over from Warrenwick (ColonySim)

| Mechanic | State | Rule used here |
|---|---|---|
| Residents: one bed per person | done 2026-11-29 | a bed counts when it stands in a closed room with a door |
| Day and night | done 2026-11-29 | sleep 21:00-06:00 (as in ColonySim); by day they walk around; 1 game hour = 8 s |
| Zones | done 2026-11-29 | rooms joined by doors are one building; residents use all of their own building, elsewhere only rooms open to guests |
| Move-in | PLACEHOLDER | every morning at 06:00 one new resident if a bed is free and nobody is homeless |
| Hunger (saturation 0..20, see ColonySim/docs/HUNGER.md) | not yet | needs a source of food |
| Jobs, tavern guests, money, families | not yet | |

Code: js/citizens.js (pure logic), tests/citizens.test.js, tests/residents.html (in the browser).
