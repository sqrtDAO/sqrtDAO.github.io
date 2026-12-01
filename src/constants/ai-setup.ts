import { sepolia } from "wagmi/chains";
import { getParticipationAssets } from "@/contracts/participation-assets";
import { chainToSlug } from "@/utils/chain-utils";

// Demo: every AI Setup signing goes to Sepolia, and any `pair` is paid in ROOT.
export const AI_SETUP_CHAIN = sepolia;
export const AI_SETUP_ASSET = getParticipationAssets(AI_SETUP_CHAIN.id)[0];
export const AI_SETUP_DEMO_NOTE = `Test run on ${AI_SETUP_CHAIN.name}. Paid in ${AI_SETUP_ASSET.symbol}.`;

/** Path of a distribution's page, or a full link when given the site origin. */
export const distributionUrl = (distributor: string, origin = "") =>
  `${origin}/distribution/?address=${distributor}&chain=${chainToSlug(AI_SETUP_CHAIN.id)}`;

/** Shown where the token will actually be created. */
export const AI_SETUP_NETWORK_LABEL = `${AI_SETUP_CHAIN.name} (test run)`;
export const SEPOLIA_FAUCET_URL = "https://cloud.google.com/application/web3/faucet/ethereum/sepolia";

export const AI_SETUP_CHAIN_NAMES: Record<string, string> = { base: "Base", robinhood: "Robinhood Chain" };

const enc = encodeURIComponent;
/** Share intents. Discord has none, so its button copies the post and opens the app. */
export const SHARE_URLS = {
  x: (text: string, url: string) => `https://x.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`,
  telegram: (text: string, url: string) => `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`,
  discord: "https://discord.com/app",
};
