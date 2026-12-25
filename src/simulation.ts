import { CLUBS, FORMATS } from './data.js';
import { tacticalTargets, type TacticalTarget } from './tactics.js';
import type { Action, Ball, Club, Field, Formation, FormationPosition, GameEvent, GoalReplay, Input, Intent, MatchOptions, PendingPass, Phase, Player, Pose, Position, ReplayFrame, Restart, RestartType, Stats, TacticStyle } from './contracts.js';

export const STEP = 1 / 60;
export const BALL_RADIUS = 0.22;
export const POSE_SECONDS: Record<Pose, number> = { idle: 0, pass: 0.38, shoot: 0.55, tackle: 0.48, slide: 0.8, save: 0.65, receive: 0.28 };
const clamp = (n: number, a: number, b: number): number => Math.max(a, Math.min(b, n));
const length = (x: number, z: number): number => Math.hypot(x, z);
const distance = (a: Position, b: Position): number => length(a.x - b.x, a.z - b.z);
const unit = (x: number, z: number, fallbackX = 1, fallbackZ = 0): [number, number] => {
  const d = length(x, z);
  return d > 0.0001 ? [x / d, z / d] : [fallbackX, fallbackZ];
};
const angleDelta = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const sideDirection = (team: number, half: number): number => (team === 0 ? 1 : -1) * (half === 1 ? 1 : -1);
const freshStats = (): Stats => ({ shots: 0, passes: 0, completed: 0, possession: 0, fouls: 0, yellow: 0, red: 0 });
interface ForwardRun extends Position { until: number; onside: boolean }

export function formationPositions(field: Field, team: number, half = 1, formation: Formation = '433'): FormationPosition[] {
  const dir = sideDirection(team, half);
  const positions = [{ x: -dir * (field.length / 2 - 1.05), z: 0, keeper: true }];
  const lines = field.count === 11 && formation === '442' ? [4, 4, 2] : field.lines;
  lines.forEach((n, line) => {
    for (let i = 0; i < n; i++) {
      const x = dir * (-field.length / 2 + field.length * (0.27 + line * (0.40 / Math.max(1, lines.length - 1))));
      const z = n === 1 ? 0 : (i / (n - 1) - 0.5) * field.width * (line === 0 ? 0.56 : 0.70);
      positions.push({ x, z, keeper: false });
    }
  });
  return positions;
}

export function isOffsidePosition(target: Position, ball: Position, opponents: Player[], direction: number): boolean {
  if (target.x * direction <= 0 || target.x * direction <= ball.x * direction + 0.05) return false;
  const line = opponents.filter(p => !p.sentOff).map(p => p.x * direction).sort((a, b) => b - a)[1];
  return line !== undefined && target.x * direction > line + 0.05;
}

