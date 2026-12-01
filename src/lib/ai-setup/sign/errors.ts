// What the Founder reads when a signing step fails. The raw reason stays in the console.
import { BaseError, ContractFunctionRevertedError, InsufficientFundsError, UserRejectedRequestError } from "viem";
import type { StepId } from "@/hooks/useAiSetupSign";
import { AI_SETUP_CHAIN } from "@/constants/ai-setup";

export const START_EXPIRED = "Your start time is too close now. Go back and pick a later one.";

// ERC20 balance and allowance errors (by name or selector), SafeERC20, and Uniswap's "STF" (transfer failed)
const NOT_ENOUGH = /ERC20Insufficient(Balance|Allowance)|0xe450d38c|0xfb8f41b2|SafeERC20FailedOperation|\bSTF\b|transfer amount exceeds|insufficient (balance|allowance)/i;

/**
 * A failed step, for the Founder. "start" and "funds" come with a way to fix them (back to step 2 or step 4).
 * For "funds", `token` is the one that ran short when the step tells us; the sign screen fills in the rest.
 */
export type SignError = { step: StepId; kind: "start" | "funds" | "other"; message: string; token?: string };

/** The raw reason stays in the console; this is what the Founder reads. */
export const classify = (e: unknown, raw: string, stepToken?: string): Omit<SignError, "step"> => {
  const is = (type: typeof UserRejectedRequestError | typeof ContractFunctionRevertedError | typeof InsufficientFundsError) =>
    e instanceof BaseError && !!e.walk((x) => x instanceof type);
  const text = `${raw} ${e instanceof Error ? e.message : ""}`;
  if (raw === START_EXPIRED) return { kind: "start", message: raw };
  if (is(UserRejectedRequestError) || /user (rejected|denied)/i.test(raw))
    return { kind: "other", message: "You declined this in your wallet." };
  if (/start timestamp in the past/i.test(text)) return { kind: "start", message: "Your start time has passed. Pick a new one." };
  if (is(InsufficientFundsError)) return { kind: "funds", message: "", token: `${AI_SETUP_CHAIN.name} ETH` };
  if (NOT_ENOUGH.test(text)) return { kind: "funds", message: "", token: stepToken };
  if (/event not found$/.test(raw))
    return {
      kind: "other",
      message: "This transaction went through, but sqrtDAO couldn't read the result. Check your wallet activity before you try again.",
    };
  if (is(ContractFunctionRevertedError) || /reverted$/.test(raw)) return { kind: "other", message: "This transaction didn't go through. Try again." };
  return { kind: "other", message: "Your wallet returned an error. Try again." };
};
