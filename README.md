<p align="center"><img src="custom_components/kidquest/brand/logo@2x.png" alt="KidQuest" height="96"></p>

<p align="center"><b>Aufgaben, Sterne und Belohnungen für die ganze Familie, direkt in Home Assistant.</b><br>
Deutsch 🇩🇪 · English 🇬🇧 · <a href="#english">English version below</a></p>

<p align="center">
<img src="https://img.shields.io/badge/HACS-Custom-41BDF5" alt="HACS">
<img src="https://img.shields.io/badge/Home%20Assistant-2024.8%2B-18bcf2" alt="HA">
<img src="https://img.shields.io/badge/Sprache-DE%20%7C%20EN-8b5cf6" alt="DE EN">
</p>

![Kinderansicht](docs/kid-tasks.png)

## Was kann KidQuest?

- **Eine Karte für alles.** Die Karte erkennt, wer davor sitzt: Eltern sehen die Familienübersicht mit Elternbereich, ein Kind mit eigenem Benutzer sieht nur seine eigenen Aufgaben.
- **Sofort in der Seitenleiste.** Nach der Einrichtung steht KidQuest ohne eine einzige Zeile YAML in der Seitenleiste.
- **Elternbereich in einer Sekunde.** Über das 🔒 oben rechts oder durch langes Drücken auf Logo bzw. Avatar. Auf dem Kinder-Tablet schützt ein Eltern-PIN, die Prüfung passiert auf dem Server.
- **Aufgaben, die mitdenken:** täglich, an bestimmten Wochentagen, wöchentlich, monatlich oder einmalig, mit Uhrzeit, Pflichtaufgaben, mehrfach pro Tag und optionalem Abzug bei verpassten Aufgaben. Eine Aufgabe kann **mehreren Tageszeiten** gehören, z. B. Zähne putzen morgens und abends. Das Kind sieht jede Tageszeit erst, wenn sie dran ist, mit einer kleinen Vorschau „Später heute“.
- **Mehrmals am Tag ohne Kachel-Flut:** Spülmaschine 3× am Tag ist eine einzige Kachel mit Zähler („2 von 3“). Optional mit Mindestabstand, z. B. erst nach 2 Stunden wieder abhakbar.
- **Bonus nach Bewertung 🏅:** Beim Freigeben bewertest du die Aufgabe und KidQuest gibt automatisch Extrapunkte. Wahlweise per Schulnote (Arbeitsblatt, Test), mit 1 bis 5 Sternen (Zimmer aufräumen, Tisch decken) oder mit eigenen Stufen wie „Blitzblank“ oder „Ohne Erinnerung“.
- **Über 300 Symbole mit Suche:** Einfach „Hund“, „Zähne“ oder „Fußball“ eintippen. Eigene Emojis und Home-Assistant-Symbole (`mdi:…`) gehen auch.
- **Serien-Bonus 🔥** für mehrere Tage am Stück. Du legst fest, welche Aufgaben für die Serie zählen. Das Kind sieht sie mit 🔥 markiert und einen Serien-Balken, wie viele noch fehlen. Dazu Wochen-Rangliste für Geschwister, Konfetti und Töne beim Abhaken.
- **Schöner Shop** mit eigenen Fotos. Bilder werden vor dem Hochladen verkleinert und **nie abgeschnitten**: Das ganze Bild ist zu sehen, der Rand wird mit einer unscharfen Version des Bildes gefüllt. Bestand, Sichtbarkeit pro Kind und Übergabe-Liste inklusive.
- **Belohnungen mit Geräten verbinden 🎮:** Bildschirmzeit für die Switch schaltet z. B. eine Steckdose für 30 Minuten ein und danach automatisch wieder aus. Alternativ wird ein Zahlenwert erhöht oder ein Skript gestartet.
- **So kommt die Belohnung beim Kind an:** abholen, vorbeibringen, Termin ausmachen, sofort gültig oder automatisch über Home Assistant. Das Kind liest beim Einlösen genau, wie es weitergeht, z. B. „Such dir mit Papa einen passenden Termin aus. 📝 Am Wochenende“.
- **Animierte Avatare** für die Kinder und **18 Animationen für Belohnungen:** z. B. schweben, hüpfen, wackeln, Herzschlag, abheben, Glanz oder Regenbogen. Animierte GIFs bleiben animiert.
- **Benachrichtigungen nach Wahl:** in Home Assistant (Glocke), als Push mit Freigeben-Knopf aufs Handy oder über andere Dienste wie Telegram.
- **Für Handy und Tablet gemacht:** große Tippflächen, Fenster als Bottom-Sheet auf dem Handy, kein Zoomen beim Tippen. Mit nur einem Kind startet die Karte direkt in dessen Ansicht.
- **Dashboard-Code auf Knopfdruck** im Elternbereich, auch als komplettes Dashboard mit eigener Ansicht pro Kind.
- **Sensoren und Aktionen** für eigene Automationen, z. B. ein NFC-Tag am Zahnputzbecher.

