import type { ReactNode } from "react";
import type { UseInputReturn } from "@/hooks/useInput";
import type { Issue, Severity } from "@/lib/ai-setup/blueprint";
import { BODY_M, BODY_S } from "@/constants/typography";

const SEVERITY_CLASS: Record<Severity, string> = {
  block: "text-danger",
  warn: "text-live",
  confirm: "text-info",
};

/** Lets the shared Input/TextArea run on Blueprint state instead of a useInput per field. */
export const fieldState = (value: string, onChange: (v: string) => void): UseInputReturn => ({
  value,
  onChange,
  error: null,
  setError: () => {},
  clearError: () => {},
  isGreenFlag: false,
  setGreenFlag: () => {},
  validate: () => true,
  reset: () => {},
});

// Spans with list roles, so it can sit inside Alert's <p> description.
export const IssueList = ({ issues }: { issues: Pick<Issue, "severity" | "message">[] }) =>
  issues.length > 0 && (
    <span role="list" className="flex flex-col gap-1">
      {issues.map((i) => (
        <span role="listitem" key={i.message} className={`${BODY_S} ${SEVERITY_CLASS[i.severity]}`}>
          {i.message}
        </span>
      ))}
    </span>
  );

export const Tag = ({ children }: { children: ReactNode }) => (
  <span className="rounded-m border border-subtle px-2 text-body-s leading-5 text-secondary">{children}</span>
);

type ReviewFieldProps = {
  label: string;
  /** Official sqrtDAO term, shown small. */
  official?: string;
  /** The Founder changed it from the agent's plan. */
  edited?: boolean;
  issues?: Issue[];
  hint?: string;
  children: ReactNode;
};

const ReviewField = ({ label, official, edited, issues = [], hint, children }: ReviewFieldProps) => (
  <div className="flex w-full flex-col gap-2">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={`${BODY_M} text-primary`}>{label}</span>
      {official && <span className={`${BODY_S} text-tertiary`}>{official}</span>}
      {edited && <Tag>Edited by you</Tag>}
    </div>
    {children}
    {hint && <p className={`${BODY_S} text-tertiary`}>{hint}</p>}
    <IssueList issues={issues} />
  </div>
);

export default ReviewField;
