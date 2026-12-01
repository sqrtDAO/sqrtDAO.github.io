"use client";

import { useState } from "react";
import { parseUnits } from "viem";
import { useAccount } from "wagmi";
import { useWalletFunds } from "@/hooks/useAiSetupChain";
import { useClarityConnectModal } from "@/hooks/useClarityConnectModal";
import { useWalletDialog } from "@/hooks/useWalletDialog";
import type { ReviewState } from "@/hooks/useReviewState";
import { AI_SETUP_ASSET, AI_SETUP_CHAIN } from "@/constants/ai-setup";

export type WalletIssue =
  | { kind: "connect"; rejected: boolean }
  | { kind: "network" }
  | { kind: "gas" }
  | { kind: "sameAsAsset" }
  | { kind: "notHeld" }
  | { kind: "tokens"; have: bigint; need: bigint }
  | { kind: "pool"; have: bigint; need: bigint };

type Funds = { asset: bigint; gas: bigint; held: bigint | null };

const units = (value: string, decimals: number) => {
  try {
    return parseUnits(value || "0", decimals);
  } catch {
    return 0n;
  }
};

/**
 * The checks before signing, first failure first. `issue` is undefined while anything is still being read
 * (never treated as a failure), null when everything is green.
 */
export const useWalletChecks = (r: ReviewState, poll: boolean) => {
  const { isConnected, chainId, status } = useAccount();
  const openConnectModal = useClarityConnectModal();
  const dialog = useWalletDialog();
  const [asked, setAsked] = useState(false);
  const funds = useWalletFunds(r.launch ? undefined : r.value("addr"), poll);
  const tokenDecimals = r.launch ? 18 : r.token.data?.decimals;
  const settling = status === "connecting" || status === "reconnecting";

  const check = (f: Funds | undefined): WalletIssue | null | undefined => {
    if (settling) return undefined;
    // the connect dialog closed without a connection: rejected in the wallet, or closed
    if (!isConnected) return { kind: "connect", rejected: asked && dialog === null };
    if (chainId !== AI_SETUP_CHAIN.id) return { kind: "network" };
    if (!f || tokenDecimals === undefined) return undefined;
    if (f.gas === 0n) return { kind: "gas" };
    if (!r.launch) {
      if (r.value("addr").toLowerCase() === AI_SETUP_ASSET.address.toLowerCase()) return { kind: "sameAsAsset" };
      if (!f.held) return { kind: "notHeld" };
      const need = units(r.value("dist"), tokenDecimals);
      if (f.held < need) return { kind: "tokens", have: f.held, need };
    }
    const need = units(r.value("backing"), AI_SETUP_ASSET.decimals);
    if (f.asset < need) return { kind: "pool", have: f.asset, need };
    return null;
  };

  return {
    issue: check(funds.data),
    connect: () => {
      setAsked(true);
      openConnectModal();
    },
    checking: funds.isFetching,
    /** Reads the balances again now and answers with fresh data (before signing, "Check again"). */
    recheck: async () => check((await funds.refetch()).data),
  };
};

export type WalletChecks = ReturnType<typeof useWalletChecks>;
