import type { PotionId } from "./economy.ts";
import type { ElementId } from "./elements.ts";
import type { HostileKindId } from "./enemies.ts";
import type {
  EnhanceLevel,
  GearInstance,
  GearInstanceId,
  GearSlot,
  GemId,
  ManualId,
} from "./gear.ts";
import type { RngState } from "./rng.ts";
import type {
  EventId,
  RestChoice,
  RouteBranch,
  RouteBranchIndex,
} from "./routes.ts";
import type { LevelUpOption, RunPhase, RunState, WaveResult } from "./run.ts";
import type { SkillId, SkillLevel, SkillVariantKey } from "./skills.ts";
import type { StatLine } from "./stats.ts";

export interface WaveOutcome {
  readonly result: WaveResult;
  readonly heroHp: number;
  readonly eliteKills: number;
  readonly combatRng: RngState;
}

export type RunCommand =
  | { readonly type: "gainXp"; readonly amount: number }
  | { readonly type: "completeWave"; readonly outcome: WaveOutcome }
  | {
      readonly type: "heroDied";
      readonly outcome: WaveOutcome;
      readonly killedBy: HostileKindId | null;
    }
  | { readonly type: "chooseLevelUp"; readonly optionIndex: number }
  | { readonly type: "chooseManual"; readonly manualId: ManualId }
  | { readonly type: "chooseRoute"; readonly branchIndex: RouteBranchIndex }
  | { readonly type: "resolveEvent"; readonly optionIndex: number }
  | { readonly type: "declineEvent" }
  | { readonly type: "takeRest"; readonly choice: RestChoice }
  | { readonly type: "openShop" }
  | { readonly type: "openForge" }
  | { readonly type: "startNextWave" }
  | { readonly type: "buyOffer"; readonly offerIndex: number }
  | { readonly type: "rerollShop" }
  | { readonly type: "buyPotion"; readonly potionId: PotionId }
  | { readonly type: "sellGear"; readonly instanceId: GearInstanceId }
  | { readonly type: "equipGear"; readonly instanceId: GearInstanceId }
  | { readonly type: "unequipGear"; readonly slot: GearSlot }
  | { readonly type: "enhanceSlot"; readonly slot: GearSlot }
  | {
      readonly type: "socketGem";
      readonly instanceId: GearInstanceId;
      readonly socketIndex: number;
      readonly gemId: GemId;
    }
  | {
      readonly type: "removeGem";
      readonly instanceId: GearInstanceId;
      readonly socketIndex: number;
    }
  | {
      readonly type: "changeElement";
      readonly instanceId: GearInstanceId;
      readonly element: ElementId;
    }
  | { readonly type: "reforge"; readonly instanceId: GearInstanceId }
  | { readonly type: "resolveReforge"; readonly keep: "current" | "offered" }
  | {
      readonly type: "investSkill";
      readonly skillId: SkillId;
      readonly variantKey?: SkillVariantKey;
    }
  | {
      readonly type: "swapSkillSlot";
      readonly reserveSkillId: SkillId;
      readonly equippedIndex: number;
    };

export type RunCommandType = RunCommand["type"];

export type CommandRejection =
  | "wrongPhase"
  | "notEnoughGold"
  | "invalidTarget"
  | "capReached"
  | "zoneLocked"
  | "alreadySold"
  | "legendaryAlreadyEquipped"
  | "reforgePending"
  | "notEnoughHp"
  | "fullHp"
  | "noEligibleReward";

export type GoldReason =
  | "wave"
  | "event"
  | "sell"
  | "buyGear"
  | "buyGem"
  | "rerollShop"
  | "potion"
  | "enhance"
  | "removeGem"
  | "changeElement"
  | "reforge";

export type RunEvent =
  | {
      readonly type: "commandRejected";
      readonly command: RunCommandType;
      readonly reason: CommandRejection;
    }
  | {
      readonly type: "phaseChanged";
      readonly from: RunPhase;
      readonly to: RunPhase;
    }
  | { readonly type: "waveStarted"; readonly wave: number }
  | { readonly type: "waveCompleted"; readonly result: WaveResult }
  | {
      readonly type: "goldChanged";
      readonly delta: number;
      readonly reason: GoldReason;
    }
  | { readonly type: "leveledUp"; readonly level: number }
  | {
      readonly type: "skillInvested";
      readonly skillId: SkillId;
      readonly level: SkillLevel;
    }
  | {
      readonly type: "skillSwapped";
      readonly skillId: SkillId;
      readonly equippedIndex: number;
    }
  | { readonly type: "levelUpChosen"; readonly option: LevelUpOption }
  | { readonly type: "manualLearned"; readonly manualId: ManualId }
  | { readonly type: "routeChosen"; readonly branch: RouteBranch }
  | {
      readonly type: "eventResolved";
      readonly eventId: EventId;
      readonly optionIndex: number | null;
    }
  | { readonly type: "heroHealed"; readonly amount: number }
  | { readonly type: "maxHpRaised"; readonly amount: number }
  | {
      readonly type: "potionGranted";
      readonly potionId: PotionId;
      readonly count: number;
    }
  | { readonly type: "gearAcquired"; readonly gear: GearInstance }
  | { readonly type: "gearSold"; readonly instanceId: GearInstanceId }
  | {
      readonly type: "gearEquipped";
      readonly slot: GearSlot;
      readonly instanceId: GearInstanceId | null;
    }
  | { readonly type: "gemAcquired"; readonly gemId: GemId }
  | {
      readonly type: "gemSocketChanged";
      readonly instanceId: GearInstanceId;
      readonly socketIndex: number;
      readonly gemId: GemId | null;
    }
  | {
      readonly type: "slotEnhanced";
      readonly slot: GearSlot;
      readonly level: EnhanceLevel;
    }
  | {
      readonly type: "potionBought";
      readonly potionId: PotionId;
      readonly count: number;
    }
  | {
      readonly type: "elementChanged";
      readonly instanceId: GearInstanceId;
      readonly element: ElementId;
    }
  | {
      readonly type: "reforgeOffered";
      readonly instanceId: GearInstanceId;
      readonly offeredStat: StatLine;
    }
  | {
      readonly type: "reforgeResolved";
      readonly instanceId: GearInstanceId;
      readonly stat: StatLine | null;
    }
  | { readonly type: "runEnded"; readonly victory: boolean };

export interface CommandResult {
  readonly state: RunState;
  readonly events: readonly RunEvent[];
}

export type ApplyCommand = (
  state: RunState,
  command: RunCommand,
) => CommandResult;
