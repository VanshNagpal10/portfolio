"use client";

import { useSyncExternalStore } from "react";
import type { DeckEngine, DeckSnapshot } from "@/lib/deck/engine";

/** Subscribe a component to the deck engine's snapshot store. */
export function useDeckSnapshot(engine: DeckEngine | null): DeckSnapshot | null {
  return useSyncExternalStore(
    (onChange) => (engine ? engine.store.subscribe(onChange) : () => {}),
    () => (engine ? engine.store.get() : null),
    () => null,
  );
}
