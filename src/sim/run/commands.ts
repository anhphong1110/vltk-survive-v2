import type { PotionId } from "../../contracts/economy.ts";
import type { ElementId } from "../../contracts/elements.ts";
import type {
  GearInstanceId,
  GearSlot,
  GemId,
} from "../../contracts/gear.ts";
import type { RunState } from "../../contracts/run.ts";
import type { ActionResult } from "../../rules/actions.ts";
import { equipGear, unequipGear } from "../../rules/equip.ts";
import {
  changeElement,
  enhanceSlot,
  reforgeGear,
  removeGem,
  resolveReforge,
  socketGem,
} from "../../rules/forge.ts";
import {
  buyPotion,
  buyShopOffer,
  rerollShop,
  sellGear,
} from "../../rules/shop.ts";

export abstract class RunCommands {
  abstract state(): RunState;
  protected abstract adopt(state: RunState): void;

  equipGear(instanceId: GearInstanceId): ActionResult {
    return this.apply(equipGear(this.state(), instanceId));
  }

  unequipGear(slot: GearSlot): ActionResult {
    return this.apply(unequipGear(this.state(), slot));
  }

  buyShopOffer(offerIndex: number): ActionResult {
    return this.apply(buyShopOffer(this.state(), offerIndex));
  }

  rerollShop(): ActionResult {
    return this.apply(rerollShop(this.state()));
  }

  sellGear(instanceId: GearInstanceId): ActionResult {
    return this.apply(sellGear(this.state(), instanceId));
  }

  buyPotion(potionId: PotionId): ActionResult {
    return this.apply(buyPotion(this.state(), potionId));
  }

  enhanceSlot(slot: GearSlot): ActionResult {
    return this.apply(enhanceSlot(this.state(), slot));
  }

  socketGem(
    instanceId: GearInstanceId,
    socketIndex: number,
    gemId: GemId,
  ): ActionResult {
    return this.apply(
      socketGem(this.state(), instanceId, socketIndex, gemId),
    );
  }

  removeGem(instanceId: GearInstanceId, socketIndex: number): ActionResult {
    return this.apply(removeGem(this.state(), instanceId, socketIndex));
  }

  changeElement(instanceId: GearInstanceId, element: ElementId): ActionResult {
    return this.apply(changeElement(this.state(), instanceId, element));
  }

  reforgeGear(instanceId: GearInstanceId): ActionResult {
    return this.apply(reforgeGear(this.state(), instanceId));
  }

  resolveReforge(keep: "current" | "offered"): ActionResult {
    return this.apply(resolveReforge(this.state(), keep));
  }

  private apply(result: ActionResult): ActionResult {
    if (result.ok) this.adopt(result.state);
    return result;
  }
}
