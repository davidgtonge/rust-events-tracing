import {
  createViewModelStore,
  useSelector,
  type ViewModelStore,
} from "@dtonge/engine-shell";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { noopEffects } from "../effects";
import type { AppEvent, ViewModel } from "../protocol/types";
import {
  buildTimingSampleEvent,
  createTraceWorkerClient,
  traceEventInput,
  traceInitInput,
  type RawTimings,
  type TraceUpdate,
  type TraceWorkerClient,
} from "../worker/trace-client";

export type TracedDispatchMeta = {
  keydownAt: number;
  char: string;
};

export type TracedDispatch = (event: AppEvent, meta: TracedDispatchMeta) => void;

type PendingTiming = {
  timings: RawTimings;
  char: string;
  patchCount: number;
  text: string;
};

const emptyViewModel = (): ViewModel => ({ text: "", timingRows: [] });

export function useTracedTextInput() {
  const clientRef = useRef<TraceWorkerClient | null>(null);
  if (!clientRef.current) {
    clientRef.current = createTraceWorkerClient();
  }

  const storeRef = useRef<ViewModelStore<ViewModel> | null>(null);
  if (!storeRef.current) {
    storeRef.current = createViewModelStore(emptyViewModel());
  }
  const store = storeRef.current;

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingTimingRef = useRef<PendingTiming | null>(null);

  const text = useSelector(store, (vm) => vm.text);
  const timingRows = useSelector(store, (vm) => vm.timingRows);

  const applyUpdate = useCallback(
    async (dispatchFn: () => Promise<TraceUpdate>, meta?: TracedDispatchMeta) => {
      const update = await dispatchFn();
      const patchStartedAt = performance.now();

      if (update.viewModel) {
        store.replace(update.viewModel);
      } else {
        store.applyPatchBatch(update.patches);
      }

      const patchEndedAt = performance.now();
      noopEffects.runAll(update.effects, () => {});

      if (meta?.char) {
        pendingTimingRef.current = {
          timings: {
            ...update.timings,
            patchStartedAt,
            patchEndedAt,
          },
          char: meta.char,
          patchCount: update.traceMeta.patchCount,
          text: store.getSnapshot().text,
        };
      }
    },
    [store],
  );

  const submitTimingSample = useCallback(
    async (pending: PendingTiming, renderEndedAt: number) => {
      const event = buildTimingSampleEvent(
        { ...pending.timings, renderEndedAt },
        pending.char,
        pending.patchCount,
      );
      await applyUpdate(() =>
        clientRef.current!.dispatch(traceEventInput(event), {
          keydownAt: performance.now(),
          char: "",
        }),
      );
    },
    [applyUpdate],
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
        await applyUpdate(() => clientRef.current!.init(traceInitInput()));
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
    const pending = pendingTimingRef.current;
    if (!pending || pending.text !== text) return;

    const renderEndedAt = performance.now();
    pendingTimingRef.current = null;

    void (async () => {
      try {
        await submitTimingSample(pending, renderEndedAt);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    })();
  }, [text, submitTimingSample]);

  return { text, timingRows, dispatch, ready, error };
}
