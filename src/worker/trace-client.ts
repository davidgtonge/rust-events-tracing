import { Decoder, encode } from "cbor-x";
import type { EngineUpdate } from "@dtonge/engine-shell";
import type {
  AppEvent,
  NeverEffect,
  ViewModel,
  ViewModelPatch,
  WorkerInput,
  WorkerOutput,
} from "../protocol/types";
import type { FrameTimings, KeystrokeTimings, WorkerTimings } from "./timings";

const metaDecoder = new Decoder({ copyBuffers: false, useRecords: false });

type OutboundMessage = {
  bytes: ArrayBuffer;
  timings: WorkerTimings;
};

export type TraceUpdate = EngineUpdate<ViewModel, ViewModelPatch, NeverEffect> & {
  timings: FrameTimings;
  traceMeta: {
    keydownAt: number;
    char: string;
    patchCount: number;
  };
};

type Job = {
  input: WorkerInput;
  sentAt: number;
  encodeStart: number;
  keydownAt: number;
  char: string;
  resolve: (u: TraceUpdate) => void;
  reject: (e: Error) => void;
};

export type TraceWorkerClient = {
  init: (input: WorkerInput) => Promise<TraceUpdate>;
  dispatch: (input: WorkerInput, meta: { keydownAt: number; char: string }) => Promise<TraceUpdate>;
  dispose: () => void;
};

function encodeWorkerInput(input: WorkerInput): Uint8Array {
  return encode(input) as Uint8Array;
}

function decodeWorkerOutput(bytes: ArrayBuffer): WorkerOutput {
  return metaDecoder.decode(new Uint8Array(bytes)) as WorkerOutput;
}

function parseUpdate(msg: OutboundMessage, job: Job): TraceUpdate {
  const decodeStart = performance.now();
  const output = decodeWorkerOutput(msg.bytes);
  const decodeMs = performance.now() - decodeStart;
  const roundTripMs = performance.now() - job.sentAt;
  const mainEncodeMs = job.sentAt - job.encodeStart;

  if (output.kind === "error") {
    throw new Error(output.message);
  }

  const timings: FrameTimings = {
    ...msg.timings,
    mainEncodeMs,
    decodeMs,
    roundTripMs,
  };

  if (output.kind === "initialized") {
    return {
      viewModel: output.viewModel,
      patches: [],
      effects: output.effects,
      diagnostics: [],
      timings,
      traceMeta: {
        keydownAt: job.keydownAt,
        char: job.char,
        patchCount: 0,
      },
    };
  }

  return {
    patches: output.patches,
    effects: output.effects,
    diagnostics: output.diagnostics,
    timings,
    traceMeta: {
      keydownAt: job.keydownAt,
      char: job.char,
      patchCount: output.patches.length,
    },
  };
}

export function createTraceWorkerClient(): TraceWorkerClient {
  const worker = new Worker(new URL("./app-worker.ts", import.meta.url), { type: "module" });
  const jobs: Job[] = [];
  let busy = false;

  worker.onmessage = (event: MessageEvent<OutboundMessage>) => {
    const job = jobs.shift();
    if (!job) {
      busy = false;
      return;
    }

    try {
      job.resolve(parseUpdate(event.data, job));
    } catch (err) {
      job.reject(err instanceof Error ? err : new Error(String(err)));
    }

    busy = false;
    pump();
  };

  worker.onerror = (err) => {
    jobs.forEach((j) => j.reject(new Error(String(err.message))));
    jobs.length = 0;
    busy = false;
  };

  function pump(): void {
    if (busy || jobs.length === 0) return;
    const job = jobs[0]!;
    busy = true;
    const bytes = encodeWorkerInput(job.input);
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    worker.postMessage({ bytes: buffer }, [buffer]);
  }

  function enqueue(
    input: WorkerInput,
    meta: { keydownAt: number; char: string },
  ): Promise<TraceUpdate> {
    return new Promise((resolve, reject) => {
      const encodeStart = performance.now();
      jobs.push({
        input,
        sentAt: performance.now(),
        encodeStart,
        keydownAt: meta.keydownAt,
        char: meta.char,
        resolve,
        reject,
      });
      pump();
    });
  }

  return {
    init: (input) => enqueue(input, { keydownAt: performance.now(), char: "" }),
    dispatch: (input, meta) => enqueue(input, meta),
    dispose: () => worker.terminate(),
  };
}

export function traceInitInput(): WorkerInput {
  return { kind: "init" };
}

export function traceEventInput(event: AppEvent): WorkerInput {
  return { kind: "event", event };
}

export function toKeystrokeTimings(
  update: TraceUpdate,
  patchMs: number,
): Omit<KeystrokeTimings, "renderMs" | "keydownToPaintMs"> {
  return {
    ...update.timings,
    keydownAt: update.traceMeta.keydownAt,
    patchMs,
    patchCount: update.traceMeta.patchCount,
    char: update.traceMeta.char,
  };
}
