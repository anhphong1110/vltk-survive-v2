# Assets and licenses

No Suno or ElevenLabs file (free or paid) is used or shipped. The game ships no
recorded or downloaded audio: every sound is synthesised at run time by project
code (WebAudio playback of procedurally generated sample buffers).

The in-game "Ghi công" screen reads `src/ui/screens/credits.ts`, which must list
the same titles and sources as these tables.

## Audio

| Title | Author | License | Source | Notes |
| --- | --- | --- | --- | --- |
| Bộ hiệu ứng âm thanh | Dự án Wuxia Man – Độc Hiệp | Tự tạo, thuộc sở hữu dự án | `src/audio/sfxSynth.ts` | 17 SFX: `telegraph`, `bossPhase`, `lowHp`, `shieldBreak`, `heroDied`, `levelUp`, `dropCommon`, `dropRare`, `dropLegendary`, `shopBuy`, `forgeEnhance`, `gemSocket`, `gold`, `uiTest`, `crit`, `kill`, `hit` |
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
| Mô hình Trương Cổ | Tripo AI (dự án tạo) | Theo điều khoản tài khoản Tripo | `public/assets/models/h1-hero.glb` | Hero H1, see `tripo-zone1-sample.md` |
| Mô hình Nỏ Trúc | Tripo AI (dự án tạo) | Theo điều khoản tài khoản Tripo | `public/assets/models/z1-e03-mob.glb` | Mob E03, see `tripo-zone1-sample.md` |
| Mô hình bụi trúc | Tripo AI (dự án tạo) | Theo điều khoản tài khoản Tripo | `public/assets/models/z1-bamboo.glb` | Zone 1 prop, see `tripo-zone1-sample.md` |
