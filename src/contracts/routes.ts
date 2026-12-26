import type { DensityMorphology } from "./waves.ts";

export const ROUTE_NODE_TYPES = [
  "gold",
  "forge",
  "gem",
  "event",
  "rest",
] as const;
export type RouteNodeType = (typeof ROUTE_NODE_TYPES)[number];

export interface RouteForkSpec {
  readonly afterWave: number;
  readonly firstWave: number;
  readonly lastWave: number;
  readonly bossWave: number;
}

export const ROUTE_FORKS: readonly RouteForkSpec[] = [
  { afterWave: 2, firstWave: 3, lastWave: 4, bossWave: 5 },
  { afterWave: 5, firstWave: 6, lastWave: 9, bossWave: 10 },
  { afterWave: 10, firstWave: 11, lastWave: 14, bossWave: 15 },
  { afterWave: 15, firstWave: 16, lastWave: 19, bossWave: 20 },
  { afterWave: 20, firstWave: 21, lastWave: 24, bossWave: 25 },
  { afterWave: 25, firstWave: 26, lastWave: 29, bossWave: 30 },
];

export type RouteBranchIndex = 0 | 1;

export const REST_CHOICES = ["recover", "meditate"] as const;
export type RestChoice = (typeof REST_CHOICES)[number];

export const MEDITATE_MAX_HP_PCT = 0.05;

export interface RouteBranch {
  readonly morphology: DensityMorphology;
  readonly nodeTypes: readonly RouteNodeType[];
}

export interface RouteOffer {
  readonly afterWave: number;
  readonly branches: readonly [RouteBranch, RouteBranch];
}

export interface RouteChoice {
  readonly afterWave: number;
  readonly branch: RouteBranch;
}

export const EVENTS = [
  "thuongNhanHacThi",
  "tanQuyenCamThuat",
  "hoTongTieuCuc",
  "tyThiCaoNhan",
  "batQuaiTran",
  "suoiLinhDuoc",
  "homDoBiNguyen",
  "anSiTruyenCong",
  "khoBauHoangPhe",
] as const;
export type EventId = (typeof EVENTS)[number];

export interface EventOffer {
  readonly eventId: EventId;
  readonly optionCount: number;
}
