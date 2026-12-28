# Technical Decision: 2.5D Sprite Billboard Render Pipeline (Trúc Lâm Sample)

- **Branch:** `sample/25d-truc-lam` (sample only, not merged into `develop`).
- **Specs:** `/workspace/vltk-design/spec-render-25d-sprite.md` + 5 mandatory gameplay fixes in `/workspace/vltk-design/review-render-25d-system.md`.
- **Principle:** Keep `src/contracts`, `src/data`, `src/rules`, `src/sim`, `src/view-models`, and all 1,505+ tests intact; replace the 3D placeholder meshes in `src/render` with a VLTK1-inspired 2.5D hand-painted wuxia sprite pipeline.

## 1. Camera, Units & Upright Billboard (MUST #1)
- Keep `IsometricCamera` (`PerspectiveCamera`, FOV 30°, pitch 50°, yaw 45°) unchanged so `screenToGround` and `screenDirectionToGround` stay exact.
- Authoring scale: `64 px = 1 wu` (`1 wu = 50 su`, `1 px = 0.78125 su`).
- **Y-axis upright billboard only:** Sprite quads stay strictly vertical on the `XZ` plane and rotate around `+Y` to face the camera's horizontal yaw (`45°`). Camera-facing tilt is forbidden because at 50° pitch it shifts the torso 25–40 su off the ground hurtbox.
- **Foot pivot:** Quad geometry is shifted along `+Y` so local `(0, 0, 0)` sits at UV `(0.5, 0.12)`, locking every sprite's feet to sim `(x, 0, z)`.
- **Hero:** 128×128 px frame, rendered height `1.75 wu`. **Swarm mobs:** 96×96 px frame, rendered height `1.35–1.50 wu`. **Elite:** max scale `1.15×`. **Split mobs (`phanTach`):** scaled `0.75×` with elite outline and gold ring disabled.

## 2. 8-Direction Sprite Atlas & InstancedMesh (MUST #5)
- Draw 5 directions (`N, NE, E, SE, S`) and mirror `NW, W, SW` in the vertex/UV shader via an instance `flipX` sign in `instanceUvRect` (`vec4(u0, v0, uW, vH)` with negative `uW` or explicit `flipX`, never `scale.x = -1`) so face culling stays intact and per-frame JS allocations remain zero.
- Animation rows: `idle` (4f @ 6fps, loop), `run` (6f @ 10fps, loop), `attack` (6f @ 12fps), `hit` (2f @ 12fps), `die` (5f @ 10fps).
- Alpha-tested body pass (`if (tex.a < 0.5) discard;`, `depthWrite: true`) gives automatic GPU Z-sorting across 60+ mobs with zero CPU sort.
- Sample atlases (WebP q90, `<= 2048²`, padding 2 px, extrude 1 px):
  - `public/assets/sprites/hero_huyenLoi.webp` + `.json`
  - `public/assets/sprites/mobs_z1.webp` + `.json` (`cuocPhi`, `noTruc`)
  - `public/assets/sprites/props_z1.webp` + `.json`
  - `public/assets/ground/truc_lam_tile.webp`, `truc_lam_tile_alt.webp`, `truc_lam_decals.webp`
  - `public/assets/vfx/eteru_tho_flipbook.webp` + `.json` (4×4 grid × 4 skills)
- Fallback: When WebGL texture loading is unavailable (unit tests / headless without assets), shaders render clean fallback silhouettes so all unit tests stay green without network or DOM image decoding.

## 3. Foot Rings, Shadows & Outlines (MUST #1, #4)
- Extend `BlobShadowBatch` with `instanceRingStyle` (`0 = swarm shadow only`, `1 = hero paper-ink ring`, `2 = elite dashed gold #FFD05B`, `3 = boss double octagonal #FFF6DA`). Ring radius equals exact hitbox radius (`HERO_RADIUS_SU / 50 = 0.28 wu`, mob `radiusSu / 50`, within `±5%`).
- 4-tap neighbor-alpha outline in fragment shader activates only when `flags` marks Elite (`1.5 px #FFD05B`) or Boss (`2 px #FFF6DA`, M30 element swap reactive). Swarm mobs use baked `#101820` ink outlines (0 extra taps).
- Affix glyphs (max 2) anchored at `y = spriteHeight + 0.25 wu` above elite head without overlapping the mini HP bar.

