import type { Ball, Field, OpponentProfile, Player, Position, TacticStyle } from './contracts.js';

export interface TacticalTarget extends Position { sprint: boolean; pressing: boolean }
interface TacticalContext {
  field: Field; team: number; direction: number; style: TacticStyle; opponentProfile?: OpponentProfile;
  players: Player[]; ball: Ball; owner: Player | undefined;
}
const clamp = (n: number, min: number, max: number): number => Math.max(min, Math.min(max, n));
const distance = (a: Position, b: Position): number => Math.hypot(a.x - b.x, a.z - b.z);

// Compute the whole team's positions together so pressing and covering roles stay distinct.
export function tacticalTargets(context: TacticalContext): Map<number, TacticalTarget> {
  const { field, team, direction: dir, style, players, ball, owner, opponentProfile } = context;
  const halfL = field.length / 2, halfW = field.width / 2;
  const teammates = players.filter(p => p.team === team && !p.keeper && !p.sentOff && !p.substituted);
  const attacking = owner?.team === team;
  const loose = !owner;
  const ballTarget = { x: clamp(ball.x + ball.vx * 0.18, -halfL + 0.5, halfL - 0.5), z: clamp(ball.z + ball.vz * 0.18, -halfW + 0.5, halfW - 0.5) };
  const pressOrder = [...teammates].sort((a, b) => distance(a, ballTarget) - distance(b, ballTarget) || a.id - b.id);
  const width = style === 'attacking' ? 1.15 : style === 'defensive' ? 0.77 : 0.96;
  const depth = style === 'attacking' ? 0.11 : style === 'defensive' ? -0.07 : 0.025;
  const opposingLine = players.filter(p => p.team !== team && !p.sentOff && !p.substituted)
    .map(p => p.x * dir).sort((a, b) => b - a)[1] ?? halfL;
  const targets = new Map<number, TacticalTarget>();
  for (const p of teammates) {
    if (p.id === owner?.id) continue;
    let x = p.baseX + clamp((ball.x - p.baseX) * 0.22, -field.length * 0.16, field.length * 0.16);
    let z = p.baseZ * width + clamp((ball.z - p.baseZ) * 0.13, -halfW * 0.16, halfW * 0.16);
    x += dir * field.length * (attacking ? depth : Math.min(0, depth) - 0.035);
    let sprint = false;
    if (!attacking && !owner?.keeper && p.id === pressOrder[0]?.id) {
      x = ballTarget.x - dir * (loose ? 0 : 0.45); z = ballTarget.z;
      sprint = distance(p, ballTarget) > 3;
    } else if (!attacking && !loose && !owner?.keeper && p.id === pressOrder[1]?.id) {
      x = ballTarget.x - dir * (opponentProfile === 'pressing' ? 1.8 : Math.min(4, field.length * 0.08));
      z = ballTarget.z * (opponentProfile === 'pressing' ? 0.96 : 0.78);
      sprint = opponentProfile === 'pressing' && distance(p, ballTarget) > 4;
    } else if (attacking && owner) {
      // Separate nearby support runs into different lanes.
      const lane = p.baseZ === 0 ? (p.index % 2 ? -1 : 1) : Math.sign(p.baseZ);
      if (Math.abs(z - owner.z) < Math.min(3, halfW * 0.3)) z += lane * Math.min(3.2, halfW * 0.3);
      if (p.baseX * dir >= owner.x * dir - field.length * 0.18) {
        x += dir * field.length * (opponentProfile === 'counter' ? 0.11 : style === 'attacking' ? 0.08 : 0.035);
        sprint = (style === 'attacking' || opponentProfile === 'counter') && distance(p, { x, z }) > 4;
      }
      // Keep support onside until the pass is played.
      const limit = Math.max(0, owner.x * dir, opposingLine) - 0.35;
      x = Math.min(x * dir, limit) * dir;
    }
    targets.set(p.id, { x: clamp(x, -halfL + 0.7, halfL - 0.7), z: clamp(z, -halfW + 0.7, halfW - 0.7), sprint,
      pressing: !attacking && !owner?.keeper && (p.id === pressOrder[0]?.id || opponentProfile === 'pressing' && p.id === pressOrder[1]?.id) });
  }
  return targets;
}
