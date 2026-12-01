"use client";

import { useState, type ReactNode } from "react";
import { formatUnits } from "viem";
import { useAccount, useSwitchChain } from "wagmi";
import Alert from "@/components/Alert/Alert";
import { Button } from "@/components/Button/Button";
import { IssueList } from "@/components/AiSetup/ReviewField";
import StepShell from "@/components/AiSetup/StepShell";
import type { ReviewState } from "@/hooks/useReviewState";
import type { WalletChecks, WalletIssue } from "@/hooks/useWalletChecks";
import { AI_SETUP_ASSET, AI_SETUP_CHAIN, SEPOLIA_FAUCET_URL } from "@/constants/ai-setup";
import { CLAIM_ROOT_DISCORD_URL } from "@/constants/links";
import { BODY_M } from "@/constants/typography";
import { MIN_BACKING, num } from "@/lib/ai-setup/blueprint";
import { amount } from "@/lib/ai-setup/format";
import { roundUnits } from "@/utils/round-units";

const ExternalLink = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="sqrt-btn sqrt-btn--outline sqrt-btn--m">
    <span className="sqrt-btn__label">{children}</span>
  </a>
);

const Actions = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap justify-end gap-3">{children}</div>;

type StepProps = { r: ReviewState; checks: WalletChecks; onBack: () => void; onContinue: () => void };

const WalletStep = ({ r, checks, onBack, onContinue }: StepProps) => {
  const { address } = useAccount();
  const { switchChain } = useSwitchChain();
  const [fixed, setFixed] = useState<string | null>(null);
  const { issue } = checks;
  const unit = AI_SETUP_ASSET.symbol;
  const decimals = r.launch ? 18 : (r.token.data?.decimals ?? 18);

  const checkAgain = (
    <Button size="m" variant="secondary" disabled={checks.checking} onClick={() => void checks.recheck()}>
      Check again
    </Button>
  );

  const lowerPool = (have: bigint) => {
    // whole cents of ROOT, never above what the wallet holds
    const y = Math.floor(Number(formatUnits(have, AI_SETUP_ASSET.decimals)) * 100) / 100;
    if (y < MIN_BACKING) return null;
    return (
      <Button
        size="m"
        onClick={() => {
          r.fix({ backing: String(y) });
          setFixed(`Starting pool lowered to ${amount(y)} ${unit}.`);
        }}
      >
        Lower my starting pool to {amount(y)} {unit}
      </Button>
    );
  };

  const holdButton = (have: bigint) => {
    const held = Math.floor(Number(formatUnits(have, decimals)));
    // keep the plan's share of holdings, inside the 60% to 100% rule
    const share = Math.min(1, Math.max(0.6, num(r.value("dist")) / num(r.value("held")) || 0.8));
    const dist = Math.floor(held * share);
    return (
      <Button
        size="m"
        onClick={() => {
          r.fix({ held: String(held), dist: String(dist) });
          setFixed(`Your community gets ${amount(dist)} ${r.symbol}.`);
        }}
      >
        Use what I hold
      </Button>
    );
  };

  const views: Record<WalletIssue["kind"], (i: WalletIssue) => { line: string; actions: ReactNode }> = {
    connect: (i) => ({
      line: i.kind === "connect" && i.rejected ? "Your wallet didn't connect. Try again." : "Connect the wallet you'll sign with.",
      actions: <Button size="m" onClick={checks.connect}>{i.kind === "connect" && i.rejected ? "Try again" : "Connect your wallet"}</Button>,
    }),
    network: () => ({
      line: `This test runs on ${AI_SETUP_CHAIN.name}.`,
      actions: <Button size="m" onClick={() => switchChain({ chainId: AI_SETUP_CHAIN.id })}>Switch to {AI_SETUP_CHAIN.name}</Button>,
    }),
    gas: () => ({
      line: `You need a little ${AI_SETUP_CHAIN.name} ETH to pay network fees.`,
      actions: <><ExternalLink href={SEPOLIA_FAUCET_URL}>Get Sepolia ETH</ExternalLink>{checkAgain}</>,
    }),
    sameAsAsset: () => ({
      line: `The starting pool pairs your token with ${unit}, so it can't be ${unit} itself. Ask your agent for a plan with another token.`,
      actions: checkAgain,
    }),
    notHeld: () => ({
      line: `This wallet doesn't hold ${r.symbol}. Connect the wallet that does.`,
      actions: <Button size="m" onClick={checks.connect}>Connect another wallet</Button>,
    }),
    tokens: (i) => {
      const { have, need } = i as Extract<WalletIssue, { kind: "tokens" }>;
      return {
        line: `Your wallet holds ${roundUnits(have, decimals)} ${r.symbol}. The plan needs ${roundUnits(need, decimals)}.`,
        actions: <>{holdButton(have)}{checkAgain}</>,
      };
    },
    pool: (i) => {
      const { have, need } = i as Extract<WalletIssue, { kind: "pool" }>;
      return {
        line: `You need ${roundUnits(need, AI_SETUP_ASSET.decimals)} ${unit}. Your wallet has ${roundUnits(have, AI_SETUP_ASSET.decimals)}.`,
        actions: <><ExternalLink href={CLAIM_ROOT_DISCORD_URL}>Get ROOT on Discord</ExternalLink>{lowerPool(have)}{checkAgain}</>,
      };
    },
  };
  const view = issue ? views[issue.kind](issue) : null;
  const smallPool = r.notes.filter((n) => n.key === "backing");

  return (
    <StepShell
      n={4}
      title="Connect your wallet"
      line="sqrtDAO checks it's ready before you sign."
      onBack={onBack}
      onContinue={onContinue}
      canContinue={issue === null}
      missing={issue === undefined ? "Checking your wallet…" : view?.line}
    >
      {fixed && <p className={`${BODY_M} w-full font-bold text-success`}>{fixed}</p>}
      {issue === undefined && <p className={`${BODY_M} w-full text-secondary`}>Checking your wallet…</p>}
      {view && <Alert tone="live" title={view.line} action={<Actions>{view.actions}</Actions>} />}
      {issue === null && (
        <Alert title={`Ready to sign: ${address?.slice(0, 6)}…${address?.slice(-4)} on ${AI_SETUP_CHAIN.name} has enough ${AI_SETUP_CHAIN.name} ETH, ${unit}${r.launch ? "" : ` and ${r.symbol}`}.`} />
      )}
      {smallPool.length > 0 && (
        <div className="w-full">
          <IssueList issues={smallPool} />
        </div>
      )}
    </StepShell>
  );
};

export default WalletStep;
