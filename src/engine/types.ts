export const RESOURCES = ['vine', 'flax', 'honey', 'copper', 'crystal'] as const;
export type Res = (typeof RESOURCES)[number];
export type Hand = Record<Res, number>;
export type Kind = Res | 'ruins';

/** Kierunki wiatru zgodnie z ruchem wskazówek zegara: N, NE, SE, S, SW, NW. */
export type Dir = 0 | 1 | 2 | 3 | 4 | 5;

export interface Isle {
  id: number;
  q: number;
  r: number;
  kind: Kind;
  /** Kierunek wiatrowskazu; ruiny go nie mają. */
  vane: Dir | null;
}

export type Upgrade = 'mill' | 'market' | 'lighthouse';
export type BuildingType = 'haven' | Upgrade;
export interface Building {
  owner: number;
  type: BuildingType;
}

export type Card =
  | 'windcaller'
  | 'stormherd'
  | 'balloon'
  | 'wreck'
  | 'fair'
  | 'vanesmith'
  | 'chronicle';

export type GoalId = 'weaver' | 'tastes' | 'sails' | 'crafts' | 'spanner' | 'mapper';
export interface Goal {
  id: GoalId;
  owner: number | null;
}

export type BotLevel = 'easy' | 'normal' | 'hard';

export interface Player {
  id: number;
  name: string;
  color: number;
  bot: BotLevel | null;
  hand: Hand;
  cards: Card[];
  /** Liczba wszystkich zdobytych Odkryć (kupionych i z ruin). */
  found: number;
}

export type Phase =
  | 'setupHaven'
  | 'setupBridge'
  | 'roll'
  | 'chooseWind'
  | 'storm'
  | 'main'
  | 'over';

export interface GameState {
  v: 1;
  rng: number;
  target: number;
  isles: Isle[];
  buildings: Record<number, Building>;
  bridges: Record<string, number>;
  storm: number;
  deck: Card[];
  players: Player[];
  turn: number;
  round: number;
  phase: Phase;
  winds: [Dir, Dir] | null;
  wind: Dir | null;
  cardPlayed: boolean;
  /** Pozostałe wymiany 1:1 z karty Jarmark. */
  fair: number;
  balloon: boolean;
  goals: Goal[];
  setupStep: number;
  setupIsle: number | null;
  winner: number | null;
}

export type Action =
  | { t: 'setupHaven'; isle: number }
  | { t: 'setupBridge'; key: string }
  | { t: 'roll' }
  | { t: 'chooseWind'; dir: Dir }
  | { t: 'moveStorm'; isle: number }
  | { t: 'bridge'; key: string }
  | { t: 'haven'; isle: number }
  | { t: 'upgrade'; isle: number; to: Upgrade }
  | { t: 'discover' }
  | { t: 'bank'; give: Res; get: Res }
  | { t: 'trade'; with: number; give: Hand; get: Hand }
  | { t: 'playWindcaller'; dir: Dir }
  | { t: 'playStormherd'; isle: number }
  | { t: 'playBalloon' }
  | { t: 'playWreck' }
  | { t: 'playFair' }
  | { t: 'playVanesmith'; isle: number; dir: Dir }
  | { t: 'endTurn' };

export interface Gain {
  player: number;
  isle: number;
  res: Res;
  n: number;
}

export type GameEvent =
  | { t: 'haven'; player: number; isle: number }
  | { t: 'bridge'; player: number; key: string }
  | { t: 'upgrade'; player: number; isle: number; to: Upgrade }
  | { t: 'start'; player: number; gains: Gain[]; extra: Res[] }
  | { t: 'rolled'; player: number; winds: [Dir, Dir] }
  | { t: 'wind'; player: number; dir: Dir; gains: Gain[]; card: boolean }
  | { t: 'fished'; player: number; res: Res }
  | { t: 'gale'; player: number; dir: Dir; blown: { player: number; n: number }[]; lit: { player: number; res: Res[] }[] }
  | { t: 'storm'; player: number; from: number; to: number; hits: { player: number; res: Res }[]; stolen: boolean }
  | { t: 'discover'; player: number; card: Card; ruins: boolean }
  | { t: 'bank'; player: number; give: Res; n: number; get: Res }
  | { t: 'trade'; player: number; with: number; give: Hand; get: Hand }
  | { t: 'card'; player: number; card: Card }
  | { t: 'wreck'; player: number; res: Res[] }
  | { t: 'vane'; player: number; isle: number; dir: Dir }
  | { t: 'goal'; player: number; goal: GoalId }
  | { t: 'turn'; player: number; round: number }
  | { t: 'win'; player: number };
