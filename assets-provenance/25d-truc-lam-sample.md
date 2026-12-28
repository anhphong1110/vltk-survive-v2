# 2.5D Sprite Render Sample (Zone 1: Trúc Lâm) — Asset Provenance

All assets in this sample are original or licensed under Apache-2.0. No Kingsoft / VLTK / JXDocs assets were copied, traced, or extracted.

## Original 2.5D Hand-Painted Wuxia Sprites & Ground Textures
- **Origin:** Generated with Grok Imagine (`GenerateImage`) and post-processed (magenta chroma-key, edge despill, `#101820` ink outline normalization, foot-pivot `(0.5, 0.12)` alignment, 5-direction animation synthesis, and WebP atlas packing) via `build_atlases.py`.
- **License:** Project-owned original sample assets.

| File | Description | Size |
| --- | --- | --- |
| `public/assets/sprites/hero_huyenLoi.webp` + `.json` | Hero `huyenLoi` 5-dir × 23-frame atlas (128×128 cells) | 2048×2048 |
| `public/assets/sprites/mobs_z1.webp` + `.json` | Zone 1 mobs `cuocPhi` + `noTruc` 5-dir × 23-frame atlas (96×96 cells) | 2048×2048 |
| `public/assets/sprites/props_z1.webp` + `.json` | Trúc Lâm billboard props (bamboo cluster, mossy boulder, lantern post, fern) | 1024×1024 |
| `public/assets/ground/truc_lam_tile.webp` | Seamless Trúc Lâm mossy earth & fallen bamboo leaf ground tile | 512×512 |
| `public/assets/ground/truc_lam_tile_alt.webp` | Darker mossy variant ground tile for low-frequency noise blending | 512×512 |
| `public/assets/ground/truc_lam_decals.webp` + `.json` | Trúc Lâm ground decals (flagstones, bamboo leaves, moss roots, ink seal) | 1024×1024 |

## Eteru ThreeJS VFX Flipbooks (Apache-2.0)
- **Origin:** Baked from [Eteru-ThreeJS-VFX](https://github.com/sunnev/Eteru-ThreeJS-VFX) by SunneV (Apache License 2.0) via its Three.js renderer in headless Chrome and color-graded to Huyền Lôi's yellow-gold thunder `tho` palette (`#FFFCE8 / #FFE27A / #F2B33D / #D97828`).
- **Visual reference:** JXDocs is the visual base reference for skill color, shape and timing. No JXDocs assets are copied or traced.
- **Notice:** Upstream `NOTICE` preserved at `assets-provenance/ETERU-NOTICE.txt`. Credited in `src/ui/screens/credits.ts`.
- **Audio:** Zero audio files from Eteru (no ElevenLabs / Stability audio used).

| File | Eteru Presets Used | Size |
| --- | --- | --- |
| `public/assets/vfx/eteru_tho_flipbook.webp` + `.json` | `#501` Lightning Strike (`lienLoi`), `#4785` Summit Thunderstorm (`loiTrong`), `#4561` Judgment from Heaven (`thienTeTanLoi`), `#518` Charged Puddle (`tranPhu`) | 2048×2048 (4 × 4×4 grids) |
