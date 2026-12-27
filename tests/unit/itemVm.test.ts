import { describe, expect, test } from "vitest";
import {
  createGameContent,
  createSimulatedGear,
  Run,
} from "../../src/sim/index.ts";
import { createHudVm, updateHudVm } from "../../src/view-models/hud/hudVm.ts";
import { itemDetail } from "../../src/view-models/inventory/itemVm.ts";
import { skillName } from "../../src/view-models/shared/labels.ts";
import { legendaryBlock } from "../../src/view-models/shared/legendaryVm.ts";
import { levelUpCard, levelUpVm } from "../../src/view-models/journey/levelUpVm.ts";
import { gear, inventoryWith } from "./inventory.fixtures.ts";

function createRun(): Run {
  const content = createGameContent();
  const loadout = createSimulatedGear(content);
  return new Run({ seed: 3, content, loadout });
}

const { hero } = createRun();
const skillId = hero.activeSkills[0]!.skillId;
const NO_ENHANCE = inventoryWith([]).slotEnhance;

function detailOf(
  item: ReturnType<typeof gear>,
  inventory = inventoryWith([item]),
) {
  return itemDetail(item, { inventory, hero, wave: 1 });
}

describe("item tooltip", () => {
  test("splits base stats from the slot enhance bonus", () => {
    const sword = gear(1, "gear:thietKiem", "kim", "rare", ["hoa-2", null]);
    const detail = detailOf(
      { ...sword, reforgedStat: { stat: "maxHp", value: 30 } },
      inventoryWith([sword], [], {
        slotEnhance: { ...NO_ENHANCE, weapon: 3 },
      }),
    );
    expect(detail.stats).toEqual([{ label: "Sát thương", value: "+36%" }]);
    expect(detail.enhanceStats).toEqual([
      { label: "Sát thương", value: "+9%" },
    ]);
    expect(detail.enhance).toBe(3);
    expect(detail.reforge).toBe("+30 Máu tối đa");
    expect(detail.passive).toBe("+12% sát thương Đơn mục tiêu");
    expect(detail.sockets).toEqual([
      "Xích Hỏa Ngọc (bậc 2): +9% Sát thương",
      null,
    ]);
    expect(detail.resonance).toBeNull();
  });

  test("describes the slot resonance at +8", () => {
    const sword = gear(1, "gear:thietKiem", "kim");
    const inventory = inventoryWith([sword], [], {
      slotEnhance: { ...NO_ENHANCE, weapon: 8 },
    });
    expect(detailOf(sword, inventory).resonance).toBe(
      "Cộng hưởng +8 của ô: +15% sát thương tag chính",
    );
  });

  test("tells whether the hidden stat is on or would be", () => {
    const sword = gear(1, "gear:thietKiem", "kim");
    const robe = gear(2, "gear:voBao", "thuy");
    const inventory = inventoryWith([sword, robe]);
    expect(detailOf(robe, inventory).hidden).toEqual({
      text: "+25 Máu tối đa",
      status: "Đang bật",
    });
    expect(detailOf(sword, inventory).hidden.status).toBe(
      "Đang tắt (do ô Bội)",
    );
    expect(detailOf(sword, inventoryWith([], [sword])).hidden.status).toBe(
      "Nếu mặc: Đang tắt (do ô Bội)",
    );
  });

  test("explains why sockets are locked", () => {
    const lock = (
      rarity: "common" | "uncommon" | "rare",
      sockets: readonly null[],
    ) => detailOf(gear(1, "gear:thietKiem", "kim", rarity, sockets)).socketLock;
    expect(lock("common", [])).toBe("Khóa 2/2 lỗ: bậc Thường không mở thêm ô");
    expect(lock("uncommon", [null])).toBe(
      "Khóa 1/2 lỗ: bậc Quý không mở thêm ô",
    );
    expect(lock("rare", [null])).toBe("Khóa 1/2 lỗ: số ô cố định khi rơi");
    expect(lock("rare", [null, null])).toBeNull();
  });

  test("tracks set progress from worn pieces only", () => {
    const hammer = gear(1, "gear:thienLoiChuy", "kim", "uncommon");
    const crown = gear(2, "gear:thienLoiQuan", "moc", "uncommon");
    const boots = gear(3, "gear:thienLoiNgoa", "hoa", "uncommon");
    const set = detailOf(hammer, inventoryWith([hammer, crown], [boots])).set!;
    expect(set).toMatchObject({ name: "Thiên Lôi", count: 2, total: 4 });
    expect(
      set.milestones.map(({ pieces, active }) => [pieces, active]),
    ).toEqual([
      [2, true],
      [4, false],
    ]);
    expect(set.milestones[0]!.text).toBe(
      "+12% sát thương Dây chuyền · +12% sát thương Vùng",
    );
    expect(detailOf(gear(4, "gear:thietKiem", "kim")).set).toBeNull();
  });

  test("shows the 40% resale value of every tier", () => {
    const resale = (["common", "uncommon", "rare", "legendary"] as const).map(
      (rarity) => detailOf(gear(1, "gear:thietKiem", "kim", rarity)).resale,
    );
    expect(resale).toEqual([40, 96, 192, 340]);
  });

  test("flags a second copy of a legendary effect only across slots", () => {
    const worn = gear(1, "gear:canLongVan", "kim", "legendary");
    const spare = gear(2, "gear:canLongVan", "moc", "legendary");
    expect(detailOf(worn).duplicate).toBeNull();
    expect(detailOf(spare, inventoryWith([worn], [spare])).duplicate).toBeNull();
    const elsewhere = { ...spare, slot: "charm" as const };
    expect(
      detailOf(elsewhere, inventoryWith([worn], [elsewhere])).duplicate,
    ).toBe("Trùng hiệu ứng: chỉ một bản có tác dụng");
  });
});

