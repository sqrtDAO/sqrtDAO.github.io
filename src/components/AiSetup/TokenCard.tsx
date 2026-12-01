import type { ReactNode } from "react";
import TokenAvatar from "@/components/TokenAvatar/TokenAvatar";
import { AI_SETUP_NETWORK_LABEL } from "@/constants/ai-setup";
import { BODY_M, BODY_S } from "@/constants/typography";
import { amount } from "@/lib/ai-setup/format";

type TokenCardProps = {
  name: string;
  symbol: string;
  totalTokens: number;
  /** An image URL or `ipfs://` value, or a custom slot (the logo uploader). */
  avatar?: string | null;
  avatarSlot?: ReactNode;
  /** Extra rows, e.g. what the wallet holds. */
  extra?: [string, string][];
};

/** The token at a glance: avatar beside its general information. Side by side on desktop, stacked on mobile. */
const TokenCard = ({ name, symbol, totalTokens, avatar, avatarSlot, extra = [] }: TokenCardProps) => {
  const rows: [string, string][] = [
    ["Name", name],
    ["Symbol", symbol],
    ["Total tokens", amount(totalTokens)],
    ["Network", AI_SETUP_NETWORK_LABEL],
    ...extra,
  ];
  return (
    <div className="flex w-full flex-col gap-5 rounded-(--radius-l) border border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:p-6">
      {avatarSlot ?? <TokenAvatar seed={symbol} imageUrl={avatar ?? undefined} size={120} className="shrink-0" />}
      <dl className="grid min-w-0 flex-1 grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className={`${BODY_S} text-tertiary`}>{label}</dt>
            <dd className={`${BODY_M} min-w-0 break-words text-primary`}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

export default TokenCard;
