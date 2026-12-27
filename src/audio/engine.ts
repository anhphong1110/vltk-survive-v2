import { AudioGraph } from "./audioGraph.ts";
import { SfxMixer } from "./mixer.ts";
import {
  MUSIC_TRACK_IDS,
  type AudioPort,
  type AudioSettings,
  type MusicTrackId,
  type SfxId,
} from "./types.ts";

export interface VisibilitySource extends EventTarget {
  readonly hidden: boolean;
}

export interface WebAudioEngineOptions {
  readonly gestures: EventTarget;
  readonly page: VisibilitySource;
  readonly createContext?: () => AudioContext | null;
  readonly defer?: (task: () => void) => void;
}

const PRELOAD_DELAY_MS = 50;
const GESTURE_EVENTS = [
  "pointerdown",
  "pointerup",
  "keydown",
  "touchstart",
  "touchend",
] as const;

function browserContext(): AudioContext | null {
  return typeof AudioContext === "undefined" ? null : new AudioContext();
}

function ignore(): void {}

function deferToTimer(task: () => void): void {
  setTimeout(task, PRELOAD_DELAY_MS);
}

export class WebAudioEngine implements AudioPort {
  private graph: AudioGraph | null = null;
  private readonly mixer = new SfxMixer();
  private readonly listeners = new AbortController();
  private settings: AudioSettings | null = null;
  private track: MusicTrackId = "zone1";
  private climax = false;
  private intermission = false;
  private unavailable = false;

  constructor(private readonly options: WebAudioEngineOptions) {
    const listen = { capture: true, signal: this.listeners.signal };
    for (const type of GESTURE_EVENTS) {
      options.gestures.addEventListener(type, this.unlock, listen);
    }
    options.page.addEventListener(
      "visibilitychange",
      this.followVisibility,
      listen,
    );
  }

  applySettings(settings: AudioSettings): void {
    this.settings = settings;
    this.graph?.applySettings(settings);
  }

  play(id: SfxId): void {
    const { graph } = this;
    if (this.settings?.muted || graph?.context.state !== "running") return;
    const slot = this.mixer.request(id, graph.context.currentTime * 1000);
    if (slot >= 0) graph.startVoice(slot, id, this.mixer.rate);
  }

  setMusic(
    track: MusicTrackId,
    climax: boolean,
    intermission: boolean,
  ): void {
    this.track = track;
    this.climax = climax;
    this.intermission = intermission;
    this.graph?.music.play(track, climax);
    this.graph?.setIntermission(intermission);
  }

  dispose(): void {
    this.listeners.abort();
    this.unavailable = true;
    this.graph?.stop();
    this.graph?.context.close().catch(ignore);
    this.graph = null;
  }

  private readonly unlock = (): void => {
    if (!this.graph) {
      this.graph = this.createGraph();
      if (this.graph) this.preload(this.graph, 0);
    }
    const context = this.graph?.context;
    if (context && context.state !== "running" && !this.options.page.hidden) {
      context.resume().catch(ignore);
    }
  };

  private preload(graph: AudioGraph, index: number): void {
    const track = MUSIC_TRACK_IDS[index];
    if (track === undefined) return;
    (this.options.defer ?? deferToTimer)(() => {
      if (this.graph !== graph) return;
      graph.music.preload(track);
      this.preload(graph, index + 1);
    });
  }

  private readonly followVisibility = (): void => {
    const context = this.graph?.context;
    if (!context) return;
    const change = this.options.page.hidden
      ? context.suspend()
      : context.resume();
    change.catch(ignore);
  };

  private createGraph(): AudioGraph | null {
    if (this.unavailable) return null;
    try {
      const context = (this.options.createContext ?? browserContext)();
      if (context === null) {
        this.unavailable = true;
        return null;
      }
      const graph = new AudioGraph(context);
      if (this.settings) graph.applySettings(this.settings);
      graph.music.play(this.track, this.climax);
      graph.setIntermission(this.intermission);
      return graph;
    } catch {
      this.unavailable = true;
      return null;
    }
  }
}
