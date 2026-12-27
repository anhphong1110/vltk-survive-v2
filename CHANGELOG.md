# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Zone 1 visual sample: 3D models for the hero, the Nỏ Trúc crossbowman and bamboo clumps, loaded on demand with the placeholder shapes as fallback, and a dark-green ground for waves 1–7.

### Changed

- Economy tune: route and event bonus gold is capped at 650g in the worst case; potion caps drop to 12 with steeper prices.
- Reforge and element changes are cheaper; Reforge rolls in the top 70% of the range and never repeats the current stat.
- Fork branch display order now varies deterministically by seed via the `route` RNG stream.

## [2.0.0-rc.1] - 2026-12-27

First release candidate of v2.0, covering milestones M1 and M2.

### Added

- 3D engine on Three.js with instanced combat: up to 80 active enemies and zero-allocation hot paths.
- Two playable schools, Huyền Lôi Tông and Liệt Hỏa Đường, with 16 skills and 24 Lv4 variants.
- 30 stages across 4 zones with 12 mobs, 8 elite affixes and 6 multi-phase bosses.
- Five Elements 5-slot Gear Ring, Shop, Forge, Reforge and Legendary gear.
- Forked Path Map, 9 events, rest stops and an anti-reroll save system with 6 RNG streams.
- Five Elements VFX, procedural WebAudio SFX and music, and a Credits screen.
- Mobile touch layout for 360px and 640px screens, and Standard Gamepad support with auto-pause and ±15° aim assist.
- Results screen, meta Codex and run history.
- Automated balance, economy and power-creep audit, release QA gates and a GitHub Pages deploy workflow.
