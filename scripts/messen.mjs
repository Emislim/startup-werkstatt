#!/usr/bin/env node
/*
 * Messung für die Startup-Werkstatt (läuft in GitHub Actions, alle 20 Minuten nachts).
 *
 * Eriks Regeln:
 *  - Die Woche beginnt mit dem Reset (Freitag 06:00). Tag 1 = Fr 06:00 bis Sa 06:00 -> keine Arbeit.
 *  - Ab Tag 2 wird nur nachts gearbeitet: 19:00 bis 06:00 (letzter neuer Arbeitsschritt 05:45).
 *  - Tagesgrenze für den Wochenverbrauch = 70 % des Soll-Stands am Ende des Tages
 *      = 0,7 × Tag/7 × 100 %  ->  Tag 2: 20 %, Tag 3: 30 %, … Tag 7: 70 %.
 *  - Innerhalb eines 5-Stunden-Fensters wird bis 90 % gearbeitet (10 % Rest bleiben).
 *
 * Aufrufe:
 *   node scripts/messen.mjs --nur-fenster              -> fenster=true/false (lohnt sich eine Probe?)
 *   node scripts/messen.mjs probe.jsonl                -> schreibt messung.json
 *   node scripts/messen.mjs --demo-jetzt 2026-12-15T20:53 --demo-woche 26 --demo-session 8 --demo-reset 2026-12-18T06:00
 */
import fs from 'node:fs';
import { berlin, ausBerlin, hhmm, imFenster } from './zeit.mjs';

const env = (k, d) => process.env[k] ?? d;
const CFG = {
  faktor: Number(env('FAKTOR', '0.7')),             // 0,7 = 30 % unter Soll
  startTag: Number(env('START_TAG', '2')),
  sessionStopp: Number(env('SESSION_STOPP', '90')), // 5-h-Fenster bis 90 % nutzen
  beginn: hhmm(env('ARBEIT_BEGINN', '19:00')),
  letzterSchritt: hhmm(env('LETZTER_SCHRITT', '05:45')),
  probeAb: hhmm(env('PROBE_AB', '18:55')),
  gueltigMin: Number(env('GUELTIG_MINUTEN', '35')),
};
const TAG = 86_400_000;

const args = process.argv.slice(2);
const arg = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);

function pct(v) { if (v == null) return null; v = Number(v); return v <= 1 ? v * 100 : v; }
function ts(v) { if (v == null) return null; v = Number(v); return new Date(v > 1e12 ? v : v * 1000); }

export function leseProbe(text) {
  const w = {};
  for (const zeile of text.split('\n')) {
    if (!zeile.trim().startsWith('{')) continue;
    let ev; try { ev = JSON.parse(zeile); } catch { continue; }
    if (ev.type !== 'rate_limit_event') continue;
    const info = ev.rate_limit_info ?? {};
    const fenster = info.unifiedWindows ?? {};
    for (const [key, ziel] of [['seven_day', 'woche'], ['five_hour', 'session']]) {
      const f = fenster[key];
      if (f && f.utilization != null) { w[`${ziel}_pct`] = pct(f.utilization); w[`${ziel}_reset`] = ts(f.resetsAt); }
    }
    const typ = info.rateLimitType;
    if (info.utilization != null && (typ === 'seven_day' || typ === 'five_hour')) {
      const ziel = typ === 'seven_day' ? 'woche' : 'session';
      w[`${ziel}_pct`] ??= pct(info.utilization);
      w[`${ziel}_reset`] ??= ts(info.resetsAt);
    }
  }
  return w;
}

export function bewerte({ jetzt, wochePct, wocheReset, sessionPct, sessionReset }) {
  const wochenstart = new Date(wocheReset.getTime() - 7 * TAG);
  const tag = Math.floor((jetzt - wochenstart) / TAG) + 1;
  const grenze = CFG.faktor * Math.min(tag, 7) / 7 * 100;
  const b = berlin(jetzt);
  const gruende = [];
  if (tag < CFG.startTag) gruende.push(`Tag ${tag} der Woche wird ausgelassen`);
  if (!imFenster(b.minuten, CFG.beginn, CFG.letzterSchritt)) gruende.push('außerhalb der Arbeitszeit (19:00–05:45)');
  if (wochePct >= grenze) gruende.push(`Wochenverbrauch ${wochePct.toFixed(1)} % hat die Tagesgrenze ${grenze.toFixed(1)} % erreicht`);
  if (sessionPct != null && sessionPct >= CFG.sessionStopp) gruende.push(`5-h-Fenster bei ${sessionPct.toFixed(0)} % (Stopp bei ${CFG.sessionStopp} %)`);
  return {
    zeit: jetzt.toISOString(),
    zeit_berlin: b.text,
    gueltig_bis: new Date(jetzt.getTime() + CFG.gueltigMin * 60_000).toISOString(),
    tag,
    woche_ist: +wochePct.toFixed(1),
    tagesgrenze: +grenze.toFixed(1),
    woche_rest_punkte: +(grenze - wochePct).toFixed(1),
    session_ist: sessionPct == null ? null : +sessionPct.toFixed(1),
    session_reset_berlin: sessionReset ? berlin(sessionReset).text : null,
    wochen_reset_berlin: berlin(wocheReset).text,
    go: gruende.length === 0,
    gruende,
  };
}

function main() {
  const jetzt = arg('--demo-jetzt') ? ausBerlin(arg('--demo-jetzt')) : new Date();

  if (args.includes('--nur-fenster')) {
    const ok = imFenster(berlin(jetzt).minuten, CFG.probeAb, CFG.letzterSchritt);
    console.log(`${berlin(jetzt).text} → Probe ${ok ? 'ja' : 'nein (außerhalb der Arbeitszeit)'}`);
    out('fenster', String(ok));
    return;
  }

  let w;
  if (arg('--demo-woche')) {
    w = { woche_pct: Number(arg('--demo-woche')), woche_reset: ausBerlin(arg('--demo-reset')),
          session_pct: Number(arg('--demo-session') ?? 0), session_reset: null };
  } else {
    w = leseProbe(fs.readFileSync(args[0], 'utf8'));
  }

  let m;
  if (w.woche_pct == null || !w.woche_reset) {
    m = { zeit: jetzt.toISOString(), zeit_berlin: berlin(jetzt).text,
          gueltig_bis: new Date(jetzt.getTime() + CFG.gueltigMin * 60_000).toISOString(),
          go: false, gruende: ['Probe lieferte keinen Wochenverbrauch – Claude-Code-Version prüfen'] };
  } else {
    m = bewerte({ jetzt, wochePct: w.woche_pct, wocheReset: w.woche_reset,
                  sessionPct: w.session_pct ?? null, sessionReset: w.session_reset ?? null });
  }

  const zeile = m.go
    ? `${m.zeit_berlin} · Tag ${m.tag} · Woche ${m.woche_ist} % von ${m.tagesgrenze} % · 5h ${m.session_ist} % → WEITER`
    : `${m.zeit_berlin} · ${m.tag ? `Tag ${m.tag} · Woche ${m.woche_ist} % von ${m.tagesgrenze} % · 5h ${m.session_ist} % ` : ''}→ STOPP (${m.gruende.join('; ')})`;
  console.log(zeile);
  if (!args.includes('--trocken') && !arg('--demo-woche')) fs.writeFileSync('messung.json', JSON.stringify(m, null, 2) + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${zeile}\n`);
  out('go', String(m.go));
}

main();
