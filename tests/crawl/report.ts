import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Merges reports/crawl/*.json (one per level played by the robot) into reports/jeu.html and
// reports/jeu.txt: only the levels where something looks wrong, the worst first.
type Finding = { kind: string; text: string };
type Report = { id: string; title: string; hash: string; finished: boolean; ms: number; taps: number; questions: number; done: number; findings: Finding[] };

const DIR = new URL('../../reports/crawl/', import.meta.url);
/** how serious each kind of finding is */
const WEIGHT: Record<string, number> = { erreur: 5, bloqué: 5, 'pas fini': 3, image: 3, voix: 2, aide: 2, 'mise en page': 1, info: 0 };

export default function report() {
  if (!existsSync(DIR)) return;
  const all: Report[] = readdirSync(DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')));
  const score = (r: Report) => r.findings.reduce((a, f) => a + (WEIGHT[f.kind] ?? 1), 0);
  const bad = all.filter((r) => score(r) > 0).sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const head = `${bad.length} niveaux ou jeux à regarder sur ${all.length} joués par le robot (${all.filter((r) => r.finished).length} finis).`;
  writeFileSync(
    new URL('../jeu.txt', DIR),
    `${head}\n\n${bad.map((r) => `${r.title} (${r.hash})\n${r.findings.filter((f) => f.kind !== 'info').map((f) => `  - ${f.kind} : ${f.text}`).join('\n')}`).join('\n\n')}\n`,
  );
  writeFileSync(
    new URL('../jeu.html', DIR),
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Parcours du robot</title>
<style>body{font-family:system-ui;max-width:860px;margin:auto;padding:12px 16px}h2{font-size:1.1rem;margin:18px 0 4px}code{background:#f3f3f3;padding:1px 4px}
li{margin:3px 0}.k{display:inline-block;min-width:96px;font-weight:700}.erreur .k,.bloqué .k{color:#b00}.pas.fini .k,.image .k{color:#c60}
table{border-collapse:collapse;margin-top:24px;font-size:.9rem}td,th{border-bottom:1px solid #eee;padding:2px 8px;text-align:left}</style>
<h1>Parcours du robot</h1><p>${esc(head)} Pour rejouer un niveau à la main : <code>npm run dev</code>, puis l'adresse indiquée.</p>
${bad
  .map(
    (r) => `<h2>${esc(r.title)} <a href="http://localhost:5173/${r.hash}">${esc(r.hash)}</a></h2><ul>${r.findings
      .filter((f) => f.kind !== 'info')
      .map((f) => `<li class="${esc(f.kind)}"><span class="k">${esc(f.kind)}</span> ${esc(f.text)}</li>`)
      .join('')}</ul>`,
  )
  .join('\n')}
<table><tr><th>Niveau</th><th>Fini</th><th>Questions</th><th>Touches</th><th>Durée</th></tr>
${all
  .sort((a, b) => a.id.localeCompare(b.id))
  .map((r) => `<tr><td>${esc(r.title)}</td><td>${r.finished ? esc(r.findings.find((f) => f.kind === 'info')?.text ?? 'oui') : '<b>non</b>'}</td><td>${r.done}/${r.questions}</td><td>${r.taps}</td><td>${Math.round(r.ms / 1000)} s</td></tr>`)
  .join('\n')}</table>
`,
  );
  console.log(`\n${head}\nreports/jeu.html, reports/jeu.txt`);
}
