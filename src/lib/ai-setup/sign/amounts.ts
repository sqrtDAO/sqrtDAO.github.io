// DEMO ONLY. Mirrors LaunchWizard onLaunch and DistributeWizard onConfirm/approveIfNeeded. Replace with shared functions when AI Setup goes to production.
import { parseUnits } from "viem";
import type { Blueprint, Key } from "../blueprint";

const DAY_SEC = 86_400;

export type ChainAmounts = {
  /** Launchpad only: the whole supply is minted to the Founder's wallet. */
  totalSupply: bigint;
  /** Pool + distribution: what the Factory pulls from the wallet. */
  community: bigint;
  distributionLiquidity: bigint;
  totalDistributionAmount: bigint;
  participationAmount: bigint;
  minParticipation: bigint;
  numberOfEpochs: bigint;
  releasePerEpoch: bigint;
  epochDuration: bigint;
  startTimestamp: bigint;
  claimDelaySeconds: bigint;
};

/** Plan values (strings, whole tokens) to on-chain units, all in bigint. `epochs` comes from buildPlan. */
export const toChainAmounts = (
  bp: Blueprint,
  o: { tokenDecimals: number; assetDecimals: number; startMs: number; epochs: number },
): ChainAmounts => {
  const v = (k: Key) => bp.fields[k]?.value || "0";
  const tokens = (s: string) => parseUnits(s, o.tokenDecimals);
  const totalSupply = bp.type === "launch" ? tokens(v("supply")) : 0n;
  // dist is a % of the supply for the Launchpad, a token amount for the Distributor
  const community = bp.type === "launch" ? (totalSupply * parseUnits(v("dist"), 4)) / 1_000_000n : tokens(v("dist"));
  // pool tokens = backing ÷ price, as on the plan card
  const distributionLiquidity = (tokens(v("backing")) * 10n ** 18n) / parseUnits(v("price"), 18);
  const totalDistributionAmount = community - distributionLiquidity;
  const numberOfEpochs = BigInt(Math.max(0, Math.floor(o.epochs)));
  return {
    totalSupply,
    community,
    distributionLiquidity,
    totalDistributionAmount,
    participationAmount: parseUnits(v("backing"), o.assetDecimals),
    minParticipation: parseUnits(v("minp"), o.assetDecimals),
    numberOfEpochs,
    // floored like the wizard, so perEpoch × epochs never exceeds the total
    releasePerEpoch: numberOfEpochs > 0n ? totalDistributionAmount / numberOfEpochs : 0n,
    epochDuration: BigInt(Math.round(Number(v("epochDays")) * DAY_SEC)),
    startTimestamp: BigInt(Math.floor(o.startMs / 1000)),
    claimDelaySeconds: v("claim") === "min" ? 0n : BigInt(Number(v("claim")) * DAY_SEC),
  };
};
