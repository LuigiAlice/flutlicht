export type GameMode = 'training' | 'match';
export type SetupMode = GameMode | 'cup' | 'league';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type Quality = 'high' | 'medium' | 'low';
export type TouchMode = 'auto' | 'on' | 'off';
export type CameraView = 'near' | 'standard' | 'wide';
export type TouchButtonSize = 'standard' | 'large';
export type TouchHand = 'right' | 'left';
export type Formation = '442' | '433';
export type TacticStyle = 'defensive' | 'balanced' | 'attacking';
export type OpponentProfile = 'pressing' | 'counter' | 'possession';
export type ActionName = 'up' | 'down' | 'left' | 'right' | 'sprint' | 'pass' | 'shoot' | 'through' | 'lob' | 'switch' | 'pause';
export type GameAction = 'pass' | 'shoot' | 'through' | 'lob' | 'switch' | 'reset';
export type Phase = 'playing' | 'goal' | 'restart' | 'halftime' | 'finished';
export type Pose = 'idle' | 'pass' | 'shoot' | 'tackle' | 'slide' | 'save' | 'receive';
export type RestartType = 'training' | 'kickIn' | 'throwIn' | 'corner' | 'goalKick' | 'freeKick' | 'penalty';

export interface Club { id: string; name: string; short: string; color: string; trim: string; dark: string; city: string; stadium: string; squad: string[] }
export interface Field { count: number; length: number; width: number; goalWidth: number; goalHeight: number; halfSeconds: number; lines: number[] }
export interface Settings {
  keys: Record<ActionName, string>; sprintToggle: boolean; sound: boolean; effectsVolume: number;
  crowdVolume: number; quality: Quality; cameraShake: boolean; passAssist: boolean;
  touchMode: TouchMode; cameraView: CameraView; touchButtonSize: TouchButtonSize; touchHand: TouchHand; replayEnabled: boolean;
}
export interface Setup { mode: SetupMode; size: number; home: number; away: number; difficulty: Difficulty; formation: Formation; tactics: TacticStyle; opponentProfile: OpponentProfile; awayKit: boolean }
export interface MatchOptions {
  mode: GameMode; size: number; home: number; away: number; difficulty: Difficulty; passAssist: boolean; formation: Formation; tactics: TacticStyle; opponentProfile: OpponentProfile; replayEnabled: boolean; awayKit: boolean;
}
export interface Position { x: number; z: number }
export interface FormationPosition extends Position { keeper: boolean }
export interface Player extends FormationPosition {
  id: number; team: number; index: number; shirtNumber: number; vx: number; vz: number; angle: number;
  baseX: number; baseZ: number; touchCooldown: number; tackleCooldown: number; decision: number;
  hold: number; cards: number; sentOff: boolean; substituted: boolean; stamina: number; keeperReaction: number;
  pose: Pose; poseTime: number;
}
export interface Ball extends Position {
  y: number; vx: number; vz: number; vy: number; spin: number; owner: number | null; lastTouch: number | null;
}
export interface Stats { shots: number; passes: number; completed: number; possession: number; fouls: number; yellow: number; red: number }
export interface Action { type: GameAction; charge?: number; oneTwo?: boolean }
export interface Input { moveX?: number; moveZ?: number; sprint?: boolean; contain?: boolean; actions?: Action[] }
export interface Intent { x: number; z: number; sprint: boolean }
export interface GameEvent { type: string; time: number; team?: number; strength?: number; restart?: RestartType }
export type Restart = { type: 'training' } | (Position & { type: Exclude<RestartType, 'training'>; team: number });
export interface PendingPass { from: number; team: number; target: number; offside: boolean; offsidePlayers?: number[] }
export interface CupFixture { teams: [number, number]; score: [number, number] | null; winner: number | null }
export interface Cup { home: number; size: number; round: number; rounds: CupFixture[][]; finished: boolean; champion: number | null }
export interface LeagueFixture { teams: [string, string]; score: [number, number] | null }
export interface League { version: 1; season: string; teamIds: string[]; userTeam: string; size: number; round: number; rounds: LeagueFixture[][]; finished: boolean }
export interface ReplayPlayer { id: number; x: number; z: number; angle: number; pose: Pose; poseTime: number }
export interface ReplayFrame { elapsed: number; ball: Ball; players: ReplayPlayer[] }
export interface GoalReplay { scorer: string; minute: number; frames: ReplayFrame[] }
export interface PlayerAnimation {
  legs: { leg: import('../vendor/three.module.min.js').Group; knee: import('../vendor/three.module.min.js').Group }[];
  arms: import('../vendor/three.module.min.js').Group[];
  marker: import('../vendor/three.module.min.js').Group; upper: import('../vendor/three.module.min.js').Group;
  walk: number; shirtNumber: number;
}
