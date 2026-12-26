import { MAX_ACTIVE_ENEMIES } from "../contracts/constants.ts";
import type { SectId } from "../contracts/skills.ts";
import type { PerfStats } from "../render/perf/perfMonitor.ts";
import type { WaveSession } from "../render/loop/waveSession.ts";

export const SECT_LABELS: Readonly<Record<SectId, string>> = {
  huyenLoi: "Huyền Lôi Tông",
  lietHoa: "Liệt Hỏa Đường",
};

export type TelemetryRow = readonly [label: string, value: string];

export function formatTelemetry(
  session: WaveSession,
  perf: Readonly<PerfStats>,
  overlayDrawCalls: number,
): TelemetryRow[] {
  const world = session.sim.snapshot;
  const { hero } = world;
  const gameDrawCalls = Math.max(0, perf.drawCalls - overlayDrawCalls);
  return [
    ["FPS (TB)", perf.averageFps.toFixed(1)],
    ["Frame p95", `${perf.p95FrameMs.toFixed(1)} ms`],
    ["Draw calls", `${gameDrawCalls} (+${overlayDrawCalls} dbg)`],
    ["Tam giác", `${perf.triangles}`],
    ["Quái", `${world.enemies.count}/${MAX_ACTIVE_ENEMIES}`],
    ["Đạn", `${world.projectiles.count}`],
    ["Vật phẩm", `${world.pickups.count}`],
    ["Vùng AoE", `${world.fields.count}`],
    ["Telegraph", `${world.telegraphs.count}`],
    ["Tick / giờ màn", `${world.tick} / ${world.elapsedSeconds.toFixed(1)}s`],
    ["Vị trí (SU)", `${hero.x.toFixed(0)}, ${hero.z.toFixed(0)}`],
    ["Máu", `${Math.ceil(hero.hp)}/${Math.round(hero.maxHp)}`],
    ["Phái", SECT_LABELS[session.sectId]],
    ["Màn", `${session.wave}/${session.waveCount} (${session.phase})`],
  ];
}
