"use client";

import AvatarUpload from "@/components/AvatarUpload/AvatarUpload";
import AvatarCropDialog from "@/components/AvatarCropDialog/AvatarCropDialog";
import StepShell from "@/components/AiSetup/StepShell";
import TokenCard from "@/components/AiSetup/TokenCard";
import type { ReviewState } from "@/hooks/useReviewState";
import { AI_SETUP_CHAIN } from "@/constants/ai-setup";
import { BODY_M } from "@/constants/typography";
import { num } from "@/lib/ai-setup/blueprint";
import { roundUnits } from "@/utils/round-units";

type StepProps = { r: ReviewState; onBack: () => void; onContinue: () => void };

const LogoStep = ({ r, onBack, onContinue }: StepProps) => {
  const { avatar, token } = r;

  if (r.launch)
    return (
      <StepShell
        n={3}
        title="Upload your logo"
        line="A square image. No other project's logo and no real people."
        onBack={onBack}
        onContinue={onContinue}
        canContinue={r.done.logo === true}
        missing={r.logoLost ? "Your logo was too big to keep after the page reloaded. Please upload it again." : "Upload a logo to continue."}
      >
        <TokenCard
          name={r.value("name")}
          symbol={r.value("symbol")}
          totalTokens={num(r.value("supply"))}
          avatarSlot={
            <div className="flex shrink-0 flex-col items-start gap-3">
              <AvatarUpload image={r.logoPreview} onPick={avatar.pick} buttonLabel={r.logoPreview ? "Change logo" : "Upload logo"} />
            </div>
          }
        />
        {avatar.cropSrc && (
          <AvatarCropDialog
            src={avatar.cropSrc}
            onClose={avatar.closeCrop}
            onCropped={(file) => {
              avatar.onCropped(file);
              r.saveLogo(file);
            }}
          />
        )}
      </StepShell>
    );

  const notFound = token.isError || (!token.isLoading && !token.data);
  return (
    <StepShell
      n={3}
      title="Check your token details"
      line="sqrtDAO reads these from the chain."
      onBack={onBack}
      onContinue={onContinue}
      canContinue={r.done.logo === true}
      missing={notFound ? `This token wasn't found on ${AI_SETUP_CHAIN.name}. Check the address with your agent.` : "Confirm the details to continue."}
    >
      {token.isLoading && <p className={`${BODY_M} w-full text-secondary`}>Reading your token…</p>}
      {token.data && (
        <>
          <TokenCard
            name={token.data.name}
            symbol={token.data.symbol}
            totalTokens={token.data.totalSupplyTokens}
            avatar={token.data.avatar}
            extra={[
              ["Your wallet holds", token.data.balance === null ? "Shown once your wallet is connected" : `${roundUnits(token.data.balance, token.data.decimals)} ${token.data.symbol}`],
              ["Address", r.value("addr")],
            ]}
          />
          <label className={`${BODY_M} flex w-full cursor-pointer items-center gap-3 text-primary`}>
            <input
              type="checkbox"
              checked={r.tokenChecked}
              onChange={(e) => r.setTokenChecked(e.target.checked)}
              className="size-5 shrink-0 cursor-pointer accent-action"
            />
            These details are right
          </label>
        </>
      )}
    </StepShell>
  );
};

export default LogoStep;
