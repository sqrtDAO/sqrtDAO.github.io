// Run: pnpm test:ai-setup
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlan, hackathonActive, parseBlueprint, toLink, validate } from "./blueprint.ts";

const NOW = new Date("2026-11-29T12:00:00Z"); // inside the Hackathon
const AFTER = new Date("2027-01-05T12:00:00Z");
const DEC1 = Date.parse("2026-12-01T18:00:00Z");
const ORIGIN = "https://sqrtdao.org";

const LAUNCH =
  "https://sqrtdao.org/ai-launch#v=1&type=launch&chain=base&name=GiftMe&symbol=GIFT&desc=GiftMe%20makes%20gifting%20easy&web=https%3A%2F%2Fgiftme.xyz&supply=10000000&dist=80&pair=USDT&price=0.01&backing=10&preset=short&release=time&months=2&epochDays=7&curve=flat&claim=min&minp=0.5&split=hackathon&share=70&receiver=wallet&def=supply,dist,pair,price,epochDays,curve,minp";

const DISTRIBUTE =
  "v=1&type=distribute&chain=base&addr=0x1111111111111111111111111111111111111111&held=4000000&dist=3200000&pair=USDT&price=0.004&backing=50&preset=medium&release=time&months=3&epochDays=7&curve=flat&claim=min&minp=0.5&split=hackathon&share=70&receiver=wallet&mkt=yes&mktPrice=0.004&mint=yes&mech=fee&holders=old%20team%20wallet%2020%25&fnd=addr,held,backing,mkt,mktPrice,mint,mech,holders";

const ok = (input, now = NOW) => {
  const r = parseBlueprint(input, now);
  assert.equal(r.ok, true, JSON.stringify(r));
  return r.blueprint;
};
const severities = (report, key) => report.fields[key].issues.map((i) => i.severity);

test("Launchpad link: values, sources and plan", () => {
  const bp = ok(LAUNCH);
  assert.equal(bp.type, "launch");
  assert.deepEqual(bp.fields.name, { value: "GiftMe", source: "agent" });
  assert.deepEqual(bp.fields.supply, { value: "10000000", source: "default" });
  assert.equal(bp.fields.desc.value, "GiftMe makes gifting easy");
  assert.equal(bp.fields.web.value, "https://giftme.xyz");
  const plan = buildPlan(bp, DEC1);
  assert.equal(plan.community, 8_000_000);
  assert.equal(plan.kept, 2_000_000);
  assert.equal(plan.poolTokens, 1000);
  assert.deepEqual(plan.per100, { fee: 5, founder: 66.5, anchor: 28.5 });
  assert.equal(plan.durationLabel, "2 months");
  assert.equal(plan.endMs, Date.parse("2027-02-01T18:00:00Z"));
  assert.equal(plan.epochs, 8); // 62 days, floored to whole windows like the wizard
});

test("Launchpad validation: start date gates signing, small pool warns", () => {
  const bp = ok(LAUNCH);
  const noStart = validate(bp, { now: NOW });
  assert.equal(noStart.blocked, true);
  assert.equal(noStart.general[0].message, "Pick your start date and time.");
  assert.deepEqual(severities(noStart, "backing"), ["warn"]);
  assert.deepEqual(noStart.confirmGroups, ["token", "tokens", "timing", "money"]);
  assert.ok(severities(noStart, "name").includes("confirm"));

  const ready = validate(bp, { now: NOW, startMs: DEC1 });
  assert.equal(ready.blocked, false);
  assert.deepEqual(ready.general, []);

  const soon = validate(bp, { now: NOW, startMs: NOW.getTime() + 3_600_000 });
  assert.equal(soon.general[0].severity, "warn");
  const past = validate(bp, { now: NOW, startMs: NOW.getTime() - 1 });
  assert.equal(past.blocked, true);
});

