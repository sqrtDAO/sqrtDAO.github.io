"use client";

import { useQuery } from "@tanstack/react-query";
import { IconDownload } from "@tabler/icons-react";
import { WizardTitle } from "@/components/WizardShell/WizardShell";
import BlueprintPaste from "@/components/AiSetup/BlueprintPaste";
import CopyButton from "@/components/AiSetup/CopyButton";
import { BODY_M } from "@/constants/typography";
import { AI_LAUNCH_PATH } from "@/lib/ai-setup/blueprint";

const BRIEF_PATH = `${AI_LAUNCH_PATH}/ai-brief.md`;

/** /ai-launch with no plan in the link: hand the AI Brief to an agent, or paste what it gave back. */
const AiLaunchStart = () => {
  const brief = useQuery({
    queryKey: ["ai-setup", "brief"],
    queryFn: async () => {
      const res = await fetch(BRIEF_PATH);
      if (!res.ok) throw new Error(`AI Brief: ${res.status}`);
      return res.text();
    },
    staleTime: Infinity,
  });

  return (
    <>
      <WizardTitle
        title="Set up your token launch with AI"
        description="Copy this into your AI agent (Claude, ChatGPT, or any other). It will suggest a plan and give you a link back here."
      />

      <section className="flex w-full flex-col gap-4">
        <pre
          tabIndex={0}
          aria-label="AI Brief"
          className="h-80 w-full overflow-auto rounded-(--radius-l) border border-subtle bg-surface p-4 font-mono text-body-s leading-5 break-words whitespace-pre-wrap text-secondary sm:h-96"
        >
          {brief.data ?? (brief.isError ? "The AI Brief didn't load. Use Download instead." : "Loading the AI Brief…")}
        </pre>
        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
          <a href={BRIEF_PATH} download="sqrtdao-ai-brief.md" className="sqrt-btn sqrt-btn--ghost sqrt-btn--l">
            <span className="sqrt-btn__icon" aria-hidden="true">
              <IconDownload size={18} />
            </span>
            <span className="sqrt-btn__label">Download</span>
          </a>
          {brief.data && <CopyButton text={brief.data} label="Copy" variant="primary" size="l" />}
        </div>
        <p className={`${BODY_M} font-bold text-primary`}>Your agent never touches your wallet. You sign.</p>
      </section>

      <BlueprintPaste
        heading={
          <h2 className="mt-4 w-full font-display text-h3 font-semibold text-primary">
            Already have a link from your agent? Paste it here
          </h2>
        }
      />
    </>
  );
};

export default AiLaunchStart;
