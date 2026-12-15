#!/usr/bin/env bash
# Vom Agenten vor JEDEM Arbeitsschritt aufzurufen.
# Holt die letzte Messung (Branch "messung") und sagt WEITER oder STOPP.
# Exit-Code: 0 = weiter arbeiten · 10 = stoppen · 20 = Messung veraltet/fehlt (kurz warten, nochmal fragen)
set -uo pipefail
cd "$(dirname "$0")/.."
if ! git fetch -q origin messung 2>/dev/null || ! git show origin/messung:messung.json > /tmp/messung.json 2>/dev/null; then
  echo "VERALTET: keine Messung gefunden (Branch messung fehlt?)"; exit 20
fi
node scripts/darf_ich.mjs /tmp/messung.json
