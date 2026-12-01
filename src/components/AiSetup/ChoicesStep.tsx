"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/Button/Button";
import GroupEditor from "@/components/AiSetup/GroupEditor";
import { IssueList, Tag } from "@/components/AiSetup/ReviewField";
import StepShell from "@/components/AiSetup/StepShell";
import { GROUP_LIST, type ReviewState } from "@/hooks/useReviewState";
import { BODY_L, BODY_M } from "@/constants/typography";
import { GROUPS, num, plural, type Group, type Key } from "@/lib/ai-setup/blueprint";
import { amount, money } from "@/lib/ai-setup/format";

const GROUP_TITLES: Record<Group, string> = {
  token: "Your token",
  tokens: "Who gets the tokens",
  timing: "Timing",
  money: "Where the money goes",
};

type StepProps = { r: ReviewState; onBack: () => void; onContinue: () => void };

const ChoicesStep = ({ r, onBack, onContinue }: StepProps) => {
  const [open, setOpen] = useState<Partial<Record<Group, boolean>>>({});
  const { value, plan, unit } = r;
  const receiver = value("receiver");

  const summaries: Record<Group, ReactNode> = {
    token: r.launch
      ? `${value("name")} (${value("symbol")}), ${amount(num(value("supply")))} total tokens`
      : "Your description and links",
    tokens: `${amount(plan.community)} for your community. ${amount(plan.poolTokens)} go into the starting pool at ${value("price")} ${unit} each.`,
    timing: `Runs ${plan.durationLabel}, with a new Epoch every ${plural(plan.epochDays, "day")}. The smallest amount someone can put in is ${value("minp")} ${unit}.`,
    money:
      num(value("share")) > 0 && receiver !== "wallet" ? (
        <>
          For every {money(100, unit)} raised, {money(plan.per100.founder, unit)} goes to
          <span className={`${BODY_L} mt-1 block font-bold break-all text-primary`}>{receiver}</span>
        </>
      ) : (
        `For every ${money(100, unit)} raised, you get ${money(plan.per100.founder, unit)}. It goes to the wallet you sign with.`
      ),
  };

  const unchecked = GROUP_LIST.filter((g) => !r.isChecked(g)).length;
  const missing = unchecked ? `Confirm ${unchecked === 4 ? "all four groups" : plural(unchecked, "more group")} to continue.` : r.blockers[0];

  return (
    <StepShell
      n={1}
      title="Confirm your choices"
      line="Check each part of your plan. Change anything that isn't right."
      onBack={onBack}
      onContinue={onContinue}
      canContinue={r.done.choices}
      missing={missing}
    >
      <ul className="flex w-full flex-col gap-3">
        {GROUP_LIST.map((g) => {
          const keys = GROUPS[g] as Key[];
          const groupIssues = keys.flatMap((k) => r.report.fields[k]?.issues ?? []);
          const fixed = groupIssues.some((i) => i.severity === "confirm" && /can't be changed/.test(i.message));
          const problems = groupIssues.filter((i) => i.severity !== "confirm" || !/can't be changed/.test(i.message));
          const id = `group-${g}`;
          return (
            <li key={g} className="flex flex-col gap-3 rounded-(--radius-l) border border-subtle p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <input
                  id={id}
                  type="checkbox"
                  checked={r.isChecked(g)}
                  onChange={(e) => {
                    r.setChecked(g, e.target.checked);
                    if (e.target.checked) setOpen((o) => ({ ...o, [g]: false }));
                  }}
                  className="mt-1 size-5 shrink-0 cursor-pointer accent-action"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={id} className={`${BODY_M} cursor-pointer font-bold text-primary`}>
                      {GROUP_TITLES[g]}
                    </label>
                    {fixed && <Tag>Can&apos;t be changed after you sign</Tag>}
                  </div>
                  <p className={`${BODY_M} text-secondary`}>{summaries[g]}</p>
                  {/* once open, each field shows its own problems */}
                  {!open[g] && <IssueList issues={problems} />}
                </div>
                {!open[g] && (
                  <Button
                    variant="ghost"
                    size="s"
                    onClick={() => {
                      // changing a group means checking it again afterwards
                      r.setChecked(g, false);
                      setOpen((o) => ({ ...o, [g]: true }));
                    }}
                  >
                    Change
                  </Button>
                )}
              </div>
              {open[g] && <GroupEditor r={r} group={g} />}
            </li>
          );
        })}
      </ul>
    </StepShell>
  );
};

export default ChoicesStep;
