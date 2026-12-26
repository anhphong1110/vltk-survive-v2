import type { HeroState } from "../contracts/hero.ts";
import { createRng, seedRngState, type RngState } from "../contracts/rng.ts";
import type { GearInstanceId, GearSlot } from "../contracts/gear.ts";
import type {
  LevelUpOffer,
  RunInventory,
  RunPhase,
  RunState,
  WaveResult,
} from "../contracts/run.ts";
import type { SimInput, WaveSpec } from "../contracts/sim.ts";
import type { SimEvent } from "../contracts/simEvents.ts";
import type { SectId, SkillId } from "../contracts/skills.ts";
import type { HostileKindId } from "../contracts/enemies.ts";
import type { WaveMorphology } from "../contracts/waves.ts";
import type { WaveTableSpec } from "../data/schema/waves.ts";
import { WAVE_TABLES_01_30 } from "../data/waves/w11_30.ts";
import type { ActionResult } from "../rules/actions.ts";
import { equipGear, unequipGear } from "../rules/equip.ts";
import type { Loadout } from "../rules/simulatedGear.ts";
import type { SimContent } from "./registries.ts";
import {
  assertResumable,
  toRunState,
  type RunProgress,
} from "./run/checkpoint.ts";
import { grantProgressionFloor, intermissionHp } from "./run/intermission.ts";
import { emptyInventory, inventoryOf } from "./run/inventory.ts";
import {
  applyLevelUp,
  preferredLevelUp,
  rollLevelUpOptions,
  variantChoicesFor,
} from "./run/levelUp.ts";
import { startingHero } from "./run/heroStart.ts";
import type { LoadoutProvider } from "./run/simulatedGear.ts";
import { defaultMorphology, runWaveSpec } from "./run/waveSetup.ts";
import { createSim, type WorldSim } from "./world.ts";

export interface RunOptions {
  readonly seed: number;
  readonly content: SimContent;
  readonly loadout: LoadoutProvider;
  readonly sectId?: SectId;
  readonly hero?: HeroState;
  readonly waveTables?: readonly WaveTableSpec[];
  readonly restore?: RunState;
  readonly firstWave?: number;
  morphologyFor?(wave: number): WaveMorphology;
}

type ResumePhase = LevelUpOffer["resumePhase"];

export class Run {
  phase: RunPhase = "combat";
  wave = 0;
  hero: HeroState;
  sim!: WorldSim;
  waveSpec!: WaveSpec;
  gold = 0;
  goldEarned = 0;
  pendingLevelUps = 0;
  levelUpOffer: LevelUpOffer | null = null;
  defeatedBy: HostileKindId | null = null;
  inventory: RunInventory = emptyInventory();
  readonly waveResults: WaveResult[] = [];
  private loadout!: Loadout;
  private combatRng: RngState;
  private readonly levelRng;
  private readonly tables: readonly WaveTableSpec[];
  private waveGold = 0;
  private damageTaken = 0;
  private damageBySkill: Partial<Record<SkillId, number>> = {};
  private visitor: ((event: SimEvent) => void) | null = null;
  private waveStart!: RunProgress;

  constructor(private readonly options: RunOptions) {
    this.tables = options.waveTables ?? WAVE_TABLES_01_30;
    this.hero = options.hero ?? startingHero(options.sectId ?? "huyenLoi");
    this.combatRng = seedRngState(options.seed, "combat");
    this.levelRng = createRng(seedRngState(options.seed, "loot"));
    if (options.restore === undefined) {
      this.startWave(options.firstWave ?? 1);
    } else this.restore(options.restore);
  }

  get waveCount(): number {
    return this.tables.length;
  }

  get goldHeld(): number {
    const unbanked = this.midWave || this.phase === "gameOver";
    return unbanked ? this.gold + this.waveGold : this.gold;
  }

  checkpoint(): RunState {
    return toRunState(
      this.options.seed,
      this.waveSpec.morphology,
      this.combatRng,
      this.midWave ? this.waveStart : this.progress(),
    );
  }

  private get midWave(): boolean {
    return (
      this.phase === "combat" || this.levelUpOffer?.resumePhase === "combat"
    );
  }

  equipGear(instanceId: GearInstanceId): ActionResult {
    return this.commit(equipGear(this.liveState(), instanceId));
  }

  unequipGear(slot: GearSlot): ActionResult {
    return this.commit(unequipGear(this.liveState(), slot));
  }

  private liveState(): RunState {
    return toRunState(
      this.options.seed,
      this.waveSpec.morphology,
      this.combatRng,
      this.progress(),
    );
  }

  private commit(result: ActionResult): ActionResult {
    if (result.ok) this.inventory = inventoryOf(result.state);
    return result;
  }

  step(input: Readonly<SimInput>, visit?: (event: SimEvent) => void): void {
    if (this.phase !== "combat") return;
    this.visitor = visit ?? null;
    this.sim.step(input);
    this.sim.drainEvents(this.observe);
    this.collectLevels();
    if (this.sim.status === "defeated") this.phase = "gameOver";
    else if (this.sim.status === "cleared") this.concludeWave();
    else this.offerLevelUp("combat");
  }

