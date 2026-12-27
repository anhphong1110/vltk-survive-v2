import type { HeroState } from "../contracts/hero.ts";
import {
  createRng,
  seedRngState,
  seedRngStreamStates,
  type RngState,
  type RngStreamStates,
} from "../contracts/rng.ts";
import type {
  GoldSpentBySink,
  LevelUpOffer,
  PendingReforge,
  RunInventory,
  RunJourney,
  RunBoons,
  RunPhase,
  RunState,
  ShopState,
  WaveResult,
} from "../contracts/run.ts";
import type { SimInput, WaveSpec } from "../contracts/sim.ts";
import type { SimEvent } from "../contracts/simEvents.ts";
import type { SectId, SkillId } from "../contracts/skills.ts";
import type { HostileKindId } from "../contracts/enemies.ts";
import type { WaveMorphology } from "../contracts/waves.ts";
import type { WaveTableSpec } from "../data/schema/waves.ts";
import { WAVE_TABLES_01_30 } from "../data/waves/w11_30.ts";
import { LAUNCH_PHASES, noGoldSpent } from "../rules/actions.ts";
import { nextAfterEvent } from "../rules/events.ts";
import { boostedMaxHp, emptyJourney, journeyOf } from "../rules/journey.ts";
import { offerRoute, routeMorphologyFor } from "../rules/routes.ts";
import type { JourneyContext } from "../rules/rewards.ts";
import { openShop } from "../rules/shop.ts";
import type { Loadout } from "../rules/simulatedGear.ts";
import type { SimContent } from "./registries.ts";
import {
  assertResumable,
  toRunState,
  type RunProgress,
} from "./run/checkpoint.ts";
import { grantProgressionFloor, intermissionHp } from "./run/intermission.ts";
import { emptyInventory, inventoryOf } from "./run/inventory.ts";
import { JourneyCommands } from "./run/journeyCommands.ts";
import {
  applyLevelUp,
  levelUpCandidates,
  preferredLevelUp,
  rollLevelUpOptions,
  variantChoicesFor,
} from "./run/levelUp.ts";
import { startingHero } from "./run/heroStart.ts";
import { RunMetrics } from "./run/metrics.ts";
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

export class Run extends JourneyCommands {
  phase: RunPhase = "combat";
  wave = 0;
  hero: HeroState;
  sim!: WorldSim;
  waveSpec!: WaveSpec;
  gold = 0;
  goldEarned = 0;
  goldSpent = 0;
  goldSpentBySink: GoldSpentBySink = noGoldSpent();
  shop: ShopState | null = null;
  pendingReforge: PendingReforge | null = null;
  pendingLevelUps = 0;
  levelUpOffer: LevelUpOffer | null = null;
  defeatedBy: HostileKindId | null = null;
  inventory: RunInventory = emptyInventory();
  journey: RunJourney = emptyJourney();
  readonly waveResults: WaveResult[] = [];
  private loadout!: Loadout;
  private rng: RngStreamStates;
  private combatRng: RngState;
  private readonly levelRng;
  private readonly tables: readonly WaveTableSpec[];
  private waveGold = 0;
  private readonly metrics = new RunMetrics();
  private visitor: ((event: SimEvent) => void) | null = null;
  private waveStart!: RunProgress;

  constructor(private readonly options: RunOptions) {
    super();
    this.tables = options.waveTables ?? WAVE_TABLES_01_30;
    this.hero = options.hero ?? startingHero(options.sectId ?? "huyenLoi");
    this.rng = seedRngStreamStates(options.seed);
    this.combatRng = seedRngState(options.seed, "combat");
    this.levelRng = createRng(seedRngState(options.seed, "loot"));
    if (options.restore === undefined) {
      this.startWave(options.firstWave ?? 1);
    } else this.restore(options.restore);
  }

  get waveCount(): number {
    return this.tables.length;
  }

  get seed(): number {
    return this.options.seed;
  }

  get maxHp(): number {
    return this.loadout.stats.maxHp;
  }

