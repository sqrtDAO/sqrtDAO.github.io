"use client";

// DEMO ONLY. Mirrors LaunchWizard onLaunch and DistributeWizard onConfirm/approveIfNeeded. Replace with shared functions when AI Setup goes to production.
import { useState } from "react";
import type { Address, Hash } from "viem";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import { AI_SETUP_ASSET, AI_SETUP_CHAIN } from "@/constants/ai-setup";
import { showToast } from "@/hooks/useToast";
import { founderBps, type Blueprint, type Key } from "@/lib/ai-setup/blueprint";
import { loadSign, markLive, saveSign, type SignProgress } from "@/lib/ai-setup/progress";
import type { ChainAmounts } from "@/lib/ai-setup/sign/amounts";
import { classify, START_EXPIRED, type SignError } from "@/lib/ai-setup/sign/errors";
import {
  approveIfNeeded,
  createLiquidityAndDistribution,
  createToken,
  distributorFromHash,
  factoryAddress,
  revertReason,
  startStillValid,
  tokenFromHash,
  wrapIfNeeded,
} from "@/lib/ai-setup/sign/transactions";
import { predictCid, requestDistributionUploadLink, requestUploadLink, uploadToIpfs } from "@/utils/avatar-api";
import { trackClarityEvent } from "@/utils/clarity";
import { tokenMetadataEntries } from "@/utils/token-metadata";
import { normalizeUrl } from "@/utils/url";

export type StepId = "token" | "wrap" | "approveAsset" | "approveToken" | "create";
export type StepStatus = "waiting" | "wallet" | "confirming" | "done" | "skipped" | "failed";

type SignInput = {
  hash: string;
  bp: Blueprint;
  amounts: ChainAmounts | null;
  /** Launchpad: the logo picked on the review screen (a data URL after a reload). */
  logo: File | string | null;
  /** Distributor: identity and current logo read on-chain. */
  token?: { name: string; symbol: string; avatar: string };
  protocolFeeBps?: bigint;
};

const toFile = async (logo: File | string | null) =>
  typeof logo === "string" ? new File([await (await fetch(logo)).blob()], "logo") : logo;

const upload = async (link: Promise<{ upload_url: string }>, cid: string, file: File) => {
  try {
    if ((await uploadToIpfs(file, (await link).upload_url)) !== cid) throw new Error("CID mismatch");
  } catch (e) {
    console.error(e);
    showToast("aiSetup.logoFailed");
  }
};

