// Links written the way section 9.2 of the published AI Brief tells an agent to write them.
// Needs the generated Brief: node scripts/build-ai-brief.mjs local (or production) first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPlan, parseBlueprint, validate } from "./blueprint.ts";

const NOW = new Date("2026-12-01T12:00:00Z"); // inside the Hackathon
const START = Date.parse("2026-12-05T18:00:00Z");
const BRIEF = readFileSync(new URL("../../../public/ai-launch/ai-brief.md", import.meta.url), "utf8");
const BASE = BRIEF.match(/(https?:\/\/[^\s/]+)\/ai-launch#v=1/)[1];

const open = (link) => {
  const r = parseBlueprint(link, NOW);
  assert.ok(r.ok, JSON.stringify(r));
  return r.blueprint;
};
const values = (bp) => Object.fromEntries(Object.entries(bp.fields).map(([k, f]) => [k, f.value]));
const sources = (bp) => Object.fromEntries(Object.entries(bp.fields).map(([k, f]) => [k, f.source]));

test("Launchpad link (normal split, encoded text and links)", () => {
  // "Brew & Bloom: coffee + flowers, delivered" and an https link, per the encoding rules
  const bp = open(
    `${BASE}/ai-launch#v=1&type=launch&chain=base&name=Brew%20%26%20Bloom&symbol=BREW&desc=Coffee%20%2B%20flowers%2C%20delivered&web=https%3A%2F%2Fbrewbloom.io&x=https%3A%2F%2Fx.com%2Fbrewbloom&supply=21000000&dist=75&pair=USDC&price=0.02&backing=1200&preset=long&release=time&months=6&epochDays=7&curve=flat&claim=3&minp=1&split=normal&share=20&receiver=wallet&def=pair,epochDays,curve&fnd=name,symbol,web,x,backing,share`,
  );
  assert.equal(bp.type, "launch");
  const v = values(bp);
  assert.equal(v.name, "Brew & Bloom");
  assert.equal(v.desc, "Coffee + flowers, delivered");
  assert.equal(v.web, "https://brewbloom.io");
  assert.equal(v.x, "https://x.com/brewbloom");
  assert.deepEqual([v.supply, v.dist, v.pair, v.price, v.backing, v.months, v.claim, v.split, v.share], ["21000000", "75", "USDC", "0.02", "1200", "6", "3", "normal", "20"]);
  const s = sources(bp);
  assert.deepEqual([s.name, s.backing, s.pair, s.preset], ["founder", "founder", "default", "agent"]);
  const plan = buildPlan(bp, START);
  assert.equal(plan.community, 15_750_000);
  assert.equal(plan.per100.founder, 19);
  // the only blocker is the normal split during the Hackathon, which the review screen explains
  const blocks = validate(bp, { now: NOW, startMs: START }).fields;
  assert.deepEqual(Object.entries(blocks).filter(([, f]) => f.issues.some((i) => i.severity === "block")).map(([k]) => k), ["split"]);
});

test("Hackathon link", () => {
  const bp = open(
    `${BASE}/ai-launch#v=1&type=launch&chain=base&name=ShipLog&symbol=SHIP&desc=A%20public%20build%20log%20for%20indie%20makers&gh=https%3A%2F%2Fgithub.com%2Fshiplog&supply=10000000&dist=80&pair=USDT&price=0.01&backing=150&preset=short&release=time&months=2&epochDays=7&curve=flat&claim=min&minp=0.5&split=hackathon&share=70&receiver=wallet&def=supply,dist,pair,price,epochDays,curve,minp&fnd=name,gh,backing`,
  );
  const v = values(bp);
  assert.deepEqual([v.split, v.share, v.gh, v.months], ["hackathon", "70", "https://github.com/shiplog", "2"]);
  assert.equal(buildPlan(bp).per100.founder, 66.5);
  assert.equal(validate(bp, { now: NOW, startMs: START, protocolFeeBps: 500n, buyBackAndBurnMinBps: 2850n }).blocked, false);
});

test("Distributor link", () => {
  const bp = open(
    `${BASE}/ai-launch#v=1&type=distribute&chain=base&addr=0x40ce0bf2924a5f8870b9d3949972737b4494fabf&held=2500000&dist=2000000&pair=USDT&price=0.004&backing=400&preset=medium&release=epoch&epochs=12&perEpoch=66666&epochDays=7&curve=flat&claim=min&minp=0.5&split=hackathon&share=70&receiver=0x2222222222222222222222222222222222222222&mkt=yes&mktPrice=0.004&holders=about%2020%25%20held%20by%20the%20old%20team%20wallet&mint=unknown&mech=none&def=pair,epochDays,curve,minp,mint&fnd=addr,held,backing,receiver,mkt,mktPrice,holders,mech`,
  );
  assert.equal(bp.type, "distribute");
  const v = values(bp);
  assert.equal(v.holders, "about 20% held by the old team wallet");
  assert.deepEqual([v.held, v.dist, v.release, v.epochs, v.perEpoch, v.mkt, v.mech], ["2500000", "2000000", "epoch", "12", "66666", "yes", "none"]);
  assert.equal(v.receiver, "0x2222222222222222222222222222222222222222");
  assert.equal(bp.fields.name, undefined); // identity is read on-chain, never from the link
  const r = validate(bp, { now: NOW, startMs: START });
  assert.ok(r.fields.mkt.issues.some((i) => i.severity === "warn"));
  assert.ok(r.fields.receiver.issues.some((i) => i.severity === "confirm"));
});

test("The Brief's own examples open, and use the published base URL", () => {
  const links = [...BRIEF.matchAll(/^(https?:\/\/\S+\/ai-launch#v=1&\S+)$/gm)].map((m) => m[1]).filter((l) => !l.includes("key=value"));
  assert.equal(links.length, 2);
  for (const link of links) assert.ok(link.startsWith(`${BASE}/ai-launch#`) && open(link));
});

test("The JSON fallback has one heading, pointing at the published paste page", () => {
  assert.ok(!BRIEF.includes("Settings for sqrtDAO"));
  const heading = `If the link doesn't open, copy this and paste it at ${BASE}/ai-launch`;
  // Part 6 and the 9.2 rule quote the same line
  assert.equal(BRIEF.split(heading).length - 1, 2);
});