test("Launchpad field rules block bad values", () => {
  const bp = ok(LAUNCH.replace("symbol=GIFT", "symbol=USDT").replace("dist=80", "dist=50").replace("web=https", "web=http"));
  const r = validate(bp, { now: NOW, startMs: DEC1 });
  assert.deepEqual(severities(r, "symbol"), ["block", "confirm"]);
  assert.ok(severities(r, "dist").includes("block"));
  assert.deepEqual(severities(r, "web"), ["block"]);
  assert.ok(validate(ok(LAUNCH.replace("makes%20gifting%20easy", "is%20guaranteed%20to%20the%20moon")), { now: NOW, startMs: DEC1 }).blocked);
});

test("Hackathon split: fixed during the window, unavailable after", () => {
  // the share field is locked on the Hackathon split, so a wrong share is corrected rather than blocked
  assert.equal(ok(LAUNCH.replace("share=70", "share=50")).fields.share.value, "70");

  const normal = ok(LAUNCH.replace("split=hackathon&share=70", "split=normal&share=10"));
  assert.deepEqual(severities(validate(normal, { now: NOW, startMs: DEC1 }), "split"), ["block"]);
  assert.deepEqual(severities(validate(normal, { now: NOW, startMs: DEC1, allowNormalSplit: true }), "split"), []);

  assert.equal(hackathonActive(new Date("2026-12-20T23:59:59Z")), true);
  assert.equal(hackathonActive(new Date("2026-12-21T00:00:00Z")), false);
  assert.equal(hackathonActive(new Date("2026-11-22T23:59:59Z")), false);

  const hackAfter = validate(ok(LAUNCH, AFTER), { now: AFTER, startMs: AFTER.getTime() + 2 * 86_400_000 });
  assert.deepEqual(severities(hackAfter, "split"), ["block"]);

  const bp = ok(LAUNCH.replace("&split=hackathon&share=70", ""), AFTER);
  assert.deepEqual(bp.fields.split, { value: "normal", source: "default" });
  assert.deepEqual(bp.fields.share, { value: "10", source: "default" });
  assert.equal(buildPlan(bp).per100.founder, 9.5);
});

test("Founder share against on-chain config", () => {
  const bp = ok(LAUNCH);
  const ctx = { now: NOW, startMs: DEC1 };
  assert.equal(validate(bp, { ...ctx, protocolFeeBps: 500n, buyBackAndBurnMinBps: 2000n }).blocked, false);
  // Sepolia today: config() = (500, 0x0, 7000), so the Founder gets at most 25% of the raise
  const sepolia = { ...ctx, protocolFeeBps: 500n, buyBackAndBurnMinBps: 7000n };
  assert.deepEqual(severities(validate(bp, sepolia), "split"), ["block"]);
  assert.deepEqual(severities(validate(bp, sepolia), "share"), ["confirm"]);
  const normal = ok(LAUNCH.replace("split=hackathon&share=70", "split=normal&share=25"));
  assert.equal(validate(normal, { ...sepolia, allowNormalSplit: true }).blocked, false);
  const over = validate(ok(LAUNCH.replace("split=hackathon&share=70", "split=normal&share=25")), {
    ...ctx, protocolFeeBps: 500n, buyBackAndBurnMinBps: 7700n, allowNormalSplit: true,
  });
  assert.equal(over.fields.share.issues[0].message, "On this network, your share can be at most 18.9%.");
  assert.equal(validate(bp, { ...ctx, protocolFeeBps: 400n, buyBackAndBurnMinBps: 0n }).general[0].key, "network");
});

test("Receiving address other than the wallet needs a confirm", () => {
  const addr = "0x2222222222222222222222222222222222222222";
  const bp = ok(LAUNCH.replace("receiver=wallet", `receiver=${addr}`));
  assert.deepEqual(severities(validate(bp, { now: NOW, startMs: DEC1 }), "receiver"), ["confirm"]);
  assert.deepEqual(severities(validate(bp, { now: NOW, startMs: DEC1, wallet: addr }), "receiver"), []);
  assert.deepEqual(severities(validate(ok(LAUNCH.replace("receiver=wallet", "receiver=0x12")), { now: NOW }), "receiver"), ["block"]);
});

