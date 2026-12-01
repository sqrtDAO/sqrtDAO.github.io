"use client";

import type { ReactNode } from "react";
import Input from "@/components/Input/Input";
import TextArea from "@/components/TextArea/TextArea";
import Segmented from "@/components/Segmented/Segmented";
import ReviewField, { fieldState } from "@/components/AiSetup/ReviewField";
import type { ReviewState } from "@/hooks/useReviewState";
import { BODY_M, BODY_S } from "@/constants/typography";
import { decimalOnlyModifier as decimal, numberOnlyModifier, uppercaseModifier } from "@/utils/modifier";
import { DEFAULT_SHARE, LINK_KEYS, LINK_LABELS, MAX_DESCRIPTION, PRESET_OPTIONS, type Group, type Key } from "@/lib/ai-setup/blueprint";
import { amount, money } from "@/lib/ai-setup/format";

type TextOptions = {
  official?: string;
  suffix?: string;
  modifier?: (v: string) => string;
  hint?: string;
  /** The stored value an empty input stands for ("min", "wallet"). */
  empty?: string;
  placeholder?: string;
  disabled?: boolean;
};

const ReadOnly = ({ label, official, children }: { label: string; official?: string; children: ReactNode }) => (
  <ReviewField label={label} official={official}>
    <p className={`${BODY_M} text-secondary`}>{children}</p>
  </ReviewField>
);

/** The fields of one group, edited inline on "Confirm your choices". */
const GroupEditor = ({ r, group }: { r: ReviewState; group: Group }) => {
  const { value, edit, plan, unit, symbol } = r;
  const edited = (k: Key) => value(k) !== (r.original[k]?.value ?? "");
  const issues = (k: Key) => r.report.fields[k]?.issues ?? [];
  const blocked = (k: Key) => issues(k).some((i) => i.severity === "block");

  const text = (k: Key, label: string, o: TextOptions = {}) => {
    const shown = o.empty !== undefined && value(k) === o.empty ? "" : value(k);
    const onChange = (v: string) => {
      const next = o.modifier ? o.modifier(v) : v;
      edit({ [k]: next === "" && o.empty !== undefined ? o.empty : next });
    };
    return (
      <ReviewField key={k} label={label} official={o.official} edited={edited(k)} issues={issues(k)} hint={o.hint}>
        <Input state={fieldState(shown, onChange)} suffix={o.suffix} placeholder={o.placeholder} error={blocked(k)} disabled={o.disabled} />
      </ReviewField>
    );
  };

  const choice = (k: Key, label: string, options: [string, string][], official?: string, hint?: string, onPick?: (v: string) => void) => (
    <ReviewField key={k} label={label} official={official} edited={edited(k)} issues={issues(k)} hint={hint}>
      <div className="w-full overflow-x-auto">
        <Segmented
          items={options.map(([, l]) => l)}
          activeIndex={Math.max(0, options.findIndex(([v]) => v === value(k)))}
          onChange={(i) => (onPick ?? ((v) => edit({ [k]: v })))(options[i][0])}
        />
      </div>
    </ReviewField>
  );

  const hackathon = value("split") === "hackathon";

  const groups: Record<Group, ReactNode> = {
    token: (
      <>
        {r.launch && (
          <>
            {text("name", "Token name", { hint: "3 to 32 characters. It can't copy another project or brand." })}
            {text("symbol", "Symbol", { modifier: uppercaseModifier, hint: "3 to 6 letters or numbers." })}
            {text("supply", "Total tokens", { official: "Total Supply", modifier: numberOnlyModifier })}
          </>
        )}
        <ReviewField label="Description" edited={edited("desc")} issues={issues("desc")}
          hint={`${value("desc").length}/${MAX_DESCRIPTION}. Only about your project and token.`}>
          <TextArea state={fieldState(value("desc"), (v) => edit({ desc: v }))} />
        </ReviewField>
        {LINK_KEYS.map((k) => text(k, LINK_LABELS[k], { placeholder: "https://…" }))}
        {/* the on-chain profile has no fields for these (see TokenProfile) */}
        {(value("tg") || value("docs")) && (
          <p className={`${BODY_S} text-live`}>Telegram and Docs links can&apos;t be saved to your token yet.</p>
        )}
      </>
    ),
    tokens: (
      <>
        {r.launch
          ? text("dist", "Tokens for your community", { official: "Supply to Distribute", suffix: "% of all tokens", modifier: decimal })
          : text("dist", "Tokens for your community", { official: "Supply to Distribute", suffix: symbol, modifier: decimal })}
        <ReadOnly label="Tokens you keep" official="Founder's allocation">
          {amount(plan.kept)} {symbol}
        </ReadOnly>
        {text("price", "Starting price", { official: "Initial price", suffix: `${unit} per token`, modifier: decimal })}
        {text("backing", "Starting pool", { official: "Initial liquidity", suffix: unit, modifier: decimal, hint: "This money stays in the pool for good." })}
        <ReadOnly label="Tokens in the starting pool" official="Calculated">
          {amount(plan.poolTokens)} {symbol}
        </ReadOnly>
      </>
    ),
    timing: (
      <>
        {choice("release", "How tokens are released", [["time", "Time-based: you set how long it runs"], ["epoch", "Epoch-based: you set the number of Epochs"]], "Release type")}
        {value("release") === "epoch" ? (
          <>
            {text("epochs", "Number of Epochs", { modifier: numberOnlyModifier })}
            {text("perEpoch", "Tokens per Epoch", { official: "Release per Epoch", suffix: symbol, modifier: decimal })}
          </>
        ) : (
          <>
            {choice("preset", "Plan length", PRESET_OPTIONS, "Preset")}
            {text("months", "How long it runs", { official: "Duration", suffix: "months", modifier: numberOnlyModifier })}
          </>
        )}
        {text("epochDays", "Epoch duration", { suffix: "days", modifier: decimal })}
        <ReadOnly label="Release curve" official="Curve">Flat: the same amount every Epoch</ReadOnly>
        {text("claim", "Wait before claiming", { official: "Claim delay", suffix: "days", modifier: numberOnlyModifier, empty: "min", placeholder: "Shortest possible" })}
        {text("minp", "Smallest amount someone can put in", { official: "Minimum Participation", suffix: unit, modifier: decimal })}
      </>
    ),
    money: (
      <>
        <ReadOnly label={`For every ${money(100, unit)} raised`} official="Fund split">
          {`${money(plan.per100.fee, unit)} protocol fee, ${money(plan.per100.founder, unit)} to you, ${money(plan.per100.anchor, unit)} to Price Anchor, which supports your token's price`}
        </ReadOnly>
        {choice("split", "Split", [["hackathon", "Hackathon"], ["normal", "Normal"]], "Fund split mode", undefined, (v) =>
          edit({ split: v, share: String(DEFAULT_SHARE[v as keyof typeof DEFAULT_SHARE]) }),
        )}
        {text("share", "Your share", {
          official: "Founder share",
          suffix: "%",
          modifier: decimal,
          disabled: hackathon,
          hint: hackathon ? "Fixed during the Hackathon." : `Taken from what's left after the ${plan.per100.fee}% protocol fee.`,
        })}
        {choice("pair", "Paid in", [["USDT", "USDT"], ["USDC", "USDC"], ["ETH", "ETH"]], "Paired token", `Paid in ${unit} on this test run.`)}
        {text("receiver", "Where your share goes", { official: "Founder receiving address", empty: "wallet", placeholder: "The wallet you sign with" })}
      </>
    ),
  };

  return <div className="flex w-full flex-col gap-5 pt-2">{groups[group]}</div>;
};

export default GroupEditor;
