import { isAddress } from "viem";
import guardrails from "../../../docs/ai-setup/guardrails.json" with { type: "json" };
import { HACKATHON_END, HACKATHON_START } from "@/constants/hackathon";

const G = guardrails;
const F = G.fields;
const DAY_MS = 86_400_000;

const addMonths = (ms: number, months: number) => {
  const d = new Date(ms);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.getTime();
};

export type Source = "founder" | "agent" | "default";
export type Severity = "block" | "warn" | "confirm";
export type BlueprintType = "launch" | "distribute";

export const KEYS = [
  "chain", "name", "symbol", "desc", "web", "x", "gh", "dc", "tg", "docs",
  "addr", "held", "supply", "dist", "pair", "price", "backing", "preset", "release",
  "months", "epochs", "perEpoch", "epochDays", "curve", "claim", "minp", "split",
  "share", "receiver", "mkt", "mktPrice", "holders", "mint", "mech",
] as const;
export type Key = (typeof KEYS)[number];

export type Field = { value: string; source: Source };
export type Fields = Partial<Record<Key, Field>>;
export type Blueprint = { v: number; type: BlueprintType; fields: Fields };
export type Issue = { key: Key | "start" | "network"; severity: Severity; message: string };

export const LINK_KEYS = ["web", "x", "gh", "dc", "tg", "docs"] as const;
export const LINK_LABELS: Record<(typeof LINK_KEYS)[number], string> = {
  web: "Website", x: "X", gh: "GitHub", dc: "Discord", tg: "Telegram", docs: "Docs",
};

export const GROUPS = {
  token: ["name", "symbol", "supply", "desc", ...LINK_KEYS],
  tokens: ["dist", "price", "backing"],
  timing: ["preset", "release", "months", "epochs", "perEpoch", "epochDays", "curve", "claim", "minp"],
  money: ["split", "share", "pair", "receiver"],
} satisfies Record<string, Key[]>;
export type Group = keyof typeof GROUPS;

const ONLY: Partial<Record<Key, BlueprintType>> = {
  name: "launch", symbol: "launch", supply: "launch",
  addr: "distribute", held: "distribute", mkt: "distribute", mktPrice: "distribute",
  holders: "distribute", mint: "distribute", mech: "distribute",
};
const NUMERIC = new Set<Key>(["held", "supply", "dist", "price", "backing", "months", "epochs", "perEpoch", "epochDays", "minp", "share", "mktPrice"]);

// Values the JSON Blueprint (or a loose agent) writes differently from the link format.
const ALIASES: Partial<Record<Key, Record<string, string>>> = {
  chain: { "robinhood-chain": "robinhood" },
  release: { "time-based": "time", "epoch-based": "epoch" },
  claim: { minimum: "min", "contract minimum": "min" },
  receiver: { "connected-wallet": "wallet", "connected wallet": "wallet" },
  mkt: { true: "yes", false: "no" },
  mint: { true: "yes", false: "no" },
  mech: { "fee-on-transfer": "fee", rebasing: "rebase", pausable: "pause" },
};

const MISSING: Partial<Record<Key, string>> = {
  name: "The token name is missing.",
  symbol: "The token symbol is missing.",
  addr: "The token address is missing.",
  held: "The number of tokens your wallet holds is missing.",
  price: "The starting price is missing.",
  minp: "The smallest amount someone can put in is missing.",
  months: "How long it runs is missing.",
  epochs: "The number of Epochs is missing.",
  perEpoch: "The tokens per Epoch are missing.",
};

const HACK = G.campaigns.hackathon;
// End is exclusive (the whole of 20 Dec UTC is inside), as isHackathonLive in src/utils/hackathon-week.ts.
export const HACKATHON_WINDOW = { start: Date.parse(HACKATHON_START), end: Date.parse(HACKATHON_END) };
export const hackathonActive = (now: Date) =>
  now.getTime() >= HACKATHON_WINDOW.start && now.getTime() < HACKATHON_WINDOW.end;
// "about 1 month after the Hackathon ends"
export const HACKATHON_PRIZE_UNTIL = addMonths(Date.parse(`${HACK.end}T00:00:00Z`), 1);