test("Epoch-based release must add up", () => {
  const epoch = LAUNCH.replace("release=time&months=2", "release=epoch&epochs=8&perEpoch=999875");
  const plan = buildPlan(ok(epoch), DEC1);
  assert.equal(plan.durationLabel, "8 weeks");
  assert.equal(plan.endMs, DEC1 + 56 * 86_400_000);
  assert.equal(validate(ok(epoch), { now: NOW, startMs: DEC1 }).blocked, false);
  assert.deepEqual(severities(validate(ok(epoch.replace("999875", "1000000")), { now: NOW, startMs: DEC1 }), "perEpoch"), ["block"]);
});

test("Distributor link: warnings from what the Founder said, unsupported mechanics blocked", () => {
  const bp = ok(DISTRIBUTE);
  assert.equal(bp.fields.name, undefined);
  assert.deepEqual(bp.fields.held, { value: "4000000", source: "founder" });
  const r = validate(bp, { now: NOW, startMs: DEC1 });
  assert.deepEqual(severities(r, "mkt"), ["warn"]);
  assert.deepEqual(severities(r, "mint"), ["warn"]);
  assert.deepEqual(severities(r, "holders"), ["warn"]);
  assert.deepEqual(severities(r, "mech"), ["block"]);
  const plan = buildPlan(bp);
  assert.equal(plan.community, 3_200_000);
  assert.equal(plan.kept, 800_000);

  const clean = DISTRIBUTE.replace("mech=fee", "mech=none");
  assert.equal(validate(ok(clean), { now: NOW, startMs: DEC1 }).blocked, false);
  assert.deepEqual(severities(validate(ok(clean.replace("dist=3200000", "dist=2000000")), { now: NOW, startMs: DEC1 }), "dist"), ["block", "confirm"]);
  assert.deepEqual(ok(clean.replace("&dist=3200000", "")).fields.dist, { value: "3200000", source: "default" });
});

test("Broken or incomplete settings never open", () => {
  assert.deepEqual(parseBlueprint(LAUNCH.replace("&name=GiftMe", ""), NOW), { ok: false, errors: ["The token name is missing."], unreadable: false });
  assert.equal(parseBlueprint("hello there", NOW).unreadable, true);
  assert.equal(parseBlueprint("hello there", NOW).ok, false);
  assert.equal(parseBlueprint("", NOW).ok, false);
  assert.equal(parseBlueprint(LAUNCH.replace("type=launch", "type=foo"), NOW).ok, false);
  assert.equal(parseBlueprint(LAUNCH.replace("v=1", "v=2"), NOW).ok, false);
  assert.equal(parseBlueprint('{"schema": 1, "type": "launch", ', NOW).ok, false);
  const r = parseBlueprint(DISTRIBUTE.replace(/&addr=[^&]+/, "").replace("&held=4000000", ""), NOW);
  assert.deepEqual(r.errors, ["The token address is missing.", "The number of tokens your wallet holds is missing."]);
});

test("A full link pasted inside a sentence or Markdown", () => {
  assert.equal(ok(`1. Open your plan: ${LAUNCH}.`).fields.minp.source, "default");
  assert.equal(ok(`[Open your plan](${LAUNCH})`).fields.minp.value, "0.5");
});

