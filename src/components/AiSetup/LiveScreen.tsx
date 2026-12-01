"use client";

import type { ReactNode } from "react";
import { IconBrandDiscord, IconBrandTelegram, IconBrandX } from "@tabler/icons-react";
import type { Address } from "viem";
import Alert from "@/components/Alert/Alert";
import { WizardShell, WizardTitle } from "@/components/WizardShell/WizardShell";
import CopyButton from "@/components/AiSetup/CopyButton";
import TokenCard from "@/components/AiSetup/TokenCard";
import { useDistributorStart, useDistributorToken, useOnChainToken } from "@/hooks/useAiSetupChain";
import { AI_SETUP_DEMO_NOTE, distributionUrl, SHARE_URLS } from "@/constants/ai-setup";
import { AI_SETUP_BASE_URL } from "@/constants/ai-setup-url";
import { BODY_L, BODY_M } from "@/constants/typography";
import { utcDateTime } from "@/lib/ai-setup/format";

const ShareLink = ({ href, icon, children, onClick }: { href: string; icon: ReactNode; children: string; onClick?: () => void }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} className="sqrt-btn sqrt-btn--outline sqrt-btn--m">
    <span className="sqrt-btn__icon" aria-hidden="true">{icon}</span>
    <span className="sqrt-btn__label">{children}</span>
  </a>
);

type LiveScreenProps = {
  distributor: Address;
  title: string;
  /** The logo just uploaded; its on-chain copy can take a moment to appear. */
  logo?: string | null;
  /** Known right after signing; a reopened plan link reads it from the distributor. */
  startMs?: number;
};

/** Shown right after signing, and whenever the plan link is opened again. */
const LiveScreen = ({ distributor, title, logo, startMs }: LiveScreenProps) => {
  // read from the chain, so it also works when the plan link is reopened later
  const token = useOnChainToken(useDistributorToken(distributor)).data;
  const link = distributionUrl(distributor, AI_SETUP_BASE_URL);
  const readStart = useDistributorStart(distributor, startMs === undefined);
  const start = startMs ?? readStart;
  // the undated text only if the start time can't be read
  const post = start
    ? `My token distribution on sqrtDAO starts ${utcDateTime(start)}. Join in:`
    : "My token distribution is coming to sqrtDAO. Join in:";
  const handBack = `My distribution is ready: ${link}. Let's write the launch post.`;

  return (
    <WizardShell>
      <WizardTitle title={title} />
      <Alert title={AI_SETUP_DEMO_NOTE} />
      {token && (
        <TokenCard name={token.name} symbol={token.symbol} totalTokens={token.totalSupplyTokens} avatar={logo || token.avatar} />
      )}

      <section className="flex w-full flex-col gap-4 rounded-(--radius-l) border border-subtle bg-surface p-4 sm:p-6">
        <a href={link} className="font-display text-h3 font-semibold break-all text-primary underline underline-offset-4">
          {link}
        </a>
        <div className="flex flex-wrap gap-3">
          <CopyButton text={link} label="Copy link" />
          <ShareLink href={SHARE_URLS.x(post, link)} icon={<IconBrandX size={16} />}>
            X
          </ShareLink>
          <ShareLink
            href={SHARE_URLS.discord}
            icon={<IconBrandDiscord size={16} />}
            onClick={() => void navigator.clipboard.writeText(`${post} ${link}`).catch(() => {})}
          >
            Discord
          </ShareLink>
          <ShareLink href={SHARE_URLS.telegram(post, link)} icon={<IconBrandTelegram size={16} />}>
            Telegram
          </ShareLink>
        </div>
      </section>

      <section className="flex w-full flex-col gap-3 rounded-(--radius-l) border border-subtle p-4 sm:p-6">
        <h2 className={`${BODY_L} font-bold text-primary`}>Hand it back to your agent</h2>
        <p className={`${BODY_M} rounded-m bg-surface p-3 break-all text-secondary`}>{handBack}</p>
        <div className="flex justify-end">
          <CopyButton text={handBack} label="Copy message" />
        </div>
      </section>

      <p className={`${BODY_L} w-full font-bold text-primary`}>
        That&apos;s it. Once it starts, it runs on its own. Go back to building, shipping and marketing.
      </p>
    </WizardShell>
  );
};

export default LiveScreen;
