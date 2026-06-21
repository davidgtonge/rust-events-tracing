import type { EffectRegistry } from "@dtonge/engine-shell";
import type { AppEvent, NeverEffect } from "./protocol/types";

export const noopEffects: EffectRegistry<NeverEffect, AppEvent> = {
  run: () => {},
  runAll: () => {},
  dispose: () => {},
};
