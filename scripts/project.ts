import { readFile, writeFile, rename } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

type Status = 'planned' | 'in_progress' | 'done' | 'blocked';
interface Task {
  id: string; title: string; status: Status; dependsOn: string[]; acceptance: string[];
  execution?: 'agent' | 'human'; progress?: string; evidence?: string; reason?: string;
}
interface Board { version: number; tasks: Task[] }
const file = 'project/tasks.json';
const board = JSON.parse(await readFile(file, 'utf8')) as Board;
const statuses: Status[] = ['planned', 'in_progress', 'done', 'blocked'];

function validate(): void {
  if (board.version !== 1 || !Array.isArray(board.tasks)) throw new Error('Unbekanntes Aufgabenformat.');
  const ids = new Set(board.tasks.map(t => t.id));
  if (ids.size !== board.tasks.length) throw new Error('Doppelte Aufgaben-ID.');
  for (const t of board.tasks) {
    if (!/^T\d{2,}$/.test(t.id) || !t.title || !statuses.includes(t.status) || !Array.isArray(t.dependsOn) ||
      !Array.isArray(t.acceptance) || !t.acceptance.length) throw new Error('Ungültige Aufgabe: ' + t.id);
    if (t.execution !== undefined && !['agent', 'human'].includes(t.execution)) throw new Error('Ungültige Ausführung: ' + t.id);
    for (const dep of t.dependsOn) if (!ids.has(dep)) throw new Error('Unbekannte Abhängigkeit: ' + dep);
    if (t.status === 'done' && !t.evidence) throw new Error('Nachweis fehlt: ' + t.id);
    if (t.status === 'blocked' && !t.reason) throw new Error('Blockadegrund fehlt: ' + t.id);
  }
  const visiting = new Set<string>(), visited = new Set<string>();
  function visit(id: string): void {
    if (visiting.has(id)) throw new Error('Zyklische Abhängigkeit: ' + id);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of board.tasks.find(t => t.id === id)!.dependsOn) visit(dep);
    visiting.delete(id); visited.add(id);
  }
  for (const t of board.tasks) visit(t.id);
}
function ready(t: Task): boolean {
  return t.dependsOn.every(id => board.tasks.find(d => d.id === id)?.status === 'done');
}
async function save(): Promise<void> {
  const temp = file + '.tmp';
  await writeFile(temp, JSON.stringify(board, null, 2) + '\n');
  await rename(temp, file);
}
validate();
const [command = 'status', id, ...args] = process.argv.slice(2);
if (command === 'validate') {
  console.log('Aufgabenregister gültig.');
} else if (command === 'status') {
  for (const t of board.tasks) console.log(`${t.id}  ${t.status.padEnd(12)}  ${t.title}${t.execution === 'human' ? ' · Handprüfung' : ''}`);
} else if (command === 'next') {
  const eligible = (t: Task): boolean => ready(t) && (id !== '--agent' || t.execution !== 'human');
  const next = board.tasks.find(t => t.status === 'in_progress' && eligible(t)) ??
    board.tasks.find(t => t.status === 'planned' && eligible(t));
  console.log(next ? `${next.id} · ${next.title}\n${next.acceptance.map(a => '- ' + a).join('\n')}${next.progress ? '\nStand: ' + next.progress : ''}` : 'Keine ausführbare Aufgabe.');
} else if (['start', 'done', 'block'].includes(command)) {
  const task = board.tasks.find(t => t.id === id);
  if (!task) throw new Error('Aufgaben-ID fehlt oder ist unbekannt.');
  if (command === 'start') {
    if (task.status === 'done' || !ready(task)) throw new Error('Aufgabe abgeschlossen oder Abhängigkeiten offen.');
    task.status = 'in_progress'; delete task.reason;
  } else if (command === 'block') {
    const reason = args.join(' ').trim();
    if (!reason || task.status === 'done') throw new Error('Blockadegrund fehlt oder Aufgabe ist abgeschlossen.');
    task.status = 'blocked'; task.reason = reason;
  } else {
    const evidence = args.join(' ').trim();
    if (!evidence || !ready(task) || task.status !== 'in_progress') throw new Error('Laufende Aufgabe, erfüllte Abhängigkeiten und Nachweis erforderlich.');
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'verify'], { stdio: 'inherit' });
    task.status = 'done'; task.evidence = evidence; delete task.reason;
  }
  validate(); await save(); console.log(task.id + ' · ' + task.status);
} else {
  throw new Error('Befehle: status, next, validate, start ID, done ID NACHWEIS, block ID GRUND');
}
