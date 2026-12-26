import type { BossId, EnemyId } from "../contracts/enemies.ts";
import type { SkillId } from "../contracts/skills.ts";
import type {
  BossDefinition,
  EnemyDefinition,
  SkillDefinition,
} from "./definitions.ts";

export class Registry<Id extends string, Definition extends { readonly id: Id }> {
  private readonly definitions = new Map<Id, Definition>();

  constructor(private readonly label: string) {}

  register(definition: Definition): this {
    if (this.definitions.has(definition.id)) {
      throw new Error(`${this.label} already registered: ${definition.id}`);
    }
    this.definitions.set(definition.id, definition);
    return this;
  }

  has(id: Id): boolean {
    return this.definitions.has(id);
  }

  get(id: Id): Definition {
    const definition = this.definitions.get(id);
    if (definition === undefined) {
      throw new Error(`${this.label} is not registered: ${id}`);
    }
    return definition;
  }

  all(): Definition[] {
    return [...this.definitions.values()];
  }
}

export type SkillRegistry = Registry<SkillId, SkillDefinition>;
export type EnemyRegistry = Registry<EnemyId, EnemyDefinition>;
export type BossRegistry = Registry<BossId, BossDefinition>;

export interface SimContent {
  readonly skills: SkillRegistry;
  readonly enemies: EnemyRegistry;
  readonly bosses: BossRegistry;
}

export function createSkillRegistry(): SkillRegistry {
  return new Registry<SkillId, SkillDefinition>("Skill");
}

export function createEnemyRegistry(): EnemyRegistry {
  return new Registry<EnemyId, EnemyDefinition>("Enemy");
}

export function createBossRegistry(): BossRegistry {
  return new Registry<BossId, BossDefinition>("Boss");
}

export function createSimContent(): SimContent {
  return {
    skills: createSkillRegistry(),
    enemies: createEnemyRegistry(),
    bosses: createBossRegistry(),
  };
}
