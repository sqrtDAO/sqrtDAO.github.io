import type { ReactNode } from "react";
import { Button } from "@/components/Button/Button";
import { WizardShell, WizardTitle } from "@/components/WizardShell/WizardShell";
import { BODY_S } from "@/constants/typography";

type StepShellProps = {
  /** 1 to 4 */
  n: number;
  title: string;
  line?: string;
  children: ReactNode;
  onBack: () => void;
  onContinue: () => void;
  canContinue: boolean;
  /** One short line saying what's still missing, shown while Continue is disabled. */
  missing?: string;
};

const StepShell = ({ n, title, line, children, onBack, onContinue, canContinue, missing }: StepShellProps) => (
  <WizardShell>
    <div className="flex w-full flex-col gap-2">
      <p className={`${BODY_S} font-bold text-tertiary`}>Step {n} of 4</p>
      <WizardTitle title={title} description={line} />
    </div>
    {children}
    <div className="flex w-full flex-col gap-2">
      <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button disabled={!canContinue} onClick={onContinue}>
          Continue
        </Button>
      </div>
      {!canContinue && missing && <p className={`${BODY_S} text-secondary sm:text-right`}>{missing}</p>}
    </div>
  </WizardShell>
);

export default StepShell;
