"use client";

import { useState, type ReactNode } from "react";
import Alert from "@/components/Alert/Alert";
import TextArea from "@/components/TextArea/TextArea";
import { Button } from "@/components/Button/Button";
import { WizardTitle } from "@/components/WizardShell/WizardShell";
import CopyButton from "@/components/AiSetup/CopyButton";
import { useInput } from "@/hooks/useInput";
import { openBlueprint } from "@/hooks/useBlueprint";
import { parseBlueprint } from "@/lib/ai-setup/blueprint";

const resendMessage = (errors: string[]) => {
  const problems = errors.join(" ");
  return `The sqrtDAO link didn't open. Please send my suggested plan again as a link, following the AI Brief. Problems: ${problems.charAt(0).toLowerCase()}${problems.slice(1)}`;
};

// Paste box for when there's no link, or the link was broken (`errors` from the fragment).
type Failure = { errors: string[]; unreadable: boolean };

/** `heading` replaces the page title when the paste box sits under other content. */
const BlueprintPaste = ({ failure: linkFailure, heading }: { failure?: Failure; heading?: ReactNode }) => {
  const paste = useInput("");
  const [failure, setFailure] = useState(linkFailure);

  const open = () => {
    const result = parseBlueprint(paste.value);
    if (result.ok) openBlueprint(result.blueprint);
    else setFailure(result);
  };

  return (
    <>
      {heading ?? (
        <WizardTitle title="Open your plan" description="Paste the link or the settings your agent gave you." />
      )}
      {failure && (
        <Alert
          tone="live"
          title={failure.unreadable ? "This isn't a plan link" : "Some settings are missing"}
          description={
            <span className="flex flex-col gap-1">
              {failure.errors.map((e) => (
                <span key={e}>{e}</span>
              ))}
            </span>
          }
          action={<CopyButton text={resendMessage(failure.errors)} label="Ask your agent to resend the link" />}
        />
      )}
      <TextArea state={paste} label="Paste your link or settings from your agent" placeholder="https://… or { … }" />
      <div className="flex w-full justify-end">
        <Button onClick={open} disabled={!paste.value.trim()}>
          Open my plan
        </Button>
      </div>
    </>
  );
};

export default BlueprintPaste;
