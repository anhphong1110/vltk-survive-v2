import type { EventId } from "../contracts/routes.ts";
import type {
  EventChoiceSpec,
  EventCost,
  EventSpec,
  RewardOutcome,
} from "./schema/routes.ts";

function hp(maxHpPct: number): EventCost {
  return { kind: "hp", maxHpPct };
}

function gold(budgetPct: number, goldCap?: number): EventCost {
  return goldCap === undefined
    ? { kind: "gold", budgetPct }
    : { kind: "gold", budgetPct, goldCap };
}

function goldGain(budgetPct: number, maxGold?: number): RewardOutcome {
  return maxGold === undefined
    ? { kind: "gold", budgetPct }
    : { kind: "gold", budgetPct, maxGold };
}

function choice(
  id: string,
  label: string,
  costs: readonly EventCost[],
  gain: RewardOutcome,
): EventChoiceSpec {
  return { id, label, costs, gains: [gain] };
}

const DECLINE: EventChoiceSpec = {
  id: "tuChoi",
  label: "Từ chối",
  costs: [],
  gains: [],
};

function event(
  id: EventId,
  name: string,
  firstWave: number,
  description: string,
  choices: readonly EventChoiceSpec[],
): EventSpec {
  return {
    id,
    name,
    description,
    firstWave,
    choices: [...choices, DECLINE],
  };
}

const RARE_GEAR: RewardOutcome = { kind: "gear", rarity: "rare", slot: null };
const LEVEL_UP: RewardOutcome = { kind: "levelUp", count: 1 };
const ENHANCE: RewardOutcome = { kind: "enhanceLowestSlot", levels: 1 };

export const EVENT_SPECS: readonly EventSpec[] = [
  event(
    "thuongNhanHacThi",
    "Thương Nhân Hắc Thị",
    10,
    "Gã lái buôn trùm khăn kín mặt trải sạp bên đường.\nHàng rẻ bất ngờ, nhưng chẳng ai dám hỏi nguồn gốc.",
    [
      choice("muaDo", "Mua món đồ giấu dưới sạp", [gold(0.7, 340), hp(0.1)], RARE_GEAR),
      choice("muaNgoc", "Mua viên ngọc không rõ nguồn", [gold(0.5, 220)], {
        kind: "gem",
        tier: 2,
        count: 1,
      }),
    ],
  ),
  event(
    "tanQuyenCamThuat",
    "Tàn Quyển Cấm Thuật",
    2,
    "Một quyển bí tịch cháy dở tỏa sát khí.\nLuyện theo thì tổn thân, đem bán thì được giá.",
    [
      choice("luyen", "Luyện theo tàn quyển", [hp(0.35)], LEVEL_UP),
      choice("banQuyen", "Bán lại tàn quyển", [], goldGain(0.2)),
    ],
  ),
  event(
    "hoTongTieuCuc",
    "Hộ Tống Tiêu Cục",
    2,
    "Tiêu cục cần người hộ tống chuyến hàng quý.\nĐường càng hiểm, thù lao càng hậu.",
    [
      choice("duongHiem", "Nhận đường hiểm", [hp(0.3)], goldGain(0.7, 175)),
      choice("duongVong", "Đi đường vòng", [hp(0.1)], goldGain(0.3)),
    ],
  ),
  event(
    "tyThiCaoNhan",
    "Tỷ Thí Cao Nhân",
    2,
    "Một cao thủ áo xám chặn đường thách đấu.\nThắng thua đều học được điều gì đó.",
    [
      choice("tyVo", "Tỷ thí toàn lực", [hp(0.35)], {
        kind: "zoneTieredWeapon",
        earlyRarity: "uncommon",
        lateRarity: "rare",
      }),
      choice("xinChiDiem", "Xin chỉ điểm", [hp(0.2)], ENHANCE),
    ],
  ),
  event(
    "batQuaiTran",
    "Bát Quái Trận",
    2,
    "Trận đá cổ mở ra hai cửa mờ sương.\nCửa Sinh an toàn hơn, cửa Kinh giấu bảo vật.",
    [
      choice("sinhMon", "Đi cửa Sinh", [hp(0.2)], {
        kind: "potion",
        potionId: "huyetDan",
        count: 1,
      }),
      choice("kinhMon", "Đi cửa Kinh", [hp(0.35)], {
        kind: "gem",
        tier: 1,
        count: 1,
      }),
    ],
  ),
  event(
    "suoiLinhDuoc",
    "Suối Linh Dược",
    2,
    "Dòng suối ấm bốc hơi mùi thảo dược.\nUống trực tiếp, hoặc thuê đạo sĩ luyện đan.",
    [
      choice("uongNuoc", "Uống nước suối", [], {
        kind: "heal",
        maxHpPct: 0.3,
        fullHpMaxHpBonus: 30,
      }),
      choice("luyenDan", "Thuê luyện đan", [gold(0.2)], {
        kind: "potion",
        potionId: "thietDan",
        count: 1,
      }),
    ],
  ),
  event(
    "homDoBiNguyen",
    "Hòm Đồ Bị Nguyền",
    10,
    "Chiếc hòm quấn đai sắt, khắc chú tối.\nAi mở ra cũng phải trả giá bằng máu.",
    [
      choice("phaAn", "Phá ấn mở hòm", [hp(0.45)], RARE_GEAR),
      choice("thaoDai", "Tháo đai sắt quanh hòm", [hp(0.25)], ENHANCE),
    ],
  ),
  event(
    "anSiTruyenCong",
    "Ẩn Sĩ Truyền Công",
    10,
    "Ẩn sĩ bên vách núi ngỏ ý truyền công.\nLễ vật hay khổ luyện, chọn một đường.",
    [
      choice("baiSu", "Dâng lễ bái sư", [gold(0.55, 240)], LEVEL_UP),
      choice("thienDinh", "Nhập định cùng ẩn sĩ", [hp(0.5)], {
        kind: "randomManual",
      }),
    ],
  ),
  event(
    "khoBauHoangPhe",
    "Kho Báu Hoang Phế",
    15,
    "Mật thất đổ nát còn ánh vàng le lói.\nCàng vào sâu, cạm bẫy càng chết người.",
    [
      choice("xongVao", "Xông vào mật thất", [hp(0.5), gold(0.35)], {
        kind: "gear",
        rarity: "legendary",
        slot: null,
      }),
      choice("nhatNgoai", "Nhặt vàng ngoài sảnh", [hp(0.15)], goldGain(0.55, 74)),
    ],
  ),
];

export const EVENT_SPECS_BY_ID = Object.fromEntries(
  EVENT_SPECS.map((spec) => [spec.id, spec]),
) as Readonly<Record<EventId, EventSpec>>;
