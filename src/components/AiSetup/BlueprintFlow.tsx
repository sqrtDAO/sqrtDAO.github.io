"use client";

import { WizardShell } from "@/components/WizardShell/WizardShell";
import AiLaunchStart from "@/components/AiSetup/AiLaunchStart";
import BlueprintPaste from "@/components/AiSetup/BlueprintPaste";
import LiveScreen from "@/components/AiSetup/LiveScreen";
import Review from "@/components/AiSetup/Review";
import { useBlueprint } from "@/hooks/useBlueprint";
import { useFactoryConfig } from "@/hooks/useAiSetupChain";
import { DEMO_SPLIT_NOTE, withDemoSplit } from "@/lib/ai-setup/demo-split";
import { loadLive } from "@/lib/ai-setup/progress";

const BlueprintFlow = () => {
  const { hash, result } = useBlueprint();
  const config = useFactoryConfig();
  if (hash === null) return null;

  if (!result?.ok)
    return (
      <WizardShell spacious>
        {/* no plan in the link: start from the AI Brief; a broken link: explain and offer the paste box */}
        {result ? <BlueprintPaste key={hash} failure={result} /> : <AiLaunchStart />}
      </WizardShell>
    );

  const live = loadLive(hash);
  if (live) return <LiveScreen distributor={live} title="You already launched this plan" />;

  // The review starts from the demo split, so it waits for the Factory config.
  if (config.isPending) return null;
  const blueprint = withDemoSplit(result.blueprint, config.data);
  const warnings = blueprint === result.blueprint ? result.warnings : [...result.warnings, DEMO_SPLIT_NOTE];

  // A new link starts a fresh review.
  return <Review key={hash} hash={hash} blueprint={blueprint} warnings={warnings} />;
};

export default BlueprintFlow;
