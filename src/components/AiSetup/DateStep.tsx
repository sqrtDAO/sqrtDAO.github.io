import { IssueList } from "@/components/AiSetup/ReviewField";
import StepShell from "@/components/AiSetup/StepShell";
import type { ReviewState } from "@/hooks/useReviewState";
import "@/components/Input/Input.css";
import { BODY_L } from "@/constants/typography";
import { utcDateTime } from "@/lib/ai-setup/format";

const DateTimeField = ({ label, type, value, onChange, min }: {
  label: string;
  type: "date" | "time";
  value: string;
  onChange: (v: string) => void;
  min?: string;
}) => (
  <label className="sqrt-input min-w-0 flex-1">
    <span className="sqrt-input__label">{label}</span>
    <span className="sqrt-input__field mt-2">
      <input type={type} value={value} min={min} onChange={(e) => onChange(e.target.value)} className="sqrt-input__el" />
    </span>
  </label>
);

type StepProps = { r: ReviewState; onBack: () => void; onContinue: () => void };

const DateStep = ({ r, onBack, onContinue }: StepProps) => {
  const block = r.startIssues.find((i) => i.severity === "block");
  // the Hackathon prize check is a note on this step, alongside the under-24-hours warning
  const notes = [...r.startIssues.filter((i) => i.severity !== "block"), ...(r.date ? r.notes.filter((n) => /Hackathon prizes/.test(n.message)) : [])];
  return (
    <StepShell
      n={2}
      title="Pick your start date and time"
      line="18:00 UTC works well. Give yourself at least a day to announce it."
      onBack={onBack}
      onContinue={onContinue}
      canContinue={r.done.date}
      missing={r.date ? block?.message : "Pick a date to continue."}
    >
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        <DateTimeField label="Date" type="date" value={r.date} onChange={r.setDate} min={new Date().toISOString().slice(0, 10)} />
        <DateTimeField label="Time (UTC)" type="time" value={r.time} onChange={r.setTime} />
      </div>
      {r.plan.endMs !== undefined && r.done.date && (
        <p className={`${BODY_L} w-full text-primary`}>Ends on {utcDateTime(r.plan.endMs)}</p>
      )}
      <div className="w-full">
        <IssueList issues={notes} />
      </div>
    </StepShell>
  );
};

export default DateStep;