| Shop | Elternbereich | Belohnung bearbeiten |
|---|---|---|
| ![Shop](docs/kid-shop.png) | ![Eltern](docs/parent-overview.png) | ![Editor](docs/reward-editor.png) |

| Handy | Bewertung beim Freigeben |
|---|---|
| ![Handy](docs/mobile.png) | ![Note](docs/grade.png) |

---

## Installation

### Variante A: über HACS (empfohlen)

1. Öffne in Home Assistant **HACS**.
2. Tippe oben rechts auf die drei Punkte **⋮** und wähle **Benutzerdefinierte Repositories**.
3. Trage bei **Repository** `https://github.com/Snake-23/kidquest` ein, wähle als **Typ** `Integration` und tippe auf **Hinzufügen**.
4. Suche in HACS nach **KidQuest**, öffne es und tippe unten rechts auf **Herunterladen**.
5. Starte Home Assistant neu: **Einstellungen → System → oben rechts ⏻ → Home Assistant neu starten**.

### Variante B: von Hand

1. Lade dieses Repository als ZIP herunter und entpacke es.
2. Kopiere den Ordner `custom_components/kidquest` in den Ordner `config/custom_components/` deiner Home-Assistant-Installation (z. B. mit dem Add-on *File editor* oder *Samba*). Danach gibt es den Pfad `config/custom_components/kidquest/manifest.json`.
3. Starte Home Assistant neu.

> Eine eigene Ressource für die Karte musst du **nicht** anlegen. Die Integration lädt die Karte selbst.

---

## Einrichtung (in wenigen Schritten)

1. **Einstellungen → Geräte & Dienste → Integration hinzufügen** (unten rechts) → nach **KidQuest** suchen.
2. **Währung wählen:** Sterne, Münzen, Diamanten … oder etwas Eigenes.
3. **Kinder eintragen:** z. B. `Lio, Mia`. Avatar und Farbe kannst du später in der Karte ändern.
4. **Eltern & PIN:** Admins sind automatisch Eltern. Wähle hier weitere Eltern (z. B. deine Partnerin), trag ein, wie euch die Kinder nennen (z. B. `Mama, Papa`), und vergib einen **Eltern-PIN** (4 bis 8 Ziffern). Der PIN wird für das gemeinsame Kinder-Tablet gebraucht.
5. **Benachrichtigungen:** in Home Assistant (Glocke), aufs Handy und/oder über weitere Dienste.
6. **Regeln & Abläufe:** Lass „Beispiel-Aufgaben und Belohnungen anlegen“ an, dann ist sofort alles mit Leben gefüllt.

Fertig. In der Seitenleiste erscheint **KidQuest** 🛡️.

---

## Loslegen

### Der schnellste Weg: die Seitenleiste
Tippe in der Seitenleiste auf **KidQuest**. Als Elternteil siehst du alle Kinder. Ein Tipp auf ein Kind öffnet dessen Ansicht, das 🔒 oben rechts öffnet den Elternbereich. Die Zahl am Schloss zeigt, wie viele Aufgaben auf deine Freigabe warten.

### Auf einem eigenen Dashboard
Dashboard öffnen → **✏️ Bearbeiten** → **Karte hinzufügen** → nach **KidQuest** suchen. Oder ganz unten **Manuell** wählen und einfügen:

