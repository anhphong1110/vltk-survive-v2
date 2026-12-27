export const CREDIT_AUTHOR = "Dự án Wuxia Man – Độc Hiệp";
export const CREDIT_LICENSE = "Tự tạo, thuộc sở hữu dự án";

export interface CreditEntry {
  readonly title: string;
  readonly author: string;
  readonly license: string;
  readonly source: string;
  readonly note: string;
}

export interface CreditSection {
  readonly heading: string;
  readonly entries: readonly CreditEntry[];
}

function own(title: string, source: string, note: string): CreditEntry {
  return {
    title,
    author: CREDIT_AUTHOR,
    license: CREDIT_LICENSE,
    source,
    note,
  };
}

function tripo(title: string, source: string, note: string): CreditEntry {
  return {
    title,
    author: "Tripo AI (dự án tạo)",
    license: "Theo điều khoản tài khoản Tripo",
    source,
    note,
  };
}

export const CREDIT_SECTIONS: readonly CreditSection[] = [
  {
    heading: "Âm thanh",
    entries: [
      own(
        "Bộ hiệu ứng âm thanh",
        "src/audio/sfxSynth.ts",
        "17 hiệu ứng tổng hợp bằng mã",
      ),
      own(
        "Nhạc vùng 1",
        "src/audio/musicScores.ts (zone1)",
        "Vòng lặp ngũ cung cho ải 1–7 và màn hình chính",
      ),
      own(
        "Nhạc vùng 2",
        "src/audio/musicScores.ts (zone2)",
        "Vòng lặp ngũ cung cho ải 8–15",
      ),
      own(
        "Nhạc vùng 3",
        "src/audio/musicScores.ts (zone3)",
        "Vòng lặp ngũ cung cho ải 16–23",
      ),
      own(
        "Nhạc vùng 4",
        "src/audio/musicScores.ts (zone4)",
        "Vòng lặp ngũ cung cho ải 24–30",
      ),
      own(
        "Nhạc trùm",
        "src/audio/musicScores.ts (boss)",
        "Vòng lặp trận trùm, thêm lớp cao trào từ pha 2",
      ),
    ],
  },
  {
    heading: "Hình ảnh",
    entries: [
      own(
        "Tranh núi màn hình chính",
        "src/ui/screens/TitleArt.tsx",
        "SVG vẽ tay bằng mã",
      ),
      own(
        "Biểu tượng giao diện",
        "src/ui/components/icons.tsx, gearIcons.tsx, nodeIcons.tsx",
        "SVG viết trực tiếp trong mã",
      ),
      own(
        "Hình khối và hiệu ứng trận đấu",
        "src/render/",
        "Hình học và shader dựng bằng mã",
      ),
      tripo(
        "Mô hình Trương Cổ",
        "public/assets/models/h1-hero.glb",
        "Mô hình 3D của hiệp khách",
      ),
      tripo(
        "Mô hình Nỏ Trúc",
        "public/assets/models/z1-e03-mob.glb",
        "Mô hình 3D của lính nỏ vùng 1",
      ),
      tripo(
        "Mô hình bụi trúc",
        "public/assets/models/z1-bamboo.glb",
        "Cảnh trí vùng 1",
      ),
    ],
  },
];
