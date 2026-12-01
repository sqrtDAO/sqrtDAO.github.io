// DEMO ONLY. Mirrors LaunchWizard onLaunch and DistributeWizard onConfirm/approveIfNeeded. Replace with shared functions when AI Setup goes to production.
import {
  decodeEventLog,
  encodeFunctionData,
  encodePacked,
  maxUint256,
  zeroAddress,
  type Address,
  type Hash,
  type PublicClient,
  type WalletClient,
} from "viem";
import { getFactoryV1Contract, getTokenV1Contract, getWethContract } from "@/contracts/contracts";
import { distributionV1FactoryAbi, factoryV1Abi, tokenV1FactoryAbi, transferToHookAbi } from "@/contracts/abis";
import { getAddresses } from "@/contracts/contract-addresses";
import type { ParticipationAsset } from "@/contracts/participation-assets";
import { quickSqrtPriceX96 } from "@/lib/utils/sqrtPricex96";
import { EMPTY_PERMIT2 } from "@/lib/utils/permit2";
import { tokenMetadataEntries, type TokenProfile } from "@/utils/token-metadata";
import type { ChainAmounts } from "@/lib/ai-setup/sign/amounts";

// Local copies of the wizard constants (DistributeWizard.tsx).
// CreatorOrFactory, see DistributorV1.ReleasePolicy
const RELEASE_POLICY_CREATOR_OR_FACTORY = 2;
// the contract requires startTimestamp >= block.timestamp; keep a buffer
export const START_TIME_BUFFER_SEC = 60;
// Skip eth_estimateGas for the heavy launch; see DistributeWizard for the measured numbers.
const LAUNCH_GAS_LIMIT = 15_000_000n;

export type Clients = { wallet: WalletClient; pub: PublicClient; account: Address };
/** Called once the wallet has returned a hash, so the panel can move to "confirming". */
type OnHash = (hash: Hash) => void;

// Pulls the human reason out of a viem contract error so users see why a tx failed.
export const revertReason = (e: unknown): string => {
  const err = e as { shortMessage?: string; message?: string };
  const msg = err.shortMessage ?? err.message ?? String(e);
  const afterReason = msg.match(/reason:\s*([^\n]+)/);
  if (afterReason) return afterReason[1].trim();
  return msg.split("\n")[0];
};

// The chain's own clock: local time can drift from block.timestamp.
export const latestChainSeconds = async (pub: PublicClient) => {
  try {
    return Number((await pub.getBlock({ blockTag: "latest" })).timestamp);
  } catch {
    return Math.floor(Date.now() / 1000);
  }
};

export const startStillValid = async (pub: PublicClient, startTimestamp: bigint) =>
  Number(startTimestamp) >= (await latestChainSeconds(pub)) + START_TIME_BUFFER_SEC;

const confirmed = async (pub: PublicClient, hash: Hash, what: string) => {
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status === "reverted") throw new Error(`${what} reverted`);
  return receipt;
};

const decode = (abi: typeof tokenV1FactoryAbi | typeof distributionV1FactoryAbi, logs: { data: Hash; topics: [Hash, ...Hash[]] | [] }[], eventName: string, arg: string) => {
  for (const log of logs) {
    try {
      const event = decodeEventLog({ abi, data: log.data, topics: log.topics });
      if (event.eventName === eventName) return (event.args as unknown as Record<string, Address>)[arg];
    } catch {}
  }
  throw new Error(`${eventName} event not found`);
};

/** Waits for a hash sent earlier (e.g. before a reload) and returns the created token. */
export const tokenFromHash = async (pub: PublicClient, hash: Hash) =>
  decode(tokenV1FactoryAbi, (await confirmed(pub, hash, "createToken")).logs, "NewToken", "tokenAddress");

export const createToken = async (
  { wallet, pub, account }: Clients,
  t: { name: string; symbol: string; totalSupply: bigint; profile: TokenProfile },
  onHash: OnHash,
) => {
  const config = {
    name: t.name,
    symbol: t.symbol,
    allocations: [{ recipient: account, amount: t.totalSupply, startTime: 0n, duration: 0n }],
    initialMetadata: tokenMetadataEntries(t.name, t.symbol, t.profile).filter((e) => e.value.trim() !== ""),
    metadataEditable: true,
  };
  const factory = getFactoryV1Contract(wallet);
  const args = [config] as const;
  await pub.simulateContract({ address: factory.address, abi: factoryV1Abi, functionName: "createToken", args, account });
  const hash = await factory.write.createToken(args, { account: wallet.account!, chain: wallet.chain });
  onHash(hash);
  return tokenFromHash(pub, hash);
};

