import { formatMs, median, type KeystrokeTimings } from "../worker/timings";

type Props = {
  log: KeystrokeTimings[];
};

type Column = {
  key: keyof KeystrokeTimings | "workerOverhead";
  label: string;
  get: (row: KeystrokeTimings) => number;
};

const COLUMNS: Column[] = [
  { key: "mainEncodeMs", label: "encode", get: (r) => r.mainEncodeMs },
  {
    key: "workerOverhead",
    label: "worker",
    get: (r) => Math.max(0, r.workerTotalMs - r.wasmMs),
  },
  { key: "wasmMs", label: "wasm", get: (r) => r.wasmMs },
  { key: "decodeMs", label: "decode", get: (r) => r.decodeMs },
  { key: "patchMs", label: "patch", get: (r) => r.patchMs },
  { key: "renderMs", label: "render", get: (r) => r.renderMs },
  { key: "keydownToPaintMs", label: "total", get: (r) => r.keydownToPaintMs },
];

function medianRow(log: KeystrokeTimings[]): KeystrokeTimings | null {
  if (log.length === 0) return null;
  return {
    char: "median",
    keydownAt: 0,
    mainEncodeMs: median(log.map((r) => r.mainEncodeMs)),
    roundTripMs: median(log.map((r) => r.roundTripMs)),
    decodeMs: median(log.map((r) => r.decodeMs)),
    patchMs: median(log.map((r) => r.patchMs)),
    renderMs: median(log.map((r) => r.renderMs)),
    keydownToPaintMs: median(log.map((r) => r.keydownToPaintMs)),
    wasmMs: median(log.map((r) => r.wasmMs)),
    workerTotalMs: median(log.map((r) => r.workerTotalMs)),
    patchCount: Math.round(median(log.map((r) => r.patchCount))),
  };
}

export function TracePanel({ log }: Props) {
  const medians = medianRow(log);
  const latest = log[0] ?? null;

  return (
    <div className="trace-panel">
      <p className="trace-panel-label">Per-keystroke timings</p>
      {log.length === 0 ? (
        <p className="trace-empty">Type in the box to measure boundary crossings.</p>
      ) : (
        <div className="trace-table-wrap">
          <table className="trace-table">
            <thead>
              <tr>
                <th>key</th>
                {COLUMNS.map((col) => (
                  <th key={col.label}>{col.label}</th>
                ))}
                <th>patches</th>
              </tr>
            </thead>
            <tbody>
              {medians && (
                <tr className="trace-row-median">
                  <td className="trace-key">{medians.char}</td>
                  {COLUMNS.map((col) => (
                    <td key={col.label} className="mono">
                      {formatMs(col.get(medians))}
                    </td>
                  ))}
                  <td className="mono">{medians.patchCount}</td>
                </tr>
              )}
              {log.map((row, index) => (
                <tr key={`${row.keydownAt}-${index}`} className={index === 0 ? "trace-row-latest" : undefined}>
                  <td className="trace-key">{row.char}</td>
                  {COLUMNS.map((col) => (
                    <td key={col.label} className="mono">
                      {formatMs(col.get(row))}
                    </td>
                  ))}
                  <td className="mono">{row.patchCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {latest && (
        <p className="trace-footnote mono">
          Latest: main → worker encode {formatMs(latest.mainEncodeMs)} · round-trip{" "}
          {formatMs(latest.roundTripMs)} (wasm {formatMs(latest.wasmMs)}, worker shell{" "}
          {formatMs(Math.max(0, latest.workerTotalMs - latest.wasmMs))}) · keydown → paint{" "}
          {formatMs(latest.keydownToPaintMs)}
        </p>
      )}
    </div>
  );
}