export const useAiSetupSign = ({ hash, bp, amounts, logo, token, protocolFeeBps }: SignInput) => {
  const { address } = useAccount();
  const { data: wallet } = useWalletClient({ chainId: AI_SETUP_CHAIN.id });
  const pub = usePublicClient({ chainId: AI_SETUP_CHAIN.id });
  const launch = bp.type === "launch";
  const v = (k: Key) => bp.fields[k]?.value ?? "";
  const tokenKey = [v("name"), v("symbol"), v("supply")].join("|");

  const steps: StepId[] = [
    ...(launch ? (["token"] as const) : []),
    ...(AI_SETUP_ASSET.native ? (["wrap"] as const) : []),
    "approveAsset",
    "approveToken",
    "create",
  ];
  const [status, setStatus] = useState<Partial<Record<StepId, StepStatus>>>(() => {
    const saved = loadSign(hash).token;
    return { token: saved?.address && saved.key === tokenKey ? "done" : undefined };
  });
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<SignError | null>(null);
  const [distributor, setDistributor] = useState<Address>();

  const run = async () => {
    if (running || !wallet || !pub || !address || !amounts || protocolFeeBps === undefined) return;
    const c = { wallet, pub, account: address };
    const save = (next: Partial<SignProgress>) => saveSign(hash, { ...loadSign(hash), ...next });
    const set = (id: StepId, s: StepStatus) => setStatus((prev) => ({ ...prev, [id]: s }));
    let current: StepId = steps[0];
    const begin = (id: StepId) => {
      current = id;
      set(id, "wallet");
      return () => set(id, "confirming");
    };

    setRunning(true);
    setError(null);
    trackClarityEvent("blueprint_sign_started");
    try {
      // Re-check the start time against the chain's clock before anything is signed.
      if (!(await startStillValid(pub, amounts.startTimestamp))) throw new Error(START_EXPIRED);
      const logoFile = await toFile(logo);
      let cid: string | null = null;
      if (logoFile) cid = await predictCid(logoFile).catch(() => null);
      const avatar = cid ? `ipfs://${cid}` : (token?.avatar ?? "");
      const profile = {
        avatar,
        description: v("desc"),
        website: normalizeUrl(v("web")),
        github: normalizeUrl(v("gh")),
        x: normalizeUrl(v("x")),
        discord: normalizeUrl(v("dc")),
      };
      const name = launch ? v("name") : token!.name;
      const symbol = launch ? v("symbol") : token!.symbol;

      let tokenAddress = v("addr") as Address;
      if (launch) {
        const saved = loadSign(hash).token;
        if (saved?.key === tokenKey && saved.address) tokenAddress = saved.address;
        else {
          const confirming = begin("token");
          if (saved?.key === tokenKey) {
            confirming();
            tokenAddress = await tokenFromHash(pub, saved.hash);
          } else {
            tokenAddress = await createToken(c, { name, symbol, totalSupply: amounts.totalSupply, profile }, (h) => {
              save({ token: { key: tokenKey, hash: h }, create: undefined });
              confirming();
            });
          }
          save({ token: { key: tokenKey, hash: loadSign(hash).token!.hash, address: tokenAddress } });
          if (cid && logoFile) void upload(requestUploadLink(tokenAddress, cid, AI_SETUP_CHAIN.id), cid, logoFile);
        }
        set("token", "done");
      }

      const factory = factoryAddress(wallet);
      if (AI_SETUP_ASSET.native) {
        const wrapped = await wrapIfNeeded(c, amounts.participationAmount, begin("wrap"));
        set("wrap", wrapped ? "done" : "skipped");
      }
      const assetApproved = await approveIfNeeded(c, AI_SETUP_ASSET.address, factory, amounts.participationAmount, begin("approveAsset"));
      set("approveAsset", assetApproved ? "done" : "skipped");
      const tokenApproved = await approveIfNeeded(c, tokenAddress, factory, amounts.community, begin("approveToken"));
      set("approveToken", tokenApproved ? "done" : "skipped");

      // Approvals and wallet prompts can take long enough for a near start to expire.
      const confirming = begin("create");
      let createHash = loadSign(hash).create?.hash;
      if (!createHash) {
        if (!(await startStillValid(pub, amounts.startTimestamp))) throw new Error(START_EXPIRED);
        createHash = await createLiquidityAndDistribution(
          c,
          {
            token: tokenAddress,
            asset: AI_SETUP_ASSET,
            amounts,
            founderBps: founderBps(Number(v("share"))),
            protocolFeeBps,
            receiver: v("receiver") === "wallet" ? address : (v("receiver") as Address),
            metadata: tokenMetadataEntries(name, symbol, profile).filter((e) => e.value.trim() !== ""),
          },
          (h: Hash) => save({ create: { hash: h } }),
        );
      }
      confirming();
      const created = await distributorFromHash(pub, createHash);
      // the plan is done: its saved progress goes, and reopening the link shows it as live
      markLive(hash, created);
      set("create", "done");
      setDistributor(created);
      trackClarityEvent("blueprint_sign_completed");
      if (cid && logoFile) void upload(requestDistributionUploadLink(created, cid, AI_SETUP_CHAIN.id), cid, logoFile);
    } catch (e) {
      console.error(e);
      const raw = e instanceof Error && e.message === START_EXPIRED ? START_EXPIRED : revertReason(e);
      // a transaction that reverted is final, so the next try sends a fresh one
      if (/reverted/.test(raw)) save(current === "token" ? { token: undefined } : current === "create" ? { create: undefined } : {});
      set(current, "failed");
      // the token a step spends, when the step alone tells us (the create step spends both)
      const stepToken = ({ approveAsset: AI_SETUP_ASSET.symbol, approveToken: launch ? v("symbol") : token?.symbol, wrap: "ETH" } as Partial<Record<StepId, string>>)[current];
      setError({ step: current, ...classify(e, raw, stepToken) });
    } finally {
      setRunning(false);
    }
  };

  return { steps, status, running, error, distributor, run, ready: !!wallet && !!pub && !!amounts };
};
