import fs from 'node:fs';
import { berlin, ausBerlin, hhmm, imFenster } from './zeit.mjs';

const pfad = process.argv[2];
const jetzt = process.argv[3] ? ausBerlin(process.argv[3]) : new Date();
const m = JSON.parse(fs.readFileSync(pfad, 'utf8'));
const b = berlin(jetzt);

// Harte Zeitgrenze unabhängig von der Messung: nach 05:45 kein neuer Schritt, vor 19:00 keiner.
if (!imFenster(b.minuten, hhmm(process.env.ARBEIT_BEGINN ?? '19:00'), hhmm(process.env.LETZTER_SCHRITT ?? '05:45'))) {
  console.log(`STOPP: ${b.text} liegt außerhalb der Arbeitszeit (19:00–05:45, Schluss spätestens 06:00)`);
  process.exit(10);
}
if (new Date(m.gueltig_bis) < jetzt) {
  console.log(`VERALTET: letzte Messung von ${m.zeit_berlin} – 10 Minuten warten und erneut prüfen`);
  process.exit(20);
}
if (!m.go) {
  console.log(`STOPP: ${m.gruende.join('; ')} (Messung ${m.zeit_berlin})`);
  process.exit(10);
}
console.log(`WEITER: Tag ${m.tag}, Woche ${m.woche_ist} % von ${m.tagesgrenze} %, 5h-Fenster ${m.session_ist} % (Messung ${m.zeit_berlin})`);
process.exit(0);
