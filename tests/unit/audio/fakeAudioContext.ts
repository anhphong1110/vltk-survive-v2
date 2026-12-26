export type ParamEvent = readonly [kind: string, value: number, time: number];

export class FakeParam {
  readonly events: ParamEvent[] = [];

  constructor(public value = 1) {}

  cancelScheduledValues(time: number): void {
    this.events.push(["cancel", 0, time]);
  }

  setValueAtTime(value: number, time: number): void {
    this.events.push(["set", value, time]);
  }

  linearRampToValueAtTime(value: number, time: number): void {
    this.events.push(["ramp", value, time]);
  }

  get lastRamp(): ParamEvent | undefined {
    return this.events.filter(([kind]) => kind === "ramp").at(-1);
  }
}

export class FakeNode {
  output: FakeNode | null = null;

  connect(output: FakeNode): void {
    this.output = output;
  }
}

export class FakeGain extends FakeNode {
  readonly gain = new FakeParam();
}

export class FakeSource extends FakeNode {
  buffer: { readonly length: number } | null = null;
  loop = false;
  started = false;
  readonly playbackRate = new FakeParam();
  readonly stops: (number | undefined)[] = [];

  start(): void {
    this.started = true;
  }

  stop(when?: number): void {
    this.stops.push(when);
  }
}

export class FakeAudioContext {
  readonly destination = new FakeNode();
  readonly sources: FakeSource[] = [];
  currentTime = 0;
  state: "suspended" | "running" | "closed" = "suspended";

  createGain(): FakeGain {
    return new FakeGain();
  }

  createBufferSource(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }

  createBuffers = 0;

  createBuffer(_channels: number, length: number) {
    this.createBuffers += 1;
    return { length, copyToChannel: () => {} };
  }

  async resume(): Promise<void> {
    this.state = "running";
  }

  async suspend(): Promise<void> {
    this.state = "suspended";
  }

  async close(): Promise<void> {
    this.state = "closed";
  }

  get loops(): FakeSource[] {
    return this.sources.filter((source) => source.loop);
  }

  get shots(): FakeSource[] {
    return this.sources.filter((source) => !source.loop);
  }
}

export function chain(node: FakeNode): FakeGain[] {
  const gains: FakeGain[] = [];
  for (let next = node.output; next instanceof FakeGain; next = next.output) {
    gains.push(next);
  }
  return gains;
}
