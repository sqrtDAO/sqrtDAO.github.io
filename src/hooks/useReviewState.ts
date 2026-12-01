"use client";

import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { useAvatarPicker } from "@/hooks/useAvatarPicker";
import { useFactoryConfig, useOnChainToken } from "@/hooks/useAiSetupChain";
import { AI_SETUP_ASSET } from "@/constants/ai-setup";
import { AI_SETUP_BASE_URL } from "@/constants/ai-setup-url";
import {
  buildPlan,
  formatDayMonth,
  GROUPS,
  HACKATHON_PRIZE_UNTIL,
  toLink,
  validate,
  type Blueprint,
  type Fields,
  type Group,
  type Issue,
  type Key,
} from "@/lib/ai-setup/blueprint";
import { hackathonFitsOnChain } from "@/lib/ai-setup/demo-split";
import { clearProgress, loadLogo, loadProgress, saveLogo, saveProgress } from "@/lib/ai-setup/progress";

export type Changes = Partial<Record<Key, string>>;
export const GROUP_LIST = Object.keys(GROUPS) as Group[];
const NOTE_KEYS: Key[] = ["backing", "mkt", "mint", "holders", "mech", "receiver"];

const snapshotOf = (fields: Fields, g: Group) => (GROUPS[g] as Key[]).map((k) => fields[k]?.value ?? "").join("|");

/** Everything the review steps share: the plan as edited, its checks, and the Founder's progress (saved per plan link). */
export const useReviewState = (hash: string, blueprint: Blueprint) => {
  const [saved] = useState(() => loadProgress(hash));
  const [savedLogo] = useState(() => loadLogo(hash));
  const [fields, setFields] = useState(saved.fields ?? blueprint.fields);
  const [date, setDate] = useState(saved.date ?? "");
  const [time, setTime] = useState(saved.time ?? "18:00");
  const [confirmed, setConfirmed] = useState(saved.confirmed ?? {});
  const [tokenChecked, setTokenChecked] = useState(saved.tokenChecked ?? false);
  const avatar = useAvatarPicker();
  const { address } = useAccount();
  const config = useFactoryConfig().data;
  const launch = blueprint.type === "launch";
  const token = useOnChainToken(launch ? undefined : fields.addr?.value);

  useEffect(() => {
    saveProgress(hash, { fields, date, time, confirmed, tokenChecked });
  }, [hash, fields, date, time, confirmed, tokenChecked]);

  const original = blueprint.fields;
  // A value back at the agent's keeps the agent's source; anything else is the Founder's.
  const applied = (prev: Fields, changes: Changes) => {
    const next = { ...prev };
    for (const [k, value] of Object.entries(changes) as [Key, string][])
      next[k] = { value, source: original[k]?.value === value ? original[k]!.source : "founder" };
    return next;
  };
  const edit = (changes: Changes) => setFields((prev) => applied(prev, changes));
  /** A fix the Founder chose knowingly (wallet step): groups that were checked stay checked. */
  const fix = (changes: Changes) => {
    const next = applied(fields, changes);
    setFields(next);
    setConfirmed((c) => {
      const out = { ...c };
      for (const g of GROUP_LIST) if (c[g] === snapshotOf(fields, g)) out[g] = snapshotOf(next, g);
      return out;
    });
  };

  const bp = { ...blueprint, fields };
  const unit = AI_SETUP_ASSET.symbol;
  const value = (k: Key) => fields[k]?.value ?? "";
  const symbol = launch ? value("symbol") || "tokens" : (token.data?.symbol ?? "tokens");
  const startMs = date && time ? Date.parse(`${date}T${time}Z`) : undefined;
  const report = validate(bp, {
    startMs,
    wallet: address,
    unit,
    ...config,
    allowNormalSplit: !hackathonFitsOnChain(config),
    hasPool: token.data?.hasPool,
  });
  const plan = buildPlan(bp, startMs);
  const issues: Issue[] = [...Object.values(report.fields).flatMap((f) => f!.issues), ...report.general];
  const blockers = [...new Set(issues.filter((i) => i.severity === "block" && i.key !== "start").map((i) => i.message))];

  const isChecked = (g: Group) => confirmed[g] === snapshotOf(fields, g);
  const setChecked = (g: Group, on: boolean) => setConfirmed((c) => ({ ...c, [g]: on ? snapshotOf(fields, g) : undefined }));

  const prizeNote =
    value("split") === "hackathon" && (plan.endMs === undefined || plan.endMs < HACKATHON_PRIZE_UNTIL)
      ? [{ key: "start" as const, severity: "warn" as const, message: `To be eligible for Hackathon prizes, keep it running until at least ${formatDayMonth(HACKATHON_PRIZE_UNTIL)}.` }]
      : [];
  const notes = [
    ...issues.filter((i) => NOTE_KEYS.includes(i.key as Key) && (i.severity !== "block" || i.key === "mech")),
    ...prizeNote,
  ];
  const startIssues = report.general.filter((i) => i.key === "start");
  const logoPreview = avatar.preview ?? (savedLogo === "lost" ? null : savedLogo);

  return {
    hash,
    blueprint,
    bp,
    original,
    launch,
    token,
    config,
    unit,
    value,
    symbol,
    edit,
    fix,
    report,
    plan,
    notes,
    blockers,
    date,
    setDate,
    time,
    setTime,
    startMs,
    startIssues,
    isChecked,
    setChecked,
    tokenChecked,
    setTokenChecked,
    avatar,
    logoPreview,
    logoLost: savedLogo === "lost" && !avatar.preview,
    saveLogo: (file: File) => saveLogo(hash, file),
    done: {
      choices: GROUP_LIST.every(isChecked) && blockers.length === 0,
      date: !startIssues.some((i) => i.severity === "block"),
      // unknown (undefined) while the token is still being read
      logo: launch ? !!logoPreview : token.data ? tokenChecked : undefined,
    },
    reviseMessage: `Please revise my sqrtDAO plan. Here are my current settings: ${toLink(bp, AI_SETUP_BASE_URL)}`,
    startOver: () => {
      clearProgress(hash);
      window.location.reload();
    },
  };
};

export type ReviewState = ReturnType<typeof useReviewState>;
