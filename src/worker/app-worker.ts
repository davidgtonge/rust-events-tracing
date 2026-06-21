import init, { TextEngine } from "../../pkg/text_engine.js";

type InboundMessage = { bytes: ArrayBuffer };

type OutboundMessage = {
  bytes: ArrayBuffer;
  timings: {
    workerStartedAt: number;
    wasmStartedAt: number;
    wasmEndedAt: number;
    workerEndedAt: number;
  };
};

const engineReady = init().then(() => new TextEngine());

self.onmessage = async (event: MessageEvent<InboundMessage>) => {
  const workerStartedAt = performance.now();
  const engine = await engineReady;
  const inbound = new Uint8Array(event.data.bytes);

  const wasmStartedAt = performance.now();
  const meta = engine.handle_input(inbound);
  const wasmEndedAt = performance.now();

  const metaBuffer = meta.buffer.slice(
    meta.byteOffset,
    meta.byteOffset + meta.byteLength,
  ) as ArrayBuffer;

  const workerEndedAt = performance.now();
  const out: OutboundMessage = {
    bytes: metaBuffer,
    timings: {
      workerStartedAt,
      wasmStartedAt,
      wasmEndedAt,
      workerEndedAt,
    },
  };

  self.postMessage(out, { transfer: [metaBuffer] });
};
