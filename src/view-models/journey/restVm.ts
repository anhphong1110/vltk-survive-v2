import { HEAL_AT_REST } from "../../contracts/hero.ts";
import {
  MEDITATE_MAX_HP_PCT,
  REST_CHOICES,
  type RestChoice,
} from "../../contracts/routes.ts";
import { canRest, meditatedBoons } from "../../rules/rest.ts";
import { restHeal } from "../../rules/rewards.ts";
import type { Run } from "../../sim/run.ts";
import { percentText } from "../shared/gearLabels.ts";
import { vitalsVm, type VitalsVm } from "./vitalsVm.ts";

export interface RestOptionVm {
  readonly choice: RestChoice;
  readonly label: string;
  readonly gain: string;
  readonly preview: string;
  readonly blocked: string | null;
}

export interface RestVm extends VitalsVm {
  readonly options: readonly RestOptionVm[];
}

function hpChange(
  hp: number,
  maxHp: number,
  nextHp: number,
  nextMax: number,
): string {
  const before = `${Math.ceil(hp)}/${Math.round(maxHp)}`;
  return `HP ${before} → ${Math.ceil(nextHp)}/${Math.round(nextMax)}`;
}

function recoverOption(run: Run): Omit<RestOptionVm, "choice" | "blocked"> {
  const { hp } = run.hero;
  const healed = hp + restHeal(hp, run.maxHp);
  return {
    label: "Hồi phục",
    gain: `Hồi +${percentText(HEAL_AT_REST)} Max HP`,
    preview: hpChange(hp, run.maxHp, healed, run.maxHp),
  };
}

function meditateOption(run: Run): Omit<RestOptionVm, "choice" | "blocked"> {
  const { hp } = run.hero;
  const nextMax = run.maxHpWith(meditatedBoons(run.journey.boons));
  const gained = Math.round(nextMax - run.maxHp);
  return {
    label: "Tĩnh tọa",
    gain: `+${percentText(MEDITATE_MAX_HP_PCT)} Max HP vĩnh viễn (+${gained} Max HP)`,
    preview: hpChange(hp, run.maxHp, hp + gained, nextMax),
  };
}

const PREVIEWS = { recover: recoverOption, meditate: meditateOption };

export function restVm(run: Run): RestVm {
  const state = run.state();
  return {
    ...vitalsVm(run),
    options: REST_CHOICES.map((choice) => {
      const check = canRest(state, choice, run.journeyContext());
      return {
        choice,
        ...PREVIEWS[choice](run),
        blocked: check.ok ? null : "Đã đầy máu",
      };
    }),
  };
}