const PROTOCOL_FEE = G.fields.fundSplit.protocolFee.value;
const SPLIT = G.fields.fundSplit.modes;
export const DEFAULT_SHARE = { hackathon: SPLIT.hackathon.founderShare, normal: SPLIT.normal.founderShare.default };
export const MAX_DESCRIPTION = F["token.description"].rules.find((r) => r.rule === "maxLength")!.value as number;
export const MIN_BACKING = F.initialBacking.rules.find((r) => r.rule === "min")!.value as number;
const THIN_POOL = F.initialBacking.rules.find((r) => r.rule === "thinPoolWarning")!.below as number;
const USD_PAIRS = new Set(["USDT", "USDC"]);

const PRESET_NAMES: Record<string, string> = { short: "Short", medium: "Medium", long: "Long", sqrt: "Long-term" };
const monthsRange = ({ min, max }: { min: number | null; max: number | string }) =>
  typeof min !== "number" ? `up to ${max} months` : typeof max !== "number" ? `more than ${min - 1} months` : `${min} to ${max} months`;
/** Plan length options for the editor, with the ranges from guardrails.json. */
export const PRESET_OPTIONS = Object.entries(G.presets.items).map(
  ([key, p]) => [key, `${PRESET_NAMES[key]} (${monthsRange(p.durationMonths)})`] as [string, string],
);

export const num = (v?: string) => (v === undefined || v.trim() === "" ? NaN : Number(v));
const isWhole = (n: number) => Number.isInteger(n) && n > 0;
const numStr = (x: unknown) => (typeof x === "number" ? String(x) : undefined);
const list = (v: string | null) => new Set((v ?? "").split(",").map((s) => s.trim()).filter(Boolean));

export const formatDayMonth = (ms: number) =>
  new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

// ---------- Parsing ----------

export type ParseResult =
  | { ok: true; blueprint: Blueprint; warnings: string[] }
  | { ok: false; errors: string[]; /** Nothing usable, vs. readable but incomplete. */ unreadable: boolean };

const fail = (unreadable: boolean, ...errors: string[]): ParseResult => ({ ok: false, errors, unreadable });
const UNREADABLE = "These settings can't be read. Ask your agent to resend the link.";

/** Accepts the link fragment, a pasted full link, or the JSON Blueprint. */
export const parseBlueprint = (input: string, now = new Date()): ParseResult => {
  const text = input.trim();
  if (!text) return fail(true, "Paste your link or settings from your agent.");
  const brace = text.indexOf("{");
  const hash = text.indexOf("#");
  if (brace !== -1 && (hash === -1 || brace < hash)) return fromJson(text, now);
  const query = hash !== -1 ? text.slice(hash + 1) : text.slice(text.indexOf("?") + 1);
  // a link pasted from a sentence or a Markdown link can carry trailing punctuation
  return fromParams(new URLSearchParams(query.split(/\s/)[0].replace(/[).,]+$/, "")), now);
};

const fromParams = (p: URLSearchParams, now: Date): ParseResult => {
  if (!p.has("type")) return fail(true, UNREADABLE);
  const fnd = list(p.get("fnd"));
  const def = list(p.get("def"));
  const raw: Fields = {};
  for (const key of KEYS) {
    const value = p.get(key)?.trim();
    if (!value) continue;
    raw[key] = { value, source: fnd.has(key) ? "founder" : def.has(key) ? "default" : "agent" };
  }
  return complete(Number(p.get("v") ?? 1), p.get("type") ?? "", raw, now, []);
};

type JsonField = { value?: unknown; source?: string } | string | number | boolean | null | undefined;
type JsonBlueprint = Record<string, Record<string, JsonField> | JsonField> & {
  type?: string;
  schema?: number;
  guardrailsVersion?: string;
};

