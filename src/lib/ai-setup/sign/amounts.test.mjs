import { test } from "node:test";
import assert from "node:assert/strict";
import { parseUnits } from "viem";
import { parseBlueprint } from "../blueprint.ts";
import { toChainAmounts } from "./amounts.ts";

const NOW = new Date("2026-11-29T12:00:00Z");
const START = Date.parse("2026-12-01T18:00:00Z");
const bp = (q) => parseBlueprint(q, NOW).blueprint;
const t = (n) => parseUnits(String(n), 18);

test("Launchpad plan to chain units", () => {
  const a = toChainAmounts(
    bp("v=1&type=launch&name=GiftMe&symbol=GIFT&supply=10000000&dist=80&price=0.01&backing=500&months=1&epochDays=7&minp=0.5&claim=min"),
    { tokenDecimals: 18, assetDecimals: 18, startMs: START, epochs: 4 },
  );
  assert.equal(a.totalSupply, t(10_000_000));
  assert.equal(a.community, t(8_000_000));
  assert.equal(a.distributionLiquidity, t(50_000));
  assert.equal(a.totalDistributionAmount, t(7_950_000));
  assert.equal(a.participationAmount, t(500));
  assert.equal(a.minParticipation, t(0.5));
  assert.equal(a.releasePerEpoch * a.numberOfEpochs, t(7_950_000));
  assert.equal(a.epochDuration, 604_800n);
  assert.equal(a.startTimestamp, BigInt(START / 1000));
  assert.equal(a.claimDelaySeconds, 0n);
});

test("Distributor plan uses the token's own decimals and floors per epoch", () => {
  const a = toChainAmounts(
    bp("v=1&type=distribute&addr=0x40ce0bf2924a5f8870b9d3949972737b4494fabf&held=1000000&dist=800000&price=0.5&backing=1&epochs=3&perEpoch=266666&release=epoch&epochDays=1&minp=0&claim=2"),
    { tokenDecimals: 6, assetDecimals: 18, startMs: START, epochs: 3 },
  );
  assert.equal(a.community, 800_000_000_000n);
  assert.equal(a.distributionLiquidity, 2_000_000n);
  assert.equal(a.releasePerEpoch, (800_000_000_000n - 2_000_000n) / 3n);
  assert.ok(a.releasePerEpoch * 3n <= a.totalDistributionAmount);
  assert.equal(a.claimDelaySeconds, 172_800n);
});
