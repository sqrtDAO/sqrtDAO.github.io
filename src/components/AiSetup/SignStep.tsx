"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { IconAlertCircle, IconCircleCheckFilled, IconLoader3 } from "@tabler/icons-react";
import Alert from "@/components/Alert/Alert";
import LiveScreen from "@/components/AiSetup/LiveScreen";
import TokenCard from "@/components/AiSetup/TokenCard";
import { Button } from "@/components/Button/Button";
import { WizardShell, WizardTitle } from "@/components/WizardShell/WizardShell";
import { useRecentLaunch } from "@/hooks/useAiSetupChain";
import { useAiSetupSign, type StepId, type StepStatus } from "@/hooks/useAiSetupSign";
import type { ReviewState } from "@/hooks/useReviewState";
import type { WalletChecks } from "@/hooks/useWalletChecks";
import { AI_SETUP_ASSET, AI_SETUP_CHAIN, AI_SETUP_DEMO_NOTE, distributionUrl } from "@/constants/ai-setup";
import { BODY_L, BODY_M, BODY_S } from "@/constants/typography";
import { formatDayMonth, num } from "@/lib/ai-setup/blueprint";
import { toChainAmounts } from "@/lib/ai-setup/sign/amounts";
import { getExplorerUrl } from "@/utils/chain-utils";

const STATUS_TEXT: Record<StepStatus, string> = {
  waiting: "Waiting",
  wallet: "Confirm in your wallet",
  confirming: "Confirming…",
  done: "Confirmed",
  skipped: "Already done",
  failed: "Failed",
};

const Row = ({ ok, busy, title, detail }: { ok: boolean; busy?: boolean; title: string; detail?: ReactNode }) => (
  <li className="flex items-start gap-3 border-t border-subtle pt-3 first:border-0 first:pt-0">
    {busy ? (
      <IconLoader3 size={24} className="shrink-0 animate-spin text-secondary" aria-label="In progress" />
    ) : ok ? (
      <IconCircleCheckFilled size={24} className="shrink-0 text-success" aria-label="Done" />
    ) : (
      <IconAlertCircle size={24} className="shrink-0 text-secondary" aria-hidden="true" />
    )}
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <p className={`${BODY_M} font-bold text-primary`}>{title}</p>
      {detail && <p className={`${BODY_S} break-words text-secondary`}>{detail}</p>}
    </div>
  </li>
);

type SignStepProps = {
  r: ReviewState;
  startMs: number;
  checks: WalletChecks;
  onBack: () => void;
  /** The wallet stopped passing its checks before anything was sent. */
  onWalletProblem: () => void;
  /** Where a failed step can be fixed: the start time (step 2) or the wallet (step 4). */
  onGoTo: (step: "date" | "wallet") => void;
};

