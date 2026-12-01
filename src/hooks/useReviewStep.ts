"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

export const STEPS = ["choices", "date", "logo", "wallet", "sign"] as const;
export type Step = "plan" | (typeof STEPS)[number];

/**
 * The review step lives in `?step=`, the plan in the `#` fragment. Native history calls keep both and
 * Next syncs useSearchParams with them, so browser Back and Forward move between steps.
 */
export const useReviewStep = () => {
  const param = useSearchParams().get("step");
  const step: Step = (STEPS as readonly string[]).includes(param ?? "") ? (param as Step) : "plan";

  const go = useCallback((next: Step, replace = false) => {
    const { pathname, hash } = window.location;
    const url = `${pathname}${next === "plan" ? "" : `?step=${next}`}${hash}`;
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    document.querySelector("main")?.scrollIntoView({ block: "start" });
  }, []);

  return { step, go };
};
