import {
  createViewModelStore,
  useSelector,
  type ViewModelStore,
} from "@dtonge/engine-shell";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { noopEffects } from "../effects";
import type { AppEvent, ViewModel } from "../protocol/types";
import {
  createTraceWorkerClient,
  toKeystrokeTimings,
  traceEventInput,
  traceInitInput,
  type TraceUpdate,
  type TraceWorkerClient,
} from "../worker/trace-client";
import type { KeystrokeTimings } from "../worker/timings";

const MAX_LOG = 20;

export type TracedDispatchMeta = {
  keydownAt: number;
  char: string;
};

export type TracedDispatch = (event: AppEvent, meta: TracedDispatchMeta) => void;

type PendingRender = {
  partial: Omit<KeystrokeTimings, "renderMs" | "keydownToPaintMs">;
  patchEndAt: number;
  text: string;
};

export function useTracedTextInput() {
  const clientRef = useRef<TraceWorkerClient | null>(null);
  if (!clientRef.current) {
    clientRef.current = createTraceWorkerClient();
  }

  const storeRef = useRef<ViewModelStore<ViewModel> | null>(null);
  if (!storeRef.current) {
    storeRef.current = createViewModelStore({ text: "" });
  }
  const store = storeRef.current;

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<KeystrokeTimings[]>([]);
  const pendingRenderRef = useRef<PendingRender | null>(null);

  const text = useSelector(store, (vm) => vm.text);

  const completePendingRender = useCallback((nextText: string) => {
    const pending = pendingRenderRef.current;
    if (!pending || pending.text !== nextText) return;

    const now = performance.now();
    const complete: KeystrokeTimings = {
      ...pending.partial,
      renderMs: now - pending.patchEndAt,
      keydownToPaintMs: now - pending.partial.keydownAt,
    };

    setLog((prev) => [complete, ...prev].slice(0, MAX_LOG));
    pendingRenderRef.current = null;
  }, []);

  const applyUpdate = useCallback(
    async (
      dispatchFn: () => Promise<TraceUpdate>,
      meta: TracedDispatchMeta,
    ) => {
      const update = await dispatchFn();
      const patchStart = performance.now();

      if (update.viewModel) {
        store.replace(update.viewModel);
      } else {
        store.applyPatchBatch(update.patches);
      }

      const patchEndAt = performance.now();
      const patchMs = patchEndAt - patchStart;
      noopEffects.runAll(update.effects, () => {});

      if (meta.char) {
        const partial = toKeystrokeTimings(update, patchMs);
        const nextText = store.getSnapshot().text;
        pendingRenderRef.current = { partial, patchEndAt, text: nextText };
      }
    },
    [store],
  );

  const dispatch = useCallback<TracedDispatch>(
    (event, meta) => {
      void (async () => {
        try {
          await applyUpdate(
            () => clientRef.current!.dispatch(traceEventInput(event), meta),
            meta,
          );
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
      })();
    },
    [applyUpdate],
  );

  useEffect(() => {
    let alive = true;

    void (async () => {
      try {
        await applyUpdate(
          () => clientRef.current!.init(traceInitInput()),
          { keydownAt: performance.now(), char: "" },
        );
        if (alive) setReady(true);
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : String(err));
      }
    })();

    return () => {
      alive = false;
      clientRef.current?.dispose();
      clientRef.current = createTraceWorkerClient();
    };
  }, [applyUpdate]);

  useLayoutEffect(() => {
    completePendingRender(text);
  }, [text, completePendingRender]);

  return { text, dispatch, ready, error, log };
}
