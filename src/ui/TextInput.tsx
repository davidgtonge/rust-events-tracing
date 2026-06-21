import type { TracedDispatch } from "../runtime/use-traced-runtime";

type Props = {
  text: string;
  dispatch: TracedDispatch;
  disabled?: boolean;
};

function changeLabel(prev: string, next: string): string {
  if (next.length < prev.length) return "⌫";
  if (next.length > prev.length) {
    const added = next.slice(prev.length);
    return added.length === 1 ? added : `+${added.length}`;
  }
  return "edit";
}

export function TextInput({ text, dispatch, disabled }: Props) {
  function onInput(event: Event) {
    if (disabled) return;

    const next = (event.currentTarget as HTMLInputElement).value;
    dispatch(
      { type: "uiTextChanged", text: next },
      { keydownAt: performance.now(), char: changeLabel(text, next) },
    );
  }

  return (
    <div className="text-input-wrap">
      <label className="text-input-label" htmlFor="trace-input">
        Text (state in Rust/Wasm)
      </label>
      <input
        id="trace-input"
        className="text-input"
        type="text"
        value={text}
        onInput={onInput}
        placeholder="Type here…"
        autoComplete="off"
        spellcheck={false}
        disabled={disabled}
      />
      <p className="text-input-hint">
        Each change is sent to the Rust engine; the view model patch comes back and updates
        this field.
      </p>
    </div>
  );
}