const fromJson = (text: string, now: Date): ParseResult => {
  let j: JsonBlueprint;
  try {
    j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    return fail(true, UNREADABLE);
  }
  const at = (path: string): JsonField => {
    let cur: unknown = j;
    for (const part of path.split(".")) cur = (cur as Record<string, unknown> | null)?.[part];
    return cur as JsonField;
  };
  const raw: Fields = {};
  const put = (key: Key, f: JsonField, fallback: Source = "agent") => {
    const field = f !== null && typeof f === "object" ? f : { value: f, source: fallback };
    if (field.value === null || field.value === undefined || String(field.value).trim() === "") return;
    const source = (["founder", "agent", "default"] as string[]).includes(field.source ?? "")
      ? (field.source as Source)
      : fallback;
    raw[key] = { value: String(field.value).trim(), source };
  };

  const map: [Key, string][] = [
    ["chain", "chain"], ["name", "token.name"], ["symbol", "token.symbol"],
    ["supply", "token.totalSupply"], ["desc", "token.description"], ["addr", "token.address"],
    ["pair", "pairedToken"], ["price", "launch.initialPrice"], ["backing", "launch.initialBacking"],
    ["preset", "schedule.preset"], ["release", "schedule.releaseType"],
    ["months", "schedule.totalDurationMonths"], ["epochs", "schedule.numberOfEpochs"],
    ["perEpoch", "schedule.releasePerEpoch"], ["epochDays", "schedule.epochDuration"],
    ["curve", "schedule.releaseCurve"], ["claim", "schedule.claimDelayDays"],
    ["minp", "minimumParticipation"], ["split", "fundSplit.mode"], ["share", "fundSplit.founderShare"],
    ["receiver", "fundSplit.founderReceiver"],
    ["mkt", "imported.alreadyTradable"], ["mktPrice", "imported.marketPrice"],
    ["holders", "imported.otherLargeHolders"], ["mint", "imported.mintable"],
    ["mech", "imported.specialMechanics"],
  ];
  for (const [key, path] of map) put(key, at(path));
  put("dist", at(j.type === "distribute" ? "allocation.supplyToDistribute" : "allocation.supplyToDistributePercent"));
  put("held", at("allocation.heldByFounder") ?? at("heldByFounder"), "founder");
  if (j.type === "distribute" && !raw.dist) put("dist", at("supplyToDistribute"));

  const links = at("token.links");
  const linkValues = (links !== null && typeof links === "object" ? links.value : undefined) as Record<string, string> | undefined;
  const linkSource = (links !== null && typeof links === "object" && links.source) as Source | undefined;
  const LINK_JSON: Record<string, Key> = { website: "web", x: "x", github: "gh", discord: "dc", telegram: "tg", docs: "docs" };
  for (const [jk, key] of Object.entries(LINK_JSON))
    if (linkValues?.[jk]) put(key, { value: linkValues[jk], source: linkSource ?? "founder" });

  const warnings =
    j.guardrailsVersion && j.guardrailsVersion !== G.version
      ? ["These settings were made with an older AI Brief. Please check them carefully."]
      : [];
  return complete(Number(j.schema ?? 1), j.type ?? "", raw, now, warnings);
};

const defaultsFor = (type: BlueprintType, f: Fields, now: Date): Partial<Record<Key, string>> => {
  const pair = f.pair?.value ?? F.pairedToken.default;
  const preset = f.preset?.value ?? G.presets.fallback;
  const range = G.presets.items[preset as keyof typeof G.presets.items]?.durationMonths;
  const split = f.split?.value ?? (hackathonActive(now) ? "hackathon" : "normal");
  const held = num(f.held?.value);
  return {
    chain: F.chain.default,
    pair,
    preset,
    release: ALIASES.release![Object.keys(F.releaseType.options)[0]],
    months: range ? String(range.min ?? range.max) : undefined,
    price: numStr(F.initialPrice.recommended[pair as keyof typeof F.initialPrice.recommended]),
    backing: String(MIN_BACKING),
    epochDays: String(F.epochDuration.default),
    curve: F.releaseCurve.default,
    claim: "min",
    minp: numStr(F.minimumParticipation.default[pair as keyof typeof F.minimumParticipation.default]),
    split,
    share: String(DEFAULT_SHARE[split === "hackathon" ? "hackathon" : "normal"]),
    receiver: "wallet",
    ...(type === "launch"
      ? { supply: String(F.totalSupply.default), dist: String(F.supplyToDistribute.default) }
      : { dist: held > 0 ? String(Math.floor((held * F.supplyToDistribute.distributor.recommendedPercentOfHeld) / 100)) : undefined }),
  };
};