```yaml
type: custom:kidquest-card
```

Mehr braucht es nicht. Im Elternbereich unter **Dashboard** findest du weitere fertige Varianten mit Kopieren-Knopf:

| Variante | YAML | Wofür |
|---|---|---|
| Automatisch | `type: custom:kidquest-card` | erkennt Eltern und Kinder selbst |
| Ein Kind | `mode: kid` + `child: Lio` | Tablet im Kinderzimmer |
| Eltern-Cockpit | `mode: parent` | Freigaben und Punkte |
| Familien-Wand | `mode: family` | alle Kinder nebeneinander, z. B. Wandtablet |

Zusätzlich gibt es dort ein **komplettes Dashboard** (Familie, eine Ansicht pro Kind, Eltern) zum Einfügen in den Rohkonfigurationseditor eines neuen Dashboards.

### Damit ein Kind nur seine eigene Ansicht sieht
1. **Einstellungen → Personen → Person hinzufügen**, Name z. B. „Lio“, **Darf sich anmelden** einschalten, Benutzername und Passwort vergeben. **Kein** Administrator.
2. In KidQuest **Elternbereich → Kinder → Lio** öffnen und unter **Eigener HA-Benutzer** den neuen Benutzer wählen.
3. Auf Lios Tablet mit diesem Benutzer anmelden. Lio sieht jetzt nur noch seine Aufgaben, seinen Shop und seine Erfolge.

### Gemeinsames Tablet für mehrere Kinder
Melde das Tablet mit einem normalen Benutzer an (nicht verknüpft, kein Admin). Die Karte zeigt dann **„Wer bist du?“** mit allen Kindern. Eltern kommen über 🔒 oder langes Drücken auf das Logo und den PIN in den Elternbereich. Nach 5 Minuten ohne Bedienung sperrt sich der Elternbereich wieder.

---

## Kartenoptionen

Alles lässt sich auch im visuellen Karteneditor einstellen.

| Option | Werte | Standard |
|---|---|---|
| `mode` | `auto`, `kid`, `parent`, `family` | `auto` |
| `child` | Name oder ID des Kindes (nur bei `mode: kid`) | erstes Kind |
| `theme` | `dark` (Aurora), `light`, `auto` | `dark` |
| `language` | `auto`, `de`, `en` | `auto` |
| `parent_button` | Schloss-Knopf anzeigen (`false` = nur langes Drücken aufs Logo) | `true` |

---

## Einstellungen

Die meisten Einstellungen findest du bequem im **Elternbereich → Einstellungen**. Die Grundeinstellungen gibt es zusätzlich unter **Einstellungen → Geräte & Dienste → KidQuest → Konfigurieren**.

| Einstellung | Was sie bewirkt |
|---|---|
| Freigabe durch Eltern | Standard für neue Aufgaben. Pro Aufgabe einfach an oder aus. |
| So nennen euch die Kinder | Ein Name pro Elternteil, z. B. Mama und Papa (bis zu 4 Personen). |
| Kinder dürfen zurücknehmen | Ein Kind kann ein versehentliches „Erledigt“ zurücknehmen, solange es noch nicht bestätigt ist. |
| Shop-Sperre | Der Shop öffnet erst, wenn alle Pflichtaufgaben des Tages erledigt sind. |
| Unerledigtes mitnehmen | Verpasste Aufgaben bleiben als „überfällig“ stehen, statt über Nacht zu verfallen. |
| Neuer Tag beginnt um | Uhrzeit, zu der tägliche Aufgaben neu verteilt werden (z. B. 03:00). |
| Serien-Bonus | Bonuspunkte, wenn an X Tagen in Folge alles geschafft wurde. |
| Rangliste | Wochen-Rangliste der Geschwister anzeigen oder ausblenden. |
| Töne, Konfetti | Belohnungseffekte beim Abhaken. |
| Seitenleiste | KidQuest-Eintrag in der Seitenleiste ein- oder ausblenden. |
| Eltern & PIN | weitere Eltern-Benutzer und den PIN für das Kinder-Tablet. |
| Benachrichtigungen | Handys der Eltern, die bei wartenden Aufgaben und Käufen benachrichtigt werden. |

