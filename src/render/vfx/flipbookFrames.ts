export interface FlipbookSheet {
  readonly u0: number;
  readonly v0: number;
  readonly uW: number;
  readonly vH: number;
  readonly cols: number;
  readonly rows: number;
  readonly frames: number;
}

export const FLIPBOOK_SKILLS = [
  "lienLoi",
  "loiTrong",
  "thienTeTanLoi",
  "tranPhu",
] as const;

export type FlipbookSkill = (typeof FLIPBOOK_SKILLS)[number];

export interface FlipbookShape {
  readonly width: number;
  readonly height: number;
  readonly lift: number;
}

const UPRIGHT_BOLT: FlipbookShape = { width: 0.7, height: 1.54, lift: 0.45 };
const GROUND_IMPACT: FlipbookShape = { width: 1.25, height: 0.7, lift: 0.2 };

export const FLIPBOOK_SHAPES: Readonly<Record<FlipbookSkill, FlipbookShape>> = {
  lienLoi: UPRIGHT_BOLT,
  loiTrong: GROUND_IMPACT,
  thienTeTanLoi: UPRIGHT_BOLT,
  tranPhu: GROUND_IMPACT,
};

const sheet = (u0: number, v0: number): FlipbookSheet => ({
  u0,
  v0,
  uW: 0.5,
  vH: 0.5,
  cols: 4,
  rows: 4,
  frames: 16,
});

export const DEFAULT_FLIPBOOK_SHEETS: Readonly<
  Record<FlipbookSkill, FlipbookSheet>
> = {
  lienLoi: sheet(0, 0.5),
  loiTrong: sheet(0.5, 0.5),
  thienTeTanLoi: sheet(0, 0),
  tranPhu: sheet(0.5, 0),
};

export function isFlipbookSkill(skillId: string): skillId is FlipbookSkill {
  return (FLIPBOOK_SKILLS as readonly string[]).includes(skillId);
}

export function flipbookFrameAt(
  ageMs: number,
  durationMs: number,
  frames: number,
): number {
  const frame = Math.floor((ageMs / durationMs) * frames);
  return Math.min(frames - 1, Math.max(0, frame));
}

export function flipbookFrameUv(
  { u0, v0, uW, vH, cols, rows }: FlipbookSheet,
  frame: number,
  target: Float32Array,
  offset: number,
): void {
  const width = uW / cols;
  const height = vH / rows;
  const rowFromBottom = rows - 1 - Math.floor(frame / cols);
  target[offset] = u0 + (frame % cols) * width;
  target[offset + 1] = v0 + rowFromBottom * height;
  target[offset + 2] = width;
  target[offset + 3] = height;
}
