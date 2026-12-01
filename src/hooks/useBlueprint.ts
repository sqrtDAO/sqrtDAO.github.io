"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseBlueprint, toLink, type Blueprint } from "@/lib/ai-setup/blueprint";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/** The Blueprint lives in the URL fragment, so it never reaches a server. `null` until mounted. */
export const useBlueprint = () => {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => null,
  );
  const result = useMemo(() => (hash ? parseBlueprint(hash) : null), [hash]);
  return { hash, result };
};

/** Puts a Blueprint into the fragment; the page re-reads it from there. */
export const openBlueprint = (bp: Blueprint) => {
  window.location.hash = toLink(bp, "").split("#")[1];
};
