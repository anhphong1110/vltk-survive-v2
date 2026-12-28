# VFX spec (T26)

The GDD (`GDD-source-of-truth.md` v1.2) wins over this document. Code lives in `src/render/`; distances are in su.

## Element palettes

| Element | Primary | Core | Trail | Edge | Shape | Lifetime band |
|---|---|---|---|---|---|---|
| kim | `#FCE39A` | `#FFF9DD` | `#CEAE62` | `#382D16` | diamond | 180–320 ms |
| moc | `#82E6A3` | `#DAFFCF` | `#409A70` | `#103725` | leaf | 250–450 ms |
| thuy | `#80DCFF` | `#E0FAFF` | `#478FC4` | `#102B45` | drop | 240–420 ms |
| hoa | `#FF946F` | `#FFE4A3` | `#D25943` | `#481D21` | flame | 200–380 ms |
| tho | `#D4B0FF` | `#F6EAFF` | `#9571C1` | `#302043` | bolt | 160–340 ms |

Shared colours: ink `#101820`, paper `#F0E7D3`. `#FF1F5A` is reserved for hostile attacks.

## Skill VFX

`SkillVfxSpec` lives in `vfx/skillVfxCatalog.ts`. Radius is the gameplay hitbox, listed as base / variant a / variant b.

| Skill | Element | Kind | Layers | ms | Radius | Reduced motion | Drawn as |
|---|---|---|---|---|---|---|---|
| `lienLoi` | tho | projectile | 2 | 160 | – | fadeOnly | chain links |
| `loiTrong` | tho | aoe | 2 | 320 | 110 / 165 / 90 | staticRing | hero ring |
| `tranPhu` | tho | ground | 2 | 340 | 85 / 110 / 85 | staticRing | player field |
| `thienTeTanLoi` | tho | aoe | 2 | 240 | 50 / 58 / 50 | staticRing | hero ring |
| `loiKiemTran` | tho | projectile | 2 | 200 | 28 / 32 / 28 | fadeOnly | projectiles |
| `lietDiaChan` | tho | aoe | 2 | 300 | 190 / 220 / 260 | staticRing | hero ring |
| `hoTheLoiCuong` | tho | buff | 2 | 340 | 85 | fadeOnly | hero ring |
| `danLoiQuyNguyen` | tho | buff | 2 | 300 | – | fadeOnly | none |
| `hoaTienLienChau` | hoa | projectile | 2 | 200 | 14 / 16 / 14 | fadeOnly | projectiles |
| `phiDaoHoiToan` | hoa | projectile | 2 | 260 | 20 / 20 / 26 | fadeOnly | projectiles |
| `viemBocTram` | hoa | aoe | 2 | 240 | 55 / 70 / 50 | staticRing | hero ring |
| `hoaVuManThien` | hoa | ground | 3 | 380 | 120 / 140 / 58 | staticRing | player field |
| `xichViemXung` | hoa | aoe | 3 | 300 | 26 / 34 / 26 (dash half width) | staticRing | hero ring |
| `phuongHoangNietBan` | hoa | aoe | 3 | 380 | 58 / 130 / 58 | staticRing | hero ring |
| `phanThanQuyet` | hoa | buff | 2 | 360 | 120 | fadeOnly | hero ring |
| `nhienHuyetCong` | hoa | buff | 2 | 320 | – | fadeOnly | none |

- Skill rings are at 100% radius from the first frame and only fade.
- Ground skills get no hero ring: the player field already marks the zone at its world target.
- `skillPhaseStarted` carries the hero position, the resolved target, the radius scale and the cone angle and range.
  - Strike skills (`thienTeTanLoi`, `viemBocTram`, `phuongHoangNietBan`) draw their ring at the first impact point. Later strikes of the same cast get no extra ring.
  - Every other ring stays on the hero. Ring radius is multiplied by the radius scale.
  - `lietDiaChan` draws a sector with the sim's facing, half angle and range instead of a full ring.

## Combat cues

| Cue | Look | Size | Lifetime |
|---|---|---|---|
| Hit | element ring, grows | 26 | 180 ms |
| Crit | spiked ring, grows | 41.6 | 260 ms |
| Kill | two-layer kim ring, grows | 44 | 320 ms |
| Hero damaged / dash | hoa / thuy ring | 40 / 32 | 320 ms |
| `shieldBreak` | broken kim ring + static pulse | 56 + **110** | 360 + 400 ms |
| M30 element swap (`voDienTongSu`) | double ring in the new element, follows the boss | 3 × boss radius | **1.6 s** |
| Chain (`lienLoi`) | tho strip from hero through each target | per jump | 160 ms |
| `lienKet` tether | hostile strip between linked elites | up to **260** | while linked |

- Graphics quality: `low` hides hit and kill bursts but keeps crit; `high` scales hit, crit and kill radius ×1.25 and lifetime ×1.4.
- Status glyphs: paper on an ink disc above the enemy, at most two, in priority order: stunned (three stars), shielded (shield), armored (hollow shield, `hoGiap` without a shield), burning (flame), bleeding (two drops), slowed (two chevrons).
- Pickup floor markers: xp is a teal `#4DE3C1` single circle; gold is a `#FFCF3F` double square. Both have ink outlines.
- Gear drop markers (`gear` pickup kind, coloured by `PickupBuffer.rarityIndex`): common `#B7C4CC` disc, uncommon `#73B9FF` two beads, rare `#FFD05B` five-point star, legendary `#E0A0FF` square seal. All have ink outlines. The sim does not drop gear on the floor yet.

## Layering and budgets

Opaque geometry draws first, then transparent layers by `renderOrder`.

| Layer | Pass | `renderOrder` | Stencil bit |
|---|---|---|---|
| Blob shadows | transparent | 1 | 2 |
| Bursts | transparent | 2 | 4 |
| Player fields | transparent | 3 | 4 |
| Chain links | transparent | 3.2 | 4 |
| Skill flipbooks | transparent | 3.5 | 4 |
| Hostile telegraph outlines, telegraphs and fields | transparent | 4 | 1 |

- Overdraw **≤ 3** blends per pixel: each stencil bit blends once per pixel, and bursts, player fields, chain links and flipbooks share one bit.
- Every player layer draws before the hostile layers, so hostile telegraphs stay on top.
- At `renderOrder` 4 the outline batch is created first so its rim draws before the fill.
- Draw calls **≤ 100**: every VFX family is one instanced batch (one per pickup marker shape).
- Pools: 48 bursts, 8 priority cues (shield break, pulse, swap), 32 chain links. No allocation per frame.

## Reduced motion

Active when `reducedMotion` is on or graphics quality is `low`.

- Every burst and chain is capped at **1 layer** and **≤ 250 ms**, including the M30 swap cue.
- Bursts stop growing: they use `staticRing` or `fadeOnly`.
- Enemy flashing and pickup hover and spin are off.
