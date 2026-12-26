# AGENTS.md

- Do not write comments. Code should be self-explanatory: name things for what they are and keep functions small enough that prose is not needed.
- Comments are for exceptions only — a constraint the code cannot express. When one is truly needed, write a short sentence, never a paragraph. Comments go out of date; code does not.
- Keep the code base in good shape. Max 500 lines per file.
- Organise `src/` into folders by area. A flat directory of dozens of files is not a structure.
- Testing: you can load a browser to verify the game load properly, but never try to do an end-to-end testing with screenshots (you are very unreliable with visual testing). Don't try to take screenshots of the game, no need to mention in your response that you skipped testing.

## Source of truth

- `docs/GDD-source-of-truth.md` (v1.2) wins over any other document.
- `docs/rework-plan.md` defines the tickets and their dependencies. Stay within the files of your ticket.

## Stack

- TypeScript (`strict: true`), Vite, Vitest, Preact, Three.js.
- NO Phaser. NO Suno or ElevenLabs, free or paid; audio is CC0, public domain or self-made.
- Record asset origins and licenses in `assets-provenance/`.

## Architecture

- Layers: `src/{contracts,data,rules,sim,view-models,render,ui,audio,save,debug}/`.
- `contracts`, `data`, `rules`, `sim`, `view-models` and `save` cannot import `three` or DOM code, including `render`, `ui`, `audio` and `debug`. `save` receives a `StorageAdapter` by injection.
- `dependency-cruiser` enforces the imports and `tsconfig.core.json` rejects DOM globals in those layers.
- ESLint `max-lines` is 500 for `src/` and `tests/`.

## Combat performance

- Zero allocation in combat hot paths: reuse pools, scratch buffers and typed arrays.
- `MAX_ACTIVE_ENEMIES = 80` on every platform.

## Commands

- `npm run dev` starts the game.
- `npm run verify` must pass with no errors or warnings before a ticket is done.

## Git worktree workflow

- Each parallel ticket uses its own worktree and branch: `git worktree add ../<TICKET> -b ticket/<TICKET>-<slug>`.
- Run `npm ci` in a new worktree.
- Never switch branches inside another ticket's worktree.
- Change dependencies only when the ticket requires it, to avoid lockfile conflicts.