  chooseLevelUp(index: number): void {
    const offer = this.levelUpOffer;
    const option = offer?.options[index];
    if (offer === null || option === undefined) {
      throw new RangeError(`No level-up option at index ${index}`);
    }
    const variants = variantChoicesFor(this.hero, option);
    if (variants !== null) {
      this.levelUpOffer = { ...offer, options: variants };
      return;
    }
    this.hero = applyLevelUp(this.hero, option);
    this.pendingLevelUps -= 1;
    this.sim.updateHero(
      this.hero,
      this.loadout.stats,
      this.loadout.modifiers,
    );
    this.levelUpOffer = null;
    this.phase = offer.resumePhase;
    this.offerLevelUp(offer.resumePhase);
  }

  autoResolveLevelUps(): void {
    while (this.levelUpOffer !== null) {
      this.chooseLevelUp(
        preferredLevelUp(this.hero, this.levelUpOffer.options),
      );
    }
  }

  startNextWave(): void {
    if (this.phase !== "shop") {
      throw new Error(`Cannot start a wave during ${this.phase}`);
    }
    this.startWave(this.wave + 1);
  }

  private startWave(wave: number): void {
    const table = this.tables[wave - 1]!;
    const morphology =
      this.options.morphologyFor?.(wave) ?? defaultMorphology(table);
    const previousMaxHp = this.loadout?.stats.maxHp;
    this.loadout = this.options.loadout(wave);
    const { maxHp } = this.loadout.stats;
    const gainedMaxHp = Math.max(0, maxHp - (previousMaxHp ?? maxHp));
    this.hero = {
      ...this.hero,
      hp:
        previousMaxHp === undefined
          ? maxHp
          : Math.min(maxHp, this.hero.hp + gainedMaxHp),
    };
    this.waveSpec = runWaveSpec(table, morphology);
    this.sim = createSim(
      {
        wave: this.waveSpec,
        hero: this.hero,
        stats: this.loadout.stats,
        ...this.loadout.modifiers,
        legendaryEffectIds: [],
        setBonusIds: [],
        manualIds: [],
        relicId: null,
        combatRng: this.combatRng,
      },
      this.options.content,
    );
    this.wave = wave;
    this.phase = "combat";
    this.waveGold = 0;
    this.damageTaken = 0;
    this.damageBySkill = {};
    this.waveStart = this.progress();
  }

  private progress(): RunProgress {
    return {
      phase: this.phase,
      wave: this.wave,
      hero: this.hero,
      gold: this.gold,
      goldEarned: this.goldEarned,
      pendingLevelUps: this.pendingLevelUps,
      levelUpOffer: this.levelUpOffer,
      waveResults: [...this.waveResults],
      lootRng: this.levelRng.snapshot(),
      inventory: this.inventory,
    };
  }

  private restore(state: RunState): void {
    assertResumable(state, this.waveCount);
    this.hero = state.hero;
    this.gold = state.gold;
    this.goldEarned = state.goldEarned;
    this.pendingLevelUps = state.pendingLevelUps;
    this.waveResults.push(...state.waveResults);
    this.combatRng = state.rng.combat;
    this.levelRng.restore(state.rng.loot);
    this.inventory = inventoryOf(state);
    this.loadout = this.options.loadout(state.wave);
    this.startWave(state.wave);
    this.levelUpOffer = state.levelUpOffer;
    this.phase = state.phase;
  }

  private readonly observe = (event: SimEvent): void => {
    if (event.type === "enemyDamaged" && event.skillId !== null) {
      this.damageBySkill[event.skillId] =
        (this.damageBySkill[event.skillId] ?? 0) + event.amount;
    } else if (event.type === "heroDamaged") {
      this.damageTaken += event.amount;
    } else if (event.type === "heroDied") {
      this.defeatedBy = event.killedBy;
    } else if (event.type === "pickupCollected" && event.kind === "gold") {
      this.waveGold += event.amount;
    }
    this.visitor?.(event);
  };

  private collectLevels(): void {
    const { level, xp } = this.sim.snapshot.hero;
    if (level === this.hero.level) return;
    this.pendingLevelUps += level - this.hero.level;
    this.hero = { ...this.hero, level, xp };
  }

  private offerLevelUp(resumePhase: ResumePhase): void {
    if (this.pendingLevelUps <= 0) return;
    const options = rollLevelUpOptions(
      this.hero,
      (skillId) => this.options.content.skills.has(skillId),
      this.levelRng,
    );
    if (options.length === 0) {
      this.pendingLevelUps = 0;
      return;
    }
    this.levelUpOffer = { options, resumePhase };
    this.phase = "levelUp";
  }

  private concludeWave(): void {
    const { hp, maxHp, level, xp } = this.sim.snapshot.hero;
    this.waveResults.push({
      wave: this.wave,
      morphology: this.waveSpec.morphology,
      clearSeconds: this.sim.snapshot.elapsedSeconds,
      goldEarned: this.waveGold,
      damageTaken: this.damageTaken,
      damageBySkill: this.damageBySkill,
    });
    this.goldEarned += this.waveGold;
    this.gold += this.waveGold;
    const floor = grantProgressionFloor(
      this.wave,
      { level, xp },
      this.goldEarned,
    );
    this.goldEarned += floor.gold;
    this.gold += floor.gold;
    this.pendingLevelUps += floor.progress.level - level;
    this.hero = {
      ...this.hero,
      ...floor.progress,
      hp: intermissionHp(this.wave, hp, maxHp),
    };
    this.combatRng = this.sim.combatRng();
    if (this.wave >= this.waveCount) {
      this.phase = "victory";
      return;
    }
    this.phase = "shop";
    this.offerLevelUp("shop");
  }
}
