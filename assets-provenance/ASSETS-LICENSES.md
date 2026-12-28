# Assets and licenses

No Suno or ElevenLabs file (free or paid) is used or shipped. The game ships no
recorded or downloaded audio: every sound is synthesised at run time by project
code (WebAudio playback of procedurally generated sample buffers).

The in-game "Ghi công" screen reads `src/ui/screens/credits.ts`, which must list
the same titles and sources as these tables.

## Audio

| Title | Author | License | Source | Notes |
| --- | --- | --- | --- | --- |
| Bộ hiệu ứng âm thanh | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/audio/sfxSynth.ts` | 18 SFX: `telegraph`, `bossPhase`, `lowHp`, `shieldBreak`, `heroDied`, `levelUp`, `dropCommon`, `dropRare`, `dropLegendary`, `shopBuy`, `forgeEnhance`, `gemSocket`, `gold`, `uiTest`, `waveStart`, `crit`, `kill`, `hit` |
| Nhạc vùng 1 | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/audio/musicScores.ts (zone1)` | Original pentatonic loop, waves 1–7 and title |
| Nhạc vùng 2 | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/audio/musicScores.ts (zone2)` | Original pentatonic loop, waves 8–15 |
| Nhạc vùng 3 | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/audio/musicScores.ts (zone3)` | Original pentatonic loop, waves 16–23 |
| Nhạc vùng 4 | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/audio/musicScores.ts (zone4)` | Original pentatonic loop, waves 24–30 |
| Nhạc trùm | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/audio/musicScores.ts (boss)` | Original pentatonic loop with a climax layer from boss phase 2 |

## Visual

| Title | Author | License | Source | Notes |
| --- | --- | --- | --- | --- |
| Tranh núi màn hình chính | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/ui/screens/TitleArt.tsx` | Inline SVG, see `ui-title-art.md` |
| Biểu tượng giao diện | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/ui/components/icons.tsx, gearIcons.tsx, nodeIcons.tsx` | Inline SVG written in project code |
| Hình khối và hiệu ứng trận đấu | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/render/` | Geometry and shaders built in code |
| Sprite 2.5D và nền Trúc Lâm | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `public/assets/sprites/` | Includes `public/assets/ground/`, see `25d-truc-lam-sample.md` |
| Eteru ThreeJS VFX | SunneV | Apache-2.0 | `public/assets/vfx/eteru_tho_flipbook.webp` | Baked flipbooks, see `25d-truc-lam-sample.md` and `ETERU-NOTICE.txt` |