/** Wraps only the shortfall, as the wizard does for native assets. Returns false when nothing was needed. */
export const wrapIfNeeded = async ({ wallet, pub, account }: Clients, amount: bigint, onHash: OnHash) => {
  const weth = getWethContract(wallet);
  const shortfall = amount - (await weth.read.balanceOf([account]));
  if (shortfall <= 0n) return false;
  const hash = await weth.write.deposit({ value: shortfall, account: wallet.account!, chain: wallet.chain });
  onHash(hash);
  await confirmed(pub, hash, "wrap");
  return true;
};

/** Returns false when the allowance already covers it. */
export const approveIfNeeded = async (
  { wallet, pub, account }: Clients,
  erc20: Address,
  spender: Address,
  amount: bigint,
  onHash: OnHash,
) => {
  // writes must go through the wallet client, not the public RPC
  const contract = getTokenV1Contract(wallet, erc20);
  if ((await contract.read.allowance([account, spender])) >= amount) return false;
  const hash = await contract.write.approve([spender, maxUint256], { account: wallet.account!, chain: wallet.chain });
  onHash(hash);
  await confirmed(pub, hash, "approve");
  return true;
};

export const factoryAddress = (wallet: WalletClient) => getFactoryV1Contract(wallet).address;

/** Waits for a hash sent earlier and returns the created distributor. */
export const distributorFromHash = async (pub: PublicClient, hash: Hash) =>
  // the distributor is created by the DistributionV1Factory, not FactoryV1
  decode(distributionV1FactoryAbi, (await confirmed(pub, hash, "createLiquidityAndDistribution")).logs, "NewDistributor", "distributor");

export const createLiquidityAndDistribution = async (
  { wallet }: Clients,
  d: {
    token: Address;
    asset: ParticipationAsset;
    amounts: ChainAmounts;
    founderBps: bigint;
    protocolFeeBps: bigint;
    receiver: Address;
    metadata: { key: string; value: string }[];
  },
  onHash: OnHash,
) => {
  const { token, asset, amounts: a, founderBps } = d;
  const addresses = getAddresses(wallet.chain!.id);
  const shares =
    founderBps > 0n
      ? [
          {
            shareBps: founderBps,
            hook: {
              contractAddress: addresses.transferToHook,
              callData: encodeFunctionData({ abi: transferToHookAbi, functionName: "transferTo", args: [asset.address, d.receiver] }),
            },
          },
        ]
      : [];
  const config = {
    distributionToken: token,
    participationToken: asset.address,
    epochDuration: a.epochDuration,
    startTimestamp: a.startTimestamp,
    minParticipation: a.minParticipation,
    claimDelaySeconds: a.claimDelaySeconds,
    allowFutureEpochParticipation: true,
    releasePolicy: RELEASE_POLICY_CREATOR_OR_FACTORY,
    shares,
    emissionFunction: {
      emissionContract: addresses.fixedEmission,
      curveConfig: encodePacked(["uint256"], [a.releasePerEpoch]),
    },
    allowlistSigner: zeroAddress,
    allowlistDeadline: 0n,
    numberOfEpochs: a.numberOfEpochs,
    totalDistributionAmount: a.totalDistributionAmount,
    initialMetadata: d.metadata,
    metadataEditable: true,
  };
  const [token0, token1] = asset.address.toLowerCase() < token.toLowerCase() ? [asset.address, token] : [token, asset.address];
  const amount0Desired = token0 === asset.address ? a.participationAmount : a.distributionLiquidity;
  const amount1Desired = token1 === asset.address ? a.participationAmount : a.distributionLiquidity;
  const args = [
    quickSqrtPriceX96(amount1Desired, amount0Desired),
    a.participationAmount,
    a.distributionLiquidity,
    0n,
    0n,
    config,
    // the anchor takes whatever the founder and the protocol fee leave behind
    10_000n - d.protocolFeeBps - founderBps,
    EMPTY_PERMIT2,
    EMPTY_PERMIT2,
  ] as const;
  const hash = await getFactoryV1Contract(wallet).write.createLiquidityAndDistribution(args, {
    account: wallet.account!,
    chain: wallet.chain,
    gas: LAUNCH_GAS_LIMIT,
  });
  onHash(hash);
  return hash;
};
