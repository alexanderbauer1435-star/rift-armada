# Google Play Spiele – Erfolge und Ranglisten für Rift Armada

Stand Fassung 45. Im Spiel gibt es 24 Erfolge und drei Ranglisten; an Google Play gehen sie erst, wenn in `app/pgs.json` die Projekt-ID und die IDs aus der Play Console stehen.

## Einrichten in der Play Console

1. Nutzer gewinnen → Play Games-Dienste → Einrichtung und Verwaltung → Konfiguration: Spiel anlegen, Android-App verknüpfen (Berechtigungsnachweis mit dem SHA-1 des App-Signaturschlüssels von Google Play).
2. Dort Deutsch als zusätzliche Sprache anlegen (Standard: Englisch) – sonst nimmt der Import die deutschen Texte nicht an.
3. Erfolge → »Erfolge importieren« → `rift-armada-erfolge-import.zip` hochladen → als Entwurf speichern.
4. Bestenlisten von Hand anlegen (Tabelle unten), Symbole aus `rift-armada-ranglisten-symbole.zip`.
5. Prüfen und veröffentlichen. Danach die Projekt-ID (Zahl) und die IDs der Erfolge und Ranglisten (beginnen mit CgkI…) in `app/pgs.json` eintragen – der nächste Build enthält die Anbindung.

## Erfolge (770 von höchstens 1000 Punkten)

| Kennung in pgs.json | Name (EN) | Beschreibung (EN) | Name (DE) | Beschreibung (DE) | Punkte |
|---|---|---|---|---|---|
| first | First Victory | Win a skirmish. | Erster Sieg | Gewinne ein Gefecht. | 10 |
| f_alliance | Admiral of the Alliance | Win with The Alliance. | Admiral der Allianz | Gewinne mit The Alliance. | 20 |
| f_mars | Red Marshal | Win with the Martian Republic. | Roter Marschall | Gewinne mit Martian Republic. | 20 |
| f_legion | Golden Lance | Win with the Golden Legion. | Goldene Lanze | Gewinne mit Golden Legion. | 20 |
| f_nexus | Unity of the Nexus | Win with The Nexus. | Einheit des Nexus | Gewinne mit The Nexus. | 20 |
| f_brood | Brood Mother | Win with The Brood. | Mutter der Brut | Gewinne mit The Brood. | 20 |
| hard | Against the Best | Defeat a Hard AI. | Gegen die Besten | Besiege eine KI auf Schwer. | 40 |
| odds | Against the Odds | Win against three or more opponents. | Gegen die Übermacht | Gewinne gegen drei oder mehr Gegner. | 40 |
| blitz | Blitz Victory | Win in under 15 minutes. | Blitzsieg | Gewinne in unter 15 Minuten. | 30 |
| fortress | Untouched | Win without losing a station. | Unberührt | Gewinne ohne eine Station zu verlieren. | 30 |
| ace | Fleet Terror | 50 kills in one match. | Flottenschreck | 50 Abschüsse in einer Partie. | 30 |
| flank | Rear Gunner | 25 rear hits in one match. | Heckschütze | 25 Treffer von hinten in einer Partie. | 30 |
| salvage | Scrap Collector | Salvage 1000 ore from wrecks in one match. | Schrottsammler | Berge 1000 Erz aus Wracks in einer Partie. | 20 |
| super | Last Word | Use a superweapon. | Letztes Wort | Setze eine Superwaffe ein. | 10 |
| keep | Pirate Bane | Capture or destroy the pirate fortress. | Piratenschreck | Erobere oder zerstöre die Piratenfestung. | 30 |
| team | Brothers in Arms | Win with an ally on your team. | Waffenbrüder | Gewinne mit einem Verbündeten im Team. | 20 |
| waves20 | The Seal Holds | Survive 20 waves. | Das Siegel hält | Überlebe 20 Wellen. | 50 |
| daily | Day's Work | Complete a daily challenge. | Tagwerk | Schließe eine Tagesaufgabe ab. | 10 |
| daily7 | Duty Roster | Complete seven daily challenges. | Dienstplan | Schließe sieben Tagesaufgaben ab. | 40 |
| all5 | Master of the Cauldron | Win with all five factions. | Herr des Kessels | Gewinne mit allen fünf Fraktionen. | 80 |
| sortie | On Duty | Complete a daily sortie. | Im Einsatz | Schließe einen Tageseinsatz ab. | 10 |
| streak3 | Three in a Row | Complete the daily sortie on three days in a row. | Drei am Stück | Schließe an drei Tagen in Folge den Tageseinsatz ab. | 30 |
| streak7 | A Week on Duty | Complete the daily sortie on seven days in a row. | Eine Woche im Dienst | Schließe an sieben Tagen in Folge den Tageseinsatz ab. | 60 |
| stars | Star Chart | Earn three stars in every sortie. | Sternenkarte | Hole in jedem Einsatz drei Sterne. | 100 |

Alle Erfolge: nicht schrittweise, von Anfang an sichtbar.

## Ranglisten

| Kennung in pgs.json | Name (EN) | Name (DE) | Format | Reihenfolge | Symbol |
|---|---|---|---|---|---|
| daily | Daily Sortie – Fastest Time | Tageseinsatz – schnellste Zeit | Zeit (Millisekunden) | kleiner ist besser | lb-daily.png |
| xp | Experience | Erfahrung | Zahl, ohne Nachkommastellen | größer ist besser | lb-xp.png |
| streak | Longest Daily Streak | Längste Tagesserie | Zahl, ohne Nachkommastellen | größer ist besser | lb-streak.png |

Symbole neu erzeugen: `node tools/pgs-icons.js`.
