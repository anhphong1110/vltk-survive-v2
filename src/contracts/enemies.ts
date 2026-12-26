import type { ElementId } from "./elements.ts";
import type { BossWave } from "./waves.ts";

export type EnemyId = `enemy:${string}`;

export const ENEMY_ARCHETYPES = [
  "chaser",
  "charger",
  "ranged",
  "caster",
  "bomber",
  "guardian",
] as const;
export type EnemyArchetype = (typeof ENEMY_ARCHETYPES)[number];

export const ELITE_AFFIXES = [
  "tanKhi",
  "hoGiap",
  "tocHanh",
  "phanTach",
  "hoaHoan",
  "hanSuong",
  "lienKet",
  "phanChan",
] as const;
export type AffixId = (typeof ELITE_AFFIXES)[number];

export function affixBit(affix: AffixId): number {
  return 1 << ELITE_AFFIXES.indexOf(affix);
}

export function hasAffix(mask: number, affix: AffixId): boolean {
  return (mask & affixBit(affix)) !== 0;
}

export const BOSSES = [
  "traiChuHacLam",
  "hongDangNuongTu",
  "songDaoHuynhDe",
  "hanBangTruongLao",
  "huyetMaTuongQuan",
  "voDienTongSu",
] as const;
export type BossId = (typeof BOSSES)[number];

export interface BossSpec {
  readonly wave: BossWave;
  readonly element: ElementId | "shifting";
  readonly partnerElement: ElementId | null;
  readonly bodyCount: 1 | 2;
}

export const BOSS_SPECS: Readonly<Record<BossId, BossSpec>> = {
  traiChuHacLam: {
    wave: 5,
    element: "tho",
    partnerElement: null,
    bodyCount: 1,
  },
  hongDangNuongTu: {
    wave: 10,
    element: "hoa",
    partnerElement: null,
    bodyCount: 1,
  },
  songDaoHuynhDe: {
    wave: 15,
    element: "kim",
    partnerElement: "thuy",
    bodyCount: 2,
  },
  hanBangTruongLao: {
    wave: 20,
    element: "thuy",
    partnerElement: null,
    bodyCount: 1,
  },
  huyetMaTuongQuan: {
    wave: 25,
    element: "hoa",
    partnerElement: null,
    bodyCount: 1,
  },
  voDienTongSu: {
    wave: 30,
    element: "shifting",
    partnerElement: null,
    bodyCount: 1,
  },
};

export type HostileKindId = EnemyId | BossId;
