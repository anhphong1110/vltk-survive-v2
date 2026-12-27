import type { PotionId } from "../../contracts/economy.ts";
import type { ElementId } from "../../contracts/elements.ts";
import type { GearSlot, GemId } from "../../contracts/gear.ts";
import type { Run } from "../../sim/run.ts";

export type IntermissionAction =
  | { readonly type: "buyOffer"; readonly index: number }
  | { readonly type: "rerollShop" }
  | { readonly type: "sellGear"; readonly instanceId: number }
  | { readonly type: "buyPotion"; readonly potionId: PotionId }
  | { readonly type: "enhanceSlot"; readonly slot: GearSlot }
  | {
      readonly type: "socketGem";
      readonly instanceId: number;
      readonly socketIndex: number;
      readonly gemId: GemId;
    }
  | {
      readonly type: "removeGem";
      readonly instanceId: number;
      readonly socketIndex: number;
    }
  | {
      readonly type: "changeElement";
      readonly instanceId: number;
      readonly element: ElementId;
    }
  | { readonly type: "reforgeGear"; readonly instanceId: number }
  | { readonly type: "resolveReforge"; readonly keep: "current" | "offered" }
  | { readonly type: "enterForge" }
  | { readonly type: "enterShop" };

export function applyIntermissionAction(
  run: Run,
  action: IntermissionAction,
): boolean {
  switch (action.type) {
    case "buyOffer":
      return run.buyShopOffer(action.index).ok;
    case "rerollShop":
      return run.rerollShop().ok;
    case "sellGear":
      return run.sellGear(action.instanceId).ok;
    case "buyPotion":
      return run.buyPotion(action.potionId).ok;
    case "enhanceSlot":
      return run.enhanceSlot(action.slot).ok;
    case "socketGem":
      return run.socketGem(
        action.instanceId,
        action.socketIndex,
        action.gemId,
      ).ok;
    case "removeGem":
      return run.removeGem(action.instanceId, action.socketIndex).ok;
    case "changeElement":
      return run.changeElement(action.instanceId, action.element).ok;
    case "reforgeGear":
      return run.reforgeGear(action.instanceId).ok;
    case "resolveReforge":
      return run.resolveReforge(action.keep).ok;
    case "enterForge":
      return run.enterForge();
    case "enterShop":
      return run.enterShop();
  }
}