const complete = (v: number, type: string, raw: Fields, now: Date, warnings: string[]): ParseResult => {
  if (v > 1) return fail(true, "These settings come from a newer version of sqrtDAO. Ask your agent to resend the link.");
  if (type !== "launch" && type !== "distribute")
    return fail(true, "It isn't clear whether this is a new token or one you already have. Ask your agent to resend the link.");

  const fields: Fields = {};
  for (const key of KEYS) {
    const f = raw[key];
    if (!f || (ONLY[key] && ONLY[key] !== type)) continue;
    let value = ALIASES[key]?.[f.value.toLowerCase()] ?? f.value;
    if (NUMERIC.has(key)) value = value.replace(/[,_\s]/g, "");
    fields[key] = { value, source: f.source };
  }
  for (const [key, value] of Object.entries(defaultsFor(type, fields, now)) as [Key, string | undefined][])
    if (!fields[key] && value !== undefined) fields[key] = { value, source: "default" };
  // The Hackathon share is fixed and its field locked, so a different value is corrected, not blocked.
  if (fields.split?.value === "hackathon") fields.share = { value: String(DEFAULT_SHARE.hackathon), source: fields.share!.source };

  const required: Key[] = type === "launch" ? ["name", "symbol"] : ["addr", "held"];
  required.push("price", "minp", ...(fields.release?.value === "epoch" ? (["epochs", "perEpoch"] as Key[]) : (["months"] as Key[])));
  const errors = required.filter((k) => !fields[k]).map((k) => MISSING[k]!);
  if (errors.length) return fail(false, ...errors);
  return { ok: true, blueprint: { v: 1, type, fields }, warnings };
};

// ---------- Link encoding ("Ask your agent to revise") ----------

export const AI_LAUNCH_PATH = "/ai-launch";

export const toLink = (bp: Blueprint, origin: string) => {
  const p = new URLSearchParams({ v: String(bp.v), type: bp.type });
  const bySource = (s: Source) => KEYS.filter((k) => bp.fields[k]?.source === s).join(",");
  for (const key of KEYS) if (bp.fields[key]) p.set(key, bp.fields[key]!.value);
  if (bySource("default")) p.set("def", bySource("default"));
  if (bySource("founder")) p.set("fnd", bySource("founder"));
  return `${origin}${AI_LAUNCH_PATH}#${p}`;
};

// ---------- Plan (the numbers on the plan card) ----------

export type Plan = {
  community: number;
  kept: number;
  poolTokens: number;
  released: number;
  per100: { fee: number; founder: number; anchor: number };
  durationLabel: string;
  epochDays: number;
  endMs?: number;
  epochs?: number;
  perEpoch?: number;
};

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const buildPlan = (bp: Blueprint, startMs?: number): Plan => {
  const f = bp.fields;
  const n = (k: Key) => num(f[k]?.value);
  const community = bp.type === "launch" ? (n("supply") * n("dist")) / 100 : n("dist");
  const kept = bp.type === "launch" ? n("supply") - community : n("held") - community;
  const poolTokens = n("backing") / n("price");
  const released = community - poolTokens;
  const founder = (100 - PROTOCOL_FEE) * n("share") / 100;
  const epochDays = n("epochDays");
  const epochMs = epochDays * DAY_MS;

  let durationLabel: string;
  let endMs: number | undefined;
  let epochs: number | undefined;
  if (f.release?.value === "epoch") {
    epochs = n("epochs");
    const days = epochs * epochDays;
    durationLabel = days % 7 === 0 ? plural(days / 7, "week") : plural(days, "day");
    if (startMs !== undefined) endMs = startMs + epochs * epochMs;
  } else {
    durationLabel = plural(n("months"), "month");
    if (startMs !== undefined) {
      endMs = addMonths(startMs, n("months"));
      epochs = Math.floor((endMs - startMs) / epochMs);
    }
  }
  const perEpoch = f.release?.value === "epoch" ? n("perEpoch") : epochs ? released / epochs : undefined;
  return {
    community, kept, poolTokens, released, epochDays, durationLabel, endMs, epochs, perEpoch,
    per100: { fee: PROTOCOL_FEE, founder, anchor: 100 - PROTOCOL_FEE - founder },
  };
};

