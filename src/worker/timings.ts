export type WorkerTimings = {
  wasmMs: number;
  workerTotalMs: number;
};

export type FrameTimings = WorkerTimings & {
  mainEncodeMs: number;
  decodeMs: number;
  roundTripMs: number;
};

export type KeystrokeTimings = FrameTimings & {
  keydownAt: number;
  patchMs: number;
  renderMs: number;
  keydownToPaintMs: number;
  patchCount: number;
  char: string;
};

export function formatMs(ms: number): string {
  return `${ms.toFixed(2)} ms`;
}

export function median(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}