### Aufgaben-Optionen
Symbol (mit Suche), Titel, Beschreibung, Punkte, für welche Kinder, Wiederholung (einmalig, täglich, Wochentage, wöchentlich, monatlich am Tag X), **eine oder mehrere Tageszeiten** (morgens, mittags, abends), **Bonus je nach Bewertung**, **Fällig um**, **Wie oft pro Tag** (z. B. Spülmaschine 2×), **Pflichtaufgabe**, **Zählt für die Serie 🔥**, **Eltern müssen bestätigen** (an/aus), **Abzug, wenn verpasst** und **Aktiv**.

### Belohnungen und Bilder
Name, Beschreibung, Preis, Emoji oder **eigenes Foto** (auch animierte GIFs), **Animation** (18 zur Auswahl), Hintergrundfarbe, **Bestand**, **für welche Kinder sichtbar**, **wie das Kind die Belohnung bekommt** und aktiv.

| Übergabe | Was das Kind beim Einlösen liest |
|---|---|
| 🤝 Abholen | „Hol dir deine Belohnung bei Mama ab.“ |
| 🚚 Wird gebracht | „Papa bringt dir deine Belohnung vorbei.“ |
| 📅 Termin ausmachen | „Such dir mit Mama oder Papa einen passenden Termin aus.“ |
| ⚡ Sofort gültig | „Die Belohnung gilt ab sofort. Viel Spaß!“ |
| 🏠 Automatisch | z. B. „Nintendo Switch wird sofort für 30 Minuten freigeschaltet.“ |

Optional legst du fest, **wer übergibt** (z. B. nur Papa), und gibst einen **Hinweis** mit, etwa „Liegt im Schrank im Flur“. Abholen, Bringen und Termine landen in der Übergabe-Liste der Eltern. Fotos werden im Browser auf höchstens 1200 px verkleinert und auf deinem Home Assistant unter `config/kidquest_images/` gespeichert. Mit **Ganzes Bild** ist immer das komplette Foto zu sehen, **Ausfüllen** füllt die Kachel randlos.

### Bonus nach Bewertung
Unter **Bonus je nach Bewertung** wählst du bei einer Aufgabe, wie sie beim Freigeben bewertet wird:

| Bewertung | Passt für | Beispiel |
|---|---|---|
| Schulnote | Arbeitsblätter, Tests | Note 1 = +5, Note 2 = +3 |
| Sterne 1–5 | alles, was man nicht benoten kann | ★★★★★ = +5 fürs Zimmeraufräumen |
| Eigene Stufen | eure eigenen Maßstäbe, bis zu 6 Stufen | „Ohne Erinnerung“ +3, „Blitzblank“ +5 |

Erledigt das Kind die Aufgabe, tippst du beim Freigeben die passende Stufe an. Punkte und Bonus werden gutgeschrieben und erscheinen im Verlauf. Im Startpaket liegen dafür zwei pausierte Vorlagen: „Arbeitsblatt / Test“ und „Zimmer besonders ordentlich“.

### Belohnungen mit Home Assistant verbinden
Im Belohnungs-Editor bei der Übergabe **Automatisch über Home Assistant** wählen:

| Art | Was passiert beim Einlösen | Beispiel |
|---|---|---|
| Gerät für eine Zeit freigeben | Gerät an, nach X Minuten automatisch aus (auch nach einem Neustart). Mehrfach einlösen verlängert die Zeit. | smarte Steckdose der Switch, `input_boolean.bildschirmzeit` |
| Wert erhöhen | Eine `number`- oder `input_number`-Entität wird um X erhöht. | Spielzeit einer Jugendschutz-Integration |
| Skript starten | Skript, Automation oder Szene läuft mit den Variablen `child`, `reward`, `price`, `minutes`. | Lieblingsplaylist starten |

Laufende Zeiten sehen Kind und Eltern mit Countdown. Im Elternbereich kannst du sie vorzeitig beenden. Zusätzlich löst jeder Kauf das Ereignis `kidquest_purchase` aus.

---

## Benachrichtigungen

Unter **Elternbereich → Einstellungen → Benachrichtigungen** (oder Integration → Konfigurieren) wählst du die Wege:

- **In Home Assistant:** erscheint unter der Glocke in der Seitenleiste, ganz ohne App.
- **Handy (📱):** mit der Home Assistant Companion App. Bei erledigten Aufgaben gibt es die Knöpfe **✅ Freigeben** und **↩️ Nochmal**.
- **Weitere Dienste (✉️):** jeder `notify`-Dienst, z. B. Telegram, Alexa oder E-Mail.

---

## Für Automationen

**Sensoren**
- `sensor.kidquest_<name>_punkte` mit Punktestand. Attribute: `open_tasks`, `pending_tasks`, `done_today`, `streak`, `best_streak`, `open_required` …
- `sensor.kidquest_offene_freigaben`: wartende Freigaben plus offene Übergaben.

**Aktionen** (Entwicklerwerkzeuge → Aktionen → „kidquest“)

```yaml
# NFC-Tag am Zahnputzbecher
action: kidquest.complete_task
data:
  child: Lio
  task: Zähne putzen

# Bonus fürs Helfen
action: kidquest.add_points
data:
  child: Lio
  points: 5
  reason: Beim Einkaufen geholfen

# Neue einmalige Aufgabe, z. B. per Sprachassistent
action: kidquest.add_task
data:
  title: Müll rausbringen
  points: 3
  icon: "🗑️"
  children: [Lio]

# Alles freigeben
action: kidquest.approve_all

# Zusammenfassung für Sprachausgabe
action: kidquest.get_summary
response_variable: kq
```

Beispiel: Abends um 19 Uhr eine Erinnerung, wenn Lio noch Pflichtaufgaben offen hat.

```yaml
triggers:
  - trigger: time
    at: "19:00:00"
conditions:
  - condition: numeric_state
    entity_id: sensor.kidquest_lio_punkte
    attribute: open_required
    above: 0
actions:
  - action: notify.mobile_app_lio_tablet
    data:
      message: "Du hast noch {{ state_attr('sensor.kidquest_lio_punkte', 'open_required') }} Aufgabe(n) offen 💪"
```

---

## Problemlösung

| Problem | Lösung |
|---|---|
| „Konfigurationsfehler: Custom element doesn't exist: kidquest-card“ | Home Assistant einmal neu starten und die Seite mit Strg+F5 neu laden. In der Companion App: **Einstellungen → Companion App → Fehlerbehebung → Frontend-Cache zurücksetzen**. |
| KidQuest fehlt in der Seitenleiste | Elternbereich → Einstellungen → „In der Seitenleiste anzeigen“ einschalten. Ein Benutzer kann den Eintrag auch über sein Profil ausgeblendet haben. |
| Elternbereich fragt nach PIN, obwohl ich Elternteil bin | Dein Benutzer ist kein Admin und steht nicht in der Eltern-Liste. Integration → Konfigurieren → Eltern & PIN. |
| PIN vergessen | Ein Admin kann unter Integration → Konfigurieren → Eltern & PIN einen neuen PIN setzen. |
| Bild wird nicht angezeigt | Unterstützt werden JPG, PNG, WebP und GIF bis 3 MB (nach dem Verkleinern). |

## Aktualisieren und Entfernen

- **Update:** HACS zeigt neue Versionen automatisch an. Herunterladen, neu starten, fertig.
- **Entfernen:** Integration löschen, dann in HACS entfernen. KidQuest legt beim Löschen eine Sicherung an. Richtest du KidQuest später neu ein, bietet der Assistent an, Kinder, Punkte, Aufgaben und Shop wiederherzustellen.

## Entwicklung

Die Karte besteht aus den Dateien in `src/`. `./build.sh` setzt sie zu `custom_components/kidquest/www/kidquest-card.js` zusammen. Tests: `pip install pytest-homeassistant-custom-component && pytest`.