const SignStep = ({ r, startMs, checks, onBack, onWalletProblem, onGoTo }: SignStepProps) => {
  const { bp, plan, launch, symbol } = r;
  const token = r.token.data;
  const unit = AI_SETUP_ASSET.symbol;
  const tokenDecimals = launch ? 18 : token?.decimals;
  const amounts =
    tokenDecimals === undefined || plan.epochs === undefined
      ? null
      : toChainAmounts(bp, { tokenDecimals, assetDecimals: AI_SETUP_ASSET.decimals, startMs, epochs: plan.epochs });
  const sign = useAiSetupSign({
    hash: r.hash,
    bp,
    amounts,
    logo: launch ? (r.avatar.file ?? r.logoPreview) : null,
    token: token && { name: token.name, symbol: token.symbol, avatar: token.avatar },
    protocolFeeBps: r.config?.protocolFeeBps,
  });

  const labels: Record<StepId, string> = {
    token: `Create your token ${symbol}`,
    wrap: `Wrap ${AI_SETUP_CHAIN.nativeCurrency.symbol} for the starting pool`,
    approveAsset: `Let sqrtDAO use your ${unit}`,
    approveToken: `Let sqrtDAO use your ${symbol}`,
    create: "Create your distribution and starting pool",
  };
  const busy = (s?: StepStatus) => s === "wallet" || s === "confirming";
  const started = Object.values(sign.status).some(Boolean);

  // A wallet or account switch before anything is sent goes back to the wallet step. Once a transaction is
  // out, balances move by design (the pool takes the ROOT), so the checks no longer apply.
  const walletProblem = !!checks.issue && !started && !sign.running && !sign.distributor;
  useEffect(() => {
    if (walletProblem) onWalletProblem();
  }, [walletProblem, onWalletProblem]);

  // Duplicate guard: only before anything is sent (a resumed launch would find its own token) and only a warning.
  const recent = useRecentLaunch(launch ? { symbol } : { token: r.value("addr") });
  const [launchAgain, setLaunchAgain] = useState(false);
  const duplicate = recent && !started && !launchAgain ? recent : null;
  const canSign = checks.issue === null && sign.ready && !sign.running && sign.error?.kind !== "start";

  // Which token ran short: the failed step says so, or the wallet checks do (the create step spends both).
  const issue = checks.issue?.kind;
  const shortToken =
    sign.error?.token ?? (issue === "pool" ? unit : issue === "tokens" || issue === "notHeld" ? symbol : `${unit} or ${symbol}`);
  const errorText = sign.error?.kind === "funds" ? `Your wallet doesn't have enough ${shortToken} for this step.` : sign.error?.message;
  const fix =
    sign.error?.kind === "start"
      ? { label: "Pick a new start time", to: "date" as const }
      : sign.error?.kind === "funds"
        ? { label: "Check your wallet", to: "wallet" as const }
        : null;

  // Balances are read again right before the first transaction.
  const start = async () => {
    if (!started && (await checks.recheck())) return onWalletProblem();
    void sign.run();
  };

  if (sign.distributor)
    return <LiveScreen distributor={sign.distributor} title="Your distribution is ready" startMs={startMs} logo={launch ? r.logoPreview : undefined} />;

  return (
    <WizardShell>
      <WizardTitle title="Sign and launch" description="Each step opens your wallet. Nothing is sent until you confirm it there." />
      <Alert title={AI_SETUP_DEMO_NOTE} />
      <TokenCard
        name={launch ? r.value("name") : (token?.name ?? "")}
        symbol={symbol}
        totalTokens={launch ? num(r.value("supply")) : (token?.totalSupplyTokens ?? NaN)}
        avatar={launch ? r.logoPreview : token?.avatar}
      />

      <section className="flex w-full flex-col gap-3 rounded-(--radius-l) border border-subtle p-4 sm:p-5">
        <h2 className={`${BODY_L} font-bold text-primary`}>Transactions</h2>
        <ol className="flex flex-col gap-3">
          {sign.steps.map((id, i) => {
            const s = sign.status[id] ?? "waiting";
            return (
              <Row
                key={id}
                ok={s === "done" || s === "skipped"}
                busy={busy(s)}
                title={`${i + 1}. ${labels[id]}`}
                detail={sign.error?.step === id ? errorText : STATUS_TEXT[s]}
              />
            );
          })}
        </ol>
      </section>

      {fix && errorText && (
        <Alert
          tone="live"
          title={errorText}
          action={
            <Button size="m" onClick={() => onGoTo(fix.to)}>
              {fix.label}
            </Button>
          }
        />
      )}
      {started && checks.issue && (
        <Alert tone="live" title="Your wallet changed. Switch back to the wallet and network you started with to continue." />
      )}

      {duplicate && (
        <Alert
          tone="live"
          title={`You already launched ${launch ? symbol : `a distribution for ${symbol}`} from this wallet on ${formatDayMonth(duplicate.ms)}. Launch it again?`}
          action={
            <div className="flex flex-wrap justify-end gap-3">
              <Link
                href={duplicate.distributor ? distributionUrl(duplicate.distributor) : `${getExplorerUrl(AI_SETUP_CHAIN.id)}/token/${duplicate.address}`}
                className="sqrt-btn sqrt-btn--outline sqrt-btn--m"
              >
                <span className="sqrt-btn__label">Open the existing one</span>
              </Link>
              <Button
                size="m"
                disabled={!canSign}
                onClick={() => {
                  setLaunchAgain(true);
                  void start();
                }}
              >
                Launch again
              </Button>
            </div>
          }
        />
      )}

      <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" disabled={sign.running} onClick={onBack}>
          Back
        </Button>
        {!duplicate && (
          <Button disabled={!canSign} onClick={() => void start()}>
            {sign.error ? "Try again" : started ? "Continue signing" : "Start signing"}
          </Button>
        )}
      </div>
    </WizardShell>
  );
};

export default SignStep;
