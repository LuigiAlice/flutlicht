import { CLUBS } from './data.js';
import type { Cup, CupFixture } from './contracts.js';

const STORAGE_KEY = 'flutlicht.cup';
export function loadCup(storage: Storage = globalThis.localStorage): Cup | null {
  try {
    const cup = JSON.parse(storage.getItem(STORAGE_KEY) || 'null') as Cup | null;
    return cup && Number.isInteger(cup.home) && cup.rounds?.length && !cup.finished ? cup : null;
  } catch { return null; }
}
export function saveCup(cup: Cup | null, storage: Storage = globalThis.localStorage): void {
  try {
    if (!cup || cup.finished) storage.removeItem(STORAGE_KEY);
    else storage.setItem(STORAGE_KEY, JSON.stringify(cup));
  } catch { /* Storage is optional. */ }
}
export function createCup(home: number, size = 3): Cup {
  const others = CLUBS.slice(0, 8).map((_, i) => i).filter(i => i !== home);
  // A fixed draw makes the first round reproducible.
  const order = [home, ...others];
  const pairs: CupFixture[] = [];
  for (let i = 0; i < order.length; i += 2) pairs.push({ teams: [order[i], order[i + 1]], score: null, winner: null });
  return { home, size: Number(size), round: 0, rounds: [pairs], finished: false, champion: null };
}
export function cupFixture(cup: Cup): CupFixture | undefined {
  return cup.rounds[cup.round].find(f => f.teams.includes(cup.home) && f.winner === null);
}
function cpuResult(a: number, b: number, seed: number): Pick<CupFixture, 'score' | 'winner'> {
  let n = seed >>> 0;
  const rand = () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
  const score: [number, number] = [Math.floor(rand() * 4), Math.floor(rand() * 4)];
  const winner = score[0] === score[1] ? (rand() > 0.5 ? a : b) : score[0] > score[1] ? a : b;
  return { score, winner };
}
export function finishCupFixture(cup: Cup, homeScore: number, awayScore: number, wonShootout = false): Cup {
  const fixture = cupFixture(cup);
  if (!fixture) return cup;
  const opponent = fixture.teams.find(t => t !== cup.home);
  if (opponent === undefined) return cup;
  const win = homeScore > awayScore || homeScore === awayScore && wonShootout;
  const homeFirst = fixture.teams[0] === cup.home;
  fixture.score = homeFirst ? [homeScore, awayScore] : [awayScore, homeScore];
  fixture.winner = win ? cup.home : opponent;
  const round = cup.rounds[cup.round];
  round.forEach((f, i) => {
    if (f.winner === null) Object.assign(f, cpuResult(...f.teams, (cup.round + 1) * 991 + i * 57 + cup.home));
  });
  if (!win) { cup.finished = true; return cup; }
  const winners = round.map(f => f.winner).filter((n): n is number => n !== null);
  if (winners.length === 1) { cup.finished = true; cup.champion = cup.home; return cup; }
  const next: CupFixture[] = [];
  for (let i = 0; i < winners.length; i += 2) next.push({ teams: [winners[i], winners[i + 1]], score: null, winner: null });
  cup.rounds.push(next); cup.round++; return cup;
}
export function roundName(round: number): string { return ['Viertelfinale', 'Halbfinale', 'Finale'][round] || 'Pokal'; }

// Each round contains one kick for each side, including sudden death.
export class Shootout {
  score: [number, number] = [0, 0];
  round = 0;
  done = false;
  won = false;
  constructor(public seed = 17) {}
  random(): number { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  kick(direction: number): { scored: boolean; keeper: number; opponentShot: boolean } | null {
    if (this.done) return null;
    const keeper = Math.floor(this.random() * 3);
    const scored = keeper !== direction || this.random() > 0.73;
    const opponentShot = this.random() > 0.27;
    if (scored) this.score[0]++;
    if (opponentShot) this.score[1]++;
    this.round++;
    const remaining = Math.max(0, 5 - this.round);
    if (this.score[0] > this.score[1] + remaining || this.score[1] > this.score[0] + remaining || this.round >= 5 && this.score[0] !== this.score[1]) {
      this.done = true; this.won = this.score[0] > this.score[1];
    }
    return { scored, keeper, opponentShot };
  }
}