// Sweep a segment against a post's horizontal cross-section.
export function segmentCircle(x0: number, z0: number, x1: number, z1: number, cx: number, cz: number, radius: number): number | null {
  const dx = x1 - x0, dz = z1 - z0, ox = x0 - cx, oz = z0 - cz;
  const a = dx * dx + dz * dz;
  if (a < 1e-10) return null;
  const b = 2 * (ox * dx + oz * dz), c = ox * ox + oz * oz - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

export class Match {
  options: MatchOptions;
  field: Field;
  clubs: [Club, Club];
  mode: MatchOptions['mode'];
  half = 1;
  clock = 0;
  elapsed = 0;
  score: [number, number] = [0, 0];
  stats: [Stats, Stats] = [freshStats(), freshStats()];
  players: Player[] = [];
  events: GameEvent[] = [];
  phase: Phase = 'playing';
  phaseTimer = 0;
  paused = false;
  controlled = 1;
  pendingPass: PendingPass | null = null;
  restart: Restart | null = null;
  lastGoalTeam: number | null = null;
  substitutions: [number, number] = [0, 0];
  keeperRush = 0;
  tackleProtection = 0;
  heldRestart: RestartType | null = null;
  private restartSpot: Position | null = null;
  private restartWall = new Map<number, Position>();
  addedTime = 0;
  private tacticCache = new Map<number, { key: string; targets: Map<number, TacticalTarget> }>();
  private forwardRuns = new Map<number, ForwardRun>();
  private selectionChangedAt = -Infinity;
  private manualSwitchUntil = -Infinity;
  private manualSwitchOwner: number | null = null;
  private selectionBallOwner: number | null = null;
  pendingSubstitutions: [number[], number[]] = [[], []];
  previousPlayers = new Map<number, { x: number; z: number; angle: number }>();
  previousBall = { x: 0, z: 0, y: BALL_RADIUS };
  private replayBuffer: ReplayFrame[] = [];
  ball: Ball;
  constructor(options: Partial<MatchOptions> = {}) {
    this.options = { mode: 'match', size: 3, home: 0, away: 1, difficulty: 'normal', passAssist: true, formation: '442', tactics: 'balanced', opponentProfile: 'possession', replayEnabled: true, awayKit: false, ...options };
    this.field = FORMATS[this.options.size] || FORMATS[3];
    this.clubs = [CLUBS[this.options.home] || CLUBS[0], CLUBS[this.options.away] || CLUBS[1]];
    if (this.options.awayKit) {
      const away = this.clubs[1];
      this.clubs[1] = { ...away, color: away.trim, trim: away.dark, dark: away.color };
    }
    this.mode = this.options.mode;
    this.createPlayers();
    this.ball = { x: 0, z: 0, y: BALL_RADIUS, vx: 0, vz: 0, vy: 0, spin: 0, owner: null, lastTouch: null };
    this.kickoff(0);
  }
  direction(team: number): number { return sideDirection(team, this.half); }
  private inOwnPenaltyArea(p: Player): boolean {
    const full = Number(this.options.size) === 11;
    const depth = full ? 16.5 : Math.min(16.5, this.field.length * 0.135);
    const halfWidth = full ? 20.16 : Math.min(20.16, this.field.goalWidth / 2 + depth * 0.75);
    return p.x * this.direction(p.team) <= -this.field.length / 2 + depth && Math.abs(p.z) <= halfWidth;
  }
  createPlayers(): void {
    this.players = [];
    for (let team = 0; team < (this.mode === 'training' ? 1 : 2); team++) {
      const positions = this.mode === 'training' ? [{ x: -this.field.length * 0.28, z: 0, keeper: false }] : formationPositions(this.field, team, this.half, team === 0 ? this.options.formation : '433');
      positions.forEach((pos, index) => {
        this.players.push({ id: team * 20 + index, team, index, keeper: pos.keeper, x: pos.x, z: pos.z,
          vx: 0, vz: 0, angle: this.direction(team) === 1 ? 0 : Math.PI, baseX: pos.x, baseZ: pos.z,
          touchCooldown: 0, tackleCooldown: 0, decision: 0.4 + index * 0.16, hold: 0, cards: 0, sentOff: false, substituted: false,
          stamina: 1, keeperReaction: 0, shirtNumber: index + 1, pose: 'idle', poseTime: 0 });
      });
    }
  }
  active(team?: number): Player[] { return this.players.filter(p => !p.sentOff && !p.substituted && (team === undefined || p.team === team)); }
  player(id: number | null | undefined): Player | undefined { return this.players.find(p => p.id === id && !p.sentOff && !p.substituted); }
  emit(type: string, extra: Partial<Omit<GameEvent, 'type' | 'time'>> = {}): void { this.events.push({ type, ...extra, time: this.elapsed }); }
  drainEvents(): GameEvent[] { return this.events.splice(0); }
  createGoalReplay(team: number): GoalReplay {
    const scorer = this.player(this.ball.lastTouch);
    const frames = this.replayBuffer.map(frame => ({ ...frame, ball: { ...frame.ball }, players: frame.players.map(player => ({ ...player })) }));
    return { scorer: scorer?.team === team ? this.clubs[team].squad[scorer.shirtNumber - 1] || this.clubs[team].name : this.clubs[team].name,
      minute: Math.max(1, Math.ceil(((this.half - 1) * this.field.halfSeconds + this.clock) / 60)), frames };
  }
  private recordReplayFrame(): void {
    if (!this.options.replayEnabled) return;
    this.replayBuffer.push({ elapsed: this.elapsed, ball: { ...this.ball }, players: this.active().map(player => ({ id: player.id, x: player.x, z: player.z, angle: player.angle, pose: player.pose, poseTime: player.poseTime })) });
    if (this.replayBuffer.length > 361) this.replayBuffer.shift();
  }
  capture(): void {
    for (const p of this.active()) this.previousPlayers.set(p.id, { x: p.x, z: p.z, angle: p.angle });
    this.previousBall = { x: this.ball.x, z: this.ball.z, y: this.ball.y };
  }
  setPose(p: Player, pose: Pose): void { p.pose = pose; p.poseTime = POSE_SECONDS[pose]; }
  kickoff(team: number): void {
    this.applySubstitutions();
    this.tacticCache.clear(); this.forwardRuns.clear();
    this.phase = 'playing';
    this.phaseTimer = 0;
    this.pendingPass = null;
    this.restart = null;
    this.keeperRush = 0;
    this.tackleProtection = 0.2;
    this.heldRestart = null;
    this.restartSpot = null; this.restartWall.clear();
    this.selectionChangedAt = this.elapsed;
    this.manualSwitchUntil = -Infinity; this.manualSwitchOwner = null; this.selectionBallOwner = null;
    if (this.mode === 'training') {
      const p = this.players[0];
      Object.assign(p, { x: -this.field.length * 0.28, z: 0, vx: 0, vz: 0, angle: 0, touchCooldown: 0, pose: 'idle', poseTime: 0 });
      Object.assign(this.ball, { x: p.x + 0.65, z: 0, y: BALL_RADIUS, vx: 0, vz: 0, vy: 0, spin: 0, owner: p.id, lastTouch: p.id });
      this.controlled = p.id;
      this.capture();
      return;
    }
    for (let t = 0; t < 2; t++) {
      const positions = formationPositions(this.field, t, this.half, t === 0 ? this.options.formation : '433');
      this.active(t).forEach(p => {
        const pos = positions[p.index] || positions[positions.length - 1];
        Object.assign(p, { x: pos.x, z: pos.z, baseX: pos.x, baseZ: pos.z, vx: 0, vz: 0,
          angle: this.direction(t) > 0 ? 0 : Math.PI, hold: 0, touchCooldown: 0, decision: 0.5 + p.index * 0.12, pose: 'idle', poseTime: 0 });
      });
    }
    const taker = this.active(team).filter(p => !p.keeper).at(-1) || this.active(team)[0];
    taker.x = -this.direction(team) * 0.65; taker.z = 0;
    Object.assign(this.ball, { x: 0, z: 0, y: BALL_RADIUS, vx: 0, vz: 0, vy: 0, spin: 0, owner: taker.id, lastTouch: taker.id });
    this.controlled = team === 0 ? taker.id : (this.active(0).find(p => !p.keeper)?.id ?? 0);
    this.capture();
  }
  resetTraining(): void { if (this.mode === 'training') this.kickoff(0); }
  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  nextHalf(): void {
    if (this.phase !== 'halftime') return;
    this.half = 2; this.clock = 0; this.addedTime = 0; this.kickoff(1); this.paused = false; this.emit('kickoff');
  }
  step(input: Input = {}, dt = STEP): void {
    if (this.paused || this.phase === 'finished' || this.phase === 'halftime') return;
    this.capture();
    this.elapsed += dt;
    if (this.phase !== 'playing') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.phase === 'goal') { this.kickoff(1 - (this.lastGoalTeam ?? 0)); this.emit('kickoff'); }
        else if (this.phase === 'restart') this.takeRestart();
      }
      return;
    }
    if (this.mode !== 'training') {
      this.clock += dt;
      if (this.clock >= this.field.halfSeconds + this.addedTime) {
        this.clock = this.field.halfSeconds + this.addedTime;
        this.phase = this.half === 1 ? 'halftime' : 'finished';
        this.emit(this.phase);
        return;
      }
    }
    const currentOwner = this.player(this.ball.owner);
    if (currentOwner) this.stats[currentOwner.team].possession += dt;
    for (const p of this.active()) {
      p.touchCooldown = Math.max(0, p.touchCooldown - dt);
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      p.decision -= dt;
      p.keeperReaction = Math.max(0, p.keeperReaction - dt);
      p.poseTime = Math.max(0, p.poseTime - dt);
      if (p.poseTime === 0) p.pose = 'idle';
      p.hold = this.ball.owner === p.id ? p.hold + dt : 0;
    }
    this.keeperRush = Math.max(0, this.keeperRush - dt);
    this.tackleProtection = Math.max(0, this.tackleProtection - dt);
    for (const [id, run] of this.forwardRuns) if (run.until <= this.elapsed || !this.player(id) || this.ball.owner === id) this.forwardRuns.delete(id);
    this.updateControlledPlayer();
    for (const action of input.actions || []) this.handleAction(action, input);
    if (this.phase !== 'playing') return;
    for (const p of this.active()) {
      const control = p.id === this.controlled;
      let intent = control ? { x: input.moveX || 0, z: input.moveZ || 0, sprint: !!input.sprint } : this.aiIntent(p);
      if (this.heldRestart && this.ball.owner === p.id) intent = { x: 0, z: 0, sprint: false };
      if (this.heldRestart === 'penalty' && p.keeper && p.team !== this.player(this.ball.owner)?.team) intent = { x: 0, z: 0, sprint: false };
      if (control && input.contain && this.player(this.ball.owner)?.team === 1) {
        const opponent = this.player(this.ball.owner);
        if (opponent) {
          const [x, z] = unit(opponent.x - this.direction(1) * 0.8 - p.x, opponent.z - p.z, 0, 0);
          intent = { x: intent.x || x * 0.6, z: intent.z || z * 0.6, sprint: false };
        }
      }
      this.movePlayer(p, intent, dt);
      if (this.heldRestart) this.enforceRestartPosition(p);
    }
    this.separatePlayers();
    if (this.phase !== 'playing') return;
    this.updateBall(dt);
    if (this.phase !== 'playing') return;
    this.contacts();
    this.recordReplayFrame();
  }
  movePlayer(p: Player, intent: Intent, dt: number): void {
    if (p.pose === 'slide' && p.poseTime > 0.12) {
      const speed = length(p.vx, p.vz), next = Math.max(0, speed - 8 * dt);
      if (speed > 0) { p.vx *= next / speed; p.vz *= next / speed; }
      p.x = clamp(p.x + p.vx * dt, -this.field.length / 2 + 0.2, this.field.length / 2 - 0.2);
      p.z = clamp(p.z + p.vz * dt, -this.field.width / 2 + 0.2, this.field.width / 2 - 0.2);
      return;
    }
    const magnitude = Math.min(1, length(intent.x || 0, intent.z || 0));
    const [dx, dz] = unit(intent.x || 0, intent.z || 0, 0, 0);
    const moving = !!(dx || dz);
    const sprint = intent.sprint && moving && p.stamina > 0.12;
    const maxSpeed = (p.keeper ? 4.4 : 4.9) * (sprint ? 1.48 : 1) * (0.88 + 0.12 * p.stamina);
    p.stamina = clamp(p.stamina + (sprint ? -0.095 : 0.055) * dt, 0, 1);
    const tvx = dx * maxSpeed * magnitude, tvz = dz * maxSpeed * magnitude;
    const ax = tvx - p.vx, az = tvz - p.vz, d = length(ax, az);
    const change = Math.min(d, (moving ? 15 : 19) * dt);
    if (d > 0) { p.vx += ax / d * change; p.vz += az / d * change; }
    if (moving) {
      const target = Math.atan2(dz, dx);
      p.angle += clamp(angleDelta(p.angle, target), -7 * dt, 7 * dt);
    }
    p.x = clamp(p.x + p.vx * dt, -this.field.length / 2 + 0.2, this.field.length / 2 - 0.2);
    p.z = clamp(p.z + p.vz * dt, -this.field.width / 2 + 0.2, this.field.width / 2 - 0.2);
  }
  separatePlayers(): void {
    const players = this.active();
    for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j], dx = b.x - a.x, dz = b.z - a.z, d = length(dx, dz);
      if (d >= 0.58) continue;
      const [x, z] = unit(dx, dz, 0, 1), push = (0.58 - d) * 0.5;
      a.x = clamp(a.x - x * push, -this.field.length / 2 + 0.2, this.field.length / 2 - 0.2);
      a.z = clamp(a.z - z * push, -this.field.width / 2 + 0.2, this.field.width / 2 - 0.2);
      b.x = clamp(b.x + x * push, -this.field.length / 2 + 0.2, this.field.length / 2 - 0.2);
      b.z = clamp(b.z + z * push, -this.field.width / 2 + 0.2, this.field.width / 2 - 0.2);
    }
  }
  setTactics(style: TacticStyle): void {
    this.options.tactics = style; this.tacticCache.clear();
  }
  teamTargets(team: number): Map<number, TacticalTarget> {
    const owner = this.player(this.ball.owner);
    const late = this.clock > this.field.halfSeconds * 0.7 && this.half === 2;
    const style = team === 0 ? this.options.tactics : late && this.score[1] !== this.score[0]
      ? this.score[1] < this.score[0] ? 'attacking' : 'defensive' : 'balanced';
    const key = [Math.floor(this.elapsed * 4), this.half, this.ball.owner, style, team === 1 ? this.options.opponentProfile : '', this.players.length].join('/');
    const cached = this.tacticCache.get(team);
    if (cached?.key === key) return cached.targets;
    const targets = tacticalTargets({ field: this.field, team, direction: this.direction(team), style,
      opponentProfile: team === 1 ? this.options.opponentProfile : undefined,
      players: this.active(), ball: this.ball, owner });
    this.tacticCache.set(team, { key, targets });
    return targets;
  }
  aiIntent(p: Player): Intent {
    if (this.mode === 'training') return { x: 0, z: 0, sprint: false };
    const dir = this.direction(p.team), ball = this.ball, owner = this.player(ball.owner);
    if (owner?.id === p.id && this.heldRestart) {
      if (p.hold >= 0.7 && p.id !== this.controlled) this.takeSetPiece(p);
      return { x: 0, z: 0, sprint: false };
    }
    const run = this.forwardRuns.get(p.id);
    if (run && run.until > this.elapsed && owner?.id !== p.id) {
      let x = run.x;
      if (run.onside && Number(this.options.size) >= 7) {
        const line = this.active(1 - p.team).map(q => q.x * dir).sort((a, b) => b - a)[1] ?? this.field.length / 2;
        x = Math.min(x * dir, Math.max(0, ball.x * dir, line) - 0.35) * dir;
      }
      const [dx, dz] = unit(x - p.x, run.z - p.z, 0, 0);
      return { x: dx, z: dz, sprint: length(x - p.x, run.z - p.z) > 1 };
    }
    const level = this.options.difficulty;
    const speedFactor = level === 'easy' ? 0.72 : level === 'hard' ? 1 : 0.88;
    let tx = p.baseX, tz = p.baseZ, sprint = false;
    if (p.keeper && this.inOwnPenaltyArea(p)) {
      const goalX = -dir * (this.field.length / 2 - 0.8);
      tx = goalX + dir * clamp((ball.x - goalX) * dir * 0.12, 0, 2.6);
      tz = clamp(ball.z * 0.55, -this.field.goalWidth / 2 + 0.25, this.field.goalWidth / 2 - 0.25);
      const nearGoal = (ball.x - goalX) * dir < 6 && (ball.x - goalX) * dir > -1;
      if (nearGoal && !owner && ball.y < 2.1) { tx = ball.x; tz = ball.z; sprint = true; }
      if (!owner && p.keeperReaction <= 0 && ball.vx * dir < -1) {
        const time = (goalX - ball.x) / ball.vx;
        if (time > 0 && time < 1.4) { tx = goalX; tz = clamp(ball.z + ball.vz * time, -this.field.goalWidth / 2, this.field.goalWidth / 2); sprint = true; }
      }
      if (p.team === 0 && this.keeperRush > 0 && owner?.team !== 0) {
        tx = owner?.x ?? ball.x; tz = owner?.z ?? ball.z; sprint = true;
        if (owner && distance(p, owner) < 1.1) this.tackle(p);
      }
      if (owner?.id === p.id && p.hold > 1.15 && p.decision <= 0) {
        const target = this.bestPass(p, dir, 0, false);
        if (target) this.kickPass(p, target, 0.55, false);
        else this.kickBall(p, dir, 0, 8, 1.1, 'pass');
        p.decision = 1;
      }
    } else if (owner?.id === p.id) {
      if (this.heldRestart === 'throwIn' && p.hold > 0.6) {
        const target = this.bestPass(p, dir, 0, true);
        if (target) this.kickPass(p, target, 0.45);
        else this.kickBall(p, dir, -Math.sign(p.z), 7, 2.4, 'pass');
      }
      tx = dir * (this.field.length / 2 - 1.5);
      tz = clamp(p.z * 0.68, -this.field.width * 0.3, this.field.width * 0.3);
      sprint = true;
      if (p.decision <= 0) {
        const goalDist = this.field.length / 2 - dir * p.x;
        const pressure = this.active(1 - p.team).filter(q => !q.keeper).reduce((a, q) => Math.min(a, distance(p, q)), Infinity);
        const pass = this.bestPass(p, dir, 0, level !== 'easy');
        const shotRange = Math.min(28, this.field.length * 0.52);
        const shootingLane = Math.abs(p.z) < this.field.goalWidth / 2 + shotRange * 0.55;
        if (goalDist < shotRange && shootingLane && (pressure < 4.5 || p.hold > 1.35)) {
          const keeper = this.active(1 - p.team).find(q => q.keeper);
          const corner = keeper && keeper.z >= 0 ? -1 : 1;
          const aimZ = corner * (this.field.goalWidth / 2 - 0.5) * (level === 'easy' ? 0.65 : 0.92);
          const [sx, sz] = unit(dir * goalDist, aimZ - p.z);
          this.kickBall(p, sx, sz, 14 + (level === 'hard' ? 3 : 0), 0.6, 'shoot');
        } else if (pass && p.team === 1 && this.options.opponentProfile === 'possession' && p.hold > 0.45 && pressure < 4.2) {
          this.kickPass(p, pass, 0.4, pass.x * dir > p.x * dir + 2);
        } else if (pass && p.hold > 0.8 && (pressure < (level === 'easy' ? 1.5 : 2.8) || p.hold > (p.team === 1 && this.options.opponentProfile === 'counter' ? 1.4 : 3))) {
          this.kickPass(p, pass, 0.55, p.team === 1 && this.options.opponentProfile === 'counter');
        }
        p.decision = level === 'easy' ? 0.9 : 0.45;
      }
    } else {
      const target = this.teamTargets(p.team).get(p.id);
      if (target) {
        tx = target.x; tz = target.z; sprint = target.sprint;
        const facing = owner ? Math.cos(p.angle) * (owner.x - p.x) + Math.sin(p.angle) * (owner.z - p.z) : 0;
        if (target.pressing && owner && facing > 0.1 && distance(p, owner) < 0.86 && p.tackleCooldown <= 0 && p.decision <= 0) {
          this.tackle(p); p.decision = level === 'easy' ? 0.6 : 0.22;
        }
      }
    }
    const [x, z] = unit(tx - p.x, tz - p.z, 0, 0);
    return { x: Math.abs(tx - p.x) + Math.abs(tz - p.z) < 0.4 ? 0 : x * speedFactor,
      z: Math.abs(tx - p.x) + Math.abs(tz - p.z) < 0.4 ? 0 : z * speedFactor, sprint };
  }
  handleAction(action: Action, input: Input = {}): void {
    if (action.type === 'reset') { this.resetTraining(); return; }
    if (action.type === 'switch') {
      const player = this.player(this.controlled);
      if (player && this.ball.owner === player.id && !this.heldRestart && this.mode !== 'training') {
        const dir = this.direction(player.team);
        const [dx, dz] = unit(input.moveX || 0, input.moveZ || 0, dir, 0);
        const teammate = this.bestPass(player, dx, dz, true);
        if (teammate) this.startForwardRun(teammate, true);
      } else if (!this.heldRestart || this.ball.owner !== this.controlled) this.switchPlayer();
      return;
    }
    const p = this.player(this.controlled);
    if (!p) return;
    const owner = this.player(this.ball.owner);
    if (owner?.id === p.id) {
      if ((this.heldRestart === 'penalty' && action.type !== 'shoot') || (this.heldRestart === 'throwIn' && action.type === 'shoot')) return;
      if (action.type === 'pass' || action.type === 'through' || action.type === 'lob') {
        const [dx, dz] = unit(input.moveX || 0, input.moveZ || 0, Math.cos(p.angle), Math.sin(p.angle));
        const target = this.bestPass(p, dx, dz, this.options.passAssist !== false);
        const charge = clamp(action.charge || 0.25, 0.1, 1);
        if (target) {
          this.kickPass(p, target, charge, action.type === 'through', action.type === 'lob');
          if (action.type === 'pass' && action.oneTwo && !p.keeper) this.startForwardRun(p, false);
        }
        else this.kickBall(p, dx, dz, 5 + 6 * charge, action.type === 'lob' ? 3.8 + charge * 1.7 : 0.15, 'pass');
      } else if (action.type === 'shoot') {
        const dir = this.direction(p.team), mx = input.moveX || 0, mz = input.moveZ || 0;
        const [dx, dz] = unit(mx, mz, dir, clamp(-p.z / this.field.width, -0.3, 0.3));
        const charge = clamp(action.charge || 0.2, 0.1, 1);
        const running = length(p.vx, p.vz) > 4 ? 0.12 : 0;
        const [sx, sz] = unit(dx * (1 - running), dz + Math.sin(this.elapsed * 41) * running);
        this.kickBall(p, sx, sz, 12 + charge * 13, 0.6 + charge * 2.3, 'shoot');
      }
    } else if (action.type === 'shoot') {
      if (!owner && Number(this.options.size) >= 5 && this.ball.y > 0.6 && this.ball.y < 2.2 && distance(p, this.ball) < 1.15) {
        if (this.isOffsideParticipant(p)) { this.callOffside(p); return; }
        const height = this.ball.y, [x, z] = unit(this.direction(p.team) * this.field.length / 2 - p.x, -p.z);
        this.kickBall(p, x, z, 17, 0, 'shoot'); this.ball.y = height;
      } else this.tackle(p);
    }
    else if (action.type === 'lob') this.tackle(p, true);
    else if (action.type === 'through' && this.mode !== 'training') this.keeperRush = 1.5;
  }
  private startForwardRun(p: Player, onside: boolean): void {
    const dir = this.direction(p.team), distance = Math.min(10, Math.max(4, this.field.length * 0.2));
    this.forwardRuns.set(p.id, { x: clamp(p.x + dir * distance, -this.field.length / 2 + 0.5, this.field.length / 2 - 0.5),
      z: p.z, until: this.elapsed + 2.4, onside });
  }
  bestPass(p: Player, dx: number, dz: number, assist = true): Player | null {
    const candidates = this.active(p.team).filter(q => q.id !== p.id && !q.keeper);
    if (!candidates.length) return null;
    return candidates.map(q => {
      const [x, z] = unit(q.x - p.x, q.z - p.z);
      const dot = x * dx + z * dz;
      const d = distance(p, q);
      let blocked = 0;
      if (assist) {
        const vx = q.x - p.x, vz = q.z - p.z;
        for (const o of this.active(1 - p.team)) {
          const t = clamp(((o.x - p.x) * vx + (o.z - p.z) * vz) / (d * d || 1), 0, 1);
          if (t > 0.08 && t < 0.95 && length(o.x - (p.x + vx * t), o.z - (p.z + vz * t)) < 1.25) blocked += 1.2;
        }
      }
      return { q, score: dot * 3 - d * 0.035 - blocked };
    }).sort((a, b) => b.score - a.score)[0].q;
  }
  kickPass(p: Player, target: Player, charge = 0.5, through = false, lob = false): void {
    const lead = through ? 1.25 : 0.28;
    const [dx, dz] = unit(target.x + target.vx * lead - p.x, target.z + target.vz * lead - p.z);
    const checkOffside = Number(this.options.size) >= 7 && !['throwIn', 'corner', 'goalKick'].includes(this.heldRestart ?? '');
    const offsidePlayers = checkOffside ? this.active(p.team).filter(q => q.id !== p.id && isOffsidePosition(q, this.ball, this.active(1 - p.team), this.direction(p.team))).map(q => q.id) : [];
    const offside = offsidePlayers.includes(target.id);
    const cross = Number(this.options.size) >= 5 && Math.abs(p.z) > this.field.width * 0.28 && (through || charge > 0.7);
    const lift = lob ? 3.8 + charge * 1.7 : cross ? 3.8 : through && Number(this.options.size) >= 5 ? 2 : 0.12;
    this.kickBall(p, dx, dz, 6 + charge * 9 + (through ? 2 : 0), lift, 'pass');
    this.pendingPass = { from: p.id, team: p.team, target: target.id, offside, offsidePlayers };
    if (p.team === 0 && p.id === this.controlled) this.selectPlayer(target.id);
  }
  private isOffsideParticipant(p: Player): boolean {
    const pass = this.pendingPass;
    return !!pass && (pass.offsidePlayers?.includes(p.id) === true || pass.offside && pass.target === p.id);
  }
  private callOffside(p: Player): void {
    const team = 1 - p.team;
    this.pendingPass = null; this.emit('offside', { team });
    this.queueRestart('freeKick', team, p.x, p.z);
  }
  kickBall(p: Player, dx: number, dz: number, speed: number, vy: number, type: 'pass' | 'shoot'): void {
    let [x, z] = unit(dx, dz, this.direction(p.team), 0);
    if (type === 'shoot') {
      const bodyAngle = Math.abs(angleDelta(p.angle, Math.atan2(z, x)));
      const error = Math.sin(this.elapsed * 37 + p.id) * Math.max(0, bodyAngle - 0.55) * 0.09;
      [x, z] = unit(x, z + error);
    }
    this.setPose(p, type);
    Object.assign(this.ball, { x: p.x + x * 0.72, z: p.z + z * 0.72, y: BALL_RADIUS + 0.02,
      vx: x * speed, vz: z * speed, vy, spin: type === 'shoot' ? clamp(angleDelta(p.angle, Math.atan2(z, x)) * 1.1, -3, 3) : 0, owner: null, lastTouch: p.id });
    if (this.heldRestart === 'throwIn') { this.ball.y = 1.65; this.ball.vy = 2.4; }
    this.heldRestart = null;
    this.restartSpot = null; this.restartWall.clear();
    p.touchCooldown = 0.35;
    p.hold = 0;
    if (type === 'shoot') {
      this.stats[p.team].shots++; this.pendingPass = null;
      const keeper = this.active(1 - p.team).find(q => q.keeper);
      if (keeper) keeper.keeperReaction = this.options.difficulty === 'easy' ? 0.45 : this.options.difficulty === 'hard' ? 0.19 : 0.3;
    }
    if (type === 'pass') this.stats[p.team].passes++;
    this.emit(type, { team: p.team, strength: speed });
  }
  tackle(p: Player, slide = false): void {
    if (p.tackleCooldown > 0 || this.mode === 'training' || this.heldRestart) return;
    p.tackleCooldown = slide ? 1.15 : 0.75;
    this.setPose(p, slide ? 'slide' : 'tackle');
    if (slide) { p.vx = Math.cos(p.angle) * 6; p.vz = Math.sin(p.angle) * 6; }
    const o = this.player(this.ball.owner);
    if (!o || o.team === p.team || o.keeper && this.inOwnPenaltyArea(o) || this.tackleProtection > 0 || distance(p, o) > (slide ? 1.65 : 1.25)) return;
    const [dx, dz] = unit(o.x - p.x, o.z - p.z);
    const facing = Math.cos(p.angle) * dx + Math.sin(p.angle) * dz;
    if (Number(this.options.size) >= 5 && (facing < (slide ? 0.1 : -0.3) || length(p.vx, p.vz) > 6.4 && facing < 0.55)) {
      this.foul(p, o); return;
    }
    if (facing < -0.55) return;
    this.ball.owner = p.id; this.ball.lastTouch = p.id; this.ball.vx = p.vx * 0.5; this.ball.vz = p.vz * 0.5; this.ball.spin = 0;
    if (p.team === 0 && this.controlled >= 0) this.selectPlayer(p.id, true);
    this.tackleProtection = 0.35;
    this.heldRestart = null;
    this.pendingPass = null; p.touchCooldown = 0; this.emit('tackle', { team: p.team });
  }
  foul(p: Player, victim: Player): void {
    this.stats[p.team].fouls++; p.cards++; this.stats[p.team].yellow++;
    if (Number(this.options.size) === 11) this.addedTime += 2;
    this.emit('foul', { team: p.team });
    if (p.cards >= 2) {
      p.sentOff = true; this.stats[p.team].red++; this.emit('red', { team: p.team });
      if (this.controlled === p.id) this.switchPlayer();
    }
    const inBox = Number(this.options.size) === 11 && Math.abs(victim.x) > this.field.length / 2 - 16.5 && victim.x * this.direction(victim.team) > 0 && Math.abs(victim.z) < 20.16;
    this.queueRestart(inBox ? 'penalty' : 'freeKick', victim.team,
      inBox ? this.direction(victim.team) * (this.field.length / 2 - 11) : victim.x, inBox ? 0 : victim.z);
  }
  private selectPlayer(id: number, announce = false): void {
    if (this.controlled === id) return;
    this.controlled = id; this.selectionChangedAt = this.elapsed;
    if (announce) this.emit('switch');
  }
  private selectionCandidates(): Player[] {
    const active = this.active(0), outfield = active.filter(p => !p.keeper);
    return outfield.length ? outfield : active;
  }
  // Estimate when a player can reach the ball or the goal side of its carrier.
  private interceptionScore(p: Player): number {
    const b = this.ball, owner = this.player(b.owner);
    const speed = 4.9 * 1.48 * (0.88 + 0.12 * p.stamina);
    const ballSpeed = length(b.vx, b.vz), friction = b.y > BALL_RADIUS + 0.01 ? 0.16 : 2.5;
    const initialDistance = distance(p, owner || b);
    let remaining = 0;
    for (let i = 0; i <= 12; i++) {
      const t = i * 0.1;
      const travelTime = ballSpeed > 0 ? Math.min(t, ballSpeed / friction) : 0;
      const travel = ballSpeed * travelTime - 0.5 * friction * travelTime * travelTime;
      const tx = owner ? owner.x + owner.vx * Math.min(t, 0.55) - this.direction(0) * 0.55
        : b.x + (ballSpeed ? b.vx / ballSpeed * travel : 0);
      const tz = owner ? owner.z + owner.vz * Math.min(t, 0.55) : b.z + (ballSpeed ? b.vz / ballSpeed * travel : 0);
      const px = p.x + p.vx * Math.min(t, 0.22) * 0.65, pz = p.z + p.vz * Math.min(t, 0.22) * 0.65;
      const reach = 0.85 + speed * Math.max(0, t - 0.15);
      const gap = length(px - clamp(tx, -this.field.length / 2, this.field.length / 2),
        pz - clamp(tz, -this.field.width / 2, this.field.width / 2)) - reach;
      const height = owner ? BALL_RADIUS : Math.max(BALL_RADIUS, b.y + b.vy * t - 4.905 * t * t);
      if (gap <= 0 && height <= 1.75) return t + initialDistance * 0.008;
      remaining = Math.max(0, gap);
    }
    return 1.2 + remaining / speed + initialDistance * 0.008;
  }
  private rankedCandidates(exclude?: number): Player[] {
    return this.selectionCandidates().filter(p => p.id !== exclude)
      .map(p => ({ p, score: this.interceptionScore(p) }))
      .sort((a, b) => a.score - b.score || a.p.id - b.p.id).map(entry => entry.p);
  }
  get suggestedControlledPlayer(): number | null {
    if (this.mode === 'training' || this.controlled < 0 || this.player(this.ball.owner)?.team === 0) return null;
    return this.rankedCandidates(this.controlled)[0]?.id ?? null;
  }
  updateControlledPlayer(): void {
    // A negative ID leaves both teams to the AI for diagnostics and simulations.
    if (this.controlled < 0 || this.mode === 'training' || this.heldRestart) return;
    const owner = this.player(this.ball.owner), ownerChanged = this.selectionBallOwner !== this.ball.owner;
    this.selectionBallOwner = this.ball.owner;
    if (owner?.team === 0) {
      this.selectPlayer(owner.id, true);
      this.manualSwitchUntil = -Infinity;
      return;
    }
    if (this.elapsed < this.manualSwitchUntil && this.manualSwitchOwner === this.ball.owner && this.player(this.controlled)) return;
    const receiver = this.pendingPass?.team === 0 ? this.player(this.pendingPass.target) : undefined;
    if (receiver && !receiver.keeper) { this.selectPlayer(receiver.id, true); return; }
    const best = this.rankedCandidates()[0], current = this.player(this.controlled);
    if (!best || best.id === this.controlled) return;
    if (!current || !ownerChanged && this.elapsed - this.selectionChangedAt < 0.3) {
      if (!current) this.selectPlayer(best.id, true);
      return;
    }
    if (ownerChanged || current.keeper || this.interceptionScore(best) + 0.18 < this.interceptionScore(current)) {
      this.selectPlayer(best.id, true);
    }
  }
  switchPlayer(): void {
    const next = this.rankedCandidates(this.controlled)[0];
    if (!next) return;
    this.selectPlayer(next.id, true);
    this.manualSwitchUntil = this.elapsed + 0.9; this.manualSwitchOwner = this.ball.owner;
  }
  updateBall(dt: number): void {
    const b = this.ball, owner = this.player(b.owner);
    if (owner) {
      const keeperHolding = owner.keeper && this.inOwnPenaltyArea(owner);
      if (owner.keeper && !keeperHolding) b.y = BALL_RADIUS;
      const d = distance(owner, b);
      if (this.heldRestart && this.restartSpot) {
        b.x = this.restartSpot.x; b.z = this.restartSpot.z; b.y = this.heldRestart === 'throwIn' ? 1.65 : BALL_RADIUS;
        b.vx = 0; b.vz = 0; b.vy = 0; b.spin = 0; return;
      }
      if (d > 2.5 || b.y > 1.1 && !owner.keeper) b.owner = null;
      else if (keeperHolding) {
        b.x = owner.x + Math.cos(owner.angle) * 0.5; b.z = owner.z + Math.sin(owner.angle) * 0.5;
        b.y = 1.15; b.vx = 0; b.vz = 0; b.vy = 0; b.spin = 0;
        return;
      } else if (d < 1.7 && (owner.touchCooldown <= 0 || d > 0.95 || length(owner.vx, owner.vz) < 0.7 && d > 0.78)) {
        const speed = length(owner.vx, owner.vz);
        const [dx, dz] = speed > 0.25 ? unit(owner.vx, owner.vz) : [Math.cos(owner.angle), Math.sin(owner.angle)];
        if (speed > 0.25) {
          const offset = speed > 5.5 ? 1.05 : 0.62, horizon = speed > 5.5 ? 0.14 : 0.18;
          const vx = owner.vx + (owner.x + dx * offset - b.x) / horizon;
          const vz = owner.vz + (owner.z + dz * offset - b.z) / horizon;
          const desired = length(vx, vz), limit = speed + (speed > 5.5 ? 1.25 : 0.55);
          const scale = desired > limit ? limit / desired : 1;
          b.vx = vx * scale; b.vz = vz * scale;
          owner.touchCooldown = horizon;
        } else {
          const footX = owner.x + dx * 0.65, footZ = owner.z + dz * 0.65;
          b.vx = clamp((footX - b.x) * 5, -2.5, 2.5); b.vz = clamp((footZ - b.z) * 5, -2.5, 2.5);
          owner.touchCooldown = d > 0.8 ? 0.08 : 0;
        }
        b.spin = 0;
      }
    }
    const x0 = b.x, z0 = b.z, y0 = b.y;
    // A small lateral acceleration curves spinning shots and decays over time.
    const vx = b.vx, vz = b.vz;
    b.vx -= vz * b.spin * 0.035 * dt; b.vz += vx * b.spin * 0.035 * dt;
    b.spin *= Math.exp(-0.45 * dt);
    if (b.y > BALL_RADIUS + 0.001 || b.vy > 0) {
      b.vy -= 9.81 * dt; b.y += b.vy * dt;
      if (b.y < BALL_RADIUS) { b.y = BALL_RADIUS; b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.42 : 0; b.vx *= 0.83; b.vz *= 0.83; }
    }
    const speed = length(b.vx, b.vz);
    const friction = b.y > BALL_RADIUS + 0.01 ? 0.16 : 2.5;
    if (speed > 0) {
      const next = Math.max(0, speed - friction * dt);
      b.vx *= next / speed; b.vz *= next / speed;
    }
    b.x += b.vx * dt; b.z += b.vz * dt;
    const halfL = this.field.length / 2, halfW = this.field.width / 2, goalHalf = this.field.goalWidth / 2;
    for (const gx of [-halfL, halfL]) for (const gz of [-goalHalf, goalHalf]) {
      const t = segmentCircle(x0, z0, b.x, b.z, gx, gz, BALL_RADIUS + 0.085);
      if (t !== null && y0 + (b.y - y0) * t < this.field.goalHeight + BALL_RADIUS) {
        const hx = x0 + (b.x - x0) * t, hz = z0 + (b.z - z0) * t;
        const [nx, nz] = unit(hx - gx, hz - gz);
        const dot = b.vx * nx + b.vz * nz;
        if (dot < 0) {
          b.vx = (b.vx - 2 * dot * nx) * 0.72; b.vz = (b.vz - 2 * dot * nz) * 0.72;
          b.x = hx + nx * 0.02; b.z = hz + nz * 0.02; this.emit('post');
        }
      }
    }
    for (const gx of [-halfL, halfL]) {
      const t = segmentCircle(x0, y0, b.x, b.y, gx, this.field.goalHeight, BALL_RADIUS + 0.075);
      if (t !== null && Math.abs(z0 + (b.z - z0) * t) < goalHalf) {
        const hx = x0 + (b.x - x0) * t, hy = y0 + (b.y - y0) * t;
        const [nx, ny] = unit(hx - gx, hy - this.field.goalHeight);
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx = (b.vx - 2 * dot * nx) * 0.72; b.vy = (b.vy - 2 * dot * ny) * 0.72;
          b.x = hx + nx * 0.02; b.y = hy + ny * 0.02; this.emit('post');
        }
      }
    }
    const end = halfL + BALL_RADIUS;
    if (Math.abs(b.x) >= end) {
      const sign = Math.sign(b.x), t = clamp((sign * end - x0) / (b.x - x0 || 1), 0, 1);
      const crossZ = z0 + (b.z - z0) * t, crossY = y0 + (b.y - y0) * t;
      if (Math.abs(crossZ) <= goalHalf - BALL_RADIUS && crossY + BALL_RADIUS <= this.field.goalHeight) {
        const scoring = this.direction(0) === sign ? 0 : 1;
        if (this.mode === 'training') { this.emit('goal', { team: 0 }); this.phase = 'goal'; this.phaseTimer = 1.15; this.lastGoalTeam = 0; }
        else { this.score[scoring]++; this.lastGoalTeam = scoring; this.phase = 'goal'; this.phaseTimer = 1.6; this.emit('goal', { team: scoring }); }
        this.recordReplayFrame();
        b.owner = null; b.vx = b.vz = b.vy = 0; return;
      }
      if (this.mode === 'training') { this.phase = 'restart'; this.phaseTimer = 0.8; this.restart = { type: 'training' }; return; }
      const defending = this.direction(0) === sign ? 1 : 0;
      const lastTeam = this.players.find(p => p.id === b.lastTouch)?.team ?? (1 - defending);
      if (lastTeam === defending) this.queueRestart('corner', 1 - defending, sign * (halfL - 0.3), Math.sign(crossZ || 1) * (halfW - 0.3));
      else this.queueRestart('goalKick', defending, sign * (halfL - 3), 0);
    } else if (Math.abs(b.z) >= halfW + BALL_RADIUS) {
      if (this.mode === 'training') { this.phase = 'restart'; this.phaseTimer = 0.8; this.restart = { type: 'training' }; return; }
      const lastTeam = this.players.find(p => p.id === b.lastTouch)?.team ?? 1;
      this.queueRestart(Number(this.options.size) === 11 ? 'throwIn' : 'kickIn', 1 - lastTeam, clamp(b.x, -halfL + 0.5, halfL - 0.5), Math.sign(b.z) * (halfW - 0.3));
    }
  }
  contacts(): void {
    const b = this.ball;
    if (b.owner !== null && this.player(b.owner)) return;
    if (b.y > 2.05) return;
    const canKeeperHandle = (p: Player): boolean => p.keeper && this.inOwnPenaltyArea(p);
    const nearby = this.active().filter(p => {
      const canHandle = canKeeperHandle(p);
      return p.touchCooldown <= 0 && (canHandle || b.y <= 1.75) && distance(p, b) < (canHandle ? (p.keeperReaction > 0 ? 0.5 : 1.12) : 0.78);
    })
      .sort((a, c) => distance(a, b) - distance(c, b));
    const p = nearby[0];
    if (!p) return;
    if (this.isOffsideParticipant(p)) { this.callOffside(p); return; }
    const keeperHolding = canKeeperHandle(p);
    if (!keeperHolding && b.y > 0.85) {
      b.vx = b.vx * 0.35 + p.vx * 0.35; b.vz = b.vz * 0.35 + p.vz * 0.35;
      b.vy = -1; b.spin = 0; b.lastTouch = p.id; p.touchCooldown = 0.2; this.pendingPass = null; this.emit('touch', { team: p.team }); return;
    }
    const speed = length(b.vx, b.vz);
    if (keeperHolding && speed > 12 && (this.options.difficulty === 'easy' || b.y > 1.35)) {
      const [dx, dz] = unit(b.x - p.x, b.z - p.z, this.direction(p.team), 0);
      b.vx = dx * speed * 0.55; b.vz = dz * speed * 0.55 + (b.z >= 0 ? 2 : -2);
      b.vy = 1.1; b.spin = 0; b.lastTouch = p.id; p.touchCooldown = 0.35; this.pendingPass = null;
      this.setPose(p, 'save'); this.emit('save', { team: p.team }); return;
    }
    const relativeSpeed = length(b.vx - p.vx, b.vz - p.vz);
    const [toBallX, toBallZ] = unit(b.x - p.x, b.z - p.z, Math.cos(p.angle), Math.sin(p.angle));
    const facing = Math.cos(p.angle) * toBallX + Math.sin(p.angle) * toBallZ;
    if (!keeperHolding && relativeSpeed > 19 + facing * 2) {
      b.vx = b.vx * 0.48 + p.vx * 0.3; b.vz = b.vz * 0.48 + p.vz * 0.3;
      b.spin = 0; b.lastTouch = p.id; p.touchCooldown = 0.24; this.pendingPass = null;
      this.setPose(p, 'receive'); this.emit('touch', { team: p.team }); return;
    }
    if (this.pendingPass) {
      if (this.pendingPass.team === p.team && this.pendingPass.from !== p.id) this.stats[p.team].completed++;
      this.pendingPass = null;
    }
    const previous = b.lastTouch;
    this.heldRestart = null; this.restartSpot = null; this.restartWall.clear();
    this.tackleProtection = 0.22;
    b.owner = p.id; b.lastTouch = p.id; b.y = keeperHolding ? 1.15 : BALL_RADIUS;
    const retention = keeperHolding ? 0 : Math.min(0.16, length(p.vx, p.vz) * 0.025 + 0.035);
    b.vx = p.vx * 0.7 + b.vx * retention; b.vz = p.vz * 0.7 + b.vz * retention; b.vy = 0; b.spin = 0;
    p.touchCooldown = 0.13; p.hold = 0; p.decision = 0.55;
    if (keeperHolding) { this.setPose(p, 'save'); this.emit('save', { team: p.team }); }
    else if (previous !== p.id) { this.setPose(p, 'receive'); this.emit('touch', { team: p.team }); }
    if (p.team === 0 && this.controlled >= 0) this.selectPlayer(p.id, true);
  }
  queueRestart(type: Exclude<RestartType, 'training'>, team: number, x: number, z: number): void {
    this.phase = 'restart'; this.phaseTimer = 1.1;
    this.manualSwitchUntil = -Infinity; this.selectionBallOwner = null;
    this.forwardRuns.clear();
    this.restart = { type, team, x, z }; this.pendingPass = null;
    this.heldRestart = null; this.restartSpot = null; this.restartWall.clear();
    Object.assign(this.ball, { x, z, y: BALL_RADIUS, vx: 0, vz: 0, vy: 0, spin: 0, owner: null });
    this.emit('restart', { restart: type, team });
  }
  private enforceRestartPosition(p: Player): void {
    const taker = this.player(this.ball.owner), spot = this.restartSpot, type = this.heldRestart;
    if (!taker || !spot || !type) return;
    const wall = this.restartWall.get(p.id);
    if (wall) { p.x = wall.x; p.z = wall.z; p.vx = 0; p.vz = 0; return; }
    if (p.id === taker.id) { p.x = clamp(spot.x - this.direction(taker.team) * 0.65, -this.field.length / 2 + 0.2, this.field.length / 2 - 0.2); p.z = clamp(spot.z, -this.field.width / 2 + 0.2, this.field.width / 2 - 0.2); p.vx = 0; p.vz = 0; return; }
    const dir = this.direction(taker.team), halfL = this.field.length / 2, halfW = this.field.width / 2;
    if (type === 'penalty' && p.keeper && p.team !== taker.team) {
      p.x = dir * (halfL - 0.06); p.z = clamp(p.z, -this.field.goalWidth / 2 + 0.1, this.field.goalWidth / 2 - 0.1);
      p.vx = 0; p.vz = 0; return;
    }
    if (p.keeper && p.team !== taker.team && type !== 'penalty') return;
    if (type === 'penalty' && (p.x * dir > spot.x * dir - 0.3 || p.x * dir > halfL - 16.5 && Math.abs(p.z) < 20.16)) {
      p.x = dir * Math.min(spot.x * dir - 0.5, halfL - 16.6);
    }
    const radius = type === 'penalty' ? 9.15 : p.team === taker.team ? 0 : type === 'throwIn' || type === 'kickIn' ? 2 : Number(this.options.size) === 11 ? 9.15 : 3;
    const d = distance(p, spot);
    if (d < radius) {
      const [x, z] = unit(p.x - spot.x, p.z - spot.z, -dir, 0);
      p.x = clamp(spot.x + x * radius, -halfL + 0.2, halfL - 0.2);
      p.z = clamp(spot.z + z * radius, -halfW + 0.2, halfW - 0.2);
      p.vx = 0; p.vz = 0;
    }
  }
  private takeSetPiece(p: Player): void {
    const type = this.heldRestart, dir = this.direction(p.team);
    const goalDist = this.field.length / 2 - p.x * dir;
    if (type === 'penalty' || type === 'freeKick' && goalDist < 27 && Math.abs(p.z) < 19) {
      const keeper = this.active(1 - p.team).find(q => q.keeper);
      const side = keeper && keeper.z > 0 ? -1 : 1;
      const [x, z] = unit(dir * goalDist, side * this.field.goalWidth * 0.32 - p.z);
      this.kickBall(p, x, z, type === 'penalty' ? 21 : 18, type === 'penalty' ? 0.55 : 1.2, 'shoot');
    } else {
      const target = this.bestPass(p, dir, -Math.sign(p.z), true);
      if (target) this.kickPass(p, target, 0.55, false, type === 'corner');
      else this.kickBall(p, dir, -Math.sign(p.z), 8, 1, 'pass');
    }
  }
  takeRestart(): void {
    const r = this.restart;
    if (!r || r.type === 'training') { this.kickoff(0); return; }
    this.applySubstitutions();
    const active = this.active(r.team);
    const candidates = r.type === 'goalKick' ? active.filter(p => p.keeper) : active.filter(p => !p.keeper);
    const closest = (players: Player[]): Player | undefined => players.sort((a, b) => distance(a, r) - distance(b, r))[0];
    const p = closest(candidates) ?? (r.type === 'goalKick' ? closest(active.filter(q => !q.keeper)) : undefined);
    if (!p) return;
    this.phase = 'playing'; this.restart = null;
    p.x = clamp(r.x - this.direction(r.team) * 0.65, -this.field.length / 2 + 0.3, this.field.length / 2 - 0.3);
    p.z = clamp(r.z, -this.field.width / 2 + 0.3, this.field.width / 2 - 0.3);
    p.angle = this.direction(r.team) > 0 ? 0 : Math.PI;
    Object.assign(this.ball, { owner: p.id, lastTouch: p.id, x: r.x, z: r.z, y: BALL_RADIUS, vx: 0, vz: 0, vy: 0, spin: 0 });
    this.heldRestart = r.type; this.restartSpot = { x: r.x, z: r.z };
    this.restartWall.clear();
    if (r.type === 'freeKick') {
      const dir = this.direction(r.team), goalX = dir * this.field.length / 2;
      const goalDistance = length(goalX - r.x, r.z), radius = Number(this.options.size) === 11 ? 9.15 : 3;
      if (goalDistance > radius + 1 && goalDistance < 28) {
        const [dx, dz] = unit(goalX - r.x, -r.z), count = Number(this.options.size) >= 7 ? 3 : 2;
        const anchor = { x: r.x + dx * radius, z: r.z + dz * radius };
        const defenders = this.active(1 - r.team).filter(q => !q.keeper).sort((a, b) => distance(a, anchor) - distance(b, anchor)).slice(0, count);
        defenders.forEach((q, i) => {
          const offset = (i - (defenders.length - 1) / 2) * 0.8;
          const pos = { x: clamp(anchor.x - dz * offset, -this.field.length / 2 + 0.2, this.field.length / 2 - 0.2),
            z: clamp(anchor.z + dx * offset, -this.field.width / 2 + 0.2, this.field.width / 2 - 0.2) };
          this.restartWall.set(q.id, pos);
        });
      }
    }
    for (const q of this.active()) this.enforceRestartPosition(q);
    if (r.team === 0) this.selectPlayer(p.id);
    if (r.type === 'penalty') this.emit('penalty', { team: r.team });
    this.capture();
  }
  requestSubstitution(outId: number, team = 0): boolean {
    const p = this.player(outId);
    if (Number(this.options.size) !== 11 || this.phase === 'finished' || !p || p.team !== team ||
      this.substitutions[team] + this.pendingSubstitutions[team].length >= 3 || this.pendingSubstitutions[team].includes(outId)) return false;
    this.pendingSubstitutions[team].push(outId); return true;
  }
  cancelSubstitution(outId: number, team = 0): void {
    this.pendingSubstitutions[team] = this.pendingSubstitutions[team].filter(id => id !== outId);
  }
  applySubstitutions(): void {
    if (Number(this.options.size) !== 11) return;
    // The away team also makes changes at stoppages, according to match time and fatigue.
    const progress = (this.half - 1 + this.clock / this.field.halfSeconds) / 2;
    const thresholds = [0.5, 0.72, 0.88];
    if (this.substitutions[1] < 3 && progress >= thresholds[this.substitutions[1]] && !this.pendingSubstitutions[1].length) {
      const tired = this.active(1).filter(p => !p.keeper && p.shirtNumber <= 11).sort((a, b) => a.stamina - b.stamina)[0];
      if (tired) this.requestSubstitution(tired.id, 1);
    }
    for (const team of [0, 1]) for (const id of this.pendingSubstitutions[team].splice(0)) this.substitute(id, team);
  }
  substitute(outId: number, team = 0): boolean {
    if (Number(this.options.size) !== 11 || this.phase === 'finished' || this.substitutions[team] >= 3) return false;
    const p = this.player(outId);
    if (!p || p.team !== team) return false;
    const replacement: Player = { ...p, id: Math.max(...this.players.map(q => q.id)) + 1,
      shirtNumber: 12 + this.substitutions[team], vx: 0, vz: 0, stamina: 1, cards: 0, substituted: false,
      touchCooldown: 0.2, tackleCooldown: 0, decision: 0.6, hold: 0, pose: 'idle', poseTime: 0 };
    p.substituted = true; this.players.push(replacement); this.substitutions[team]++;
    if (this.controlled === p.id) this.selectPlayer(replacement.id);
    if (this.ball.owner === p.id) this.ball.owner = replacement.id;
    if (this.pendingPass && (this.pendingPass.from === p.id || this.pendingPass.target === p.id)) this.pendingPass = null;
    this.tacticCache.clear(); this.emit('substitution', { team }); return true;
  }
}
