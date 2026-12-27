import type { CommandRejection } from "../../contracts/commands.ts";
import type { ActionCheck } from "../../rules/actions.ts";

export type RejectionTexts = Partial<Record<CommandRejection, string>>;

export const REJECTION_TEXT: Readonly<Record<CommandRejection, string>> = {
  wrongPhase: "Chỉ đổi trang bị khi nghỉ giữa đợt",
  notEnoughGold: "Không đủ vàng",
  notEnoughHp: "Không đủ máu",
  fullHp: "Đã đầy máu",
  noEligibleReward: "Không còn bí kíp phù hợp",
  invalidTarget: "Không thể đổi món này",
  capReached: "Đã đạt tối đa",
  zoneLocked: "Chưa mở ở vùng này",
  alreadySold: "Đã mua",
  legendaryAlreadyEquipped:
    "Đang mặc một bản cùng hiệu ứng Truyền Thuyết ở ô khác",
  reforgePending: "Hãy chọn Giữ cũ hoặc Lấy mới trước",
};

export interface PriceVm {
  readonly price: number | null;
  readonly blocked: string | null;
}

export function priceVm(
  check: ActionCheck,
  gold: number,
  texts: RejectionTexts = {},
): PriceVm {
  const price = check.cost ?? null;
  if (check.ok) return { price, blocked: null };
  if (check.reason === "notEnoughGold" && price !== null) {
    return { price, blocked: `Không đủ vàng (thiếu ${price - gold})` };
  }
  return { price, blocked: texts[check.reason] ?? REJECTION_TEXT[check.reason] };
}
