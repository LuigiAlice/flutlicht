import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

function nextTask(): string {
  return execFileSync(process.execPath, ['--experimental-strip-types', 'scripts/project.ts', 'next', '--agent'], { encoding: 'utf8' }).trim();
}
function makePrompt(next: string): string {
  return `Bearbeite die nächste ausführbare Aufgabe des Projekts Flutlicht.

Lies AGENTS.md, README.md, docs/AI-Workflow.md und die für die Aufgabe relevanten Konzeptdateien. Prüfe den vorhandenen Arbeitsstand und erhalte fremde Änderungen. Nutze das Aufgabenregister und erfülle die Abnahmekriterien soweit lokal möglich.

Führe npm run verify aus. Prüfe Änderungen an Spiel oder Oberfläche zusätzlich mit npm run test:browser, sofern Chrome verfügbar ist. Dokumentiere tatsächlich ausgeführte Prüfungen und offene manuelle Abnahmen in docs/Teststand.md. Aktualisiere das Aufgabenregister. Markiere eine Aufgabe nur bei vollständiger Abnahme mit Nachweis als erledigt. Aufgaben mit execution=human benötigen die angegebene menschliche Abnahme. Veröffentliche nichts extern und ändere keine Zugangsdaten.

Aktuelle Aufgabe
${next}
`;
}
async function runAgent(prompt: string): Promise<number> {
  const executable = process.env.CODEX_BIN || 'codex';
  const args = ['exec', '--sandbox', 'workspace-write', '--no-subagents'];
  if (!existsSync('.git')) args.push('--skip-git-repo-check');
  args.push('-');
  return new Promise(resolve => {
    const child = spawn(executable, args, { stdio: ['pipe', 'inherit', 'inherit'] });
    child.on('error', error => {
      console.error('Codex CLI konnte nicht gestartet werden. CODEX_BIN kann den Programmpfad angeben.', error.message);
      resolve(1);
    });
    child.on('close', code => resolve(code ?? 1));
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
  });
}

const limit = process.argv.includes('--continue') ? 10 : 1;
let task = nextTask();
for (let cycle = 0; cycle < limit; cycle++) {
  if (task === 'Keine ausführbare Aufgabe.') { console.log(task); break; }
  const prompt = makePrompt(task);
  if (process.argv.includes('--dry-run')) { console.log(prompt); break; }
  const code = await runAgent(prompt);
  if (code !== 0) { process.exitCode = code; break; }
  if (cycle + 1 >= limit) break;
  const next = nextTask();
  if (next.split('\n')[0] === task.split('\n')[0]) {
    console.log('Die Aufgabe ist noch offen. Weitere Läufe wurden angehalten.');
    break;
  }
  task = next;
}
