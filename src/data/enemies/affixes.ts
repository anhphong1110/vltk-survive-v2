import {
  AOE_WIDE_RADIUS,
  AOE_WIDE_TAN_KHI_MULTIPLIER,
  ELITE_AFFIXES,
  type AffixId,
} from "../../contracts/index.ts";
import type { EliteAffixSpec } from "../schema/affixes.ts";

export type EliteAffixOf<K extends AffixId> = Extract<
  EliteAffixSpec,
  { readonly id: K }
>;

export const ELITE_AFFIX_CATALOG: {
  readonly [K in AffixId]: EliteAffixOf<K>;
} = {
  tanKhi: {
    id: "tanKhi",
    name: "Tản Khí",
    firstWave: 3,
    spawnWeight: 1,
    behavior:
      "Đòn có aoeRadius > 90 su chỉ gây 78% sát thương lên con này.",
    params: {
      minAoeRadius: AOE_WIDE_RADIUS,
      damageTakenMultiplier: AOE_WIDE_TAN_KHI_MULTIPLIER,
    },
  },
  hoGiap: {
    id: "hoGiap",
    name: "Hộ Giáp",
    firstWave: 3,
    spawnWeight: 1,
    behavior:
      "Cộng thẳng giáp lúc sinh; đòn hẹp < 60 su vẫn hưởng +20% phá giáp.",
    params: { armorBonus: 30 },
  },
  tocHanh: {
    id: "tocHanh",
    name: "Tốc Hành",
    firstWave: 3,
    spawnWeight: 1,
    behavior:
      "Chạy nhanh hơn và rút ngắn hồi đòn; không rút ngắn thời gian báo đòn.",
    params: { moveSpeedMultiplier: 1.35, attackCooldownMultiplier: 0.8 },
  },
  phanTach: {
    id: "phanTach",
    name: "Phân Tách",
    firstWave: 8,
    spawnWeight: 0.8,
    behavior:
      "Chết thì sinh 2 quái con cùng chủng, không affix, không XP/vàng, không tính tiến độ màn.",
    params: {
      childCount: 2,
      childHpRatio: 0.2,
      childRadiusMultiplier: 0.75,
      childDamageMultiplier: 0.6,
    },
  },
  hoaHoan: {
    id: "hoaHoan",
    name: "Hỏa Hoạn",
    firstWave: 8,
    spawnWeight: 1,
    behavior:
      "Theo chu kỳ, bùng vòng lửa quanh thân; đứng sát trong lõi hoặc ngoài vòng đều an toàn.",
    params: {
      telegraph: {
        shape: { kind: "ring", innerRadius: 50, outerRadius: 130 },
        durationSeconds: 0.9,
        anchor: "self",
        count: 1,
        staggerSeconds: 0,
      },
      cooldownSeconds: 6,
      damageMultiplier: 0.8,
    },
  },
  hanSuong: {
    id: "hanSuong",
    name: "Hàn Sương",
    firstWave: 16,
    spawnWeight: 1,
    behavior:
      "Đánh dấu chỗ hero rồi để lại vùng sương gây sát thương theo tick.",
    params: {
      telegraph: {
        shape: { kind: "circle", radius: 75 },
        durationSeconds: 0.9,
        anchor: "target",
        count: 1,
        staggerSeconds: 0,
      },
      cooldownSeconds: 7,
      fieldSeconds: 3,
      tickSeconds: 0.5,
      tickDamageMultiplier: 0.25,
    },
  },
  lienKet: {
    id: "lienKet",
    name: "Liên Kết",
    firstWave: 11,
    spawnWeight: 0.8,
    behavior:
      "Nối với tinh anh gần nhất trong tầm và chuyển một phần sát thương nhận sang bạn nối.",
    params: { linkRange: 260, sharedDamagePct: 0.3 },
  },
  phanChan: {
    id: "phanChan",
    name: "Phản Chấn",
    firstWave: 16,
    spawnWeight: 0.8,
    behavior:
      "Mất từ 15% Max HP trong 1s thì tích chấn, báo rồi dội vòng quanh thân.",
    params: {
      telegraph: {
        shape: { kind: "circle", radius: 110 },
        durationSeconds: 0.8,
        anchor: "self",
        count: 1,
        staggerSeconds: 0,
      },
      cooldownSeconds: 5,
      triggerHpPct: 0.15,
      windowSeconds: 1,
      damageMultiplier: 0.9,
    },
  },
};

export const ELITE_AFFIX_SPECS: readonly EliteAffixSpec[] = ELITE_AFFIXES.map(
  (id) => ELITE_AFFIX_CATALOG[id],
);
