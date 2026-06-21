import { useLayoutEffect, useRef } from "preact/hooks";
import type { TracedDispatch } from "../runtime/use-traced-runtime";

type Props = {
  text: string;
  dispatch: TracedDispatch;
  disabled?: boolean;
};

function charLabel(key: string): string {
  if (key === "Backspace") return "⌫";
  if (key === " ") return "space";
  if (key.length === 1) return key;
  return key;
}

export function TextInput({ text, dispatch, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const keepFocusRef = useRef(false);

  useLayoutEffect(() => {
    if (keepFocusRef.current) {
      inputRef.current?.focus();
    }
  }, [text]);

  function onKeyDown(event: KeyboardEvent) {
    if (disabled) return;

    const keydownAt = performance.now();

    if (event.key === "Backspace") {
      event.preventDefault();
      dispatch({ type: "uiBackspace" }, { keydownAt, char: "⌫" });
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      dispatch({ type: "uiClear" }, { keydownAt, char: "clear" });
      return;
    }

    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      dispatch(
        { type: "uiInputChanged", value: event.key },
        { keydownAt, char: charLabel(event.key) },
      );
    }
  }

  return (
    <div className="text-input-wrap">
      <label className="text-input-label" htmlFor="trace-input">
        Text (state in Rust/Wasm)
      </label>
      <input
        ref={inputRef}
        id="trace-input"
        className="text-input"
        type="text"
        value={text}
        readOnly
        onKeyDown={onKeyDown}
        onFocus={() => {
          keepFocusRef.current = true;
        }}
        onBlur={() => {
          keepFocusRef.current = false;
        }}
        placeholder="Type here…"
        autoComplete="off"
        spellcheck={false}
        disabled={disabled}
      />
      <p className="text-input-hint">
        Backspace and Escape (clear) also go through the engine. Value is read-only on the
        main thread — only patches from Wasm update it.
      </p>
    </div>
  );
}
