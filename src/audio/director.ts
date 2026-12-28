import type { GearInstance } from "../contracts/gear.ts";
import { GEAR_RARITIES } from "../contracts/gear.ts";
import type { RunPhase } from "../contracts/run.ts";
import type { SimEvent } from "../contracts/simEvents.ts";
import { ENTITY_FLAGS, type EnemyBuffer } from "../contracts/snapshot.ts";
import type { SettingsSave } from "../contracts/storage.ts";
import { isBossWave, zoneOfWave } from "../contracts/waves.ts";
import type { AppAction } from "../view-models/app/appTypes.ts";
import type { Screen } from "../view-models/app/screenFlow.ts";
import {
  ZONE_TRACKS,
  type AudioPort,
  type MusicTrackId,
  type SfxId,
} from "./types.ts";

export const LOW_HP_RATIO = 0.25;

export interface AudioModelView {
  readonly flow: { readonly screen: Screen };
  readonly runSerial: number;
  readonly simulating: boolean;
  readonly settings: SettingsSave;
}

export interface AudioRunView {
  readonly phase: RunPhase;
  readonly wave: number;
  readonly levelUpOffer: { readonly resumePhase: RunPhase } | null;
  readonly hero: { readonly level: number };
  readonly inventory: {
    readonly gear: readonly Pick<GearInstance, "instanceId" | "rarity">[];
  };
  readonly sim: {
    readonly snapshot: {
      readonly hero: { readonly hp: number; readonly maxHp: number };
      readonly enemies: Pick<
        EnemyBuffer,
        "count" | "uid" | "flags" | "affixMask"
      >;
    };
  };
}

const INTERMISSION_PHASES: ReadonlySet<RunPhase> = new Set([
  "manual",
  "pathMap",
  "event",
  "rest",
  "shop",
  "forge",
]);

const DROP_CUES: readonly SfxId[] = [
  "dropCommon",
  "dropCommon",
  "dropRare",
  "dropLegendary",
];
const LEGENDARY_RARITY_INDEX = GEAR_RARITIES.indexOf("legendary");

const ACTION_CUES: Readonly<Partial<Record<AppAction["type"], SfxId>>> = {
  buyOffer: "shopBuy",
  buyPotion: "shopBuy",
  sellGear: "gold",
  enhanceSlot: "forgeEnhance",
  changeElement: "forgeEnhance",
  reforgeGear: "forgeEnhance",
  resolveReforge: "forgeEnhance",
  socketGem: "gemSocket",
  removeGem: "gemSocket",
};

function isBossOrAffixSource(run: AudioRunView, uid: number): boolean {
  const { enemies } = run.sim.snapshot;
  for (let slot = 0; slot < enemies.count; slot += 1) {
    if (enemies.uid[slot] !== uid) continue;
    const boss = (enemies.flags[slot]! & ENTITY_FLAGS.boss) !== 0;
    return boss || enemies.affixMask[slot] !== 0;
  }
  return true;
}

export class AudioDirector {
  private run: AudioRunView | null = null;
  private serial = -1;
  private settings: SettingsSave | null = null;
  private inventory: AudioRunView["inventory"] | null = null;
  private readonly ownedGear = new Set<number>();
  private level = 0;
  private wave = 0;
  private bossPhase = 0;

  constructor(private readonly port: AudioPort) {}

  observe(model: AudioModelView, run: AudioRunView): void {
    if (model.settings !== this.settings) {
      this.settings = model.settings;
      this.port.applySettings(model.settings);
    }
    if (run !== this.run || model.runSerial !== this.serial) {
      this.rebase(run, model.runSerial);
    }
    if (run.wave !== this.wave) {
      this.wave = run.wave;
      this.bossPhase = 0;
    }
    const { screen } = model.flow;
    if (screen === "run") this.cueProgress(run);
    if (model.simulating) this.cueLowHp(run);
    this.updateMusic(screen, run);
  }

  acted(action: AppAction["type"], run: AudioRunView): void {
    if (run !== this.run || run.inventory === this.inventory) return;
    const rarityIndex = this.absorbGear(run);
    const cue = ACTION_CUES[action];
    if (rarityIndex === LEGENDARY_RARITY_INDEX) this.playDrop(rarityIndex);
    else if (cue) this.port.play(cue);
    else this.playDrop(rarityIndex);
  }

  event(event: SimEvent, run: AudioRunView): void {
    switch (event.type) {
      case "enemyDamaged":
        this.port.play(event.critical ? "crit" : "hit");
        break;
      case "enemyKilled":
        this.port.play("kill");
        break;
      case "telegraphStarted":
        if (isBossOrAffixSource(run, event.sourceUid)) {
          this.port.play("telegraph");
        }
        break;
      case "bossPhaseChanged":
        this.bossPhase = event.phaseIndex;
        this.port.play("bossPhase");
        break;
      case "heroShieldBroken":
        this.port.play("shieldBreak");
        break;
      case "heroDied":
        this.port.play("heroDied");
        break;
      case "pickupCollected":
        if (event.kind === "gold") this.port.play("gold");
        else if (event.kind === "gear") this.playDrop(event.rarityIndex);
        break;
      case "legendaryTriggered":
        this.port.play("crit");
        break;
      case "subWaveStarted":
        this.port.play("waveStart");
        break;
      case "waveCleared":
        this.bossPhase = 0;
        break;
    }
  }

  private rebase(run: AudioRunView, serial: number): void {
    this.run = run;
    this.serial = serial;
    this.level = run.hero.level;
    this.wave = run.wave;
    this.bossPhase = 0;
    this.ownedGear.clear();
    this.absorbGear(run);
  }

  private playDrop(rarityIndex: number): void {
    const cue = DROP_CUES[rarityIndex];
    if (cue) this.port.play(cue);
  }

  private absorbGear(run: AudioRunView): number {
    this.inventory = run.inventory;
    let best = -1;
    for (const { instanceId, rarity } of run.inventory.gear) {
      if (this.ownedGear.has(instanceId)) continue;
      this.ownedGear.add(instanceId);
      best = Math.max(best, GEAR_RARITIES.indexOf(rarity));
    }
    return best;
  }

  private cueProgress(run: AudioRunView): void {
    if (run.hero.level > this.level) this.port.play("levelUp");
    this.level = run.hero.level;
    if (run.inventory === this.inventory) return;
    this.playDrop(this.absorbGear(run));
  }

  private cueLowHp(run: AudioRunView): void {
    const { hp, maxHp } = run.sim.snapshot.hero;
    if (hp > 0 && hp < maxHp * LOW_HP_RATIO) this.port.play("lowHp");
  }

  private updateMusic(screen: Screen, run: AudioRunView): void {
    if (screen !== "run" && screen !== "results") {
      this.port.setMusic("zone1", false, false);
      return;
    }
    const phase =
      run.phase === "levelUp"
        ? (run.levelUpOffer?.resumePhase ?? run.phase)
        : run.phase;
    const bossFight = phase === "combat" && isBossWave(run.wave);
    const track: MusicTrackId = bossFight
      ? "boss"
      : ZONE_TRACKS[zoneOfWave(run.wave) - 1]!;
    this.port.setMusic(
      track,
      bossFight && this.bossPhase >= 1,
      INTERMISSION_PHASES.has(phase),
    );
  }
}
