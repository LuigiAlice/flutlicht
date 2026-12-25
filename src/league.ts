import { CLUBS } from './data.js';
import type { Club, League, LeagueFixture } from './contracts.js';

const STORAGE_KEY = 'flutlicht.league';
export interface LeagueStanding {
  teamId: string; played: number; wins: number; draws: number; losses: number;
  goalsFor: number; goalsAgainst: number; goalDifference: number; points: number;
}

function firstLeg(teamIds: string[]): LeagueFixture[][] {
  if (teamIds.length < 2 || teamIds.length % 2 !== 0 || new Set(teamIds).size !== teamIds.length) return [];
  const wheel = [...teamIds], rounds: LeagueFixture[][] = [];
  for (let round = 0; round < teamIds.length - 1; round++) {
    rounds.push(Array.from({ length: teamIds.length / 2 }, (_, index) => {
      const a = wheel[index]!, b = wheel[teamIds.length - index - 1]!;
      return { teams: round % 2 ? [b, a] : [a, b], score: null };
    }));
    wheel.splice(1, 0, wheel.pop()!);
  }
  return rounds;
}

export function createLeague(userTeam: string, teamIds: string[] = CLUBS.slice(0, 8).map(club => club.id), size = 3): League {
  const first = firstLeg(teamIds);
  return { version: 1, season: '2025/26', teamIds: [...teamIds], userTeam, size,
    round: 0, rounds: teamIds.length === 20
      ? [...first, ...first.map(round => round.map(fixture => ({ teams: [fixture.teams[1], fixture.teams[0]] as [string, string], score: null })))]
      : first,
    finished: false };
}

function scoreFromSeed(seed: string): [number, number] {
  let value = 2166136261;
  for (const char of seed) value = Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0;
  const random = (): number => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
  return [Math.floor(random() * 4), Math.floor(random() * 4)];
}

function simulateRound(league: League, roundIndex: number, except?: LeagueFixture): void {
  for (const [fixtureIndex, fixture] of league.rounds[roundIndex]!.entries()) {
    if (fixture === except || fixture.score) continue;
    fixture.score = scoreFromSeed(league.season + '/' + roundIndex + '/' + fixtureIndex + '/' + fixture.teams[0] + '/' + fixture.teams[1]);
  }
}

export function prepareLeagueFixture(league: League): LeagueFixture | null {
  while (league.round < league.rounds.length) {
    const fixtures = league.rounds[league.round]!;
    const userFixture = fixtures.find(fixture => fixture.teams.includes(league.userTeam));
    if (!userFixture) return null;
    if (!userFixture.score) return userFixture;
    simulateRound(league, league.round);
    league.round++;
  }
  league.finished = true;
  return null;
}

export function finishLeagueRound(league: League, score: [number, number]): boolean {
  const fixture = prepareLeagueFixture(league);
  if (!fixture || fixture.score) return false;
  fixture.score = [...score];
  simulateRound(league, league.round, fixture);
  league.round++;
  if (league.round >= league.rounds.length) league.finished = true;
  return true;
}

export function leagueTable(league: League, clubs: Club[] = CLUBS): LeagueStanding[] {
  const rows = new Map(league.teamIds.map(teamId => [teamId, {
    teamId, played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0
  } satisfies LeagueStanding]));
  for (const fixture of league.rounds.flat()) {
    if (!fixture.score) continue;
    const home = rows.get(fixture.teams[0]), away = rows.get(fixture.teams[1]);
    if (!home || !away) continue;
    const [homeGoals, awayGoals] = fixture.score;
    home.played++; away.played++; home.goalsFor += homeGoals; home.goalsAgainst += awayGoals;
    away.goalsFor += awayGoals; away.goalsAgainst += homeGoals;
    if (homeGoals > awayGoals) { home.wins++; home.points += 3; away.losses++; }
    else if (awayGoals > homeGoals) { away.wins++; away.points += 3; home.losses++; }
    else { home.draws++; away.draws++; home.points++; away.points++; }
  }
  for (const row of rows.values()) row.goalDifference = row.goalsFor - row.goalsAgainst;
  const names = new Map(clubs.map(club => [club.id, club.name]));
  return [...rows.values()].sort((a, b) => b.points - a.points || b.goalDifference - a.goalDifference ||
    b.goalsFor - a.goalsFor || (names.get(a.teamId) ?? a.teamId).localeCompare(names.get(b.teamId) ?? b.teamId, 'de'));
}

