import Alert from "@/components/Alert/Alert";
import { Button } from "@/components/Button/Button";
import { WizardShell, WizardTitle } from "@/components/WizardShell/WizardShell";
import CopyButton from "@/components/AiSetup/CopyButton";
import PlanCard from "@/components/AiSetup/PlanCard";
import { IssueList } from "@/components/AiSetup/ReviewField";
import type { ReviewState } from "@/hooks/useReviewState";
import { AI_SETUP_CHAIN_NAMES, AI_SETUP_DEMO_NOTE } from "@/constants/ai-setup";
import { BODY_L } from "@/constants/typography";

type PlanStepProps = { r: ReviewState; warnings: string[]; onStart: () => void };

/** The first page when a plan link opens: the plan, the notes, and "Let's finish". */
const PlanStep = ({ r, warnings, onStart }: PlanStepProps) => {
  const chainName = AI_SETUP_CHAIN_NAMES[r.value("chain")] ?? r.value("chain");
  const name = r.launch ? `${r.value("name")} (${r.value("symbol")})` : r.token.data && `${r.token.data.name} (${r.token.data.symbol})`;
  return (
    <WizardShell>
      <WizardTitle title={name ? `Your suggested plan: ${name} on ${chainName}` : `Your suggested plan on ${chainName}`} />
      <Alert title={AI_SETUP_DEMO_NOTE} />
      {warnings.map((w) => (
        <Alert key={w} tone="live" title={w} />
      ))}
      <PlanCard bp={r.bp} plan={r.plan} unit={r.unit} totalSupply={r.token.data?.totalSupplyTokens} />
      <p className={`${BODY_L} w-full font-bold text-primary`}>This is a suggested plan. You can change anything before you sign.</p>
      {r.notes.length > 0 && <Alert tone="live" title="Notes" description={<IssueList issues={r.notes} />} />}
      <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <CopyButton text={r.reviseMessage} label="Ask your agent to revise" />
        <Button onClick={onStart}>Finish setup</Button>
      </div>
      <div className="flex w-full justify-center sm:justify-end">
        <Button variant="ghost" size="s" onClick={r.startOver}>
          Start over from your agent&apos;s plan
        </Button>
      </div>
    </WizardShell>
  );
};

export default PlanStep;