// ---------- Validation ----------

export type Context = {
  now?: Date;
  /** Start chosen on the review screen. Absent = not picked yet. */
  startMs?: number;
  wallet?: string;
  /** From FactoryV1.config(), once read. */
  protocolFeeBps?: bigint;
  buyBackAndBurnMinBps?: bigint;
  /** Paired-token name shown in messages (ROOT on the Sepolia demo). */
  unit?: string;
  /** DEMO ONLY: lets the normal split run during the Hackathon on a test network whose contracts can't do 70/30. */
  allowNormalSplit?: boolean;
  /** Distributor: a pool for this token already exists on-chain. */
  hasPool?: boolean;
};
export type FieldReport = Field & { issues: Issue[] };
export type Report = {
  fields: Partial<Record<Key, FieldReport>>;
  general: Issue[];
  blocked: boolean;
  /** Groups holding a default or something irreversible: each needs one confirm click. */
  confirmGroups: Group[];
};

const IRREVERSIBLE: Partial<Record<string, Key>> = {
  "token.name": "name", "token.symbol": "symbol", totalSupply: "supply",
  supplyToDistribute: "dist", fundSplit: "share",
};
const PROMISES = /guarantee|safe investment|to the moon|risk[- ]free|\b\d+x\b/i;
const ABOUT_US = /sqrt ?dao|fair[- ]launch/i;
const MECH_LABELS: Record<string, string> = { fee: "a fee on transfer", rebase: "rebasing", blocklist: "a blocklist", pause: "pausing" };
const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 6 });
/** Percentages never show more than 1 decimal. */
export const pct = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
/** Largest Founder share (bps of 100%) the Factory accepts. */
export const maxFounderBps = (protocolFeeBps: bigint, buyBackAndBurnMinBps: bigint) =>
  10_000n - protocolFeeBps - buyBackAndBurnMinBps;

