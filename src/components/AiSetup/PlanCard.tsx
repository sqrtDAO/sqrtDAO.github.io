import type { ReactNode } from "react";
import { BODY_L, BODY_S } from "@/constants/typography";
import { num, pct, plural, type Blueprint, type Plan } from "@/lib/ai-setup/blueprint";
import { amount, compact, money } from "@/lib/ai-setup/format";

const Fact = ({ official, children }: { official: string; children: ReactNode }) => (
  <li className="flex flex-col gap-0.5">
    <span className={`${BODY_L} text-primary`}>{children}</span>
    <span className={`${BODY_S} text-tertiary`}>{official}</span>
  </li>
);

type PlanCardProps = { bp: Blueprint; plan: Plan; unit: string; totalSupply?: number };

// The same 5 facts the agent showed, recalculated from the current values.
const PlanCard = ({ bp, plan, unit, totalSupply }: PlanCardProps) => {
  const f = bp.fields;
  const tokens =
    bp.type === "launch"
      ? `${compact(num(f.supply?.value))} tokens: ${compact(plan.community)} for your community, ${compact(plan.kept)} for you`
      : `${compact(plan.community)} for your community${
          totalSupply ? ` (${pct((plan.community / totalSupply) * 100)} of all tokens)` : ""
        }, ${compact(plan.kept)} for you`;
  return (
    <ul className="flex w-full flex-col gap-4 rounded-(--radius-l) border border-subtle bg-surface p-4 sm:p-6">
      <Fact official="Total Supply, Supply to Distribute">{tokens}</Fact>
      <Fact official="Duration, Epoch">
        Runs {plan.durationLabel}, with a new Epoch every {plural(plan.epochDays, "day")}
      </Fact>
      <Fact official="Initial price">
        Starts at {amount(num(f.price?.value))} {unit} per token
      </Fact>
      <Fact official="Fund split">
        For every {money(100, unit)} raised, you get {money(plan.per100.founder, unit)}
      </Fact>
      <Fact official="Initial liquidity">
        You need{" "}
        <strong>
          {amount(num(f.backing?.value))} {unit}
        </strong>{" "}
        in your wallet
      </Fact>
    </ul>
  );
};

export default PlanCard;
