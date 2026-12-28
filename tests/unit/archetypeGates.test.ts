import { describe, expect, test } from "vitest";
import {
  POWER_PROFILES,
  SECTS,
  TOTAL_WAVES,
  type PowerProfile,
  type SectId,
} from "../../src/contracts/index.ts";
import {
  evaluateArchetypeGates,
  type ArchetypeRun,
} from "../balance/archetypes/gates.ts";
import {
  ARCHETYPE_IDS,
  MISBUILD_ARCHETYPE_IDS,
  type ArchetypeId,
} from "../balance/archetypes/policies.ts";
import type { WaveStatus } from "../balance/types.ts";

const SEEDS = [1, 2, 3];
const SECT_IDS: readonly SectId[] = SECTS;
const STANDARD_SECONDS = 100;
const MISBUILD_SECONDS = 115;

interface Stage {
  readonly archetype: ArchetypeId;
  readonly sectId: SectId;
  readonly profile: PowerProfile;
  readonly seed: number;
  readonly wave: number;
}

interface Override {
  readonly clearSeconds?: number;
  readonly status?: WaveStatus;
}

function baseSeconds(archetype: ArchetypeId): number {
  const misbuilds: readonly ArchetypeId[] = MISBUILD_ARCHETYPE_IDS;
  return misbuilds.includes(archetype) ? MISBUILD_SECONDS : STANDARD_SECONDS;
}

function campaigns(
  override: (stage: Stage) => Override = () => ({}),
): ArchetypeRun[] {
  return ARCHETYPE_IDS.flatMap((archetype) =>
    SECT_IDS.flatMap((sectId) =>
      POWER_PROFILES.flatMap((profile) =>
        SEEDS.map((seed) => ({
          archetype,
          sectId,
          profile,
          seed,
          loadouts: [],
          economy: {
            goldEarned: 0,
            goldSpent: 0,
            bonusGold: 0,
            sinks: {} as ArchetypeRun["economy"]["sinks"],
          },
          waves: Array.from({ length: TOTAL_WAVES }, (_, index) => ({
            wave: index + 1,
            status: "cleared" as const,
            clearSeconds: baseSeconds(archetype),
            hpRatio: 1,
            goldCollected: 0,
            goldSpent: 0,
            goldUsable: 0,
            ...override({
              archetype,
              sectId,
              profile,
              seed,
              wave: index + 1,
            }),
          })),
        })),
      ),
    ),
  );
}

function failedGates(runs: readonly ArchetypeRun[]): string[] {
  return evaluateArchetypeGates(runs, SECT_IDS)
    .filter((gate) => !gate.pass)
    .map((gate) => gate.name);
}

const isBossFocus = (stage: Stage): boolean =>
  stage.archetype === "boss-focus" && stage.sectId === "lietHoa";

describe("archetype balance gates", () => {
  test("passes healthy campaigns", () => {
    expect(failedGates(campaigns())).toEqual([]);
  });

  test("judges a stage by its median over seeds", () => {
    const slowSeeds = (count: number) =>
      campaigns((stage) =>
        isBossFocus(stage) && stage.wave === 5 && stage.seed <= count
          ? { clearSeconds: 200 }
          : {},
      );

    expect(failedGates(slowSeeds(1))).toEqual([]);
    expect(failedGates(slowSeeds(2))).toEqual([
      "boss-focus lietHoa p25+p50 stage medians over seeds",
      "boss-focus lietHoa slowest p25 stage median",
    ]);
  });

  test("leaves p90 clear times ungated but not p90 deaths", () => {
    const fastHighGear = campaigns((stage) =>
      isBossFocus(stage) && stage.profile === "p90"
        ? { clearSeconds: 30 }
        : {},
    );
    const oneDeath = campaigns((stage) =>
      isBossFocus(stage) &&
      stage.profile === "p90" &&
      stage.seed === 1 &&
      stage.wave === 1
        ? { status: "defeated" }
        : {},
    );

    expect(failedGates(fastHighGear)).toEqual([]);
    expect(failedGates(oneDeath)).toEqual([
      "boss-focus lietHoa deaths/failed stages (all profiles)",
    ]);
  });

  test("rejects a dominant archetype", () => {
    const runs = campaigns((stage) =>
      stage.archetype === "swarm-focus" ? { clearSeconds: 85 } : {},
    );

    expect(failedGates(runs)).toEqual(
      SECT_IDS.map((sect) => `Fastest standard archetype lead ${sect}`),
    );
  });

  test.each([105, 130])(
    "rejects a misbuild clearing stages in %is",
    (clearSeconds) => {
      const runs = campaigns((stage) =>
        stage.archetype === "misbuild-tank" ? { clearSeconds } : {},
      );

      expect(failedGates(runs)).toEqual(
        SECT_IDS.map(
          (sect) =>
            `misbuild-tank ${sect} slower than balanced-meta ` +
            "(p50 whole-run median)",
        ),
      );
    },
  );
});