  journeyContext(): JourneyContext {
    const candidates = levelUpCandidates(this.hero, this.isSkillAvailable);
    return { maxHp: this.maxHp, canLevelUp: candidates.length > 0 };
  }

  private readonly isSkillAvailable = (skillId: SkillId): boolean =>
    this.options.content.skills.has(skillId);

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

  state(): RunState {
    return toRunState(
      this.options.seed,
      this.waveSpec.morphology,
      this.combatRng,
      this.progress(),
    );
  }

  protected adopt(state: RunState): void {
    const previousBoons = this.journey.boons;
    this.inventory = inventoryOf(state);
    this.journey = journeyOf(state);
    this.hero = state.hero;
    this.phase = state.phase;
    this.pendingLevelUps = state.pendingLevelUps;
    this.gold = state.gold;
    this.goldSpent = state.goldSpent;
    this.goldSpentBySink = { ...noGoldSpent(), ...state.goldSpentBySink };
    this.shop = state.shop;
    this.pendingReforge = state.pendingReforge;
    this.rng = state.rng;
    this.levelRng.restore(state.rng.loot);
    this.refitHero(previousBoons !== state.boons);
  }

  protected continueJourney(): void {
    if (this.phase === "rest" || this.phase === "shop") {
      this.offerLevelUp(nextAfterEvent(this.journey));
    }
    this.openShopIfNeeded();
  }

  maxHpWith(boons: RunBoons): number {
    return boostedMaxHp(this.gearLoadout(this.wave).stats.maxHp, boons);
  }

  private gearLoadout(wave: number): Loadout {
    const { inventory, hero } = this;
    const { manualIds } = this.journey;
    return this.options.loadout(wave, { inventory, hero, manualIds });
  }

  private loadoutFor(wave: number): Loadout {
    const loadout = this.gearLoadout(wave);
    const maxHp = boostedMaxHp(loadout.stats.maxHp, this.journey.boons);
    return { ...loadout, stats: { ...loadout.stats, maxHp } };
  }

  private refitHero(gainedBoons: boolean): void {
    const previous = this.loadout.stats.maxHp;
    this.loadout = this.loadoutFor(this.wave);
    const { maxHp } = this.loadout.stats;
    if (maxHp === previous) return;
    const hp = gainedBoons
      ? this.hero.hp + Math.max(0, maxHp - previous)
      : (this.hero.hp / previous) * maxHp;
    this.hero = { ...this.hero, hp: Math.min(maxHp, hp) };
  }

  step(input: Readonly<SimInput>, visit?: (event: SimEvent) => void): void {
    if (this.phase !== "combat") return;
    this.visitor = visit ?? null;
    this.sim.step(input);
    this.sim.drainEvents(this.observe);
    this.collectLevels();
    if (this.sim.status === "defeated") this.concludeDefeat();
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
    this.openShopIfNeeded();
  }

  autoResolveLevelUps(): void {
    while (this.levelUpOffer !== null) {
      this.chooseLevelUp(
        preferredLevelUp(this.hero, this.levelUpOffer.options),
      );
    }
  }

  enterForge(): boolean {
    if (this.phase !== "shop") return false;
    this.phase = "forge";
    return true;
  }

  enterShop(): boolean {
    this.assertRested();
    if (this.phase !== "forge" || this.pendingReforge !== null) return false;
    this.phase = "shop";
    this.openShopIfNeeded();
    return true;
  }

  get canStartNextWave(): boolean {
    return (
      LAUNCH_PHASES.includes(this.phase) && this.pendingReforge === null
    );
  }

  startNextWave(): void {
    this.assertRested();
    if (!this.canStartNextWave) {
      const reason = this.pendingReforge ? "a pending reforge" : this.phase;
      throw new Error(`Cannot start a wave during ${reason}`);
    }
    this.startWave(this.wave + 1);
  }

  private assertRested(): void {
    if (this.journey.pendingRest) {
      throw new Error("The pending rest must be taken first");
    }
  }