export const validate = (bp: Blueprint, ctx: Context = {}): Report => {
  const now = ctx.now ?? new Date();
  const f = bp.fields;
  const v = (k: Key) => f[k]?.value ?? "";
  const n = (k: Key) => num(f[k]?.value);
  const issues: Issue[] = [];
  const add = (key: Issue["key"], severity: Severity, message: string) => issues.push({ key, severity, message });
  const pair = v("pair");
  const unit = ctx.unit ?? pair;
  const plan = buildPlan(bp, ctx.startMs);

  // Token
  if (bp.type === "launch") {
    const len = F["token.name"].rules.find((r) => r.rule === "length")!;
    if (v("name").length < len.min! || v("name").length > len.max!)
      add("name", "block", `The name needs ${len.min} to ${len.max} characters.`);
    const symRules = F["token.symbol"].rules;
    const pattern = new RegExp(symRules.find((r) => r.rule === "pattern")!.value as string);
    const reserved = symRules.find((r) => r.rule === "blocklist")!.value as string[];
    if (!pattern.test(v("symbol")))
      add("symbol", "block", "The symbol needs 3 to 6 characters: capital letters and numbers only.");
    else if (reserved.includes(v("symbol"))) add("symbol", "block", `${v("symbol")} is reserved. Pick another symbol.`);
    const supply = n("supply");
    const rec = F.totalSupply.recommended;
    if (!isWhole(supply)) add("supply", "block", "Total tokens must be a whole number above 0.");
    else if (supply < rec.min || supply > rec.max)
      add("supply", "warn", `The recommended range is ${fmt(rec.min)} to ${fmt(rec.max)} total tokens.`);
    const hard = F.supplyToDistribute.hard;
    if (!(n("dist") >= hard.min && n("dist") <= hard.max))
      add("dist", "block", `Between ${hard.min}% and ${hard.max}% of all tokens has to go to your community.`);
  } else {
    const h = F.supplyToDistribute.distributor.hard;
    if (!isAddress(v("addr"), { strict: false })) add("addr", "block", "This isn't a valid token address.");
    if (!(n("held") > 0)) add("held", "block", "How many tokens you hold must be above 0.");
    else if (!(n("dist") >= (n("held") * h.minPercentOfHeld) / 100))
      add("dist", "block", `At least ${h.minPercentOfHeld}% of what you hold has to go to your community.`);
    else if (n("dist") > (n("held") * h.maxPercentOfHeld) / 100)
      add("dist", "block", "You can't share more tokens than you hold.");
  }

  if (v("desc").length > MAX_DESCRIPTION)
    add("desc", "block", `Keep the description under ${MAX_DESCRIPTION} characters.`);
  // ponytail: keyword check only; a human still reads the description before signing
  if (PROMISES.test(v("desc"))) add("desc", "block", "The description can't promise price, returns or safety.");
  if (ABOUT_US.test(v("desc"))) add("desc", "block", "The description should be about your project and token only, not about sqrtDAO.");
  for (const key of LINK_KEYS) {
    if (!f[key]) continue;
    let https = false;
    try {
      const url = new URL(v(key));
      https = url.protocol === "https:" && url.hostname.includes(".");
    } catch {}
    if (!https) add(key, "block", `${LINK_LABELS[key]} must be a full link starting with https://`);
  }

  // Tokens and money
  if (!F.chain.options.map((c) => ALIASES.chain![c] ?? c).includes(v("chain")))
    add("chain", "block", "sqrtDAO runs on Base or Robinhood Chain.");
  if (!F.pairedToken.options.includes(pair)) add("pair", "block", `Pick USDT, USDC or ETH.`);
  if (!(n("price") > 0)) add("price", "block", "The starting price must be above 0.");
  if (!(n("backing") > 0)) add("backing", "block", "The starting pool must be above 0.");
  else if (USD_PAIRS.has(pair) && n("backing") < MIN_BACKING)
    add("backing", "block", `The starting pool needs at least ${MIN_BACKING} ${unit}.`);
  else if (USD_PAIRS.has(pair) && n("backing") < THIN_POOL)
    add("backing", "warn", "Your starting pool is small, so the price may jump at first. It steadies as money comes in.");
  if (plan.poolTokens > plan.community)
    add("backing", "block", "The starting pool needs more tokens than your community gets. Lower the pool or raise the price.");
  if (!(n("minp") >= 0)) add("minp", "block", "The smallest amount must be 0 or more.");

  // Timing
  const preset = G.presets.items[v("preset") as keyof typeof G.presets.items];
  if (!preset) add("preset", "block", "Pick a plan length.");
  if (!(n("epochDays") > 0)) add("epochDays", "block", "An Epoch must last more than 0 days.");
  if (v("curve") !== F.releaseCurve.default) add("curve", "block", "Only a flat release is available.");
  if (v("release") === "time") {
    if (!isWhole(n("months"))) add("months", "block", "How long it runs must be a whole number of months.");
    else if (preset) {
      const { min, max } = preset.durationMonths;
      if ((typeof min === "number" && n("months") < min) || (typeof max === "number" && n("months") > max))
        add("months", "warn", `A ${PRESET_NAMES[v("preset")]} plan usually runs ${monthsRange(preset.durationMonths)}.`);
    }
  } else if (v("release") === "epoch") {
    if (!isWhole(n("epochs"))) add("epochs", "block", "The number of Epochs must be a whole number above 0.");
    else if (!(n("perEpoch") > 0)) add("perEpoch", "block", "Tokens per Epoch must be above 0.");
    // the contract floors: perEpoch × epochs may fall short of the total by less than one per window
    else if (Math.abs(n("epochs") * n("perEpoch") - plan.released) >= n("epochs"))
      add("perEpoch", "block", `${fmt(n("epochs"))} Epochs × ${fmt(n("perEpoch"))} tokens should add up to ${fmt(plan.released)} tokens.`);
  } else add("release", "block", "Pick time-based or Epoch-based release.");
  if (v("claim") !== "min") {
    const max = F.claimDelay.crowdedCommunity.range.max;
    if (!(Number.isInteger(n("claim")) && n("claim") >= 0)) add("claim", "block", "The claim delay must be a whole number of days.");
    else if (n("claim") > max) add("claim", "warn", `Most distributions use a claim delay of ${max} days or less.`);
  }

  // Fund split
  const active = hackathonActive(now);
  if (v("split") === "hackathon") {
    if (!active) add("split", "block", "The sqrtDAO Builder Hackathon has ended, so the Hackathon split isn't available.");
  } else if (v("split") === "normal") {
    if (active && !ctx.allowNormalSplit) add("split", "block", "During the Hackathon, every new distribution uses the Hackathon split.");
    const s = SPLIT.normal.founderShare;
    if (!(n("share") >= s.min && n("share") <= s.max)) add("share", "block", `Your share can be ${pct(s.min)} to ${pct(s.max)}.`);
  } else add("split", "block", "Pick the Hackathon or normal split.");
  if (ctx.protocolFeeBps !== undefined) {
    if (ctx.protocolFeeBps !== BigInt(PROTOCOL_FEE * 100))
      add("network", "block", `The protocol fee on this network isn't ${PROTOCOL_FEE}%, so these numbers would be wrong. Please contact sqrtDAO.`);
    if (ctx.buyBackAndBurnMinBps !== undefined) {
      const max = maxFounderBps(ctx.protocolFeeBps, ctx.buyBackAndBurnMinBps);
      if (founderBps(n("share")) > max) {
        // the share field is locked on the Hackathon split, so the problem goes on the split
        if (v("split") === "hackathon") add("split", "block", "The Hackathon split isn't available on this network. Pick the normal split.");
        else add("share", "block", `On this network, your share can be at most ${pct(Number(max) / (100 - PROTOCOL_FEE))}.`);
      }
    }
  }
  if (n("share") > 0 && v("receiver") !== "wallet") {
    if (!isAddress(v("receiver"), { strict: false })) add("receiver", "block", "This isn't a valid receiving address.");
    else if (v("receiver").toLowerCase() !== ctx.wallet?.toLowerCase())
      add("receiver", "confirm", `Your share goes to ${v("receiver")}. Please double-check it.`);
  }

  // Imported token (what the Founder told the agent)
  if (bp.type === "distribute") {
    if (v("mkt") === "yes" || ctx.hasPool)
      add("mkt", "warn", "Your token already trades somewhere. Prices may differ a little between markets at first.");
    if (f.holders && !/^(no|none|unknown)$/i.test(v("holders")))
      add("holders", "warn", `Other large holders: ${v("holders")}. The distribution is only as fair as that allows.`);
    if (v("mint") === "yes")
      add("mint", "warn", "Someone can still create more of this token. That could shrink everyone's share later.");
    if (MECH_LABELS[v("mech")]) add("mech", "block", `sqrtDAO doesn't support tokens with ${MECH_LABELS[v("mech")]}.`);
  }

  // Start date
  if (ctx.startMs === undefined) add("start", "block", "Pick your start date and time.");
  else if (ctx.startMs <= now.getTime()) add("start", "block", "Pick a start time in the future.");
  else {
    const lead = F.startDate.rules.find((r) => r.rule === "minLeadTime")!;
    if (ctx.startMs - now.getTime() < lead.hours! * 3_600_000) add("start", "warn", lead.message!);
  }

  // Irreversible fields
  for (const gate of G.approvalGates.irreversible) {
    const key = IRREVERSIBLE[gate];
    if (key && f[key]) add(key, "confirm", "This can't be changed after you sign.");
  }

  const fields: Report["fields"] = {};
  for (const key of KEYS) if (f[key]) fields[key] = { ...f[key]!, issues: issues.filter((i) => i.key === key) };
  return {
    fields,
    // issues on a key the link didn't carry (e.g. a pool found on-chain) land here too
    general: issues.filter((i) => i.key === "start" || i.key === "network" || !f[i.key]),
    blocked: issues.some((i) => i.severity === "block"),
    confirmGroups: (Object.keys(GROUPS) as Group[]).filter((g) =>
      (GROUPS[g] as Key[]).some(
        (k) => f[k]?.source === "default" || issues.some((i) => i.key === k && i.severity === "confirm"),
      ),
    ),
  };
};

/** Founder share is a % of the 95% left after the fee; on-chain shares are bps of 100%. */
export const founderBps = (sharePct: number) => BigInt(Math.round(sharePct * (100 - PROTOCOL_FEE)));