## 4. Crowd Readability & Occlusion Dither (MUST #2)
- Both `ArenaPropsBatch` and `EnemyBatch` receive `uHeroPos`.
- When a prop (`< 2.0 wu` horizontal) or mob (`< 1.0 wu` horizontal) stands in front of the hero along the camera ray (`(pos.x + pos.z) > (hero.x + hero.z)`), a 4×4 Bayer dither discards 60% of pixels (~40% visible) while keeping `depthWrite: true`.

## 5. Telegraphs, Enemy Bullets & Layer Stack (MUST #3, #5)
- Strict renderOrder from bottom to top:
  1. Ground tile shader + ground decal `InstancedMesh` (2 DC)
  2. `BlobShadowBatch` with foot rings + enemy bullet ground shadow dots (1 DC)
  3. Player ground fields (`fill <= 0.35`, `border <= 0.55`) (1 DC)
  4. Hostile telegraph ground fill (1 DC)
  5. Alpha-tested 2.5D sprites: Hero (1 DC), Mobs (1–2 DC), Props (1 DC)
  6. Hostile telegraph crisp 2 px `#FF1F5A` outer outline + `TelegraphBuffer.progress` ring (`depthTest: false`, `opacity: 0.70`, sharp flash `>= 0.95`) (1 DC)
  7. Enemy projectiles `#FF1F5A` with `#101820` ink border at `y = 0.6 wu` above sprites (`depthTest: false` or high renderOrder) + ground shadow dot at `(x, 0, z)` (1 DC)
  8. Eteru VFX flipbooks (`VfxFlipbookBatch`, `opacity <= 0.65`, `<= 380 ms`) + procedural jagged `LinkBatch` ribbon (`0.42 wu`) (2 DC)
  9. Pickups, status glyphs & affix markers (6 DC)
- Total draw calls: **18–22 DC** (hard cap `<= 28 DC`).

## 6. Ground, Props & Lighting
- Enable `ACESFilmicToneMapping` (`toneMappingExposure = 1.05`) in `canvasEngine.ts`.
- Replace checkerboard in `arena.ts` with `arenaGround.ts` procedural noise-blended dual-tile shader (`#1B302D/#2D4238/#3B5041`) + `InstancedMesh` decals + `Fog` (`#91AD9C`, edge fade).
- Place Trúc Lâm bamboo clusters, mossy boulders, and bamboo archway billboards outside `±24.5 wu` (keeping `±23.5 wu` playable arena clear).

## 7. Eteru VFX & Provenance
- Flipbooks for Huyền Lôi skills (`loiTrong`, `thienTeTanLoi`, `tranPhu`, `lienLoi` hit) are baked from `Eteru-ThreeJS-VFX` (Apache-2.0, SunneV) via its Three.js renderer in headless Chrome and graded to the yellow-gold thunder `tho` palette (core `#FFFDF0`, glow `#FFE27A` to `#F2B33D`, edge `#E8832A`).
- JXDocs is the visual base reference for skill colour, shape and timing; none of its assets are copied or traced.
- Thunder staging follows the JXDocs Côn Lôn references in yellow-gold: a tall upright strike (`lienLoi` hit, `thienTeTanLoi`, `loiTrong` cast; 1:2.2), then a wider ground burst (`loiTrong` sheet) 70 ms later, the whole sequence ending within 380 ms. `tranPhu` is a single wide ground impact. Both stages share one `InstancedMesh` (no extra draw call). Reduced motion drops the follow-up and shows one still frame for 240 ms.
- Eteru `NOTICE` is copied to `assets-provenance/ETERU-NOTICE.txt`, Eteru is credited in `src/ui/screens/credits.ts`, and no ElevenLabs audio is used.
- Every generated sprite and texture is logged in `assets-provenance/25d-truc-lam-sample.md`.
