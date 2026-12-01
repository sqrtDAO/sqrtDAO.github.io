"use client";

import { useQuery } from "@tanstack/react-query";
import { formatUnits, isAddress, parseAbi, parseAbiItem, zeroAddress, type Address } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { getDistributorV1Contract, getFactoryV1Contract, getTokenV1Contract } from "@/contracts/contracts";
import { getAddresses } from "@/contracts/contract-addresses";
import { AI_SETUP_ASSET, AI_SETUP_CHAIN } from "@/constants/ai-setup";
import { normalizeAvatarValue } from "@/utils/avatar-api";

const useClient = () => usePublicClient({ chainId: AI_SETUP_CHAIN.id });

const UNISWAP_ABI = parseAbi([
  "function factory() view returns (address)",
  "function getPool(address, address, uint24) view returns (address)",
]);

/** Fee and Price Anchor minimum from FactoryV1.config(), as the wizard reads them. */
export const useFactoryConfig = () => {
  const client = useClient();
  return useQuery({
    queryKey: ["ai-setup", "factory-config", AI_SETUP_CHAIN.id],
    enabled: !!client,
    queryFn: async () => {
      const [protocolFeeBps, , buyBackAndBurnMinBps] = await getFactoryV1Contract(client!).read.config();
      return { protocolFeeBps, buyBackAndBurnMinBps };
    },
  });
};

export type OnChainToken = {
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: bigint;
  balance: bigint | null;
  /** Whole tokens, for display. */
  totalSupplyTokens: number;
  /** The token's own logo, carried into the distribution profile as the wizard does. */
  avatar: string;
  /** A sqrtDAO-style pool (this token / ROOT) already exists. */
  hasPool: boolean;
};

/** Identity is always read on-chain, never taken from the link. */
export const useOnChainToken = (addr?: string) => {
  const client = useClient();
  const { address } = useAccount();
  return useQuery({
    queryKey: ["ai-setup", "token", AI_SETUP_CHAIN.id, addr, address],
    enabled: !!client && !!addr && isAddress(addr),
    retry: false,
    queryFn: async (): Promise<OnChainToken> => {
      const token = getTokenV1Contract(client!, addr as Address);
      const factory = getFactoryV1Contract(client!);
      const [name, symbol, decimals, totalSupply, balance, avatar, hasPool] = await Promise.all([
        token.read.name(),
        token.read.symbol(),
        token.read.decimals(),
        token.read.totalSupply(),
        address ? token.read.balanceOf([address]) : null,
        token.read
          .getAllMetadata()
          .then((entries) => normalizeAvatarValue(entries.find((e) => e.key === "avatar")?.value) ?? "")
          .catch(() => ""),
        // ponytail: only the pair and fee sqrtDAO itself uses; other DEXes and pairs aren't checked
        (async () => {
          const manager = await factory.read.POSITION_MANAGER();
          const uniswap = await client!.readContract({ address: manager, abi: UNISWAP_ABI, functionName: "factory" });
          const pool = await client!.readContract({
            address: uniswap,
            abi: UNISWAP_ABI,
            functionName: "getPool",
            args: [addr as Address, AI_SETUP_ASSET.address, await factory.read.LIQUIDITY_POOL_FEE()],
          });
          return pool !== zeroAddress;
        })().catch(() => false),
      ]);
      return {
        name,
        symbol,
        decimals,
        totalSupply,
        balance,
        totalSupplyTokens: Number(formatUnits(totalSupply, decimals)),
        avatar,
        hasPool,
      };
    },
  });
};

// ~7 days of Sepolia blocks (12s); also the most publicnode returns in one getLogs call.
const RECENT_BLOCKS = 50_000n;

export type RecentLaunch = { address: Address; ms: number; distributor?: Address };

/**
 * Duplicate guard: a token with this symbol (Launchpad) or a distribution of this token (Distributor) that this
 * wallet created recently. Neither factory event names the creator, but tokens and distributors make their
 * creator the owner, so each recent one's owner() is compared with the wallet.
 * Any read failure leaves it undefined: the guard only warns and never stands in the Founder's way.
 */
