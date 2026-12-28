import { ACESFilmicToneMapping, WebGLRenderer } from "three";
import { PIXEL_RATIO_CAPS, RenderEngine } from "../engine.ts";

export interface CanvasEngineOptions {
  readonly pixelRatioCap?: number;
}

function detectPixelRatioCap(): number {
  return window.matchMedia("(pointer: coarse)").matches
    ? PIXEL_RATIO_CAPS.mobile
    : PIXEL_RATIO_CAPS.desktop;
}

function fillParent(canvas: HTMLCanvasElement): void {
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
}

function trackCanvasSize(
  canvas: HTMLCanvasElement,
  engine: RenderEngine,
): () => void {
  const sync = (): void =>
    engine.resize(
      canvas.clientWidth,
      canvas.clientHeight,
      window.devicePixelRatio,
    );
  const observer = new ResizeObserver(sync);
  observer.observe(canvas);
  window.addEventListener("resize", sync);
  sync();
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", sync);
  };
}

export function createCanvasRenderEngine(
  canvas: HTMLCanvasElement,
  options: CanvasEngineOptions = {},
): RenderEngine {
  fillParent(canvas);
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    stencil: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const engine = new RenderEngine({
    renderer,
    pixelRatioCap: options.pixelRatioCap ?? detectPixelRatioCap(),
  });
  engine.addDisposer(trackCanvasSize(canvas, engine));
  return engine;
}