describe("legendary block", () => {
  test("names the affected skill and the mechanic change", () => {
    const hat = gear(1, "gear:muLongHac", "kim", "legendary");
    const block = detailOf(hat).legendary!;
    expect(block.skills.map((skill) => skill.name)).toEqual([
      skillName(skillId),
    ]);
    expect(block).toMatchObject({
      name: "Mũ Lông Hạc",
      before: "Sau khi lướt, chiêu kế nhắm và đánh như thường.",
      after:
        "Trong 4s sau khi lướt, chiêu kế +35% tầm và nhắm Tinh Anh hoặc Trùm.",
      condition: "Khi kết thúc lướt",
      cooldown: "Không hồi chiêu",
    });
    expect(legendaryBlock("giapVayDong", hero).cooldown).toBe("Hồi 8s");
  });

  test("names the character or a missing skill when none is affected", () => {
    expect(legendaryBlock("huyetTamY", hero).skills).toMatchObject([
      { skillId: null, name: "Hút máu (nhân vật)" },
    ]);
    const unlearned = { ...hero, activeSkills: [] };
    expect(legendaryBlock("canLongVan", unlearned).skills).toMatchObject([
      { name: "Chưa có chiêu phù hợp", learned: false },
    ]);
  });
});

describe("legendary indicators", () => {
  const worn = inventoryWith([gear(1, "gear:muLongHac", "kim", "legendary")]);
  const option = { kind: "upgrade", skillId, toLevel: 2 } as const;

  test("marks level up cards of a skill changed by a worn legendary", () => {
    expect(levelUpVm(hero, [option], worn).cards[0]!.legendary).toBe(
      "Bị đổi bởi Mũ Lông Hạc",
    );
    expect(
      levelUpCard(hero, option, undefined, inventoryWith([])).legendary,
    ).toBeNull();
  });

  test("shows the HUD strip and seal only while worn", () => {
    const run = createRun();
    const vm = createHudVm();
    const source = {
      run,
      autoAim: true,
      showPerf: false,
      fps: 60,
      drawCalls: 0,
    };

    run.inventory = worn;
    updateHudVm(vm, source);
    expect(vm.legendaries.map((badge) => badge.name)).toEqual(["Mũ Lông Hạc"]);
    expect(vm.skills[0]!.seal).toBe("Mũ Lông Hạc");

    run.inventory = inventoryWith([]);
    updateHudVm(vm, source);
    expect(vm.legendaries).toEqual([]);
    expect(vm.skills[0]!.seal).toBe("");
  });

  test("pulses a worn legendary for 1s when a sealed skill fires", () => {
    const run = createRun();
    const vm = createHudVm();
    const world = run.sim.snapshot;
    const at = (seconds: number, cooldown: number) => {
      Object.assign(world, { elapsedSeconds: seconds });
      world.hero.skillCooldownSeconds[0] = cooldown;
      updateHudVm(vm, {
        run,
        autoAim: true,
        showPerf: false,
        fps: 60,
        drawCalls: 0,
      });
      return vm.legendaries[0]!.triggered;
    };

    run.inventory = worn;
    expect(at(5, 0)).toBe(false);
    expect(at(5.1, 3)).toBe(true);
    expect(at(6, 2.1)).toBe(true);
    expect(at(6.2, 1.9)).toBe(false);
    expect(at(8.1, 3)).toBe(true);
    expect(at(0, 0)).toBe(false);
  });
});