export function expandLeague(league: League, clubs: Club[] = CLUBS): League {
  const teamIds = clubs.map(club => club.id);
  if (league.teamIds.length === teamIds.length && league.teamIds.every((id, index) => id === teamIds[index])) return league;
  if (!teamIds.includes(league.userTeam)) return league;
  const expanded = createLeague(league.userTeam, teamIds, league.size);
  for (const fixture of league.rounds.flat()) {
    if (!fixture.score || !teamIds.includes(fixture.teams[0]) || !teamIds.includes(fixture.teams[1])) continue;
    const target = expanded.rounds.flat().find(candidate => candidate.teams[0] === fixture.teams[0] && candidate.teams[1] === fixture.teams[1]);
    if (target) target.score = [...fixture.score];
  }
  return expanded;
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function teamId(value: unknown, clubs: Club[]): string | null {
  if (typeof value === 'string') return clubs.some(club => club.id === value) ? value : null;
  return typeof value === 'number' && Number.isInteger(value) ? clubs[value]?.id ?? null : null;
}
function fixture(value: unknown, clubs: Club[]): LeagueFixture | null {
  const item = record(value), teams = item?.teams;
  if (!item || !Array.isArray(teams) || teams.length !== 2) return null;
  const home = teamId(teams[0], clubs), away = teamId(teams[1], clubs);
  if (!home || !away || home === away) return null;
  const rawScore = item.score;
  const score = rawScore === null ? null : Array.isArray(rawScore) && rawScore.length === 2 &&
    rawScore.every(goal => typeof goal === 'number' && Number.isInteger(goal) && goal >= 0 && goal <= 99)
    ? [rawScore[0] as number, rawScore[1] as number] as [number, number] : undefined;
  if (score === undefined) return null;
  return { teams: [home, away], score };
}
function validSchedule(teamIds: string[], rounds: LeagueFixture[][]): boolean {
  const pairCounts = new Map<string, number>(), directionCounts = new Map<string, number>();
  for (const round of rounds) {
    if (round.length !== teamIds.length / 2) return false;
    const seen = new Set<string>();
    for (const game of round) {
      if (!teamIds.includes(game.teams[0]) || !teamIds.includes(game.teams[1]) || game.teams[0] === game.teams[1] || seen.has(game.teams[0]) || seen.has(game.teams[1])) return false;
      seen.add(game.teams[0]); seen.add(game.teams[1]);
      const sorted = [...game.teams].sort(), pair = sorted.join('/'), direction = game.teams.join('/');
      pairCounts.set(pair, (pairCounts.get(pair) ?? 0) + 1);
      directionCounts.set(direction, (directionCounts.get(direction) ?? 0) + 1);
    }
    if (seen.size !== teamIds.length) return false;
  }
  const legs = rounds.length === teamIds.length - 1 ? 1 : 2;
  for (let first = 0; first < teamIds.length; first++) for (let second = first + 1; second < teamIds.length; second++) {
    const home = teamIds[first]!, away = teamIds[second]!, pair = [home, away].sort().join('/');
    if (pairCounts.get(pair) !== legs || legs === 2 &&
      (directionCounts.get(`${home}/${away}`) !== 1 || directionCounts.get(`${away}/${home}`) !== 1)) return false;
  }
  return true;
}
function migrate(value: unknown, clubs: Club[]): League | null {
  const raw = record(value), rawTeamIds = raw?.teamIds ?? raw?.teams;
  if (!raw || !Array.isArray(rawTeamIds)) return null;
  const ids = rawTeamIds.map(value => teamId(value, clubs));
  if (ids.length < 2 || ids.some(id => !id) || new Set(ids).size !== ids.length) return null;
  const savedUserTeam = teamId(raw.userTeam, clubs);
  if (savedUserTeam && !ids.includes(savedUserTeam)) return null;
  const userTeam = savedUserTeam ?? ids[0]!;
  const rounds = Array.isArray(raw.rounds) ? raw.rounds.map(round => Array.isArray(round) ? round.map(item => fixture(item, clubs)) : null) : null;
  if (!rounds || rounds.some(round => !round || round.some(item => !item))) return null;
  const size = [3, 5, 7, 11].includes(Number(raw.size)) ? Number(raw.size) : 3;
  const league: League = { version: 1, season: typeof raw.season === 'string' ? raw.season : '2025/26', teamIds: ids as string[],
    userTeam, size, round: 0, rounds: rounds as LeagueFixture[][], finished: raw.finished === true };
  const validRoundCounts = league.teamIds.length === 8 ? [7, 14] : league.teamIds.length === 20 ? [38] : [];
  if (!validRoundCounts.includes(league.rounds.length) || !validSchedule(league.teamIds, league.rounds)) return null;
  return league.teamIds.length === 8 && league.rounds.length === 14 ? expandLeague(league, clubs) : league;
}

export function loadLeague(storage: Storage = globalThis.localStorage, clubs: Club[] = CLUBS): League | null {
  try { return migrate(JSON.parse(storage.getItem(STORAGE_KEY) || 'null') as unknown, clubs); }
  catch { return null; }
}
export function saveLeague(league: League | null, storage: Storage = globalThis.localStorage): void {
  try {
    if (!league) storage.removeItem(STORAGE_KEY);
    else storage.setItem(STORAGE_KEY, JSON.stringify(league));
  } catch { /* Local season progress is optional when storage is disabled. */ }
}
