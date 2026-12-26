import type { GearSetId, SkillTag } from "../../contracts/index.ts";
import type {
  ContentEffect,
  EffectTrigger,
  GearSetSpec,
  TriggeredAction,
} from "../schema.ts";
import { SET_TEMPLATE_SPECS } from "./templates.ts";

export function triggered(
  trigger: EffectTrigger,
  cooldownSeconds: number,
  action: TriggeredAction,
  tags: readonly SkillTag[] = [],
): ContentEffect {
  return {
    kind: "triggered",
    trigger,
    tags,
    chance: 1,
    cooldownSeconds,
    action,
  };
}

function piecesOf(setId: GearSetId) {
  return SET_TEMPLATE_SPECS.filter((gear) => gear.setId === setId).map(
    (gear) => gear.defId,
  );
}

export const GEAR_SET_SPECS: readonly GearSetSpec[] = [
  {
    id: "thienLoi",
    name: "Thiên Lôi",
    pieces: piecesOf("thienLoi"),
    bonuses: {
      2: [
        { kind: "tagDamage", tag: "chain", damagePct: 0.12 },
        { kind: "tagDamage", tag: "zone", damagePct: 0.12 },
      ],
      4: [
        triggered(
          "hit",
          1.5,
          { kind: "strike", radius: 58, damagePct: 0.8, tags: ["strike"] },
          ["chain", "zone"],
        ),
      ],
    },
  },
  {
    id: "huyenVu",
    name: "Huyền Vũ",
    pieces: piecesOf("huyenVu"),
    bonuses: {
      2: [
        { kind: "stat", stat: "maxHp", value: 40 },
        { kind: "stat", stat: "armor", value: 6 },
      ],
      4: [
        triggered("buffCast", 6, { kind: "shield", maxHpPct: 0.2 }),
        triggered("shieldBreak", 6, {
          kind: "stun",
          radius: 110,
          seconds: 0.6,
        }),
      ],
    },
  },
];
