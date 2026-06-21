import { useTracedTextInput } from "./runtime/use-traced-runtime";
import { TextInput } from "./ui/TextInput";
import { TracePanel } from "./ui/TracePanel";

export function App() {
  const { text, timingRows, dispatch, ready, error } = useTracedTextInput();

  return (
    <main className="app">
      <header className="app-header">
        <h1>Keystroke tracing</h1>
        <p>
          Type in the box. Text lives in Rust/Wasm. Numbers are measured in your browser.
        </p>
      </header>

      {error ? (
        <p className="app-error" role="alert">
          {error}
        </p>
      ) : (
        <>
          <TextInput text={text} dispatch={dispatch} disabled={!ready} />
          <TracePanel rows={timingRows} />
        </>
      )}
    </main>
  );
}
