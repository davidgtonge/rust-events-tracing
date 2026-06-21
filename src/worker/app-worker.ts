import init, { TextEngine } from "../../pkg/text_engine.js";
import type { WorkerTimings } from "./timings";

type InboundMessage = { bytes: ArrayBuffer };
type OutboundMessage = {
  bytes: ArrayBuffer;
  timings: WorkerTimings;
};

const engineReady = init().then(() => new TextEngine());

self.onmessage = async (event: MessageEvent<InboundMessage>) => {
  const workerStart = performance.now();
  const engine = await engineReady;
  const inbound = new Uint8Array(event.data.bytes);

  const wasmStart = performance.now();
  const meta = engine.handle_input(inbound);
  const wasmMs = performance.now() - wasmStart;

  const metaBuffer = meta.buffer.slice(
    meta.byteOffset,
    meta.byteOffset + meta.byteLength,
  ) as ArrayBuffer;

  const out: OutboundMessage = {
    bytes: metaBuffer,
    timings: {
      wasmMs,
      workerTotalMs: performance.now() - workerStart,
    },
  };

  self.postMessage(out, { transfer: [metaBuffer] });
};
