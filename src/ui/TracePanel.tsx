import type { TimingRow } from "../protocol/types";

type Props = {
  rows: TimingRow[];
};

function formatMsValue(ms: number): string {
  return Math.max(0, ms).toFixed(1);
}

const COLUMNS: { label: string; get: (row: TimingRow) => number; note?: string }[] = [
  { label: "main", get: (r) => r.mainMs, note: "keydown → postMessage" },
  { label: "encode", get: (r) => r.encodeMs, note: "within main" },
  { label: "→wrk", get: (r) => r.toWorkerMs, note: "½ xfer (postMessage out)" },
  { label: "wasm", get: (r) => r.wasmMs, note: "in worker" },
  { label: "shell", get: (r) => r.shellMs, note: "in worker, excl. wasm" },
  { label: "←wrk", get: (r) => r.fromWorkerMs, note: "½ xfer (postMessage back)" },
  { label: "decode", get: (r) => r.decodeMs },
  { label: "patch", get: (r) => r.patchMs },
  { label: "render", get: (r) => r.renderMs },
  { label: "total", get: (r) => r.totalMs },
];

export function TracePanel({ rows }: Props) {
  const latest = rows.find((row) => !row.isMedian) ?? null;

  return (
    <div className="trace-panel">
      <p className="trace-panel-label">Per-keystroke timings (ms)</p>
      {rows.length === 0 ? (
        <p className="trace-empty">Type in the box to measure boundary crossings.</p>
      ) : (
        <div className="trace-table-wrap">
          <table className="trace-table">
            <thead>
              <tr>
                <th>key</th>
                {COLUMNS.map((col) => (
                  <th key={col.label} title={col.note}>
                    {col.label}
                  </th>
                ))}
                <th>patches</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={`${row.key}-${index}`}
                  className={
                    row.isMedian
                      ? "trace-row-median"
                      : index === 1
                        ? "trace-row-latest"
                        : undefined
                  }
                >
                  <td className="trace-key">{row.key}</td>
                  {COLUMNS.map((col) => (
                    <td key={col.label} className="mono">
                      {formatMsValue(col.get(row))}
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
        <p className="trace-footnote mono">Total: {formatMsValue(latest.totalMs)} ms</p>
      )}
      {rows.length > 0 && (
        <p className="trace-footnote">
          →wrk / ←wrk each show half of xfer (round-trip − in-worker). All columns computed in
          Rust (median + last 10 keystrokes).
        </p>
      )}
    </div>
  );
}
