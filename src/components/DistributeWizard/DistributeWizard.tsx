"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  IconAlertSquareRounded,
  IconCalendarEvent,
  IconChevronRight,
  IconClockEdit,
  IconEqualDouble,
  IconMathIntegralX,
  IconMathXDivideY2,
  IconRotate2,
} from "@tabler/icons-react";
import {
  decodeEventLog,
  encodeFunctionData,
  encodePacked,
  formatUnits,
  maxUint256,
  parseUnits,
  zeroAddress,
  type Address,
} from "viem";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import { base, sepolia } from "wagmi/chains";
import { robinhood } from "@/constants/ecosystems";
import Input from "@/components/Input/Input";
import Divider from "@/components/Divider/Divider";
import Stepper from "@/components/Stepper/Stepper";
import Segmented from "@/components/Segmented/Segmented";
import ReleaseCard from "@/components/ReleaseCard/ReleaseCard";
import Switch from "@/components/Switch/Switch";
import DropDownInput from "@/components/DropDownInput/DropDownInput";
import { Button } from "@/components/Button/Button";
import { IconButton } from "@/components/IconButton/IconButton";
import { WizardShell } from "@/components/WizardShell/WizardShell";
import RouterPage from "@/components/RouterPage/RouterPage";
import MainnetHeader from "@/components/MainnetHeader/MainnetHeader";
import ImportToken from "@/components/ImportToken/ImportToken";
import Alert from "@/components/Alert/Alert";
import HackathonBanner from "@/components/HackathonBanner/HackathonBanner";
import TextArea from "@/components/TextArea/TextArea";
import AvatarUpload from "@/components/AvatarUpload/AvatarUpload";
import AvatarCropDialog from "@/components/AvatarCropDialog/AvatarCropDialog";
import { useAvatarPicker } from "@/hooks/useAvatarPicker";
import { useClarityConnectModal } from "@/hooks/useClarityConnectModal";
import { useClarityStep } from "@/hooks/useClarityStep";
import { setClarityTags, trackClarityEvent } from "@/utils/clarity";
import {
  EMPTY_PROFILE,
  isTokenProfileKey,
  tokenMetadataEntries,
  type TokenProfile,
} from "@/utils/token-metadata";
import {
  normalizeAvatarValue,
  predictCid,
  requestDistributionUploadLink,
  uploadToIpfs,
} from "@/utils/avatar-api";
import { normalizeUrl } from "@/utils/url";
import { useSelectedChain } from "@/hooks/useActiveChain";
import { useInput } from "@/hooks/useInput";
import {
  allowCharsModifier,
  commaModifier,
  composeModifiers,
  decimalOnlyModifier,
  numberOnlyModifier,
  type InputModifier,
} from "@/utils/modifier";
import {
  addressValidator,
  positiveNumberValidator,
  requiredValidator,
  urlValidator,
  validateAll,
  type InputValidator,
} from "@/utils/validator";
import {
  getFactoryV1Contract,
  getTokenV1Contract,
  getWethContract,
} from "@/contracts/contracts";
import { factoryV1Abi, transferToHookAbi } from "@/contracts/abis";
import { getAddresses } from "@/contracts/contract-addresses";
import { getParticipationAssets, type ParticipationAsset } from "@/contracts/participation-assets";
import { CLAIM_ROOT_DISCORD_URL, DISTRIBUTION_LAUNCH_HREF, DISTRIBUTION_LIST } from "@/constants/links";
import { distributionV1FactoryAbi } from "@/contracts/abis";
import { showToast } from "@/hooks/useToast";
import { viewTransactionAction } from "@/utils/explorer-utils";
import { describeError, isTransportTimeout } from "@/utils/wallet-error";
import { quickSqrtPriceX96 } from "@/lib/utils/sqrtPricex96";
import { EMPTY_PERMIT2 } from "@/lib/utils/permit2";
import { roundUnits } from "@/utils/round-units";
import { chainToName, chainToSlug, isTestnet } from "@/utils/chain-utils";
import { formatDateTime } from "@/utils/formatDate";

type Step = "router" | "import" | "welcome" | "details" | "supply" | "release" | "rules" | "review" | "wallet" | "confirming" | "ready";
type ReleaseType = "time" | "epoch";
type AvatarStatus = "idle" | "pending" | "done" | "error" | "skipped";

type TokenInfo = {
  address: Address;
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: bigint;
  /** null while the wallet is disconnected or its balance has not been read yet. */
  balance: bigint | null;
  /** Token metadata is only used to prefill the distribution profile. */
  profile: TokenProfile;
};

const FORM_STEPS: Step[] = ["details", "supply", "release", "rules", "review"];
const STEP_NAMES = ["Token details", "Supply and backing", "Release strategy", "Rules", "Review"];
const PROFILE_FIELDS = ["description", "website", "github", "x", "discord"] as const;
const EPOCH_DURATIONS = ["20 mins", "2 hrs", "8 hrs", "1 day"];
const EPOCH_DURATION_MS: Record<string, number> = {
  "20 mins": 20 * 60 * 1000,
  "2 hrs": 2 * 60 * 60 * 1000,
  "8 hrs": 8 * 60 * 60 * 1000,
  "1 day": 24 * 60 * 60 * 1000,
};
// CreatorOrFactory — see DistributorV1.ReleasePolicy
const RELEASE_POLICY_CREATOR_OR_FACTORY = 2;
// the contract requires startTimestamp >= block.timestamp; keep a buffer so it
// can't expire while the user signs — and so a lagging RPC or a skewed device
// clock can't make the preflight simulation disagree with the contract
const START_TIME_BUFFER_SEC = 300;
// Measured launch gasUsed: ~8.9M on Base and ~9.5M on Robinhood. 15M leaves
// ~55% headroom. Do not derive this from block.gasLimit: Arbitrum Orbit chains
// (e.g. Robinhood) report the header's 2^50 sentinel as the block gas limit,
// which makes wallets think the tx costs millions of ETH and reject it with
// "gas balance is not enough".
//
// Sepolia is the exception. Its Uniswap v3 deployment is far heavier than
// Base's: measured on an archive node, the whole launch needs ~63M gas
// (`eth_estimateGas` splits it ~37M pool + ~26M distributor), and 60M still
// reverts inside the distributor deployment with empty data. 80M clears it with
// margin and stays well under Sepolia's ~200M block limit.
const LAUNCH_GAS_LIMIT: Record<number, bigint> = {
  [base.id]: 15_000_000n,
  [sepolia.id]: 80_000_000n,
  [robinhood.id]: 15_000_000n,
};
const launchGasLimit = (chainId: number) => LAUNCH_GAS_LIMIT[chainId] ?? 15_000_000n;

const bodyM = "text-body leading-5.5 tracking-[0.01em]";
const bodyS = "text-body-s leading-5 tracking-[0.01em]";
const bodyL = "text-body-l leading-6 tracking-[0.02em]";

const tokenModifier = composeModifiers(decimalOnlyModifier, commaModifier);
const wholeModifier = composeModifiers(numberOnlyModifier, commaModifier);

const SectionLabel = ({ children }: { children: string }) => (
  <p className={`${bodyL} text-secondary`}>{children}</p>
);

const Rule = () => (
  <div className="flex h-2 w-full items-center">
    <Divider />
  </div>
);

const Actions = ({ children }: { children: React.ReactNode }) => (
  <div className="flex w-full items-center justify-end gap-4">{children}</div>
);

const BackContinue = ({
  onBack,
  onNext,
  nextLabel = "Continue",
  disabled,
}: {
  onBack: () => void;
  onNext: () => void;
  nextLabel?: string;
  disabled?: boolean;
}) => (
  <Actions>
    <Button variant="ghost" size="m" className="flex-1 xl:flex-none" onClick={onBack}>
      Back
    </Button>
    <Button
      variant="primary"
      size="m"
      className="flex-1 xl:flex-none"
      onClick={onNext}
      disabled={disabled}
    >
      {nextLabel}
    </Button>
  </Actions>
);

const StepHeader = ({
  title,
  index,
  description,
}: {
  title: string;
  index: number;
  description?: string;
}) => (
  <div className="flex w-full flex-col gap-2">
    <h1 className="font-display text-h2 font-semibold tracking-[-0.01em] text-primary">{title}</h1>
    <Stepper steps={STEP_NAMES} activeIndex={index} />
    {description && <p className={`${bodyL} text-primary`}>{description}</p>}
  </div>
);

