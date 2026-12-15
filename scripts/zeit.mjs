// Hilfsfunktionen für Berliner Ortszeit (der Rechner in der Cloud läuft auf UTC).
const fmt = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
});

export function berlin(date) {
  const t = Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value]));
  return {
    text: `${t.weekday} ${t.day}.${t.month}.${t.year} ${t.hour}:${t.minute}`,
    minuten: Number(t.hour) * 60 + Number(t.minute),
    datum: `${t.year}-${t.month}-${t.day}`,
  };
}

// "2026-12-15T20:53" als Berliner Ortszeit -> Date
export function ausBerlin(text) {
  for (const off of ['+01:00', '+02:00']) {
    const d = new Date(`${text}:00${off}`);
    const b = berlin(d);
    if (`${b.datum}T${String(Math.floor(b.minuten / 60)).padStart(2, '0')}:${String(b.minuten % 60).padStart(2, '0')}` === text) return d;
  }
  throw new Error(`Ungültige Zeit: ${text}`);
}

export const hhmm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

// Liegt die Uhrzeit im nächtlichen Arbeitsfenster (z. B. 19:00 bis 05:45)?
export function imFenster(minuten, beginn, ende) {
  return beginn > ende ? (minuten >= beginn || minuten < ende) : (minuten >= beginn && minuten < ende);
}