Inspiriert von [Chores4Kids](https://github.com/qlerup/chores4kids), komplett neu geschrieben.

---

<a id="english"></a>
## 🇬🇧 English

**KidQuest** turns chores into quests: kids tick off tasks, collect stars and spend them in a reward shop, parents approve with one tap.

**Install with HACS:** HACS → ⋮ → *Custom repositories* → `https://github.com/Snake-23/kidquest`, type *Integration* → download **KidQuest** → restart Home Assistant.
**Set up:** Settings → Devices & services → Add integration → **KidQuest**. A few short steps: currency, children, parents & PIN, notifications, house rules (keep “Create example tasks and rewards” on).

Afterwards **KidQuest appears in the sidebar**. For a dashboard, the single card `type: custom:kidquest-card` is enough. It detects parents and kids automatically. Parents open the parent area via the 🔒 or a long press on the logo; on a shared kids' tablet the parent PIN is checked server side. Link a child to its own Home Assistant user (Parent area → Kids) and that user only ever sees their own view. The *Dashboard* tab in the parent area generates ready-to-paste YAML, including a complete multi-view dashboard.

Everything (card, setup wizard, options, notifications, services) is available in English and German and follows your Home Assistant language, or set `language: en` on the card.

License: MIT

## Changelog

**1.4.0**
- Aufgaben, die mehrmals am Tag vergeben sind, erscheinen als eine Kachel mit Zähler („2 von 3“) statt als mehrere Kacheln
- Optionaler Mindestabstand pro Aufgabe (30 Min. bis 4 Std.): danach zeigt die Kachel „Wieder ab 14:30“
- Tageszeiten nur zur passenden Uhrzeit: Morgen-Aufgaben bis 12 Uhr, Abend-Aufgaben ab 17 Uhr (einstellbar), Vorschau „Später heute“, Verpasstes verschwindet mit dem nächsten Zeitfenster

**1.3.1**
- Aufgaben vom Vortag werden dem Kind nicht mehr angezeigt und zählen nicht mehr beim Tagesfortschritt mit, außer „Unerledigtes in den nächsten Tag mitnehmen“ ist eingeschaltet
- Abgehakte Aufgaben vom Vortag, die noch auf Freigabe warten, sehen die Eltern mit Datum („von Mo., 14.12.“)
- Wird „Unerledigtes mitnehmen“ ausgeschaltet, verschwinden alte offene Aufgaben sofort

**1.3.0**
- Pro Aufgabe festlegen, ob sie für die Serie zählt, für Kinder mit 🔥 und Serien-Balken sichtbar
- Freigabe durch Eltern pro Aufgabe einfach an oder aus
- Animierte Avatare für die Kinder
- Namen für jedes Elternteil einzeln (z. B. Mama und Papa), schon bei der Einrichtung
- Bei Belohnungen wählbar, wie sie übergeben werden, inklusive „wer übergibt“ und Hinweis, mit passender Nachricht beim Einlösen
- GitHub-Prüfung läuft nur noch für den Hauptzweig, damit ein Aussetzer von GitHub beim Veröffentlichen keinen Fehler mehr anzeigt

**1.2.0**
- Bonus nicht mehr nur nach Schulnote: zusätzlich 1 bis 5 Sterne oder eigene Stufen mit eigenen Namen
- Währung im Elternbereich bequem wählen: 10 fertige Währungen oder eigenes Symbol mit Suche
- 12 neue Animationen für Belohnungen (18 insgesamt)
- „Spielregeln“ heißt jetzt „Regeln & Abläufe“

**1.1.0**
- Eine Aufgabe kann mehreren Tageszeiten gehören (z. B. Zähne putzen morgens und abends)
- Notenbonus beim Freigeben (Arbeitsblätter, Tests)
- Über 300 Symbole mit Suche, eigene Emojis und `mdi:`-Symbole
- Belohnungen mit Geräten verbinden: Zeit-Freigabe mit automatischem Ausschalten, Wert erhöhen, Skript starten
- Animierte Belohnungen und animierte GIFs
- Benachrichtigungsweg schon bei der Einrichtung wählbar, auch in Home Assistant selbst
- Mit nur einem Kind startet die Karte direkt in dessen Ansicht, „Alle“ entfällt
- Bessere Bedienung auf Handy und Tablet (Bottom-Sheets, größere Tippflächen, kein Zoomen beim Tippen)
- Korrekte, natürlichere Texte beim Einlösen („Hol dir deine Belohnung bei Mama oder Papa ab“), Anrede der Eltern einstellbar
