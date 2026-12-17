# CHAOS ARENA — eigentliche Spielvision

## Leitbild

CHAOS ARENA wird eine eigenständige, lebendige Online-Arena: Viele Spieler treffen gleichzeitig in einer gemeinsamen Welt aufeinander und erleben kurze, chaotische, überraschende Mehrspieler-Events. Wasser und Feuer prägen Welt, Fähigkeiten, Umgebungen und Entscheidungen.

**Kein klassisches 1-gegen-1-Prügelspiel.** Der bisherige 2D-Kampf-Prototyp ist ein technischer Zwischenstand und nicht die Zielrichtung. Ebenso wird kein bestehendes Party-Spiel nachgebaut: eigene Figuren, eigene Welt, eigene Regeln, eigene Spielmodi und eigene visuelle Sprache.

## Was „5D“ im Projekt bedeutet

„5D“ bleibt der Name für das große Erlebnisziel. Bis eine konkrete technische Definition festgelegt ist, verwenden wir es als Produktvision für eine besonders vielschichtige, immersive Arena – nicht als Behauptung, dass eine Spiel-Engine buchstäblich fünf räumliche Dimensionen simuliert.

Arbeitsmodell für die fünf Erlebnis-Ebenen:
1. **Raum:** eine räumliche, dreidimensionale Arena mit Höhen, Ebenen, beweglichen Plattformen und Entdeckungsorten.
2. **Physik:** Wasser, Feuer, Wind, Strömungen, Temperatur und Arena-Objekte verändern das Spielfeld.
3. **Zeit:** Rundenereignisse, wechselnde Gefahren und dynamische Arena-Phasen sorgen für neue Situationen.
4. **Sozial:** viele echte Spieler gleichzeitig, Teams, spontane Allianzen, Rivalitäten und gemeinsame Ziele.
5. **Entwicklung:** freischaltbare Identität, kosmetische Anpassungen, langfristige Ziele und saisonale Weltveränderungen – ohne Pay-to-win.

## Eigenständige Spielidentität

- Die Arena ist nicht nur eine Kulisse: Sie reagiert auf die Spieler und verändert Wege, Gefahren und Möglichkeiten.
- Wasser und Feuer sind Spielsysteme, nicht bloß Teamfarben. Wasser kann z. B. Dampf, Strömungen oder rutschige Flächen erzeugen; Feuer kann Wärmefelder, Auftrieb oder kurzlebige Energiequellen erzeugen.
- Der Kern ist das Bewältigen wechselnder Arena-Aufgaben, das geschickte Nutzen der Umgebung und das Zusammenspiel vieler Spieler – nicht das bloße Ausschalten von Gegnern.
- Jede Runde soll verständlich beginnen, schnell Spaß machen und durch wechselnde Ereignisse anders verlaufen.
- Ein eigener Artstyle, eigene Charakter-Silhouetten, Animationen, Karten und Audio-Identität sind Pflicht.

## Erste mögliche Spielmodi

Diese Modi sind eigene Konzeptideen und müssen durch Prototyping getestet werden:

- **Kernsturm:** Teams transportieren instabile Elementarkerne durch eine Arena, deren Wege sich verändern.
- **Inselwechsel:** sichere Inseln wandern; Spieler müssen Routen, Sprünge und Umwelteffekte clever kombinieren.
- **Element-Schmiede:** Spieler verändern gemeinsam neutrale Arena-Objekte und konkurrieren um die Kontrolle über wichtige Zonen.
- **Chaos-Staffel:** wechselnde Aufgaben werden in kurzen Abschnitten erfüllt; nicht jede Aufgabe ist ein Kampf.
- **Riss-Ereignis:** ein gemeinsames Welt-Event verändert die Arena während der laufenden Runde.

## Technische Richtung

1. **3D-Client:** Wechsel vom 2D-Canvas-Prototyp zu einer echten 3D-Szene mit Kamera, räumlicher Bewegung, Kollisionen und Animationen.
2. **Mehrspieler-Prototyp:** zuerst wenige Testspieler in einer synchronisierten Arena; Server ist maßgeblich für Positionen, Regeln und Rundenergebnisse.
3. **Netzwerk-Architektur:** autoritativer Echtzeit-Spielserver, Matchmaking/Lobbys, Reconnect-Verhalten und Schutz vor offensichtlicher Manipulation.
4. **Backend:** Accounts/Identität, Fortschritt, kosmetisches Inventar und sichere Speicherung.
5. **Skalierung:** erst kleine stabile Matches, danach größere Spielerzahlen und mehrere Arenen. Keine unbelegten Versprechen über gleichzeitige Spielerzahlen.

