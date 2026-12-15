# Startup-Werkstatt

Nutzt nachts ungenutztes Claude-Wochenkontingent, um Startup-Ideen vorzubereiten.

- `ideenliste.csv` – alle Ideen (öffnet in Excel). Neue Idee: Zeile mit Kernaussage und Quelle `Erik`
- `ideen/<ID-name>/EINSTIEG.md` – pro Idee: Stand, nächste Schritte, offene Fragen an dich
- `wissen/` – Methodik, Bewertungssystem, Anlaufstellen
- `protokoll/` – ein Protokoll pro Nacht
- `CLAUDE.md` – Regeln für den Agenten · `ROUTINE_PROMPT.md` – Prompt für die Routine
- `.github/workflows/messung.yml` + `scripts/messen.mjs` – misst nachts alle 20 Min. den Verbrauch
- `scripts/darf_ich.sh` – fragt der Agent vor jedem Schritt: WEITER oder STOPP

Regel testen (ändert nichts):
`node scripts/messen.mjs --demo-jetzt 2026-12-15T20:53 --demo-woche 26 --demo-session 8 --demo-reset 2026-12-18T06:00`
