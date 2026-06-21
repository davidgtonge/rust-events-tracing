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

const metaDecoder = new Decoder({ copyBuffers: false, useRecords: false });

type WorkerStamps = {
  workerStartedAt: number;
  wasmStartedAt: number;
  wasmEndedAt: number;
  workerEndedAt: number;
};

type EngineOutbound = {
  bytes: ArrayBuffer;
  timings: WorkerStamps;
};

/** Raw performance.now() stamps — all derived columns live in Rust. */
export type RawTimings = {
  keydownAt: number;
  encodeStartedAt: number;
  sentAt: number;
  mainReceivedAt: number;
  decodeStartedAt: number;
  decodeEndedAt: number;
  patchStartedAt: number;
  patchEndedAt: number;
  renderEndedAt: number;
  workerStartedAt: number;
  wasmStartedAt: number;
  wasmEndedAt: number;
  workerEndedAt: number;
};

export type TraceUpdate = EngineUpdate<ViewModel, ViewModelPatch, NeverEffect> & {
  timings: RawTimings;
  traceMeta: {
    keydownAt: number;
    char: string;
    patchCount: number;
  };
};

type Job = {
  input: WorkerInput;
  keydownAt: number;
  char: string;
  encodeStartedAt: number;
  sentAt: number;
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

function parseUpdate(
  msg: EngineOutbound,
  job: Job,
  mainReceivedAt: number,
): TraceUpdate {
  const decodeStartedAt = performance.now();
  const output = decodeWorkerOutput(msg.bytes);
  const decodeEndedAt = performance.now();

  if (output.kind === "error") {
    throw new Error(output.message);
  }

  const timings: RawTimings = {
    keydownAt: job.keydownAt,
    encodeStartedAt: job.encodeStartedAt,
    sentAt: job.sentAt,
    mainReceivedAt,
    decodeStartedAt,
    decodeEndedAt,
    patchStartedAt: 0,
    patchEndedAt: 0,
    renderEndedAt: 0,
    workerStartedAt: msg.timings.workerStartedAt,
    wasmStartedAt: msg.timings.wasmStartedAt,
    wasmEndedAt: msg.timings.wasmEndedAt,
    workerEndedAt: msg.timings.workerEndedAt,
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

  worker.onmessage = (event: MessageEvent<EngineOutbound>) => {
    const mainReceivedAt = performance.now();
    const job = jobs.shift();
    if (!job) {
      busy = false;
      return;
    }

    try {
      job.resolve(parseUpdate(event.data, job, mainReceivedAt));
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

    job.encodeStartedAt = performance.now();
    const bytes = encodeWorkerInput(job.input);
    job.sentAt = performance.now();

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
      jobs.push({
        input,
        keydownAt: meta.keydownAt,
        char: meta.char,
        encodeStartedAt: 0,
        sentAt: 0,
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

export function buildTimingSampleEvent(raw: RawTimings, charLabel: string, patchCount: number): AppEvent {
  return {
    type: "uiTimingSample",
    keydown_at_ms: raw.keydownAt,
    encode_started_at_ms: raw.encodeStartedAt,
    sent_at_ms: raw.sentAt,
    main_received_at_ms: raw.mainReceivedAt,
    decode_started_at_ms: raw.decodeStartedAt,
    decode_ended_at_ms: raw.decodeEndedAt,
    patch_started_at_ms: raw.patchStartedAt,
    patch_ended_at_ms: raw.patchEndedAt,
    render_ended_at_ms: raw.renderEndedAt,
    worker_started_at_ms: raw.workerStartedAt,
    wasm_started_at_ms: raw.wasmStartedAt,
    wasm_ended_at_ms: raw.wasmEndedAt,
    worker_ended_at_ms: raw.workerEndedAt,
    char_label: charLabel,
    patch_count: patchCount,
  };
}
