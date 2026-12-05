# Ideen (To-do, noch nicht gebaut)

**Reihenfolge:** Erst wird die Kolonie weitergebaut. Nichts auf dieser Seite wird angefangen, bevor es drankommt.

## Rezepte, Salz und Haltbarmachen (Rebekka, 2026-12-04)

- Nicht jedes Gericht braucht Salz (süße Gerichte zum Beispiel nicht). Salz ist vor allem fürs Pökeln da.
- Lebensmittel sollen haltbar gemacht werden können. Im großen Spiel ist das gebaut (docs/STATUS.md 2026-11-23, scripts/spoilage.gd): roh 60 Tage, gekocht 15 Tage, haltbar gemacht 540 Tage, feucht x2, Schädlinge x2, täglich 06:00; Koch pökelt Fleisch/Fisch mit Salz, macht Essig aus Obst, legt Gemüse ein (Glasflasche + Essig), räuchert, trocknet; Bäcker macht Mehl; Lebensmittelvergiftung 0,5 % pro Mahlzeit. (Ich hatte das erst übersehen und Zahlen geschätzt - Rebekka hatte recht.)
- Hier schon da: Verderb mit den Zahlen des großen Spiels, Pökeln mit Salz (siehe MECHANICS.md). Noch offen: Essig/Einlegen, Mehl, Räuchern, Trocknen, Vergiftung.
- **Als Nächstes gemeinsam:** die Rezepte durchgehen (welches Gericht braucht Salz, welches nicht, wie lange hält was, Trocknen, Räuchern, Einlegen, Fleisch und Fisch) und dann die eine allgemeine Mahlzeit durch echte Gerichte ersetzen.

## Besondere Orte und Entdeckerreisen (Idee vom 2026-12-01)

**Die Idee**
- Besondere Orte (POIs) in der Welt, zum Beispiel eine Ruine, eine Höhle oder ein Wüstentempel.
- Kann, muss nicht: Manche sind kleine begehbare Instanzen.
- Dort gibt es passenden Loot und vielleicht kleine Geschichten.
- Ziel: ein Anreiz, mit einem Entdecker zu reisen, also etwas Abenteuer im Koloniespiel.
- Der Entdecker muss ein kleines Zelt und Proviant mitnehmen, später vielleicht auch ein Reittier.
- Als Vorbild anschauen: wie RimWorld Reisen regelt.

**Wie RimWorld Reisen regelt** (Quelle: [RimWorld Wiki, Caravan](https://rimworldwiki.com/wiki/Caravan), gelesen am 2026-12-01 über eine Zusammenfassung; die Seite ist im Wiki als unvollständig markiert, Zahlen vor dem Übernehmen nachprüfen)
- **Aufbruch:** Man stellt zusammen, wer mitkommt, mit welchen Tieren und welchem Gepäck. Mit Packtieren dauert das Beladen länger.
- **Proviant:** Gegessen wird aus dem Reisegepäck, eine Anzeige nennt, für wie viele Tage es reicht. Unterwegs kann man Nahrung sammeln, je nach Gegend, Können und Jahreszeit. Essen verdirbt unterschiedlich schnell, Reiseproviant gar nicht.
- **Traglast:** Wie viel jemand trägt, hängt von der Körpergröße ab (Mensch 35 kg, Esel 49 kg, Pferd 84 kg). Mehr Last bedeutet langsameres Reisen.
- **Reittiere:** Sie machen schneller (Pferd etwa 1,6-fach, Esel etwa 1,3-fach).
- **Tagesablauf:** gereist wird von 6 bis 22 Uhr, nachts wird gerastet.
- **Gelände:** Schwieriges Gelände bremst, Straßen helfen.
- **Zelte und Schlafausrüstung, Quests:** Dazu sagt die Seite nichts.

**Nicht übernehmen:** Überfälle, Raubzüge und Gefangene aus RimWorld. Warrenwick ist ein wholesome Spiel.

**Was dafür schon da ist:** die große Welt mit Biomen (passende Orte je Biom), Wege über Land und Brücken, Bewohner mit eigenen Betten.
**Was vorher gebraucht wird:** Gegenstände mit Lager (für Proviant, Zelt und Loot), Essen und Berufe.

## Geld und Balancing (To-do, Entscheidungen von 2026-12-02, noch nicht gebaut)
Erst gründlich durchdenken, nicht in einem Zug bauen.

- **Lohn:** Vorerst für alle gleich (20 pro Tag, Platzhalter). Pro Beruf verschieden kommt erst mit dem Balancing.
- **Lohn nur für Arbeit:** Verdient wird nur so viel, wie gearbeitet wird. Heute zählt jede Stunde am Block als Arbeit (2 pro Stunde, Platzhalter); wer nicht am Arbeitsplatz ist, bekommt nichts. Offen: wer am Block untätig herumsteht, weil es nichts zu tun gibt (keine Gäste), soll weniger oder nichts bekommen - dafür braucht es echte Arbeit am Block.
- **Bürger zahlen selbst:** Was Bewohner kaufen, bezahlen sie aus ihrem eigenen Geld bzw. dem Haushaltsgeld.
- **Wer bezahlt das Bauen:** Das Bauen kommt aus den Stadtfunds, zumindest Upgrades der Stufe 1. Mehr als Basic-Möbel kommen wohl aus den Hausfunds. Offen: wo genau die Grenze liegt (heute bezahlt das Bauen niemand, der builder nutzt nur Material).
- **Jährliche Steuerrückzahlung:** Nur wenn der Spieler es will und die Kolonie gut gewirtschaftet hat. Offen, wie weit das Spiel ins Management gehen soll.
- **Essen aus Truhen:** Entschieden: Truhen im Haus gehören den Bewohnern, die Truhe in der Town Hall ist das Spendenlager für Bedürftige (spenden Bürger, die glücklich und gut versorgt sind, zufällig). Offen: Der Spieler als Geber oder Verteiler, Geld als Spende, Preise im Verhältnis zum Lohn.
- **Offen:** Wie hoch Löhne, Preise und Baukosten im Verhältnis stehen, damit weder die Stadtkasse noch die Haushalte leerlaufen oder überquellen.

## RimWorld-style workbenches and shelves (Rebekka 2026-12-05)
Done (first slice): a chest shows icons + numbers of its three biggest piles; a work block with a worker shows a progress bar (the working hour) and the icon of its product.
RimWorld rules to take over next (source: rimworldwiki.com/wiki/Bills, /Shelves, /Stockpile_zone):
- BILLS at a workbench (DONE 2026-12-05, tests/bills.test.js; card of a work block: choose product + amount, Add times / until / forever, Pause, Remove, Back to automatic; a block that never had an order works as before, one that had orders does only those): a list of orders per block, each "Do X times", "Do until you have X" (counts what is in the stores) or "Do forever"; can be paused; a bill is skipped when its ingredients are missing. Pocket's blocks today make their one recipe on their own: bills would let Rebekka choose what the cook, smith or smeltery makes and how many.
- INGREDIENT RADIUS per bill (workers only fetch from stores within it), shown as an outlined area when hovering.
- SHELVES / STORAGE SETTINGS: every store has a filter (which goods it takes) and a priority; haulers bring goods to the higher priority store; linked shelves share settings. Pocket's chests take everything today: filters + priority would let her make a food store, a tool store, a coal store.
- A shelf holds a fixed number of items per tile; the items are drawn on it (done for chests: top 3 piles).