const PickerField = ({
  label,
  type,
  icon,
  value,
  onChange,
  error,
  onOptionChange,
}: {
  label: string;
  type: "date" | "time";
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  onOptionChange?: () => void;
}) => {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="sqrt-input min-w-0 flex-1">
      <label className="sqrt-input__label">
        {label}
        <div className="sqrt-input__field mt-2">
          <input
            ref={ref}
            type={type}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={`sqrt-input__el [&::-webkit-calendar-picker-indicator]:hidden ${
              error ? "is-error" : ""
            }`}
          />
          <IconButton
            variant="secondary"
            size="s"
            aria-label={`Pick ${label}`}
            icon={icon}
            onClick={() => ref.current?.showPicker()}
          />
        </div>
      </label>
      {error && <p className={`${bodyS} mt-1 text-danger`}>{error}</p>}
    </div>
  );
};

const SupplySlider = ({
  value,
  disabled,
  onChange,
}: {
  value: number;
  disabled: boolean;
  onChange: (v: number) => void;
}) => (
  <div className="relative flex h-5 w-full items-center">
    <div className="absolute inset-x-2.5 flex gap-0.5" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="h-1 flex-1 overflow-hidden bg-strong">
          <span
            className="block h-full bg-action"
            style={{ width: `${Math.min(100, Math.max(0, value * 5 - i * 100))}%` }}
          />
        </span>
      ))}
    </div>
    <input
      type="range"
      min={0}
      max={100}
      value={value}
      disabled={disabled}
      aria-label="Supply to Distribute (% of available balance)"
      onChange={(e) => onChange(Number(e.target.value))}
      className="relative h-5 w-full cursor-pointer appearance-none bg-transparent disabled:cursor-not-allowed [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-action [&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:h-5 [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-action"
    />
  </div>
);

const SettingCard = ({
  title,
  desc,
  action,
}: {
  title: string;
  desc: string;
  action?: React.ReactNode;
}) => (
  <div className="flex w-full items-center gap-6">
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <p className={`${bodyM} text-primary`}>{title}</p>
      <p className={`${bodyS} text-secondary`}>{desc}</p>
    </div>
    {action}
  </div>
);

const ReviewRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className={`flex w-full items-center gap-4 ${bodyM}`}>
    <p className="min-w-0 flex-1 text-secondary">{label}</p>
    <p className="min-w-0 flex-1 text-right text-primary">{value}</p>
  </div>
);

const ReviewSection = ({
  title,
  onChange,
  rows,
}: {
  title: string;
  onChange?: () => void;
  rows: [string, React.ReactNode][];
}) => (
  <div className="flex w-full flex-col gap-2">
    <div className={`flex w-full items-center justify-between ${onChange ? "" : "py-2"}`}>
      <p className={`${bodyL} text-primary`}>{title}</p>
      {onChange && (
        <Button variant="outline" size="s" onClick={onChange}>
          Change
        </Button>
      )}
    </div>
    {rows.map(([label, value]) => (
      <ReviewRow key={label} label={label} value={value} />
    ))}
  </div>
);

const Status = ({
  step,
  distributor,
  chainId,
  avatarStatus,
  onRetryAvatar,
  onSkipAvatar,
}: {
  step: "wallet" | "confirming" | "ready";
  distributor?: Address;
  chainId?: number;
  avatarStatus?: AvatarStatus;
  onRetryAvatar?: () => void;
  onSkipAvatar?: () => void;
}) => (
  <div className="flex w-full flex-col items-center gap-8 text-center">
    <Image
      src="/mainnet/squarehead-loader.svg"
      alt=""
      width={325}
      height={325}
      unoptimized
      className="size-81.25 shrink-0"
    />
    <h1 className="font-display text-h2 font-semibold tracking-[-0.01em] text-primary">
      {step === "ready" ? "Your distribution is ready!" : "Setting up your distribution"}
    </h1>
    {step === "wallet" && (
      <div className="flex flex-col items-center gap-2">
        <p className={`${bodyM} text-tertiary`}>Waiting for you to</p>
        <p className="text-h4 leading-none font-medium text-accent">Confirm in your wallet</p>
      </div>
    )}
    {step === "confirming" && (
      <div className="flex flex-col items-center gap-2">
        <IconRotate2 size={40} className="text-accent animate-spin [animation-direction:reverse]" />
        <p className="text-h4 leading-none font-medium text-accent">Confirming on-chain…</p>
        <p className={`${bodyM} text-tertiary`}>This can take a moment. Keep this tab open.</p>
      </div>
    )}
    {step === "ready" && (
      <>
        <p className={`w-full text-left ${bodyM} text-secondary`}>
          Your distribution is live. Share it and let the market grow with it.
        </p>
        {distributor && (
          <p data-clarity-mask="true" className={`w-full text-left ${bodyM} text-tertiary`}>
            Distribution address: {distributor}
          </p>
        )}
        {avatarStatus === "pending" && (
          <p className={`w-full text-left ${bodyM} text-secondary`}>Uploading avatar…</p>
        )}
        {avatarStatus === "error" && (
          <div className="flex w-full flex-col gap-2 rounded-m border border-danger bg-surface p-4">
            <p className={`${bodyM} text-danger`}>
              Avatar upload failed. Your distribution is live — retry or skip.
            </p>
            <div className="flex gap-2">
              <Button variant="primary" size="s" onClick={onRetryAvatar}>
                Retry
              </Button>
              <Button variant="outline" size="s" onClick={onSkipAvatar}>
                Skip
              </Button>
            </div>
          </div>
        )}
        <div className="flex w-full flex-col gap-4 xl:flex-row xl:justify-center">
          <Link
            href={
              distributor
                ? `/distribution?address=${distributor}${chainId ? `&chain=${chainToSlug(chainId)}` : ""}`
                : DISTRIBUTION_LIST
            }
            className="sqrt-btn sqrt-btn--outline sqrt-btn--l"
          >
            <span className="sqrt-btn__label">Go to distribution</span>
          </Link>
        </div>
      </>
    )}
  </div>
);

