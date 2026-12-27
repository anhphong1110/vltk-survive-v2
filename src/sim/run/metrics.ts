import type { HostileKindId } from "../../contracts/enemies.ts";
import type {
  DamageSource,
  DamageTakenBySource,
  StageElapsed,
  WaveResult,
} from "../../contracts/run.ts";
import type { SimEvent } from "../../contracts/simEvents.ts";
import type { SkillId } from "../../contracts/skills.ts";

export type WaveDamage = Required<
  Pick<WaveResult, "damageTaken" | "damageBySkill" | "damageTakenBySource">
>;

export type FatalWave = WaveDamage &
  StageElapsed & {
    readonly goldEarned: number;
  };

export class RunMetrics {
  private damageTaken = 0;
  private damageBySkill: Partial<Record<SkillId, number>> = {};
  private normal = 0;
  private elite = 0;
  private affix = 0;
  private boss = 0;
  private readonly hostiles = new Set<HostileKindId>();

  observe(event: SimEvent): void {
    if (event.type === "enemyDamaged" && event.skillId !== null) {
      this.damageBySkill[event.skillId] =
        (this.damageBySkill[event.skillId] ?? 0) + event.amount;
    } else if (event.type === "heroDamaged") {
      this.addDamageTaken(event.source, event.amount);
    } else if (event.type === "enemySpawned") {
      this.hostiles.add(event.kindId);
    } else if (event.type === "heroDied" && event.killedBy !== null) {
      this.hostiles.add(event.killedBy);
    }
  }

  resetWave(): void {
    this.damageTaken = 0;
    this.damageBySkill = {};
    this.normal = 0;
    this.elite = 0;
    this.affix = 0;
    this.boss = 0;
  }

  waveDamage(): WaveDamage {
    const { normal, elite, affix, boss } = this;
    const damageTakenBySource: DamageTakenBySource = {
      normal,
      elite,
      affix,
      boss,
    };
    return {
      damageTaken: this.damageTaken,
      damageBySkill: this.damageBySkill,
      damageTakenBySource,
    };
  }

  encounteredHostiles(): readonly HostileKindId[] {
    return [...this.hostiles];
  }

  restoreHostiles(kindIds: readonly HostileKindId[]): void {
    for (const kindId of kindIds) this.hostiles.add(kindId);
  }

  private addDamageTaken(source: DamageSource, amount: number): void {
    this.damageTaken += amount;
    this[source] += amount;
  }
}