GitHub Pages kann den Web-Client ausliefern, ist aber selbst kein Echtzeit-Multiplayer-Server. Für echte Online-Partien wird ein separater Serverdienst benötigt.

## Nächste Entwicklungsmeilensteine

- [ ] 2D-Kampf-Prototyp klar als Zwischenstand behandeln; nicht weiter zum Tekken-artigen Spiel ausbauen.
- [ ] Eigenständige 3D-Arena und Bewegungsgefühl prototypisieren.
- [ ] Eine zentrale Arena-Interaktion mit Wasser/Feuer bauen, die das Spielfeld sichtbar verändert.
- [ ] Zwei bis vier Testclients über einen Server synchronisieren.
- [ ] Einen originellen Mehrspieler-Modus als spielbaren Vertical Slice umsetzen.
- [ ] Mobile Bedienung und Performance testen.
- [ ] Erst danach Inhalte, Fortschritt und größere Matchgrößen ausbauen.

## Qualitätsregeln

- Spaß und Lesbarkeit vor unnötiger Komplexität.
- Fairness: kosmetische Freischaltungen geben keine Spielvorteile.
- Keine künstlichen Druckmechaniken oder manipulativen Belohnungsschleifen.
- Originalität vor Ähnlichkeit mit existierenden Spielen.
- Jede Online-Funktion muss real getestet werden; eine lokale Demo ist kein Online-Multiplayer.

## Wettbewerbs-Kern: echtes Online-Party-Spiel

CHAOS ARENA ist ein **kompetitives Mehrspieler-Spiel**. Die Spieler treten in Echtzeit direkt gegeneinander an – solo oder in Teams. Kooperation kann innerhalb eines Teams oder kurzzeitig taktisch sinnvoll sein, aber jede Runde hat klare Gewinner und Verlierer. Reine Koop-Aufgaben sind Ergänzungen, nicht der Hauptkern.

Die Referenz „Party Animals“ beschreibt nur die gewünschte soziale Energie: leicht zugängliche Steuerung, unmittelbare Begegnungen, physischer Slapstick, überraschende Wendungen und gemeinsam erlebtes Chaos. **CHAOS ARENA übernimmt weder Figuren, Look, Karten, Animationen noch konkrete Spielregeln eines anderen Spiels.** Es entwickelt eine eigene Identität aus Elementarkräften, veränderlicher Arena und der 5D-Spielwelt.

### Leitprinzipien für den Wettbewerb

- **Direkte Konkurrenz:** Spieler können sich gegenseitig aus dem Gleichgewicht bringen, Wege abschneiden, Ziele streitig machen und gegnerische Pläne durch Arena-Mechaniken vereiteln.
- **Arena als taktischer Faktor:** Wasser, Feuer, Wind, bewegliche Inseln und Welt-Risse verändern Chancen für alle – nicht bloß die Optik.
- **Klare Rundenziele:** Jede Partie hat eine verständliche Aufgabe, ein Zeitlimit und eine eindeutige Auswertung.
- **Abwechslungsreiche Siege:** Nicht jeder Modus gewinnt durch K.-o. Denkbar sind Punkte sammeln, Zonen halten, Elementkerne erobern, Relikte sichern oder als Letztes im wandelnden Arenafeld bestehen.
- **Fairness und Lesbarkeit:** Fähigkeiten sollen kontern können; Zufallsereignisse müssen angekündigt werden und dürfen Können nicht bedeutungslos machen.
- **Schneller Einstieg, hohe Meisterschaft:** Einfach zu lernen, aber mit Raum für Timing, Bewegung, Täuschung und Teamstrategie.

### Erste kompetitive Modus-Prototypen

1. **Kernraub:** Jeder Spieler oder jedes Team versucht, Elementkerne zu stehlen und zur eigenen Basis zu bringen; Gegner können Träger stoppen und Routen verändern.
2. **Letzte Insel:** Sichere Plattformen verschwinden oder wandern. Wer fällt, scheidet für die Runde aus; die Arena kündigt Veränderungen fair an.
3. **Reaktor-Rivalen:** Teams kämpfen um Kontrolle über mehrere Reaktoren. Wasser und Feuer verändern, welche Reaktoren aktiv und erreichbar sind.
4. **Chaos-Sprint:** Alle konkurrieren in einer wechselnden Hindernis-Arena um Checkpoints und das Ziel; direkte Störungen sind möglich, aber nicht der einzige Erfolgsweg.

Diese Modi sind Entwürfe, keine bereits implementierten oder getesteten Funktionen. Der nächste spielbare Online-Meilenstein bleibt klein: zunächst wenige Testspieler in einer synchronisierten Runde mit einem klaren kompetitiven Ziel.
