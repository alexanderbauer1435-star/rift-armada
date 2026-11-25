# Google Play Spiele einrichten (Fassung 41)

Solange `app/pgs.json` keine Projekt-ID enthält, ist Google Play Spiele **nicht** in der App: kein Google-SDK, keine
Verbindung, kein Abschnitt im Profil. Erst mit eingetragener ID wird die Anbindung gebaut – und auch dann verbindet sich
das Spiel erst, wenn ein Spieler im Profil auf »Anmelden« tippt.

## 1. Projekt anlegen

Play Console → Rift Armada → **Wachstum → Play Games-Dienste → Einrichtung und Verwaltung → Konfiguration**.
»Nein, mein Spiel verwendet noch keine Google APIs« → Projekt erstellen. Oben steht danach die **Projekt-ID**
(eine lange Zahl, z. B. `123456789012`).

## 2. Anmeldedaten

Unter **Anmeldedaten → Anmeldedaten hinzufügen → Android**: App `com.riftarmada.game`, als Signatur den
**App-Signaturschlüssel von Google Play** (SHA-1 unter *Testen und veröffentlichen → App-Integrität*). Falls verlangt,
den OAuth-Zustimmungsbildschirm in der Google Cloud Console ausfüllen (Name, Kontakt rtsgame2026@gmail.com).

## 3. Erfolge (24)

Unter **Erfolge** je Zeile aus `achievements.csv` einen Erfolg anlegen: Name, Beschreibung (Englisch als Standard, Deutsch
als Übersetzung), Punkte, Symbol aus `icons/ach_<key>.png` (512 × 512). Summe der Punkte: 975 (Höchstwert 1000).

## 4. Ranglisten (3)

| key | Name | Format | Sortierung |
|---|---|---|---|
| daily | Daily sortie – best time / Tageseinsatz – Bestzeit | Zeit (Millisekunden) | niedriger ist besser |
| xp | Experience / Erfahrung | Zahl | höher ist besser |
| streak | Longest daily streak / Längste Serie | Zahl | höher ist besser |

Symbole: `icons/lb_<key>.png`.

## 5. Gespeicherte Spiele

Unter **Eigenschaften**: »Gespeicherte Spiele« auf **An** (für die Sicherung des Fortschritts).

## 6. Testen und veröffentlichen

Unter **Tester** die Testgruppe eintragen, dann mit der Test-Version prüfen. Erst danach unter
**Veröffentlichen** die Play-Games-Konfiguration freigeben.

## 7. Kennungen ins Spiel

Unter **Erfolge** (oder **Ranglisten**) → **Ressourcen abrufen** → Android (XML). Diese Liste und die Projekt-ID in
`app/pgs.json` eintragen (oder Claude schicken). Beim nächsten Bau ist Google Play Spiele in der App.

## 8. Datensicherheit

Vor der Veröffentlichung der Version mit Google Play Spiele den Abschnitt **Datensicherheit** prüfen: Mit Anmeldung
werden Spielfortschritt (Erfolge, Ranglistenwerte, Sicherung) über Google Play Spiele übertragen. Die
Datenschutzerklärung (store/datenschutz.html, Abschnitt 4) beschreibt das bereits.
