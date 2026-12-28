import type { SettingsSave } from "../contracts/storage.ts";

export const SFX_IDS = [
  "telegraph",
  "bossPhase",
  "lowHp",
  "shieldBreak",
  "heroDied",
  "levelUp",
  "dropCommon",
  "dropRare",
  "dropLegendary",
  "shopBuy",
  "forgeEnhance",
  "gemSocket",
  "gold",
  "uiTest",
  "waveStart",
  "crit",
  "kill",
  "hit",
] as const;
export type SfxId = (typeof SFX_IDS)[number];
export type SfxTier = 1 | 2 | 3;

export const ZONE_TRACKS = ["zone1", "zone2", "zone3", "zone4"] as const;
export const MUSIC_TRACK_IDS = [...ZONE_TRACKS, "boss"] as const;
export type MusicTrackId = (typeof MUSIC_TRACK_IDS)[number];

export type AudioSettings = Pick<
  SettingsSave,
  "masterVolume" | "musicVolume" | "sfxVolume" | "muted"
>;

export interface AudioPort {
  applySettings(settings: AudioSettings): void;
  play(id: SfxId): void;
  setMusic(
    track: MusicTrackId,
    climax: boolean,
    intermission: boolean,
  ): void;
  dispose(): void;
}
