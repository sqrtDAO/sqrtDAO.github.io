"use client";

import { useCallback, useEffect } from "react";
import ChoicesStep from "@/components/AiSetup/ChoicesStep";
import DateStep from "@/components/AiSetup/DateStep";
import LogoStep from "@/components/AiSetup/LogoStep";
import PlanStep from "@/components/AiSetup/PlanStep";
import SignStep from "@/components/AiSetup/SignStep";
import WalletStep from "@/components/AiSetup/WalletStep";
import { useReviewState } from "@/hooks/useReviewState";
import { STEPS, useReviewStep, type Step } from "@/hooks/useReviewStep";
import { useWalletChecks } from "@/hooks/useWalletChecks";
import type { Blueprint } from "@/lib/ai-setup/blueprint";

type ReviewProps = { hash: string; blueprint: Blueprint; warnings: string[] };

const ORDER: Step[] = ["plan", ...STEPS];

/** The plan page, the four steps and signing: one page each, the step in `?step=`. */
const Review = ({ hash, blueprint, warnings }: ReviewProps) => {
  const r = useReviewState(hash, blueprint);
  const { step, go } = useReviewStep();
  const checks = useWalletChecks(r, step === "wallet" || step === "sign");
  const at = ORDER.indexOf(step);
  const nav = { onBack: () => go(ORDER[at - 1]), onContinue: () => go(ORDER[at + 1]) };
  const toWallet = useCallback(() => go("wallet", true), [go]);

  // A deep link, a reload after an edit, or browser Forward lands on the first earlier step that isn't done.
  // Unknown (still loading) never counts as not done. The wallet step is guarded by the sign screen itself.
  const required: [Step, boolean | undefined][] = [
    ["choices", r.done.choices],
    ["date", step === "sign" ? r.startMs !== undefined : r.done.date],
    ["logo", r.done.logo],
  ];
  const blockedAt = required.slice(0, Math.max(0, STEPS.indexOf(step as (typeof STEPS)[number]))).find(([, done]) => done === false)?.[0];
  useEffect(() => {
    if (blockedAt) go(blockedAt, true);
  }, [blockedAt, go]);
  if (blockedAt) return null;

  switch (step) {
    case "choices":
      return <ChoicesStep r={r} {...nav} />;
    case "date":
      return <DateStep r={r} {...nav} />;
    case "logo":
      return <LogoStep r={r} {...nav} />;
    case "wallet":
      return <WalletStep r={r} checks={checks} {...nav} />;
    case "sign":
      return <SignStep r={r} startMs={r.startMs!} checks={checks} onBack={nav.onBack} onWalletProblem={toWallet} onGoTo={go} />;
    default:
      return <PlanStep r={r} warnings={warnings} onStart={nav.onContinue} />;
  }
};

export default Review;
