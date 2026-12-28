import { MAX_BUFF_SKILL_SLOTS } from "../../contracts/skills.ts";
import type { LegendarySpecOf } from "../../data/gear/index.ts";
import type { ActiveSkillDefinition } from "../definitions.ts";
import { resolveSkillParams } from "../loadout.ts";
import {
  activateCast,
  announceCast,
  type CastAnnouncement,
} from "../skills/castAnnouncement.ts";
import { SkillSlot } from "../skillSlot.ts";
import type { SimRuntime } from "../state.ts";
import { announceLegendary } from "./announce.ts";
import { REACTIVE_CAST } from "./casts.ts";

export class EchoCaster {
  private readonly echoes: SkillSlot<ActiveSkillDefinition>[] = [];
  private readonly running = new Uint8Array(MAX_BUFF_SKILL_SLOTS);

  constructor(
    private readonly rt: SimRuntime,
    private readonly params: LegendarySpecOf<"ngocBoiSongNgu">["params"],
  ) {
    this.bind();
  }

  bind(): void {
    const definition = this.rt.skillBar.active[0]?.definition;
    if (definition === undefined) return;
    if (definition === this.echoes[0]?.definition) return;
    for (let index = 0; index < MAX_BUFF_SKILL_SLOTS; index += 1) {
      this.echoes[index] = new SkillSlot(definition);
      this.running[index] = 0;
    }
  }

  start(index: number): void {
    const original = this.rt.skillBar.active[0];
    const echo = this.echoes[index];
    if (original === undefined || echo === undefined) return;
    echo.level = original.level;
    echo.variantId = original.variantId;
    echo.powerScale = original.powerScale;
    resolveSkillParams(echo, this.rt.loadout.tagParams);
    echo.refreshPower();
    echo.damage *= this.params.damagePct;
    echo.castId = REACTIVE_CAST;
    echo.rangeScale = 1 + echo.params.rangePct;
    echo.radiusScale =
      1 +
      this.params.radiusPct +
      this.rt.loadout.radiusPct +
      echo.params.radiusPct;
    echo.phaseSeconds = 0;
    this.aim(echo);
    this.running[index] = 1;
    const announcement = this.announce(echo);
    this.rt.activeCast = REACTIVE_CAST;
    activateCast(this.rt, echo, announcement);
    echo.definition.onActiveTick?.(this.rt, echo);
    this.rt.activeCast = 0;
  }

  advance(): void {
    for (let index = 0; index < MAX_BUFF_SKILL_SLOTS; index += 1) {
      const echo = this.echoes[index];
      if (this.running[index] === 0 || !echo) continue;
      echo.phaseSeconds += this.rt.dt * this.rt.attackSpeed();
      if (echo.phaseSeconds >= echo.definition.phases.active) {
        this.running[index] = 0;
        continue;
      }
      this.rt.activeCast = REACTIVE_CAST;
      echo.definition.onActiveTick?.(this.rt, echo);
      this.rt.activeCast = 0;
    }
  }

  private aim(echo: SkillSlot<ActiveSkillDefinition>): void {
    const { hero } = this.rt.snapshot;
    const range = echo.definition.range * echo.rangeScale;
    const target = this.rt.nearestEnemy(hero.x, hero.z, range);
    const { x, z } = this.rt.enemies.buffer;
    echo.facingRadians =
      target < 0
        ? hero.facingRadians
        : Math.atan2(z[target]! - hero.z, x[target]! - hero.x);
    echo.targetX =
      target < 0
        ? hero.x + Math.cos(echo.facingRadians) * range
        : x[target]!;
    echo.targetZ =
      target < 0
        ? hero.z + Math.sin(echo.facingRadians) * range
        : z[target]!;
  }

  private announce(
    echo: SkillSlot<ActiveSkillDefinition>,
  ): CastAnnouncement {
    const { hero } = this.rt.snapshot;
    announceLegendary(this.rt, "ngocBoiSongNgu", hero.x, hero.z);
    return announceCast(this.rt, echo, "active");
  }
}
