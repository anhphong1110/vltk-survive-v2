export const RESUME_GRACE_MS = 1000;

export class ResumeGrace {
  private startMs = Number.NaN;
  private pending = false;

  get active(): boolean {
    return this.pending;
  }

  arm(): void {
    this.pending = true;
    this.startMs = Number.NaN;
  }

  cancel(): void {
    this.pending = false;
  }

  finishes(nowMs: number): boolean {
    if (Number.isNaN(this.startMs)) this.startMs = nowMs;
    if (nowMs - this.startMs < RESUME_GRACE_MS) return false;
    this.pending = false;
    return true;
  }
}