export const useRecentLaunch = (target: { symbol: string } | { token: string }) => {
  const client = useClient();
  const { address } = useAccount();
  const { tokenFactory, distributorFactory } = getAddresses(AI_SETUP_CHAIN.id);
  return useQuery({
    queryKey: ["ai-setup", "recent-launch", AI_SETUP_CHAIN.id, address, target],
    enabled: !!client && !!address,
    // public Sepolia RPCs often serve these logs from a pruned node; another try usually lands on a full one
    retry: 3,
    staleTime: Infinity,
    queryFn: async (): Promise<RecentLaunch | null> => {
      const toBlock = await client!.getBlockNumber();
      const range = { fromBlock: toBlock - RECENT_BLOCKS + 1n, toBlock };
      const [tokenLogs, distLogs] = await Promise.all([
        client!.getLogs({ address: tokenFactory, event: parseAbiItem("event NewToken(address indexed tokenAddress)"), ...range }),
        client!.getLogs({ address: distributorFactory, event: parseAbiItem("event NewDistributor(address indexed distributor)"), ...range }),
      ]);
      const me = address!.toLowerCase();
      // newest first; only what this wallet owns
      const mine = async (items: { a: Address; block: bigint }[], owner: (a: Address) => Promise<Address>) =>
        (await Promise.all(items.map(async (x) => ((await owner(x.a)).toLowerCase() === me ? x : null))))
          .filter((x) => x !== null)
          .reverse();
      const dists = await Promise.all(
        (await mine(distLogs.map((l) => ({ a: l.args.distributor!, block: l.blockNumber })), (a) => getDistributorV1Contract(client!, a).read.owner()))
          .map(async (x) => ({ ...x, token: (await getDistributorV1Contract(client!, x.a).read.DISTRIBUTION_TOKEN()).toLowerCase() })),
      );
      let match: { a: Address; block: bigint } | undefined;
      if ("symbol" in target) {
        const tokens = await mine(tokenLogs.map((l) => ({ a: l.args.tokenAddress!, block: l.blockNumber })), (a) => getTokenV1Contract(client!, a).read.owner());
        for (const t of tokens)
          if ((await getTokenV1Contract(client!, t.a).read.symbol()).toUpperCase() === target.symbol.toUpperCase()) {
            match = t;
            break;
          }
      } else match = dists.find((x) => x.token === target.token.toLowerCase());
      if (!match) return null;
      const { timestamp } = await client!.getBlock({ blockNumber: match.block });
      const distributor = "symbol" in target ? dists.find((x) => x.token === match.a.toLowerCase())?.a : match.a;
      return { address: match.a, ms: Number(timestamp) * 1000, distributor };
    },
  }).data;
};

/** A distribution's start time (ms), for the share text when a live plan link is reopened. */
export const useDistributorStart = (distributor: Address, enabled: boolean) => {
  const client = useClient();
  return useQuery({
    queryKey: ["ai-setup", "distributor-start", AI_SETUP_CHAIN.id, distributor],
    enabled: !!client && enabled,
    staleTime: Infinity,
    queryFn: async () => Number(await getDistributorV1Contract(client!, distributor).read.STARTING_TIMESTAMP()) * 1000,
  }).data;
};

/** What the wallet holds for the wallet checks: gas, the paired token and (Distributor) the token itself. */
export const useWalletFunds = (token?: string, poll = false) => {
  const client = useClient();
  const { address } = useAccount();
  return useQuery({
    queryKey: ["ai-setup", "funds", AI_SETUP_CHAIN.id, address, token],
    enabled: !!client && !!address,
    refetchInterval: poll ? 5000 : false,
    queryFn: async () => {
      const [asset, gas, held] = await Promise.all([
        getTokenV1Contract(client!, AI_SETUP_ASSET.address).read.balanceOf([address!]),
        client!.getBalance({ address: address! }),
        token && isAddress(token) ? getTokenV1Contract(client!, token).read.balanceOf([address!]) : null,
      ]);
      return { asset, gas, held };
    },
  });
};

/** The token a distributor shares, for screens that only know the distributor (the live screen). */
export const useDistributorToken = (distributor: Address) => {
  const client = useClient();
  return useQuery({
    queryKey: ["ai-setup", "distributor-token", AI_SETUP_CHAIN.id, distributor],
    enabled: !!client,
    staleTime: Infinity,
    queryFn: () => getDistributorV1Contract(client!, distributor).read.DISTRIBUTION_TOKEN(),
  }).data;
};
