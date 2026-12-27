import type { ElementId } from "./elements.ts";
import type { AffixId, HostileKindId } from "./enemies.ts";
import type {
  HeroBuildState,
  HeroComputedStats,
  HeroState,
} from "./hero.ts";
import type {
  LegendaryEffectId,
  ManualId,
  RelicId,
  RingBonusId,
  SetBonusId,
  TagBonus,
} from "./gear.ts";
import type { RngState } from "./rng.ts";
import type { SimEventQueue } from "./simEvents.ts";
import type { WorldSnapshot } from "./snapshot.ts";
import type { WaveMorphology } from "./waves.ts";

export interface SimInput {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  autoAim: boolean;
  aimAssist: boolean;
  dash: boolean;
  buffSlot0: boolean;
  buffSlot1: boolean;
}

export interface WaveSpec {
  readonly wave: number;
  readonly morphology: WaveMorphology;
  readonly totalHp: number;
  readonly enemyCount: number;
  readonly targetAlive: number;
  readonly goldBudget: number;
  readonly roster?: readonly HostileKindId[];
  readonly damageScale?: number;
  readonly affixPool?: readonly AffixId[];
}

export interface SimCombatModifiers {
  readonly ringBonus: RingBonusId | null;
  readonly tagBonuses: readonly TagBonus[];
  readonly weaponElement: ElementId | null;
}

export interface SimRunModifiers {
  readonly dashCooldownPct: number;
  readonly buffCooldownPct: number;
  readonly damageTakenPct: number;
}

export interface SimSetup extends SimCombatModifiers {
  readonly wave: WaveSpec;
  readonly hero: HeroState;
  readonly stats: HeroComputedStats;
  readonly legendaryEffectIds: readonly LegendaryEffectId[];
  readonly setBonusIds: readonly SetBonusId[];
  readonly manualIds: readonly ManualId[];
  readonly relicId: RelicId | null;
  readonly combatRng: RngState;
  readonly runModifiers?: SimRunModifiers;
  readonly shieldPct?: number;
  readonly radiusPct?: number;
}

export interface Sim {
  readonly snapshot: Readonly<WorldSnapshot>;
  readonly events: SimEventQueue;
  step(input: Readonly<SimInput>): void;
  updateHero(
    hero: HeroBuildState,
    stats: HeroComputedStats,
    modifiers?: SimCombatModifiers,
  ): void;
  combatRng(): RngState;
}

export type CreateSim = (setup: SimSetup) => Sim;