test("JSON Blueprint paste (launch)", () => {
  const json = {
    schema: 1, briefVersion: "1.0.0", guardrailsVersion: "1.2.0", src: "agent", type: "launch",
    chain: { value: "base", source: "founder" },
    token: {
      name: { value: "GiftMe", source: "agent" },
      symbol: { value: "GIFT", source: "agent" },
      totalSupply: { value: "10000000", source: "default" },
      description: { value: "GiftMe makes gifting easy", source: "agent" },
      links: { value: { website: "https://giftme.xyz" }, source: "founder" },
      address: null,
    },
    pairedToken: { value: "USDT", source: "default" },
    allocation: { supplyToDistributePercent: { value: 80, source: "default" } },
    launch: { initialPrice: { value: "0.01", source: "default" }, initialBacking: { value: "250", source: "founder" } },
    schedule: {
      preset: { value: "medium", source: "agent" },
      releaseType: { value: "time-based", source: "default" },
      totalDurationMonths: { value: 3, source: "agent" },
      numberOfEpochs: null, releasePerEpoch: null,
      epochDuration: { value: 7, source: "default" },
      releaseCurve: { value: "flat", source: "default" },
      startDate: null,
      startTime: { value: "18:00", source: "default" },
      claimDelayDays: { value: "minimum", source: "agent" },
    },
    minimumParticipation: { value: "0.5", source: "default" },
    fundSplit: { mode: "hackathon", founderShare: { value: 70, source: "agent" }, founderReceiver: "connected-wallet" },
    reasons: {},
  };
  const bp = ok(`Settings for sqrtDAO (copy all of this):\n\`\`\`json\n${JSON.stringify(json, null, 2)}\n\`\`\``);
  assert.deepEqual(bp.fields.chain, { value: "base", source: "founder" });
  assert.deepEqual(bp.fields.backing, { value: "250", source: "founder" });
  assert.deepEqual(bp.fields.web, { value: "https://giftme.xyz", source: "founder" });
  assert.equal(bp.fields.release.value, "time");
  assert.equal(bp.fields.claim.value, "min");
  assert.equal(bp.fields.receiver.value, "wallet");
  assert.equal(bp.fields.split.value, "hackathon");
  assert.equal(validate(bp, { now: NOW, startMs: DEC1 }).blocked, false);

  const old = parseBlueprint(JSON.stringify({ ...json, guardrailsVersion: "1.0.0" }), NOW);
  assert.equal(old.warnings.length, 1);
});

test("JSON Blueprint paste (distribute)", () => {
  const json = {
    schema: 1, type: "distribute",
    token: { address: "0x1111111111111111111111111111111111111111", name: null, symbol: null, totalSupply: null },
    allocation: {
      supplyToDistribute: { value: "3200000", source: "agent" },
      heldByFounder: { value: "4000000", source: "founder" },
    },
    launch: { initialPrice: { value: "0.004", source: "agent" }, initialBacking: { value: "50", source: "founder" } },
    schedule: { totalDurationMonths: { value: 3, source: "agent" } },
    imported: {
      alreadyTradable: { value: true, source: "founder" },
      mintable: { value: "unknown", source: "default" },
      specialMechanics: { value: "fee-on-transfer", source: "founder" },
    },
  };
  const bp = ok(JSON.stringify(json));
  assert.deepEqual(bp.fields.addr, { value: "0x1111111111111111111111111111111111111111", source: "agent" });
  assert.equal(bp.fields.mkt.value, "yes");
  assert.equal(bp.fields.mech.value, "fee");
  const r = validate(bp, { now: NOW, startMs: DEC1 });
  assert.deepEqual(severities(r, "mint"), []);
  assert.deepEqual(severities(r, "mech"), ["block"]);
});

test("toLink round-trips", () => {
  for (const input of [LAUNCH, DISTRIBUTE]) {
    const bp = ok(input);
    const link = toLink(bp, ORIGIN);
    assert.ok(link.startsWith(`${ORIGIN}/ai-launch#v=1&type=`));
    assert.deepEqual(ok(link), bp);
  }
});

test("Spaces decode the same from + and %20", () => {
  const plus = ok(LAUNCH.replace("GiftMe%20makes%20gifting%20easy", "Gifting+made+easy"));
  const pct = ok(LAUNCH.replace("GiftMe%20makes%20gifting%20easy", "Gifting%20made%20easy"));
  assert.equal(plus.fields.desc.value, "Gifting made easy");
  assert.deepEqual(plus, pct);
  assert.ok(toLink(plus, ORIGIN).includes("desc=Gifting+made+easy"));
  assert.equal(ok(LAUNCH.replace("GiftMe%20makes", "C%2B%2B%20makes")).fields.desc.value, "C++ makes gifting easy");
});
