import type { RelicSpec } from "../schema.ts";
import { runEffect } from "./manuals.ts";
import { triggered } from "./sets.ts";

export const RELIC_SPECS: readonly RelicSpec[] = [
  {
    id: "relic:laBanLech",
    name: "La Bàn Lệch",
    unlock: { kind: "default" },
    benefits: [runEffect("rerollCostPct", -0.5)],
    drawbacks: [runEffect("goldIncomePct", -0.04)],
  },
  {
    id: "relic:hoLoGom",
    name: "Hồ Lô Gốm",
    unlock: { kind: "bossDefeated", wave: 5 },
    benefits: [runEffect("waveHealPct", 0.2)],
    drawbacks: [runEffect("shopPricePct", 0.06)],
  },
  {
    id: "relic:chuongNgocNut",
    name: "Chuông Ngọc Nứt",
    unlock: { kind: "bossDefeated", wave: 10 },
    benefits: [
      triggered("waveStart", 0, { kind: "shield", maxHpPct: 0.35 }),
      triggered("shieldBreak", 6, {
        kind: "stun",
        radius: 110,
        seconds: 0.8,
      }),
    ],
    drawbacks: [runEffect("damageTakenPct", 0.06)],
  },
  {
    id: "relic:tuiGioRach",
    name: "Túi Gió Rách",
    unlock: { kind: "bossDefeated", wave: 15 },
    benefits: [
      triggered("dash", 0, {
        kind: "empower",
        bonus: { stat: "damagePct", value: 0.2 },
        seconds: 2,
      }),
    ],
    drawbacks: [runEffect("dashCooldownPct", 0.2)],
  },
  {
    id: "relic:denDauCan",
    name: "Đèn Dầu Cạn",
    unlock: { kind: "bossDefeated", wave: 20 },
    benefits: [runEffect("xpPct", 0.12)],
    drawbacks: [runEffect("waveHealPct", -0.12)],
  },
];