const DistributeWizard = ({ initialToken }: { initialToken?: Address }) => {
  const searchParams = useSearchParams();
  const queryToken = (searchParams.get("token") as Address | null) ?? undefined;
  const targetToken = initialToken ?? queryToken;

  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const { chainId, wrongChain, switchToSelected, select } = useSelectedChain();
  const publicClient = usePublicClient({ chainId });
  const openConnectModal = useClarityConnectModal();

  const [step, setStep] = useState<Step>(targetToken ? "welcome" : "router");
  const consented = useClarityStep("distribution_wizard", step);
  const [token, setToken] = useState<TokenInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [distributor, setDistributor] = useState<Address | null>(null);
  const importAddress = useInput("", undefined, addressValidator);
  const [importing, setImporting] = useState(false);
  // Bumped whenever the address or chain changes so a late RPC response can't
  // attach a token read on the previous chain/address to the current screen.
  const importSeq = useRef(0);
  const importChainRef = useRef(chainId);

  const assets = useMemo(() => (chainId ? getParticipationAssets(chainId) : []), [chainId]);
  const [assetIndex, setAssetIndex] = useState(0);
  const asset: ParticipationAsset | undefined = assets[assetIndex];

  const [protocolFeeBps, setProtocolFeeBps] = useState<bigint>(0n);
  const [buyAndBurnMinBps, setBuyAndBurnMinBps] = useState<bigint>(0n);

  const protocolFeePct = Number(protocolFeeBps) / 100;
  const minAnchorPct = Number(buyAndBurnMinBps) / 100;
  // Founder share cap, derived entirely from the on-chain Factory config: the
  // anchor can never drop below config().buyBackAndBurnMinBps, so the founder
  // gets at most 100% − protocolFee − minAnchor.
  const maxFounderBps =
    10000n - protocolFeeBps - buyAndBurnMinBps > 0n
      ? 10000n - protocolFeeBps - buyAndBurnMinBps
      : 0n;
  const founderCapPct = Number(maxFounderBps) / 100;

  // token details step: on-chain identity is read-only, the profile is editable
  const tokenName = useInput("");
  const tokenSymbol = useInput("");
  const tokenSupply = useInput("");
  const profileInputs = {
    description: useInput(""),
    website: useInput("", undefined, urlValidator("Website")),
    github: useInput("", undefined, urlValidator("Github")),
    x: useInput("", undefined, urlValidator("X")),
    discord: useInput("", undefined, urlValidator("Discord")),
  } satisfies Record<(typeof PROFILE_FIELDS)[number], ReturnType<typeof useInput>>;
  const avatar = useAvatarPicker();
  const [avatarStatus, setAvatarStatus] = useState<AvatarStatus>("idle");
  const [avatarCid, setAvatarCid] = useState<string | null>(null);
  const [avatarChainId, setAvatarChainId] = useState<number | null>(null);

  // form state
  const initialSupply = useInput("", tokenModifier, positiveNumberValidator("Initial token supply"));

  // participation-asset wallet balance — validates the "Initial liquidity" input
  const [assetBalance, setAssetBalance] = useState<bigint | null>(null);
  useEffect(() => {
    if (!publicClient || !address || !asset) {
      setAssetBalance(null);
      return;
    }
    if (asset.native) {
      publicClient
        .getBalance({ address })
        .then(setAssetBalance)
        .catch(() => {});
    } else {
      getTokenV1Contract(publicClient, asset.address)
        .read.balanceOf([address])
        .then(setAssetBalance)
        .catch(() => {});
    }
  }, [publicClient, address, asset]);

  const liquidityValidator = useMemo<InputValidator>(
    () => (v) => {
      const base = positiveNumberValidator("Initial liquidity")(v);
      if (base) return base;
      if (asset && assetBalance !== null) {
        try {
          if (parseUnits(v.replace(/,/g, ""), asset.decimals) > assetBalance) {
            return `Insufficient ${asset.symbol} balance`;
          }
        } catch {
          // mid-edit value — pass through
        }
      }
      return null;
    },
    [asset, assetBalance],
  );
  const liquidity = useInput("", tokenModifier, liquidityValidator);

  const toDistribute = useInput("", tokenModifier, positiveNumberValidator("Supply to distribute"));
  const startDate = useInput("", undefined, requiredValidator("Start date"));
  const startTime = useInput("", undefined, requiredValidator("Start time"));
  const epochDurationInput = useInput(EPOCH_DURATIONS[3]);
  const [releaseTypeIdx, setReleaseTypeIdx] = useState(0);
  const endDate = useInput("");
  const epochs = useInput("", wholeModifier);
  const perEpoch = useInput("", tokenModifier);
  const minParticipation = useInput("", tokenModifier);
  const claimDelay = useInput("0", numberOnlyModifier);
  const [founderOn, setFounderOn] = useState(false);
  // Cap the founder share as the user types: values over the on-chain-derived
  // cap snap to it instead of showing an error, matching how the balance inputs behave.
  // Fractional percents are allowed (e.g. 0.5% → 50 bps).
  const founderShareModifier: InputModifier = (v) => {
    const digits = allowCharsModifier(/[^0-9.]/g)(v);
    const n = parseFloat(digits);
    if (!isNaN(n) && n > founderCapPct) return String(founderCapPct);
    return digits;
  };
  const founderShareValidator: InputValidator = (v) => {
    if (v.trim() === "") return "Founder share is required";
    const n = parseFloat(v);
    if (isNaN(n) || n <= 0) return "Founder share must be greater than 0";
    return null;
  };
  const founderShare = useInput("", founderShareModifier, founderShareValidator);
  const founderReceiver = useInput("", undefined, addressValidator);

  useEffect(() => {
    if (!consented) return;
    setClarityTags({
      distribution_asset: asset?.symbol,
      distribution_release_type: releaseTypeIdx === 0 ? "time" : "epoch",
      distribution_founder_rule: founderOn ? "on" : "off",
      distribution_epoch_duration: epochDurationInput.value,
    });
  }, [asset?.symbol, consented, epochDurationInput.value, founderOn, releaseTypeIdx]);

  const loadToken = async (addr: Address) => {
    if (!publicClient) return false;
    const seq = ++importSeq.current;
    const requestChainId = chainId;
    setImporting(true);
    setLoadError(null);
    try {
      const contract = getTokenV1Contract(publicClient, addr);
      const [name, symbol, decimals, totalSupply, balance, profile] = await Promise.all([
        contract.read.name(),
        contract.read.symbol(),
        contract.read.decimals(),
        contract.read.totalSupply(),
        address ? contract.read.balanceOf([address]) : Promise.resolve(null),
        contract.read
          .getAllMetadata()
          .then((entries) => {
            const loaded = {
              ...EMPTY_PROFILE,
              ...Object.fromEntries(
                entries.filter((e) => isTokenProfileKey(e.key)).map((e) => [e.key, e.value.trim()]),
              ),
            };
            return {
              ...loaded,
              avatar: normalizeAvatarValue(loaded.avatar) ?? "",
            } satisfies TokenProfile;
          })
          .catch(() => ({ ...EMPTY_PROFILE })),
      ]);
      if (seq !== importSeq.current || importChainRef.current !== requestChainId) return false;
      setToken({ address: addr, name, symbol, decimals: Number(decimals), totalSupply, balance, profile });
      tokenName.onChange(name);
      tokenSymbol.onChange(symbol);
      tokenSupply.onChange(`${commaModifier(formatUnits(totalSupply, Number(decimals)))} ${symbol}`);
      for (const key of PROFILE_FIELDS) profileInputs[key].onChange(profile[key] ?? "");
      avatar.reset();
      setAvatarStatus("idle");
      setAvatarCid(null);
      setAvatarChainId(null);
      setDistributor(null);
      return true;
    } catch (e) {
      if (seq !== importSeq.current || importChainRef.current !== requestChainId) return false;
      console.error(e);
      setLoadError("Couldn't read that token on this network.");
      return false;
    } finally {
      if (seq === importSeq.current) setImporting(false);
    }
  };

  // A chain switch invalidates any in-flight import and drops the imported
  // token (it was read on the old chain). Send the user back to the import
  // screen so they can re-import on the newly selected chain. The wallet /
  // confirming / ready steps are left alone: a chain change there is either a
  // wallet-side change or too late to restart the flow.
  const previousImportChain = useRef(chainId);
  useEffect(() => {
    const changed = previousImportChain.current !== chainId;
    // Remember the chain this effect last saw: it re-runs on every `step`
    // change, and without this a single earlier chain switch would make it
    // treat every later step change (e.g. import → welcome) as a new switch.
    previousImportChain.current = chainId;
    importChainRef.current = chainId;
    if (!changed) return;
    importSeq.current += 1;
    if (step === "wallet" || step === "confirming" || step === "ready") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(null);
    setLoadError(null);
    setImporting(false);
    setStep((s) => (s === "router" || s === "import" ? s : "import"));
  }, [chainId, step]);

  useEffect(() => {
    if (targetToken) void loadToken(targetToken).then((ok) => ok && setStep("welcome"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetToken, publicClient]);

  useEffect(() => {
    if (!publicClient) return;
    getFactoryV1Contract(publicClient)
      .read.config()
      .then(([fee, , min]) => {
        setProtocolFeeBps(fee);
        setBuyAndBurnMinBps(min);
      })
      .catch(() => {});
  }, [publicClient]);

  useEffect(() => {
    if (!token || !address || !publicClient) return;
    getTokenV1Contract(publicClient, token.address)
      .read.balanceOf([address])
      .then((balance) => setToken((t) => (t ? { ...t, balance } : t)))
      .catch(() => {});
  }, [token?.address, address, publicClient]);

  const decimals = token?.decimals ?? 18;
  // null = unknown (no wallet / read pending); a real 0n still caps inputs at 0.
  // Deriving from `address` also drops a previous wallet's balance on disconnect.
  const balanceBig = address ? token?.balance ?? null : null;
  const tryParseAmount = (v: string): bigint | null => {
    try {
      return parseUnits(v.replace(/,/g, "") || "0", decimals);
    } catch {
      return null;
    }
  };
  const initialBig = tryParseAmount(initialSupply.value) ?? 0n;
  const distributedBig = tryParseAmount(toDistribute.value) ?? 0n;
  const availableBig =
    balanceBig !== null ? (balanceBig > initialBig ? balanceBig - initialBig : 0n) : null;

  const balanceNum = balanceBig !== null ? Number(formatUnits(balanceBig, decimals)) : null;
  const initialNum = Number(formatUnits(initialBig, decimals));
  const distributedNum = Number(formatUnits(distributedBig, decimals));
  const percent =
    availableBig !== null && availableBig > 0n
      ? Math.min(100, Number((distributedBig * 100n) / availableBig))
      : 0;

  // bigint formatting keeps fractions precise (500.5 stays 500.5, never floored)
  const fmtAmount = (v: bigint) => commaModifier(formatUnits(v, decimals));

  // Both amounts come out of the same wallet balance, so they stay coupled:
  // - typing "Initial token supply" caps itself at the balance and live-shrinks
  //   "Supply to distribute" when the LP deposit eats into it,
  // - typing "Supply to distribute" is capped live at the remainder, so it can
  //   never exceed the balance (no over-100% state).
  // When the balance is unknown (wallet disconnected or read pending) both
  // fields stay uncapped so the form can be filled before connecting.
  const onInitialSupplyChange = (v: string) => {
    const parsed = tryParseAmount(v);
    if (parsed === null) {
      // mid-edit value ("1.") — pass through untouched
      initialSupply.onChange(v);
      return;
    }
    if (balanceBig !== null && parsed > balanceBig) {
      // over balance → snap to the balance (and empty the distribute field)
      initialSupply.onChange(fmtAmount(balanceBig));
      if (distributedBig > 0n) toDistribute.onChange(fmtAmount(0n));
      return;
    }
    // keep the user's text exactly as typed, so "1.", "1.5", "1000.25" survive
    initialSupply.onChange(v);
    if (balanceBig !== null) {
      const leftBig = balanceBig - parsed;
      if (distributedBig > leftBig) toDistribute.onChange(fmtAmount(leftBig));
    }
  };
  const onToDistributeChange = (v: string) => {
    const parsed = tryParseAmount(v);
    if (availableBig !== null && parsed !== null && parsed > availableBig) {
      toDistribute.onChange(fmtAmount(availableBig));
      return;
    }
    toDistribute.onChange(v);
  };

  const founderBps = founderOn ? BigInt(Math.round((parseFloat(founderShare.value) || 0) * 100)) : 0n;
  // the anchor takes whatever the founder and the protocol fee leave behind,
  // so the three shares always sum to exactly 100%
  const buyAndBurnBps = 10000n - protocolFeeBps - founderBps;
  const priceAnchorPct = Number(buyAndBurnBps) / 100;
  const founderPct = Number(founderBps) / 100;

  // Initial price preview: 1 TOKEN ≈ liquidity / initial supply (asset units)
  const liquidityNum = Number(liquidity.value.replace(/,/g, "")) || 0;
  const initialPrice =
    initialNum > 0 && liquidityNum > 0 ? liquidityNum / initialNum : null;

  // Epoch-based coupling (restored from the old wizard): "Supply to distribute"
  // is the source of truth — typing one field recomputes the other. The per-epoch
  // amount snaps to the exact floor division, so perEpoch × epochs ≤ supply and
  // the contract's `totalDistributionAmount >= calculateTotal(...)` always holds.
  const epochsOnChange = (v: string) => {
    epochs.onChange(v);
    const n = parseInt(v.replace(/,/g, ""), 10);
    if (!n || n < 1 || !distributedNum) {
      perEpoch.onChange("");
      return;
    }
    perEpoch.onChange(commaModifier(String(Number((distributedNum / n).toFixed(6)))));
  };

  const perEpochOnChange = (v: string) => {
    const n = Number(v.replace(/,/g, ""));
    if (!n || !distributedNum) {
      perEpoch.onChange(v);
      epochs.onChange("");
      return;
    }
    if (n > distributedNum) {
      perEpoch.onChange(v);
      epochs.onChange("1");
      perEpoch.setError("Release per Epoch exceeds the supply to distribute");
      return;
    }
    const count = Math.max(1, Math.floor(distributedNum / n));
    epochs.onChange(String(count));
    perEpoch.onChange(commaModifier(String(Number((distributedNum / count).toFixed(6)))));
  };

  // keep the pair consistent when "Supply to distribute" changes afterwards
  useEffect(() => {
    if (releaseTypeIdx !== 1) return;
    const n = parseInt(epochs.value.replace(/,/g, ""), 10);
    if (!n || n < 1 || !distributedNum) return;
    const per = Number((distributedNum / n).toFixed(6));
    if (Number(perEpoch.value.replace(/,/g, "")) !== per) {
      perEpoch.onChange(commaModifier(String(per)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toDistribute.value, epochs.value, releaseTypeIdx]);

  const startMs = useMemo(() => {
    if (!startDate.value || !startTime.value) return null;
    return Number(parseLocalToTimestampSec(startDate.value, startTime.value)) * 1000;
  }, [startDate.value, startTime.value]);

  // Time-based: the schedule runs to the start's time of day on the end date.
  const timeBasedEndMs = useMemo(() => {
    if (!endDate.value || !startTime.value) return null;
    return Number(parseLocalToTimestampSec(endDate.value, startTime.value)) * 1000;
  }, [endDate.value, startTime.value]);

  // Epoch / emission math
  const epochsCount = useMemo(() => {
    if (releaseTypeIdx === 0) {
      if (startMs === null || timeBasedEndMs === null) return 0;
      const duration = EPOCH_DURATION_MS[epochDurationInput.value];
      return Math.max(0, Math.floor((timeBasedEndMs - startMs) / duration));
    }
    return Math.floor(parseFloat(epochs.value.replace(/,/g, "")) || 0);
  }, [releaseTypeIdx, startMs, timeBasedEndMs, epochDurationInput.value, epochs.value]);

    // Epoch-based: when the schedule ends (start + epochs × duration)
  const epochBasedEndMs = useMemo(() => {
    if (releaseTypeIdx !== 1 || startMs === null || epochsCount < 1) return null;
    return startMs + epochsCount * EPOCH_DURATION_MS[epochDurationInput.value];
  }, [releaseTypeIdx, startMs, epochsCount, epochDurationInput.value]);

const totalDistributionAmount = useMemo(() => {
    if (!token) return 0n;
    // "Supply to distribute" is the source of truth in both modes; in epoch-based
    // mode the per-epoch amount is floored from it at confirm time, which keeps
    // perEpoch × epochs ≤ total (the contract validates this invariant).
    return parseUnits(toDistribute.value.replace(/,/g, "") || "0", token.decimals);
  }, [token, toDistribute.value]);

  const releasePerEpoch = useMemo(() => {
    if (epochsCount <= 0) return 0n;
    return totalDistributionAmount / BigInt(epochsCount);
  }, [totalDistributionAmount, epochsCount]);

  const stepValidation = (): boolean => {
    switch (step) {
      case "details":
        return validateAll(
          profileInputs.website,
          profileInputs.github,
          profileInputs.x,
          profileInputs.discord,
        );
      case "supply": {
        if (!validateAll(initialSupply, liquidity, toDistribute)) return false;
        // Only enforce the cap once the wallet balance is known; before that the
        // form is intentionally free so it can be filled disconnected.
        if (balanceNum !== null && initialNum + distributedNum > balanceNum) {
          toDistribute.setError("Not enough token balance");
          return false;
        }
        return true;
      }
      case "release":
        if (!validateAll(startDate, startTime, epochDurationInput)) return false;
        {
          // the contract requires startTimestamp >= block.timestamp; keep a small
          // buffer so it can't expire while the user signs
          const startSec = Number(
            parseLocalToTimestampSec(startDate.value, startTime.value),
          );
          if (startSec > 0 && startSec < Math.floor(Date.now() / 1000) + START_TIME_BUFFER_SEC) {
            startDate.setError("Start must be in the future");
            return false;
          }
        }
        if (epochsCount < 1) {
          if (releaseTypeIdx === 0)
            endDate.setError("End must cover at least one full Epoch");
          else epochs.setError("Must cover at least one full Epoch");
          return false;
        }
        if (releaseTypeIdx === 0 && !validateAll(endDate)) return false;
        if (releaseTypeIdx === 1 && !validateAll(epochs, perEpoch)) return false;
        return true;
      case "rules":
        return !founderOn || validateAll(minParticipation, claimDelay, founderShare, founderReceiver);
      default:
        return true;
    }
  };

  const goNext = () => {
    if (!stepValidation()) return;
    const idx = FORM_STEPS.indexOf(step);
    setStep(FORM_STEPS[idx + 1]);
  };
  const goBack = () => {
    const idx = FORM_STEPS.indexOf(step);
    setStep(idx > 0 ? FORM_STEPS[idx - 1] : "welcome");
  };

  const approveIfNeeded = async (erc20: Address, owner: Address, spender: Address, amount: bigint) => {
    // writes must go through the wallet client, not the public RPC
    const contract = getTokenV1Contract(walletClient!, erc20);
    const allowance = await contract.read.allowance([owner, spender]);
    if (allowance >= amount) return;
    const hash = await contract.write.approve([spender, maxUint256], {
      account: walletClient!.account,
      chain: walletClient!.chain,
    });
    const receipt = await publicClient!.waitForTransactionReceipt({ hash });
    if (receipt.status === "reverted") throw new Error("approve failed");
  };

  // The chain's own clock — local time can drift from block.timestamp.
  const latestChainSeconds = useCallback(async (): Promise<number> => {
    if (!publicClient) return Math.floor(Date.now() / 1000);
    try {
      const block = await publicClient.getBlock({ blockTag: "latest" });
      return Number(block.timestamp);
    } catch {
      return Math.floor(Date.now() / 1000);
    }
  }, [publicClient]);

  // The profile is distribution metadata: token metadata only prefills it.
  const buildDistributionMetadata = (avatarFileCid: string | null) => {
    if (!token) return [];
    const profile: TokenProfile = {
      avatar: avatarFileCid ? `ipfs://${avatarFileCid}` : token.profile.avatar,
      description: profileInputs.description.value.trim(),
      website: normalizeUrl(profileInputs.website.value),
      github: normalizeUrl(profileInputs.github.value),
      x: normalizeUrl(profileInputs.x.value),
      discord: normalizeUrl(profileInputs.discord.value),
    };
    return tokenMetadataEntries(token.name, token.symbol, profile).filter(
      (entry) => entry.value.trim() !== "",
    );
  };

  // The distributor must exist (and its metadata must be on-chain) before the
  // avatar API issues a link, so this runs after the distribution transaction.
  const uploadDistributionAvatar = async (
    distributorAddress: Address,
    chainIdForUpload: number,
    cid: string,
    file: File,
  ) => {
    setAvatarStatus("pending");
    try {
      const { upload_url } = await requestDistributionUploadLink(
        distributorAddress,
        cid,
        chainIdForUpload,
      );
      if ((await uploadToIpfs(file, upload_url)) !== cid) throw new Error("CID mismatch");
      setAvatarStatus("done");
    } catch (e) {
      console.error(e);
      setAvatarStatus("error");
      showToast("avatar.failed");
    }
  };

  const retryAvatar = () => {
    if (!distributor || !avatarCid || !avatarChainId || !avatar.file) return;
    void uploadDistributionAvatar(distributor, avatarChainId, avatarCid, avatar.file);
  };

  const onConfirm = async () => {
    if (!walletClient || !publicClient || !token || !asset) {
      showToast("generic.error");
      return;
    }
    if (!isConnected || !address) {
      openConnectModal?.();
      return;
    }
    if (wrongChain) {
      switchToSelected();
      return;
    }
    // `wrongChain` comes from the account state; the wallet client is what the
    // transaction actually goes through, so guard on its chain too.
    if (walletClient.chain && walletClient.chain.id !== chainId) {
      showToast("network.wrong", { params: { chain: chainToName(chainId) } });
      setStep("review");
      return;
    }
    setLaunchError(null);

    trackClarityEvent("distribution_wizard_submit");

    // The supply step can be completed while disconnected (balance unknown), so
    // re-check it now that the wallet is connected and its balance is known.
    if (balanceNum !== null && initialNum + distributedNum > balanceNum) {
      toDistribute.setError("Not enough token balance");
      setStep("supply");
      return;
    }

    // Re-check the start time at confirm: it may have slipped into the past while
    // the user filled the form, and the contract reverts `start timestamp in the past`.
    // Compare against the chain's own block time, not the local clock.
    const startTimestamp = parseLocalToTimestampSec(startDate.value, startTime.value);
    const chainNow = await latestChainSeconds();
    if (Number(startTimestamp) < chainNow + START_TIME_BUFFER_SEC) {
      startDate.setError("Start must be in the future");
      showToast("tx.reverted", {
        params: { reason: "start time is in the past — pick a later one" },
      });
      setStep("release");
      return;
    }

    if (
      !validateAll(
        profileInputs.website,
        profileInputs.github,
        profileInputs.x,
        profileInputs.discord,
      )
    ) {
      setStep("details");
      return;
    }

    setAvatarStatus("idle");
    setAvatarCid(null);
    setAvatarChainId(null);
    const avatarFile = avatar.file;
    let avatarFileCid: string | null = null;
    if (avatarFile) {
      try {
        avatarFileCid = await predictCid(avatarFile);
      } catch (e) {
        console.error(e);
        showToast("avatar.predictionFailed");
      }
    }
    const initialMetadata = buildDistributionMetadata(avatarFileCid);
    const launchChainId = walletClient.chain.id;

    setStep("wallet");
    const participationDecimals = asset.decimals;
    const participationAmount = parseUnits(liquidity.value.replace(/,/g, ""), participationDecimals);
    const distributionLiquidity = parseUnits(initialSupply.value.replace(/,/g, ""), token.decimals);
    const factory = getFactoryV1Contract(walletClient);
    const addresses = getAddresses(launchChainId);
    const toastId = "distribution-launch";

    try {
      const epochDuration = BigInt(EPOCH_DURATION_MS[epochDurationInput.value] / 1000);
      const minPart = parseUnits(minParticipation.value.replace(/,/g, "") || "0", participationDecimals);
      const claimDelaySeconds = BigInt((parseInt(claimDelay.value) || 0) * 86400);

      const shares = [] as {
        shareBps: bigint;
        hook: { contractAddress: Address; callData: `0x${string}` };
      }[];
      if (founderBps > 0n) {
        shares.push({
          shareBps: founderBps,
          hook: {
            contractAddress: addresses.transferToHook,
            callData: encodeFunctionData({
              abi: transferToHookAbi,
              functionName: "transferTo",
              args: [asset.address, founderReceiver.value.trim() as Address],
            }),
          },
        });
      }

      const config = {
        distributionToken: token.address,
        participationToken: asset.address,
        epochDuration,
        startTimestamp,
        minParticipation: minPart,
        claimDelaySeconds,
        allowFutureEpochParticipation: true,
        releasePolicy: RELEASE_POLICY_CREATOR_OR_FACTORY,
        shares,
        emissionFunction: {
          emissionContract: addresses.fixedEmission,
          curveConfig: encodePacked(["uint256"], [releasePerEpoch]),
        },
        allowlistSigner: zeroAddress,
        allowlistDeadline: 0n,
        numberOfEpochs: BigInt(epochsCount),
        totalDistributionAmount,
        initialMetadata,
        metadataEditable: true,
      };

      const [token0, token1] =
        asset.address.toLowerCase() < token.address.toLowerCase()
          ? [asset.address, token.address]
          : [token.address, asset.address];
      const amount0Desired =
        token0 === asset.address ? participationAmount : distributionLiquidity;
      const amount1Desired =
        token1 === asset.address ? participationAmount : distributionLiquidity;
      const sqrtPriceX96 = quickSqrtPriceX96(amount1Desired, amount0Desired);

      // Wrap only the shortfall: if the wallet already holds enough WETH we go straight
// to the factory (one prompt). Otherwise we deposit first, then the factory call —
// two wallet prompts, which is fine.
if (asset.native) {
        const weth = getWethContract(walletClient);
        const wethBalance = await weth.read.balanceOf([address]);
        const shortfall = participationAmount - wethBalance;
        if (shortfall > 0n) {
          showToast("wrap.pending", {
            id: toastId,
            params: { asset: asset.symbol },
          });
          const wrapHash = await weth.write.deposit({
            value: shortfall,
            account: walletClient.account,
            chain: walletClient.chain,
          });
          const wrapReceipt = await publicClient.waitForTransactionReceipt({
            hash: wrapHash,
          });
          if (wrapReceipt.status === "reverted") throw new Error("wrap failed");
        }
      }
      await approveIfNeeded(asset.address, address, factory.address, participationAmount);
      await approveIfNeeded(
        token.address,
        address,
        factory.address,
        distributionLiquidity + totalDistributionAmount,
      );

      // Re-check the start time: approvals + wallet prompts can take long enough
      // that a near-future start expires, and the contract reverts.
      const chainNowLate = await latestChainSeconds();
      if (Number(startTimestamp) < chainNowLate + START_TIME_BUFFER_SEC) {
        showToast("tx.reverted", {
          id: toastId,
          params: { reason: "start time passed while confirming — pick a later one" },
        });
        startDate.setError("Start must be in the future");
        setStep("release");
        return;
      }

      const args = [
        sqrtPriceX96,
        participationAmount,
        distributionLiquidity,
        0n,
        0n,
        config,
        buyAndBurnBps,
        EMPTY_PERMIT2,
        EMPTY_PERMIT2,
      ] as const;
      setStep("confirming");
      showToast("launch.pending", { id: toastId });
      // Simulate first: a revert here costs nothing and viem decodes the reason,
      // so the wallet never opens for a call that cannot succeed. The gas limit
      // has to be passed — the default eth_call gas is too low for this launch on
      // some chains, which reads as a bogus "reverted".
      try {
        await publicClient.simulateContract({
          address: factory.address,
          abi: factoryV1Abi,
          functionName: "createLiquidityAndDistribution",
          args,
          account: address,
          gas: launchGasLimit(launchChainId),
        });
      } catch (e) {
        // Advisory only. Public RPCs answer this heavy call with a bare "execution
        // reverted" even when the same calldata succeeds against the same state on
        // a local node, so a failed simulation must not block the wallet — the
        // wallet's own execution and the receipt stay authoritative.
        console.warn("[distribution] simulation reverted — continuing to the wallet", describeError(e));
      }

      // Skip eth_estimateGas: public RPCs cap their estimate for this heavy launch
      // and return a bogus "reverted". Use a fixed limit instead.
      const hash = await factory.write.createLiquidityAndDistribution(args, {
        account: walletClient.account,
        chain: walletClient.chain,
        gas: launchGasLimit(launchChainId),
      });
      const receipt = await publicClient
        .waitForTransactionReceipt({ hash })
        .catch((e) => {
          console.error(e);
          // Tx was broadcast, so the distribution may already exist. A failed
          // receipt fetch must not read as "launch failed".
          showToast("launch.unconfirmed", {
            id: toastId,
            action: viewTransactionAction(walletClient.chain.id, hash),
          });
          return null;
        });
      if (!receipt) {
        setStep("review");
        return;
      }
      if (receipt.status === "reverted") {
        // A receipt carries no revert data, so replay the call against the block
        // before it to recover the reason. If the replay passes (state moved
        // since), say so instead of inventing a cause.
        const replay = await publicClient
          .simulateContract({
            address: factory.address,
            abi: factoryV1Abi,
            functionName: "createLiquidityAndDistribution",
            args,
            account: address,
            gas: launchGasLimit(launchChainId),
            blockNumber: receipt.blockNumber - 1n,
          })
          .then(() => null)
          .catch((e) => describeError(e));
        const message = replay
          ? `The launch transaction reverted on-chain: ${replay} (${hash}).`
          : `The launch transaction reverted on-chain with no reason (${hash}). The same call succeeds on the current state, so the failure was specific to that block — check the transaction on the explorer before retrying.`;
        setLaunchError(message);
        showToast("launch.failed", { id: toastId, action: viewTransactionAction(launchChainId, hash) });
        throw new Error(message);
      }
      showToast("launch.success", { id: toastId, action: viewTransactionAction(launchChainId, hash) });
      // the distributor is created by the DistributionV1Factory, not FactoryV1
      let distributorAddress: Address | undefined;
      for (const log of receipt.logs) {
        try {
          const event = decodeEventLog({
            abi: distributionV1FactoryAbi,
            data: log.data,
            topics: log.topics,
          });
          if (event.eventName === "NewDistributor") {
            distributorAddress = (event.args as { distributor: Address }).distributor;
            setDistributor(distributorAddress);
          }
        } catch {}
      }
      trackClarityEvent("distribution_wizard_complete");
      setStep("ready");
      if (avatarFileCid && avatarFile && distributorAddress) {
        setAvatarCid(avatarFileCid);
        setAvatarChainId(launchChainId);
        void uploadDistributionAvatar(
          distributorAddress,
          launchChainId,
          avatarFileCid,
          avatarFile,
        );
      }
    } catch (e) {
      console.error(e);
      trackClarityEvent("distribution_wizard_error");
      const message = describeError(e);
      setLaunchError(message);
      // A transport timeout may still have broadcast the transaction, so don't
      // invite a retry that could create a second distribution.
      if (isTransportTimeout(e)) showToast("deploy.timeout", { id: toastId });
      else showToast("tx.reverted", { id: toastId, params: { reason: message } });
      setStep("review");
    }
  };

  const header = <MainnetHeader ribbonStays={step === "import"} />;

  if (step === "router") {
    return (
      <>
        {header}
        <RouterPage onImport={() => setStep("import")} />
      </>
    );
  }

  if (step === "wallet" || step === "confirming" || step === "ready") {
    return (
      <>
        {header}
        <WizardShell>
          <Status
            step={step}
            distributor={distributor ?? undefined}
            chainId={chainId}
            avatarStatus={avatarStatus}
            onRetryAvatar={retryAvatar}
            onSkipAvatar={() => setAvatarStatus("skipped")}
          />
        </WizardShell>
      </>
    );
  }

  if (step === "import" || !token) {
    return (
      <>
        {header}
        <WizardShell
          closeHref="/"
          spacious
          onClose={() => trackClarityEvent("distribution_wizard_cancel")}
        >
          {step === "import" && (
            <ImportToken
              address={importAddress}
              onAddressChange={(v) => {
                importAddress.onChange(v);
                importSeq.current += 1;
                setToken(null);
                setLoadError(null);
                setImporting(false);
              }}
              chainId={chainId}
              onChainChange={(id) => {
                if (id === chainId) return;
                importSeq.current += 1;
                setToken(null);
                setLoadError(null);
                setImporting(false);
                select(id);
              }}
              token={token}
              loading={importing}
              error={loadError}
              onImport={() => {
                if (importAddress.validate()) void loadToken(importAddress.value.trim() as Address);
              }}
              onConfirm={() => {
                // Reflect the token in the URL (shallow, no remount) so a refresh
                // re-imports instead of dropping back to the router.
                window.history.replaceState(
                  null,
                  "",
                  `${DISTRIBUTION_LAUNCH_HREF}?token=${token!.address}&chain=${chainToSlug(chainId)}`,
                );
                setStep("welcome");
              }}
            />
          )}
        </WizardShell>
      </>
    );
  }

  const formIndex = FORM_STEPS.indexOf(step);
  const split = { priceAnchorPct, founderSharePct: founderPct, protocolFeePct };

  return (
    <>
      {header}
      <WizardShell
        closeHref="/"
        onClose={() => trackClarityEvent("distribution_wizard_cancel")}
      >
        <div className="flex w-full flex-col gap-8">
          {step === "welcome" && (
            <>
              <div className="flex w-full flex-col gap-2">
                <h1 className="font-display text-h2 font-semibold tracking-[-0.01em] text-primary">
                  Welcome to Distribution
                </h1>
                <p className={`${bodyS} text-secondary`}>Here&apos;s how it works</p>
              </div>
              <HackathonBanner title="You’re launching during the Builder Hackathon">
                To receive a prize, your distribution must run until at least 20 Jan 2027, one month after the hackathon ends.
              </HackathonBanner>
              <div className={`${bodyL} flex w-full flex-col gap-6 text-primary`}>
                <p>
                  Your token is released gradually, over timed windows called{" "}
                  <strong className="font-bold">Epochs</strong>, not all at once. In each Epoch, people
                  take part with funds. When it closes, that Epoch&apos;s tokens are shared out
                  proportionally, at one price for everyone.
                </p>
                <p>
                  As it runs, your token <span className="text-accent">raises funds</span>, finds a{" "}
                  <span className="text-accent">fair price</span>, and builds{" "}
                  <span className="text-accent">non-withdrawable initial liquidity</span>, all at once.
                </p>
              </div>
              <Actions>
                <Button variant="primary" size="l" className="flex-1 xl:flex-none" onClick={() => setStep("details")}>
                  Start distribution
                </Button>
              </Actions>
            </>
          )}

          {step === "details" && (
            <>
              <StepHeader
                title="Distribution"
                index={formIndex}
                description="Check your token’s details. Participants see these before they join."
              />
              <div className="flex w-full flex-col gap-6">
                <div className="flex w-full flex-col gap-4">
                  <SectionLabel>Token details</SectionLabel>
                  <div className="flex w-full flex-col gap-4 xl:flex-row">
                    <div className="flex w-47.5 shrink-0 flex-col gap-2 xl:w-56 xl:gap-4">
                      <AvatarUpload
                        image={avatar.preview ?? token.profile.avatar}
                        onPick={avatar.pick}
                        buttonLabel="Change avatar"
                        className="aspect-square w-full"
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-4">
                      <p className={`${bodyM} text-secondary`}>These are set on-chain and can’t be changed.</p>
                      <Input state={tokenName} label="Token Name" disabled />
                      <Input state={tokenSymbol} label="Token symbol" disabled />
                      <Input state={tokenSupply} label="Total Supply" disabled />
                    </div>
                  </div>
                </div>
                <Rule />
                <div className="flex w-full flex-col gap-4 xl:gap-6">
                  <SectionLabel>Project profile</SectionLabel>
                  <p className={`${bodyM} text-primary`}>
                    Optional, but it’s what participants check first. Projects with a profile earn more trust.
                  </p>
                  <TextArea
                    state={profileInputs.description}
                    label="About the project"
                    placeholder="What are you building, and what does the token do?"
                  />
                  {(
                    [
                      ["website", "Website link", "https://yourproject.com"],
                      ["github", "Github link", "https://github.com/yourproject"],
                      ["x", "X link", "https://x.com/yourproject"],
                      ["discord", "Discord link", "https://discord.gg/yourinvite"],
                    ] as const
                  ).map(([key, label, placeholder]) => (
                    <Input
                      key={key}
                      state={profileInputs[key]}
                      label={label}
                      placeholder={placeholder}
                    />
                  ))}
                </div>
              </div>
              <BackContinue onBack={goBack} onNext={goNext} />
            </>
          )}

          {step === "supply" && (
            <>
              <StepHeader
                title="Distribution"
                index={formIndex}
                description={`Set how many ${token.symbol} go out across all epochs.`}
              />
              <div className="flex w-full flex-col gap-6">
                <div className="flex w-full flex-col gap-4">
                  <SectionLabel>Initial price and liquidity pool creation</SectionLabel>
                  {isTestnet(chainId) && (
                    <Alert
                      title="You’ll need testnet ROOT"
                      description="Running or joining a distribution on testnet takes ROOT. It's free, grab some in our Discord."
                      action={
                        <a
                          href={CLAIM_ROOT_DISCORD_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sqrt-btn sqrt-btn--ghost sqrt-btn--s"
                        >
                          <span className="sqrt-btn__label">Get ROOT on Discord</span>
                          <span className="sqrt-btn__icon" aria-hidden="true">
                            <IconChevronRight size={14} />
                          </span>
                        </a>
                      }
                    />
                  )}
                  <div className="flex flex-col gap-1 xl:flex-row xl:items-center xl:gap-4">
                    <p className={`${bodyL} text-secondary`}>Pair your token with</p>
                    <Segmented
                      items={assets.map((a) => a.symbol)}
                      activeIndex={assetIndex}
                      size="l"
                      onChange={(idx) => {
                        setAssetIndex(idx);
                        trackClarityEvent(
                          `distribution_asset_selected_${assets[idx]?.symbol ?? idx}`,
                        );
                      }}
                    />
                  </div>
                  {assets.length === 0 && (
                    <p className={`${bodyM} text-danger`}>
                      No participation assets are configured for this network yet.
                    </p>
                  )}
                  <div className="flex w-full flex-col gap-4 xl:flex-row">
                    <div className="xl:flex-1">
                      <Input
                        state={initialSupply}
                        onChange={onInitialSupplyChange}
                        label="Initial token supply"
                        placeholder="first Epoch release amount"
                        suffix={token.symbol}
                      />
                    </div>
                    <div className="xl:w-71">
                      <Input
                        state={liquidity}
                        label="Initial liquidity"
                        placeholder="e.g. 10,000,000"
                        suffix={asset?.symbol}
                      />
                    </div>
                  </div>
                  <p className="flex items-baseline gap-2 whitespace-nowrap">
                    <span className={`${bodyM} text-secondary`}>
                      Your token initial price will be
                    </span>
                    <span className={`${bodyM} text-primary`}>
                      1 {token.symbol} ≈{" "}
                      {initialPrice !== null
                        ? fmtPrice(initialPrice)
                        : "—"}{" "}
                      {asset?.symbol}
                    </span>
                  </p>
                  <p className={`flex items-center gap-1.5 ${bodyS} text-live`}>
                    <IconAlertSquareRounded size={16} />
                    LP token will be permanently burned
                  </p>
                </div>

                <Rule />

                <div className="flex w-full flex-col gap-4">
                  <SectionLabel>Supply set up</SectionLabel>
                  <Input
                    state={toDistribute}
                    onChange={onToDistributeChange}
                    label="Supply to Distribute"
                    placeholder="0"
                    suffix={token.symbol}
                  />
                  <div className="flex w-full flex-col gap-2">
                    <SupplySlider
                      value={percent}
                      disabled={availableBig === null || availableBig <= 0n}
                      onChange={(p) => {
                        if (availableBig === null) return;
                        toDistribute.onChange(
                          fmtAmount((availableBig * BigInt(p)) / 100n),
                        );
                      }}
                    />
                    <div className="flex w-full items-start gap-2">
                      <p className={`flex-1 ${bodyM} text-accent`}>
                        {availableBig !== null
                          ? `${percent}% ≈ ${distributedNum.toLocaleString("en-US")} ${token.symbol}`
                          : `${distributedNum.toLocaleString("en-US")} ${token.symbol}`}
                      </p>
                      <div className="flex flex-1 flex-col items-end gap-1 xl:flex-row xl:items-baseline xl:justify-end">
                        <p className={`${bodyS} text-secondary`}>Wallet balance</p>
                        {balanceBig !== null ? (
                          <p className={`${bodyM} text-primary`}>
                            {roundUnits(balanceBig, token.decimals)} {token.symbol}
                          </p>
                        ) : isConnected ? (
                          <p className={`${bodyM} text-primary`}>—</p>
                        ) : (
                          <button
                            type="button"
                            className={`${bodyM} cursor-pointer text-accent`}
                            onClick={() => openConnectModal?.()}
                          >
                            Connect wallet
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <BackContinue onBack={goBack} onNext={goNext} />
            </>
          )}

          {step === "release" && (
            <>
              <StepHeader
                title="Distribution"
                index={formIndex}
                description="Set the distribution's timing and how supply releases across it."
              />
              <div className="flex w-full flex-col gap-6">
                <div className="flex w-full flex-col gap-4">
                  <SectionLabel>Distribution start</SectionLabel>
                  <div className="flex w-full gap-4">
                    <PickerField
                      label="Start date"
                      type="date"
                      icon={<IconCalendarEvent size={16} />}
                      value={startDate.value}
                      onChange={startDate.onChange}
                      error={startDate.error}
                    />
                    <PickerField
                      label="Start time"
                      type="time"
                      icon={<IconClockEdit size={16} />}
                      value={startTime.value}
                      onChange={startTime.onChange}
                      error={startTime.error}
                    />
                  </div>
                </div>
                <Rule />
                <div className="flex w-full flex-col gap-4">
                  <SectionLabel>Release strategy (Linear and Exponential coming soon)</SectionLabel>
                  <div className="flex w-full gap-4 overflow-x-auto">
                    <ReleaseCard
                      name="Flat curve"
                      description="Release equal amount each Epoch"
                      icon={<IconEqualDouble size={24} />}
                      state="selected"
                      className="shrink-0"
                    />
                    <ReleaseCard
                      name="Linear curve"
                      description="Release decreasing or increasing amount"
                      icon={<IconMathXDivideY2 size={24} />}
                      state="disabled"
                      className="shrink-0"
                    />
                    <ReleaseCard
                      name="Exponential curve"
                      description="Release scales sharply with participation."
                      icon={<IconMathIntegralX size={24} />}
                      state="disabled"
                      className="shrink-0"
                    />
                  </div>
                  <div className="flex w-full flex-col items-start gap-4">
                    <Segmented
                      items={["Time-based", "Epoch-based"]}
                      activeIndex={releaseTypeIdx}
                      size="l"
                      onChange={(idx) => {
                        setReleaseTypeIdx(idx);
                        trackClarityEvent(
                          `distribution_release_${idx === 0 ? "time" : "epoch"}`,
                        );
                      }}
                    />
                    <p className={`${bodyM} text-primary`}>
                      {releaseTypeIdx === 0
                        ? "With this choice, the number of Epochs is calculated automatically."
                        : "With this choice, the distribution duration is calculated automatically."}
                    </p>
                    {releaseTypeIdx === 0 ? (
                      <div className="flex w-full items-start gap-4">
                        <PickerField
                          label="End date"
                          type="date"
                          icon={<IconCalendarEvent size={16} />}
                          value={endDate.value}
                          onChange={endDate.onChange}
                          error={endDate.error}
                        />
                        <div className="min-w-0 flex-1">
                          <DropDownInput
                            state={epochDurationInput}
                            options={EPOCH_DURATIONS}
                            label="Epoch duration"
                            placeholder="Select an option"
                            onOptionChange={() => {
                              // duration change invalidates the stale epoch-count error
                              endDate.clearError();
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex w-full flex-col gap-4">
                        <div className="flex w-full gap-4">
                          <div className="min-w-0 flex-1">
                            <Input
                              state={epochs}
                              onChange={epochsOnChange}
                              label="Number of Epochs"
                              placeholder="e.g. 54"
                              suffix="Epochs"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <Input
                              state={perEpoch}
                              onChange={perEpochOnChange}
                              label="Release per Epoch"
                              placeholder="e.g. 100"
                              suffix={token.symbol}
                            />
                          </div>
                        </div>
                        <DropDownInput
                          state={epochDurationInput}
                          options={EPOCH_DURATIONS}
                          label="Epoch duration"
                          placeholder="Select an option"
                        />
                      </div>
                    )}
                    <HackathonBanner title="Set your end date to 20 Jan 2027 or later" icon={<IconCalendarEvent size={20} className="shrink-0" />}>
                      Hackathon prizes are paid into your remaining epochs after Demo Day. If your distribution ends earlier, there are fewer
                      epochs left to pay your prize into.
                    </HackathonBanner>
                    <p className={`flex w-full flex-wrap items-center gap-2 rounded-m border border-subtle bg-surface p-4 ${bodyM} text-secondary`}>
                      This creates{" "}
                      <strong className="font-bold text-primary">{epochsCount} total epochs</strong> releasing{" "}
                      <strong className="font-bold text-primary">
                        {roundUnits(releasePerEpoch, token.decimals)} {token.symbol}
                      </strong>{" "}
                      each.
                      {releaseTypeIdx === 1 && epochBasedEndMs && (
                        <>
                          {" "}Ends{" "}
                          <strong className="font-bold text-primary">
                            {formatDateTime(epochBasedEndMs)} (
                            {((epochsCount * EPOCH_DURATION_MS[epochDurationInput.value]) / 86400000).toFixed(1)} days
                            later)
                          </strong>
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>
              <BackContinue onBack={goBack} onNext={goNext} />
            </>
          )}

          {step === "rules" && (
            <>
              <StepHeader title="Distribution" index={formIndex} description="Optional guardrails on participation." />
              <div className="flex w-full flex-col gap-6">
                <div className="flex w-full flex-col gap-4">
                  <SectionLabel>Epoch setup</SectionLabel>
                  <div className="flex w-full flex-col gap-4 xl:flex-row">
                    <div className="xl:flex-1">
                      <Input
                        state={minParticipation}
                        label="Minimum Participation (optional)"
                        placeholder="e.g. 0.5"
                        suffix={asset?.symbol}
                      />
                    </div>
                    <div className="xl:flex-1">
                      <Input state={claimDelay} label="Claim delay" placeholder="e.g. 5" suffix="Days" />
                    </div>
                  </div>
                </div>
                <Rule />
                <div className="flex w-full flex-col gap-4">
                  <SectionLabel>After-Epoch Rule</SectionLabel>
                  <div className="flex w-full flex-col gap-1">
                    <div className="flex w-full gap-1 overflow-hidden rounded-s border border-strong p-1" aria-hidden="true">
                      {/* Dynamic widths: founder/fee follow the live split; teal flexes over the rest. */}
                      <span className="h-6 flex-1 bg-(--color-support-teal-900)" />
                      <span
                        className="h-6 shrink-0 bg-(--color-alpha-amber-45)"
                        style={{ width: `${protocolFeePct}%` }}
                      />
                      {founderOn && founderPct > 0 && (
                        <span
                          className="h-6 shrink-0 bg-(--color-support-violet-700)"
                          style={{ width: `${founderPct}%` }}
                        />
                      )}
                    </div>
                    <div className={`flex w-full flex-wrap gap-4 ${bodyS}`}>
                      <span className="text-(--color-support-teal-300)">{priceAnchorPct}% Price anchor</span>
                      <span className="text-(--color-support-violet-300)">{founderPct}% Founder share</span>
                      <span className="text-accent">{protocolFeePct}% Protocol fee</span>
                    </div>
                  </div>
                  <SettingCard
                    title="Price Anchor"
                    desc={`The protocol buys your token from the pool and burns it, keeping the clear price aligned with the open market. Protocol minimum: ${minAnchorPct}%.`}
                  />
                  <Rule />
                  <div className="flex w-full flex-col gap-2">
                    <SettingCard
                      title="Founder share"
                      desc={`Sent to your address when the epoch closes. Capped at ${founderCapPct}% — anything above the protocol's ${minAnchorPct}% price-anchor minimum.`}
                      action={
                        <Switch
                          on={founderOn}
                          onChange={(on) => {
                            setFounderOn(on);
                            trackClarityEvent(`distribution_founder_${on ? "on" : "off"}`);
                          }}
                          className="shrink-0"
                        />
                      }
                    />
                    {founderOn && (
                      <div className="flex w-full flex-col gap-2 xl:flex-row xl:gap-4">
                        <div className="xl:w-40">
                          <Input state={founderShare} placeholder="0" suffix="%" />
                        </div>
                        <div className="xl:flex-1">
                          <Input
                            state={founderReceiver}
                            placeholder="Receiver address"
                            showPaste
                            onPaste={async () => {
                              try {
                                founderReceiver.onChange((await navigator.clipboard.readText()).trim());
                              } catch {}
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  {/* TODO(copy): Figma 17640:95616 still has placeholder text for this description. */}
                  <HackathonBanner
                    title="During the sqrtDAO Builder Hackathon, the fund split is fixed."
                    icon={<Image src="/hackathon/logo-amber.svg" alt="" width={21} height={16} className="shrink-0" />}
                  >
                    Description about differences between normal fund split and this fund split
                  </HackathonBanner>
                </div>
              </div>
              <BackContinue onBack={goBack} onNext={goNext} />
            </>
          )}

          {step === "review" && (
            <>
              <StepHeader title="Distribution review" index={formIndex} />
              <div className="flex w-full flex-col gap-4">
                <ReviewSection
                  title="Supply and backing"
                  onChange={() => setStep("supply")}
                  rows={[
                    ["Supply to distribute:", `${toDistribute.value || "0"} ${token.symbol}`],
                    ["Initial liquidity:", `${liquidity.value || "0"} ${asset?.symbol ?? ""}`],
                    [
                      "Initial price:",
                      initialPrice !== null
                        ? `1 ${token.symbol} = ${fmtPrice(initialPrice)} ${asset?.symbol ?? ""}`
                        : "—",
                    ],
                    [
                      "Tokenomics:",
                      token.totalSupply > 0n
                        ? `${((distributedNum / Number(formatUnits(token.totalSupply, token.decimals))) * 100).toFixed(2)}% public distribution`
                        : "—",
                    ],
                  ]}
                />
                <Rule />
                <ReviewSection
                  title="Release strategy"
                  onChange={() => setStep("release")}
                  rows={[
                    ["Release starts at:", startMs !== null ? formatDateTime(startMs) : "—"],
                    [
                      "Release ends at:",
                      releaseTypeIdx === 0
                        ? timeBasedEndMs !== null
                          ? formatDateTime(timeBasedEndMs)
                          : "—"
                        : epochBasedEndMs !== null
                          ? formatDateTime(epochBasedEndMs)
                          : "—",
                    ],
                    ["Number of Epochs:", `${epochsCount}`],
                    ["Release per Epoch:", `${roundUnits(releasePerEpoch, token.decimals)} ${token.symbol}`],
                    ["Release type:", releaseTypeIdx === 0 ? "Time-based" : "Epoch-based"],
                    ["Epoch duration:", epochDurationInput.value],
                  ]}
                />
                <Rule />
                <ReviewSection
                  title="Rules"
                  onChange={() => setStep("rules")}
                  rows={[
                    ["Minimum participation:", minParticipation.value || "None"],
                    ["Claim delay:", `${claimDelay.value || "0"} DAYS`],
                    ["Allowlist:", "No one"],
                    ...(founderOn
                      ? ([
                          [
                            "Founder receiver:",
                            founderReceiver.value ? (
                              <span data-clarity-mask="true">
                                {shortAddress(founderReceiver.value)}
                              </span>
                            ) : (
                              "—"
                            ),
                          ],
                        ] as [string, string][])
                      : []),
                  ]}
                />
                <Rule />
                <ReviewSection
                  title="Fund split"
                  rows={[
                    ["Price anchor:", `${split.priceAnchorPct}%`],
                    ["Founder share:", `${split.founderSharePct}%`],
                    ["Protocol fee:", `${split.protocolFeePct}%`],
                  ]}
                />
              </div>
              {launchError && (
                <div
                  role="alert"
                  className="flex w-full flex-col gap-1 rounded-m border border-danger bg-surface p-4"
                >
                  <p className={`${bodyM} text-danger`}>Launch failed</p>
                  <p className="break-words text-body-s text-secondary">{launchError}</p>
                </div>
              )}
              <BackContinue
                onBack={goBack}
                onNext={onConfirm}
                nextLabel={wrongChain ? `Switch to ${chainToName(chainId)}` : "Confirm"}
              />
            </>
          )}
        </div>
        {avatar.cropSrc && (
          <AvatarCropDialog src={avatar.cropSrc} onClose={avatar.closeCrop} onCropped={avatar.onCropped} />
        )}
      </WizardShell>
    </>
  );
};

// Interprets the picker values in the browser's local time zone.
const parseLocalToTimestampSec = (date: string, time?: string) => {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time ? time.split(":").map(Number) : [0, 0];
  const localDate = new Date(year, month - 1, day, hours, minutes, 0);
  return BigInt(Math.floor(localDate.getTime() / 1000));
};

const fmtPrice = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 6 });

const shortAddress = (a: string) =>
  a.length > 10 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;

// Pulls the human reason out of a viem contract error so users see why a tx failed.

export default DistributeWizard;