  private startWave(wave: number): void {
    const table = this.tables[wave - 1]!;
    const morphology =
      this.options.morphologyFor?.(wave) ??
      routeMorphologyFor(this.journey.routeChoices, wave) ??
      defaultMorphology(table);
    const previousMaxHp = this.loadout?.stats.maxHp;
    this.loadout = this.loadoutFor(wave);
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
        ...this.loadout.gear,
        manualIds: this.journey.manualIds,
        relicId: null,
        combatRng: this.combatRng,
      },
      this.options.content,
    );
    this.wave = wave;
    this.phase = "combat";
    this.shop = null;
    this.waveGold = 0;
    this.metrics.resetWave();
    this.waveStart = this.progress();
  }

  private progress(): RunProgress {
    return {
      phase: this.phase,
      wave: this.wave,
      hero: this.hero,
      gold: this.gold,
      goldEarned: this.goldEarned,
      goldSpent: this.goldSpent,
      goldSpentBySink: this.goldSpentBySink,
      encounteredHostiles: this.metrics.encounteredHostiles(),
      shop: this.shop,
      pendingReforge: this.pendingReforge,
      pendingLevelUps: this.pendingLevelUps,
      levelUpOffer: this.levelUpOffer,
      waveResults: [...this.waveResults],
      rng: { ...this.rng, loot: this.levelRng.snapshot() },
      inventory: this.inventory,
      journey: this.journey,
    };
  }

  private restore(state: RunState): void {
    assertResumable(state, this.waveCount);
    this.hero = state.hero;
    this.gold = state.gold;
    this.goldEarned = state.goldEarned;
    this.pendingLevelUps = state.pendingLevelUps;
    this.waveResults.push(...state.waveResults);
    this.goldSpent = state.goldSpent;
    this.goldSpentBySink = { ...noGoldSpent(), ...state.goldSpentBySink };
    this.metrics.restoreHostiles(state.encounteredHostiles ?? []);
    this.rng = state.rng;
    this.combatRng = state.rng.combat;
    this.levelRng.restore(state.rng.loot);
    this.inventory = inventoryOf(state);
    this.journey = journeyOf(state);
    this.loadout = this.loadoutFor(state.wave);
    this.startWave(state.wave);
    this.shop = state.shop;
    this.pendingReforge = state.pendingReforge;
    this.levelUpOffer = state.levelUpOffer;
    this.phase = state.pendingReforge === null ? state.phase : "forge";
    this.openShopIfNeeded();
  }

  private openShopIfNeeded(): void {
    if (this.phase !== "shop" || this.shop !== null) return;
    this.assertRested();
    this.adopt(openShop(this.state()));
  }

  private readonly observe = (event: SimEvent): void => {
    this.metrics.observe(event);
    if (event.type === "heroDied") {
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
      this.isSkillAvailable,
      this.levelRng,
    );
    if (options.length === 0) {
      this.pendingLevelUps = 0;
      return;
    }
    this.levelUpOffer = { options, resumePhase };
    this.phase = "levelUp";
  }

  private currentWaveResult(): WaveResult {
    return {
      wave: this.wave,
      morphology: this.waveSpec.morphology,
      clearSeconds: this.sim.snapshot.elapsedSeconds,
      goldEarned: this.waveGold,
      ...this.metrics.waveDamage(),
    };
  }

  private concludeDefeat(): void {
    this.phase = "gameOver";
    this.waveResults.push({ ...this.currentWaveResult(), died: true });
  }

  private concludeWave(): void {
    const { hp, maxHp, level, xp } = this.sim.snapshot.hero;
    this.waveResults.push(this.currentWaveResult());
    this.goldEarned += this.waveGold;
    this.gold += this.waveGold;
    const floor = grantProgressionFloor(
      this.wave,
      { level, xp },
      this.goldEarned,
      this.journey.eventLevels,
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
    const fork = offerRoute(this.wave, this.rng.route);
    this.rng = { ...this.rng, route: fork.rng };
    this.journey = { ...this.journey, routeOffer: fork.offer };
    const next = this.journey.routeOffer === null ? "shop" : "pathMap";
    this.phase = next;
    this.offerLevelUp(next);
    this.openShopIfNeeded();
  }
}
