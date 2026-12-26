export const HOLD_MS = 400;
export const HOLD_SLOP_PX = 8;
export const SWIPE_CLOSE_PX = 64;

export function isCloseSwipe(dx: number, dy: number): boolean {
  if (Math.abs(dx) > Math.abs(dy)) return Math.abs(dx) >= SWIPE_CLOSE_PX;
  return dy >= SWIPE_CLOSE_PX;
}

export function closesSheet(
  dx: number,
  dy: number,
  fromHeader: boolean,
  scrollTop: number,
): boolean {
  if (!isCloseSwipe(dx, dy)) return false;
  return fromHeader || (scrollTop <= 0 && dy > Math.abs(dx));
}

export class HoldPress {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private held = false;
  private x = 0;
  private y = 0;

  constructor(private readonly onHold: () => void) {}

  down(x: number, y: number): void {
    this.cancel();
    this.held = false;
    this.x = x;
    this.y = y;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.held = true;
      this.onHold();
    }, HOLD_MS);
  }

  move(x: number, y: number): void {
    if (Math.hypot(x - this.x, y - this.y) > HOLD_SLOP_PX) this.cancel();
  }

  cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  consumeClick(): boolean {
    const { held } = this;
    this.held = false;
    return held;
  }
}
