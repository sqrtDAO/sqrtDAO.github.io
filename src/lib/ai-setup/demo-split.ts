// DEMO ONLY. Sepolia's FactoryV1.config() requires at least 70% for the Price Anchor, so the Hackathon
// split (70% to the Founder) can't be created there. Production networks keep the Hackathon rule as is.
import { DEFAULT_SHARE, founderBps, maxFounderBps, type Blueprint } from "@/lib/ai-setup/blueprint";

export type FactoryConfig = { protocolFeeBps: bigint; buyBackAndBurnMinBps: bigint };

export const DEMO_SPLIT_NOTE =
  "The Hackathon split isn't available on this test network yet, so this test run uses the normal split.";

export const hackathonFitsOnChain = (cfg?: FactoryConfig) =>
  !cfg || founderBps(DEFAULT_SHARE.hackathon) <= maxFounderBps(cfg.protocolFeeBps, cfg.buyBackAndBurnMinBps);

/** Swaps a Hackathon plan to the normal split with the default Founder share when the chain can't do 70/30. */
export const withDemoSplit = (bp: Blueprint, cfg?: FactoryConfig): Blueprint =>
  bp.fields.split?.value !== "hackathon" || hackathonFitsOnChain(cfg)
    ? bp
    : {
        ...bp,
        fields: {
          ...bp.fields,
          split: { value: "normal", source: "default" },
          share: { value: String(DEFAULT_SHARE.normal), source: "default" },
        },
      };
