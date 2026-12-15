// Verhindert, dass zwei Werkstatt-Läufe gleichzeitig arbeiten.
//   node scripts/lauf.mjs start       -> Exit 1, wenn ein anderer Lauf in den letzten 25 Min. ein Lebenszeichen gab
//   node scripts/lauf.mjs herzschlag  -> nach jedem Arbeitsschritt
//   node scripts/lauf.mjs ende
// Danach state/lauf.json committen und pushen.
import fs from 'node:fs';
import { berlin } from './zeit.mjs';

const PFAD = new URL('../state/lauf.json', import.meta.url);
const ich = process.env.CLAUDE_CODE_REMOTE_SESSION_ID ?? `lokal-${process.pid}`;
const jetzt = new Date();
const alt = fs.existsSync(PFAD) ? JSON.parse(fs.readFileSync(PFAD, 'utf8')) : {};
const cmd = process.argv[2];

if (cmd === 'start' && alt.status === 'aktiv' && alt.sitzung !== ich &&
    jetzt - new Date(alt.herzschlag) < 25 * 60_000) {
  console.log(`BELEGT: Lauf ${alt.sitzung} ist noch aktiv (letztes Lebenszeichen ${berlin(new Date(alt.herzschlag)).text}).`);
  process.exit(1);
}
const neu = {
  sitzung: ich,
  status: cmd === 'ende' ? 'beendet' : 'aktiv',
  gestartet: cmd === 'start' ? jetzt.toISOString() : (alt.gestartet ?? jetzt.toISOString()),
  herzschlag: jetzt.toISOString(),
  herzschlag_berlin: berlin(jetzt).text,
};
fs.writeFileSync(PFAD, JSON.stringify(neu, null, 2) + '\n');
console.log(`${cmd}: ${neu.status} (${neu.herzschlag_berlin})`);
