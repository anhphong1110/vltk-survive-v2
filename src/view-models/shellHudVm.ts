export type SessionPhase = "fighting" | "intermission" | "victory" | "defeat";

export interface ShellHudState {
  wave: number;
  waveCount: number;
  phase: SessionPhase;
  paused: boolean;
  autoAim: boolean;
  hp: number;
  maxHp: number;
  enemiesRemaining: number;
  fps: number;
  drawCalls: number;
}

export function createShellHudState(): ShellHudState {
  return {
    wave: 1,
    waveCount: 1,
    phase: "fighting",
    paused: false,
    autoAim: false,
    hp: 0,
    maxHp: 0,
    enemiesRemaining: 0,
    fps: 0,
    drawCalls: 0,
  };
}
